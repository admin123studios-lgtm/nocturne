import React, { useState } from 'react';
import {
  Play,
  Pause,
  LocateFixed,
  Loader2,
  BookmarkPlus,
  Share2,
  HardDrive,
  Check,
  ExternalLink,
  Disc3,
} from 'lucide-react';
import {
  ACTIVITIES,
  ARTWORK_MAP,
  ENERGY_LEVELS,
  ERA_PRESETS,
  MOODS,
  WEATHERS,
  formatDuration,
} from '../constants';
import type { CuratedSession, Track, WeatherInfo } from '../types';

interface CurateViewProps {
  mood: string;
  setMood: (m: string) => void;
  weather: string;
  setWeather: (w: string) => void;
  activity: string;
  setActivity: (a: string) => void;
  energyLevel: number;
  setEnergyLevel: (e: number) => void;
  yearStart: number;
  yearEnd: number;
  setYearRange: (start: number, end: number) => void;
  liveWeather: WeatherInfo | null;
  weatherLoading: boolean;
  onDetectWeather: () => void;
  session: CuratedSession | null;
  curating: boolean;
  curateError: string | null;
  onCurate: () => void;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track, list: Track[]) => void;
  offlineIds: Set<string>;
  savingOfflineIds: Set<string>;
  onSaveTrackOffline: (track: Track) => void;
  onOpenSpotifyExport: () => void;
  onSavePlaylist: () => void;
  savingPlaylist: boolean;
  savedPlaylistId: string | null;
  onOpenShare: () => void;
}

