import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  HardDrive,
  Loader2,
} from 'lucide-react';
import { ARTWORK_MAP, formatDuration } from '../constants';
import type { ArtworkKey, Track } from '../types';

interface AudioPlayerBarProps {
  track: Track | null;
  artworkKey: ArtworkKey;
  isPlaying: boolean;
  isLoading: boolean;
  isOfflineCached: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  track,
  artworkKey,
  isPlaying,
  isLoading,
  isOfflineCached,
  currentTime,
  duration,
  volume,
  muted,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
}) => {
  if (!track) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer
      aria-label="Audio Player"
      className="fixed bottom-0 left-0 right-0 z-40 h-[72px] bg-[#09090b]/95 backdrop-blur-md border-t border-white/[0.08] px-4 md:px-6 flex items-center justify-between gap-4"
    >
      {/* Left: Track info */}
      <div className="flex items-center gap-3 min-w-0 flex-1 max-w-[320px]">
        <div className="w-11 h-11 rounded-md overflow-hidden shrink-0 bg-zinc-900 border border-white/[0.06]">
          <img
            src={ARTWORK_MAP[artworkKey]}
            alt={track.album}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium text-zinc-100 truncate">{track.title}</div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-400 truncate">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{track.releaseYear}</span>
            {isOfflineCached && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-400 shrink-0">
                  <HardDrive className="w-3 h-3" />
                  Offline
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Center: Transport + Scrubber */}
      <div className="flex flex-col items-center gap-1 flex-1 max-w-xl">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="text-zinc-400 hover:text-zinc-100 transition-colors p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-full bg-zinc-100 text-zinc-950 flex items-center justify-center hover:bg-white transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="text-zinc-400 hover:text-zinc-100 transition-colors p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2.5 w-full">
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 w-9 text-right">
            {formatDuration(currentTime)}
          </span>
          <div className="relative flex-1 h-4 flex items-center">
            <div className="w-full h-[3px] bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-zinc-100 transition-[width] duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 24}
              step={0.1}
              value={Math.min(currentTime, duration || 24)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek audio position"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 w-9">
            {formatDuration(duration)}
          </span>
        </div>
      </div>

      {/* Right: Volume */}
      <div className="hidden md:flex items-center gap-2.5 w-[150px] justify-end shrink-0">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
          className="text-zinc-400 hover:text-zinc-100 transition-colors p-1"
        >
          {muted || volume === 0 ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={muted ? 0 : volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          aria-label="Volume"
          className="nocturne-range w-24 h-1 bg-zinc-800 rounded-full accent-zinc-100"
        />
      </div>
    </footer>
  );
};
