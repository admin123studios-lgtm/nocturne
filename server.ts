import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSpotifySession,
  getRedirectUri,
  getSpotifySession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSpotifySession,
} from './server/oauthHelpers.ts';

dotenv.config();

const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';
const SPOTIFY_SCOPES = 'playlist-modify-public playlist-modify-private user-read-private';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function refreshSpotifyTokenIfNeeded(sessionId: string) {
  const session = getSpotifySession(sessionId);
  if (!session) return null;
  if (Date.now() < session.tokenExpiresAt - 60_000) {
    return session;
  }
  if (!session.refreshToken) {
    deleteSpotifySession(sessionId);
    return null;
  }
  const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
  const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
  if (!clientId || !clientSecret) return null;

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const tokenResp = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: session.refreshToken,
    }),
  });
  if (!tokenResp.ok) {
    deleteSpotifySession(sessionId);
    return null;
  }
  const data = (await tokenResp.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) {
    deleteSpotifySession(sessionId);
    return null;
  }
  const updated = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || session.refreshToken,
    tokenExpiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    spotifyUserId: session.spotifyUserId,
    displayName: session.displayName,
  };
  saveSpotifySession(sessionId, updated);
  return { ...updated, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 };
}

// 1. Spotify OAuth Authorization URL
app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['SPOTIFY_CLIENT_ID'];
  const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(503).json({
      error: 'Spotify credentials are not configured yet. Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri('/auth/callback'),
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: 'true',
  });
  res.json({ url: `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. Spotify OAuth Callback (handles with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
    return;
  }

  try {
    const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
    const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const tokenResp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const meResp = await fetch(`${SPOTIFY_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const meData = (await meResp.json()) as { id?: string; display_name?: string };
    if (!meResp.ok || !meData.id) {
      throw new Error('Could not fetch Spotify profile');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSpotifySession(sessionId, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      tokenExpiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
      spotifyUserId: meData.id,
      displayName: meData.display_name || meData.id,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Spotify OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Spotify token exchange failed'));
  }
});

// 3. Spotify connection status
app.get('/api/auth/status', async (req, res) => {
  const configured = Boolean(
    process.env['SPOTIFY_CLIENT_ID'] && process.env['SPOTIFY_CLIENT_SECRET'],
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!sid) {
    res.json({ connected: false, configured });
    return;
  }
  const session = await refreshSpotifyTokenIfNeeded(sid);
  if (!session) {
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ connected: false, configured });
    return;
  }
  res.json({
    connected: true,
    configured,
    displayName: session.displayName,
    spotifyUserId: session.spotifyUserId,
  });
});

