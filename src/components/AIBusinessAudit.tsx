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
  Check,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StructuredDiagnosticReport } from '../types/instagramAudit';
import {
  trackFrameAiOpened,
  trackFrameAiStarted,
  trackFrameAiCompleted,
  trackFrameAiFailed,
} from '../utils/analytics';
import FrameAiMobile from './FrameAiMobile';
import FrameAiDesktopResults from './FrameAiDesktopResults';

const ANALYSIS_STAGES = [
  { id: 1, code: '01', label: 'Finding Instagram Profile' },
  { id: 2, code: '02', label: 'Collecting Profile Information' },
  { id: 3, code: '03', label: 'Analysing Brand Identity' },
  { id: 4, code: '04', label: 'Evaluating Content' },
  { id: 5, code: '05', label: 'Generating Final Report' },
] as const;

type StageState = 'pending' | 'active' | 'completed' | 'failed';

function getStageIndicatorCoords(index: number, total: number, radius: number) {
  const angleRad = ((index * 360) / total - 90) * (Math.PI / 180);
  return {
    x: Math.cos(angleRad) * radius,
    y: Math.sin(angleRad) * radius,
  };
}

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
  const abortRef = useRef<AbortController | null>(null);

  const [stageStates, setStageStates] = useState<Record<number, StageState>>({
    1: 'pending',
    2: 'pending',
    3: 'pending',
    4: 'pending',
    5: 'pending',
  });
  const [activeStageLabel, setActiveStageLabel] = useState<string>(ANALYSIS_STAGES[0].label);
  const [desktopErrorPopup, setDesktopErrorPopup] = useState<{
    title: string;
    detail: string;
    failedStage: number;
  } | null>(null);

  const resetDesktopStages = () => {
    setStageStates({
      1: 'pending',
      2: 'pending',
      3: 'pending',
      4: 'pending',
      5: 'pending',
    });
    setActiveStageLabel(ANALYSIS_STAGES[0].label);
  };

  useEffect(() => {
    if (isStandalone) {
      trackFrameAiOpened();
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [isStandalone]);

  useEffect(() => {
    if (!isStandalone) return;
    window.dispatchEvent(
      new CustomEvent('frameai:desktop-results-visible', {
        detail: { visible: Boolean(report) },
      })
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent('frameai:desktop-results-visible', {
          detail: { visible: false },
        })
      );
    };
  }, [isStandalone, report]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = usernameInput.trim();
    if (!trimmed) {
      setErrorMessage('Please enter an Instagram profile link or @username.');
      return;
    }

    if (isStandalone) {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      resetDesktopStages();
      setDesktopErrorPopup(null);
      setErrorMessage(null);
      setIsLoading(true);
      setStageStates((prev) => ({ ...prev, 1: 'active' }));
      setActiveStageLabel(ANALYSIS_STAGES[0].label);
      trackFrameAiStarted(trimmed);

      try {
        const response = await fetch('/api/instagram-audit-stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({ username: trimmed }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          setStageStates((prev) => ({ ...prev, 1: 'failed' }));
          setDesktopErrorPopup({
            title: 'Instagram profile not found',
            detail:
              'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
            failedStage: 1,
          });
          setIsLoading(false);
          trackFrameAiFailed(trimmed);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let completedReport: StructuredDiagnosticReport | null = null;
        let streamErrored = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';

          for (const chunk of chunks) {
            const line = chunk.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            try {
              const event = JSON.parse(jsonStr);
              if (event.type === 'stage') {
                const stageId = Number(event.stage);
                const status = event.status as StageState;
                if (stageId >= 1 && stageId <= 5) {
                  setStageStates((prev) => ({ ...prev, [stageId]: status }));
                  if (event.label && (status === 'active' || status === 'failed')) {
                    setActiveStageLabel(String(event.label));
                  }
                }
              } else if (event.type === 'error') {
                streamErrored = true;
                const failedStage = Number(event.failedStage) || 1;
                const completedList: number[] = Array.isArray(event.completedStages)
                  ? event.completedStages
                  : [];
                setStageStates(() => {
                  const next: Record<number, StageState> = {
                    1: 'pending',
                    2: 'pending',
                    3: 'pending',
                    4: 'pending',
                    5: 'pending',
                  };
                  for (const id of completedList) {
                    if (id >= 1 && id <= 5) next[id] = 'completed';
                  }
                  if (failedStage >= 1 && failedStage <= 5) {
                    next[failedStage] = 'failed';
                  }
                  return next;
                });
                setActiveStageLabel(
                  ANALYSIS_STAGES.find((s) => s.id === failedStage)?.label ||
                    'Profile check failed'
                );
                setDesktopErrorPopup({
                  title:
                    typeof event.error === 'string' && event.error.trim()
                      ? event.error
                      : 'Instagram profile not found',
                  detail:
                    typeof event.detail === 'string' && event.detail.trim()
                      ? event.detail
                      : 'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
                  failedStage,
                });
                trackFrameAiFailed(trimmed);
              } else if (event.type === 'result' && event.report) {
                completedReport = event.report as StructuredDiagnosticReport;
              }
            } catch {
              // Skip malformed SSE line cleanly
            }
          }
        }

        if (streamErrored) {
          setIsLoading(false);
          return;
        }

        if (completedReport) {
          setStageStates({
            1: 'completed',
            2: 'completed',
            3: 'completed',
            4: 'completed',
            5: 'completed',
          });
          setActiveStageLabel('Report Ready');
          trackFrameAiCompleted(
            completedReport.accountVerified?.handle || trimmed,
            completedReport.frameScore?.overallScore,
            completedReport.accountVerified?.accountType
          );
          window.setTimeout(() => {
            setIsLoading(false);
            setReport(completedReport as StructuredDiagnosticReport);
          }, 320);
        } else {
          setStageStates((prev) => ({ ...prev, 2: 'failed' }));
          setDesktopErrorPopup({
            title: 'Instagram profile not found',
            detail:
              'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
            failedStage: 2,
          });
          setIsLoading(false);
          trackFrameAiFailed(trimmed);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setStageStates((prev) => ({ ...prev, 1: 'failed' }));
        setDesktopErrorPopup({
          title: 'Instagram profile not found',
          detail:
            'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
          failedStage: 1,
        });
        setIsLoading(false);
        trackFrameAiFailed(trimmed);
      }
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
    } catch {
      setErrorMessage('Network error while analyzing profile. Please try again.');
      trackFrameAiFailed(trimmed);
    } finally {
      setIsLoading(false);
    }
  };

  const isOrange = theme === 'orange';

  const getScoreColor = (score10: number) => {
    if (score10 >= 8.5) return 'text-emerald-600';
    if (score10 >= 7.0) return 'text-[#FF3131]';
    return 'text-amber-600';
  };

  const formatScore10 = (value: number) => value.toFixed(1);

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
          ? `flex-1 relative overflow-x-hidden ${
              isOrange
                ? 'bg-[#090909] text-white'
                : 'bg-[#090909] md:bg-white text-white md:text-[#0B0B0B]'
            }`
          : `py-10 sm:py-14 border-b-2 border-black relative overflow-hidden scroll-mt-16 ${
              isOrange ? 'bg-[#FF3131] text-black' : 'bg-white text-black'
            }`
      }`}
    >
      {isStandalone && (
        <div className="md:hidden">
          <FrameAiMobile
            usernameInput={usernameInput}
            onUsernameChange={setUsernameInput}
            onReportReady={(diagnostic) => {
              setReport(diagnostic);
              setErrorMessage(null);
            }}
            onResetReport={() => {
              setReport(null);
              setErrorMessage(null);
            }}
            report={report}
          />
        </div>
      )}

      {isStandalone && isOrange && report && (
        <FrameAiDesktopResults
          report={report}
          onResetReport={() => {
            setReport(null);
            setErrorMessage(null);
            setDesktopErrorPopup(null);
            resetDesktopStages();
          }}
        />
      )}

      {/* Standalone Desktop 5-Circle Circular Loading Overlay (matches mobile) */}
      {isStandalone && (
        <AnimatePresence>
          {(isLoading || desktopErrorPopup) && !report && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="hidden md:flex fixed inset-0 z-[80] bg-black/75 backdrop-blur-md items-center justify-center p-6"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.22 }}
                className="w-full max-w-[360px] rounded-[28px] bg-[#151515] border border-white/[0.14] p-7 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]"
              >
                <div className="relative w-[144px] h-[144px] mx-auto mb-5">
                  <div
                    aria-hidden="true"
                    className="absolute inset-[19px] rounded-full border border-white/[0.08]"
                  />

                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-[18px] font-bold text-white tabular-nums leading-none">
                      {Object.values(stageStates).filter((s) => s === 'completed').length}/5
                    </span>
                    <span className="mt-1 text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#A0A0A0]">
                      {desktopErrorPopup ? 'STOPPED' : 'SCANNING'}
                    </span>
                  </div>

                  {ANALYSIS_STAGES.map((stage, idx) => {
                    const state = stageStates[stage.id] || 'pending';
                    const { x, y } = getStageIndicatorCoords(idx, ANALYSIS_STAGES.length, 52);

                    const indicatorClass =
                      state === 'completed'
                        ? 'bg-[#FF3131] border-white/80 text-white shadow-[0_0_18px_rgba(255,49,49,0.75)]'
                        : state === 'active'
                        ? 'bg-white border-[#FF3131] text-[#090909] shadow-[0_0_18px_rgba(255,255,255,0.55)] scale-110'
                        : state === 'failed'
                        ? 'bg-[#2a1212] border-[#FF3131] text-[#FF3131] shadow-[0_0_14px_rgba(255,49,49,0.55)]'
                        : 'bg-[#0D0D0D] border-white/[0.18] text-[#A0A0A0]';

                    return (
                      <motion.div
                        key={stage.id}
                        animate={{
                          scale: state === 'active' ? 1.12 : 1,
                        }}
                        transition={{ duration: 0.2 }}
                        style={{
                          left: `calc(50% + ${x.toFixed(1)}px)`,
                          top: `calc(50% + ${y.toFixed(1)}px)`,
                        }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border-[1.5px] flex items-center justify-center text-[10.5px] font-mono font-bold transition-colors duration-200 ${indicatorClass}`}
                      >
                        {state === 'completed' ? (
                          <Check size={14} className="stroke-[3]" />
                        ) : state === 'failed' ? (
                          <X size={14} className="stroke-[3]" />
                        ) : (
                          stage.code
                        )}
                      </motion.div>
                    );
                  })}
                </div>

                {desktopErrorPopup ? (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#FF3131]">
                        <AlertTriangle size={12} />
                        <span>Stage 0{desktopErrorPopup.failedStage} · Failed</span>
                      </div>
                      <h2 className="font-display font-black text-[1.1rem] text-white leading-tight">
                        {desktopErrorPopup.title}
                      </h2>
                      <p className="text-[12.5px] leading-[1.55] text-[#A0A0A0]">
                        {desktopErrorPopup.detail}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDesktopErrorPopup(null);
                        resetDesktopStages();
                      }}
                      className="w-full h-11 rounded-xl bg-[#FF3131] hover:bg-[#e42929] text-white font-display font-black text-[11.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer"
                    >
                      TRY AGAIN
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#FF3131]">
                        Analysing @{usernameInput.replace(/^@+/, '').split('/')[0] || 'profile'}
                      </div>
                      <p className="mt-1 text-[13.5px] font-semibold text-white">
                        {activeStageLabel}
                      </p>
                    </div>

                    <div className="space-y-1.5 text-left pt-2 border-t border-white/[0.08]">
                      {ANALYSIS_STAGES.map((stage) => {
                        const state = stageStates[stage.id] || 'pending';
                        return (
                          <div
                            key={stage.id}
                            className="flex items-center justify-between gap-2 text-[11.5px]"
                          >
                            <span
                              className={`truncate ${
                                state === 'completed'
                                  ? 'text-white'
                                  : state === 'active'
                                  ? 'text-white font-semibold'
                                  : 'text-[#A0A0A0]/70'
                              }`}
                            >
                              <span className="font-mono text-[10px] mr-1.5 text-[#FF3131]">
                                {stage.code}
                              </span>
                              {stage.label}
                            </span>
                            <span className="shrink-0 w-3.5 h-3.5 flex items-center justify-center">
                              {state === 'completed' ? (
                                <Check size={12} className="text-[#FF3131] stroke-[3]" />
                              ) : state === 'active' ? (
                                <Loader2 size={11} className="text-white animate-spin" />
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-white/15" />
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      <div
        className={
          isStandalone
            ? isOrange && report
              ? 'hidden md:block lg:hidden max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 relative z-10'
              : 'hidden md:block max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 relative z-10'
            : 'max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 relative z-10'
        }
      >
        {isStandalone ? (
          /* ================= STANDALONE FRAME.AI SWISS EDITORIAL HERO ================= */
          <div className="lg:min-h-[calc(100vh-5.5rem)] py-6 sm:py-8 lg:py-10 flex flex-col justify-between gap-6 lg:gap-8">
            {/* TOP RIGHT ONLY (Laptop/Desktop): 4 evaluation axes + (*) capsule */}
            <div className="hidden lg:flex items-start justify-end gap-8">
              <ul
                className={`flex flex-col text-right text-[10px] font-mono font-bold uppercase tracking-widest leading-[1.45] ${
                  isOrange ? 'text-white/85' : 'text-[#0B0B0B]/75'
                }`}
              >
                <li>CONVERSION FRICTION</li>
                <li className={isOrange ? 'text-[#FF3131]' : ''}>POSITIONING CLARITY</li>
                <li>PROOF DEPTH</li>
                <li className={isOrange ? 'text-[#FF3131]' : ''}>CONTENT ARCHITECTURE</li>
              </ul>

              <div
                aria-hidden="true"
                className={`w-14 h-7 rounded-full border flex items-center justify-start px-2.5 shrink-0 ${
                  isOrange
                    ? 'border-[#FF3131]/80 text-[#FF3131] bg-[#FF3131]/10'
                    : 'border-[#0B0B0B]/80 text-[#0B0B0B]'
                }`}
              >
                <span className="text-base leading-none font-bold">*</span>
              </div>
            </div>

            {/* TABLET TOP BRANDING: Big FRAME.ai at top before audit copy */}
            <div className="flex lg:hidden items-start justify-start pt-1">
              <div
                aria-label="FRAME.ai"
                className={`inline-flex items-start font-display font-black tracking-[-0.045em] leading-[0.88] select-none whitespace-nowrap max-w-full text-[clamp(2.15rem,12.2vw,4.25rem)] sm:text-[clamp(3.5rem,10vw,5.25rem)] scale-y-[1.12] origin-left ${
                  isOrange ? 'text-white' : 'text-[#0B0B0B]'
                }`}
              >
                <span>FRAME</span>
                <sup
                  className={`text-[0.28em] font-display font-black tracking-tight ml-1 mt-[0.14em] leading-none ${
                    isOrange ? 'frame-ai-dot-glow' : 'text-[#FF3131]'
                  }`}
                >
                  .ai
                </sup>
              </div>
            </div>

            {/* MAIN CONTENT ROW: Left Audit Controls + (Laptop-only) Bottom-Right Large FRAME.ai */}
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 flex-1">
              {/* LEFT SIDE: Copy + Compact Paste Link/@ Input + Analyze Button */}
              <div className="w-full lg:w-[410px] xl:w-[450px] shrink-0 lg:self-center">
                <div className="max-w-md">
                  <h1
                    className={`text-xl sm:text-2xl lg:text-[28px] font-display font-black tracking-tight uppercase leading-[1.06] mb-3 ${
                      isOrange ? 'text-white' : 'text-[#0B0B0B]'
                    }`}
                  >
                    AUDIT YOUR <br className="hidden sm:inline" />
                    <span className={isOrange ? 'instagram-glow-texture' : 'text-[#FF3131]'}>
                      INSTAGRAM
                    </span>{' '}
                    <br className="hidden sm:inline" />
                    <span className={isOrange ? 'text-white' : 'text-[#FF3131]'}>
                      PRESENCE.
                    </span>
                  </h1>

                  <p
                    className={`text-xs sm:text-[13px] font-medium leading-relaxed mb-5 ${
                      isOrange ? 'text-white/75' : 'text-[#0B0B0B]/75'
                    }`}
                  >
                    Enter any public Instagram handle or profile URL.{' '}
                    {isOrange ? (
                      <>
                        <span className="text-white font-semibold">Frame</span>
                        <span className="text-[#FF3131] font-semibold">.AI</span>
                      </>
                    ) : (
                      'Frame.AI'
                    )}{' '}
                    evaluates conversion friction, positioning clarity, proof depth, and content architecture.
                  </p>

                  {/* Compact Left-Side Input + Analyze Profile Control */}
                  <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-black/50 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                        placeholder="Paste link or @username"
                        aria-label="Instagram profile URL or username"
                        className={`w-full h-11 pl-8 pr-3 rounded-lg text-xs font-semibold text-[#0B0B0B] placeholder:text-black/45 focus:outline-none transition-colors ${
                          isOrange
                            ? 'bg-white border-2 border-white focus:border-[#FF3131] focus:shadow-[3px_3px_0px_#FF3131]'
                            : 'bg-neutral-100 border border-black/25 focus:bg-white focus:border-[#0B0B0B]'
                        }`}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className={`h-11 px-4 disabled:opacity-60 rounded-lg font-display font-black text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        isOrange
                          ? 'bg-[#FF3131] hover:bg-white text-white hover:text-[#0B0B0B] border-2 border-[#FF3131] hover:border-white shadow-[3px_3px_0px_#FFF]'
                          : 'bg-[#0B0B0B] hover:bg-[#FF3131] text-white'
                      }`}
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
                    <div
                      className={`mt-3 p-2.5 rounded-lg flex items-center gap-2 text-[11px] font-bold ${
                        isOrange
                          ? 'bg-[#151515] border-2 border-[#FF3131] text-white'
                          : 'bg-[#FF3131]/10 border border-[#FF3131] text-[#0B0B0B]'
                      }`}
                    >
                      <AlertTriangle size={14} className="text-[#FF3131] shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* BOTTOM RIGHT (Laptop/Desktop): Enlarged Complete Unclipped FRAME.ai Wordmark */}
              <div className="hidden lg:flex flex-1 items-end justify-end min-w-0 pb-2 pr-2">
                <div
                  aria-label="FRAME.ai"
                  className={`inline-flex items-start font-display font-black tracking-[-0.045em] leading-[0.82] select-none whitespace-nowrap max-w-full lg:text-[clamp(3.2rem,6.6vw,5.4rem)] xl:text-[clamp(5.5rem,7.5vw,7.6rem)] scale-y-[1.24] origin-bottom-right ${
                    isOrange ? 'text-white' : 'text-[#0B0B0B]'
                  }`}
                >
                  <span>FRAME</span>
                  <sup
                    className={`text-[0.26em] font-display font-black tracking-tight ml-1 mt-[0.12em] leading-none ${
                      isOrange ? 'frame-ai-dot-glow' : 'text-[#FF3131]'
                    }`}
                  >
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
        <div
          ref={resultsRef}
          className={
            report && isStandalone
              ? `pt-6 pb-10 border-t scroll-mt-20 ${isOrange ? 'border-white/15' : 'border-black/10'}`
              : ''
          }
        >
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
              {(() => {
                const profileIdentity10 =
                  report.frameScore.profileIdentity10 ??
                  Math.round((report.frameScore.profileIdentity / 10) * 10) / 10;
                const contentStrategy10 =
                  report.frameScore.contentStrategy10 ??
                  Math.round((report.frameScore.contentStrategy / 10) * 10) / 10;
                const reelPerformance10 =
                  report.frameScore.reelPerformance10 ??
                  Math.round((report.frameScore.reelPerformance / 10) * 10) / 10;
                const brandPresentation10 =
                  report.frameScore.brandPresentation10 ??
                  Math.round((report.frameScore.brandPresentation / 10) * 10) / 10;
                const overallScore10 =
                  report.frameScore.overallScore10 ??
                  Math.round(
                    ((profileIdentity10 + contentStrategy10 + reelPerformance10 + brandPresentation10) / 4) * 10
                  ) / 10;

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                    <div
                      className={`lg:col-span-7 min-w-0 overflow-hidden bg-[#0B0B0B] text-white border-2 rounded-2xl p-4 sm:p-6 shadow-[4px_4px_0px_#FF3131] sm:shadow-[5px_5px_0px_#FF3131] flex flex-col justify-between gap-4 ${
                        isStandalone && isOrange ? 'border-white/20' : 'border-black'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <span className="px-2.5 py-0.5 bg-[#FF3131] text-white rounded-full text-[9.5px] font-mono font-black uppercase tracking-wider shrink-0">
                            VERIFIED ACCOUNT
                          </span>
                          <a
                            href={report.accountVerified.profileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-mono font-bold text-white/75 hover:text-[#FF3131] inline-flex items-center gap-1 min-w-0 max-w-full"
                          >
                            <span className="truncate">{report.accountVerified.handle}</span>
                            <ExternalLink size={12} className="shrink-0" />
                          </a>
                        </div>

                        <h3 className="text-[clamp(0.84rem,3.9vw,1.5rem)] font-display font-black uppercase tracking-tight leading-tight text-white [overflow-wrap:anywhere]">
                          {report.accountVerified.fullName}
                        </h3>

                        <p className="mt-1.5 text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider text-[#FF3131] break-words">
                          {report.accountVerified.accountType || report.accountVerified.businessCategory}
                        </p>

                        {report.accountVerified.bio && (
                          <p className="mt-3 text-xs sm:text-sm font-medium text-white/80 leading-relaxed bg-white/5 border border-white/10 rounded-xl p-3 break-words">
                            {report.accountVerified.bio}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
                        <div
                          className="bg-white/5 rounded-xl p-2 sm:p-2.5 min-w-0"
                          title={
                            report.accountVerified.followers
                              ? `${report.accountVerified.followers} followers`
                              : 'Follower count unavailable from Instagram right now'
                          }
                        >
                          <div
                            className={`text-xs sm:text-base font-display font-black truncate ${
                              report.accountVerified.followers ? 'text-white' : 'text-white/50'
                            }`}
                          >
                            {report.accountVerified.followers || 'N/A'}
                          </div>
                          <div className="text-[9px] sm:text-[9.5px] font-mono uppercase text-white/55 truncate">
                            Followers
                          </div>
                        </div>
                        <div
                          className="bg-white/5 rounded-xl p-2 sm:p-2.5 min-w-0"
                          title={
                            report.accountVerified.postsCount
                              ? `${report.accountVerified.postsCount} posts`
                              : 'Post count unavailable from Instagram right now'
                          }
                        >
                          <div
                            className={`text-xs sm:text-base font-display font-black truncate ${
                              report.accountVerified.postsCount ? 'text-white' : 'text-white/50'
                            }`}
                          >
                            {report.accountVerified.postsCount || 'N/A'}
                          </div>
                          <div className="text-[9px] sm:text-[9.5px] font-mono uppercase text-white/55 truncate">
                            Posts
                          </div>
                        </div>
                        {report.accountVerified.externalUrl ? (
                          <a
                            href={report.accountVerified.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-white/5 hover:bg-white/10 transition-colors rounded-xl p-2 sm:p-2.5 min-w-0 block"
                            title={report.accountVerified.externalUrl}
                          >
                            <div className="text-xs sm:text-base font-display font-black text-emerald-400 truncate">
                              YES
                            </div>
                            <div className="text-[9px] sm:text-[9.5px] font-mono uppercase text-white/55 truncate">
                              Website
                            </div>
                          </a>
                        ) : (
                          <div
                            className="bg-white/5 rounded-xl p-2 sm:p-2.5 min-w-0"
                            title="No website link found in bio"
                          >
                            <div className="text-xs sm:text-base font-display font-black text-[#FF3131] truncate">
                              NO
                            </div>
                            <div className="text-[9px] sm:text-[9.5px] font-mono uppercase text-white/55 truncate">
                              Website
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Overall Score Card */}
                    <div className="lg:col-span-5 min-w-0 overflow-hidden bg-white border-2 border-black rounded-2xl p-4 sm:p-6 shadow-[4px_4px_0px_#0B0B0B] sm:shadow-[5px_5px_0px_#0B0B0B] flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/10">
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-mono font-black uppercase tracking-widest text-black/55">
                            OVERALL FRAME SCORE
                          </div>
                          <div className="text-[11px] sm:text-xs font-display font-black uppercase leading-snug text-[#FF3131] break-words">
                            {report.frameScore.scoreStatus}
                          </div>
                        </div>
                        <div
                          className={`flex items-baseline gap-0.5 shrink-0 whitespace-nowrap font-display font-black tabular-nums ${getScoreColor(
                            overallScore10
                          )}`}
                        >
                          <span className="text-3xl sm:text-4xl leading-none">
                            {formatScore10(overallScore10)}
                          </span>
                          <span className="text-sm sm:text-base text-black/45 leading-none">
                            /10
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-4">
                        {[
                          { label: 'Profile Identity', val: profileIdentity10 },
                          { label: 'Content Strategy', val: contentStrategy10 },
                          { label: 'Reel Performance', val: reelPerformance10 },
                          { label: 'Brand Presentation', val: brandPresentation10 },
                        ].map((dim) => (
                          <div
                            key={dim.label}
                            className="bg-neutral-50 border border-black/15 rounded-xl p-2.5 min-w-0 flex flex-col justify-between gap-1.5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-1 min-w-0">
                              <span className="text-[9.5px] sm:text-[10px] font-bold uppercase leading-tight text-black/70 break-words">
                                {dim.label}
                              </span>
                              <span className="font-mono font-black text-[11px] sm:text-xs text-black whitespace-nowrap shrink-0 tabular-nums">
                                {formatScore10(dim.val)}
                                <span className="text-[9.5px] text-black/45 font-bold">/10</span>
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#FF3131] rounded-full transition-all duration-300"
                                style={{ width: `${Math.max(0, Math.min(100, dim.val * 10))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Growth Opportunities & Strengths */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                <div className="lg:col-span-7 min-w-0 overflow-hidden bg-white border-2 border-black rounded-2xl p-4 sm:p-6 shadow-[4px_4px_0px_#0B0B0B] sm:shadow-[5px_5px_0px_#0B0B0B]">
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
                <div className="lg:col-span-5 min-w-0 flex flex-col gap-4 sm:gap-5">
                  <div className="bg-white border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[4px_4px_0px_#0B0B0B] sm:shadow-[5px_5px_0px_#0B0B0B] overflow-hidden">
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

                  <div className="bg-white border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[4px_4px_0px_#0B0B0B] sm:shadow-[5px_5px_0px_#0B0B0B] flex-1 overflow-hidden">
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
                          className="flex items-start gap-2.5 text-xs leading-snug min-w-0"
                        >
                          <span className="px-1.5 py-0.5 rounded bg-black text-[#FF3131] font-mono font-black text-[10px] shrink-0">
                            0{step.stepNumber}
                          </span>
                          <div className="min-w-0">
                            <div className="font-display font-black uppercase text-black break-words">
                              {step.action}
                            </div>
                            <p className="text-black/70 font-medium break-words">{step.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Frame2Byte Action Card */}
              <div
                className={`bg-[#0B0B0B] text-white border-2 rounded-2xl p-4 sm:p-6 shadow-[4px_4px_0px_#FF3131] sm:shadow-[5px_5px_0px_#FF3131] flex flex-col md:flex-row md:items-center justify-between gap-4 overflow-hidden min-w-0 ${
                  isStandalone && isOrange ? 'border-white/20' : 'border-black'
                }`}
              >
                <div className="max-w-2xl min-w-0">
                  <h4 className="text-base sm:text-lg font-display font-black uppercase text-[#FF3131] mb-1 break-words [overflow-wrap:anywhere]">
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
