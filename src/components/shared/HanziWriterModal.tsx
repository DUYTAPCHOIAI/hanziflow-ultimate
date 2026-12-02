import HanziWriter from 'hanzi-writer';
import {
  Brush,
  Eraser,
  Eye,
  EyeOff,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractHanziChars, getAutoPinyin } from '../../lib/chineseUtils';
import { speakChinese, type SpeechRate } from '../../lib/speech';

interface HanziWriterModalProps {
  text: string;
  isOpen: boolean;
  ttsRate?: SpeechRate;
  onClose: () => void;
}

type WriterMode = 'animate' | 'quiz' | 'canvas';

interface Point {
  x: number;
  y: number;
}

export function HanziWriterModal({
  text,
  isOpen,
  ttsRate = 0.85,
  onClose,
}: HanziWriterModalProps) {
  const chars = useMemo(() => extractHanziChars(text), [text]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [mode, setMode] = useState<WriterMode>('animate');
  const [showOutline, setShowOutline] = useState(true);
  const [mistakes, setMistakes] = useState(0);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);

  // HanziWriter refs
  const containerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);

  // Freehand HTML5 Canvas fallback refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Point[][]>([]);
  const drawingRef = useRef(false);

  const safeIdx = activeIdx < chars.length ? activeIdx : 0;
  const activeChar = chars[safeIdx] ?? '';

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Redraw HTML5 Canvas strokes cleanly (Retina-scaled 240x240)
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 240;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const isDark = document.documentElement.classList.contains('dark');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = isDark ? '#F87171' : '#C83E37';

    for (const stroke of strokesRef.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x, stroke[i].y);
        }
      }
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    if (mode === 'canvas' && isOpen) {
      redrawCanvas();
    }
  }, [mode, isOpen, activeChar, redrawCanvas]);

  // Initialize HanziWriter when in animate / quiz mode, with automatic CDN timeout fallback to HTML5 Canvas
  useEffect(() => {
    if (!isOpen || !activeChar || mode === 'canvas' || !containerRef.current) return;

    const el = containerRef.current;
    el.innerHTML = '';

    const isDark = document.documentElement.classList.contains('dark');
    let settled = false;

    const switchToCanvasFallback = (reason: string) => {
      if (settled) return;
      settled = true;
      setFallbackReason(reason);
      setMode('canvas');
    };

    // If sandbox blocks jsdelivr CDN and fetch hangs or fails silently, auto-switch to HTML5 Canvas after 3s
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        switchToCanvasFallback(
          'Môi trường hiện tại chặn tải dữ liệu nét từ CDN — đã tự động chuyển sang Bảng vẽ tay (HTML5 Canvas) có chữ mờ hướng dẫn.',
        );
      }
    }, 3000);

    try {
      const writer = HanziWriter.create(el, activeChar, {
        width: 240,
        height: 240,
        padding: 16,
        showOutline,
        showCharacter: mode === 'animate',
        strokeAnimationSpeed: 1.15,
        delayBetweenStrokes: 240,
        strokeColor: isDark ? '#F3F4F6' : '#1C1917',
        radicalColor: '#C83E37',
        outlineColor: isDark ? '#374151' : '#E5E0D8',
        drawingColor: '#C83E37',
        highlightColor: '#059669',
        onLoadCharDataSuccess: () => {
          settled = true;
          window.clearTimeout(timeoutId);
        },
        onLoadCharDataError: () => {
          window.clearTimeout(timeoutId);
          switchToCanvasFallback(
            'Không tải được dữ liệu nét chữ từ CDN (sandbox chặn mạng hoặc offline) — đã tự động mở Bảng vẽ tay HTML5 Canvas!',
          );
        },
      });

      writerRef.current = writer;

      if (mode === 'animate') {
        writer.animateCharacter();
      } else {
        writer.quiz({
          showHintAfterMisses: 2,
          highlightOnComplete: true,
          onMistake: () => {
            setMistakes((m) => m + 1);
          },
          onComplete: () => {
            setQuizCompleted(true);
          },
        });
      }
    } catch {
      window.clearTimeout(timeoutId);
      queueMicrotask(() => {
        switchToCanvasFallback('Đã chuyển sang Bảng vẽ tay HTML5 Canvas.');
      });
    }

    return () => {
      settled = true;
      window.clearTimeout(timeoutId);
      writerRef.current = null;
      el.innerHTML = '';
    };
  }, [isOpen, activeChar, mode, showOutline]);

  if (!isOpen || chars.length === 0) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 240,
      y: ((e.clientY - rect.top) / rect.height) * 240,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    strokesRef.current = [...strokesRef.current, [pt]];
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getCanvasPoint(e);
    const current = strokesRef.current[strokesRef.current.length - 1];
    if (current) {
      current.push(pt);
      redrawCanvas();
    }
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleClearCanvas = () => {
    strokesRef.current = [];
    setStrokeCount(0);
    redrawCanvas();
  };

  const handleUndoStroke = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  };

  const handleReplay = () => {
    if (mode === 'canvas') {
      handleClearCanvas();
      return;
    }
    if (!writerRef.current) return;
    if (mode === 'animate') {
      writerRef.current.animateCharacter();
    } else {
      setMistakes(0);
      setQuizCompleted(false);
      writerRef.current.quiz({
        showHintAfterMisses: 2,
        highlightOnComplete: true,
        onMistake: () => setMistakes((m) => m + 1),
        onComplete: () => setQuizCompleted(true),
      });
    }
  };

  const resetForCharOrMode = (nextIdx: number, nextMode: WriterMode) => {
    setActiveIdx(nextIdx);
    setMode(nextMode);
    setMistakes(0);
    setQuizCompleted(false);
    if (nextMode !== 'canvas') {
      setFallbackReason(null);
    }
    strokesRef.current = [];
    setStrokeCount(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Luyện viết nét chữ Hán"
    >
      <div
        className="paper-card animate-card-in w-full max-w-md rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-[#C83E37] dark:bg-rose-950/50 dark:text-rose-400">
              <PenTool className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Luyện Viết Chữ Hán
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {activeChar} · {getAutoPinyin(activeChar)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speakChinese(activeChar, ttsRate)}
              className="cursor-pointer rounded-lg p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              title="Nghe phát âm chữ này"
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              title="Đóng (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Character Selector Tabs */}
        {chars.length > 1 && (
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            {chars.map((ch, idx) => (
              <button
                key={`${ch}-${idx}`}
                type="button"
                onClick={() => resetForCharOrMode(idx, mode)}
                className={`font-hanzi flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border text-xl font-medium transition ${
                  idx === safeIdx
                    ? 'border-[#C83E37] bg-[#C83E37] text-white shadow-xs'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        )}

        {/* 3 Mode Tabs: Animate / Quiz / Offline Canvas */}
        <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800/80">
          <button
            type="button"
            onClick={() => resetForCharOrMode(safeIdx, 'animate')}
            className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition ${
              mode === 'animate'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            Xem nét
          </button>
          <button
            type="button"
            onClick={() => resetForCharOrMode(safeIdx, 'quiz')}
            className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition ${
              mode === 'quiz'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Chấm nét
          </button>
          <button
            type="button"
            onClick={() => resetForCharOrMode(safeIdx, 'canvas')}
            className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition ${
              mode === 'canvas'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <Brush className="h-3.5 w-3.5" />
            Vẽ tay
          </button>
        </div>

        {/* Auto-fallback Notice Banner */}
        {fallbackReason && mode === 'canvas' && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            {fallbackReason}
          </div>
        )}

        {/* Drawing / Writer Box (Mì-zì-gé grid) */}
        <div className="relative mx-auto flex h-[256px] w-[256px] items-center justify-center overflow-hidden rounded-2xl border-2 border-rose-200/80 bg-[#FDFCF9] dark:border-rose-900/40 dark:bg-stone-900/90">
          <div className="hanzi-grid-bg pointer-events-none absolute inset-2 rounded-xl border border-dashed border-rose-300/60 dark:border-rose-800/40" />

          {mode === 'canvas' ? (
            <>
              {/* Faint background Chinese character guide */}
              {showOutline && (
                <span
                  aria-hidden="true"
                  className="font-hanzi pointer-events-none absolute inset-0 flex select-none items-center justify-center text-[188px] leading-none font-normal text-stone-300/55 dark:text-stone-700/65"
                >
                  {activeChar}
                </span>
              )}
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative z-10 h-[240px] w-[240px] cursor-crosshair touch-none"
              />
            </>
          ) : (
            <div ref={containerRef} className="relative z-10 touch-none" />
          )}
        </div>

        {/* Status & Controls */}
        <div className="mt-4 flex flex-col gap-3">
          {mode === 'quiz' && (
            <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs dark:bg-stone-800/60">
              {quizCompleted ? (
                <span className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                  Xuất sắc! Bạn đã viết đúng toàn bộ nét chữ {activeChar}.
                </span>
              ) : (
                <span className="text-stone-600 dark:text-stone-300">
                  Dùng chuột hoặc ngón tay tô đúng thứ tự nét. (Gợi ý sau 2 lần sai)
                </span>
              )}
              <span className="ml-2 shrink-0 rounded-md bg-stone-200/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-700 dark:bg-stone-700 dark:text-stone-200">
                Sai: {mistakes}
              </span>
            </div>
          )}

          {mode === 'canvas' && (
            <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-2 text-xs dark:bg-stone-800/60">
              <span className="text-stone-600 dark:text-stone-300">
                Tô tự do theo khung chữ mờ bên dưới (hoạt động 100% offline).
              </span>
              <span className="ml-2 shrink-0 rounded-md bg-stone-200/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-700 dark:bg-stone-700 dark:text-stone-200">
                {strokeCount} nét
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowOutline((v) => !v)}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              {showOutline ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showOutline ? 'Ẩn chữ mờ' : 'Hiện chữ mờ'}
            </button>

            <div className="flex items-center gap-2">
              {mode === 'canvas' && (
                <button
                  type="button"
                  onClick={handleUndoStroke}
                  disabled={strokeCount === 0}
                  className="flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Hoàn tác
                </button>
              )}

              <button
                type="button"
                onClick={handleReplay}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#C83E37] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#A82C25]"
              >
                {mode === 'canvas' ? (
                  <>
                    <Eraser className="h-3.5 w-3.5" />
                    Xóa bảng
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    {mode === 'animate' ? 'Chạy lại nét' : 'Viết lại'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
