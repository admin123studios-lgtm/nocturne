import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Loader2, BarChart3 } from 'lucide-react';
import type { ListeningEvent } from '../types';

type TimeRange = '7D' | '30D' | '90D' | 'ALL';

interface AnalyticsViewProps {
  events: ListeningEvent[];
  loading: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSeedSampleHistory: () => Promise<void>;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#111114',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '8px',
  color: '#f4f4f5',
  fontSize: '12px',
  fontFamily: "'JetBrains Mono', monospace",
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  events,
  loading,
  isSignedIn,
  onSignIn,
  onSeedSampleHistory,
}) => {
  const [range, setRange] = useState<TimeRange>('30D');
  const [seeding, setSeeding] = useState(false);

  const filtered = useMemo(() => {
    if (range === 'ALL') return events;
    const days = range === '7D' ? 7 : range === '30D' ? 30 : 90;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return events.filter((ev) => ev.playedAt.getTime() >= cutoff);
  }, [events, range]);

  const metrics = useMemo(() => {
    const totalMinutes = filtered.reduce((sum, ev) => sum + (ev.listenedMinutes || 0), 0);
    const tracksPlayed = filtered.length;
    const avgYear =
      tracksPlayed > 0
        ? Math.round(filtered.reduce((sum, ev) => sum + ev.releaseYear, 0) / tracksPlayed)
        : 0;

    const moodMap = new Map<string, number>();
    const activityMap = new Map<string, number>();
    const decadeMap = new Map<string, number>();
    const artistMap = new Map<string, { artist: string; plays: number; minutes: number; lastMood: string }>();
    const timelineMap = new Map<string, number>();

    for (const ev of filtered) {
      moodMap.set(ev.mood, (moodMap.get(ev.mood) || 0) + ev.listenedMinutes);
      activityMap.set(ev.activity, (activityMap.get(ev.activity) || 0) + ev.listenedMinutes);
      const dec = `${Math.floor(ev.releaseYear / 10) * 10}s`;
      decadeMap.set(dec, (decadeMap.get(dec) || 0) + 1);

      const dayKey = ev.playedAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      timelineMap.set(dayKey, Number(((timelineMap.get(dayKey) || 0) + ev.listenedMinutes).toFixed(1)));

      const existing = artistMap.get(ev.artist) || {
        artist: ev.artist,
        plays: 0,
        minutes: 0,
        lastMood: ev.mood,
      };
      existing.plays += 1;
      existing.minutes += ev.listenedMinutes;
      existing.lastMood = ev.mood;
      artistMap.set(ev.artist, existing);
    }

    const moodData = Array.from(moodMap.entries())
      .map(([name, minutes]) => ({ name, minutes: Number(minutes.toFixed(1)) }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 6);

    const activityData = Array.from(activityMap.entries())
      .map(([name, minutes]) => ({ name, minutes: Number(minutes.toFixed(1)) }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 6);

    const decadeData = Array.from(decadeMap.entries())
      .map(([decade, plays]) => ({ decade, plays }))
      .sort((a, b) => a.decade.localeCompare(b.decade));

    const timelineData = Array.from(timelineMap.entries())
      .map(([date, minutes]) => ({ date, minutes }))
      .reverse();

    const topArtists = Array.from(artistMap.values())
      .sort((a, b) => b.plays - a.plays || b.minutes - a.minutes)
      .slice(0, 8);

    const topMood = moodData[0]?.name || '—';

    return {
      totalMinutes: Number(totalMinutes.toFixed(1)),
      tracksPlayed,
      avgYear,
      topMood,
      moodData,
      activityData,
      decadeData,
      timelineData,
      topArtists,
    };
  }, [filtered]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSampleHistory();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-100">
            Listening Analytics
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Track your listening minutes, mood patterns, activities, and release era tendencies over time.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#111114] border border-white/[0.08] rounded-lg self-start">
          {(['7D', '30D', '90D', 'ALL'] as TimeRange[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRange(item)}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                range === item
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {item === 'ALL' ? 'All Time' : item}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[#111114] border border-white/[0.06] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-10 space-y-4">
          <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-zinc-300">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              No listening history recorded yet
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Every track you play is automatically logged to build your timeline, mood distribution, and era charts.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            {isSignedIn ? (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white disabled:opacity-50 transition-colors"
              >
                {seeding && <Loader2 className="w-4 h-4 animate-spin" />}
                {seeding ? 'Recording...' : 'Record Sample History'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white transition-colors"
              >
                Sign in to sync history
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-white/[0.08] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08] bg-[#111114]">
            <div className="p-5">
              <div className="text-xs text-zinc-400">Minutes Listened</div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-100 mt-1.5">
                {metrics.totalMinutes}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-zinc-400">Tracks Played</div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-100 mt-1.5">
                {metrics.tracksPlayed}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-zinc-400">Average Release Year</div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-100 mt-1.5">
                {metrics.avgYear || '—'}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-zinc-400">Dominant Mood</div>
              <div className="font-display text-2xl font-semibold text-zinc-100 mt-1.5 truncate">
                {metrics.topMood}
              </div>
            </div>
          </div>

          {/* Primary Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-base font-semibold text-zinc-100">
                  Listening Time Over Period
                </h2>
                <span className="text-xs text-zinc-500 font-mono">Minutes / day</span>
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={metrics.timelineData}>
                    <defs>
                      <linearGradient id="nocturneArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f4f4f5" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#f4f4f5" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="date" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} width={34} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="minutes"
                      stroke="#f4f4f5"
                      strokeWidth={1.75}
                      fillOpacity={1}
                      fill="url(#nocturneArea)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-base font-semibold text-zinc-100">
                  Release Era Distribution
                </h2>
                <span className="text-xs text-zinc-500 font-mono">Tracks / decade</span>
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.decadeData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="decade" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} width={34} allowDecimals={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="plays" fill="#d4d4d8" radius={[4, 4, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Mood + Activity Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-zinc-100">Minutes by Mood</h2>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.moodData} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                    <XAxis type="number" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="name" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} width={86} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="minutes" fill="#22c55e" radius={[0, 4, 4, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-zinc-100">Minutes by Activity</h2>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.activityData} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                    <XAxis type="number" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="name" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} width={86} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="minutes" fill="#a1a1aa" radius={[0, 4, 4, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Artists Table */}
          <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-zinc-100">Most Played Artists</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] text-zinc-500 font-medium">
                    <th className="py-2 pr-4">Artist</th>
                    <th className="py-2 pr-4">Primary Mood</th>
                    <th className="py-2 pr-4 text-right">Plays</th>
                    <th className="py-2 text-right">Minutes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {metrics.topArtists.map((item) => (
                    <tr key={item.artist} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-2.5 pr-4 text-sm text-zinc-100 font-medium">{item.artist}</td>
                      <td className="py-2.5 pr-4 text-xs text-zinc-400">{item.lastMood}</td>
                      <td className="py-2.5 pr-4 text-xs font-mono tabular-nums text-zinc-300 text-right">
                        {item.plays}
                      </td>
                      <td className="py-2.5 text-xs font-mono tabular-nums text-zinc-400 text-right">
                        {item.minutes.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
