import React from 'react';
import {
  Play,
  Share2,
  ExternalLink,
  Trash2,
  Globe,
  Lock,
  Library,
} from 'lucide-react';
import { ARTWORK_MAP } from '../constants';
import type { PlaylistRecord } from '../types';

interface LibraryViewProps {
  playlists: PlaylistRecord[];
  isSignedIn: boolean;
  loading: boolean;
  onSignIn: () => void;
  onOpenPlaylist: (pl: PlaylistRecord) => void;
  onToggleVisibility: (pl: PlaylistRecord) => void;
  onExportSpotify: (pl: PlaylistRecord) => void;
  onSharePlaylist: (pl: PlaylistRecord) => void;
  onDeletePlaylist: (pl: PlaylistRecord) => void;
  onGoToStudio: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  playlists,
  isSignedIn,
  loading,
  onSignIn,
  onOpenPlaylist,
  onToggleVisibility,
  onExportSpotify,
  onSharePlaylist,
  onDeletePlaylist,
  onGoToStudio,
}) => {
  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-100">
          Saved Playlists
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Manage your contextual playlists, toggle public sharing links, or export directly to Spotify.
        </p>
      </div>

      {!isSignedIn ? (
        <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-10 space-y-4">
          <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-zinc-300">
            <Library className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Sign in to save your library
            </h2>
            <p className="text-sm text-zinc-400">
              Saved playlists sync across devices and can be shared publicly with friends.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl bg-[#111114] border border-white/[0.06] animate-pulse" />
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-10 space-y-4">
          <h2 className="font-display text-lg font-semibold text-zinc-100">
            Your library is empty
          </h2>
          <p className="text-sm text-zinc-400 max-w-md">
            Curate a session in the Studio and click Save to keep it here permanently.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white transition-colors"
          >
            Open Session Studio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {playlists.map((pl) => (
            <article
              key={pl.id}
              className="border border-white/[0.08] bg-[#111114] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div className="p-5 space-y-4">
                <div className="flex gap-4">
                  <img
                    src={ARTWORK_MAP[pl.artworkKey]}
                    alt={pl.title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-lg object-cover shrink-0 border border-white/[0.08]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] font-mono tabular-nums text-zinc-400 truncate">
                      {pl.mood} · {pl.weather} · {pl.yearStart}–{pl.yearEnd}
                    </div>
                    <h2 className="font-display text-base font-semibold text-zinc-100 truncate">
                      {pl.title}
                    </h2>
                    <div className="text-xs text-zinc-400">
                      {pl.activity} · Level {pl.energyLevel} · {pl.trackCount} tracks
                    </div>
                  </div>
                </div>

                {pl.spotifyUrl && (
                  <a
                    href={pl.spotifyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300"
                  >
                    Open exported Spotify playlist
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="border-t border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenPlaylist(pl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-100 text-zinc-950 text-xs font-medium hover:bg-white transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleVisibility(pl)}
                    title={pl.visibility === 'public' ? 'Switch to private' : 'Switch to public'}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                  >
                    {pl.visibility === 'public' ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    {pl.visibility === 'public' ? 'Public' : 'Private'}
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onExportSpotify(pl)}
                    aria-label={`Export ${pl.title} to Spotify`}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-emerald-400 hover:bg-white/[0.06] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSharePlaylist(pl)}
                    aria-label={`Share ${pl.title}`}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(pl)}
                    aria-label={`Delete ${pl.title}`}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/[0.06] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
