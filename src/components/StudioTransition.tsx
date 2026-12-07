import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface StudioItem {
  id: string;
  num: string;
  title: string;
  cardLabel: string;
  heading: string;
  description: string;
  tags: string[];
  ctaText: string;
}

const studioItems: StudioItem[] = [
  {
    id: 'video',
    num: '01',
    title: 'Video Production & Editing',
    cardLabel: '/ 01. VIDEO PRODUCTION & EDITING',
    heading: 'Video Production & Editing',
    description:
      'High-retention reels, paid social ads, and cinematic edits engineered to stop the scroll.',
    tags: ['Short-Form Reels', 'Viral Edits', 'Sound Design', 'Motion Graphics'],
    ctaText: 'Build a video mix',
  },
  {
    id: 'branding',
    num: '02',
    title: 'Graphic Design & Branding',
    cardLabel: '/ 02. GRAPHIC DESIGN & BRANDING',
    heading: 'Graphic Design & Branding',
    description:
      'Identities with a distinct point of view and cohesive visual systems that build instant trust.',
    tags: ['Visual Identity', 'Typography', 'Social Creatives', 'Design Systems'],
    ctaText: 'Build a design mix',
  },
  {
    id: 'product',
    num: '03',
    title: 'Product Visuals & AI',
    cardLabel: '/ 03. PRODUCT VISUALS & AI',
    heading: 'Product Visuals & AI',
    description:
      'High-converting e-commerce visual assets, AI product design creation, and hero product scenes.',
    tags: ['E-Commerce', 'AI Visuals', 'Campaign Assets', 'Product Imagery'],
    ctaText: 'Build product visuals',
  },
  {
    id: 'marketing',
    num: '04',
    title: 'Content Strategy & Growth',
    cardLabel: '/ 04. CONTENT STRATEGY & GROWTH',
    heading: 'Content Strategy & Growth',
    description:
      'Structured scripts, content planning calendars, and campaigns engineered for measurable reach.',
    tags: ['Script Writing', 'Content Planning', 'Campaigns', 'Retention'],
    ctaText: 'Start a strategy mix',
  },
  {
    id: 'saas',
    num: '05',
    title: 'Brand Build-up Systems',
    cardLabel: '/ 05. BRAND BUILD-UP SYSTEMS',
    heading: 'Brand Build-up Systems',
    description:
      'From positioning to launch assets, we build scalable creative systems that stay consistent.',
    tags: ['Positioning', 'Launch Kit', 'Art Direction', 'Guidelines'],
    ctaText: 'Explore brand build-up',
  },
];