// 4. Spotify logout (CSRF Origin checked)
app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSpotifySession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 5. Direct Spotify playlist export
app.post('/api/spotify/export', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!sid) {
    res.status(401).json({ error: 'Connect your Spotify account first.' });
    return;
  }
  const session = await refreshSpotifyTokenIfNeeded(sid);
  if (!session) {
    res.status(401).json({ error: 'Spotify session expired. Please reconnect.' });
    return;
  }

  const body = req.body as {
    name?: string;
    description?: string;
    isPublic?: boolean;
    tracks?: Array<{ title?: string; artist?: string }>;
  };

  const playlistName = String(body.name || 'Nocturne Playlist').slice(0, 100);
  const playlistDescription = String(body.description || 'Curated with Nocturne').slice(0, 300);
  const isPublic = Boolean(body.isPublic ?? false);
  const tracks = Array.isArray(body.tracks) ? body.tracks.slice(0, 50) : [];

  if (tracks.length === 0) {
    res.status(400).json({ error: 'No tracks provided for export.' });
    return;
  }

  try {
    const uris: string[] = [];
    const unmatched: string[] = [];

    for (const track of tracks) {
      const title = String(track.title || '').trim();
      const artist = String(track.artist || '').trim();
      if (!title || !artist) continue;

      const query = encodeURIComponent(`track:${title} artist:${artist}`);
      const searchResp = await fetch(`${SPOTIFY_API_BASE}/search?q=${query}&type=track&limit=1`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      if (searchResp.ok) {
        const searchData = (await searchResp.json()) as {
          tracks?: { items?: Array<{ uri?: string }> };
        };
        const uri = searchData.tracks?.items?.[0]?.uri;
        if (uri) {
          uris.push(uri);
          continue;
        }
      }

      // Fallback broader search
      const broadResp = await fetch(
        `${SPOTIFY_API_BASE}/search?q=${encodeURIComponent(`${title} ${artist}`)}&type=track&limit=1`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      if (broadResp.ok) {
        const broadData = (await broadResp.json()) as {
          tracks?: { items?: Array<{ uri?: string }> };
        };
        const broadUri = broadData.tracks?.items?.[0]?.uri;
        if (broadUri) {
          uris.push(broadUri);
          continue;
        }
      }

      unmatched.push(`${title} — ${artist}`);
    }

    const createResp = await fetch(
      `${SPOTIFY_API_BASE}/users/${encodeURIComponent(session.spotifyUserId)}/playlists`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: playlistName,
          description: playlistDescription,
          public: isPublic,
        }),
      },
    );

    const createdPlaylist = (await createResp.json()) as {
      id?: string;
      external_urls?: { spotify?: string };
      error?: { message?: string };
    };

    if (!createResp.ok || !createdPlaylist.id) {
      res.status(createResp.status >= 400 ? createResp.status : 500).json({
        error: createdPlaylist.error?.message || 'Failed to create Spotify playlist.',
      });
      return;
    }

    if (uris.length > 0) {
      const addResp = await fetch(
        `${SPOTIFY_API_BASE}/playlists/${encodeURIComponent(createdPlaylist.id)}/tracks`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ uris }),
        },
      );
      if (!addResp.ok) {
        res.status(500).json({ error: 'Playlist created, but adding tracks failed.' });
        return;
      }
    }

    res.json({
      playlistId: createdPlaylist.id,
      playlistUrl: createdPlaylist.external_urls?.spotify || `https://open.spotify.com/playlist/${createdPlaylist.id}`,
      matchedCount: uris.length,
      totalCount: tracks.length,
      unmatched,
    });
  } catch (err) {
    console.error('Spotify export error:', err);
    res.status(500).json({ error: 'Failed to export playlist to Spotify.' });
  }
});

// 6. Live weather endpoint (Open-Meteo, no API key required)
function mapWmoCodeToCondition(code: number, isDay: boolean): string {
  if (code === 0) return isDay ? 'Sunny' : 'Clear Night';
  if (code >= 1 && code <= 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 85 && code <= 86) return 'Snow';
  if (code >= 95 && code <= 99) return 'Storm';
  return 'Overcast';
}

