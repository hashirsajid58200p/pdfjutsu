import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@iconify/react/offline";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import pauseIcon from "@iconify-icons/lucide/pause";
import playIcon from "@iconify-icons/lucide/play";
import rotateCcwIcon from "@iconify-icons/lucide/rotate-ccw";
import xIcon from "@iconify-icons/lucide/x";

type DemoClipId = "invoice" | "rtl";

const DEMO_CLIPS: Record<
  DemoClipId,
  { label: string; src: string; poster: string; subtitle: string }
> = {
  invoice: {
    label: "Invoice · Subset Check",
    src: "/media/demo-invoice.mp4",
    poster: "/media/demo-invoice-poster.webp",
    subtitle: "In-place editing of a subset-font invoice with transparent fallback badge and visual diff",
  },
  rtl: {
    label: "Urdu Prototype (In Progress)",
    src: "/media/demo-rtl.mp4",
    poster: "/media/demo-rtl-poster.webp",
    subtitle: "Early prototype preview — Urdu/Arabic editing is disabled in Studio until Phases 2–3 pass pixel tests",
  },
};

export default function DemoVideoModal({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [clip, setClip] = useState<DemoClipId>("invoice");
  const [isPlaying, setIsPlaying] = useState(true);
  const [isEnded, setIsEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const activeClip = DEMO_CLIPS[clip];
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  // Lock page scroll while modal is open
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Reset and autoplay whenever modal opens or clip switches
  useEffect(() => {
    if (!open) return;
    setIsEnded(false);
    setCurrentTime(0);
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => setIsPlaying(false));
    }
  }, [open, clip]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isEnded) {
      v.currentTime = 0;
      setIsEnded(false);
      void v.play();
      setIsPlaying(true);
      return;
    }
    if (v.paused) {
      void v.play();
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  }, [isEnded]);

  const handleScrub = (clientX: number) => {
    const v = videoRef.current;
    const bar = progressBarRef.current;
    if (!v || !bar || duration <= 0) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const next = ratio * duration;
    v.currentTime = next;
    setCurrentTime(next);
    setIsEnded(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === " " || e.key.toLowerCase() === "k") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft" && videoRef.current) {
        e.preventDefault();
        videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 2);
      } else if (e.key === "ArrowRight" && videoRef.current) {
        e.preventDefault();
        videoRef.current.currentTime = Math.min(duration || 30, videoRef.current.currentTime + 2);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [duration, onClose, open, togglePlay]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="PDFJutsu Studio Product Demo"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0D0E11] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.95)] sm:rounded-3xl"
          >
            {/* Header with Clip Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121318] px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src="/brand/pdfjutsu-icon-dark.svg"
                  alt=""
                  width={26}
                  height={26}
                  className="size-6.5 shrink-0 rounded-lg"
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-paper">
                    PDFJutsu Studio Recording
                  </div>
                  <div className="hidden truncate text-xs text-slate sm:block">
                    {activeClip.subtitle}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-full border border-white/12 bg-black/40 p-0.5 text-xs">
                  {(Object.keys(DEMO_CLIPS) as DemoClipId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setClip(id)}
                      className={`cursor-pointer rounded-full px-3 py-1 font-medium transition-colors ${
                        clip === id
                          ? "bg-vermilion text-ink font-semibold"
                          : "text-mist hover:text-paper"
                      }`}
                    >
                      {DEMO_CLIPS[id].label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close demo video"
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-white/12 bg-white/[0.04] text-mist transition-colors hover:border-white/25 hover:bg-white/10 hover:text-paper"
                >
                  <Icon icon={xIcon} className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrubbable Vermilion Progress Line */}
            <div
              ref={progressBarRef}
              role="slider"
              tabIndex={0}
              aria-label="Seek demo video"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onClick={(e) => {
                e.stopPropagation();
                handleScrub(e.clientX);
              }}
              className="relative h-1.5 w-full cursor-pointer bg-white/12 transition-[height] duration-150 hover:h-2"
            >
              <div
                className="h-full bg-vermilion transition-[width] duration-150 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Local Offline Video Stage */}
            <div className="group/player relative aspect-[16/10] w-full overflow-hidden bg-black select-none">
              <video
                ref={videoRef}
                key={activeClip.src}
                src={activeClip.src}
                poster={activeClip.poster}
                muted
                playsInline
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
                onPlay={() => {
                  setIsPlaying(true);
                  setIsEnded(false);
                }}
                onPause={() => setIsPlaying(false)}
                onEnded={() => {
                  setIsPlaying(false);
                  setIsEnded(true);
                }}
                onClick={togglePlay}
                className="size-full cursor-pointer object-contain bg-[#0A0A0D]"
              />

              {/* Hover Pause Indicator while Playing */}
              {isPlaying && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover/player:opacity-100">
                  <span
                    aria-hidden="true"
                    className="grid size-16 place-items-center rounded-full border border-white/25 bg-[#0B0C10]/75 text-paper shadow-2xl backdrop-blur-md"
                  >
                    <Icon icon={pauseIcon} className="size-6 fill-current" aria-hidden="true" />
                  </span>
                </div>
              )}

              {/* Paused Overlay */}
              {!isPlaying && !isEnded && (
                <div
                  onClick={togglePlay}
                  className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/45 backdrop-blur-[3px]"
                >
                  <button
                    type="button"
                    aria-label="Resume demo"
                    className="grid size-20 cursor-pointer place-items-center rounded-full border border-white/25 bg-[#0B0C10]/85 text-vermilion shadow-[0_20px_50px_rgba(0,0,0,0.7),0_0_0_6px_rgba(255,90,74,0.14)] backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
                  >
                    <Icon icon={playIcon} className="ml-1 size-8 fill-current" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Ended Overlay with Replay + Open Studio */}
              {isEnded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-6 text-center backdrop-blur-md">
                  <img
                    src="/brand/pdfjutsu-icon-dark.svg"
                    alt=""
                    width={48}
                    height={48}
                    className="size-12 rounded-xl shadow-lg"
                  />
                  <h3 className="mt-4 text-xl font-semibold tracking-tight text-paper sm:text-2xl">
                    Ready to edit your own PDF?
                  </h3>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:border-white/35 hover:bg-white/[0.12]"
                    >
                      <Icon icon={rotateCcwIcon} className="size-4 text-vermilion" aria-hidden="true" />
                      <span>Replay clip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate("/app");
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-vermilion px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-paper"
                    >
                      <span>Open Web Studio</span>
                      <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
