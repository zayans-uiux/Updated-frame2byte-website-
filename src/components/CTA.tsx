import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpRight,
  Mail,
  Instagram,
  Linkedin,
  MessageCircle,
  Copy,
  Check,
  X,
} from 'lucide-react';

interface CTAProps {
  theme?: 'orange' | 'white';
}

export default function CTA({ theme = 'orange' }: CTAProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isEmailPopupOpen, setIsEmailPopupOpen] = useState(false);

  const EMAIL_ADDRESS = 'frame2bytestudio@gmail.com';
  const rawSubject = 'Interested in Working with Frame2Byte';
  const rawBody = [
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
  ].join('\r\n');

  const MAILTO_LINK = `mailto:${EMAIL_ADDRESS}?subject=${encodeURIComponent(
    rawSubject
  )}&body=${encodeURIComponent(rawBody)}`;

  const LINKEDIN_URL = 'https://www.linkedin.com/in/shaikh-zayan';
  const LINKEDIN_DISPLAY = 'linkedin.com/in/shaikh-zayan';

  const INSTAGRAM_URL = 'https://www.instagram.com/frame2bytestudio/';
  const INSTAGRAM_DISPLAY = '@frame2bytestudio';

  useEffect(() => {
    if (isEmailPopupOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isEmailPopupOpen]);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(EMAIL_ADDRESS);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2200);
  };

  const isOrange = theme === 'orange';

  return (
    <section
      id="contact"
      className={`flex-1 flex flex-col justify-center py-8 sm:py-12 lg:py-14 relative overflow-x-hidden scroll-mt-16 ${
        isOrange ? 'bg-[#FF3131] text-black' : 'bg-white text-black'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 w-full">
        {/* Clean 2-column layout: Heading on Left, 4 Contact Cards (2x2) on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* 1. HEADING BLOCK */}
          <div className="lg:col-span-6 min-w-0">
            <div className="inline-flex items-center gap-1.5 bg-black text-white px-3.5 py-1 rounded-full text-[10px] font-mono font-black tracking-widest uppercase mb-3">
              <span>LET&apos;S TALK</span>
            </div>

            <h2 className="text-3xl sm:text-5xl lg:text-[52px] font-display font-black tracking-tight uppercase leading-[0.94] text-black mb-3.5">
              LET&apos;S BUILD <br />
              <span
                className={
                  isOrange
                    ? 'text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.28)]'
                    : 'text-[#FF3131]'
                }
              >
                SOMETHING <br />
                GREAT.
              </span>
            </h2>

            <p
              className={`text-xs sm:text-sm font-semibold leading-relaxed max-w-lg ${
                isOrange ? 'text-black/85' : 'text-black/75'
              }`}
            >
              Have a project, idea, or collaboration in mind? Reach our studio directly via Email, LinkedIn, or Instagram. We respond rapidly and cut through the noise.
            </p>
          </div>

          {/* 2. FOUR EQUAL-PROPORTION CONTACT CARDS — STRICT ORDER: 1) Email 2) LinkedIn 3) WhatsApp 4) Instagram */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full min-w-0">
            {/* 1) EMAIL US */}
            <div
              onClick={() => setIsEmailPopupOpen(true)}
              className="min-w-0 bg-white text-black border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#0B0B0B] flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 transition-all"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase rounded shrink-0">
                    01 · EMAIL
                  </span>
                  <span className="text-[9px] font-mono font-bold text-[#FF3131] uppercase shrink-0">
                    24H SLA
                  </span>
                </div>
                <h3 className="text-base font-display font-black uppercase tracking-tight text-black mb-1 flex items-center gap-1.5">
                  <Mail size={15} className="text-[#FF3131] shrink-0" />
                  <span>EMAIL US</span>
                </h3>
                <p className="text-xs font-medium text-black/75 leading-snug mb-2">
                  Official studio inbox for project proposals and campaign decks.
                </p>
                <div className="text-[10px] font-mono font-bold text-black/80 bg-neutral-100 border border-black/10 px-2 py-1 rounded truncate mb-3">
                  {EMAIL_ADDRESS}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEmailPopupOpen(true);
                }}
                className="w-full py-2.5 bg-[#FF3131] hover:bg-[#0B0B0B] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 border-2 border-black shadow-[2px_2px_0px_#000] transition-colors cursor-pointer"
              >
                <span>EMAIL OPTIONS</span>
                <ArrowUpRight size={13} className="stroke-[3]" />
              </button>
            </div>

            {/* 2) LINKEDIN — Direct link, no popup */}
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 bg-white text-black border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#0B0B0B] flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 transition-all group"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase rounded shrink-0">
                    02 · LINKEDIN
                  </span>
                  <span className="text-[9px] font-mono font-bold text-[#FF3131] uppercase shrink-0">
                    ACTIVE ↗
                  </span>
                </div>
                <h3 className="text-base font-display font-black uppercase tracking-tight text-black mb-1 flex items-center gap-1.5">
                  <Linkedin size={15} className="text-[#FF3131] shrink-0" />
                  <span>LINKEDIN</span>
                </h3>
                <p className="text-xs font-medium text-black/75 leading-snug mb-2">
                  Connect directly with founder Zayan Shaikh for brand partnerships.
                </p>
                <div className="text-[10px] font-mono font-bold text-black/80 bg-neutral-100 border border-black/10 px-2 py-1 rounded truncate mb-3">
                  {LINKEDIN_DISPLAY}
                </div>
              </div>

              <span className="w-full py-2.5 bg-black group-hover:bg-[#FF3131] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors">
                <span>TAKE ME TO LINKEDIN</span>
                <ArrowUpRight size={13} className="stroke-[3]" />
              </span>
            </a>

            {/* 3) WHATSAPP — Currently unavailable, non-interactive (no popup) */}
            <div className="min-w-0 bg-neutral-50 text-black border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#0B0B0B] flex flex-col justify-between select-none">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase rounded shrink-0">
                    03 · WHATSAPP
                  </span>
                  <span className="text-[9px] font-mono font-bold text-black/55 uppercase truncate">
                    UNAVAILABLE
                  </span>
                </div>
                <h3 className="text-base font-display font-black uppercase tracking-tight text-black mb-1 flex items-center gap-1.5">
                  <MessageCircle size={15} className="text-black/60 shrink-0" />
                  <span>WHATSAPP</span>
                </h3>
                <p className="text-xs font-medium text-black/70 leading-snug mb-3">
                  Direct messaging for quick scoping and turnaround inquiries.
                </p>
              </div>

              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full py-2.5 bg-black/10 text-black/60 border border-black/20 rounded-xl font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-not-allowed"
              >
                <span>CURRENTLY UNAVAILABLE</span>
              </button>
            </div>

            {/* 4) INSTAGRAM — Direct link, no popup */}
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 bg-white text-black border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#0B0B0B] flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 transition-all group"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-bold uppercase rounded shrink-0">
                    04 · INSTAGRAM
                  </span>
                  <span className="text-[9px] font-mono font-bold text-[#FF3131] uppercase shrink-0">
                    ACTIVE ↗
                  </span>
                </div>
                <h3 className="text-base font-display font-black uppercase tracking-tight text-black mb-1 flex items-center gap-1.5">
                  <Instagram size={15} className="text-[#FF3131] shrink-0" />
                  <span>INSTAGRAM</span>
                </h3>
                <p className="text-xs font-medium text-black/75 leading-snug mb-2">
                  Creative reels showcase &amp; direct inbox (@frame2bytestudio).
                </p>
                <div className="text-[10px] font-mono font-bold text-black/80 bg-neutral-100 border border-black/10 px-2 py-1 rounded truncate mb-3">
                  {INSTAGRAM_DISPLAY}
                </div>
              </div>

              <span className="w-full py-2.5 bg-black group-hover:bg-[#FF3131] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors">
                <span>TAKE ME TO INSTAGRAM</span>
                <ArrowUpRight size={13} className="stroke-[3]" />
              </span>
            </a>
          </div>

        </div>
      </div>

      {/* ================= EMAIL POPUP ONLY (2 BUTTONS: COMPOSE IN GMAIL + COPY EMAIL ADDRESS) ================= */}
      <AnimatePresence>
        {isEmailPopupOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsEmailPopupOpen(false)}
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
                    EMAIL PROPOSAL
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEmailPopupOpen(false)}
                  aria-label="Close email popup"
                  className="w-7 h-7 rounded-full bg-[#FF3131] text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Popup Content */}
              <div className="p-5 space-y-4">
                <div>
                  <h3 className="text-xl font-display font-black uppercase text-black mb-1">
                    SEND AN EMAIL BRIEF
                  </h3>
                  <p className="text-xs font-bold text-black/85 leading-relaxed">
                    Reach our official studio inbox at{' '}
                    <span className="font-mono font-black break-all">{EMAIL_ADDRESS}</span> for briefs, proposals, and project inquiries.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <a
                    href={MAILTO_LINK}
                    className="w-full py-3 px-4 bg-[#0B0B0B] hover:bg-neutral-900 text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[3px_3px_0px_#FFF] transition-colors"
                  >
                    <Mail size={15} className="text-[#FF3131]" />
                    <span>COMPOSE IN GMAIL</span>
                    <ArrowUpRight size={14} className="stroke-[3]" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="w-full py-2.5 px-4 bg-black/15 hover:bg-black/25 text-black border-2 border-black rounded-xl font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {copiedEmail ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedEmail ? 'EMAIL COPIED' : 'COPY EMAIL ADDRESS'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
