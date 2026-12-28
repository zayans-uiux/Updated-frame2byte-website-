import { StructuredDiagnosticReport } from '../types/instagramAudit';
import { CapturePackageResult } from './capturePackageImage';

export interface FrameAiCategoryScore {
  key: string;
  label: string;
  score10: number;
  color: string;
  inOverallAverage: boolean;
}

export interface FrameAiStrengthCard {
  heading: string;
  finding: string;
  explanation: string;
}

export interface FrameAiReportSummary {
  profileIdentity10: number;
  contentStrategy10: number;
  reelPerformance10: number;
  brandPresentation10: number;
  consistency10: number;
  overallScore10: number;
  categories: FrameAiCategoryScore[];
  primaryCategories: FrameAiCategoryScore[];
  strongest: FrameAiCategoryScore;
  weakest: FrameAiCategoryScore;
  topRecommendation: {
    action: string;
    detail: string;
  };
  strengths: FrameAiStrengthCard[];
}

export function deriveFrameAiReportSummary(
  report: StructuredDiagnosticReport
): FrameAiReportSummary {
  const toTen = (val: number) => Math.round((val / 10) * 10) / 10;

  const profileIdentity10 =
    report.frameScore.profileIdentity10 ?? toTen(report.frameScore.profileIdentity);
  const contentStrategy10 =
    report.frameScore.contentStrategy10 ?? toTen(report.frameScore.contentStrategy);
  const reelPerformance10 =
    report.frameScore.reelPerformance10 ?? toTen(report.frameScore.reelPerformance);
  const brandPresentation10 =
    report.frameScore.brandPresentation10 ?? toTen(report.frameScore.brandPresentation);
  const consistency10 = toTen(report.frameScore.consistency);

  const overallScore10 =
    report.frameScore.overallScore10 ??
    Math.round(
      ((profileIdentity10 +
        contentStrategy10 +
        reelPerformance10 +
        brandPresentation10) /
        4) *
        10
    ) / 10;

  const categories: FrameAiCategoryScore[] = [
    {
      key: 'profileIdentity',
      label: 'Profile Identity',
      score10: profileIdentity10,
      color: '#FF3131',
      inOverallAverage: true,
    },
    {
      key: 'contentStrategy',
      label: 'Content Strategy',
      score10: contentStrategy10,
      color: '#FF795E',
      inOverallAverage: true,
    },
    {
      key: 'reelPerformance',
      label: 'Reel Performance',
      score10: reelPerformance10,
      color: '#FFB36B',
      inOverallAverage: true,
    },
    {
      key: 'brandPresentation',
      label: 'Brand Presentation',
      score10: brandPresentation10,
      color: '#D8D8D8',
      inOverallAverage: true,
    },
    {
      key: 'consistency',
      label: 'Consistency',
      score10: consistency10,
      color: '#A5A5A5',
      inOverallAverage: false,
    },
  ];

  const primaryCategories = categories.filter((c) => c.inOverallAverage);
  const strongest = [...primaryCategories].sort((a, b) => b.score10 - a.score10)[0];
  const weakest = [...primaryCategories].sort((a, b) => a.score10 - b.score10)[0];

  const firstStep = report.nextSteps?.[0];
  const firstOpp = report.growthOpportunities?.[0];
  const topRecommendation = firstStep
    ? { action: firstStep.action, detail: firstStep.detail }
    : firstOpp
    ? {
        action: firstOpp.whyItMatters || firstOpp.title,
        detail: firstOpp.opportunity || firstOpp.diagnosis,
      }
    : {
        action: 'Maintain Core Brand Cadence',
        detail:
          'Keep your strongest visual and positioning signals consistent across upcoming posts.',
      };

  const strengths: FrameAiStrengthCard[] = (report.whatsWorking || []).map((raw) => {
    const lower = raw.toLowerCase();
    if (lower.includes('handle anchor') || lower.includes('resolved')) {
      return {
        heading: 'Verified Handle',
        finding: raw,
        explanation:
          'Your Instagram handle is active and discoverable as a consistent public brand anchor.',
      };
    }
    if (lower.includes('external destination') || lower.includes('website')) {
      return {
        heading: 'Active Bio Gate',
        finding: raw,
        explanation:
          'Visitors have a clickable external destination to move directly from Instagram to action.',
      };
    }
    if (lower.includes('positioning') || lower.includes('identity copy')) {
      return {
        heading: 'Clear Positioning',
        finding: raw,
        explanation:
          'Your profile copy establishes immediate brand context for first-time profile visitors.',
      };
    }
    if (lower.includes('foundation') || lower.includes('acquisition')) {
      return {
        heading: 'Growth Foundation',
        finding: raw,
        explanation:
          'Your account provides a clean base ready to connect content directly to customer inquiries.',
      };
    }
    return {
      heading: 'Profile Signal',
      finding: raw,
      explanation: 'Detected directly from your public profile signals.',
    };
  });

  return {
    profileIdentity10,
    contentStrategy10,
    reelPerformance10,
    brandPresentation10,
    consistency10,
    overallScore10,
    categories,
    primaryCategories,
    strongest,
    weakest,
    topRecommendation,
    strengths,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTopRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (maxWidth <= 0) return;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(`${truncated.trimEnd()}…`, x, y);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines - 1) {
          const rest = words.slice(i).join(' ');
          let tail = rest;
          while (tail.length > 0 && ctx.measureText(`${tail}…`).width > maxWidth) {
            tail = tail.slice(0, -1);
          }
          lines.push(
            ctx.measureText(rest).width <= maxWidth ? rest : `${tail.trimEnd()}…`
          );
          return lines;
        }
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

async function ensureFontsReady() {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with available fallback fonts
    }
  }
}