export const CurateView: React.FC<CurateViewProps> = ({
  mood,
  setMood,
  weather,
  setWeather,
  activity,
  setActivity,
  energyLevel,
  setEnergyLevel,
  yearStart,
  yearEnd,
  setYearRange,
  liveWeather,
  weatherLoading,
  onDetectWeather,
  session,
  curating,
  curateError,
  onCurate,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  offlineIds,
  savingOfflineIds,
  onSaveTrackOffline,
  onOpenSpotifyExport,
  onSavePlaylist,
  savingPlaylist,
  savedPlaylistId,
  onOpenShare,
}) => {
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);

  const selectedEnergyMeta = ENERGY_LEVELS.find((item) => item.level === energyLevel) || ENERGY_LEVELS[2];
  const minYear = 1950;
  const maxYear = 2026;
  const leftPercent = ((yearStart - minYear) / (maxYear - minYear)) * 100;
  const rightPercent = ((yearEnd - minYear) / (maxYear - minYear)) * 100;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-8 items-start">
      {/* Left: Studio Context Controls */}
      <section aria-label="Curation Parameters" className="space-y-6 xl:sticky xl:top-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-100">
            Session Studio
          </h1>
          <p className="text-sm text-zinc-400">
            Dial mood, weather, activity, energy, and release era to build a matching playlist.
          </p>
        </div>

        {/* 1. Mood */}
        <div className="space-y-2.5 border-t border-white/[0.08] pt-5">
          <div className="flex items-baseline justify-between">
            <label className="text-xs font-medium text-zinc-300">Mood</label>
            <span className="text-xs text-zinc-500">{mood}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {MOODS.map((m) => {
              const active = mood === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#111114] text-zinc-300 border-white/[0.08] hover:border-white/20 hover:text-zinc-100'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Weather */}
        <div className="space-y-2.5 border-t border-white/[0.08] pt-5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-zinc-300">Current Weather</label>
            <button
              type="button"
              onClick={onDetectWeather}
              disabled={weatherLoading}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              {weatherLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              {weatherLoading ? 'Locating...' : 'Detect'}
            </button>
          </div>
          {liveWeather && (
            <div className="text-xs text-zinc-400 font-mono tabular-nums">
              Local: {liveWeather.condition} · {liveWeather.temperatureC}°C · {liveWeather.windKmh} km/h
            </div>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            {WEATHERS.map((w) => {
              const active = weather === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeather(w)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#111114] text-zinc-300 border-white/[0.08] hover:border-white/20 hover:text-zinc-100'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Activity Type */}
        <div className="space-y-2.5 border-t border-white/[0.08] pt-5">
          <div className="flex items-baseline justify-between">
            <label className="text-xs font-medium text-zinc-300">Activity Type</label>
            <span className="text-xs text-zinc-500">{activity}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ACTIVITIES.map((a) => {
              const active = activity === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => setActivity(a)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#111114] text-zinc-300 border-white/[0.08] hover:border-white/20 hover:text-zinc-100'
                  }`}
                >
                  {a}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Energy / Intensity Level */}
        <div className="space-y-2.5 border-t border-white/[0.08] pt-5">
          <div className="flex items-baseline justify-between">
            <label className="text-xs font-medium text-zinc-300">Energy Level</label>
            <span className="text-xs text-zinc-400 font-mono tabular-nums">
              {energyLevel}/5 · {selectedEnergyMeta.label}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {ENERGY_LEVELS.map((item) => {
              const filled = item.level <= energyLevel;
              return (
                <button
                  key={item.level}
                  type="button"
                  onClick={() => setEnergyLevel(item.level)}
                  className={`h-10 rounded-lg border font-mono tabular-nums text-xs font-medium transition-colors ${
                    filled
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#111114] text-zinc-500 border-white/[0.08] hover:border-white/20 hover:text-zinc-200'
                  }`}
                >
                  {item.level}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-zinc-500">{selectedEnergyMeta.detail}</p>
        </div>

        {/* 5. Release Timeline */}
        <div className="space-y-3 border-t border-white/[0.08] pt-5">
          <div className="flex items-baseline justify-between">
            <label className="text-xs font-medium text-zinc-300">Release Timeline</label>
            <span className="text-xs font-mono tabular-nums text-zinc-100">
              {yearStart} — {yearEnd}
            </span>
          </div>

          <div className="relative h-6 flex items-center">
            <div className="absolute left-0 right-0 h-[3px] bg-zinc-800 rounded-full" />
            <div
              className="absolute h-[3px] bg-zinc-100 rounded-full"
              style={{ left: `${leftPercent}%`, right: `${100 - rightPercent}%` }}
            />
            <input
              type="range"
              min={minYear}
              max={maxYear}
              value={yearStart}
              aria-label="Release start year"
              onChange={(e) => {
                const val = Number(e.target.value);
                setYearRange(Math.min(val, yearEnd - 1), yearEnd);
              }}
              className="nocturne-range absolute inset-0 w-full pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
            />
            <input
              type="range"
              min={minYear}
              max={maxYear}
              value={yearEnd}
              aria-label="Release end year"
              onChange={(e) => {
                const val = Number(e.target.value);
                setYearRange(yearStart, Math.max(val, yearStart + 1));
              }}
              className="nocturne-range absolute inset-0 w-full pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ERA_PRESETS.map((preset) => {
              const active = yearStart === preset.start && yearEnd === preset.end;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setYearRange(preset.start, preset.end)}
                  className={`px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                      : 'bg-transparent text-zinc-400 border-white/[0.08] hover:text-zinc-100 hover:border-white/20'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Generate CTA */}
        <button
          type="button"
          onClick={onCurate}
          disabled={curating}
          className="w-full py-3 px-4 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
        >
          {curating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Curating tracks...
            </>
          ) : (
            'Curate Playlist'
          )}
        </button>

        {curateError && (
          <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2.5">
            {curateError}
          </p>
        )}
      </section>

      {/* Right: Curated Session Output */}
      <section aria-label="Curated Playlist" className="min-w-0">
        {curating ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end pb-6 border-b border-white/[0.08]">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-lg bg-zinc-900 animate-pulse shrink-0" />
              <div className="space-y-3 flex-1 w-full">
                <div className="h-4 w-48 bg-zinc-900 rounded animate-pulse" />
                <div className="h-9 w-72 bg-zinc-900 rounded animate-pulse" />
                <div className="h-4 w-full max-w-md bg-zinc-900 rounded animate-pulse" />
              </div>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-14 flex items-center gap-4">
                  <div className="w-6 h-4 bg-zinc-900 rounded animate-pulse" />
                  <div className="h-4 flex-1 max-w-xs bg-zinc-900 rounded animate-pulse" />
                  <div className="h-4 w-24 bg-zinc-900 rounded animate-pulse hidden md:block" />
                  <div className="h-4 w-12 bg-zinc-900 rounded animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        ) : !session ? (
          <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-10 md:p-14 flex flex-col items-start gap-6">
            <img
              src={ARTWORK_MAP.rain_night}
              alt="Minimalist rain studio atmosphere"
              referrerPolicy="no-referrer"
              className="w-28 h-28 rounded-lg object-cover border border-white/[0.08]"
            />
            <div className="space-y-2 max-w-lg">
              <h2 className="font-display text-2xl font-semibold text-zinc-100 text-balance">
                Soundtrack built for this exact moment
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Choose your mood, local weather, activity, energy intensity, and release year window on the left. Nocturne curates real tracks, synthesizes offline-cacheable soundscape previews, logs your listening analytics, and exports directly to Spotify.
              </p>
            </div>
            <button
              type="button"
              onClick={onCurate}
              className="px-5 py-2.5 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white transition-colors"
            >
              Generate First Session
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Playlist Header */}
            <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end pb-6 border-b border-white/[0.08]">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-lg overflow-hidden shrink-0 border border-white/[0.08] bg-zinc-900">
                <img
                  src={ARTWORK_MAP[session.artworkKey]}
                  alt={session.playlistTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="text-xs text-zinc-400 font-mono tabular-nums">
                  {session.mood} · {session.weather} · {session.activity} · Level {session.energyLevel} · {session.yearStart}–{session.yearEnd}
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-100 text-balance">
                  {session.playlistTitle}
                </h2>
                <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                  {session.playlistSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => session.tracks[0] && onPlayTrack(session.tracks[0], session.tracks)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play Session
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSpotifyExport}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1db954]/15 text-[#4ade80] border border-[#1db954]/30 text-xs font-semibold hover:bg-[#1db954]/25 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Export to Spotify
                  </button>
                  <button
                    type="button"
                    onClick={onSavePlaylist}
                    disabled={savingPlaylist}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/[0.1] text-zinc-200 text-xs font-medium hover:bg-white/[0.05] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {savedPlaylistId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Saved
                      </>
                    ) : savingPlaylist ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Save
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenShare}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/[0.1] text-zinc-200 text-xs font-medium hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share
                  </button>
                </div>
              </div>
            </div>

            {/* Tracklist Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 pr-3 w-10">#</th>
                    <th className="py-2.5 pr-4">Track</th>
                    <th className="py-2.5 pr-4 hidden md:table-cell">Genre</th>
                    <th className="py-2.5 pr-4 text-right hidden sm:table-cell">Year</th>
                    <th className="py-2.5 pr-4 text-right hidden lg:table-cell">BPM</th>
                    <th className="py-2.5 pr-4 text-right">Time</th>
                    <th className="py-2.5 text-right w-24">Offline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {session.tracks.map((track, idx) => {
                    const active = currentTrackId === track.id;
                    const cached = offlineIds.has(track.id);
                    const caching = savingOfflineIds.has(track.id);
                    const expanded = expandedTrackId === track.id;
                    return (
                      <React.Fragment key={track.id}>
                        <tr
                          className={`group transition-colors ${
                            active ? 'bg-white/[0.04]' : 'hover:bg-white/[0.025]'
                          }`}
                        >
                          <td className="py-3 pr-3 align-middle">
                            <button
                              type="button"
                              onClick={() => onPlayTrack(track, session.tracks)}
                              aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                              className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                            >
                              {active && isPlaying ? (
                                <Pause className="w-3.5 h-3.5 fill-current text-zinc-100" />
                              ) : active ? (
                                <Play className="w-3.5 h-3.5 fill-current text-zinc-100 ml-0.5" />
                              ) : (
                                <>
                                  <span className="font-mono tabular-nums text-xs group-hover:hidden">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <Play className="w-3.5 h-3.5 fill-current hidden group-hover:block ml-0.5" />
                                </>
                              )}
                            </button>
                          </td>
                          <td className="py-3 pr-4 align-middle min-w-[200px]">
                            <button
                              type="button"
                              onClick={() => setExpandedTrackId(expanded ? null : track.id)}
                              className="text-left w-full"
                            >
                              <div className={`text-sm font-medium truncate ${active ? 'text-white' : 'text-zinc-100'}`}>
                                {track.title}
                              </div>
                              <div className="text-xs text-zinc-400 truncate">
                                {track.artist} · {track.album}
                              </div>
                            </button>
                          </td>
                          <td className="py-3 pr-4 text-xs text-zinc-400 hidden md:table-cell whitespace-nowrap">
                            {track.genre}
                          </td>
                          <td className="py-3 pr-4 text-xs font-mono tabular-nums text-zinc-300 text-right hidden sm:table-cell">
                            {track.releaseYear}
                          </td>
                          <td className="py-3 pr-4 text-xs font-mono tabular-nums text-zinc-400 text-right hidden lg:table-cell">
                            {track.bpm}
                          </td>
                          <td className="py-3 pr-4 text-xs font-mono tabular-nums text-zinc-400 text-right">
                            {formatDuration(track.durationSec)}
                          </td>
                          <td className="py-3 text-right align-middle">
                            <button
                              type="button"
                              onClick={() => onSaveTrackOffline(track)}
                              disabled={caching}
                              aria-label={cached ? `${track.title} saved offline` : `Save ${track.title} offline`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 ${
                                cached
                                  ? 'text-emerald-400 hover:bg-emerald-500/10'
                                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                              }`}
                            >
                              {caching ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : cached ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <HardDrive className="w-3.5 h-3.5" />
                              )}
                              <span className="hidden sm:inline">
                                {caching ? 'Caching' : cached ? 'Saved' : 'Save'}
                              </span>
                            </button>
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="bg-white/[0.02]">
                            <td colSpan={7} className="px-4 py-3 text-xs text-zinc-400">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <span>{track.matchReason}</span>
                                <span className="font-mono tabular-nums text-zinc-500 shrink-0">
                                  Key: {track.musicalKey} · Energy {Math.round(track.energy * 100)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-2 text-xs text-zinc-500 pt-2">
              <Disc3 className="w-3.5 h-3.5 shrink-0" />
              <span>
                In-app previews synthesize ambient soundscapes matched to each track’s tempo, key, and energy so you can cache and play tracks offline immediately.
              </span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
