import React, { useRef } from 'react';
import {
  Play,
  Pause,
  Trash2,
  Upload,
  HardDrive,
  WifiOff,
  Wifi,
} from 'lucide-react';
import { formatBytes, formatDuration } from '../constants';
import type { OfflineTrackMeta, Track } from '../types';

interface OfflineViewProps {
  offlineTracks: OfflineTrackMeta[];
  isOnline: boolean;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayOfflineTrack: (meta: OfflineTrackMeta) => void;
  onRemoveTrack: (id: string) => void;
  onClearAll: () => void;
  onImportAudioFile: (file: File) => void;
  onGoToStudio: () => void;
}

export const OfflineView: React.FC<OfflineViewProps> = ({
  offlineTracks,
  isOnline,
  currentTrackId,
  isPlaying,
  onPlayOfflineTrack,
  onRemoveTrack,
  onClearAll,
  onImportAudioFile,
  onGoToStudio,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const totalBytes = offlineTracks.reduce((sum, t) => sum + (t.sizeBytes || 0), 0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportAudioFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-100">
            Offline Vault
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Tracks saved locally in IndexedDB remain playable without an internet connection.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Local Audio
          </button>
          {offlineTracks.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="px-3.5 py-2 rounded-lg border border-white/[0.1] text-xs text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 transition-colors whitespace-nowrap shrink-0"
            >
              Clear Vault
            </button>
          )}
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-white/[0.08] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] bg-[#111114]">
        <div className="p-5 flex items-center gap-3">
          {isOnline ? (
            <Wifi className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <WifiOff className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <div>
            <div className="text-xs text-zinc-400">Connection</div>
            <div className="text-sm font-medium text-zinc-100 mt-0.5">
              {isOnline ? 'Online' : 'Offline Mode — Playing from cache'}
            </div>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-zinc-400">Cached Tracks</div>
          <div className="font-mono tabular-nums text-xl font-semibold text-zinc-100 mt-0.5">
            {offlineTracks.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-zinc-400">Local Storage Used</div>
          <div className="font-mono tabular-nums text-xl font-semibold text-zinc-100 mt-0.5">
            {formatBytes(totalBytes)}
          </div>
        </div>
      </div>

      {offlineTracks.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-10 space-y-4">
          <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-zinc-300">
            <HardDrive className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              No tracks stored offline yet
            </h2>
            <p className="text-sm text-zinc-400">
              Click Save on any curated track in the Studio to cache its playable preview offline, or import your own MP3/WAV/M4A files directly.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white transition-colors"
          >
            Browse Studio Tracks
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto border border-white/[0.08] bg-[#111114] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] font-medium text-zinc-500">
                <th className="py-3 pl-4 pr-3 w-12"></th>
                <th className="py-3 pr-4">Track</th>
                <th className="py-3 pr-4 hidden sm:table-cell">Source</th>
                <th className="py-3 pr-4 text-right hidden md:table-cell">Year</th>
                <th className="py-3 pr-4 text-right">Size</th>
                <th className="py-3 pr-4 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {offlineTracks.map((meta) => {
                const active = currentTrackId === meta.id;
                return (
                  <tr
                    key={meta.id}
                    className={`transition-colors ${active ? 'bg-white/[0.04]' : 'hover:bg-white/[0.02]'}`}
                  >
                    <td className="py-3 pl-4 pr-3">
                      <button
                        type="button"
                        onClick={() => onPlayOfflineTrack(meta)}
                        aria-label={active && isPlaying ? `Pause ${meta.title}` : `Play ${meta.title}`}
                        className="w-8 h-8 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08]"
                      >
                        {active && isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 pr-4 min-w-[180px]">
                      <div className="text-sm font-medium text-zinc-100 truncate">{meta.title}</div>
                      <div className="text-xs text-zinc-400 truncate">
                        {meta.artist} · {formatDuration(meta.durationSec)}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-400 hidden sm:table-cell whitespace-nowrap">
                      {meta.source === 'upload' ? 'Local Audio File' : 'Cached Preview'}
                    </td>
                    <td className="py-3 pr-4 text-xs font-mono tabular-nums text-zinc-400 text-right hidden md:table-cell">
                      {meta.releaseYear}
                    </td>
                    <td className="py-3 pr-4 text-xs font-mono tabular-nums text-zinc-300 text-right">
                      {formatBytes(meta.sizeBytes)}
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveTrack(meta.id)}
                        aria-label={`Remove ${meta.title} from offline vault`}
                        className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-white/[0.06] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export function offlineMetaToTrack(meta: OfflineTrackMeta): Track {
  return {
    id: meta.id,
    title: meta.title,
    artist: meta.artist,
    album: meta.album,
    releaseYear: meta.releaseYear,
    genre: meta.genre,
    bpm: meta.bpm,
    musicalKey: meta.musicalKey,
    durationSec: meta.durationSec,
    energy: meta.energy,
    valence: meta.valence,
    matchReason: meta.source === 'upload' ? 'Imported personal audio file.' : 'Saved offline soundscape preview.',
    rootNoteMidi: meta.rootNoteMidi,
  };
}
