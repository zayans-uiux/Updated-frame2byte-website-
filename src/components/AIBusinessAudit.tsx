import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Search,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Loader2,
  Target,
  BarChart3,
  Layers,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StructuredDiagnosticReport } from '../types/instagramAudit';
import {
  trackFrameAiOpened,
  trackFrameAiStarted,
  trackFrameAiCompleted,
  trackFrameAiFailed,
} from '../utils/analytics';

interface AIBusinessAuditProps {
  theme?: 'orange' | 'white';
  isStandalone?: boolean;
}

export default function AIBusinessAudit({
  theme = 'white',
  isStandalone = false,
}: AIBusinessAuditProps) {
  const [usernameInput, setUsernameInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [report, setReport] = useState<StructuredDiagnosticReport | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isStandalone) {
      trackFrameAiOpened();
    }
  }, [isStandalone]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = usernameInput.trim();
    if (!trimmed) {
      setErrorMessage('Please enter an Instagram profile link or @username.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    trackFrameAiStarted(trimmed);

    try {
      const response = await fetch('/api/instagram-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed }),
      });

      const data = await response.json();
      if (!response.ok) {
        const msg =
          typeof data?.error === 'string'
            ? data.error
            : 'Unable to verify this Instagram profile. Please check the handle and try again.';
        setErrorMessage(msg);
        trackFrameAiFailed(trimmed);
        return;
      }

      const diagnostic = data as StructuredDiagnosticReport;
      setReport(diagnostic);
      trackFrameAiCompleted(
        diagnostic.accountVerified?.handle || trimmed,
        diagnostic.frameScore?.overallScore,
        diagnostic.accountVerified?.accountType
      );
      if (isStandalone) {
        window.setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    } catch {
      setErrorMessage('Network error while analyzing profile. Please try again.');
      trackFrameAiFailed(trimmed);
    } finally {
      setIsLoading(false);
    }
  };

  const isOrange = theme === 'orange';

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-emerald-600';
    if (score >= 70) return 'text-[#FF3131]';
    return 'text-amber-600';
  };

  const getPriorityBadgeStyle = (level?: string) => {
    if (level === 'CRITICAL') return 'bg-[#FF3131] text-white border-black';
    if (level === 'HIGH') return 'bg-[#0B0B0B] text-white border-black';
    return 'bg-neutral-100 text-black border-black';
  };

  return (
    <section
      id="ai-audit"
      className={`${
        isStandalone
          ? 'flex-1 bg-white text-[#0B0B0B] relative overflow-x-hidden'
          : `py-10 sm:py-14 border-b-2 border-black relative overflow-hidden scroll-mt-16 ${
              isOrange ? 'bg-[#FF3131] text-black' : 'bg-white text-black'
            }`
      }`}
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 relative z-10">
        {isStandalone ? (
          /* ================= STANDALONE FRAME.AI SWISS EDITORIAL HERO ================= */
          <div className="lg:min-h-[calc(100vh-5.5rem)] py-6 sm:py-8 lg:py-10 flex flex-col justify-between gap-6 lg:gap-8">
            {/* TOP RIGHT ONLY (Laptop/Desktop): 4 evaluation axes + (*) capsule */}
            <div className="hidden lg:flex items-start justify-end gap-8">
              <ul className="flex flex-col text-right text-[10px] font-mono font-bold uppercase tracking-widest leading-[1.45] text-[#0B0B0B]/75">
                <li>CONVERSION FRICTION</li>
                <li>POSITIONING CLARITY</li>
                <li>PROOF DEPTH</li>
                <li>CONTENT ARCHITECTURE</li>
              </ul>

              <div
                aria-hidden="true"
                className="w-14 h-7 rounded-full border border-[#0B0B0B]/80 flex items-center justify-start px-2.5 text-[#0B0B0B] shrink-0"
              >
                <span className="text-base leading-none font-bold">*</span>
              </div>
            </div>

            {/* MOBILE / TABLET TOP BRANDING: Big FRAME.ai at top before audit copy */}
            <div className="flex lg:hidden items-start justify-start pt-1">
              <div
                aria-label="FRAME.ai"
                className="inline-flex items-start font-display font-black tracking-[-0.045em] leading-[0.88] text-[#0B0B0B] select-none whitespace-nowrap max-w-full text-[clamp(2.15rem,12.2vw,4.25rem)] sm:text-[clamp(3.5rem,10vw,5.25rem)] scale-y-[1.12] origin-left"
              >
                <span>FRAME</span>
                <sup className="text-[0.28em] font-display font-black tracking-tight text-[#FF3131] ml-1 mt-[0.14em] leading-none">
                  .ai
                </sup>
              </div>
            </div>

            {/* MAIN CONTENT ROW: Left Audit Controls + (Laptop-only) Bottom-Right Large FRAME.ai */}
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 flex-1">
              {/* LEFT SIDE: Copy + Compact Paste Link/@ Input + Analyze Button */}
              <div className="w-full lg:w-[410px] xl:w-[450px] shrink-0 lg:self-center">
                <div className="max-w-md">
                  <h1 className="text-xl sm:text-2xl lg:text-[28px] font-display font-black tracking-tight uppercase leading-[1.06] text-[#0B0B0B] mb-3">
                    AUDIT YOUR <br className="hidden sm:inline" />
                    <span className="text-[#FF3131]">INSTAGRAM PRESENCE.</span>
                  </h1>

                  <p className="text-xs sm:text-[13px] font-medium text-[#0B0B0B]/75 leading-relaxed mb-5">
                    Enter any public Instagram handle or profile URL. Frame.AI evaluates conversion friction, positioning clarity, proof depth, and content architecture.
                  </p>

                  {/* Compact Left-Side Input + Analyze Profile Control */}
                  <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                        placeholder="Paste link or @username"
                        aria-label="Instagram profile URL or username"
                        className="w-full h-11 pl-8 pr-3 bg-neutral-100 border border-black/25 rounded-lg text-xs font-semibold text-[#0B0B0B] placeholder:text-black/45 focus:outline-none focus:bg-white focus:border-[#0B0B0B] transition-colors"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="h-11 px-4 bg-[#0B0B0B] hover:bg-[#FF3131] disabled:opacity-60 text-white rounded-lg font-display font-black text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>ANALYZING...</span>
                        </>
                      ) : (
                        <>
                          <span>ANALYZE PROFILE</span>
                          <ArrowUpRight size={13} className="stroke-[2.75]" />
                        </>
                      )}
                    </button>
                  </form>

                  {errorMessage && (
                    <div className="mt-3 p-2.5 bg-[#FF3131]/10 border border-[#FF3131] rounded-lg flex items-center gap-2 text-[11px] font-bold text-[#0B0B0B]">
                      <AlertTriangle size={14} className="text-[#FF3131] shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* BOTTOM RIGHT (Laptop/Desktop): Enlarged Complete Unclipped FRAME.ai Wordmark */}
              <div className="hidden lg:flex flex-1 items-end justify-end min-w-0 pb-2">
                <div
                  aria-label="FRAME.ai"
                  className="inline-flex items-start font-display font-black tracking-[-0.045em] leading-[0.82] text-[#0B0B0B] select-none whitespace-nowrap max-w-full lg:text-[clamp(3.2rem,6.6vw,5.4rem)] xl:text-[clamp(5.5rem,7.5vw,7.6rem)] scale-y-[1.24] origin-bottom-right"
                >
                  <span>FRAME</span>
                  <sup className="text-[0.26em] font-display font-black tracking-tight text-[#FF3131] ml-1 mt-[0.12em] leading-none">
                    .ai
                  </sup>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ================= COMPACT HOME EMBEDDED SECTION ================= */
          <>
            {/* Section Header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 pb-4 border-b border-black/15">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 bg-black text-white px-3 py-0.5 rounded-full text-[10px] font-mono font-black tracking-widest uppercase mb-2.5">
                  <Sparkles size={11} className="text-[#FF3131]" />
                  <span>FRAME.AI DIAGNOSTIC ENGINE</span>
                </div>

                <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-display font-black tracking-tight uppercase leading-[0.95] text-black">
                  AUDIT YOUR{' '}
                  <span
                    className={
                      isOrange
                        ? 'text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]'
                        : 'text-[#FF3131]'
                    }
                  >
                    INSTAGRAM PRESENCE.
                  </span>
                </h2>

                <p className="mt-2 text-xs sm:text-sm font-semibold text-black/75 leading-relaxed">
                  Enter any public Instagram handle or profile URL. Frame.AI evaluates conversion friction, positioning clarity, proof depth, and content architecture.
                </p>
              </div>

              <Link
                to="/frameai"
                className="px-4 py-2.5 bg-black text-white rounded-xl font-display font-black text-xs uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#FF3131] transition-colors shadow-[3px_3px_0px_#0B0B0B] w-fit shrink-0"
              >
                <span>OPEN FULL FRAME.AI</span>
                <ArrowUpRight size={14} className="stroke-[3]" />
              </Link>
            </div>

            {/* Input Card */}
            <div className="bg-white border-2 border-black rounded-2xl p-4 sm:p-6 shadow-[5px_5px_0px_#0B0B0B] mb-6">
              <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/45 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="Paste Instagram link or enter @username (e.g. @frame2byte)"
                    aria-label="Instagram profile URL or username"
                    className="w-full pl-10 pr-4 py-3 sm:py-3.5 bg-neutral-50 border-2 border-black rounded-xl text-xs sm:text-sm font-bold text-black placeholder:text-black/40 focus:outline-none focus:bg-white focus:border-[#FF3131] transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-6 py-3 sm:py-3.5 bg-[#FF3131] hover:bg-[#D92323] disabled:opacity-60 text-white rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-wider border-2 border-black shadow-[3px_3px_0px_#0B0B0B] inline-flex items-center justify-center gap-2 transition-all active:translate-y-0.5 cursor-pointer shrink-0"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>ANALYZING PROFILE...</span>
                    </>
                  ) : (
                    <>
                      <span>ANALYZE PROFILE</span>
                      <ArrowUpRight size={15} className="stroke-[3]" />
                    </>
                  )}
                </button>
              </form>

              {errorMessage && (
                <div className="mt-3 p-3 bg-[#FF3131]/10 border-2 border-[#FF3131] rounded-xl flex items-center gap-2 text-xs font-bold text-black">
                  <AlertTriangle size={15} className="text-[#FF3131] shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          </>
        )}

        {/* Diagnostic Results */}
        <div ref={resultsRef} className={report && isStandalone ? 'pt-6 pb-10 border-t border-black/10 scroll-mt-20' : ''}>
          <AnimatePresence mode="wait">
            {report && (
            <motion.div
              key={report.accountVerified.handle}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="space-y-5"
            >
              {/* Top Row: Verified Account + Overall Frame Score */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-[#0B0B0B] text-white border-2 border-black rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#FF3131] flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="px-2.5 py-0.5 bg-[#FF3131] text-white rounded-full text-[9.5px] font-mono font-black uppercase tracking-wider">
                        VERIFIED ACCOUNT
                      </span>
                      <a
                        href={report.accountVerified.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-mono font-bold text-white/75 hover:text-[#FF3131] inline-flex items-center gap-1"
                      >
                        <span>{report.accountVerified.handle}</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-display font-black uppercase tracking-tight text-white">
                      {report.accountVerified.fullName}
                    </h3>

                    <p className="mt-1 text-xs font-mono font-bold uppercase tracking-wider text-[#FF3131]">
                      {report.accountVerified.accountType || report.accountVerified.businessCategory}
                    </p>

                    {report.accountVerified.bio && (
                      <p className="mt-3 text-xs sm:text-sm font-medium text-white/80 leading-relaxed bg-white/5 border border-white/10 rounded-xl p-3">
                        {report.accountVerified.bio}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
                    <div className="bg-white/5 rounded-xl p-2.5">
                      <div className="text-sm sm:text-base font-display font-black text-white">
                        {report.accountVerified.followers || 'Public'}
                      </div>
                      <div className="text-[9.5px] font-mono uppercase text-white/55">
                        Followers
                      </div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2.5">
                      <div className="text-sm sm:text-base font-display font-black text-white">
                        {report.accountVerified.postsCount || 'Active'}
                      </div>
                      <div className="text-[9.5px] font-mono uppercase text-white/55">
                        Posts
                      </div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2.5">
                      <div className="text-sm sm:text-base font-display font-black text-[#FF3131] truncate">
                        {report.accountVerified.externalUrl ? 'Linked' : 'None'}
                      </div>
                      <div className="text-[9.5px] font-mono uppercase text-white/55">
                        Bio Gate
                      </div>
                    </div>
                  </div>
                </div>

                {/* Overall Score Card */}
                <div className="lg:col-span-5 bg-white border-2 border-black rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#0B0B0B] flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/10">
                    <div>
                      <div className="text-[10px] font-mono font-black uppercase tracking-widest text-black/55">
                        OVERALL FRAME SCORE
                      </div>
                      <div className="text-xs font-display font-black uppercase text-[#FF3131]">
                        {report.frameScore.scoreStatus}
                      </div>
                    </div>
                    <div
                      className={`text-4xl sm:text-5xl font-display font-black tabular-nums ${getScoreColor(
                        report.frameScore.overallScore
                      )}`}
                    >
                      {report.frameScore.overallScore}
                      <span className="text-lg text-black/40">/100</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-4">
                    {[
                      { label: 'Profile Identity', val: report.frameScore.profileIdentity },
                      { label: 'Content Strategy', val: report.frameScore.contentStrategy },
                      { label: 'Reel Performance', val: report.frameScore.reelPerformance },
                      { label: 'Brand Presentation', val: report.frameScore.brandPresentation },
                    ].map((dim) => (
                      <div
                        key={dim.label}
                        className="bg-neutral-50 border border-black/15 rounded-xl p-2.5"
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase text-black/70 mb-1">
                          <span>{dim.label}</span>
                          <span className="font-mono font-black text-black">{dim.val}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#FF3131] rounded-full"
                            style={{ width: `${dim.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Growth Opportunities & Strengths */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border-2 border-black rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#0B0B0B]">
                  <div className="flex items-center gap-2 mb-4 pb-2.5 border-b border-black/10">
                    <Target size={16} className="text-[#FF3131]" />
                    <h4 className="text-sm sm:text-base font-display font-black uppercase tracking-tight">
                      PRIORITY GROWTH OPPORTUNITIES
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {report.growthOpportunities.map((opp) => (
                      <div
                        key={opp.priority}
                        className="p-3.5 rounded-xl bg-neutral-50 border-2 border-black/15"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-mono font-black uppercase tracking-wider text-black/60">
                            0{opp.priority} · {opp.category}
                          </span>
                          {opp.priorityLevel && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase border ${getPriorityBadgeStyle(
                                opp.priorityLevel
                              )}`}
                            >
                              {opp.priorityLevel}
                            </span>
                          )}
                        </div>
                        <h5 className="text-xs sm:text-sm font-display font-black uppercase text-black mb-1">
                          {opp.title}
                        </h5>
                        <p className="text-xs font-medium text-black/75 leading-relaxed">
                          {opp.diagnosis}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Column: What's Working + Execution Blueprint */}
                <div className="lg:col-span-5 flex flex-col gap-5">
                  <div className="bg-white border-2 border-black rounded-2xl p-5 shadow-[5px_5px_0px_#0B0B0B]">
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-black/10">
                      <BarChart3 size={16} className="text-[#FF3131]" />
                      <h4 className="text-sm font-display font-black uppercase tracking-tight">
                        WHAT'S WORKING
                      </h4>
                    </div>
                    <ul className="space-y-2">
                      {report.whatsWorking.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs font-semibold text-black/80 leading-snug"
                        >
                          <CheckCircle2
                            size={14}
                            className="text-[#FF3131] shrink-0 mt-0.5"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white border-2 border-black rounded-2xl p-5 shadow-[5px_5px_0px_#0B0B0B] flex-1">
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-black/10">
                      <Layers size={16} className="text-[#FF3131]" />
                      <h4 className="text-sm font-display font-black uppercase tracking-tight">
                        NEXT EXECUTION STEPS
                      </h4>
                    </div>
                    <div className="space-y-2.5">
                      {report.nextSteps.map((step) => (
                        <div
                          key={step.stepNumber}
                          className="flex items-start gap-2.5 text-xs leading-snug"
                        >
                          <span className="px-1.5 py-0.5 rounded bg-black text-[#FF3131] font-mono font-black text-[10px] shrink-0">
                            0{step.stepNumber}
                          </span>
                          <div>
                            <div className="font-display font-black uppercase text-black">
                              {step.action}
                            </div>
                            <p className="text-black/70 font-medium">{step.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Frame2Byte Action Card */}
              <div className="bg-[#0B0B0B] text-white border-2 border-black rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#FF3131] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="max-w-2xl">
                  <h4 className="text-base sm:text-lg font-display font-black uppercase text-[#FF3131] mb-1">
                    {report.helpHeadline}
                  </h4>
                  <p className="text-xs sm:text-sm font-medium text-white/80 leading-relaxed">
                    {report.helpSentence}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Link
                    to="/services"
                    className="px-4 py-2.5 bg-white text-black rounded-xl font-display font-black text-xs uppercase tracking-wider hover:bg-[#FF3131] hover:text-white transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>EXPLORE SERVICES</span>
                    <ArrowUpRight size={14} className="stroke-[3]" />
                  </Link>
                  <Link
                    to="/contact"
                    className="px-4 py-2.5 bg-[#FF3131] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider hover:bg-[#D92323] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>BOOK STRATEGY CALL</span>
                    <ArrowUpRight size={14} className="stroke-[3]" />
                  </Link>
                </div>
              </div>
            </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
