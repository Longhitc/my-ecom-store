'use client';

import { usePathname } from 'next/navigation';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export interface Track {
  id: string;
  title: string;
  artist: string;
  audio_url: string;
  album_title?: string;
  cover_image?: string;
  album_id?: string;
  track_order: number;
}

interface AudioContextType {
  tracks: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  hasStarted: boolean;
  currentTime: number;
  duration: number;
  playTrack: (index: number) => void;
  togglePlay: () => void;
  handleNext: () => void;
  handlePrev: () => void;
  seekTo: (time: number) => void;
}

const DEFAULT_COVER =
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=512&auto=format&fit=crop';

const MUSIC_CACHE_KEY = 'shop_music_tracks_v1';
const MUSIC_BUST_KEY = 'shop_music_bust_v1';
const MUSIC_CHANNEL_NAME = 'shop_music_sync_v1';
const MUSIC_TTL_MS = 60 * 60 * 1000; // 60 phút

const AudioContext = createContext<AudioContextType | null>(null);

function getAlbumKey(track: Track): string {
  return String(track.album_id || track.album_title || 'Tuyển tập');
}

function compareTracksInAlbum(a: Track, b: Track): number {
  const orderA =
    typeof a.track_order === 'number' && !Number.isNaN(a.track_order) ? a.track_order : 0;
  const orderB =
    typeof b.track_order === 'number' && !Number.isNaN(b.track_order) ? b.track_order : 0;
  if (orderA !== orderB) return orderA - orderB;
  return String(a.id).localeCompare(String(b.id));
}

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminMusicPage = pathname === '/admin/music';

  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tracksRef = useRef<Track[]>([]);
  const currentIndexRef = useRef(0);
  const isPlayingRef = useRef(false);
  const isAdminMusicPageRef = useRef(isAdminMusicPage);

  tracksRef.current = tracks;
  currentIndexRef.current = currentIndex;
  isPlayingRef.current = isPlaying;
  isAdminMusicPageRef.current = isAdminMusicPage;

  // Xây dựng cấu trúc album -> danh sách bài đã sắp xếp theo track_order
  const { albumGroups, trackToAlbumPos } = useMemo(() => {
    const groupMap = new Map<string, Track[]>();
    const groupOrder: string[] = [];

    for (const track of tracks) {
      const key = getAlbumKey(track);
      if (!groupMap.has(key)) {
        groupMap.set(key, []);
        groupOrder.push(key);
      }
      groupMap.get(key)!.push(track);
    }

    const groups: Track[][] = groupOrder.map((key) =>
      [...groupMap.get(key)!].sort(compareTracksInAlbum)
    );

    const posMap = new Map<string, { albumIdx: number; trackIdx: number }>();
    groups.forEach((albumList, albumIdx) => {
      albumList.forEach((t, trackIdx) => {
        posMap.set(String(t.id), { albumIdx, trackIdx });
      });
    });

    return { albumGroups: groups, trackToAlbumPos: posMap };
  }, [tracks]);

  const albumGroupsRef = useRef(albumGroups);
  const trackToAlbumPosRef = useRef(trackToAlbumPos);
  albumGroupsRef.current = albumGroups;
  trackToAlbumPosRef.current = trackToAlbumPos;

  // Tìm index kế tiếp/trước đó: ưu tiên trong cùng album, hết album thì nhảy album kế/trước
  const resolveAdjacentTrackIndex = useCallback((direction: 1 | -1): number => {
    const allTracks = tracksRef.current;
    if (allTracks.length === 0) return 0;

    const current = allTracks[currentIndexRef.current];
    const groups = albumGroupsRef.current;
    const pos = current ? trackToAlbumPosRef.current.get(String(current.id)) : undefined;

    if (pos && groups.length > 0) {
      const currentAlbum = groups[pos.albumIdx];
      const nextTrackIdx = pos.trackIdx + direction;

      let targetTrack: Track | undefined;

      if (currentAlbum && nextTrackIdx >= 0 && nextTrackIdx < currentAlbum.length) {
        targetTrack = currentAlbum[nextTrackIdx];
      } else {
        const nextAlbumIdx = (pos.albumIdx + direction + groups.length) % groups.length;
        const nextAlbum = groups[nextAlbumIdx];
        if (nextAlbum && nextAlbum.length > 0) {
          targetTrack = direction === 1 ? nextAlbum[0] : nextAlbum[nextAlbum.length - 1];
        }
      }

      if (targetTrack) {
        const foundGlobalIdx = allTracks.findIndex(
          (t) => String(t.id) === String(targetTrack!.id)
        );
        if (foundGlobalIdx !== -1) return foundGlobalIdx;
      }
    }

    return (currentIndexRef.current + direction + allTracks.length) % allTracks.length;
  }, []);

  // Tự động dừng và tắt nhạc khi vào trang /admin/music
  useEffect(() => {
    if (isAdminMusicPage) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
    }
  }, [isAdminMusicPage]);

  // Hàm fetch danh sách nhạc (có cache sessionStorage 60 phút, tự bỏ cache khi có cờ bust từ admin)
  const fetchTracks = useCallback(async (force = false) => {
    if (isAdminMusicPageRef.current) return;

    let bustAt = 0;
    try {
      bustAt = Number(localStorage.getItem(MUSIC_BUST_KEY) || 0);
    } catch {
      bustAt = 0;
    }

    if (!force) {
      try {
        const raw = sessionStorage.getItem(MUSIC_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { savedAt?: number; data?: Track[] };
          const isFresh =
            typeof parsed.savedAt === 'number' &&
            Date.now() - parsed.savedAt < MUSIC_TTL_MS &&
            parsed.savedAt >= bustAt;

          if (isFresh && Array.isArray(parsed.data) && parsed.data.length > 0) {
            setTracks(parsed.data);
            return;
          }
        }
      } catch {
        // Bỏ qua lỗi đọc/parse cache
      }
    }

    try {
      const res = await fetch('/api/music', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && Array.isArray(data.data)) {
        const nextTracks: Track[] = data.data;
        setTracks((prev) => {
          const playingId = prev[currentIndexRef.current]?.id;
          if (playingId) {
            const nextIdx = nextTracks.findIndex((t) => String(t.id) === String(playingId));
            setCurrentIndex(nextIdx !== -1 ? nextIdx : 0);
          }
          return nextTracks;
        });

        try {
          sessionStorage.setItem(
            MUSIC_CACHE_KEY,
            JSON.stringify({ savedAt: Date.now(), data: nextTracks })
          );
        } catch {
          // Bỏ qua lỗi ghi cache (quota/private mode)
        }
      }
    } catch (err) {
      console.error('Lỗi fetch music context:', err);
    }
  }, []);

  // Load ban đầu + lắng nghe tín hiệu Refresh từ trang /admin/music
  useEffect(() => {
    if (isAdminMusicPage) return;

    fetchTracks(false);

    const onStorage = (e: StorageEvent) => {
      if (e.key === MUSIC_BUST_KEY) {
        fetchTracks(true);
      }
    };
    window.addEventListener('storage', onStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(MUSIC_CHANNEL_NAME);
      channel.onmessage = (ev) => {
        if (ev?.data?.type === 'bust') {
          fetchTracks(true);
        }
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, [isAdminMusicPage, fetchTracks]);

  const currentTrack = tracks[currentIndex] || null;
  const currentAudioUrl = currentTrack?.audio_url || '';

  const handleNext = useCallback(() => {
    if (isAdminMusicPageRef.current || tracksRef.current.length === 0) return;
    const nextIdx = resolveAdjacentTrackIndex(1);
    setHasStarted(true);
    setCurrentIndex(nextIdx);
    setIsPlaying(true);
  }, [resolveAdjacentTrackIndex]);

  const handlePrev = useCallback(() => {
    if (isAdminMusicPageRef.current || tracksRef.current.length === 0) return;
    const prevIdx = resolveAdjacentTrackIndex(-1);
    setHasStarted(true);
    setCurrentIndex(prevIdx);
    setIsPlaying(true);
  }, [resolveAdjacentTrackIndex]);

  const playTrack = useCallback((index: number) => {
    if (isAdminMusicPageRef.current) return;
    if (index < 0 || index >= tracksRef.current.length) return;
    setCurrentIndex(index);
    setIsPlaying(true);
    setHasStarted(true);
  }, []);

  const togglePlay = useCallback(() => {
    if (isAdminMusicPageRef.current) return;
    const audio = audioRef.current;
    const track = tracksRef.current[currentIndexRef.current];
    if (!audio || !track?.audio_url) return;

    if (!hasStarted) setHasStarted(true);

    if (isPlayingRef.current) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.error('Lỗi play audio:', err);
          setIsPlaying(false);
        });
    }
  }, [hasStarted]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const safeTime = Math.max(0, Number.isFinite(time) ? time : 0);
    audio.currentTime = safeTime;
    setCurrentTime(safeTime);
  }, []);

  // Cập nhật Media Session API
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    if (currentTrack) {
      const artworkUrl =
        currentTrack.cover_image && currentTrack.cover_image.startsWith('http')
          ? currentTrack.cover_image
          : DEFAULT_COVER;

      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album_title || 'Tuyển tập',
        artwork: [
          { src: artworkUrl, sizes: '96x96', type: 'image/jpeg' },
          { src: artworkUrl, sizes: '128x128', type: 'image/jpeg' },
          { src: artworkUrl, sizes: '192x192', type: 'image/jpeg' },
          { src: artworkUrl, sizes: '256x256', type: 'image/jpeg' },
          { src: artworkUrl, sizes: '512x512', type: 'image/jpeg' },
        ],
      });
    }

    navigator.mediaSession.setActionHandler('play', () => {
      if (isAdminMusicPageRef.current) return;
      const audio = audioRef.current;
      const track = tracksRef.current[currentIndexRef.current];
      if (audio && track?.audio_url) {
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
            setHasStarted(true);
          })
          .catch((err) => console.error('Lỗi play mediaSession:', err));
      }
    });

    navigator.mediaSession.setActionHandler('pause', () => {
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    });

    navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
    navigator.mediaSession.setActionHandler('nexttrack', handleNext);
  }, [currentTrack, handleNext, handlePrev]);

  // 1. Chỉ tạo lại HTMLAudioElement khi đổi nguồn nhạc (currentAudioUrl)
  useEffect(() => {
    if (!currentAudioUrl || isAdminMusicPage) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = currentAudioUrl;
    audioRef.current = audio;

    setCurrentTime(0);
    setDuration(0);

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const onEnded = () => {
      handleNext();
    };

    const onError = () => {
      console.error('Lỗi tải/phát file audio:', currentAudioUrl);
      if (isPlayingRef.current && tracksRef.current.length > 1) {
        handleNext();
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    if (isPlayingRef.current) {
      audio.play().catch((err) => {
        console.error('Lỗi tự động phát bài kế tiếp:', err);
        setIsPlaying(false);
      });
    }

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.src = '';
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
    };
  }, [currentAudioUrl, isAdminMusicPage, handleNext]);

  // 2. Đồng bộ play / pause tách biệt khi isPlaying thay đổi trên cùng 1 bài
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentAudioUrl || isAdminMusicPage) return;

    if (isPlaying) {
      if (audio.paused) {
        audio.play().catch((err) => {
          console.error('Lỗi play khi đổi trạng thái:', err);
          setIsPlaying(false);
        });
      }
    } else if (!audio.paused) {
      audio.pause();
    }
  }, [isPlaying, currentAudioUrl, isAdminMusicPage]);

  const value = useMemo(
    () => ({
      tracks,
      currentIndex,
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
    }),
    [
      tracks,
      currentIndex,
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
    ]
  );

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}

export const useAudio = () => {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used inside AudioProvider');
  return ctx;
};