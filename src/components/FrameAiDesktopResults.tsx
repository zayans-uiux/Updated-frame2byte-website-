import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Check,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  X,
  Download,
} from 'lucide-react';
import { StructuredDiagnosticReport, GrowthOpportunity } from '../types/instagramAudit';
import {
  deriveFrameAiReportSummary,
  generateFrameAiReportImage,
  FrameAiStrengthCard,
} from '../utils/captureFrameAiReport';
import {
  CapturePackageResult,
  downloadPackageImage,
} from '../utils/capturePackageImage';

interface FrameAiDesktopResultsProps {
  report: StructuredDiagnosticReport;
  onResetReport: () => void;
}

function AutoFitHeading({
  children,
  textKey,
  maxFontPx = 30,
  minFontPx = 15,
  className = '',
}: {
  children: React.ReactNode;
  textKey: string;
  maxFontPx?: number;
  minFontPx?: number;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [fontSize, setFontSize] = useState(maxFontPx);

  useEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    const fit = () => {
      const available = container.clientWidth;
      if (available <= 0) return;
      textEl.style.fontSize = `${maxFontPx}px`;
      const measured = textEl.scrollWidth;
      let nextSize = maxFontPx;
      if (measured > available && measured > 0) {
        nextSize = Math.max(minFontPx, Math.floor((available / measured) * maxFontPx * 0.98));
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
        className={`inline-block whitespace-nowrap leading-[1.06] ${className}`}
      >
        {children}
      </span>
    </div>
  );
}

const SHORT_LABELS: Record<string, string> = {
  profileIdentity: 'Identity',
  contentStrategy: 'Content',
  reelPerformance: 'Reels',
  brandPresentation: 'Brand',
  consistency: 'Consistency',
};

function getShortFixText(
  opp: GrowthOpportunity,
  index: number,
  nextSteps: StructuredDiagnosticReport['nextSteps']
): string {
  const matchedStep = nextSteps?.[index];
  const candidate =
    (opp.opportunity && opp.opportunity.trim()) ||
    (matchedStep?.detail && matchedStep.detail.trim()) ||
    (matchedStep?.action && matchedStep.action.trim()) ||
    (opp.diagnosis && opp.diagnosis.trim()) ||
    'Refine this signal to reduce visitor friction and lift conversions.';

  // Extract first crisp sentence when longer than ~110 chars
  const firstSentence = candidate.split(/(?<=[.!?])\s+/)[0]?.trim() || candidate;
  const concise = firstSentence.length >= 24 && firstSentence.length <= 125 ? firstSentence : candidate;
  if (concise.length <= 125) return concise;
  return `${concise.slice(0, 122).replace(/\s+\S*$/, '').trim()}…`;
}

function SegmentedPerformanceGauge({ score10 }: { score10: number }) {
  const totalTicks = 24;
  const clamped = Math.max(0, Math.min(10, score10));
  const activeTicks = Math.round((clamped / 10) * totalTicks);

  // Semicircle geometry inside a clean viewBox
  const cx = 150;
  const cy = 140;
  const innerR = 86;
  const outerR = 114;

  const ticks = Array.from({ length: totalTicks }, (_, i) => {
    // Left (180deg) -> Right (0deg)
    const ratio = i / (totalTicks - 1);
    const angleDeg = 180 - ratio * 180;
    const rad = (angleDeg * Math.PI) / 180;
    const x1 = cx + Math.cos(rad) * innerR;
    const y1 = cy - Math.sin(rad) * innerR;
    const x2 = cx + Math.cos(rad) * outerR;
    const y2 = cy - Math.sin(rad) * outerR;
    return { i, x1, y1, x2, y2, isFilled: i < activeTicks };
  });

  return (
    <div className="relative w-full max-w-[300px] mx-auto flex-1 min-h-0 flex items-center justify-center">
      <svg
        viewBox="0 0 300 162"
        className="w-full h-auto max-h-[185px] overflow-visible"
        role="img"
        aria-label={`Performance score ${clamped.toFixed(1)} out of 10`}
      >
        {ticks.map((tick) => (
          <motion.line
            key={tick.i}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            strokeLinecap="round"
            strokeWidth={7.5}
            initial={{ stroke: '#E5E7EB', opacity: 0.45 }}
            animate={{
              stroke: tick.isFilled ? '#FF3131' : '#E5E7EB',
              opacity: 1,
            }}
            transition={{
              duration: 0.25,
              delay: tick.isFilled ? tick.i * 0.025 : 0,
              ease: 'easeOut',
            }}
          />
        ))}
      </svg>

      {/* Center readout matching reference "432 point" aesthetic */}
      <div className="absolute inset-x-0 bottom-[10%] flex flex-col items-center justify-end pointer-events-none">
        <div className="flex items-baseline gap-1 font-display font-black tabular-nums leading-none">
          <span className="text-[2.75rem] xl:text-[3.25rem] tracking-tight text-[#0B0B0B]">
            {clamped.toFixed(1)}
          </span>
          <span className="text-sm xl:text-base font-mono font-bold text-black/45">
            /10
          </span>
        </div>
      </div>
    </div>
  );
}

export default function FrameAiDesktopResults({
  report,
  onResetReport,
}: FrameAiDesktopResultsProps) {
  const summary = deriveFrameAiReportSummary(report);
  const [selectedCatKey, setSelectedCatKey] = useState<string>(summary.strongest.key);
  const [detailModal, setDetailModal] = useState<
    | { type: 'vuln'; item: GrowthOpportunity }
    | { type: 'strength'; item: FrameAiStrengthCard }
    | null
  >(null);

  const [isCapturing, setIsCapturing] = useState(false);
  const [savedPopupVisible, setSavedPopupVisible] = useState(false);
  const [captureResult, setCaptureResult] = useState<CapturePackageResult | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCatKey(summary.strongest.key);
  }, [report.accountVerified.handle, summary.strongest.key]);

  useEffect(() => {
    if (!captureResult?.blob) {
      setPreviewObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(captureResult.blob);
    setPreviewObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [captureResult]);

  useEffect(() => {
    if (!savedPopupVisible) return;
    const timer = window.setTimeout(() => setSavedPopupVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, [savedPopupVisible]);

  const activeCategory =
    summary.categories.find((c) => c.key === selectedCatKey) || summary.strongest;

  const vulnerabilities = report.growthOpportunities || [];
  const strengths = summary.strengths.slice(0, 3);

  const handleCaptureReport = async () => {
    if (isCapturing) return;
    setIsCapturing(true);
    setCaptureError(null);
    try {
      const result = await generateFrameAiReportImage(report);
      const outcome = await downloadPackageImage(result);
      if (outcome.status === 'downloaded' || outcome.status === 'shared') {
        setCaptureResult(null);
        setSavedPopupVisible(true);
      } else {
        setCaptureResult(result);
      }
    } catch {
      setCaptureError('Could not generate the report image.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleDownloadFallback = async () => {
    if (!captureResult) return;
    const outcome = await downloadPackageImage(captureResult);
    if (outcome.status === 'downloaded' || outcome.status === 'shared') {
      setCaptureResult(null);
      setSavedPopupVisible(true);
    }
  };

  const avgLineBottomPct = Math.max(8, Math.min(92, (summary.overallScore10 / 10) * 100));

  return (
    <div className="hidden lg:flex flex-col h-[calc(100vh-76px)] w-full max-w-[1440px] mx-auto px-5 xl:px-8 py-3 gap-3 overflow-hidden select-none">
      {/* ================= TOP ROW: HELLO (USERNAME) + VULNERABILITIES ================= */}
      <div className="grid grid-cols-12 gap-3 shrink-0 min-h-[108px] max-h-[132px]">
        {/* TOP LEFT: White Bubble — Hello (@username) */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="col-span-5 bg-white text-[#0B0B0B] rounded-[24px] px-5 py-3.5 flex flex-col justify-between shadow-[0_10px_30px_-14px_rgba(0,0,0,0.65)] min-w-0"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-black/50 truncate">
              <span className="w-2 h-2 rounded-full bg-[#FF3131] shrink-0" />
              HELLO,
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={report.accountVerified.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open Instagram Profile"
                className="w-7 h-7 rounded-full bg-[#F3F4F6] hover:bg-[#0B0B0B] hover:text-white text-[#0B0B0B] inline-flex items-center justify-center transition-colors"
              >
                <ExternalLink size={12} />
              </a>
              <button
                type="button"
                onClick={onResetReport}
                className="h-7 px-3 rounded-full bg-[#0B0B0B] hover:bg-[#FF3131] text-white text-[10px] font-display font-black uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw size={11} />
                <span>New Audit</span>
              </button>
            </div>
          </div>

          <div className="min-w-0 my-0.5">
            <a
              href={report.accountVerified.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#FF3131] transition-colors"
            >
              <AutoFitHeading
                textKey={`desktop-hello-${report.accountVerified.handle}`}
                maxFontPx={30}
                minFontPx={15}
                className="font-display font-black tracking-[-0.035em] text-[#0B0B0B]"
              >
                {report.accountVerified.handle}
              </AutoFitHeading>
            </a>
          </div>

          <div className="flex items-center justify-between gap-2 min-w-0 text-[11px] font-medium text-black/60">
            <span className="truncate">
              {report.accountVerified.accountType ||
                report.accountVerified.businessCategory ||
                'Instagram Profile Audit'}
            </span>
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#FF3131]/10 text-[#FF3131] font-mono text-[9.5px] font-bold uppercase tracking-wider">
              Verified
            </span>
          </div>
        </motion.div>

        {/* TOP RIGHT: White Bubble — What's Working */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
          className="col-span-7 bg-white text-[#0B0B0B] rounded-[24px] px-5 py-3 flex flex-col justify-between shadow-[0_10px_30px_-14px_rgba(0,0,0,0.65)] min-w-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-full bg-[#FF3131]/12 text-[#FF3131] inline-flex items-center justify-center shrink-0">
                <CheckCircle2 size={13} className="stroke-[2.4]" />
              </span>
              <h2 className="font-display font-black text-[13px] tracking-tight uppercase text-[#0B0B0B]">
                What&apos;s Working
              </h2>
            </div>

            <span className="px-2.5 py-0.5 rounded-full bg-[#0B0B0B] text-white font-mono text-[9.5px] font-bold uppercase tracking-wider shrink-0">
              {strengths.length} {strengths.length === 1 ? 'Strength' : 'Strengths'}
            </span>
          </div>

          {strengths.length > 0 ? (
            <div
              className={`grid gap-2.5 mt-2 min-h-0 flex-1 ${
                strengths.length === 1
                  ? 'grid-cols-1'
                  : strengths.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
              }`}
            >
              {strengths.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setDetailModal({ type: 'strength', item })}
                  className="text-left rounded-2xl bg-[#F4F5F7] hover:bg-[#ECEEF2] border border-transparent hover:border-[#FF3131]/25 px-3 py-2 transition-colors flex flex-col justify-center gap-0.5 min-w-0 cursor-pointer overflow-hidden"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2 size={11} className="text-[#FF3131] shrink-0" />
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-black/55 truncate">
                      {item.heading}
                    </span>
                  </div>
                  <p className="font-sans text-[11px] font-normal leading-snug text-[#0B0B0B]/85 line-clamp-2">
                    {item.finding}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F4F5F7] px-3.5 py-2.5 text-xs font-medium text-black/60">
              Limited positive signals verified from public data.
            </div>
          )}
        </motion.div>
      </div>

      {/* ================= MAIN 3-COLUMN BENTO GRID ================= */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3">
        {/* LEFT COLUMN (col-span-3): White Bubble — Scrollable Vulnerabilities with short dynamic fixes */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="col-span-3 bg-white text-[#0B0B0B] rounded-[24px] p-4 xl:p-5 flex flex-col gap-2.5 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.65)] min-h-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-full bg-[#FF3131]/12 text-[#FF3131] inline-flex items-center justify-center shrink-0">
                <ShieldAlert size={13} className="stroke-[2.4]" />
              </span>
              <h2 className="font-display font-black text-[13.5px] tracking-tight text-[#0B0B0B] truncate">
                Vulnerabilities
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#FF3131] font-mono text-[10px] font-bold shrink-0">
              {vulnerabilities.length}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto bento-scroll pr-1 space-y-2.5">
            {vulnerabilities.length > 0 ? (
              vulnerabilities.map((opp, idx) => {
                const shortFix = getShortFixText(opp, idx, report.nextSteps);
                return (
                  <button
                    key={opp.priority}
                    type="button"
                    onClick={() => setDetailModal({ type: 'vuln', item: opp })}
                    className="w-full text-left rounded-2xl bg-[#F4F5F7] hover:bg-[#FEECEC] border border-transparent hover:border-[#FF3131]/30 p-3 transition-colors flex flex-col gap-1.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      <span className="font-mono text-[9px] font-bold uppercase text-black/45 truncate">
                        0{opp.priority} · {opp.category}
                      </span>
                      {opp.priorityLevel && (
                        <span
                          className={`text-[8px] font-mono font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                            opp.priorityLevel === 'CRITICAL'
                              ? 'bg-[#FF3131] text-white'
                              : 'bg-[#0B0B0B] text-white'
                          }`}
                        >
                          {opp.priorityLevel === 'CRITICAL' ? 'CRIT' : opp.priorityLevel}
                        </span>
                      )}
                    </div>

                    <div className="font-sans font-medium text-[12px] leading-snug text-[#0B0B0B] group-hover:text-[#FF3131] transition-colors">
                      {opp.title}
                    </div>

                    <div className="pt-1.5 border-t border-black/[0.07] text-[10.5px] leading-snug text-black/65">
                      <span className="font-mono font-bold text-[#FF3131] uppercase text-[9px] mr-1">
                        Fix:
                      </span>
                      <span className="font-normal">{shortFix}</span>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="rounded-2xl bg-[#F4F5F7] p-3 text-xs text-black/60">
                No critical vulnerabilities detected from verified signals.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-black/8 shrink-0">
            <span className="text-[9.5px] font-mono font-semibold uppercase text-black/45 truncate">
              Scroll · Tap for detail
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#0B0B0B] text-[9px] font-mono font-bold uppercase text-white shrink-0">
              Frame.AI
            </span>
          </div>
        </motion.div>

        {/* CENTER COLUMN (col-span-4): Stacked Performance Gauge + Capture Report */}
        <div className="col-span-4 flex flex-col gap-3 min-h-0">
          {/* Performance White Bubble (Semicircle Segmented Gauge out of 10) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="flex-[1.42] min-h-0 bg-white text-[#0B0B0B] rounded-[24px] p-4 xl:p-5 flex flex-col justify-between shadow-[0_10px_30px_-14px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <h2 className="font-display font-black text-[15px] tracking-tight text-[#0B0B0B]">
                Performance
              </h2>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10.5px] font-mono font-bold text-black/60">
                  {Math.round(summary.overallScore10 * 10)}%
                </span>
                <span className="w-6 h-6 rounded-full bg-[#0B0B0B] text-white inline-flex items-center justify-center">
                  <TrendingUp size={12} />
                </span>
              </div>
            </div>

            <SegmentedPerformanceGauge score10={summary.overallScore10} />

            {/* Status pill below gauge matching reference bottom pill */}
            <div className="shrink-0 flex items-center justify-center">
              <div className="w-full rounded-full bg-[#F4F5F7] px-3.5 py-2 flex items-center justify-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#FF3131]/15 text-[#FF3131] inline-flex items-center justify-center shrink-0">
                  <Sparkles size={11} />
                </span>
                <span className="text-[11px] font-semibold text-black/80 truncate">
                  {report.frameScore.scoreStatus}
                </span>
              </div>
            </div>
          </motion.div>

          {/* Bottom Center White Bubble: Capture Report Button Only */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="flex-[0.88] min-h-0 bg-white text-[#0B0B0B] rounded-[24px] p-4 xl:p-5 flex flex-col justify-between shadow-[0_10px_30px_-14px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <h3 className="font-display font-black text-[18px] xl:text-[21px] leading-[1.02] tracking-tight text-[#0B0B0B]">
                  Your Report
                </h3>
                <p className="text-[11px] font-medium text-black/55 mt-0.5 truncate">
                  Save PNG scorecard to device
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full border border-black/15 text-[9.5px] font-mono font-bold uppercase text-black/65 shrink-0">
                {summary.primaryCategories.length} Pillars
              </span>
            </div>

            {captureError && (
              <p className="text-[10.5px] font-semibold text-[#FF3131] truncate">
                {captureError}
              </p>
            )}

            <button
              type="button"
              onClick={handleCaptureReport}
              disabled={isCapturing}
              className="w-full h-11 rounded-full bg-[#FF3131] hover:bg-[#e12727] active:scale-[0.99] disabled:opacity-65 text-white font-display font-black text-[11px] xl:text-[12px] uppercase tracking-[0.08em] inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_6px_18px_-6px_rgba(255,49,49,0.75)] shrink-0"
            >
              {isCapturing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Camera size={14} />
                  <span>Capture Report</span>
                </>
              )}
            </button>
          </motion.div>
        </div>

        {/* RIGHT COLUMN (col-span-5): White Bubble — Analytics Capsule Bar Chart */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="col-span-5 bg-white text-[#0B0B0B] rounded-[24px] p-4 xl:p-5 flex flex-col justify-between gap-2.5 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.65)] min-h-0 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <h2 className="font-display font-black text-[15px] tracking-tight text-[#0B0B0B]">
              Analytics
            </h2>
            <span className="px-2.5 py-1 rounded-full bg-[#F4F5F7] text-[10px] font-mono font-bold uppercase text-black/65">
              Out of 10
            </span>
          </div>

          {/* Interactive Category Pill Tabs matching Healthsnap reference */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {summary.categories.map((cat) => {
              const isSelected = cat.key === activeCategory.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCatKey(cat.key)}
                  className={`px-3 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#0B0B0B] text-white'
                      : 'bg-[#F3F4F6] text-black/65 hover:bg-[#E5E7EB]'
                  }`}
                >
                  {SHORT_LABELS[cat.key] || cat.label}
                </button>
              );
            })}
          </div>

          {/* Inner Chart Surface */}
          <div className="flex-1 min-h-0 rounded-[20px] bg-[#FAFAFB] border border-black/[0.06] px-3.5 pt-3 pb-2.5 flex flex-col justify-between gap-2 overflow-hidden">
            {/* Active pillar label */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#FF3131] shrink-0" />
                <span className="font-display font-extrabold text-[12px] text-[#0B0B0B] truncate">
                  {activeCategory.label}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-black/[0.06] text-[9.5px] font-mono font-bold text-black/60 shrink-0 tabular-nums">
                  {activeCategory.score10.toFixed(1)}/10
                </span>
              </div>
              <span className="text-[9.5px] font-mono font-bold uppercase text-black/40 shrink-0">
                Avg {summary.overallScore10.toFixed(1)}
              </span>
            </div>

            {/* Vertical Rounded Capsule Chart with Y-axis + dashed avg line */}
            <div className="flex-1 min-h-0 flex gap-2 items-stretch pt-1">
              {/* Y-Axis Labels */}
              <div className="flex flex-col justify-between text-[9.5px] font-mono font-bold text-black/40 pb-5 pr-0.5 shrink-0 tabular-nums">
                <span>10</span>
                <span>7.5</span>
                <span>5</span>
                <span>2.5</span>
                <span>0</span>
              </div>

              {/* Bars Area */}
              <div className="relative flex-1 min-w-0 flex flex-col">
                <div className="relative flex-1 min-h-0 grid grid-cols-5 gap-2.5 items-end">
                  {/* Horizontal dashed average line + badge (just like reference "1800") */}
                  <div
                    aria-hidden="true"
                    style={{ bottom: `${avgLineBottomPct}%` }}
                    className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-black/30 z-10 flex justify-end"
                  >
                    <span className="-translate-y-1/2 px-1.5 py-0.5 rounded-md bg-[#0B0B0B] text-white font-mono text-[8.5px] font-bold leading-none tabular-nums">
                      {summary.overallScore10.toFixed(1)}
                    </span>
                  </div>

                  {summary.categories.map((cat, idx) => {
                    const isSelected = cat.key === activeCategory.key;
                    const heightPct = Math.max(12, Math.min(100, cat.score10 * 10));
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setSelectedCatKey(cat.key)}
                        className="relative h-full w-full flex flex-col items-center justify-end group cursor-pointer focus:outline-none"
                        title={`${cat.label}: ${cat.score10.toFixed(1)}/10`}
                      >
                        <motion.div
                          initial={{ height: '0%' }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{
                            duration: 0.55,
                            delay: idx * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`w-full max-w-[44px] rounded-full transition-all duration-200 ${
                            isSelected
                              ? 'bg-[#FF3131] shadow-[0_8px_20px_-6px_rgba(255,49,49,0.65)]'
                              : 'chart-hatched-bar group-hover:opacity-85'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* X-Axis Labels */}
                <div className="grid grid-cols-5 gap-2.5 pt-1.5 shrink-0">
                  {summary.categories.map((cat) => {
                    const isSelected = cat.key === activeCategory.key;
                    return (
                      <span
                        key={cat.key}
                        className={`text-center text-[9.5px] font-mono font-bold truncate ${
                          isSelected ? 'text-[#0B0B0B]' : 'text-black/45'
                        }`}
                      >
                        {SHORT_LABELS[cat.key] || cat.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3 Mini Metric Cards matching Protein / Fat / Carbs row */}
          <div className="grid grid-cols-3 gap-2 shrink-0">
            <div className="rounded-2xl bg-[#F4F5F7] px-3 py-2 min-w-0">
              <div className="text-[9px] font-mono font-bold uppercase text-black/45 truncate">
                Strongest
              </div>
              <div className="font-display font-black text-[13px] text-[#0B0B0B] truncate tabular-nums">
                {summary.strongest.score10.toFixed(1)}
                <span className="text-[10px] font-mono font-semibold text-black/45 ml-0.5">
                  /10
                </span>
              </div>
              <div className="text-[9.5px] font-medium text-black/60 truncate">
                {SHORT_LABELS[summary.strongest.key] || summary.strongest.label}
              </div>
            </div>

            <div className="rounded-2xl bg-[#F4F5F7] px-3 py-2 min-w-0">
              <div className="text-[9px] font-mono font-bold uppercase text-black/45 truncate">
                Focus Area
              </div>
              <div className="font-display font-black text-[13px] text-[#0B0B0B] truncate tabular-nums">
                {summary.weakest.score10.toFixed(1)}
                <span className="text-[10px] font-mono font-semibold text-black/45 ml-0.5">
                  /10
                </span>
              </div>
              <div className="text-[9.5px] font-medium text-black/60 truncate">
                {SHORT_LABELS[summary.weakest.key] || summary.weakest.label}
              </div>
            </div>

            <div className="rounded-2xl bg-[#0B0B0B] text-white px-3 py-2 min-w-0">
              <div className="text-[9px] font-mono font-bold uppercase text-white/55 truncate">
                Overall
              </div>
              <div className="font-display font-black text-[13px] text-[#FF3131] truncate tabular-nums">
                {summary.overallScore10.toFixed(1)}
                <span className="text-[10px] font-mono font-semibold text-white/50 ml-0.5">
                  /10
                </span>
              </div>
              <div className="text-[9.5px] font-medium text-white/75 truncate">
                4-Pillar Avg
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* ================= DETAIL POPUP (for full vulnerability / strength text) ================= */}
      <AnimatePresence>
        {detailModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailModal(null)}
            className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-[26px] bg-white text-[#0B0B0B] p-6 shadow-2xl space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#FF3131]">
                    {detailModal.type === 'vuln' ? (
                      <>
                        <AlertTriangle size={12} />
                        <span>
                          0{detailModal.item.priority} · {detailModal.item.category}
                          {detailModal.item.priorityLevel
                            ? ` · ${detailModal.item.priorityLevel}`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={12} />
                        <span>What&apos;s Working</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display font-black text-lg leading-tight text-[#0B0B0B]">
                    {detailModal.type === 'vuln'
                      ? detailModal.item.title
                      : detailModal.item.heading}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  aria-label="Close detail"
                  className="w-8 h-8 rounded-full bg-[#F3F4F6] hover:bg-[#0B0B0B] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              {detailModal.type === 'vuln' ? (
                <div className="space-y-2.5 text-[13px] leading-relaxed text-black/80">
                  <p>{detailModal.item.observation || detailModal.item.diagnosis}</p>
                  {detailModal.item.whyItMatters && (
                    <div className="rounded-2xl bg-[#F4F5F7] p-3">
                      <div className="text-[9.5px] font-mono font-bold uppercase text-black/50 mb-1">
                        Why It Matters
                      </div>
                      <p className="text-[12.5px] text-black/80">{detailModal.item.whyItMatters}</p>
                    </div>
                  )}
                  {(detailModal.item.opportunity || detailModal.item.diagnosis) && (
                    <div className="rounded-2xl bg-[#FEECEC] border border-[#FF3131]/20 p-3">
                      <div className="text-[9.5px] font-mono font-bold uppercase text-[#FF3131] mb-1">
                        Recommended Action
                      </div>
                      <p className="text-[12.5px] text-black/85">
                        {detailModal.item.opportunity || detailModal.item.diagnosis}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 text-[13px] leading-relaxed text-black/80">
                  <p className="font-medium text-[#0B0B0B]">{detailModal.item.finding}</p>
                  <p className="text-black/65">{detailModal.item.explanation}</p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= FALLBACK REPORT PREVIEW MODAL ================= */}
      <AnimatePresence>
        {captureResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] bg-black/85 backdrop-blur-md flex items-center justify-center p-6"
          >
            <div className="w-full max-w-[460px] rounded-[26px] bg-white text-[#0B0B0B] p-5 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-black text-base">Frame.AI Report Ready</h3>
                <button
                  type="button"
                  onClick={() => setCaptureResult(null)}
                  className="w-8 h-8 rounded-full bg-[#F3F4F6] inline-flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              {previewObjectUrl && (
                <div className="max-h-[60vh] overflow-y-auto rounded-2xl bg-[#090909] p-2">
                  <img
                    src={previewObjectUrl}
                    alt={`Frame.AI report for ${report.accountVerified.handle}`}
                    className="w-full h-auto rounded-xl"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={handleDownloadFallback}
                className="w-full h-11 rounded-full bg-[#FF3131] text-white font-display font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download size={15} />
                <span>Download PNG</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= GLOWY TICK SAVED POPUP (matching mobile) ================= */}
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
              className="w-full max-w-[310px] rounded-[26px] bg-[#151515] border border-emerald-400/40 px-6 py-6 text-center shadow-[0_0_40px_-10px_rgba(52,211,153,0.45),0_24px_60px_-20px_rgba(0,0,0,0.95)] space-y-3.5"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/60 flex items-center justify-center shadow-[0_0_28px_rgba(52,211,153,0.75),inset_0_0_14px_rgba(52,211,153,0.35)]">
                <Check size={32} className="text-emerald-300 stroke-[3] drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              </div>

              <div className="space-y-1">
                <h3 className="font-display font-black text-[1.05rem] text-white tracking-tight">
                  Report Saved
                </h3>
                <p className="text-[12.5px] leading-[1.5] text-white/80">
                  The report has been saved to your device.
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
    </div>
  );
}
