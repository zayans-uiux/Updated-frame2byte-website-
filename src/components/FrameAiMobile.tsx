import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Loader2,
  ArrowUpRight,
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  Download,
  Share2,
  X,
  Camera,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StructuredDiagnosticReport } from '../types/instagramAudit';
import {
  deriveFrameAiReportSummary,
  generateFrameAiReportImage,
} from '../utils/captureFrameAiReport';
import {
  CapturePackageResult,
  downloadPackageImage,
} from '../utils/capturePackageImage';
import {
  trackFrameAiStarted,
  trackFrameAiCompleted,
  trackFrameAiFailed,
} from '../utils/analytics';

interface FrameAiMobileProps {
  usernameInput: string;
  onUsernameChange: (value: string) => void;
  onReportReady: (report: StructuredDiagnosticReport) => void;
  onResetReport: () => void;
  report: StructuredDiagnosticReport | null;
}

const ANALYSIS_STAGES = [
  { id: 1, code: '01', label: 'Finding Instagram Profile' },
  { id: 2, code: '02', label: 'Collecting Profile Information' },
  { id: 3, code: '03', label: 'Analysing Brand Identity' },
  { id: 4, code: '04', label: 'Evaluating Content' },
  { id: 5, code: '05', label: 'Generating Final Report' },
] as const;

type StageState = 'pending' | 'active' | 'completed' | 'failed';

const sectionVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] as const },
  },
};

function AutoFitLine({
  children,
  maxFontPx,
  minFontPx = 10,
  className = '',
  textKey,
}: {
  children: React.ReactNode;
  maxFontPx: number;
  minFontPx?: number;
  className?: string;
  textKey: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [fontSize, setFontSize] = useState<number>(maxFontPx);

  useEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    const fit = () => {
      const available = container.clientWidth;
      if (available <= 0) return;
      // Measure at max size first, then scale proportionally and refine down if needed
      textEl.style.fontSize = `${maxFontPx}px`;
      const measured = textEl.scrollWidth;
      let nextSize = maxFontPx;
      if (measured > available && measured > 0) {
        nextSize = Math.max(minFontPx, Math.floor((available / measured) * maxFontPx * 0.985));
        textEl.style.fontSize = `${nextSize}px`;
        while (textEl.scrollWidth > available && nextSize > minFontPx) {
          nextSize -= 0.5;
          textEl.style.fontSize = `${nextSize}px`;
        }
      }
      setFontSize(nextSize);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(container);
    if (document.fonts?.ready) {
      document.fonts.ready.then(fit).catch(() => {});
    }
    return () => ro.disconnect();
  }, [textKey, maxFontPx, minFontPx]);

  return (
    <div ref={containerRef} className="w-full min-w-0 overflow-hidden">
      <span
        ref={textRef}
        style={{ fontSize: `${fontSize}px` }}
        className={`inline-block whitespace-nowrap leading-[1.04] ${className}`}
      >
        {children}
      </span>
    </div>
  );
}

function getStageIndicatorCoords(index: number, total: number, radius: number) {
  // Start at 12 o'clock (-90deg) and step clockwise evenly
  const angleRad = ((index * 360) / total - 90) * (Math.PI / 180);
  return {
    x: Math.cos(angleRad) * radius,
    y: Math.sin(angleRad) * radius,
  };
}

