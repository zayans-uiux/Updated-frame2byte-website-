import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import MobileHero from './MobileHero';

export default function Hero() {
  const navigate = useNavigate();

  const handleStartProject = () => {
    navigate('/services');
  };

  return (
    <>
      {/* MOBILE LAYOUT (<md) — strictly preserved separately */}
      <div className="md:hidden">
        <MobileHero />
      </div>

      {/* DESKTOP & LAPTOP LAYOUT (md+) — Exact primary Frame2Byte #FF3131 orange */}
      <section className="hidden md:flex flex-col justify-between relative pt-[58px] lg:pt-[62px] bg-[#FF3131] text-white overflow-x-hidden min-h-[100vh] select-none">
        {/* Main Brand Orange Poster Canvas */}
        <div className="relative flex-1 w-full flex flex-col justify-between px-6 lg:px-10 pt-5 lg:pt-7 pb-2 lg:pb-4 overflow-hidden">
          {/* Subtle Print Grain Overlay */}
          <div
            className="absolute inset-0 opacity-[0.07] pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(rgba(0,0,0,0.8) 0.75px, transparent 0.75px)',
              backgroundSize: '14px 14px',
            }}
          />

          {/* Subtle Ghosted Background Watermark */}
          <div
            aria-hidden="true"
            className="absolute -top-6 left-1/2 -translate-x-1/2 pointer-events-none font-impact uppercase leading-[0.8] tracking-[-0.03em] text-black/[0.08] whitespace-nowrap -rotate-3"
            style={{ fontSize: 'clamp(7rem, 22vw, 21rem)' }}
          >
            FRAME2BYTE
          </div>

          {/* Top Row: Left Studio Credits & Right Stat Stack */}
          <div className="relative z-10 w-full max-w-[1440px] mx-auto flex items-start justify-between gap-6">
            {/* Top-Left Studio Mark */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="text-[11px] lg:text-xs font-mono font-bold uppercase tracking-wider text-white/90 leading-snug pt-2"
            >
              <div>FRAME2BYTE</div>
              <div>CREATIVE STUDIO</div>
            </motion.div>

            {/* Top-Right Stats Stack + Tagline */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="flex flex-col items-start max-w-[380px] lg:max-w-[420px]"
            >
              <div className="flex flex-col gap-2">
                {/* Views Stat */}
                <div className="flex items-center gap-3 lg:gap-4">
                  <div className="flex items-baseline font-impact uppercase tracking-tight leading-none text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.18)]">
                    <span style={{ fontSize: 'clamp(2.6rem, 4.6vw, 4.25rem)' }}>
                      3+
                    </span>
                  </div>

                  <div className="bg-[#0B0B0B] text-white px-3.5 py-1.5 rounded-xl border border-white/15 shadow-[0_6px_16px_rgba(0,0,0,0.2)]">
                    <div className="text-[10px] lg:text-[11px] font-mono font-black uppercase leading-tight tracking-wider text-white">
                      MILLION VIEWS <br />
                      GENERATED
                    </div>
                  </div>
                </div>

                {/* Happy Clients Stat */}
                <div className="flex items-center gap-3 lg:gap-4">
                  <div className="flex items-baseline font-impact uppercase tracking-tight leading-none text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.18)]">
                    <span style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.45rem)' }}>
                      35+
                    </span>
                  </div>

                  <div className="bg-[#0B0B0B] text-white px-3.5 py-1.5 rounded-xl border border-white/15 shadow-[0_6px_16px_rgba(0,0,0,0.2)]">
                    <div className="text-[10px] lg:text-[11px] font-mono font-black uppercase leading-tight tracking-wider text-white">
                      HAPPY <br />
                      CLIENTS
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-sm lg:text-[15px] font-semibold tracking-wide text-white/95 leading-relaxed">
                where talent meets opportunity
              </p>
            </motion.div>
          </div>

          {/* Centerpiece Giant Condensed Display Title */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="relative z-10 w-full max-w-[1440px] mx-auto mt-auto pt-3 flex items-end justify-center overflow-hidden"
          >
            <h1
              className="font-impact uppercase text-center leading-[0.83] tracking-[-0.015em] whitespace-nowrap w-full bg-gradient-to-br from-white via-white to-[#E8E4DF] bg-clip-text text-transparent drop-shadow-[0_12px_26px_rgba(0,0,0,0.22)]"
              style={{
                fontSize: 'clamp(4.4rem, 16.5vw, 15.2rem)',
              }}
            >
              FRAME2BYTE
            </h1>
          </motion.div>
        </div>

        {/* Bottom Solid Black Bar (#000000) */}
        <div className="relative z-20 w-full bg-[#000000] border-t border-white/10 px-6 lg:px-10 py-3.5 lg:py-4">
          <div className="w-full max-w-[1440px] mx-auto flex items-center justify-between gap-4 lg:gap-8">
            {/* Left Group: Striped Orange Parting Mark + Divider + CINEMATIC VENTURES */}
            <div className="flex items-center gap-4 lg:gap-6 min-w-0">
              {/* Striped Circular Parting Mark */}
              <svg
                viewBox="0 0 64 64"
                className="w-10 h-10 lg:w-13 lg:h-13 shrink-0"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="f2b-sun-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFB800" />
                    <stop offset="100%" stopColor="#FF3131" />
                  </linearGradient>
                  <clipPath id="f2b-sun-clip">
                    <circle cx="32" cy="32" r="30" />
                  </clipPath>
                </defs>
                <g clipPath="url(#f2b-sun-clip)">
                  <rect x="0" y="0" width="64" height="64" fill="url(#f2b-sun-grad)" />
                  <rect x="0" y="34" width="64" height="2.5" fill="#000000" />
                  <rect x="0" y="40" width="64" height="3" fill="#000000" />
                  <rect x="0" y="46.5" width="64" height="3.2" fill="#000000" />
                  <rect x="0" y="53" width="64" height="3.8" fill="#000000" />
                </g>
              </svg>

              {/* Parting Divider Line */}
              <div className="h-9 lg:h-11 w-[3px] rounded-full bg-[#FF3131] shrink-0" />

              <h2
                className="font-impact uppercase text-white tracking-tight leading-none whitespace-nowrap"
                style={{ fontSize: 'clamp(1.75rem, 4.1vw, 3.85rem)' }}
              >
                CINEMATIC VENTURES
              </h2>
            </div>

            {/* Right Group: Primary Brand Orange START PROJECT CTA navigating to /services */}
            <button
              type="button"
              onClick={handleStartProject}
              className="group shrink-0 inline-flex items-center gap-3 lg:gap-4 bg-[#FF3131] text-white rounded-full pl-5 lg:pl-7 pr-1.5 py-1.5 border border-white/20 shadow-[0_6px_22px_rgba(255,49,49,0.35)] transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
            >
              <span className="font-impact uppercase tracking-wider text-base lg:text-xl leading-none">
                START PROJECT
              </span>
              <span className="w-9 h-9 lg:w-11 lg:h-11 rounded-full bg-white text-[#000000] flex items-center justify-center transition-transform duration-200 group-hover:scale-95">
                <ArrowRight
                  size={20}
                  className="stroke-[2.75] group-hover:translate-x-0.5 transition-transform"
                />
              </span>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
