'use client';

import { useAudio } from '@/context/AudioContext';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type ScrollThumbState = {
  top: number;
  height: number;
  visible: boolean;
};

const EMPTY_THUMB: ScrollThumbState = {
  top: 0,
  height: 0,
  visible: false,
};

function CustomVerticalScrollbar({
  scrollRef,
  depsKey,
  className = '',
}: {
  scrollRef: React.RefObject<HTMLElement | null>;
  depsKey: string | number;
  className?: string;
}) {
  const [thumb, setThumb] = useState<ScrollThumbState>(EMPTY_THUMB);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    startY: number;
    startScrollTop: number;
    maxScroll: number;
    movableTrack: number;
  } | null>(null);

  const updateThumb = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const { scrollTop, scrollHeight, clientHeight } = el;
    const maxScroll = scrollHeight - clientHeight;

    if (maxScroll <= 2 || clientHeight <= 0) {
      setThumb(prev => (prev.visible ? EMPTY_THUMB : prev));
      return;
    }

    const trackPadding = 6;
    const usableTrack = Math.max(24, clientHeight - trackPadding * 2);
    const rawHeight = (clientHeight / scrollHeight) * usableTrack;
    const thumbHeight = Math.max(28, Math.min(usableTrack, rawHeight));
    const movableTrack = Math.max(0, usableTrack - thumbHeight);
    const ratio = Math.max(0, Math.min(1, scrollTop / maxScroll));
    const thumbTop = trackPadding + ratio * movableTrack;

    setThumb({
      top: thumbTop,
      height: thumbHeight,
      visible: true,
    });
  }, [scrollRef]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const raf = requestAnimationFrame(updateThumb);
    const onScroll = () => updateThumb();
    el.addEventListener('scroll', onScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateThumb());
      resizeObserver.observe(el);
      if (el.firstElementChild) {
        resizeObserver.observe(el.firstElementChild);
      }
    }

    const parent = el.parentElement;
    const onParentEnter = () => {
      updateThumb();
      setIsHovered(true);
    };
    const onParentLeave = () => {
      setIsHovered(false);
    };

    parent?.addEventListener('mouseenter', onParentEnter);
    parent?.addEventListener('mouseleave', onParentLeave);

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      resizeObserver?.disconnect();
      parent?.removeEventListener('mouseenter', onParentEnter);
      parent?.removeEventListener('mouseleave', onParentLeave);
    };
  }, [scrollRef, updateThumb, depsKey]);

  useEffect(() => {
    if (!isDragging) return;

    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const onMouseMove = (e: MouseEvent) => {
      const el = scrollRef.current;
      const drag = dragStateRef.current;
      if (!el || !drag || drag.movableTrack <= 0) return;

      const deltaY = e.clientY - drag.startY;
      const deltaScroll = (deltaY / drag.movableTrack) * drag.maxScroll;
      el.scrollTop = drag.startScrollTop + deltaScroll;
      updateThumb();
    };

    const onMouseUp = () => {
      setIsDragging(false);
      dragStateRef.current = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, scrollRef, updateThumb]);

  if (!thumb.visible) return null;

  const active = isHovered || isDragging;

  const handleThumbMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const el = scrollRef.current;
    if (!el) return;

    const trackPadding = 6;
    const usableTrack = Math.max(24, el.clientHeight - trackPadding * 2);
    const movableTrack = Math.max(1, usableTrack - thumb.height);
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);

    dragStateRef.current = {
      startY: e.clientY,
      startScrollTop: el.scrollTop,
      maxScroll,
      movableTrack,
    };
    setIsDragging(true);
  };

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute right-[2px] top-0 bottom-0 z-30 w-[7px] transition-opacity duration-200 ${
        active ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    >
      <div
        onMouseDown={handleThumbMouseDown}
        onClick={e => e.stopPropagation()}
        style={{
          height: `${thumb.height}px`,
          transform: `translate3d(0, ${thumb.top}px, 0)`,
        }}
        className={`pointer-events-auto mx-auto w-[4px] cursor-grab rounded-full transition-colors duration-150 active:cursor-grabbing ${
          isDragging
            ? 'bg-emerald-400/85'
            : 'bg-neutral-400/45 hover:bg-emerald-300/75'
        }`}
      />
    </div>
  );
}

const NATIVE_SCROLLBAR_HIDDEN =
  'overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]';

const GENRE_CARDS = [
  {
    key: 'viet',
    label: 'Nhạc Việt',
    gradient: 'from-pink-600 to-purple-700',
    keywords: ['việt', 'nhạc trẻ', 'trữ tình', 'bolero', 'lofi', 'v-pop', 'acoustic'],
  },
  {
    key: 'tiktok',
    label: 'TikTok Hits',
    gradient: 'from-blue-600 to-indigo-700',
    keywords: ['tiktok', 'hits', 'trending', 'douyin', 'viral'],
  },
  {
    key: 'ballad',
    label: 'Ballad Buồn',
    gradient: 'from-emerald-600 to-teal-700',
    keywords: ['ballad', 'buồn', 'khóc', 'tình', 'kỷ niệm', 'lỡ hẹn', 'nhớ'],
  },
  {
    key: 'remix',
    label: 'Remix Sôi Động',
    gradient: 'from-amber-600 to-orange-700',
    keywords: ['remix', 'vinahouse', 'dj', 'bass', 'nonstop', 'edm', 'dance'],
  },
] as const;

const normalizeAlbumKey = (value?: string | null) =>
  String(value || 'Tuyển tập').trim().toLowerCase().replace(/\s+/g, ' ');

const getAlbumTitle = (track: any): string => {
  const raw = track?.album_title ?? track?.album ?? track?.albumName ?? track?.playlist_title;
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  return cleaned || 'Tuyển tập';
};

const compareTrackAsc = (a: any, b: any) => {
  const orderA = Number(a?.track_order ?? a?.order ?? 0);
  const orderB = Number(b?.track_order ?? b?.order ?? 0);
  if (orderA !== orderB) return orderA - orderB;
  return Number(a?.id ?? 0) - Number(b?.id ?? 0);
};

