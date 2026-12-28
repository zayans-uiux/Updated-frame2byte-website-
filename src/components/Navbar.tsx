import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { Menu, X, ArrowUpRight, Mail, Sparkles } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import {
  MobilePageTheme,
  detectThemeAtPoint,
  getFallbackMobileTheme,
} from '../utils/mobilePageTheme';

const navLinks = [
  { name: 'HOME', href: '/' },
  { name: 'WORK', href: '/works' },
  { name: 'SERVICES', href: '/services' },
  { name: 'F2B.MAKE', href: '/f2b-make' },
  { name: 'FRAME.AI', href: '/frameai' },
];

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navRef = useRef<HTMLElement | null>(null);
  const [pageTheme, setPageTheme] = useState<MobilePageTheme>(() =>
    getFallbackMobileTheme(location.pathname)
  );
  const [hideMobileOnFrameResults, setHideMobileOnFrameResults] = useState(false);

  useEffect(() => {
    const handleResultsToggle = (event: Event) => {
      const custom = event as CustomEvent<{ visible?: boolean }>;
      setHideMobileOnFrameResults(Boolean(custom.detail?.visible));
    };
    window.addEventListener('frameai:mobile-results-visible', handleResultsToggle);
    return () => {
      window.removeEventListener('frameai:mobile-results-visible', handleResultsToggle);
    };
  }, []);

  useEffect(() => {
    if (!location.pathname.startsWith('/frameai')) {
      setHideMobileOnFrameResults(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Shared section background color detector for BOTH mobile and desktop headers
  useEffect(() => {
    let rafId: number | null = null;

    const updateTopTheme = () => {
      rafId = null;
      if (typeof window === 'undefined') return;
      const sampleY = window.innerWidth >= 768 ? 72 : 74;
      const detected = detectThemeAtPoint(
        Math.round(window.innerWidth / 2),
        sampleY,
        navRef.current,
        location.pathname
      );
      setPageTheme(detected);
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateTopTheme);
    };

    updateTopTheme();
    const timer = window.setTimeout(updateTopTheme, 120);
    const settleTimer = window.setTimeout(updateTopTheme, 350);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(settleTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [location.pathname]);

  // Handle hash links on home page
  useEffect(() => {
    if (location.hash) {
      const element = document.getElementById(location.hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location]);

  // Prevent scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileMenuOpen]);

  const isMobileHomeTop = location.pathname === '/' && !isScrolled;

  const mobileNavBarThemeClass = isMobileHomeTop
    ? 'bg-white border-b-0 shadow-none'
    : pageTheme === 'white'
    ? 'bg-white border-b border-black/15 shadow-none'
    : pageTheme === 'orange'
    ? 'bg-[#FF3131] border-b border-black/20 shadow-none'
    : 'bg-[#0B0B0B] border-b border-white/15 shadow-none';

  const desktopPageTheme: MobilePageTheme = location.pathname.startsWith('/frameai')
    ? 'orange'
    : pageTheme;

  const desktopNavBarThemeClass =
    desktopPageTheme === 'white'
      ? 'md:bg-white md:border-b md:border-black/15 md:shadow-none'
      : desktopPageTheme === 'orange'
      ? 'md:bg-[#FF3131] md:border-b md:border-black/20 md:shadow-none'
      : 'md:bg-[#0B0B0B] md:border-b md:border-white/15 md:shadow-none';

  const getDesktopLinkClass = (isActive: boolean) => {
    if (desktopPageTheme === 'orange') {
      return isActive ? 'text-white' : 'text-[#0B0B0B] hover:text-white';
    }
    if (desktopPageTheme === 'white') {
      return isActive ? 'text-[#FF3131]' : 'text-[#0B0B0B] hover:text-[#FF3131]';
    }
    return isActive ? 'text-[#FF3131]' : 'text-white/90 hover:text-[#FF3131]';
  };

  return (
    <>
      <nav
        ref={navRef}
        className={`fixed top-0 left-0 right-0 z-[60] transition-colors duration-300 py-2.5 sm:py-3 ${mobileNavBarThemeClass} ${desktopNavBarThemeClass} ${
          hideMobileOnFrameResults && location.pathname.startsWith('/frameai')
            ? 'max-md:hidden'
            : ''
        }`}
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group shrink-0">
            {/* MOBILE HOME TOP: Bold compact F2B + FRAME2BYTE matching brand identity */}
            {isMobileHomeTop ? (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="md:hidden font-display font-black uppercase tracking-tighter text-[13.5px] flex items-center gap-1"
              >
                <span className="bg-[#FF3131] text-white px-1.5 py-0.5 rounded text-[9px] font-black leading-none">
                  F2B
                </span>
                <span className="text-[#0B0B0B]">
                  FRAME<span className="text-[#FF3131]">2</span>BYTE
                </span>
              </motion.div>
            ) : (
              /* OTHER MOBILE PAGES & SCROLLED: Only F2B orange badge (no FRAME2BYTE text) */
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="md:hidden flex items-center"
              >
                <span
                  className={`bg-[#FF3131] text-white px-2 py-0.5 rounded text-xs font-display font-black tracking-tight uppercase ${
                    pageTheme === 'orange' ? 'border-2 border-[#0B0B0B] shadow-[2px_2px_0px_#0B0B0B]' : ''
                  }`}
                >
                  F2B
                </span>
              </motion.div>
            )}

            {/* DESKTOP & TABLET LOGO — adapts cleanly to orange, white, or black header */}
            <motion.div
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              className="hidden md:flex text-lg lg:text-xl font-display font-black tracking-tighter uppercase items-center gap-1.5 transition-colors duration-300"
            >
              <span
                className={`px-2 py-0.5 rounded text-xs font-black transition-colors duration-300 ${
                  desktopPageTheme === 'orange'
                    ? 'bg-[#0B0B0B] text-white'
                    : 'bg-[#FF3131] text-white'
                }`}
              >
                F2B
              </span>
              <span
                className={`transition-colors duration-300 ${
                  desktopPageTheme === 'black' ? 'text-white' : 'text-[#0B0B0B]'
                }`}
              >
                FRAME
                <span className={desktopPageTheme === 'orange' ? 'text-white' : 'text-[#FF3131]'}>
                  2
                </span>
                BYTE
              </span>
            </motion.div>
          </Link>

          {/* Desktop Nav — right-aligned, cohesive bold brand typography */}
          <div className="hidden md:flex items-center justify-end gap-4 lg:gap-5 ml-auto">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/works'
                  ? location.pathname === '/works' || location.pathname === '/portfolio'
                  : link.href === '/services'
                  ? location.pathname.startsWith('/services')
                  : location.pathname === link.href;
              return (
                <Link
                  key={link.name}
                  to={link.href}
                  className={`relative py-1 font-display text-[11px] lg:text-[11.5px] font-bold tracking-[-0.03em] uppercase whitespace-nowrap transition-colors duration-200 ${getDesktopLinkClass(
                    isActive
                  )}`}
                >
                  <span>{link.name}</span>
                  {isActive && (
                    <span
                      className={`absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full ${
                        desktopPageTheme === 'orange' ? 'bg-white' : 'bg-[#FF3131]'
                      }`}
                    />
                  )}
                </Link>
              );
            })}

            <Link
              to="/contact"
              className={`font-display px-3.5 py-1.5 rounded-lg text-[11px] lg:text-[11.5px] font-extrabold uppercase tracking-[-0.02em] inline-flex items-center gap-1 whitespace-nowrap transition-all duration-200 shrink-0 ${
                desktopPageTheme === 'orange'
                  ? 'bg-[#0B0B0B] text-white hover:bg-white hover:text-[#0B0B0B] shadow-[2px_2px_0px_#FFF]'
                  : desktopPageTheme === 'white'
                  ? 'bg-[#FF3131] text-white hover:bg-[#0B0B0B] shadow-[2px_2px_0px_#0B0B0B]'
                  : 'bg-[#FF3131] text-white hover:bg-white hover:text-[#0B0B0B] shadow-[2px_2px_0px_#FFF]'
              }`}
            >
              <span>LET'S TALK</span>
              <ArrowUpRight size={12} className="stroke-[3]" />
            </Link>
          </div>

          {/* Mobile Toggle Button (Mobile UI unchanged) */}
          <button
            className={`md:hidden group relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 ${
              isMobileHomeTop
                ? 'bg-[#FF3131] text-white hover:scale-105'
                : pageTheme === 'white'
                ? 'bg-white text-[#FF3131] border border-black/15'
                : pageTheme === 'orange'
                ? 'bg-white text-[#FF3131] border border-black/20'
                : 'bg-white text-[#FF3131] border border-white/20'
            }`}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            {isMobileHomeTop && (
              <span className="absolute inset-0 rounded-full bg-[#FF3131]/25 scale-100 group-hover:scale-125 transition-transform duration-300 pointer-events-none" />
            )}
            {isMobileMenuOpen ? (
              <X size={18} className="relative z-10 stroke-[2.5]" />
            ) : isMobileHomeTop ? (
              <svg
                viewBox="0 0 16 16"
                className="relative z-10 w-3.5 h-3.5 text-white"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="4.5" height="4.5" rx="1.2" />
                <rect x="9.5" y="2" width="4.5" height="4.5" rx="1.2" />
                <rect x="2" y="9.5" width="4.5" height="4.5" rx="1.2" />
                <rect x="9.5" y="9.5" width="4.5" height="4.5" rx="1.2" />
              </svg>
            ) : (
              <Menu size={18} className="relative z-10 stroke-[2.5]" />
            )}
          </button>
        </div>
      </nav>

      {/* Full-Screen Premium Editorial Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] bg-[#0B0B0B] text-white md:hidden flex flex-col justify-between p-6 overflow-y-auto border-4 border-[#FF3B2F]"
          >
            {/* Header with Logo & Close */}
            <div className="flex items-center justify-between pb-6 border-b border-white/10">
              <div className="text-lg font-display font-black tracking-tight text-white uppercase flex items-center gap-1.5">
                <span className="bg-[#FF3B2F] text-white px-2 py-0.5 rounded text-xs font-black">F2B</span>
                <span>
                  FRAME<span className="text-[#FF3B2F]">2</span>BYTE
                </span>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-9 h-9 rounded-full bg-[#FF3B2F] text-white border border-white/20 flex items-center justify-center active:scale-95"
                aria-label="Close Menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* Navigation Links with Bold Editorial Hierarchy */}
            <div className="py-6 space-y-1">
              <div className="text-[10px] font-black uppercase tracking-widest text-[#FF5547] mb-4 flex items-center gap-1.5 drop-shadow-[0_0_8px_rgba(255,59,47,0.8)]">
                <Sparkles size={14} /> NAVIGATION DIRECTORY
              </div>

              {[
                { name: 'HOME', href: '/' },
                { name: 'WORK', href: '/works' },
                { name: 'SERVICES', href: '/services' },
                { name: 'F2B.MAKE', href: '/f2b-make' },
                { name: 'FRAME.AI', href: '/frameai' },
                { name: "LET'S TALK", href: '/contact' },
              ].map((link, idx) => (
                <motion.div
                  key={link.name}
                  initial={{ opacity: 0, x: -15 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.03 }}
                >
                  <Link
                    to={link.href}
                    className="group py-2.5 border-b border-white/10 flex items-center justify-between hover:text-[#FF3B2F] transition-colors"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <span className="text-xl sm:text-2xl font-display font-black tracking-tight uppercase">
                      {link.name}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-white/40 group-hover:text-[#FF5547]">
                      0{idx + 1}
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>

            {/* Bottom Contact & Call to Actions */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <a
                href={`mailto:frame2bytestudio@gmail.com?subject=${encodeURIComponent(
                  'Interested in Working with Frame2Byte'
                )}&body=${encodeURIComponent(
                  [
                    'Hi Frame2Byte Team,',
                    '',
                    "I came across your website and I'm interested in exploring your services for my business.",
                    '',
                    'Here are my details:',
                    '',
                    'Name:',
                    'Business Name:',
                    'Business Website:',
                    'Contact Number:',
                    '',
                    'Looking forward to hearing from you.',
                    '',
                    'Regards,',
                    '[Your Name]',
                  ].join('\r\n')
                )}`}
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full py-3.5 bg-[#FF3B2F] text-white font-black text-xs uppercase tracking-wider rounded-xl text-center flex items-center justify-center gap-2 shadow-[4px_4px_0px_#FFF] px-3"
              >
                <Mail size={16} className="text-white shrink-0" />
                <span className="truncate">EMAIL: FRAME2BYTESTUDIO@GMAIL.COM</span>
              </a>

              <Link
                to="/frameai"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full py-3 bg-white text-black font-extrabold text-xs uppercase tracking-wider rounded-xl text-center flex items-center justify-center gap-2 border-2 border-black"
              >
                <span>BOOK FREE AI AUDIT</span>
                <ArrowUpRight size={16} className="stroke-[3]" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