export default function FrameAiMobile({
  usernameInput,
  onUsernameChange,
  onReportReady,
  onResetReport,
  report,
}: FrameAiMobileProps) {
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [stageStates, setStageStates] = useState<Record<number, StageState>>({
    1: 'pending',
    2: 'pending',
    3: 'pending',
    4: 'pending',
    5: 'pending',
  });
  const [activeStageLabel, setActiveStageLabel] = useState<string>(ANALYSIS_STAGES[0].label);
  const [errorPopup, setErrorPopup] = useState<{
    title: string;
    detail: string;
    failedStage: number;
  } | null>(null);

  const [isCapturing, setIsCapturing] = useState(false);
  const [captureResult, setCaptureResult] = useState<CapturePackageResult | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [manualSaveMessage, setManualSaveMessage] = useState<string | null>(null);
  const [savedPopupVisible, setSavedPopupVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const summary = report ? deriveFrameAiReportSummary(report) : null;

  // Hide mobile navbar strictly when mobile analysis results are visible
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('frameai:mobile-results-visible', {
        detail: { visible: Boolean(report) },
      })
    );
    if (report) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return () => {
      window.dispatchEvent(
        new CustomEvent('frameai:mobile-results-visible', {
          detail: { visible: false },
        })
      );
    };
  }, [report]);

  // Abort any active stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Clean up preview ObjectURL on change/unmount
  useEffect(() => {
    if (!captureResult?.blob) {
      setPreviewObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(captureResult.blob);
    setPreviewObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [captureResult]);

  // Auto-dismiss confirmation toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Auto-dismiss saved-to-gallery glowy tick popup
  useEffect(() => {
    if (!savedPopupVisible) return;
    const timer = window.setTimeout(() => setSavedPopupVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, [savedPopupVisible]);

  const resetStages = () => {
    setStageStates({
      1: 'pending',
      2: 'pending',
      3: 'pending',
      4: 'pending',
      5: 'pending',
    });
    setActiveStageLabel(ANALYSIS_STAGES[0].label);
  };

  const handleAnalyzeMobile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = usernameInput.trim();
    if (!trimmed) {
      setErrorPopup({
        title: 'Instagram profile not found',
        detail:
          'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
        failedStage: 1,
      });
      setStageStates({
        1: 'failed',
        2: 'pending',
        3: 'pending',
        4: 'pending',
        5: 'pending',
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    resetStages();
    setErrorPopup(null);
    setIsAnalyzing(true);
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
        setErrorPopup({
          title: 'Instagram profile not found',
          detail:
            'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
          failedStage: 1,
        });
        setIsAnalyzing(false);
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
              setErrorPopup({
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
        setIsAnalyzing(false);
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
        // Brief visual hold so user sees all 5 real stages lit before transition
        window.setTimeout(() => {
          setIsAnalyzing(false);
          onReportReady(completedReport as StructuredDiagnosticReport);
        }, 320);
      } else {
        setStageStates((prev) => ({ ...prev, 2: 'failed' }));
        setErrorPopup({
          title: 'Instagram profile not found',
          detail:
            'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
          failedStage: 2,
        });
        setIsAnalyzing(false);
        trackFrameAiFailed(trimmed);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setStageStates((prev) => ({ ...prev, 1: 'failed' }));
      setErrorPopup({
        title: 'Instagram profile not found',
        detail:
          'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
        failedStage: 1,
      });
      setIsAnalyzing(false);
      trackFrameAiFailed(trimmed);
    }
  };

  const handleCaptureReport = async () => {
    if (!report || isCapturing) return;
    setIsCapturing(true);
    setCaptureError(null);
    setManualSaveMessage(null);
    try {
      const result = await generateFrameAiReportImage(report);
      const outcome = await downloadPackageImage(result);
      if (outcome.status === 'downloaded' || outcome.status === 'shared') {
        setCaptureResult(null);
        setSavedPopupVisible(true);
      } else if (outcome.status === 'fallback') {
        // Only open manual press-and-hold preview if browser rejects direct download
        setCaptureResult(result);
        setManualSaveMessage(outcome.message);
      }
    } catch {
      setCaptureError('Could not generate the report image. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSaveImage = async () => {
    if (!captureResult) return;
    const outcome = await downloadPackageImage(captureResult);
    if (outcome.status === 'downloaded') {
      setManualSaveMessage(null);
      setToastMessage('Report image saved to your device.');
    } else if (outcome.status === 'shared') {
      setManualSaveMessage(null);
      setToastMessage('Report image shared successfully.');
    } else if (outcome.status === 'fallback') {
      setManualSaveMessage(outcome.message);
    }
  };

  const handleShareImage = async () => {
    if (!captureResult) return;
    try {
      const file =
        typeof File === 'function'
          ? new File([captureResult.blob], captureResult.filename, {
              type: 'image/png',
            })
          : null;

      if (
        file &&
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `Frame.AI Report — ${report?.accountVerified.handle || ''}`,
          files: [file],
        });
        setToastMessage('Report image shared successfully.');
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    setManualSaveMessage(
      'Direct sharing is unavailable in this browser. Press and hold the report image above to save it.'
    );
  };

  const previewSrc = previewObjectUrl || captureResult?.dataUrl || '';

  const completedCount = Object.values(stageStates).filter((s) => s === 'completed').length;

  return (
    <div className="relative bg-[#090909] text-white min-h-[calc(100svh-8rem)] overflow-x-clip">
      {/* Subtle restrained ambient highlight strictly behind top-right corner */}
      {!report && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 w-[200px] h-[200px] rounded-full bg-[radial-gradient(circle,rgba(255,49,49,0.14)_0%,transparent_70%)]"
        />
      )}

      {/* ================= VIEW 1: COMPACT MOBILE LANDING ================= */}
      {!report && (
        <div className="relative z-10 px-4 pt-5 pb-8 flex flex-col justify-center min-h-[calc(100svh-8.5rem)]">
          <div className="w-full max-w-[440px] mx-auto space-y-5">
            {/* Full-Width Bold FRAME.AI Headline + Small Bold Subtitle */}
            <div className="text-center space-y-1.5">
              <AutoFitLine
                textKey="FRAME.AI"
                maxFontPx={72}
                minFontPx={30}
                className="font-display font-black tracking-[-0.045em] select-none"
              >
                <span className="text-white">FRAME</span>
                <span className="text-[#FF3131]">.AI</span>
              </AutoFitLine>
              <p className="text-[12px] font-display font-bold uppercase tracking-[0.22em] text-white/85">
                INSTAGRAM PROFILE AUDIT
              </p>
            </div>

            {/* Compact Dark Input Card */}
            <form
              onSubmit={handleAnalyzeMobile}
              className="rounded-[22px] bg-[#151515] border border-white/[0.12] p-4 space-y-3 shadow-[0_14px_38px_-20px_rgba(0,0,0,0.9)]"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="frameai-mobile-ig-input"
                  className="block text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#A0A0A0]"
                >
                  Instagram
                </label>
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A0A0A0] pointer-events-none"
                  />
                  <input
                    id="frameai-mobile-ig-input"
                    type="text"
                    value={usernameInput}
                    onChange={(e) => onUsernameChange(e.target.value)}
                    placeholder="@yourusername"
                    aria-label="Instagram username or profile URL"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-white/[0.05] border border-white/[0.12] text-[13.5px] font-medium text-white placeholder:text-[#A0A0A0]/65 transition-all duration-200 focus:outline-none focus:bg-white/[0.08] focus:border-[#FF3131] focus:shadow-[0_0_0_2px_rgba(255,49,49,0.22)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isAnalyzing}
                className="w-full h-11 rounded-xl bg-[#FF3131] hover:bg-[#e42929] active:scale-[0.99] disabled:opacity-65 text-white font-display font-black text-[12px] uppercase tracking-[0.1em] inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
              >
                <span>ANALYSE PROFILE</span>
                <ArrowUpRight size={15} className="stroke-[2.6]" />
              </button>
            </form>

            {/* Three Horizontal Glowing Capability Indicators */}
            <div className="grid grid-cols-3 gap-2.5">
              {(['PROFILE', 'CONTENT', 'BRAND'] as const).map((label) => (
                <div
                  key={label}
                  className="rounded-xl bg-[#121212] border border-[#FF3131]/30 py-3 px-2 text-center shadow-[0_0_18px_-8px_rgba(255,49,49,0.45)]"
                >
                  <span className="block text-[10.5px] font-mono font-bold tracking-[0.16em] text-white/90">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= 5-INDICATOR CIRCULAR LOADING OVERLAY ================= */}
      <AnimatePresence>
        {(isAnalyzing || errorPopup) && !report && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-[330px] rounded-[26px] bg-[#151515] border border-white/[0.14] p-6 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]"
            >
              {/* True Circular 5-Indicator Ring */}
              <div className="relative w-[132px] h-[132px] mx-auto mb-5">
                {/* Subtle circular guide track */}
                <div
                  aria-hidden="true"
                  className="absolute inset-[18px] rounded-full border border-white/[0.08]"
                />

                {/* Center counter */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-[16px] font-bold text-white tabular-nums leading-none">
                    {completedCount}/5
                  </span>
                  <span className="mt-1 text-[9px] font-mono uppercase tracking-[0.14em] text-[#A0A0A0]">
                    {errorPopup ? 'STOPPED' : 'SCANNING'}
                  </span>
                </div>

                {/* 5 Rounded Indicators Arranged Mathematically Around Circle */}
                {ANALYSIS_STAGES.map((stage, idx) => {
                  const state = stageStates[stage.id] || 'pending';
                  const { x, y } = getStageIndicatorCoords(idx, ANALYSIS_STAGES.length, 48);

                  const indicatorClass =
                    state === 'completed'
                      ? 'bg-[#FF3131] border-white/80 text-white shadow-[0_0_16px_rgba(255,49,49,0.75)]'
                      : state === 'active'
                      ? 'bg-white border-[#FF3131] text-[#090909] shadow-[0_0_16px_rgba(255,255,255,0.55)] scale-110'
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
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-[1.5px] flex items-center justify-center text-[10px] font-mono font-bold transition-colors duration-200 ${indicatorClass}`}
                    >
                      {state === 'completed' ? (
                        <Check size={13} className="stroke-[3]" />
                      ) : state === 'failed' ? (
                        <X size={13} className="stroke-[3]" />
                      ) : (
                        stage.code
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {errorPopup ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#FF3131]">
                      <AlertTriangle size={12} />
                      <span>
                        Stage 0{errorPopup.failedStage} · Failed
                      </span>
                    </div>
                    <h2 className="font-display font-black text-[1.05rem] text-white leading-tight">
                      {errorPopup.title}
                    </h2>
                    <p className="text-[12px] leading-[1.55] text-[#A0A0A0]">
                      {errorPopup.detail}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setErrorPopup(null);
                      resetStages();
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
                    <p className="mt-1 text-[13px] font-semibold text-white">
                      {activeStageLabel}
                    </p>
                  </div>

                  {/* Compact Stage List */}
                  <div className="space-y-1.5 text-left pt-1 border-t border-white/[0.08]">
                    {ANALYSIS_STAGES.map((stage) => {
                      const state = stageStates[stage.id] || 'pending';
                      return (
                        <div
                          key={stage.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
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

      {/* ================= VIEW 2: REFINED ANALYSIS RESULTS ================= */}
      <div ref={resultsTopRef}>
        <AnimatePresence mode="wait">
          {report && summary && (
            <motion.div
              key={report.accountVerified.handle}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="px-4 pt-2 pb-10 space-y-4"
            >
              {/* 01 — COMPACT PERSONAL WELCOME (Auto-fit single-line clickable username, no overflow) */}
              <motion.section
                variants={sectionVariants}
                initial="hidden"
                animate="visible"
                className="rounded-[24px] px-5 pt-5 pb-4 bg-gradient-to-br from-white/[0.12] via-white/[0.06] to-[#FF3131]/[0.07] backdrop-blur-xl border border-white/[0.14]"
              >
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/65">
                  HI,
                </p>

                <a
                  href={report.accountVerified.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 block hover:text-[#FF3131] transition-colors"
                >
                  <AutoFitLine
                    textKey={report.accountVerified.handle}
                    maxFontPx={36}
                    minFontPx={12}
                    className="font-display font-black tracking-[-0.03em] text-white"
                  >
                    {report.accountVerified.handle}
                  </AutoFitLine>
                </a>

                <p className="mt-2 text-[13px] leading-[1.45] text-white/75">
                  Here is your Instagram analysis.
                </p>

                <div className="mt-3.5 pt-3 border-t border-white/[0.10] flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-white/55">
                  <span>SCROLL TO EXPLORE</span>
                  <ChevronDown size={13} className="text-[#FF3131]" />
                </div>
              </motion.section>

              {/* Compact Bio Snapshot (only when real bio text exists) */}
              {report.accountVerified.bio && (
                <motion.section
                  variants={sectionVariants}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="rounded-2xl bg-[#151515] border border-white/[0.08] px-4 py-3"
                >
                  <p className="text-[12px] leading-[1.5] text-white/80 break-words">
                    {report.accountVerified.bio}
                  </p>
                </motion.section>
              )}

              {/* 03 — PROFILE SCORE WITH REFERENCE-STYLE VERTICAL ROUNDED COLUMN CHART */}
              <motion.section
                variants={sectionVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.12 }}
                className="rounded-[24px] bg-[#151515] border border-white/[0.10] p-4 space-y-4"
              >
                {/* Prominent Overall Score Focus */}
                <div className="flex items-end justify-between gap-3 pb-3 border-b border-white/[0.08]">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A0A0A0]">
                      PROFILE SCORE
                    </div>
                    <div className="mt-0.5 text-[12px] font-display font-black uppercase tracking-tight text-white leading-snug [overflow-wrap:anywhere]">
                      {report.frameScore.scoreStatus}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-0.5 shrink-0 tabular-nums font-display font-black">
                    <span className="text-[2.15rem] leading-none text-[#FF3131]">
                      {summary.overallScore10.toFixed(1)}
                    </span>
                    <span className="text-[13px] text-[#A0A0A0] leading-none">/10</span>
                  </div>
                </div>

                {/* Reference-Inspired Vertical Rounded Capsule Column Chart */}
                <div className="grid grid-cols-5 gap-2 items-end">
                  {summary.categories.map((cat, idx) => {
                    const fillPercent = Math.max(10, Math.min(100, cat.score10 * 10));
                    return (
                      <div
                        key={cat.key}
                        className="relative h-[132px] rounded-[14px] bg-white/[0.03] border border-white/[0.08] overflow-hidden flex flex-col justify-end"
                      >
                        {/* Score label centered near top of capsule */}
                        <div className="absolute top-2 left-0 right-0 text-center font-mono text-[10.5px] font-bold text-white/85 tabular-nums z-10">
                          {cat.score10.toFixed(1)}
                        </div>

                        {/* Animated bottom-rising rounded bar */}
                        <motion.div
                          initial={{ height: '0%' }}
                          whileInView={{ height: `${Math.round(fillPercent * 0.72)}%` }}
                          viewport={{ once: true, amount: 0.15 }}
                          transition={{
                            duration: 0.65,
                            delay: idx * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="w-full rounded-t-[13px]"
                          style={{ backgroundColor: cat.color }}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Single Compact Legend Grid Directly Below Columns */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-0.5">
                  {summary.categories.map((cat) => (
                    <div
                      key={cat.key}
                      className="flex items-center gap-1.5 text-[10.5px] text-[#A0A0A0] min-w-0"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.label}</span>
                    </div>
                  ))}
                </div>
              </motion.section>

              {/* 04 — WHAT'S WORKING (Dark cards with subtle #ff3131 border & soft glow) */}
              <motion.section
                variants={sectionVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.12 }}
                className="space-y-2.5"
              >
                <h3 className="px-1 text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#A0A0A0]">
                  WHAT'S WORKING
                </h3>

                <div className="space-y-2">
                  {summary.strengths.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#111111] border border-[#FF3131]/25 p-3.5 shadow-[0_0_20px_-12px_rgba(255,49,49,0.4)] space-y-1"
                    >
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[#FF3131] shrink-0" />
                        <h4 className="text-[11px] font-display font-black uppercase tracking-wider text-white">
                          {item.heading}
                        </h4>
                      </div>
                      <p className="text-[12.5px] font-medium text-white/90 leading-snug">
                        {item.finding}
                      </p>
                      <p className="text-[11.5px] text-[#A0A0A0] leading-[1.45]">
                        {item.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.section>

              {/* 05 — VULNERABILITIES (Compact cards, slightly smaller typography, restrained red accents) */}
              <motion.section
                variants={sectionVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.12 }}
                className="space-y-2.5"
              >
                <h3 className="px-1 text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#FF3131]">
                  VULNERABILITIES
                </h3>

                <div className="space-y-2">
                  {report.growthOpportunities.length > 0 ? (
                    report.growthOpportunities.map((opp) => (
                      <div
                        key={opp.priority}
                        className="rounded-xl bg-[#141414] border border-[#FF3131]/20 px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[9px] font-mono uppercase tracking-[0.14em]">
                          <span className="text-[#A0A0A0] truncate">
                            0{opp.priority} · {opp.category}
                          </span>
                          {opp.priorityLevel && (
                            <span className="text-[#FF3131] font-bold shrink-0">
                              {opp.priorityLevel}
                            </span>
                          )}
                        </div>

                        <h4 className="text-[12px] font-display font-black uppercase tracking-tight text-white leading-snug">
                          {opp.title}
                        </h4>

                        <p className="text-[11.5px] leading-[1.42] text-white/80">
                          {opp.observation || opp.diagnosis}
                        </p>

                        {(opp.opportunity || opp.whyItMatters) && (
                          <p className="text-[11px] leading-[1.4] text-[#A0A0A0] pt-1 border-t border-white/[0.06]">
                            {opp.opportunity || opp.whyItMatters}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl bg-[#141414] border border-white/[0.10] px-3.5 py-3 text-[12px] text-[#A0A0A0]">
                      No critical vulnerabilities detected from verified signals.
                    </div>
                  )}
                </div>
              </motion.section>

              {/* 06 — COMPACT FINAL ACCOUNT SUMMARY (replaces Final Verdict) */}
              <motion.section
                variants={sectionVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.12 }}
                className="rounded-[24px] bg-[#151515] border border-white/[0.12] px-5 py-5 text-center space-y-4"
              >
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#A0A0A0]">
                    YOUR ACCOUNT
                  </div>
                  <AutoFitLine
                    textKey={`summary-${report.accountVerified.handle}`}
                    maxFontPx={28}
                    minFontPx={12}
                    className="font-display font-black text-white"
                  >
                    {report.accountVerified.handle}
                  </AutoFitLine>
                </div>

                <div className="py-1">
                  <div className="font-display font-black text-[2.85rem] leading-none text-[#FF3131] tabular-nums">
                    {summary.overallScore10.toFixed(1)}
                    <span className="text-[1.15rem] text-[#A0A0A0] font-bold ml-0.5">
                      /10
                    </span>
                  </div>
                  <div className="mt-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/75">
                    PROFILE SCORE
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleCaptureReport}
                    disabled={isCapturing}
                    className="w-full h-12 rounded-xl bg-[#FF3131] hover:bg-[#e42929] active:scale-[0.99] disabled:opacity-65 text-white font-display font-black text-[12px] uppercase tracking-[0.1em] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {isCapturing ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>GENERATING REPORT...</span>
                      </>
                    ) : (
                      <>
                        <Camera size={15} />
                        <span>CAPTURE MY REPORT</span>
                      </>
                    )}
                  </button>

                  {captureError && (
                    <p className="text-[11.5px] text-[#FF795E]">{captureError}</p>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/services"
                      className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] border border-white/[0.12] text-white text-[11px] font-display font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <span>SERVICES</span>
                      <ArrowUpRight size={13} />
                    </Link>
                    <Link
                      to="/contact"
                      className="h-10 rounded-xl bg-white hover:bg-white/90 text-[#090909] text-[11px] font-display font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <span>LET'S TALK</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCaptureResult(null);
                      onResetReport();
                    }}
                    className="w-full pt-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#A0A0A0] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Analyse another profile</span>
                  </button>
                </div>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ================= CAPTURE REPORT PREVIEW & SAVE MODAL ================= */}
      <AnimatePresence>
        {captureResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-md flex flex-col p-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#FF3131]">
                  Frame.AI Report
                </div>
                <div className="text-[14px] font-display font-black text-white truncate">
                  {report?.accountVerified.handle}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCaptureResult(null);
                  setManualSaveMessage(null);
                }}
                aria-label="Close report preview"
                className="w-10 h-10 rounded-full bg-[#151515] border border-white/[0.15] text-white inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-[#151515] border border-white/[0.12] p-3 flex items-start justify-center">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={`Frame.AI report for ${report?.accountVerified.handle || 'profile'}`}
                  className="w-full max-w-[420px] h-auto rounded-xl select-auto"
                />
              ) : (
                <div className="py-12 text-[13px] text-[#A0A0A0]">
                  Preview unavailable. Try regenerating the report.
                </div>
              )}
            </div>

            {manualSaveMessage && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-[#151515] border border-[#FF3131]/35 text-[11.5px] text-white/90 text-center leading-snug">
                {manualSaveMessage}
              </div>
            )}

            <div className="pt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleSaveImage}
                className="col-span-2 h-12 rounded-xl bg-[#FF3131] hover:bg-[#e42929] text-white font-display font-black text-[12px] uppercase tracking-[0.08em] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download size={16} />
                <span>SAVE IMAGE</span>
              </button>

              <button
                type="button"
                onClick={handleShareImage}
                className="h-12 rounded-xl bg-[#151515] hover:bg-white/[0.10] border border-white/[0.15] text-white font-display font-black text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 size={15} />
                <span>SHARE</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Glowy Tick Notification Popup: Report Saved to Device Gallery */}
      <AnimatePresence>
        {savedPopupVisible && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSavedPopupVisible(false)}
            className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 8 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[300px] rounded-[26px] bg-[#151515] border border-emerald-400/40 px-6 py-6 text-center shadow-[0_0_40px_-10px_rgba(52,211,153,0.45),0_24px_60px_-20px_rgba(0,0,0,0.95)] space-y-3.5"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/60 flex items-center justify-center shadow-[0_0_28px_rgba(52,211,153,0.75),inset_0_0_14px_rgba(52,211,153,0.35)]">
                <Check size={32} className="text-emerald-300 stroke-[3] drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              </div>

              <div className="space-y-1">
                <h3 className="font-display font-black text-[1.05rem] text-white tracking-tight">
                  Report Saved
                </h3>
                <p className="text-[12.5px] leading-[1.5] text-white/80">
                  The report has been saved to your device gallery.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSavedPopupVisible(false)}
                className="w-full h-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-display font-black uppercase tracking-[0.12em] text-white cursor-pointer"
              >
                DONE
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-24 left-4 right-4 z-[95] mx-auto max-w-sm rounded-xl bg-[#151515] border border-white/[0.18] px-4 py-3 shadow-2xl flex items-center gap-2.5 text-[12.5px] font-medium text-white"
          >
            <Check size={15} className="text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
