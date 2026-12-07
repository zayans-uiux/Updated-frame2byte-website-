import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface DraggableTypographyCanvasProps {
  compact?: boolean;
  className?: string;
}

interface LetterSpec {
  id: string;
  char: string;
  rx: number;
  ry: number;
  rotate: number;
}

const LETTERS: LetterSpec[] = [
  { id: 'f', char: 'F', rx: 0.42, ry: 0.22, rotate: -10 },
  { id: 'r', char: 'R', rx: 0.56, ry: 0.16, rotate: 8 },
  { id: 'a', char: 'A', rx: 0.70, ry: 0.25, rotate: -6 },
  { id: 'm', char: 'M', rx: 0.84, ry: 0.17, rotate: 10 },
  { id: 'e1', char: 'E', rx: 0.96, ry: 0.29, rotate: -8 },
  { id: 'two', char: '2', rx: 0.18, ry: 0.78, rotate: -5 },
  { id: 'b', char: 'B', rx: 0.48, ry: 0.56, rotate: 9 },
  { id: 'y', char: 'Y', rx: 0.64, ry: 0.65, rotate: -11 },
  { id: 't', char: 'T', rx: 0.80, ry: 0.54, rotate: 6 },
  { id: 'e2', char: 'E', rx: 0.94, ry: 0.75, rotate: -5 },
];

export default function DraggableTypographyCanvas({
  compact = false,
  className = '',
}: DraggableTypographyCanvasProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const topZRef = useRef<number>(20);
  const [boxWidth, setBoxWidth] = useState(compact ? 320 : 600);
  const [initialCoords, setInitialCoords] = useState<Record<string, { left: number; top: number }>>({});
  const [layoutVersion, setLayoutVersion] = useState(0);
  const hasInteractedRef = useRef(false);
  const [zMap, setZMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(LETTERS.map((l, idx) => [l.id, 10 + idx]))
  );

  const glyphBox = compact
    ? Math.max(44, Math.min(58, Math.round(boxWidth * 0.155)))
    : Math.max(64, Math.min(108, Math.round(boxWidth * 0.16)));

  const pad = compact ? 10 : 18;

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const updateLayout = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const w = rect.width;
      const h = rect.height;
      setBoxWidth(w);

      // Recompute base layout cleanly on resize only if user hasn't dragged yet, or on first measure
      if (!hasInteractedRef.current) {
        const box = compact
          ? Math.max(44, Math.min(58, Math.round(w * 0.155)))
          : Math.max(64, Math.min(108, Math.round(w * 0.16)));
        const p = compact ? 10 : 18;
        const maxX = Math.max(p, w - box - p);
        const maxY = Math.max(p, h - box - p);

        const next: Record<string, { left: number; top: number }> = {};
        for (const item of LETTERS) {
          next[item.id] = {
            left: Math.round(p + item.rx * (maxX - p)),
            top: Math.round(p + item.ry * (maxY - p)),
          };
        }
        setInitialCoords(next);
        setLayoutVersion((v) => v + 1);
      }
    };

    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(el);
    return () => observer.disconnect();
  }, [compact]);

  const bringToFront = (id: string) => {
    topZRef.current += 1;
    setZMap((prev) => ({ ...prev, [id]: topZRef.current }));
  };

  return (
    <div
      ref={canvasRef}
      className={`relative w-full h-full bg-[#FF3131] rounded-2xl lg:rounded-3xl overflow-hidden select-none touch-none ${className}`}
    >
      {LETTERS.map((letter) => {
        const pos = initialCoords[letter.id];
        if (!pos) return null;
        const z = zMap[letter.id] ?? 10;

        return (
          <motion.div
            key={`${letter.id}-${layoutVersion}`}
            drag
            dragConstraints={canvasRef}
            dragElastic={0}
            dragMomentum={false}
            onPointerDown={() => bringToFront(letter.id)}
            onDragStart={() => {
              hasInteractedRef.current = true;
              bringToFront(letter.id);
            }}
            whileHover={{ scale: 1.06 }}
            whileDrag={{
              scale: 1.1,
              filter: 'drop-shadow(0px 14px 20px rgba(0, 0, 0, 0.28))',
            }}
            style={{
              position: 'absolute',
              left: pos.left,
              top: pos.top,
              width: glyphBox,
              height: glyphBox,
              zIndex: z,
              fontSize: compact
                ? Math.round(glyphBox * 0.88)
                : Math.round(glyphBox * 0.94),
            }}
            className="flex items-center justify-center font-display font-black uppercase leading-none text-white cursor-grab active:cursor-grabbing will-change-transform drop-shadow-[0_4px_10px_rgba(0,0,0,0.14)]"
          >
            <span
              className="inline-block pointer-events-none"
              style={{ transform: `rotate(${letter.rotate}deg)` }}
            >
              {letter.char}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}