export default function StudioTransition() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isHovered) return;
    timerRef.current = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % studioItems.length);
    }, 4500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isHovered]);

  const activeItem = studioItems[activeIndex];

  return (
    <section
      id="studio-transition"
      className="py-10 sm:py-12 bg-white text-[#0B0B0B] border-b-2 border-black relative overflow-hidden"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Compact Heading + Supporting Statement */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-4 border-b border-black/15">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 bg-black text-white px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-widest uppercase mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF3131] animate-pulse" />
              FRAME2BYTE STUDIO
            </div>
            <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-display font-black tracking-tight uppercase leading-[0.95] text-black">
              ONE STUDIO.{' '}
              <span className="text-[#FF3131]">
                FIVE WAYS TO STAND OUT.
              </span>
            </h2>
          </div>

          <div className="md:max-w-xs w-full md:w-auto shrink-0">
            <div className="bg-[#F5F4EF] border-2 border-black rounded-xl p-3 text-xs font-bold text-black leading-snug shadow-[3px_3px_0px_#000]">
              Your visuals, story, and growth content kept in sync, under one roof.
            </div>
          </div>
        </div>

        {/* Interactive Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          <div className="lg:col-span-5 flex flex-col gap-2">
            {studioItems.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`w-full text-left px-4 py-2.5 rounded-xl transition-all duration-200 flex items-center justify-between group cursor-pointer border-2 ${
                    isActive
                      ? 'bg-[#0B0B0B] text-white border-black shadow-[4px_4px_0px_#FF3131] translate-x-1'
                      : 'bg-[#F5F4EF] hover:bg-neutral-100 text-black border-black shadow-[2px_2px_0px_#000]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display font-black text-xs tracking-wider shrink-0 text-[#FF3131]">
                      {item.num}
                    </span>
                    <span className="text-xs sm:text-sm font-display font-black tracking-tight truncate uppercase">
                      {item.title}
                    </span>
                  </div>
                  <ArrowRight
                    size={14}
                    className={`shrink-0 ml-2 transition-transform ${
                      isActive ? 'text-[#FF3131] stroke-[3]' : 'text-black/40 group-hover:translate-x-0.5'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7">
            <div className="bg-[#0B0B0B] text-white rounded-2xl border-2 border-black p-4 sm:p-5 shadow-[6px_6px_0px_#FF3131] relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#FF3131]">
                  {activeItem.cardLabel}
                </span>
                <span className="text-[9px] font-mono font-black uppercase tracking-widest text-white/40">
                  FRAME2BYTE STUDIO
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeItem.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  {activeItem.id === 'video' && (
                    <div className="bg-[#141414] border border-white/10 rounded-xl p-3 mb-3">
                      <div className="flex items-center justify-between mb-2 text-[10px] text-white/60">
                        <span className="font-mono text-[#FF3131]">RETENTION TIMELINE</span>
                        <span className="font-black text-white bg-[#FF3131] px-1.5 py-0.5 rounded text-[9px]">
                          85%+ HOOK
                        </span>
                      </div>
                      <div className="h-8 bg-black/80 rounded-lg p-1 flex items-center gap-1 overflow-hidden">
                        {[30, 65, 95, 80, 50, 85, 100, 75, 45, 90, 80, 60, 95, 70, 85, 40, 60, 95, 85, 70].map(
                          (h, idx) => (
                            <div
                              key={idx}
                              className={`flex-1 rounded-xs ${
                                idx < 5 ? 'bg-[#FF3131]' : idx % 3 === 0 ? 'bg-white' : 'bg-[#FF3131]/70'
                              }`}
                              style={{ height: `${h}%` }}
                            />
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {activeItem.id === 'branding' && (
                    <div className="bg-[#141414] border border-white/10 rounded-xl p-3 mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-[#FF3131] text-white flex items-center justify-center font-display font-black text-sm">
                          F2B
                        </div>
                        <div>
                          <div className="text-[11px] font-black uppercase text-white">
                            VISUAL IDENTITY SYSTEM
                          </div>
                          <div className="text-[9px] font-mono text-white/50">
                            Typography · Hierarchy · HEX #FF3131
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <span className="w-4 h-4 rounded-full bg-[#FF3131] border border-white/20" />
                        <span className="w-4 h-4 rounded-full bg-white border border-white/20" />
                        <span className="w-4 h-4 rounded-full bg-black border border-white/40" />
                      </div>
                    </div>
                  )}

                  {activeItem.id === 'product' && (
                    <div className="bg-[#141414] border border-white/10 rounded-xl p-3 mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Star size={16} className="text-[#FF3131] fill-[#FF3131]" />
                        <div>
                          <div className="text-[11px] font-black uppercase text-white">
                            AI PRODUCT DESIGN & LISTING VISUALS
                          </div>
                          <div className="text-[10px] font-mono text-white/60">
                            Studio compositing + commercial art direction
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 bg-[#FF3131] text-white rounded text-[9px] font-black">
                        STUDIO READY
                      </span>
                    </div>
                  )}

                  {activeItem.id === 'marketing' && (
                    <div className="bg-[#141414] border border-white/10 rounded-xl p-3 mb-3">
                      <div className="flex items-center justify-between mb-1 text-[10px]">
                        <span className="font-mono font-black uppercase text-white/60">
                          CAMPAIGN VELOCITY
                        </span>
                        <span className="font-black text-white bg-[#FF3131] px-1.5 py-0.2 rounded text-[9px]">
                          +350% REACH
                        </span>
                      </div>
                      <div className="h-10 flex items-end justify-between gap-2.5 px-2 pt-1">
                        {['38%', '55%', '72%', '88%', '100%'].map((h, idx) => (
                          <div
                            key={idx}
                            style={{ height: h }}
                            className="flex-1 bg-[#FF3131] rounded-t-xs"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {activeItem.id === 'saas' && (
                    <div className="bg-[#141414] border border-white/10 rounded-xl p-3 mb-3">
                      <div className="flex items-center justify-between text-[10px] font-mono text-white/60 mb-2">
                        <span>BRAND BUILD-UP ARCHITECTURE</span>
                        <span className="text-[#FF3131]">END-TO-END</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-black/60 p-2 rounded text-[10px] font-bold text-white/80 text-center">
                          Positioning
                        </div>
                        <div className="bg-black/60 p-2 rounded text-[10px] font-bold text-white/80 text-center">
                          Visual Kit
                        </div>
                        <div className="bg-black/60 p-2 rounded text-[10px] font-bold text-white/80 text-center">
                          Launch Assets
                        </div>
                      </div>
                    </div>
                  )}

                  <h4 className="text-base sm:text-lg font-display font-black text-white uppercase mb-1">
                    {activeItem.heading}
                  </h4>
                  <p className="text-xs font-bold text-white/75 leading-snug mb-3">
                    {activeItem.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
                    <div className="flex flex-wrap gap-1.5">
                      {activeItem.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 bg-white/10 text-white text-[9px] font-mono font-bold rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/services')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF3131] text-white font-display font-black text-[10px] uppercase tracking-wider hover:bg-[#D92323] transition-colors cursor-pointer"
                    >
                      <span>{activeItem.ctaText}</span>
                      <ArrowRight size={12} className="stroke-[3]" />
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
