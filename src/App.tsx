import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Disc3,
  Library,
  BarChart3,
  Users,
  HardDrive,
  Menu,
  X,
  LogOut,
  WifiOff,
  ExternalLink,
} from 'lucide-react';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  deletePlaylistById,
  ensureUserProfile,
  fetchFollowsForUser,
  fetchListeningEvents,
  fetchPlaylistById,
  fetchPublicPlaylists,
  fetchPublicProfiles,
  fetchUserPlaylists,
  followUser,
  logListeningEvent,
  savePlaylistToFirestore,
  seedSampleListeningHistory,
  unfollowUser,
  updatePlaylistMetadata,
  updateUserProfile,
} from './lib/firestoreApi';
import {
  clearAllOfflineTracks,
  getOfflineTrackBlob,
  listOfflineTracks,
  removeOfflineTrack,
  saveOfflineTrackBlob,
} from './lib/offlineCache';
import { renderTrackToWavBlob } from './lib/audioEngine';
import { pickArtworkKey } from './constants';
import { CurateView } from './components/CurateView';
import { AnalyticsView } from './components/AnalyticsView';
import { LibraryView } from './components/LibraryView';
import { SocialView } from './components/SocialView';
import { OfflineView, offlineMetaToTrack } from './components/OfflineView';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { SpotifyModal } from './components/SpotifyModal';
import { ShareModal } from './components/ShareModal';
import type {
  AppView,
  ArtworkKey,
  CuratedSession,
  FollowRecord,
  ListeningEvent,
  MusicProfile,
  OfflineTrackMeta,
  PlaylistRecord,
  SpotifyStatus,
  Track,
  WeatherInfo,
} from './types';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'discover', label: 'Studio', icon: Disc3 },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'social', label: 'Community', icon: Users },
  { id: 'offline', label: 'Offline Vault', icon: HardDrive },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('discover');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [toast, setToast] = useState<string | null>(null);

  // Auth & Profile
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [myProfile, setMyProfile] = useState<MusicProfile | null>(null);
  const [publicProfiles, setPublicProfiles] = useState<MusicProfile[]>([]);
  const [publicPlaylists, setPublicPlaylists] = useState<PlaylistRecord[]>([]);
  const [myPlaylists, setMyPlaylists] = useState<PlaylistRecord[]>([]);
  const [following, setFollowing] = useState<FollowRecord[]>([]);
  const [followers, setFollowers] = useState<FollowRecord[]>([]);
  const [listeningEvents, setListeningEvents] = useState<ListeningEvent[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Curation Parameters
  const [mood, setMood] = useState('Focused');
  const [weather, setWeather] = useState('Rain');
  const [activity, setActivity] = useState('Deep Work');
  const [energyLevel, setEnergyLevel] = useState(2);
  const [yearStart, setYearStart] = useState(1995);
  const [yearEnd, setYearEnd] = useState(2026);
  const [liveWeather, setLiveWeather] = useState<WeatherInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Active Session
  const [session, setSession] = useState<CuratedSession | null>(null);
  const [curating, setCurating] = useState(false);
  const [curateError, setCurateError] = useState<string | null>(null);
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [savedPlaylistId, setSavedPlaylistId] = useState<string | null>(null);

  // Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentBlobUrlRef = useRef<string | null>(null);
  const loggedPlayIdsRef = useRef<Set<string>>(new Set());
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [playerArtworkKey, setPlayerArtworkKey] = useState<ArtworkKey>('rain_night');
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(24);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);

  // Offline Cache
  const [offlineTracks, setOfflineTracks] = useState<OfflineTrackMeta[]>([]);
  const [savingOfflineIds, setSavingOfflineIds] = useState<Set<string>>(new Set());
  const offlineIds = useMemo(() => new Set(offlineTracks.map((t) => t.id)), [offlineTracks]);

  // Spotify OAuth & Export Modal
  const [spotifyStatus, setSpotifyStatus] = useState<SpotifyStatus>({
    connected: false,
    configured: false,
  });
  const [spotifyModalTarget, setSpotifyModalTarget] = useState<{
    id?: string;
    title: string;
    description: string;
    tracks: Track[];
  } | null>(null);

  // Social Share Modal
  const [shareModalTarget, setShareModalTarget] = useState<{
    playlistId?: string;
    title: string;
    subtitle: string;
    mood: string;
    weather: string;
    activity: string;
    energyLevel: number;
    yearStart: number;
    yearEnd: number;
    artworkKey: ArtworkKey;
    visibility?: 'public' | 'private';
    tracks: Track[];
    allowPublish?: boolean;
  } | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  // Online/Offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Startup Firestore connectivity test & IndexedDB list
  useEffect(() => {
    testFirestoreConnection();
    listOfflineTracks()
      .then(setOfflineTracks)
      .catch((err) => console.error('Offline cache read error:', err));
  }, []);

  // Fetch Spotify status
  const refreshSpotifyStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include' });
      if (resp.ok) {
        const data = (await resp.json()) as SpotifyStatus;
        setSpotifyStatus(data);
      }
    } catch {
      // Offline or server unavailable
    }
  }, []);

  useEffect(() => {
    refreshSpotifyStatus();
  }, [refreshSpotifyStatus]);

  // Public community data (works signed out or signed in)
  const refreshPublicCommunity = useCallback(async () => {
    try {
      const [profiles, playlists] = await Promise.all([
        fetchPublicProfiles(),
        fetchPublicPlaylists(),
      ]);
      setPublicProfiles(profiles);
      setPublicPlaylists(playlists);
    } catch (err) {
      console.error('Failed to load community feed:', err);
    }
  }, []);

  useEffect(() => {
    refreshPublicCommunity();
  }, [refreshPublicCommunity]);

  // Check URL for shared playlist (?playlist=<id>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get('playlist');
    if (!sharedId) return;
    fetchPlaylistById(sharedId)
      .then((pl) => {
        if (!pl) {
          showToast('Shared playlist was not found or is private.');
          return;
        }
        setSession({
          playlistTitle: pl.title,
          playlistSubtitle: pl.subtitle,
          mood: pl.mood,
          weather: pl.weather,
          activity: pl.activity,
          energyLevel: pl.energyLevel,
          yearStart: pl.yearStart,
          yearEnd: pl.yearEnd,
          artworkKey: pl.artworkKey,
          tracks: pl.tracks,
        });
        setSavedPlaylistId(pl.id);
        setPlayerArtworkKey(pl.artworkKey);
        setMood(pl.mood);
        setWeather(pl.weather);
        setActivity(pl.activity);
        setEnergyLevel(pl.energyLevel);
        setYearStart(pl.yearStart);
        setYearEnd(pl.yearEnd);
        setActiveView('discover');
        showToast(`Loaded shared playlist: ${pl.title}`);
      })
      .catch(() => showToast('Unable to open shared playlist.'));
  }, [showToast]);

  // Auth listener & user data hydration
  const loadSignedInData = useCallback(async (firebaseUser: User) => {
    setDataLoading(true);
    try {
      const profile = await ensureUserProfile(firebaseUser);
      setMyProfile(profile);
      const [playlists, follows, events] = await Promise.all([
        fetchUserPlaylists(firebaseUser.uid),
        fetchFollowsForUser(firebaseUser.uid),
        fetchListeningEvents(firebaseUser.uid),
      ]);
      setMyPlaylists(playlists);
      setFollowing(follows.following);
      setFollowers(follows.followers);
      setListeningEvents(events);
      await refreshPublicCommunity();
    } catch (err) {
      console.error('Failed to load user workspace:', err);
    } finally {
      setDataLoading(false);
    }
  }, [refreshPublicCommunity]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        loadSignedInData(firebaseUser);
      } else {
        setMyProfile(null);
        setMyPlaylists([]);
        setFollowing([]);
        setFollowers([]);
        setListeningEvents([]);
      }
    });
    return unsub;
  }, [loadSignedInData]);

  // Audio Element wiring
  useEffect(() => {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = volume;
    audioRef.current = el;

    const onTimeUpdate = () => setCurrentTime(el.currentTime);
    const onLoadedMetadata = () => setDuration(el.duration || 24);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);

    return () => {
      el.pause();
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      if (currentBlobUrlRef.current) {
        URL.revokeObjectURL(currentBlobUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  // Cleanup on unmount is handled above. Play track helper:
  const handlePlayTrack = useCallback(
    async (track: Track, list: Track[], artwork?: ArtworkKey) => {
      const el = audioRef.current;
      if (!el) return;

      if (currentTrack?.id === track.id) {
        if (el.paused) {
          await el.play().catch(() => showToast('Click play again to allow audio playback.'));
        } else {
          el.pause();
        }
        return;
      }

      setAudioLoading(true);
      setCurrentTrack(track);
      setQueue(list);
      if (artwork) setPlayerArtworkKey(artwork);

      try {
        // 1. Prefer real cached offline Blob in IndexedDB
        let blob = await getOfflineTrackBlob(track.id);
        if (!blob) {
          // 2. Otherwise synthesize atmospheric WAV preview on the fly
          blob = await renderTrackToWavBlob(track, 24);
        }

        if (currentBlobUrlRef.current) {
          URL.revokeObjectURL(currentBlobUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        currentBlobUrlRef.current = url;
        el.src = url;
        el.currentTime = 0;
        await el.play();

        // Log listening event to Firestore (once per track ID per session to keep quota clean)
        if (user && !loggedPlayIdsRef.current.has(track.id)) {
          loggedPlayIdsRef.current.add(track.id);
          logListeningEvent(user.uid, {
            track,
            mood: session?.mood || mood,
            weather: session?.weather || weather,
            activity: session?.activity || activity,
            energyLevel: session?.energyLevel || energyLevel,
          })
            .then((ev) => setListeningEvents((prev) => [ev, ...prev]))
            .catch((err) => console.error('Listening log error:', err));
        }
      } catch (err) {
        console.error('Playback error:', err);
        showToast('Could not play audio preview in this browser.');
      } finally {
        setAudioLoading(false);
      }
    },
    [currentTrack, user, session, mood, weather, activity, energyLevel, showToast],
  );

  const handleStepTrack = useCallback(
    (delta: number) => {
      if (!currentTrack || queue.length === 0) return;
      const idx = queue.findIndex((t) => t.id === currentTrack.id);
      if (idx === -1) return;
      const nextIdx = (idx + delta + queue.length) % queue.length;
      handlePlayTrack(queue[nextIdx], queue);
    },
    [currentTrack, queue, handlePlayTrack],
  );

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;
    if (el.paused) {
      el.play().catch(() => showToast('Press play again to start audio.'));
    } else {
      el.pause();
    }
  };

  const handleSeek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  // Detect live weather via Geolocation + /api/weather
  const handleDetectWeather = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported in this browser.');
      return;
    }
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resp = await fetch(
            `/api/weather?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`,
          );
          const data = (await resp.json()) as WeatherInfo & { error?: string };
          if (!resp.ok) throw new Error(data.error || 'Weather lookup failed');
          setLiveWeather(data);
          setWeather(data.condition);
          showToast(`Weather detected: ${data.condition} (${data.temperatureC}°C)`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to fetch local weather.');
        } finally {
          setWeatherLoading(false);
        }
      },
      () => {
        setWeatherLoading(false);
        showToast('Location permission denied — pick weather manually.');
      },
      { timeout: 8000 },
    );
  };

  // Curate playlist via server-side Gemini endpoint
  const handleCurate = async () => {
    setCurating(true);
    setCurateError(null);
    setSavedPlaylistId(null);
    try {
      const resp = await fetch('/api/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mood,
          weather,
          activity,
          energyLevel,
          yearStart,
          yearEnd,
          count: 10,
        }),
      });
      const data = (await resp.json()) as {
        playlistTitle?: string;
        playlistSubtitle?: string;
        tracks?: Track[];
        error?: string;
      };
      if (!resp.ok || !data.tracks || data.tracks.length === 0) {
        throw new Error(data.error || 'Could not curate tracks right now.');
      }

      const artworkKey = pickArtworkKey(weather, activity);
      setSession({
        playlistTitle: data.playlistTitle || `${mood} in ${weather}`,
        playlistSubtitle: data.playlistSubtitle || '',
        mood,
        weather,
        activity,
        energyLevel,
        yearStart,
        yearEnd,
        artworkKey,
        tracks: data.tracks,
      });
      setPlayerArtworkKey(artworkKey);
    } catch (err) {
      setCurateError(err instanceof Error ? err.message : 'Song curation failed.');
    } finally {
      setCurating(false);
    }
  };

  // Save track offline into IndexedDB
  const handleSaveTrackOffline = async (track: Track) => {
    if (offlineIds.has(track.id)) {
      await removeOfflineTrack(track.id);
      setOfflineTracks((prev) => prev.filter((t) => t.id !== track.id));
      showToast(`Removed "${track.title}" from offline vault.`);
      return;
    }

    setSavingOfflineIds((prev) => new Set(prev).add(track.id));
    try {
      const wavBlob = await renderTrackToWavBlob(track, 24);
      const meta = await saveOfflineTrackBlob(track, wavBlob, 'preview');
      setOfflineTracks((prev) => [meta, ...prev.filter((t) => t.id !== meta.id)]);
      showToast(`Saved "${track.title}" for offline playback.`);
    } catch {
      showToast('Failed to save track offline.');
    } finally {
      setSavingOfflineIds((prev) => {
        const next = new Set(prev);
        next.delete(track.id);
        return next;
      });
    }
  };

  const handleImportAudioFile = async (file: File) => {
    const cleanTitle = file.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'Imported Track';
    const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const track: Track = {
      id,
      title: cleanTitle,
      artist: 'Local Import',
      album: 'Offline Vault',
      releaseYear: new Date().getFullYear(),
      genre: 'Personal Audio',
      bpm: 100,
      musicalKey: '—',
      durationSec: 210,
      energy: 0.5,
      valence: 0.5,
      matchReason: 'Uploaded personal audio file stored locally.',
      rootNoteMidi: 57,
    };
    try {
      const meta = await saveOfflineTrackBlob(track, file, 'upload');
      setOfflineTracks((prev) => [meta, ...prev]);
      showToast(`Imported "${cleanTitle}" into Offline Vault.`);
    } catch {
      showToast('Could not import this audio file.');
    }
  };

  // Sign in helper
  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Sign-in could not complete.');
      }
    }
  };

  // Save curated session to Firestore
  const handleSaveSession = async (visibility: 'public' | 'private' = 'public'): Promise<string | null> => {
    if (!session) return null;
    if (!user || !myProfile) {
      showToast('Sign in with Google to save playlists.');
      await handleSignIn();
      return null;
    }

    setSavingPlaylist(true);
    try {
      const created = await savePlaylistToFirestore(myProfile, {
        title: session.playlistTitle,
        subtitle: session.playlistSubtitle,
        mood: session.mood,
        weather: session.weather,
        activity: session.activity,
        energyLevel: session.energyLevel,
        yearStart: session.yearStart,
        yearEnd: session.yearEnd,
        artworkKey: session.artworkKey,
        visibility,
        tracks: session.tracks,
      });
      setMyPlaylists((prev) => [created, ...prev]);
      if (visibility === 'public') {
        setPublicPlaylists((prev) => [created, ...prev]);
      }
      setSavedPlaylistId(created.id);
      showToast(visibility === 'public' ? 'Playlist saved & published.' : 'Playlist saved privately.');
      return created.id;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save playlist.');
      return null;
    } finally {
      setSavingPlaylist(false);
    }
  };

  const handleOpenPlaylistInStudio = (pl: PlaylistRecord) => {
    setSession({
      playlistTitle: pl.title,
      playlistSubtitle: pl.subtitle,
      mood: pl.mood,
      weather: pl.weather,
      activity: pl.activity,
      energyLevel: pl.energyLevel,
      yearStart: pl.yearStart,
      yearEnd: pl.yearEnd,
      artworkKey: pl.artworkKey,
      tracks: pl.tracks,
    });
    setSavedPlaylistId(pl.id);
    setPlayerArtworkKey(pl.artworkKey);
    setActiveView('discover');
    if (pl.tracks[0]) {
      handlePlayTrack(pl.tracks[0], pl.tracks, pl.artworkKey);
    }
  };

  const handleToggleVisibility = async (pl: PlaylistRecord) => {
    const nextVis = pl.visibility === 'public' ? 'private' : 'public';
    await updatePlaylistMetadata(pl.id, { visibility: nextVis });
    setMyPlaylists((prev) => prev.map((item) => (item.id === pl.id ? { ...item, visibility: nextVis } : item)));
    await refreshPublicCommunity();
    showToast(`Playlist set to ${nextVis}.`);
  };

  const handleDeletePlaylist = async (pl: PlaylistRecord) => {
    await deletePlaylistById(pl.id);
    setMyPlaylists((prev) => prev.filter((item) => item.id !== pl.id));
    setPublicPlaylists((prev) => prev.filter((item) => item.id !== pl.id));
    if (savedPlaylistId === pl.id) setSavedPlaylistId(null);
    showToast('Playlist deleted.');
  };

  const handleFollowToggle = async (targetUserId: string, isFollowing: boolean) => {
    if (!user) return;
    if (isFollowing) {
      await unfollowUser(user.uid, targetUserId);
      setFollowing((prev) => prev.filter((f) => f.targetUserId !== targetUserId));
      showToast('Unfollowed profile.');
    } else {
      await followUser(user.uid, targetUserId);
      setFollowing((prev) => [
        ...prev,
        { id: `${user.uid}_${targetUserId}`, followerId: user.uid, targetUserId, createdAt: new Date() },
      ]);
      showToast('Following profile.');
    }
  };

  const handleClonePlaylist = async (pl: PlaylistRecord) => {
    if (!user || !myProfile) return;
    const created = await savePlaylistToFirestore(myProfile, {
      title: `${pl.title} (Copy)`,
      subtitle: pl.subtitle,
      mood: pl.mood,
      weather: pl.weather,
      activity: pl.activity,
      energyLevel: pl.energyLevel,
      yearStart: pl.yearStart,
      yearEnd: pl.yearEnd,
      artworkKey: pl.artworkKey,
      visibility: 'private',
      tracks: pl.tracks,
    });
    setMyPlaylists((prev) => [created, ...prev]);
    showToast('Saved a copy to your Library.');
  };

  const handleUpdateProfile = async (updates: {
    displayName: string;
    handle: string;
    bio: string;
    favoriteMood: string;
    favoriteEra: string;
    isPublic: boolean;
  }) => {
    if (!user || !myProfile) return;
    await updateUserProfile(user.uid, updates);
    setMyProfile({ ...myProfile, ...updates });
    await refreshPublicCommunity();
    showToast('Music profile updated.');
  };

  const handleSeedSampleHistory = async () => {
    if (!user) return;
    await seedSampleListeningHistory(user.uid);
    const events = await fetchListeningEvents(user.uid);
    setListeningEvents(events);
    showToast('Sample listening history recorded.');
  };

  const viewBreadcrumb = NAV_ITEMS.find((item) => item.id === activeView)?.label || 'Studio';

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[228px] shrink-0 border-r border-white/[0.08] bg-[#0b0b0e] sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => setActiveView('discover')}
            className="font-display text-lg font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0"
          >
            Nocturne
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white/[0.08] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'offline' && offlineTracks.length > 0 && (
                  <span className="ml-auto font-mono tabular-nums text-[11px] text-zinc-500">
                    {offlineTracks.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.08] space-y-2">
          {!isOnline && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              Offline Mode
            </div>
          )}

          {authReady && user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <button
                type="button"
                onClick={() => setActiveView('social')}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                {myProfile?.photoUrl || user.photoURL ? (
                  <img
                    src={myProfile?.photoUrl || user.photoURL || ''}
                    alt={myProfile?.displayName || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-white/[0.1] shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-medium text-zinc-200 shrink-0">
                    {(myProfile?.displayName || user.displayName || 'U').charAt(0)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100 truncate">
                    {myProfile?.displayName || user.displayName || 'Listener'}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 truncate">
                    @{myProfile?.handle || 'listener'}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => signOutUser()}
                aria-label="Sign out"
                className="text-zinc-500 hover:text-zinc-100 p-1 rounded shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full py-2 px-3 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] bg-[#0b0b0e] border-r border-white/[0.08] flex flex-col h-full p-4">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <span className="font-display text-lg font-semibold text-zinc-100">Nocturne</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="text-zinc-400 hover:text-zinc-100 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.08] text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="pt-4 border-t border-white/[0.08]">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    signOutUser();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2 px-3 rounded-lg border border-white/[0.1] text-xs text-zinc-300"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    handleSignIn();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 sticky top-0 z-30 bg-[#09090b]/90 backdrop-blur-md border-b border-white/[0.08] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden text-zinc-400 hover:text-zinc-100 p-1 -ml-1"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-display font-semibold text-zinc-100">Nocturne</span>
              <span className="lg:hidden text-zinc-600">/</span>
              <span className="text-zinc-300 font-medium truncate">{viewBreadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {spotifyStatus.connected && (
              <span className="hidden sm:inline text-xs text-emerald-400 whitespace-nowrap">
                Spotify connected
              </span>
            )}
            <button
              type="button"
              onClick={() =>
                session
                  ? setSpotifyModalTarget({
                      id: savedPlaylistId || undefined,
                      title: session.playlistTitle,
                      description: session.playlistSubtitle,
                      tracks: session.tracks,
                    })
                  : setSpotifyModalTarget({
                      title: `${mood} in ${weather}`,
                      description: `Curated with Nocturne`,
                      tracks: myPlaylists[0]?.tracks || [],
                    })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-white/[0.1] text-xs font-medium text-zinc-200 hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#1db954]" />
              Spotify Export
            </button>
          </div>
        </header>

        <main className={`flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-8 py-8 ${currentTrack ? 'pb-28' : 'pb-12'}`}>
          {activeView === 'discover' && (
            <CurateView
              mood={mood}
              setMood={setMood}
              weather={weather}
              setWeather={setWeather}
              activity={activity}
              setActivity={setActivity}
              energyLevel={energyLevel}
              setEnergyLevel={setEnergyLevel}
              yearStart={yearStart}
              yearEnd={yearEnd}
              setYearRange={(s, e) => {
                setYearStart(s);
                setYearEnd(e);
              }}
              liveWeather={liveWeather}
              weatherLoading={weatherLoading}
              onDetectWeather={handleDetectWeather}
              session={session}
              curating={curating}
              curateError={curateError}
              onCurate={handleCurate}
              currentTrackId={currentTrack?.id || null}
              isPlaying={isPlaying}
              onPlayTrack={(track, list) => handlePlayTrack(track, list, session?.artworkKey)}
              offlineIds={offlineIds}
              savingOfflineIds={savingOfflineIds}
              onSaveTrackOffline={handleSaveTrackOffline}
              onOpenSpotifyExport={() =>
                session &&
                setSpotifyModalTarget({
                  id: savedPlaylistId || undefined,
                  title: session.playlistTitle,
                  description: session.playlistSubtitle,
                  tracks: session.tracks,
                })
              }
              onSavePlaylist={() => handleSaveSession('public')}
              savingPlaylist={savingPlaylist}
              savedPlaylistId={savedPlaylistId}
              onOpenShare={() =>
                session &&
                setShareModalTarget({
                  playlistId: savedPlaylistId || undefined,
                  title: session.playlistTitle,
                  subtitle: session.playlistSubtitle,
                  mood: session.mood,
                  weather: session.weather,
                  activity: session.activity,
                  energyLevel: session.energyLevel,
                  yearStart: session.yearStart,
                  yearEnd: session.yearEnd,
                  artworkKey: session.artworkKey,
                  visibility: 'public',
                  tracks: session.tracks,
                  allowPublish: !savedPlaylistId,
                })
              }
            />
          )}

          {activeView === 'library' && (
            <LibraryView
              playlists={myPlaylists}
              isSignedIn={Boolean(user)}
              loading={dataLoading}
              onSignIn={handleSignIn}
              onOpenPlaylist={handleOpenPlaylistInStudio}
              onToggleVisibility={handleToggleVisibility}
              onExportSpotify={(pl) =>
                setSpotifyModalTarget({
                  id: pl.id,
                  title: pl.title,
                  description: pl.subtitle,
                  tracks: pl.tracks,
                })
              }
              onSharePlaylist={(pl) =>
                setShareModalTarget({
                  playlistId: pl.id,
                  title: pl.title,
                  subtitle: pl.subtitle,
                  mood: pl.mood,
                  weather: pl.weather,
                  activity: pl.activity,
                  energyLevel: pl.energyLevel,
                  yearStart: pl.yearStart,
                  yearEnd: pl.yearEnd,
                  artworkKey: pl.artworkKey,
                  visibility: pl.visibility,
                  tracks: pl.tracks,
                })
              }
              onDeletePlaylist={handleDeletePlaylist}
              onGoToStudio={() => setActiveView('discover')}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsView
              events={listeningEvents}
              loading={dataLoading}
              isSignedIn={Boolean(user)}
              onSignIn={handleSignIn}
              onSeedSampleHistory={handleSeedSampleHistory}
            />
          )}

          {activeView === 'social' && (
            <SocialView
              currentUserId={user?.uid || null}
              myProfile={myProfile}
              publicProfiles={publicProfiles}
              publicPlaylists={publicPlaylists}
              following={following}
              followers={followers}
              onSignIn={handleSignIn}
              onUpdateProfile={handleUpdateProfile}
              onFollowToggle={handleFollowToggle}
              onPlayPlaylist={handleOpenPlaylistInStudio}
              onClonePlaylist={handleClonePlaylist}
              onSharePlaylist={(pl) =>
                setShareModalTarget({
                  playlistId: pl.id,
                  title: pl.title,
                  subtitle: pl.subtitle,
                  mood: pl.mood,
                  weather: pl.weather,
                  activity: pl.activity,
                  energyLevel: pl.energyLevel,
                  yearStart: pl.yearStart,
                  yearEnd: pl.yearEnd,
                  artworkKey: pl.artworkKey,
                  visibility: pl.visibility,
                  tracks: pl.tracks,
                })
              }
            />
          )}

          {activeView === 'offline' && (
            <OfflineView
              offlineTracks={offlineTracks}
              isOnline={isOnline}
              currentTrackId={currentTrack?.id || null}
              isPlaying={isPlaying}
              onPlayOfflineTrack={(meta) =>
                handlePlayTrack(
                  offlineMetaToTrack(meta),
                  offlineTracks.map(offlineMetaToTrack),
                  'vinyl_studio',
                )
              }
              onRemoveTrack={async (id) => {
                await removeOfflineTrack(id);
                setOfflineTracks((prev) => prev.filter((t) => t.id !== id));
                showToast('Removed track from Offline Vault.');
              }}
              onClearAll={async () => {
                await clearAllOfflineTracks();
                setOfflineTracks([]);
                showToast('Offline Vault cleared.');
              }}
              onImportAudioFile={handleImportAudioFile}
              onGoToStudio={() => setActiveView('discover')}
            />
          )}
        </main>
      </div>

      {/* Bottom Persistent Audio Player */}
      <AudioPlayerBar
        track={currentTrack}
        artworkKey={playerArtworkKey}
        isPlaying={isPlaying}
        isLoading={audioLoading}
        isOfflineCached={currentTrack ? offlineIds.has(currentTrack.id) : false}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        onTogglePlay={handleTogglePlay}
        onPrev={() => handleStepTrack(-1)}
        onNext={() => handleStepTrack(1)}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && muted) setMuted(false);
        }}
        onToggleMute={() => setMuted((m) => !m)}
      />

      {/* Spotify Export Modal */}
      {spotifyModalTarget && (
        <SpotifyModal
          open={Boolean(spotifyModalTarget)}
          onClose={() => setSpotifyModalTarget(null)}
          title={spotifyModalTarget.title}
          description={spotifyModalTarget.description}
          tracks={spotifyModalTarget.tracks}
          status={spotifyStatus}
          onRefreshStatus={refreshSpotifyStatus}
          onExportSuccess={async (url) => {
            if (spotifyModalTarget.id && user) {
              await updatePlaylistMetadata(spotifyModalTarget.id, { spotifyUrl: url });
              setMyPlaylists((prev) =>
                prev.map((p) => (p.id === spotifyModalTarget.id ? { ...p, spotifyUrl: url } : p)),
              );
            }
            showToast('Playlist exported to Spotify.');
          }}
        />
      )}

      {/* Share Modal */}
      {shareModalTarget && (
        <ShareModal
          open={Boolean(shareModalTarget)}
          onClose={() => setShareModalTarget(null)}
          playlistId={shareModalTarget.playlistId}
          title={shareModalTarget.title}
          subtitle={shareModalTarget.subtitle}
          mood={shareModalTarget.mood}
          weather={shareModalTarget.weather}
          activity={shareModalTarget.activity}
          energyLevel={shareModalTarget.energyLevel}
          yearStart={shareModalTarget.yearStart}
          yearEnd={shareModalTarget.yearEnd}
          artworkKey={shareModalTarget.artworkKey}
          visibility={shareModalTarget.visibility}
          tracks={shareModalTarget.tracks}
          onMakePublicAndSave={
            shareModalTarget.allowPublish ? () => handleSaveSession('public') : undefined
          }
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed top-18 right-4 md:right-6 z-50 bg-[#18181b] border border-white/[0.12] text-zinc-100 text-xs px-4 py-2.5 rounded-lg shadow-xl max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
