import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  UserCheck,
  Play,
  BookmarkPlus,
  Share2,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import { ARTWORK_MAP, MOODS, ERA_PRESETS } from '../constants';
import type { FollowRecord, MusicProfile, PlaylistRecord } from '../types';

interface SocialViewProps {
  currentUserId: string | null;
  myProfile: MusicProfile | null;
  publicProfiles: MusicProfile[];
  publicPlaylists: PlaylistRecord[];
  following: FollowRecord[];
  followers: FollowRecord[];
  onSignIn: () => void;
  onUpdateProfile: (updates: {
    displayName: string;
    handle: string;
    bio: string;
    favoriteMood: string;
    favoriteEra: string;
    isPublic: boolean;
  }) => Promise<void>;
  onFollowToggle: (targetUserId: string, isFollowing: boolean) => Promise<void>;
  onPlayPlaylist: (pl: PlaylistRecord) => void;
  onClonePlaylist: (pl: PlaylistRecord) => Promise<void>;
  onSharePlaylist: (pl: PlaylistRecord) => void;
}

export const SocialView: React.FC<SocialViewProps> = ({
  currentUserId,
  myProfile,
  publicProfiles,
  publicPlaylists,
  following,
  followers,
  onSignIn,
  onUpdateProfile,
  onFollowToggle,
  onPlayPlaylist,
  onClonePlaylist,
  onSharePlaylist,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [feedFilter, setFeedFilter] = useState<'all' | 'following'>('all');
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftHandle, setDraftHandle] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [draftMood, setDraftMood] = useState('Focused');
  const [draftEra, setDraftEra] = useState('2010s');
  const [draftPublic, setDraftPublic] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const followingSet = useMemo(() => new Set(following.map((f) => f.targetUserId)), [following]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicProfiles.filter((p) => {
      if (p.ownerId === currentUserId) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.favoriteMood.toLowerCase().includes(q)
      );
    });
  }, [publicProfiles, searchQuery, currentUserId]);

  const visiblePlaylists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicPlaylists.filter((pl) => {
      if (feedFilter === 'following' && !followingSet.has(pl.ownerId)) return false;
      if (!q) return true;
      return (
        pl.title.toLowerCase().includes(q) ||
        pl.ownerName.toLowerCase().includes(q) ||
        pl.mood.toLowerCase().includes(q) ||
        pl.weather.toLowerCase().includes(q)
      );
    });
  }, [publicPlaylists, feedFilter, followingSet, searchQuery]);

  const openEditor = () => {
    if (!myProfile) return;
    setDraftName(myProfile.displayName);
    setDraftHandle(myProfile.handle);
    setDraftBio(myProfile.bio);
    setDraftMood(myProfile.favoriteMood);
    setDraftEra(myProfile.favoriteEra);
    setDraftPublic(myProfile.isPublic);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        displayName: draftName,
        handle: draftHandle,
        bio: draftBio,
        favoriteMood: draftMood,
        favoriteEra: draftEra,
        isPublic: draftPublic,
      });
      setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-100">
            Community & Friends
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Follow friends’ music profiles, explore shared playlists, and publish your own taste identity.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search profiles or playlists..."
            className="w-full bg-[#111114] border border-white/[0.1] rounded-lg pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
          />
        </div>
      </div>

      {/* My Music Profile Card */}
      <section aria-label="Your Music Profile" className="border border-white/[0.08] bg-[#111114] rounded-xl p-6">
        {!currentUserId || !myProfile ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-100">
                Create your public music profile
              </h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Sign in with Google to follow friends and share your curated playlists.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Sign in with Google
            </button>
          </div>
        ) : editingProfile ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-zinc-100">Edit Music Profile</h2>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Display Name</label>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={60}
                  required
                  className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Handle</label>
                <input
                  type="text"
                  value={draftHandle}
                  onChange={(e) => setDraftHandle(e.target.value)}
                  maxLength={24}
                  required
                  className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Favorite Mood</label>
                <select
                  value={draftMood}
                  onChange={(e) => setDraftMood(e.target.value)}
                  className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-400"
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Favorite Era</label>
                <select
                  value={draftEra}
                  onChange={(e) => setDraftEra(e.target.value)}
                  className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-400"
                >
                  {ERA_PRESETS.filter((p) => p.label !== 'All Eras').map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Bio</label>
              <textarea
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                maxLength={220}
                rows={2}
                className="w-full bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-400 resize-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftPublic}
                  onChange={(e) => setDraftPublic(e.target.checked)}
                  className="accent-zinc-100"
                />
                Allow friends to discover my profile
              </label>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white disabled:opacity-50 transition-colors"
              >
                <Check className="w-4 h-4" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              {myProfile.photoUrl ? (
                <img
                  src={myProfile.photoUrl}
                  alt={myProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-white/[0.1] shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-zinc-800 border border-white/[0.1] flex items-center justify-center font-display text-lg font-semibold text-zinc-200 shrink-0">
                  {myProfile.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h2 className="font-display text-lg font-semibold text-zinc-100 truncate">
                    {myProfile.displayName}
                  </h2>
                  <span className="text-xs font-mono text-zinc-400">@{myProfile.handle}</span>
                </div>
                <p className="text-sm text-zinc-400 mt-0.5 max-w-xl truncate">{myProfile.bio}</p>
                <div className="text-xs text-zinc-400 font-mono tabular-nums mt-1.5">
                  {followers.length} followers · {following.length} following · {myProfile.favoriteMood} · {myProfile.favoriteEra}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/[0.1] text-xs font-medium text-zinc-200 hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profile
            </button>
          </div>
        )}
      </section>

      {/* Discover Profiles */}
      <section aria-label="Discover Listeners" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-zinc-100">Music Profiles</h2>
          <span className="text-xs font-mono tabular-nums text-zinc-500">
            {filteredProfiles.length} discoverable
          </span>
        </div>

        {filteredProfiles.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-6 text-sm text-zinc-400">
            No other public profiles match yet. Share Nocturne with friends so their profiles appear here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProfiles.map((profile) => {
              const isFollowing = followingSet.has(profile.ownerId);
              return (
                <div
                  key={profile.id}
                  className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {profile.photoUrl ? (
                      <img
                        src={profile.photoUrl}
                        alt={profile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-white/[0.08] shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-zinc-800 border border-white/[0.08] flex items-center justify-center font-display text-sm font-semibold text-zinc-200 shrink-0">
                        {profile.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-100 truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs font-mono text-zinc-400">@{profile.handle}</div>
                      <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2">{profile.bio}</p>
                      <div className="text-[11px] text-zinc-500 font-mono mt-2">
                        {profile.favoriteMood} · {profile.favoriteEra}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => (currentUserId ? onFollowToggle(profile.ownerId, isFollowing) : onSignIn())}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isFollowing
                        ? 'bg-zinc-800 text-zinc-200 border border-white/[0.1] hover:bg-zinc-700'
                        : 'bg-zinc-100 text-zinc-950 hover:bg-white'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Public Shared Playlists Feed */}
      <section aria-label="Shared Playlists" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-zinc-100">Shared Playlists</h2>
          <div className="flex items-center gap-1 p-1 bg-[#111114] border border-white/[0.08] rounded-lg">
            <button
              type="button"
              onClick={() => setFeedFilter('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                feedFilter === 'all' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              All Public
            </button>
            <button
              type="button"
              onClick={() => setFeedFilter('following')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                feedFilter === 'following' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Following
            </button>
          </div>
        </div>

        {visiblePlaylists.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#111114] rounded-xl p-6 text-sm text-zinc-400">
            {feedFilter === 'following'
              ? 'Follow listeners above to see their public playlists here.'
              : 'No public playlists shared yet. Publish one from the Studio or your Library.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visiblePlaylists.map((pl) => (
              <article
                key={pl.id}
                className="border border-white/[0.08] bg-[#111114] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex gap-4">
                  <img
                    src={ARTWORK_MAP[pl.artworkKey]}
                    alt={pl.title}
                    referrerPolicy="no-referrer"
                    className="w-18 h-18 rounded-lg object-cover shrink-0 border border-white/[0.08]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] font-mono tabular-nums text-zinc-400">
                      @{pl.ownerHandle} · {pl.yearStart}–{pl.yearEnd}
                    </div>
                    <h3 className="font-display text-base font-semibold text-zinc-100 truncate">
                      {pl.title}
                    </h3>
                    <div className="text-xs text-zinc-400">
                      {pl.mood} · {pl.weather} · {pl.trackCount} tracks
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <button
                    type="button"
                    onClick={() => onPlayPlaylist(pl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-100 text-zinc-950 text-xs font-medium hover:bg-white transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </button>
                  <div className="flex items-center gap-1">
                    {pl.ownerId !== currentUserId && (
                      <button
                        type="button"
                        onClick={() => (currentUserId ? onClonePlaylist(pl) : onSignIn())}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs text-zinc-300 hover:bg-white/[0.06] transition-colors"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Save Copy
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSharePlaylist(pl)}
                      aria-label={`Share ${pl.title}`}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
