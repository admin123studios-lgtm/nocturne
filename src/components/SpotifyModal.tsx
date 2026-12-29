import React, { useEffect, useRef, useState } from 'react';
import { X, ExternalLink, Check, Copy, Download, LogOut, Loader2 } from 'lucide-react';
import { downloadPlaylistCSV, downloadPlaylistM3U, formatTracklistText, isTrustedOAuthOrigin } from '../lib/playlistExport';
import type { SpotifyStatus, Track } from '../types';

interface SpotifyModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  tracks: Track[];
  status: SpotifyStatus;
  onRefreshStatus: () => Promise<void>;
  onExportSuccess?: (playlistUrl: string) => void;
}

export const SpotifyModal: React.FC<SpotifyModalProps> = ({
  open,
  onClose,
  title,
  description,
  tracks,
  status,
  onRefreshStatus,
  onExportSuccess,
}) => {
  const [playlistName, setPlaylistName] = useState(title);
  const [playlistDesc, setPlaylistDesc] = useState(description);
  const [isPublic, setIsPublic] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);
  const [copiedList, setCopiedList] = useState(false);
  const [exportResult, setExportResult] = useState<{
    playlistUrl: string;
    matchedCount: number;
    totalCount: number;
    unmatched: string[];
  } | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setPlaylistName(title);
    setPlaylistDesc(description);
    setExportResult(null);
    setError(null);
  }, [title, description, open]);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        await onRefreshStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(event.data.error || 'Spotify authorization failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onRefreshStatus]);

  if (!open) return null;

  const callbackUrl = `${window.location.origin}/auth/callback`;

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Could not start Spotify authorization.');
      }

      const popup = window.open(data.url, 'spotify_oauth_popup', 'width=560,height=700');
      if (!popup) {
        setConnecting(false);
        setError('Please allow popups for this site to connect Spotify.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await onRefreshStatus();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Spotify connection failed.');
    }
  };

  const handleDisconnect = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      await onRefreshStatus();
    } catch {
      setError('Failed to disconnect Spotify session.');
    }
  };

  const handleExport = async () => {
    setError(null);
    setExporting(true);
    setExportResult(null);
    try {
      const response = await fetch('/api/spotify/export', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: playlistName,
          description: playlistDesc,
          isPublic,
          tracks: tracks.map((t) => ({ title: t.title, artist: t.artist })),
        }),
      });
      const data = (await response.json()) as {
        playlistUrl?: string;
        matchedCount?: number;
        totalCount?: number;
        unmatched?: string[];
        error?: string;
      };
      if (!response.ok || !data.playlistUrl) {
        throw new Error(data.error || 'Spotify export failed.');
      }
      setExportResult({
        playlistUrl: data.playlistUrl,
        matchedCount: data.matchedCount ?? 0,
        totalCount: data.totalCount ?? tracks.length,
        unmatched: data.unmatched ?? [],
      });
      onExportSuccess?.(data.playlistUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Spotify export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyText = async (text: string, setFlag: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      setFlag(true);
      window.setTimeout(() => setFlag(false), 1800);
    } catch {
      setError('Clipboard access unavailable.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="spotify-export-title"
        className="w-full max-w-lg rounded-xl bg-[#111114] border border-white/[0.1] p-6 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="spotify-export-title" className="font-display text-xl font-semibold text-zinc-100">
              Export Playlist to Spotify
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              {tracks.length} tracks ready for direct Spotify sync or local download.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="text-zinc-400 hover:text-zinc-100 p-1 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Spotify Connection Status */}
        <div className="border-y border-white/[0.08] py-4 space-y-3">
          {status.connected ? (
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm">
                <div className="text-zinc-100 font-medium">
                  Connected as {status.displayName || 'Spotify user'}
                </div>
                <div className="text-xs text-zinc-400">Ready to create and populate playlists</div>
              </div>
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100 px-3 py-1.5 border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Disconnect
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm text-zinc-300">
                  {status.configured
                    ? 'Sign in to export directly to your Spotify library.'
                    : 'Spotify credentials are not set in Settings > Secrets yet.'}
                </div>
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={connecting || !status.configured}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1db954] text-zinc-950 hover:bg-[#1ed760] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  {connecting ? 'Connecting...' : 'Connect Spotify'}
                </button>
              </div>
              {!status.configured && (
                <div className="text-xs text-zinc-400 space-y-2 pt-1">
                  <p>
                    Add <code className="font-mono text-zinc-200">SPOTIFY_CLIENT_ID</code> and{' '}
                    <code className="font-mono text-zinc-200">SPOTIFY_CLIENT_SECRET</code> in Settings &gt; Secrets, then register this redirect URI in your Spotify app:
                  </p>
                  <div className="flex items-center justify-between gap-2 bg-[#09090b] border border-white/[0.08] rounded-lg px-3 py-2">
                    <span className="font-mono text-[11px] text-zinc-300 truncate">{callbackUrl}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(callbackUrl, setCopiedUri)}
                      className="text-zinc-400 hover:text-zinc-100 shrink-0"
                      aria-label="Copy redirect URI"
                    >
                      {copiedUri ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Export Form */}
        <div className="space-y-3">
          <div>
            <label htmlFor="sp-name" className="block text-xs text-zinc-400 mb-1.5">
              Playlist Name
            </label>
            <input
              id="sp-name"
              type="text"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              maxLength={100}
              className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-400"
            />
          </div>
          <div>
            <label htmlFor="sp-desc" className="block text-xs text-zinc-400 mb-1.5">
              Description
            </label>
            <input
              id="sp-desc"
              type="text"
              value={playlistDesc}
              onChange={(e) => setPlaylistDesc(e.target.value)}
              maxLength={280}
              className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-400"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="rounded border-white/20 bg-[#09090b] accent-emerald-500"
            />
            Make playlist public on Spotify
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {exportResult && (
          <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-emerald-300">
                Exported {exportResult.matchedCount} of {exportResult.totalCount} tracks
              </span>
              <a
                href={exportResult.playlistUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-200 hover:text-white underline underline-offset-4"
              >
                Open in Spotify
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            {exportResult.unmatched.length > 0 && (
              <p className="text-xs text-zinc-400">
                Unmatched: {exportResult.unmatched.join(', ')}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExport}
            disabled={!status.connected || exporting || tracks.length === 0}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1db954] text-zinc-950 text-sm font-semibold hover:bg-[#1ed760] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {exporting && <Loader2 className="w-4 h-4 animate-spin" />}
            {exporting ? 'Matching & Creating...' : 'Export to Spotify'}
          </button>
        </div>

        {/* Local export options */}
        <div className="border-t border-white/[0.08] pt-4">
          <div className="text-xs text-zinc-400 mb-2.5">Or export locally anytime</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyText(formatTracklistText(playlistName, tracks), setCopiedList)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-zinc-200 border border-white/[0.1] rounded-lg hover:bg-white/[0.05] transition-colors"
            >
              {copiedList ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedList ? 'Copied Tracklist' : 'Copy Text'}
            </button>
            <button
              type="button"
              onClick={() => downloadPlaylistCSV(playlistName, tracks)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-zinc-200 border border-white/[0.1] rounded-lg hover:bg-white/[0.05] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
            <button
              type="button"
              onClick={() => downloadPlaylistM3U(playlistName, tracks)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-zinc-200 border border-white/[0.1] rounded-lg hover:bg-white/[0.05] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download M3U
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
