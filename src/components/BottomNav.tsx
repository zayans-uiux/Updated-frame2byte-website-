import { useEffect, useRef, useState } from 'react';
import { motion, PanInfo } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  MobilePageTheme,
  detectThemeAtPoint,
  getFallbackMobileTheme,
} from '../utils/mobilePageTheme';

interface CarouselNavItem {
  id: string;
  num: string;
  label: string;
  path: string;
}

const NAV_ITEMS: CarouselNavItem[] = [
  { id: 'home', num: '01', label: 'HOME', path: '/' },
  { id: 'work', num: '02', label: 'WORK', path: '/works' },
  { id: 'services', num: '03', label: 'SERVICES', path: '/services' },
  { id: 'f2bmake', num: '04', label: 'F2B.MAKE', path: '/f2b-make' },
  { id: 'frameai', num: '05', label: 'FRAME.AI', path: '/frameai' },
  { id: 'contact', num: '06', label: "LET'S TALK", path: '/contact' },
];

function getRouteIndex(pathname: string): number {
  if (pathname === '/works' || pathname === '/portfolio') return 1;
  if (pathname.startsWith('/services')) return 2;
  if (pathname === '/f2b-make') return 3;
  if (pathname === '/frameai') return 4;
  if (pathname === '/contact') return 5;
  return 0;
}

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const dockRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const activeIndex = getRouteIndex(location.pathname);
  const prevIndexRef = useRef<number>(activeIndex);
  const [virtualIndex, setVirtualIndex] = useState<number>(activeIndex);
  const [dockWidth, setDockWidth] = useState<number>(375);
  const [theme, setTheme] = useState<MobilePageTheme>(() =>
    getFallbackMobileTheme(location.pathname)
  );

  useEffect(() => {
    const prev = prevIndexRef.current;
    if (prev !== activeIndex) {
      const len = NAV_ITEMS.length;
      let diff = (activeIndex - prev + len) % len;
      if (diff > len / 2) diff -= len;
      setVirtualIndex((v) => v + diff);
      prevIndexRef.current = activeIndex;
    }
  }, [activeIndex]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setDockWidth(w);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let rafId: number | null = null;

    const detectTheme = () => {
      rafId = null;
      if (typeof window === 'undefined' || window.innerWidth >= 768) return;
      if (location.pathname === '/f2b-make') {
        setTheme('white');
        return;
      }
      const detected = detectThemeAtPoint(
        Math.round(window.innerWidth / 2),
        Math.max(80, window.innerHeight - 84),
        dockRef.current,
        location.pathname
      );
      setTheme(detected);
    };

    const scheduleDetect = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(detectTheme);
    };

    detectTheme();
    const t = window.setTimeout(detectTheme, 120);
    window.addEventListener('scroll', scheduleDetect, { passive: true });
    window.addEventListener('resize', scheduleDetect);

    return () => {
      window.clearTimeout(t);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleDetect);
      window.removeEventListener('resize', scheduleDetect);
    };
  }, [location.pathname]);

  const navigateToItem = (targetIndex: number) => {
    const len = NAV_ITEMS.length;
    const normalized = ((targetIndex % len) + len) % len;
    const targetItem = NAV_ITEMS[normalized];

    try {
      if ('vibrate' in navigator) navigator.vibrate(8);
    } catch {
      // Ignore
    }

    if (targetItem.path === '/') {
      if (location.pathname !== '/') {
        navigate('/');
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (location.pathname !== targetItem.path) {
      navigate(targetItem.path);
    }
  };

  const handlePanEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x <= -32 || info.velocity.x <= -220) {
      navigateToItem(activeIndex + 1);
    } else if (info.offset.x >= 32 || info.velocity.x >= 220) {
      navigateToItem(activeIndex - 1);
    }
  };

  // Pure crisp Gen-Z editorial color tokens — zero glow, zero blur, zero background bubbles
  const dockStyles =
    theme === 'orange'
      ? {
          container: 'bg-[#FF3131] text-[#0B0B0B] border-t border-black/20',
          inactiveText: 'text-[#0B0B0B]/80',
          activeText: 'text-white',
          barColor: 'bg-white',
          indexColor: 'text-[#0B0B0B]/70',
          homeBar: 'bg-[#0B0B0B]/30',
        }
      : theme === 'black'
      ? {
          container: 'bg-[#0B0B0B] text-white border-t border-white/15',
          inactiveText: 'text-white/75',
          activeText: 'text-[#FF3131]',
          barColor: 'bg-[#FF3131]',
          indexColor: 'text-white/50',
          homeBar: 'bg-white/30',
        }
      : {
          container: 'bg-white text-[#0B0B0B] border-t border-black/15',
          inactiveText: 'text-[#0B0B0B]/75',
          activeText: 'text-[#FF3131]',
          barColor: 'bg-[#FF3131]',
          indexColor: 'text-[#0B0B0B]/50',
          homeBar: 'bg-[#0B0B0B]/25',
        };

  // Clock-like circular arc spacing pushing Left & Right comfortably to corners
  const stepPx = Math.max(122, Math.round(dockWidth * 0.37));
  const visibleSlots = [
    virtualIndex - 2,
    virtualIndex - 1,
    virtualIndex,
    virtualIndex + 1,
    virtualIndex + 2,
  ];

  return (
    <nav
      ref={dockRef}
      aria-label="Mobile navigation carousel"
      className={`md:hidden fixed bottom-0 inset-x-0 z-[60] select-none transition-colors duration-300 ${dockStyles.container}`}
    >
      <motion.div
        ref={trackRef}
        onPanEnd={handlePanEnd}
        className="relative w-full h-[54px] overflow-x-clip flex items-center justify-center touch-pan-y"
      >
        {visibleSlots.map((slot) => {
          const offset = slot - virtualIndex; // -2, -1, 0, +1, +2
          const len = NAV_ITEMS.length;
          const itemIdx = ((slot % len) + len) % len;
          const item = NAV_ITEMS[itemIdx];
          const isCenter = offset === 0;
          const isVisibleSide = offset === -1 || offset === 1;

          return (
            <motion.button
              key={slot}
              type="button"
              onClick={() => navigateToItem(itemIdx)}
              whileTap={{ scale: 0.92 }}
              initial={false}
              animate={{
                x: offset * stepPx,
                y: isCenter ? -4 : Math.abs(offset) * 9,
                rotate: offset * 10,
                scale: isCenter ? 1.06 : 0.92,
                opacity: isCenter ? 1 : isVisibleSide ? 0.8 : 0,
              }}
              transition={{
                type: 'spring',
                stiffness: 390,
                damping: 32,
                mass: 0.72,
              }}
              style={{
                pointerEvents: Math.abs(offset) <= 1 ? 'auto' : 'none',
                zIndex: isCenter ? 20 : 10,
              }}
              aria-current={isCenter ? 'page' : undefined}
              className="absolute top-1/2 -translate-y-1/2 flex flex-col items-center justify-center cursor-pointer focus:outline-none bg-transparent"
            >
              {isCenter ? (
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1 leading-none mb-0.5">
                    <span className={`text-[8.5px] font-mono font-black tracking-widest ${dockStyles.indexColor}`}>
                      {item.num}
                    </span>
                    <span className={`w-1 h-1 rounded-full ${dockStyles.barColor}`} />
                  </div>
                  <span
                    className={`font-display font-black uppercase tracking-[0.06em] text-[15px] leading-none whitespace-nowrap transition-colors duration-200 ${dockStyles.activeText}`}
                  >
                    {item.label}
                  </span>
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className={`w-full h-[3px] rounded-full mt-1 origin-center ${dockStyles.barColor}`}
                  />
                </div>
              ) : (
                <span
                  className={`font-display font-extrabold uppercase tracking-[0.05em] text-[10.5px] whitespace-nowrap inline-flex items-center gap-0.5 transition-colors duration-200 ${dockStyles.inactiveText}`}
                >
                  {offset === -1 && <span className="opacity-60 font-mono text-[11px]">‹</span>}
                  <span>{item.label}</span>
                  {offset === 1 && <span className="opacity-60 font-mono text-[11px]">›</span>}
                </span>
              )}
            </motion.button>
          );
        })}
      </motion.div>

      {/* Subtle spacing slightly above bottom screen edge */}
      <div className="flex justify-center pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-0.5 pointer-events-none">
        <div className={`w-24 h-[3px] rounded-full transition-colors duration-300 ${dockStyles.homeBar}`} />
      </div>
    </nav>
  );
}
