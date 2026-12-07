import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpRight,
  Mail,
  Instagram,
  MessageCircle,
  Copy,
  Check,
  Clock,
  X,
} from 'lucide-react';

interface CTAProps {
  theme?: 'orange' | 'white';
}

type ContactChannel = 'whatsapp' | 'instagram' | 'email' | null;

export default function CTA({ theme = 'orange' }: CTAProps) {
  const [copiedKey, setCopiedKey] = useState<'phone' | 'email' | 'handle' | null>(null);
  const [activePopup, setActivePopup] = useState<ContactChannel>(null);

  const EMAIL_ADDRESS = 'zayanstoodinbuisness@gmail.com';
  const rawSubject = 'Frame2Byte Website Inquiry';
  const rawBody = `Hi Frame2Byte,\n\nI'm interested in your services.\n\nWebsite:\n---\n\nBusiness:\n---\n\nMessage:\n---`;

  const GMAIL_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    EMAIL_ADDRESS
  )}&su=${encodeURIComponent(rawSubject)}&body=${encodeURIComponent(rawBody)}`;
  const MAILTO_LINK = `mailto:${EMAIL_ADDRESS}?subject=${encodeURIComponent(
    rawSubject
  )}&body=${encodeURIComponent(rawBody)}`;
  const WHATSAPP_URL =
    'https://wa.me/918268278786?text=Hi%20Frame2Byte%2C%20I%20am%20interested%20in%20your%20services.';
  const PHONE_NUMBER = '+91 8268278786';
  const INSTAGRAM_URL = 'https://instagram.com/frame2byte';
  const INSTAGRAM_DM_URL = 'https://ig.me/m/frame2byte';

  useEffect(() => {
    if (activePopup) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [activePopup]);

  const handleCopy = (key: 'phone' | 'email' | 'handle', value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const isOrange = theme === 'orange';

  const contactSteps = [
    {
      num: '01',
      title: 'Choose Channel',
      desc: 'Pick WhatsApp for speed, Instagram DM for briefs, or Email for proposals.',
    },
    {
      num: '02',
      title: 'Share Goals',
      desc: 'Tell us your niche, target audience, and current growth bottleneck.',
    },
    {
      num: '03',
      title: 'Strategy Plan',
      desc: 'We map out custom hook formulas, visual systems, and delivery schedules.',
    },
    {
      num: '04',
      title: 'Build & Scale',
      desc: 'Lock in your production queue and launch high-retention creative assets.',
    },
  ];

  return (
    <section
      id="contact"
      className={`flex-1 flex flex-col py-10 sm:py-12 relative overflow-hidden scroll-mt-16 ${
        isOrange ? 'bg-[#FF3131] text-black' : 'bg-white text-black'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 w-full">
        {/* Mobile order: 1. Heading -> 2. Contact Cards -> 3. Steps. Desktop: 50/50 split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* 1. HEADING BLOCK */}
          <div className="order-1 lg:col-span-6 lg:col-start-1 lg:row-start-1">
            <div className="inline-flex items-center gap-1.5 bg-black text-white px-3 py-0.5 rounded-full text-[10px] font-mono font-black tracking-widest uppercase mb-2.5">
              <span>LET'S TALK</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-display font-black tracking-tight uppercase leading-[0.95] text-black mb-2.5">
              LET'S BUILD <br />
              <span
                className={
                  isOrange
                    ? 'text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]'
                    : 'text-[#FF3131]'
                }
              >
                SOMETHING GREAT.
              </span>
            </h2>

            <p className="text-xs sm:text-sm font-semibold text-black/80 leading-relaxed max-w-lg">
              Have a project, idea, or collaboration in mind? Talk directly with our creative lead. We respond rapidly and cut through the noise.
            </p>
          </div>

          {/* 2. CONTACT OPTIONS (Appears right below heading on mobile; right column on desktop) */}
          <div className="order-2 lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 flex flex-col justify-between gap-3.5 h-full">
            {/* WHATSAPP CARD */}
            <div
              onClick={() => setActivePopup('whatsapp')}
              className="flex-1 bg-white text-black border-2 border-black rounded-2xl p-5 shadow-[5px_5px_0px_#0B0B0B] cursor-pointer hover:-translate-y-0.5 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="px-2.5 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase tracking-wider rounded-full">
                    DIRECT CHAT
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[#FF3131]">
                    FASTEST RESPONSE ↗
                  </span>
                </div>

                <div className="flex items-center gap-2.5 mb-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#FF3131] text-white flex items-center justify-center shrink-0">
                    <MessageCircle size={16} />
                  </div>
                  <h3 className="text-lg sm:text-xl font-display font-black uppercase tracking-tight text-black">
                    WHATSAPP
                  </h3>
                </div>
                <p className="text-xs font-medium text-black/75 leading-snug mb-3">
                  Chat directly with our creative lead for timelines, pricing, and custom scopes.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t border-black/10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePopup('whatsapp');
                  }}
                  className="flex-1 py-2.5 px-4 bg-[#FF3131] hover:bg-[#D92323] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer"
                >
                  <span>OPEN WHATSAPP OPTIONS</span>
                  <ArrowUpRight size={14} className="stroke-[3]" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopy('phone', PHONE_NUMBER);
                  }}
                  className="py-2.5 px-3.5 bg-neutral-100 hover:bg-neutral-200 text-black rounded-xl font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border-2 border-black cursor-pointer"
                >
                  {copiedKey === 'phone' ? (
                    <>
                      <Check size={12} className="stroke-[3] text-[#FF3131]" />
                      <span>COPIED</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>{PHONE_NUMBER}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* BOTTOM TWO CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* INSTAGRAM DM */}
              <div
                onClick={() => setActivePopup('instagram')}
                className="bg-white text-black border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#0B0B0B] flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase rounded">
                      INSTAGRAM DM
                    </span>
                    <span className="text-[10px] font-mono font-bold text-black/60">
                      @frame2byte
                    </span>
                  </div>
                  <h3 className="text-base font-display font-black uppercase tracking-tight text-black mb-1 flex items-center gap-1.5">
                    <Instagram size={15} className="text-[#FF3131]" />
                    <span>INSTAGRAM</span>
                  </h3>
                  <p className="text-xs font-medium text-black/75 leading-snug mb-3">
                    Direct message us for creative briefs and collaborations.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePopup('instagram');
                  }}
                  className="w-full py-2.5 bg-black hover:bg-[#FF3131] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>MESSAGE @FRAME2BYTE</span>
                  <ArrowUpRight size={13} className="stroke-[3]" />
                </button>
              </div>

              {/* EMAIL INQUIRY */}
              <div
                onClick={() => setActivePopup('email')}
                className="bg-white text-black border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#0B0B0B] flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase rounded">
                      EMAIL INQUIRY
                    </span>
                    <span className="text-[9px] font-mono font-bold text-[#FF3131]">
                      24H SLA
                    </span>
                  </div>
                  <h3 className="text-base font-display font-black uppercase tracking-tight text-black mb-1 flex items-center gap-1.5">
                    <Mail size={15} className="text-[#FF3131]" />
                    <span>EMAIL US</span>
                  </h3>
                  <p className="text-xs font-medium text-black/75 leading-snug mb-1.5">
                    Ideal for formal project proposals and campaign decks.
                  </p>
                  <div className="text-[10px] font-mono font-bold text-black/70 bg-neutral-100 border border-black/10 px-2 py-1 rounded truncate mb-3">
                    {EMAIL_ADDRESS}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePopup('email');
                  }}
                  className="w-full py-2.5 bg-black hover:bg-[#FF3131] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>EMAIL OPTIONS</span>
                  <ArrowUpRight size={13} className="stroke-[3]" />
                </button>
              </div>
            </div>
          </div>

          {/* 3. WORKFLOW STEPS + RESPONSE TIME (Strictly AFTER contact cards on mobile; left bottom on desktop) */}
          <div className="order-3 lg:col-span-6 lg:col-start-1 lg:row-start-2 flex flex-col justify-between">
            <div className="space-y-2">
              {contactSteps.map((step) => (
                <div
                  key={step.num}
                  className={`flex items-center gap-3 py-2.5 px-3.5 rounded-xl border-2 border-black ${
                    isOrange
                      ? 'bg-white shadow-[3px_3px_0px_#0B0B0B]'
                      : 'bg-neutral-50 shadow-[3px_3px_0px_#0B0B0B]'
                  }`}
                >
                  <span className="text-[10px] font-mono font-black bg-black text-[#FF3131] px-2 py-0.5 rounded shrink-0">
                    {step.num}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xs font-display font-black uppercase text-black leading-none mb-0.5">
                      {step.title}
                    </h3>
                    <p className="text-[11px] font-medium text-black/75 leading-tight">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold text-black bg-white border-2 border-black px-3 py-1.5 rounded-full shadow-[2px_2px_0px_#000] w-fit mt-4">
              <Clock size={13} className="text-[#FF3131]" />
              <span>Typical response time: under 15 minutes</span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= CONTACT POPUP (ORANGE/RED #FF3131 + BLACK THEME) ================= */}
      <AnimatePresence>
        {activePopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActivePopup(null)}
            className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#FF3131] text-black border-2 border-black rounded-2xl shadow-[8px_8px_0px_#0B0B0B] overflow-hidden"
            >
              {/* Popup Header */}
              <div className="bg-[#0B0B0B] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-black">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#FF3131]" />
                  <span className="text-xs font-display font-black uppercase tracking-wider">
                    {activePopup === 'whatsapp' && 'WHATSAPP DIRECT'}
                    {activePopup === 'instagram' && 'INSTAGRAM DM'}
                    {activePopup === 'email' && 'EMAIL PROPOSAL'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePopup(null)}
                  aria-label="Close contact popup"
                  className="w-7 h-7 rounded-full bg-[#FF3131] text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Popup Content */}
              <div className="p-5 space-y-4">
                {activePopup === 'whatsapp' && (
                  <>
                    <div>
                      <h3 className="text-xl font-display font-black uppercase text-black mb-1">
                        CHAT ON WHATSAPP
                      </h3>
                      <p className="text-xs font-bold text-black/85 leading-relaxed">
                        Message our creative team directly at <span className="font-mono font-black">{PHONE_NUMBER}</span> for rapid scoping and availability.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <a
                        href={WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 px-4 bg-[#0B0B0B] hover:bg-neutral-900 text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[3px_3px_0px_#FFF]"
                      >
                        <MessageCircle size={15} className="text-[#FF3131]" />
                        <span>OPEN WHATSAPP CHAT</span>
                        <ArrowUpRight size={14} className="stroke-[3]" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy('phone', PHONE_NUMBER)}
                        className="w-full py-2.5 px-4 bg-black/15 hover:bg-black/25 text-black border-2 border-black rounded-xl font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {copiedKey === 'phone' ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedKey === 'phone' ? 'NUMBER COPIED' : `COPY ${PHONE_NUMBER}`}</span>
                      </button>
                    </div>
                  </>
                )}

                {activePopup === 'instagram' && (
                  <>
                    <div>
                      <h3 className="text-xl font-display font-black uppercase text-black mb-1">
                        CONNECT ON INSTAGRAM
                      </h3>
                      <p className="text-xs font-bold text-black/85 leading-relaxed">
                        Send a DM to <span className="font-mono font-black">@frame2byte</span> or explore our latest studio reels and design pins.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <a
                        href={INSTAGRAM_DM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 px-4 bg-[#0B0B0B] hover:bg-neutral-900 text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[3px_3px_0px_#FFF]"
                      >
                        <Instagram size={15} className="text-[#FF3131]" />
                        <span>SEND INSTAGRAM DM</span>
                        <ArrowUpRight size={14} className="stroke-[3]" />
                      </a>
                      <a
                        href={INSTAGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 bg-black/15 hover:bg-black/25 text-black border-2 border-black rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                      >
                        <span>VIEW PROFILE (@FRAME2BYTE)</span>
                        <ArrowUpRight size={14} />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy('handle', '@frame2byte')}
                        className="w-full py-2 px-4 bg-transparent hover:bg-black/10 text-black rounded-xl font-mono font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === 'handle' ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedKey === 'handle' ? 'HANDLE COPIED' : 'COPY HANDLE'}</span>
                      </button>
                    </div>
                  </>
                )}

                {activePopup === 'email' && (
                  <>
                    <div>
                      <h3 className="text-xl font-display font-black uppercase text-black mb-1">
                        SEND AN EMAIL BRIEF
                      </h3>
                      <p className="text-xs font-bold text-black/85 leading-relaxed">
                        Reach us at <span className="font-mono font-black break-all">{EMAIL_ADDRESS}</span> for detailed briefs and commercial proposals.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <a
                        href={GMAIL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 px-4 bg-[#0B0B0B] hover:bg-neutral-900 text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[3px_3px_0px_#FFF]"
                      >
                        <Mail size={15} className="text-[#FF3131]" />
                        <span>COMPOSE IN GMAIL</span>
                        <ArrowUpRight size={14} className="stroke-[3]" />
                      </a>
                      <a
                        href={MAILTO_LINK}
                        className="w-full py-2.5 px-4 bg-black/15 hover:bg-black/25 text-black border-2 border-black rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                      >
                        <span>OPEN DEFAULT MAIL APP</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy('email', EMAIL_ADDRESS)}
                        className="w-full py-2 px-4 bg-transparent hover:bg-black/10 text-black rounded-xl font-mono font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === 'email' ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedKey === 'email' ? 'EMAIL COPIED' : 'COPY EMAIL ADDRESS'}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
