'use client';

import { useAudio } from '@/context/AudioContext';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

interface MiniPlayerProps {
  variant?: 'desktop' | 'mobile';
}

function SingleRelayTitle({
  title,
  isActive,
  textClassName,
}: {
  title: string;
  isActive: boolean;
  textClassName: string;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const animStartRef = useRef<number | null>(null);

  useEffect(() => {
    animStartRef.current = null;
    if (spanRef.current) {
      spanRef.current.style.transform = 'translate3d(0px, 0, 0)';
    }
  }, [title, isActive]);

  useEffect(() => {
    if (!isActive) {
      if (spanRef.current) {
        spanRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      return;
    }

    let rafId = 0;
    const pauseMs = 2000;  // Đứng yên 2s ở đầu dòng (x = 0)
    const moveMs = 14000;  // Chạy đều 1 chiều từ trái qua phải (dịch x sang trái và vòng từ mép phải vào)
    const cycleMs = pauseMs + moveMs;

    const tick = (now: number) => {
      if (animStartRef.current === null) {
        animStartRef.current = now;
      }

      const elapsed = (now - animStartRef.current) % cycleMs;
      const boxEl = boxRef.current;
      const spanEl = spanRef.current;

      if (boxEl && spanEl) {
        const boxW = boxEl.clientWidth || 160;
        const textW = spanEl.scrollWidth || 80;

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
  }, [isActive, title]);

  return (
    <div ref={boxRef} className="relative w-full overflow-hidden whitespace-nowrap">
      <span
        ref={spanRef}
        className={`inline-block will-change-transform ${textClassName}`}
      >
        {title}
      </span>
    </div>
  );
}

export default function MiniPlayer({ variant = 'desktop' }: MiniPlayerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentTrack, isPlaying, hasStarted, togglePlay, handleNext, handlePrev } = useAudio();

  const isHidden = pathname === '/music' || pathname === '/admin/music' || !hasStarted || !currentTrack;

  if (variant === 'mobile') {
    if (isHidden) return null;

    return (
      <div className="flex w-full items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900 px-2.5 py-1 shadow-md animate-fadeIn">
        {/* Đĩa than mini */}
        <div
          onClick={() => router.push('/music')}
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

        {/* Thông tin bài hát trên mobile */}
        <div
          onClick={() => router.push('/music')}
          className="relative flex min-w-0 flex-1 cursor-pointer flex-col overflow-hidden"
        >
          <SingleRelayTitle
            title={currentTrack.title}
            isActive={isPlaying && !isHidden}
            textClassName="text-[11px] font-medium leading-tight text-white"
          />
          <span className="truncate text-[9px] leading-tight text-emerald-400">
            {currentTrack.artist}
          </span>
        </div>

        {/* Nút điều khiển */}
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
    );
  }

  if (isHidden) {
    return <div className="hidden w-[240px] md:block"></div>;
  }

  return (
    <div className="flex w-[260px] shrink-0 items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 shadow-lg animate-fadeIn">
      {/* Đĩa than mini */}
      <div
        onClick={() => router.push('/music')}
        className={`relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-neutral-700 bg-neutral-950 shadow-md ${
          isPlaying ? 'animate-spin' : ''
        }`}
        style={{ animationDuration: '2.5s' }}
        title="Bấm để mở giao diện đĩa than"
      >
        <div className="absolute top-0 right-1 h-3 w-1.5 rotate-45 rounded-full bg-gradient-to-b from-emerald-400 to-transparent" />
        <div className="absolute bottom-0 left-1 h-3 w-1.5 rotate-45 rounded-full bg-gradient-to-t from-pink-500 to-transparent" />

        <div className="z-10 flex h-3 w-3 items-center justify-center rounded-full border border-neutral-900 bg-emerald-500 shadow-inner">
          <div className="h-1 w-1 rounded-full bg-neutral-950" />
        </div>
      </div>

      {/* Thông tin bài hát trên desktop */}
      <div
        onClick={() => router.push('/music')}
        className="relative flex min-w-0 flex-1 cursor-pointer flex-col overflow-hidden"
      >
        <SingleRelayTitle
          title={currentTrack.title}
          isActive={isPlaying && !isHidden}
          textClassName="text-xs font-medium leading-tight text-white"
        />
        <span className="truncate text-[10px] text-emerald-400">
          {currentTrack.artist}
        </span>
      </div>

      {/* Nút điều khiển */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button onClick={handlePrev} className="p-1 text-xs text-neutral-400 transition-colors hover:text-white" title="Bài trước">⏮</button>
        <button
          onClick={togglePlay}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-neutral-950 transition-transform hover:bg-emerald-400 active:scale-95"
          title={isPlaying ? 'Tạm dừng' : 'Phát'}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <button onClick={handleNext} className="p-1 text-xs text-neutral-400 transition-colors hover:text-white" title="Bài sau">⏭</button>
      </div>
    </div>
  );
}