export default function MusicPage() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    hasStarted,
    currentTime,
    duration,
    playTrack,
    togglePlay,
    handleNext,
    handlePrev,
    seekTo,
  } = useAudio();

  const [currentTab, setCurrentTab] = useState<'player' | 'home' | 'search' | 'library' | 'create'>('home');
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [durationsMap, setDurationsMap] = useState<Record<string, number>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [selectedAlbumKey, setSelectedAlbumKey] = useState<string | null>(null);

  const marqueeBoxRef = useRef<HTMLDivElement | null>(null);
  const titleSpanRef = useRef<HTMLSpanElement | null>(null);
  const animStartRef = useRef<number | null>(null);

  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const pcTracksScrollRef = useRef<HTMLDivElement | null>(null);
  const pcLibraryScrollRef = useRef<HTMLDivElement | null>(null);
  const playlistScrollRef = useRef<HTMLUListElement | null>(null);

  const formatTime = (timeInSeconds?: number) => {
    if (typeof timeInSeconds !== 'number' || isNaN(timeInSeconds) || timeInSeconds <= 0) {
      return '0:00';
    }
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const getTrackAudioSrc = (track: any): string | undefined => {
    return track?.audio_url || track?.url || track?.src || track?.mp3_url;
  };

  useEffect(() => {
    if (!tracks || tracks.length === 0) return;

    const cleanupFns: Array<() => void> = [];

    tracks.forEach((t: any, idx: number) => {
      const key = String(t?.id ?? idx);
      if (typeof t?.duration === 'number' && !isNaN(t.duration) && t.duration > 0) {
        setDurationsMap(prev => (prev[key] === t.duration ? prev : { ...prev, [key]: t.duration }));
        return;
      }

      const audioSrc = getTrackAudioSrc(t);
      if (!audioSrc) return;

      const probe = new Audio();
      probe.preload = 'metadata';

      const onLoadedMetadata = () => {
        if (typeof probe.duration === 'number' && !isNaN(probe.duration) && isFinite(probe.duration) && probe.duration > 0) {
          setDurationsMap(prev => (prev[key] === probe.duration ? prev : { ...prev, [key]: probe.duration }));
        }
      };

      probe.addEventListener('loadedmetadata', onLoadedMetadata, { once: true });
      probe.src = audioSrc;

      cleanupFns.push(() => {
        probe.removeEventListener('loadedmetadata', onLoadedMetadata);
        probe.src = '';
      });
    });

    return () => {
      cleanupFns.forEach(fn => fn());
    };
  }, [tracks]);

  const getTrackTotalSeconds = (track: any, trackKey: string, isCurrent: boolean): number => {
    if (typeof track?.duration === 'number' && !isNaN(track.duration) && track.duration > 0) {
      return track.duration;
    }
    if (typeof durationsMap[trackKey] === 'number' && !isNaN(durationsMap[trackKey]) && durationsMap[trackKey] > 0) {
      return durationsMap[trackKey];
    }
    if (isCurrent && typeof duration === 'number' && !isNaN(duration) && duration > 0) {
      return duration;
    }
    return 0;
  };

  const getTrackTimeProgressLabel = (track: any, trackKey: string, isCurrent: boolean) => {
    const elapsedLabel = isCurrent ? formatTime(currentTime) : '0:00';
    const totalSeconds = getTrackTotalSeconds(track, trackKey, isCurrent);
    const totalLabel = formatTime(totalSeconds);
    return `${elapsedLabel} / ${totalLabel}`;
  };

  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const percentage = Math.max(0, Math.min(1, clickX / width));
    seekTo(percentage * duration);
  };

  const showMiniPlayer = currentTab !== 'player' && Boolean(hasStarted) && Boolean(currentTrack);

  useEffect(() => {
    animStartRef.current = null;
    if (titleSpanRef.current) {
      titleSpanRef.current.style.transform = 'translate3d(0px, 0, 0)';
    }
  }, [currentTrack?.title, showMiniPlayer]);

  useEffect(() => {
    if (!showMiniPlayer || !isPlaying) {
      if (titleSpanRef.current) {
        titleSpanRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      return;
    }

    let rafId = 0;
    const pauseMs = 2000;
    const moveMs = 18000;
    const cycleMs = pauseMs + moveMs;

    const tick = (now: number) => {
      if (animStartRef.current === null) {
        animStartRef.current = now;
      }

      const elapsed = (now - animStartRef.current) % cycleMs;
      const boxEl = marqueeBoxRef.current;
      const spanEl = titleSpanRef.current;

      if (boxEl && spanEl) {
        const boxW = boxEl.clientWidth || 240;
        const textW = spanEl.scrollWidth || 120;

        let xPx = 0;
        if (elapsed < pauseMs) {
          xPx = 0;
        } else {
          const moveElapsed = elapsed - pauseMs;
          const exitDist = textW;
          const enterDist = boxW;
          const totalDist = Math.max(1, exitDist + enterDist);
          const traveled = (moveElapsed / moveMs) * totalDist;

          if (traveled <= exitDist) {
            xPx = -traveled;
          } else {
            xPx = boxW - (traveled - exitDist);
          }
        }

        spanEl.style.transform = `translate3d(${xPx.toFixed(2)}px, 0, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [showMiniPlayer, isPlaying, currentTrack?.title]);

  const fallbackCover = 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop';

  const albumCover = currentTrack?.cover_image && currentTrack.cover_image.startsWith('http')
    ? currentTrack.cover_image
    : fallbackCover;

  const uniqueAlbums = useMemo(() => {
    if (!tracks) return [];
    const map = new Map<string, { key: string; title: string; cover: string }>();
    for (const t of tracks) {
      const title = getAlbumTitle(t);
      const key = normalizeAlbumKey(title);
      if (!map.has(key)) {
        map.set(key, {
          key,
          title,
          cover: t.cover_image && t.cover_image.startsWith('http') ? t.cover_image : fallbackCover,
        });
      }
    }
    return Array.from(map.values());
  }, [tracks]);

  const selectedAlbumObj = useMemo(
    () => uniqueAlbums.find(a => a.key === selectedAlbumKey) || null,
    [uniqueAlbums, selectedAlbumKey]
  );

  const sortedTracksDesc = useMemo(() => {
    if (!tracks) return [];
    return [...tracks].sort((a, b) => (b.track_order || 0) - (a.track_order || 0));
  }, [tracks]);

  const filteredPcTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = selectedAlbumKey ? tracks : sortedTracksDesc;

    const filtered = baseList.filter((t: any) => {
      if (selectedAlbumKey && normalizeAlbumKey(getAlbumTitle(t)) !== selectedAlbumKey) {
        return false;
      }
      if (selectedGenre) {
        const genreCfg = GENRE_CARDS.find(g => g.key === selectedGenre);
        if (genreCfg) {
          const hay = `${t.title || ''} ${t.artist || ''} ${getAlbumTitle(t)} ${t.genre || ''}`.toLowerCase();
          const matched = genreCfg.keywords.some(kw => hay.includes(kw.trim().toLowerCase()));
          if (!matched) return false;
        }
      }
      if (!q) return true;
      return (
        String(t.title || '').toLowerCase().includes(q) ||
        String(t.artist || '').toLowerCase().includes(q) ||
        getAlbumTitle(t).toLowerCase().includes(q)
      );
    });

    if (!selectedAlbumKey) return filtered;
    return [...filtered].sort(compareTrackAsc);
  }, [tracks, sortedTracksDesc, searchQuery, selectedGenre, selectedAlbumKey]);

  if (!tracks || tracks.length === 0) {
    return (
      <div className="container mx-auto px-4 py-12 min-h-[75vh] flex items-center justify-center text-emerald-400 font-serif">
        <div className="animate-pulse tracking-widest">Đang tải giai điệu...</div>
      </div>
    );
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  const currentAlbumTracks = currentTrack
    ? tracks
        .filter(t => normalizeAlbumKey(getAlbumTitle(t)) === normalizeAlbumKey(getAlbumTitle(currentTrack)))
        .sort(compareTrackAsc)
    : tracks;

  const mainScrollDepsKey = `${currentTab}-${sortedTracksDesc.length}-${uniqueAlbums.length}-${Boolean(showMiniPlayer)}`;

  const renderTrackRow = (t: any, idx: number, compact = false) => {
    const originalIndex = tracks.findIndex(item => item.id === t.id);
    const trackKey = String(t?.id ?? originalIndex);
    const isCurrent = currentTrack?.id === t.id;
    const trackCover = t.cover_image && t.cover_image.startsWith('http') ? t.cover_image : fallbackCover;
    const timeProgressLabel = getTrackTimeProgressLabel(t, trackKey, isCurrent);

    return (
      <div
        key={t.id}
        onClick={() => {
          if (originalIndex !== -1) playTrack(originalIndex);
        }}
        className={`relative overflow-hidden flex items-center justify-between rounded-xl cursor-pointer text-xs transition-colors border ${
          compact ? 'px-2.5 py-[7px]' : 'p-2 py-1.5'
        } ${
          isCurrent
            ? 'bg-emerald-500/15 border-emerald-500/35'
            : 'bg-neutral-900/60 hover:bg-neutral-800/80 border-transparent'
        }`}
      >
        {isCurrent && (
          <img
            src={trackCover}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-md"
          />
        )}

        <div className="relative z-10 flex items-center gap-2.5 min-w-0 flex-1 pr-2">
          <span
            className={`font-mono text-[10px] w-4 text-center shrink-0 ${
              isCurrent ? 'text-emerald-400 font-bold' : 'text-neutral-500'
            }`}
          >
            {idx + 1}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <p className={`font-semibold leading-[1.2] truncate ${compact ? 'text-xs' : 'text-[11px]'} ${isCurrent ? 'text-emerald-300' : 'text-white'}`}>
                {t.title}
              </p>
              {isCurrent && isPlaying && (
                <span className="flex h-3 w-3.5 shrink-0 items-end justify-between gap-[1.5px]">
                  <span className="w-[2.5px] rounded-full bg-emerald-400 zing-bar-1" />
                  <span className="w-[2.5px] rounded-full bg-emerald-400 zing-bar-2" />
                  <span className="w-[2.5px] rounded-full bg-emerald-400 zing-bar-3" />
                </span>
              )}
            </div>
            <p className="text-[10px] leading-[1.2] text-neutral-400 truncate">{t.artist}</p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 shrink-0">
          <span className="text-[10px] font-mono text-neutral-400">{timeProgressLabel}</span>
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform ${
              isCurrent && isPlaying
                ? 'bg-emerald-500 text-neutral-950 scale-105'
                : 'bg-sky-500/20 text-sky-400 hover:bg-sky-500 hover:text-neutral-950'
            }`}
            aria-hidden="true"
          >
            <svg className="h-3.5 w-3.5 translate-x-[0.5px]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="container mx-auto px-3 lg:px-6 py-2 lg:py-3 flex flex-col items-center justify-start">

      {/* ==================== GIAO DIỆN PC (lg:flex) — GỘP 3 KHỐI ==================== */}
      <div className="hidden lg:flex w-full max-w-6xl h-[calc(100dvh-148px)] min-h-[500px] max-h-[800px] bg-neutral-900 border border-neutral-800 rounded-3xl p-4 shadow-2xl flex-col relative overflow-hidden">
        {currentTrack && (
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <img
              src={albumCover}
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-125 object-cover opacity-25 blur-2xl transition-all duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/75 via-neutral-900/85 to-neutral-950/95" />
          </div>
        )}

        <div className="relative z-10 grid grid-cols-12 gap-4 flex-1 min-h-0">
          {/* CỘT TRÁI: TÌM KIẾM + THƯ VIỆN */}
          <div className="col-span-5 flex flex-col gap-3 min-h-0">
            <section className="rounded-2xl border border-neutral-800/90 bg-neutral-950/60 p-3.5 shrink-0">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Tìm Kiếm</h2>
                {(searchQuery || selectedGenre || selectedAlbumKey) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedGenre(null);
                      setSelectedAlbumKey(null);
                    }}
                    className="text-[11px] text-neutral-400 hover:text-white underline"
                  >
                    Xóa lọc
                  </button>
                )}
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Bạn muốn nghe bài gì, nghệ sĩ nào?"
                className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 mb-2.5"
              />
              <p className="text-[10px] text-neutral-400 mb-1.5">Duyệt tìm tất cả</p>
              <div className="grid grid-cols-2 gap-1.5">
                {GENRE_CARDS.map(g => {
                  const active = selectedGenre === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setSelectedGenre(prev => (prev === g.key ? null : g.key))}
                      className={`bg-gradient-to-br ${g.gradient} px-2.5 py-2 rounded-xl font-bold text-[11px] text-left text-white transition-all ${
                        active ? 'ring-2 ring-emerald-300 scale-[1.01]' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-800/90 bg-neutral-950/60 p-3.5 flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between mb-2 shrink-0">
                <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Thư Viện</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-semibold"
                >
                  + Tạo Album
                </button>
              </div>
              <div className="relative flex-1 min-h-0 flex">
                <div
                  ref={pcLibraryScrollRef}
                  className={`grid grid-cols-2 gap-2 w-full pr-2 content-start ${NATIVE_SCROLLBAR_HIDDEN}`}
                >
                  {uniqueAlbums.map(album => {
                    const isSelected = selectedAlbumKey === album.key;
                    return (
                      <div
                        key={album.key}
                        onClick={() => {
                          const nextKey = selectedAlbumKey === album.key ? null : album.key;
                          setSelectedAlbumKey(nextKey);
                          if (nextKey) {
                            const albumTracks = tracks
                              .filter(t => normalizeAlbumKey(getAlbumTitle(t)) === nextKey)
                              .sort(compareTrackAsc);
                            const firstTrack = albumTracks[0];
                            if (firstTrack) {
                              const firstTrackIdx = tracks.findIndex(item => item.id === firstTrack.id);
                              if (firstTrackIdx !== -1) playTrack(firstTrackIdx);
                            }
                          }
                          if (pcTracksScrollRef.current) {
                            pcTracksScrollRef.current.scrollTop = 0;
                          }
                        }}
                        className={`p-2 rounded-xl cursor-pointer flex items-center gap-2 transition-colors border ${
                          isSelected
                            ? 'bg-emerald-500/20 border-emerald-500/40'
                            : 'bg-neutral-900/80 hover:bg-neutral-800 border-neutral-800'
                        }`}
                      >
                        <img src={album.cover} alt={album.title} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-[11px] font-bold text-white leading-snug line-clamp-2">
                            {album.title}
                          </span>
                          <span className="text-[9px] text-emerald-400">Album tuyển tập</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <CustomVerticalScrollbar
                  scrollRef={pcLibraryScrollRef}
                  depsKey={`pc-lib-${uniqueAlbums.length}`}
                />
              </div>
            </section>
          </div>

          {/* CỘT PHẢI: TẤT CẢ / ĐỀ XUẤT GẦN ĐÂY + MINI-PLAYER NẰM GỌN TRONG KHUNG */}
          <section className="col-span-7 rounded-2xl border border-neutral-800/90 bg-neutral-950/60 p-5.5 flex flex-col min-h-0 gap-2">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800/80 shrink-0">
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-widest truncate">
                  {selectedAlbumObj ? selectedAlbumObj.title : 'Tất Cả'}
                </h2>
                <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
                  {selectedAlbumObj ? 'Danh sách bài trong album' : 'Đề xuất gần đây'} ({filteredPcTracks.length} bài)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedAlbumKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedAlbumKey(null)}
                    className="text-[11px] bg-neutral-900 border border-neutral-700 px-2.5 py-1 rounded-full text-neutral-300 hover:text-white"
                  >
                    Tất cả bài
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCurrentTab('player')}
                  className="text-xs bg-neutral-800 px-3 py-1 rounded-full text-emerald-400 font-semibold hover:bg-neutral-700"
                >
                  🎵 Mở Player
                </button>
              </div>
            </div>

            <div className="relative flex-1 min-h-0 flex">
              <div
                ref={pcTracksScrollRef}
                className={`w-full space-y-1 pr-2.5 pb-1 ${NATIVE_SCROLLBAR_HIDDEN}`}
              >
                {filteredPcTracks.length > 0 ? (
                  filteredPcTracks.map((t: any, idx: number) => renderTrackRow(t, idx, true))
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-400 text-xs gap-2 py-8">
                    <span>Không có bài hát nào khớp bộ lọc hiện tại.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedGenre(null);
                        setSelectedAlbumKey(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-neutral-800 text-emerald-400 hover:bg-neutral-700"
                    >
                      Xem tất cả bài hát
                    </button>
                  </div>
                )}
              </div>
              <CustomVerticalScrollbar
                scrollRef={pcTracksScrollRef}
                depsKey={`pc-tracks-${filteredPcTracks.length}-${selectedAlbumKey}-${selectedGenre}`}
              />
            </div>

            {currentTrack && (
              <div className="shrink-0 rounded-2xl border border-neutral-800 bg-neutral-900/95 px-3 py-2.5 flex items-center gap-3">
                <div
                  onClick={() => setCurrentTab('player')}
                  className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className={`relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-neutral-700 bg-neutral-950 shadow-md ${
                      isPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '2.5s' }}
                    title="Bấm để mở giao diện đĩa than"
                  >
                    <div className="absolute top-0 right-1.5 h-3.5 w-1.5 rotate-45 rounded-full bg-gradient-to-b from-emerald-400 to-transparent" />
                    <div className="absolute bottom-0 left-1.5 h-3.5 w-1.5 rotate-45 rounded-full bg-gradient-to-t from-pink-500 to-transparent" />
                    <div className="z-10 flex h-3 w-3 items-center justify-center rounded-full border border-neutral-900 bg-emerald-500 shadow-inner">
                      <div className="h-1 w-1 rounded-full bg-neutral-950" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{currentTrack.title}</p>
                    <p className="text-[10px] text-emerald-400 truncate">{currentTrack.artist}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="w-7 h-7 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white text-xs flex items-center justify-center shrink-0"
                    title="Bài trước"
                  >
                    ⏮
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center justify-center shrink-0"
                    title={isPlaying ? 'Tạm dừng' : 'Phát'}
                  >
                    {isPlaying ? '⏸' : '▶'}
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-7 h-7 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white text-xs flex items-center justify-center shrink-0"
                    title="Bài sau"
                  >
                    ⏭
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-400 w-28 xl:w-36 shrink-0">
                  <span className="shrink-0">{formatTime(currentTime)}</span>
                  <div
                    onClick={handleProgressBarClick}
                    className="flex-1 h-1.5 bg-neutral-800 rounded-full cursor-pointer overflow-hidden"
                  >
                    <div className="h-full bg-emerald-400" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <span className="shrink-0">{formatTime(duration)}</span>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* OVERLAY ĐĨA THAN KHI BẤM MỞ PLAYER TRÊN PC */}
        {currentTab === 'player' && (
          <div className="absolute inset-0 z-40 rounded-3xl bg-neutral-950/95 backdrop-blur-md p-6 flex flex-col justify-between animate-fadeIn">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCurrentTab('home')}
                className="flex items-center gap-1.5 rounded-full bg-neutral-800 hover:bg-neutral-700 px-3 py-1.5 text-xs text-neutral-200 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
                Thu gọn
              </button>

              <div className="text-center">
                <p className="text-[10px] uppercase tracking-wider text-neutral-400">Đang phát từ Album</p>
                <p className="text-xs font-bold text-white">
                  {currentTrack ? getAlbumTitle(currentTrack) : 'Tuyển tập'}
                </p>
              </div>

              <div className="w-20" />
            </div>

            <div className="flex items-center justify-center gap-10 my-auto">
              <div className="w-56 h-56 rounded-2xl overflow-hidden shadow-2xl border border-neutral-800 bg-neutral-950 shrink-0">
                <img
                  src={albumCover}
                  alt={currentTrack?.title || 'Album'}
                  className="w-full h-full object-cover"
                />
              </div>

              <div
                className={`w-56 h-56 rounded-full bg-gradient-to-tr from-neutral-950 via-neutral-900 to-neutral-950 border-[6px] border-neutral-950 shadow-2xl flex items-center justify-center relative shrink-0 ${
                  isPlaying ? 'animate-spin' : ''
                }`}
                style={{ animationDuration: '4s' }}
              >
                <div className="absolute inset-4 rounded-full border border-neutral-800/60 pointer-events-none" />
                <div className="absolute inset-8 rounded-full border border-neutral-800/40 pointer-events-none" />
                <div className="absolute inset-12 rounded-full border border-neutral-800/30 pointer-events-none" />
                <div className="w-16 h-16 rounded-full bg-emerald-600 border-2 border-neutral-900 flex flex-col items-center justify-center shadow-inner text-center p-1">
                  <span className="text-[8px] font-bold text-white uppercase tracking-tighter truncate w-full">
                    {currentTrack ? getAlbumTitle(currentTrack) : 'VINYL'}
                  </span>
                  <div className="w-3 h-3 rounded-full bg-neutral-950 mt-0.5" />
                </div>
              </div>
            </div>

            <div className="w-full max-w-xl mx-auto space-y-3">
              <div className="text-center">
                <h2 className="text-lg font-bold text-white truncate">{currentTrack?.title}</h2>
                <p className="text-xs font-medium text-emerald-400 truncate mt-0.5">{currentTrack?.artist}</p>
              </div>

              <div className="space-y-1">
                <div
                  onClick={handleProgressBarClick}
                  className="w-full h-1.5 bg-neutral-700/80 rounded-full cursor-pointer overflow-hidden"
                >
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${progressPercent}%` }} />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-neutral-400">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="w-10 h-10 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center"
                  title="Bài trước"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-lg flex items-center justify-center shadow-lg shadow-emerald-500/20"
                  title={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                >
                  {isPlaying ? '⏸' : '▶'}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-10 h-10 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center"
                  title="Bài tiếp"
                >
                  ⏭
                </button>
              </div>
            </div>
          </div>
        )}

        {showCreateModal && (
          <div className="absolute inset-0 bg-neutral-950/85 backdrop-blur-sm z-40 flex items-center justify-center p-6 rounded-3xl">
            <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Tạo Album Mới</h3>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-7 h-7 rounded-full bg-neutral-800 text-neutral-300 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <div>
                <label className="text-[10px] text-neutral-400 uppercase font-semibold">Tên Album</label>
                <input
                  type="text"
                  placeholder="Nhập tên album của bạn..."
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl p-2 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] text-neutral-400 uppercase font-semibold">Mô tả / Tuyển tập</label>
                <input
                  type="text"
                  placeholder="Nhập mô tả album..."
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl p-2 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  alert('Đã tạo album thành công!');
                  setShowCreateModal(false);
                }}
                className="w-full py-2.5 bg-emerald-500 text-neutral-950 font-bold rounded-xl text-xs hover:bg-emerald-400 transition-colors"
              >
                Lưu & Tạo Album
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== GIAO DIỆN MOBILE (< lg) — GIỮ NGUYÊN ==================== */}
      <div className="lg:hidden w-full max-w-xl h-[485px] sm:h-[630px] bg-neutral-900 border border-neutral-800 rounded-3xl p-3 sm:p-7 shadow-2xl flex flex-col items-center relative overflow-hidden transition-all duration-300">
        {currentTrack && (
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <img
              src={albumCover}
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-125 object-cover opacity-30 blur-2xl transition-all duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/75 via-neutral-900/80 to-neutral-950/95" />
          </div>
        )}

        <div className="w-full h-full flex flex-col relative z-10 overflow-hidden">
          {currentTab === 'player' && (
            <div className="w-full h-full flex flex-col items-center animate-fadeIn justify-between">
              <div className="w-full flex flex-col items-center">
                <div className="flex items-center justify-between mb-2 sm:mb-3 w-full px-1">
                  <button
                    onClick={() => setCurrentTab('home')}
                    className="text-neutral-300 hover:text-white p-1 rounded-full hover:bg-neutral-800 transition-colors flex items-center"
                    title="Quay lại màn hình chính"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  <div className="text-center flex flex-col items-center">
                    <span className="text-[9px] uppercase tracking-wider text-neutral-400 font-medium">
                      Đang phát từ Album
                    </span>
                    <span className="text-xs font-bold text-white tracking-wide truncate max-w-[220px]">
                      {currentTrack ? getAlbumTitle(currentTrack) : 'Tuyển tập'}
                    </span>
                  </div>

                  <div className="w-5"></div>
                </div>

                <div className="flex items-center gap-2 mb-2 sm:mb-3.5 w-full justify-center">
                  <span className="text-emerald-400 text-sm">🎵</span>
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.25em] text-emerald-400 font-semibold">
                    VINTAGE VINYL EXPERIENCE
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-5 items-center w-full px-1">
                  <div className="w-full aspect-square rounded-2xl overflow-hidden shadow-lg border border-neutral-800 bg-neutral-950 relative max-h-[145px] sm:max-h-[185px] mx-auto">
                    <img
                      src={albumCover}
                      alt={currentTrack ? getAlbumTitle(currentTrack) : 'Album'}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="relative w-full aspect-square flex items-center justify-center max-h-[145px] sm:max-h-[185px]">
                    <div
                      className={`w-30 h-30 sm:w-44 sm:h-44 rounded-full bg-gradient-to-tr from-neutral-950 via-neutral-900 to-neutral-950 border-[4px] sm:border-[5px] border-neutral-950 shadow-2xl flex items-center justify-center relative transition-transform duration-500 ${
                        isPlaying ? 'animate-spin' : ''
                      }`}
                      style={{ animationDuration: '4s' }}
                    >
                      <div className="absolute inset-3 rounded-full border border-neutral-800/60 pointer-events-none"></div>
                      <div className="absolute inset-6 rounded-full border border-neutral-800/40 pointer-events-none"></div>
                      <div className="absolute inset-9 rounded-full border border-neutral-800/30 pointer-events-none"></div>

                      <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-emerald-600 border-2 border-neutral-900 flex flex-col items-center justify-center shadow-inner text-center p-0.5">
                        <span className="text-[7px] font-bold text-white uppercase tracking-tighter truncate w-full px-1">
                          {currentTrack ? getAlbumTitle(currentTrack) : 'VINYL'}
                        </span>
                        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-neutral-950 mt-0.5"></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-center mt-2.5 sm:mt-4 mb-2 sm:mb-2 w-full px-4">
                  <h1 className="text-xs sm:text-base font-bold text-white px-2 tracking-wide leading-snug break-words">
                    {currentTrack?.title}
                  </h1>

                  <div className="w-full flex justify-center mt-0.5 sm:mt-1 px-4">
                    <span className="text-[11px] sm:text-xs font-medium text-emerald-400 truncate max-w-[280px] sm:max-w-[320px]">
                      {currentTrack?.artist}
                    </span>
                  </div>
                </div>

                <div className="w-full px-3 mt-1.5 sm:mt-2 mb-2 sm:mb-2">
                  <div
                    onClick={handleProgressBarClick}
                    className="w-full h-1.5 bg-neutral-700/80 rounded-full cursor-pointer relative group flex items-center"
                  >
                    <div
                      className="h-full bg-emerald-400 rounded-full relative pointer-events-none transition-all duration-100"
                      style={{ width: `${progressPercent}%` }}
                    >
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[10px] sm:text-[11px] font-mono text-neutral-400 mt-1">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-4 sm:gap-5 my-1.5 sm:my-2">
                  <button
                    onClick={handlePrev}
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-white text-xs sm:text-sm transition-all transform active:scale-95 shadow-md"
                    title="Bài trước"
                  >
                    ⏮
                  </button>

                  <button
                    onClick={togglePlay}
                    className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center text-neutral-950 font-bold transition-all transform active:scale-95 shadow-lg shadow-emerald-500/20 text-sm sm:text-lg"
                    title={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                  >
                    {isPlaying ? '⏸' : '▶'}
                  </button>

                  <button
                    onClick={handleNext}
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-white text-xs sm:text-sm transition-all transform active:scale-95 shadow-md"
                    title="Bài tiếp"
                  >
                    ⏭
                  </button>
                </div>
              </div>

              <div className="w-full mt-auto border-t border-neutral-800/80 pt-2 sm:pt-3 pb-1">
                <div className="flex items-center justify-between w-full mb-1.5 sm:mb-2.5 px-1">
                  <h3 className="text-[10px] sm:text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    Danh sách phát tuần tự trong Album ({currentAlbumTracks.length} bài)
                  </h3>

                  <button
                    onClick={() => setShowPlaylist(true)}
                    className="p-1 rounded-lg bg-neutral-800 hover:bg-emerald-500/20 hover:text-emerald-400 text-neutral-300 transition-colors flex items-center justify-center"
                    title="Mở danh sách phát"
                  >
                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="5" y="4" width="14" height="4" rx="2" fill="currentColor" />
                      <line x1="5" y1="12" x2="19" y2="12" strokeLinecap="round" />
                      <line x1="5" y1="17" x2="19" y2="17" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>

                {currentTrack && (
                  <div className="text-xs p-2 sm:p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-3">
                    <span className="text-[10px] sm:text-[11px] text-neutral-500 font-mono shrink-0 font-bold">
                      {currentAlbumTracks.findIndex(t => t.id === currentTrack.id) !== -1
                        ? String(currentAlbumTracks.findIndex(t => t.id === currentTrack.id) + 1).padStart(2, '0')
                        : '01'}
                    </span>
                    <div className="flex flex-col flex-1 min-w-0">
                      <span className="font-semibold text-xs tracking-wide leading-snug break-words text-emerald-400">
                        {currentTrack.title}
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-neutral-400 mt-0.5 truncate">
                        {currentTrack.artist}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {showPlaylist && (
                <div className="absolute inset-0 bg-neutral-950/95 backdrop-blur-md z-20 p-4 sm:p-6 flex flex-col rounded-3xl animate-fadeIn">
                  <div className="flex items-center justify-between pb-3 border-b border-neutral-800 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400">📋</span>
                      <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                        Danh sách bài trong Album ({currentAlbumTracks.length})
                      </h3>
                    </div>
                    <button
                      onClick={() => setShowPlaylist(false)}
                      className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 flex items-center justify-center font-bold text-sm transition-colors"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="relative flex-1 min-h-0 flex">
                    <ul
                      ref={playlistScrollRef}
                      className={`space-y-2 flex-1 pr-3 ${NATIVE_SCROLLBAR_HIDDEN}`}
                    >
                      {currentAlbumTracks.map((t, idx) => {
                        const isCurrent = currentTrack?.id === t.id;
                        const originalIndex = tracks.findIndex(item => item.id === t.id);

                        return (
                          <li
                            key={t.id}
                            onClick={() => {
                              if (originalIndex !== -1) playTrack(originalIndex);
                              setShowPlaylist(false);
                            }}
                            className={`text-xs p-3 rounded-xl cursor-pointer transition-colors flex items-center gap-3 ${
                              isCurrent
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold'
                                : 'hover:bg-neutral-800/80 text-neutral-300 border border-transparent'
                            }`}
                          >
                            <span className="text-[11px] text-neutral-500 font-mono shrink-0 font-bold">
                              {idx < 9 ? `0${idx + 1}` : idx + 1}
                            </span>

                            <div className="flex flex-col flex-1 min-w-0">
                              <span className={`font-semibold text-xs tracking-wide leading-snug break-words ${isCurrent ? 'text-emerald-400' : 'text-white'}`}>
                                {t.title}
                              </span>
                              <span className="text-[10px] text-neutral-400 mt-0.5 truncate">
                                {t.artist}
                              </span>
                            </div>

                            {isCurrent && (
                              <span className="text-xs text-emerald-400 font-bold shrink-0">▶</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <CustomVerticalScrollbar
                      scrollRef={playlistScrollRef}
                      depsKey={`playlist-${currentAlbumTracks.length}-${showPlaylist}`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {currentTab !== 'player' && (
            <div className="relative flex-1 min-h-0 w-full flex">
              <div
                ref={mainScrollRef}
                className={`w-full h-full flex flex-col animate-fadeIn text-white pb-28 pr-2.5 ${NATIVE_SCROLLBAR_HIDDEN}`}
              >
                {currentTab === 'home' && (
                  <>
                    <div className="flex items-center justify-between w-full pt-1.5 pb-3 px-1 sticky top-0 bg-neutral-900/85 backdrop-blur-md z-20">
                      <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Tất Cả</h2>
                      <button
                        onClick={() => setCurrentTab('player')}
                        className="text-[10px] bg-neutral-800 px-2.5 py-1 rounded-full text-emerald-400 font-semibold hover:bg-neutral-700"
                      >
                        🎵 Mở Player
                      </button>
                    </div>

                    <h3 className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider w-full text-left mb-1.5 px-1">Đề xuất gần đây</h3>
                    <div className="w-full space-y-1.5 px-0.5">
                      {sortedTracksDesc.map((t: any, idx) => renderTrackRow(t, idx, false))}
                    </div>
                  </>
                )}

                {currentTab === 'search' && (
                  <>
                    <h2 className="text-xs font-bold pt-1 pb-2.5 px-1 text-emerald-400 uppercase tracking-widest sticky top-0 bg-neutral-900/85 backdrop-blur-md z-20">Tìm Kiếm</h2>
                    <input
                      type="text"
                      placeholder="Bạn muốn nghe bài gì, nghệ sĩ nào?"
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 mb-3"
                    />
                    <div className="w-full text-left px-0.5">
                      <p className="text-[10px] text-neutral-400 mb-2">Duyệt tìm tất cả</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-gradient-to-br from-pink-600 to-purple-700 p-2.5 rounded-xl font-bold text-xs">Nhạc Việt</div>
                        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-2.5 rounded-xl font-bold text-xs">TikTok Hits</div>
                        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-2.5 rounded-xl font-bold text-xs">Ballad Buồn</div>
                        <div className="bg-gradient-to-br from-amber-600 to-orange-700 p-2.5 rounded-xl font-bold text-xs">Remix Sôi Động</div>
                      </div>
                    </div>
                  </>
                )}

                {currentTab === 'library' && (
                  <>
                    <div className="flex items-center justify-between w-full pt-1 pb-2.5 px-1 sticky top-0 bg-neutral-900/85 backdrop-blur-md z-20">
                      <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Thư Viện</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full px-0.5">
                      {uniqueAlbums.map(album => (
                        <div
                          key={album.key}
                          onClick={() => {
                            const albumTracks = tracks
                              .filter(t => normalizeAlbumKey(getAlbumTitle(t)) === album.key)
                              .sort(compareTrackAsc);
                            const firstTrack = albumTracks[0];
                            if (firstTrack) {
                              const firstTrackIdx = tracks.findIndex(item => item.id === firstTrack.id);
                              if (firstTrackIdx !== -1) playTrack(firstTrackIdx);
                            }
                            setCurrentTab('player');
                          }}
                          className="bg-neutral-800/80 hover:bg-neutral-800 p-2.5 rounded-xl cursor-pointer flex items-center gap-3 transition-colors border border-neutral-700/50"
                        >
                          <img src={album.cover} alt={album.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-[11px] font-bold text-white leading-snug break-words">
                              {album.title}
                            </span>
                            <span className="text-[9px] text-emerald-400 mt-0.5">Album tuyển tập</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {currentTab === 'create' && (
                  <div className="text-center">
                    <h2 className="text-xs font-bold pt-1 pb-2.5 px-1 text-emerald-400 uppercase tracking-widest sticky top-0 bg-neutral-900/85 backdrop-blur-md z-20">Tạo Album Mới</h2>
                    <div className="w-full space-y-2.5 text-left px-0.5">
                      <div>
                        <label className="text-[9px] text-neutral-400 uppercase font-semibold">Tên Album</label>
                        <input type="text" placeholder="Nhập tên album của bạn..." className="w-full bg-neutral-800 border border-neutral-700 rounded-xl p-2 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label className="text-[9px] text-neutral-400 uppercase font-semibold">Mô tả / Tuyển tập</label>
                        <input type="text" placeholder="Nhập mô tả album..." className="w-full bg-neutral-800 border border-neutral-700 rounded-xl p-2 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500" />
                      </div>
                      <button onClick={() => alert('Đã tạo album thành công!')} className="w-full py-2.5 bg-emerald-500 text-neutral-950 font-bold rounded-xl text-xs hover:bg-emerald-400 transition-colors mt-2">
                        Lưu & Tạo Album
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <CustomVerticalScrollbar
                scrollRef={mainScrollRef}
                depsKey={mainScrollDepsKey}
              />
            </div>
          )}
        </div>

        {currentTab !== 'player' && (
          <div className="absolute bottom-0 left-0 right-0 bg-neutral-950/95 backdrop-blur-md border-t border-neutral-800/80 z-30 rounded-b-3xl">
            {showMiniPlayer && currentTrack && (
              <div className="px-3 pt-2 pb-1.5 border-b border-neutral-800/70">
                <div className="flex h-[36px] w-full items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900 px-2.5 py-1 shadow-md animate-fadeIn">
                  <div
                    onClick={() => setCurrentTab('player')}
                    className={`relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-neutral-700 bg-neutral-950 shadow-md ${
                      isPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '2.5s' }}
                    title="Bấm để mở giao diện đĩa than"
                  >
                    <div className="absolute top-0 right-1 h-2.5 w-1 rotate-45 rounded-full bg-gradient-to-b from-emerald-400 to-transparent" />
                    <div className="absolute bottom-0 left-1 h-2.5 w-1 rotate-45 rounded-full bg-gradient-to-t from-pink-500 to-transparent" />
                    <div className="z-10 flex h-2.5 w-2.5 items-center justify-center rounded-full border border-neutral-900 bg-emerald-500 shadow-inner">
                      <div className="h-1 w-1 rounded-full bg-neutral-950" />
                    </div>
                  </div>

                  <div
                    onClick={() => setCurrentTab('player')}
                    className="relative flex min-w-0 flex-1 cursor-pointer flex-col overflow-hidden"
                  >
                    <div
                      ref={marqueeBoxRef}
                      className="relative w-full overflow-hidden whitespace-nowrap"
                    >
                      <span
                        ref={titleSpanRef}
                        className="inline-block will-change-transform text-[11px] font-medium leading-tight text-white"
                      >
                        {currentTrack.title}
                      </span>
                    </div>
                    <span className="truncate text-[9px] leading-tight text-emerald-400">
                      {currentTrack.artist}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="p-1 text-[11px] text-neutral-400 transition-colors hover:text-white"
                      title="Bài trước"
                    >
                      ⏮
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-neutral-950 transition-transform hover:bg-emerald-400 active:scale-95"
                      title={isPlaying ? 'Tạm dừng' : 'Phát'}
                    >
                      {isPlaying ? '⏸' : '▶'}
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="p-1 text-[11px] text-neutral-400 transition-colors hover:text-white"
                      title="Bài sau"
                    >
                      ⏭
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="py-2 px-6 flex justify-around items-center">
              <button
                onClick={() => setCurrentTab('home')}
                className={`flex flex-col items-center gap-0.5 transition-colors ${currentTab === 'home' ? 'text-emerald-400 font-bold' : 'text-neutral-400 hover:text-white'}`}
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/>
                </svg>
                <span className="text-[9px]">Trang chủ</span>
              </button>

              <button
                onClick={() => setCurrentTab('search')}
                className={`flex flex-col items-center gap-0.5 transition-colors ${currentTab === 'search' ? 'text-emerald-400 font-bold' : 'text-neutral-400 hover:text-white'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                </svg>
                <span className="text-[9px]">Tìm kiếm</span>
              </button>

              <button
                onClick={() => setCurrentTab('library')}
                className={`flex flex-col items-center gap-0.5 transition-colors ${currentTab === 'library' ? 'text-emerald-400 font-bold' : 'text-neutral-400 hover:text-white'}`}
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z"/>
                </svg>
                <span className="text-[9px]">Thư viện</span>
              </button>

              <button
                onClick={() => setCurrentTab('create')}
                className={`flex flex-col items-center gap-0.5 transition-colors ${currentTab === 'create' ? 'text-emerald-400 font-bold' : 'text-neutral-400 hover:text-white'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
                </svg>
                <span className="text-[9px]">Tạo Album</span>
              </button>
            </div>
          </div>
        )}

        <style jsx>{`
          @keyframes zingEq1 {
            0%, 100% { height: 4px; }
            50% { height: 14px; }
          }
          @keyframes zingEq2 {
            0%, 100% { height: 13px; }
            50% { height: 4px; }
          }
          @keyframes zingEq3 {
            0%, 100% { height: 7px; }
            50% { height: 14px; }
          }
          .zing-bar-1 {
            height: 6px;
            animation: zingEq1 0.65s ease-in-out infinite;
          }
          .zing-bar-2 {
            height: 12px;
            animation: zingEq2 0.55s ease-in-out infinite;
          }
          .zing-bar-3 {
            height: 8px;
            animation: zingEq3 0.72s ease-in-out infinite;
          }
        `}</style>
      </div>
    </div>
  );
}