/**
 * Generates a dark-themed Frame.AI mobile report PNG with:
 * - Compact welcome introduction (no F2B header clutter)
 * - 3-metric overview row (FOLLOWERS, POSTS, WEBSITE)
 * - Reference-style vertical rounded capsule column chart
 * - Dark What's Working cards with subtle #FF3131 border
 * - Compact Vulnerabilities cards
 * - Compact YOUR ACCOUNT summary card + Frame.AI & Frame2Byte branding
 */
export async function generateFrameAiReportImage(
  report: StructuredDiagnosticReport
): Promise<CapturePackageResult> {
  await ensureFontsReady();

  const summary = deriveFrameAiReportSummary(report);
  const cleanHandleSlug = (report.accountVerified.username || 'profile')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const width = 1080;
  const padX = 56;
  const contentW = width - padX * 2;
  const sectionGap = 28;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Could not initialize report export canvas.');
  }

  mCtx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  const strengthLayouts = summary.strengths.slice(0, 4).map((s) => {
    const lines = wrapTextLines(mCtx, s.finding, contentW - 76, 2);
    return { item: s, lines, height: 68 + lines.length * 30 };
  });

  mCtx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  const vulnerabilityLayouts = (report.growthOpportunities || []).slice(0, 3).map((opp) => {
    const diagLines = wrapTextLines(mCtx, opp.observation || opp.diagnosis, contentW - 76, 2);
    const noteText = opp.opportunity || '';
    const noteLines = noteText ? wrapTextLines(mCtx, noteText, contentW - 76, 2) : [];
    const height =
      90 + diagLines.length * 27 + (noteLines.length > 0 ? 14 + noteLines.length * 25 : 0);
    return { opp, diagLines, noteLines, height };
  });

  // Section heights
  const topBarH = 104;
  const welcomeCardH = 216;
  const chartCardH = 498;
  const strengthsBlockH =
    strengthLayouts.length > 0
      ? 46 +
        strengthLayouts.reduce((sum, l) => sum + l.height, 0) +
        (strengthLayouts.length - 1) * 14
      : 0;
  const vulnBlockH =
    vulnerabilityLayouts.length > 0
      ? 46 +
        vulnerabilityLayouts.reduce((sum, l) => sum + l.height, 0) +
        (vulnerabilityLayouts.length - 1) * 14
      : 0;
  const accountSummaryH = 250;
  const footerH = 102;

  const totalHeight =
    topBarH +
    welcomeCardH +
    sectionGap +
    chartCardH +
    (strengthsBlockH > 0 ? sectionGap + strengthsBlockH : 0) +
    (vulnBlockH > 0 ? sectionGap + vulnBlockH : 0) +
    sectionGap +
    accountSummaryH +
    40 +
    footerH;

  const maxCanvasPixels = 16000000;
  const desiredScale = 1.5;
  const safeScale =
    width * desiredScale * (totalHeight * desiredScale) > maxCanvasPixels
      ? Math.sqrt(maxCanvasPixels / (width * totalHeight))
      : desiredScale;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * safeScale);
  canvas.height = Math.round(totalHeight * safeScale);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize report export canvas.');
  }
  ctx.scale(safeScale, safeScale);

  // Main background (#090909)
  ctx.fillStyle = '#090909';
  ctx.fillRect(0, 0, width, totalHeight);

  // Restrained top-right accent glow
  const topGlow = ctx.createRadialGradient(width - 120, 80, 10, width - 120, 80, 380);
  topGlow.addColorStop(0, 'rgba(255, 49, 49, 0.14)');
  topGlow.addColorStop(1, 'rgba(9, 9, 9, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, 420);

  // Thin brand top bar
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, 0, width, 6);

  // Top header row: FRAME.AI + date
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 34px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FRAME', padX, 58);
  const wFrame = ctx.measureText('FRAME').width;
  ctx.fillStyle = '#FF3131';
  ctx.fillText('.AI', padX + wFrame, 58);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#A0A0A0';
  ctx.font = '700 16px "Space Grotesk", monospace';
  ctx.fillText(generatedDate.toUpperCase(), width - padX, 58);

  let cursorY = topBarH;

  // SECTION 01: Compact Frosted Welcome Card (NO score inside)
  drawRoundedRect(ctx, padX, cursorY, contentW, welcomeCardH, 28);
  const heroGrad = ctx.createLinearGradient(padX, cursorY, padX + contentW, cursorY + welcomeCardH);
  heroGrad.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
  heroGrad.addColorStop(1, 'rgba(255, 49, 49, 0.08)');
  ctx.fillStyle = heroGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '700 18px "Space Grotesk", monospace';
  ctx.fillText('HI,', padX + 40, cursorY + 52);

  // Measure-fit handle font so it stays completely on ONE line with zero ellipsis
  const maxHandleW = contentW - 80;
  let handleFontSize = 54;
  ctx.font = `900 ${handleFontSize}px "Syne", "Plus Jakarta Sans", sans-serif`;
  while (handleFontSize > 20 && ctx.measureText(report.accountVerified.handle).width > maxHandleW) {
    handleFontSize -= 2;
    ctx.font = `900 ${handleFontSize}px "Syne", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(report.accountVerified.handle, padX + 40, cursorY + 114);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Here is your Instagram analysis.', padX + 40, cursorY + 170);

  cursorY += welcomeCardH + sectionGap;

  // SECTION 03: Profile Score Card with Reference-Style Vertical Rounded Column Chart
  drawRoundedRect(ctx, padX, cursorY, contentW, chartCardH, 28);
  ctx.fillStyle = '#151515';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Header row inside chart card
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A0A0A0';
  ctx.font = '700 16px "Space Grotesk", monospace';
  ctx.fillText('PROFILE SCORE', padX + 40, cursorY + 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px "Syne", "Plus Jakarta Sans", sans-serif';
  drawTruncatedText(ctx, report.frameScore.scoreStatus, padX + 40, cursorY + 84, contentW - 280);

  ctx.textAlign = 'right';
  ctx.font = '700 26px "Space Grotesk", monospace';
  const denomText = '/10';
  const denomW = ctx.measureText(denomText).width;
  ctx.fillStyle = '#A0A0A0';
  ctx.fillText(denomText, width - padX - 40, cursorY + 76);

  ctx.font = '900 62px "Space Grotesk", monospace';
  ctx.fillStyle = '#FF3131';
  ctx.fillText(
    summary.overallScore10.toFixed(1),
    width - padX - 40 - denomW - 6,
    cursorY + 66
  );

  // Subtle divider
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(padX + 40, cursorY + 114, contentW - 80, 1.5);

  // Vertical Rounded Capsule Columns matching reference image
  const chartAreaX = padX + 40;
  const chartAreaY = cursorY + 140;
  const chartAreaW = contentW - 80;
  const colCount = summary.categories.length;
  const colGap = 18;
  const colW = (chartAreaW - colGap * (colCount - 1)) / colCount;
  const colH = 240;

  summary.categories.forEach((cat, idx) => {
    const cx = chartAreaX + idx * (colW + colGap);

    // Outer recessed capsule track
    drawRoundedRect(ctx, cx, chartAreaY, colW, colH, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Score centered near top of capsule
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '700 22px "Space Grotesk", monospace';
    ctx.fillText(cat.score10.toFixed(1), cx + colW / 2, chartAreaY + 34);

    // Filled rounded bar rising from bottom
    const pct = Math.max(0.1, Math.min(1, cat.score10 / 10));
    const fillH = Math.round(pct * (colH * 0.72));
    const fillY = chartAreaY + colH - fillH;

    ctx.save();
    drawRoundedRect(ctx, cx, chartAreaY, colW, colH, 22);
    ctx.clip();
    drawTopRoundedRect(ctx, cx, fillY, colW, fillH, 20);
    ctx.fillStyle = cat.color;
    ctx.fill();
    ctx.restore();
  });

  // Compact Legend Grid beneath columns (2 rows)
  const legendStartY = chartAreaY + colH + 34;
  const legendColW = chartAreaW / 3;
  summary.categories.forEach((cat, idx) => {
    const row = Math.floor(idx / 3);
    const col = idx % 3;
    const lx = chartAreaX + col * legendColW;
    const ly = legendStartY + row * 34;

    drawRoundedRect(ctx, lx, ly - 8, 16, 16, 4);
    ctx.fillStyle = cat.color;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#A0A0A0';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    drawTruncatedText(ctx, cat.label, lx + 26, ly, legendColW - 34);
  });

  cursorY += chartCardH + sectionGap;

  // SECTION 04: What's Working (dark surface with subtle #FF3131 border)
  if (strengthLayouts.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A0A0A0';
    ctx.font = '700 16px "Space Grotesk", monospace';
    ctx.fillText("WHAT'S WORKING", padX, cursorY + 14);
    cursorY += 38;

    strengthLayouts.forEach(({ item, lines, height }) => {
      drawRoundedRect(ctx, padX, cursorY, contentW, height, 20);
      ctx.fillStyle = '#111111';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,49,49,0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FF3131';
      ctx.font = '700 15px "Space Grotesk", monospace';
      ctx.fillText(item.heading.toUpperCase(), padX + 36, cursorY + 30);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, padX + 36, cursorY + 66 + lIdx * 30);
      });

      cursorY += height + 14;
    });

    cursorY += sectionGap - 14;
  }

  // SECTION 05: Vulnerabilities (compact dark cards)
  if (vulnerabilityLayouts.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF3131';
    ctx.font = '700 16px "Space Grotesk", monospace';
    ctx.fillText('VULNERABILITIES', padX, cursorY + 14);
    cursorY += 38;

    vulnerabilityLayouts.forEach(({ opp, diagLines, noteLines, height }) => {
      drawRoundedRect(ctx, padX, cursorY, contentW, height, 18);
      ctx.fillStyle = '#141414';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,49,49,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FF3131';
      ctx.font = '700 14px "Space Grotesk", monospace';
      ctx.fillText(
        `${opp.category.toUpperCase()}${opp.priorityLevel ? `  ·  ${opp.priorityLevel}` : ''}`,
        padX + 36,
        cursorY + 28
      );

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 22px "Syne", "Plus Jakarta Sans", sans-serif';
      drawTruncatedText(ctx, opp.title, padX + 36, cursorY + 58, contentW - 72);

      ctx.fillStyle = '#CFCFCF';
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      diagLines.forEach((line, lIdx) => {
        ctx.fillText(line, padX + 36, cursorY + 90 + lIdx * 27);
      });

      if (noteLines.length > 0) {
        const noteStartY = cursorY + 90 + diagLines.length * 27 + 10;
        ctx.fillStyle = '#A0A0A0';
        ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
        noteLines.forEach((line, lIdx) => {
          ctx.fillText(line, padX + 36, noteStartY + lIdx * 25);
        });
      }

      cursorY += height + 14;
    });

    cursorY += sectionGap - 14;
  }

  // SECTION 06: Compact Account Summary (replaces Final Verdict)
  drawRoundedRect(ctx, padX, cursorY, contentW, accountSummaryH, 26);
  ctx.fillStyle = '#151515';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#A0A0A0';
  ctx.font = '700 16px "Space Grotesk", monospace';
  ctx.fillText('YOUR ACCOUNT', width / 2, cursorY + 48);

  let summaryHandleSize = 40;
  ctx.font = `900 ${summaryHandleSize}px "Syne", "Plus Jakarta Sans", sans-serif`;
  while (summaryHandleSize > 18 && ctx.measureText(report.accountVerified.handle).width > maxHandleW) {
    summaryHandleSize -= 2;
    ctx.font = `900 ${summaryHandleSize}px "Syne", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(report.accountVerified.handle, width / 2, cursorY + 94);

  ctx.fillStyle = '#FF3131';
  ctx.font = '900 72px "Space Grotesk", monospace';
  ctx.fillText(`${summary.overallScore10.toFixed(1)}/10`, width / 2, cursorY + 166);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 15px "Space Grotesk", monospace';
  ctx.fillText('PROFILE SCORE', width / 2, cursorY + 216);

  // Footer Branding
  const footerY = totalHeight - footerH;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(padX, footerY, contentW, 1.5);

  ctx.textAlign = 'left';
  ctx.font = '900 24px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FRAME', padX, footerY + 44);
  const fW = ctx.measureText('FRAME').width;
  ctx.fillStyle = '#FF3131';
  ctx.fillText('2', padX + fW, footerY + 44);
  const twoW = ctx.measureText('2').width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('BYTE', padX + fW + twoW, footerY + 44);

  ctx.fillStyle = '#A0A0A0';
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('@frame2bytestudio  ·  frame2bytestudio@gmail.com', padX, footerY + 76);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#A0A0A0';
  ctx.font = '700 15px "Space Grotesk", monospace';
  ctx.fillText('POWERED BY FRAME.AI', width - padX, footerY + 58);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to generate report image.'));
      },
      'image/png',
      1.0
    );
  });

  let dataUrl = '';
  try {
    dataUrl = canvas.toDataURL('image/png', 1.0);
  } catch {
    dataUrl = '';
  }

  return {
    dataUrl,
    blob,
    filename: `frame-ai-report-${cleanHandleSlug}.png`,
  };
}