app.get('/api/weather', async (req, res) => {
  const lat = Number(req.query['lat']);
  const lon = Number(req.query['lon']);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    res.status(400).json({ error: 'Valid lat and lon coordinates are required.' });
    return;
  }

  try {
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code,is_day,wind_speed_10m&temperature_unit=celsius`;
    const response = await fetch(weatherUrl);
    if (!response.ok) {
      res.status(502).json({ error: 'Weather service unavailable.' });
      return;
    }
    const data = (await response.json()) as {
      current?: { temperature_2m?: number; weather_code?: number; is_day?: number; wind_speed_10m?: number };
    };
    const code = data.current?.weather_code ?? 3;
    const isDay = data.current?.is_day === 1;
    const tempC = Math.round(data.current?.temperature_2m ?? 18);
    const windKmh = Math.round(data.current?.wind_speed_10m ?? 10);
    const condition = tempC >= 31 && code <= 2 ? 'Heatwave' : mapWmoCodeToCondition(code, isDay);

    res.json({
      condition,
      temperatureC: tempC,
      windKmh,
      isDay,
    });
  } catch (err) {
    console.error('Weather fetch error:', err);
    res.status(500).json({ error: 'Failed to retrieve local weather.' });
  }
});

// 7. Contextual Song Curation via Gemini Interactions API
app.post('/api/curate', async (req, res) => {
  const body = req.body as {
    mood?: string;
    weather?: string;
    activity?: string;
    energyLevel?: number;
    yearStart?: number;
    yearEnd?: number;
    count?: number;
  };

  const mood = String(body.mood || 'Focused').slice(0, 40);
  const weather = String(body.weather || 'Rain').slice(0, 40);
  const activity = String(body.activity || 'Deep Work').slice(0, 40);
  const energyLevel = Math.max(1, Math.min(5, Math.round(Number(body.energyLevel) || 3)));
  const yearStart = Math.max(1950, Math.min(2026, Math.round(Number(body.yearStart) || 1995)));
  const yearEnd = Math.max(yearStart, Math.min(2026, Math.round(Number(body.yearEnd) || 2026)));
  const count = Math.max(6, Math.min(12, Math.round(Number(body.count) || 10)));

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  const prompt = `Curate exactly ${count} real, widely released songs that fit this exact listening context:
- Mood: ${mood}
- Current Weather: ${weather}
- Activity Type: ${activity}
- Energy Level: ${energyLevel} out of 5 (1 = sparse/minimal/still, 5 = high-tempo/driving/intense)
- Release Year Range: ${yearStart} through ${yearEnd} (STRICT: every track's releaseYear MUST be between ${yearStart} and ${yearEnd} inclusive!)

Select genuinely memorable, artistically coherent tracks across diverse artists (no duplicate artists). For each track provide accurate release metadata and audio profile values so our minimalist synthesizer can generate a matching atmospheric ambient preview keyed to that track's feel.

Return a JSON object matching the schema with:
- playlistTitle: concise evocative 2-4 word editorial playlist title (no generic clichés)
- playlistSubtitle: one quiet sentence capturing the atmosphere
- tracks: array of ${count} track objects.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are a minimalist audiophile music curator with encyclopedic knowledge of recorded music from 1950 to 2026. Only recommend real, authentic songs released strictly inside the requested year range. Never hallucinate fake artists or wrong decades.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            playlistTitle: { type: 'string' },
            playlistSubtitle: { type: 'string' },
            tracks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  artist: { type: 'string' },
                  album: { type: 'string' },
                  releaseYear: { type: 'integer' },
                  genre: { type: 'string' },
                  bpm: { type: 'integer' },
                  musicalKey: { type: 'string' },
                  durationSec: { type: 'integer' },
                  energy: { type: 'number' },
                  valence: { type: 'number' },
                  matchReason: { type: 'string' },
                  rootNoteMidi: { type: 'integer' },
                },
                required: [
                  'title',
                  'artist',
                  'album',
                  'releaseYear',
                  'genre',
                  'bpm',
                  'musicalKey',
                  'durationSec',
                  'energy',
                  'valence',
                  'matchReason',
                  'rootNoteMidi',
                ],
              },
            },
          },
          required: ['playlistTitle', 'playlistSubtitle', 'tracks'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Curation model returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      playlistTitle?: string;
      playlistSubtitle?: string;
      tracks?: Array<{
        title: string;
        artist: string;
        album: string;
        releaseYear: number;
        genre: string;
        bpm: number;
        musicalKey: string;
        durationSec: number;
        energy: number;
        valence: number;
        matchReason: string;
        rootNoteMidi: number;
      }>;
    };

    const sanitizedTracks = (parsed.tracks || []).slice(0, 12).map((t, idx) => ({
      id: `trk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      title: String(t.title || 'Untitled').slice(0, 120),
      artist: String(t.artist || 'Unknown Artist').slice(0, 100),
      album: String(t.album || 'Single').slice(0, 120),
      releaseYear: Math.max(yearStart, Math.min(yearEnd, Math.round(Number(t.releaseYear) || yearEnd))),
      genre: String(t.genre || 'Ambient').slice(0, 50),
      bpm: Math.max(50, Math.min(190, Math.round(Number(t.bpm) || 96))),
      musicalKey: String(t.musicalKey || 'A minor').slice(0, 20),
      durationSec: Math.max(90, Math.min(600, Math.round(Number(t.durationSec) || 215))),
      energy: Math.max(0.05, Math.min(1, Number(t.energy) || energyLevel / 5)),
      valence: Math.max(0.05, Math.min(1, Number(t.valence) || 0.45)),
      matchReason: String(t.matchReason || `Fits ${mood.toLowerCase()} ${weather.toLowerCase()} sessions.`).slice(0, 180),
      rootNoteMidi: Math.max(45, Math.min(67, Math.round(Number(t.rootNoteMidi) || 57))),
    }));

    res.json({
      playlistTitle: String(parsed.playlistTitle || `${mood} in ${weather}`).slice(0, 80),
      playlistSubtitle: String(
        parsed.playlistSubtitle || `Curated for ${activity.toLowerCase()} · Level ${energyLevel} · ${yearStart}–${yearEnd}`,
      ).slice(0, 200),
      tracks: sanitizedTracks,
    });
  } catch (err) {
    console.error('Gemini curation error:', err);
    const message = err instanceof Error ? err.message : 'Song curation failed.';
    if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      res.status(403).json({ error: 'Check your Gemini API key in Settings > Secrets.' });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({ error: 'API quota reached. Please try again shortly.' });
      return;
    }
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Nocturne server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
