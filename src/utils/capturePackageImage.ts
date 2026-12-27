import {
  BillingType,
  Currency,
  formatAmount,
} from '../data/servicesData';

export interface CapturedPackageItem {
  id: string;
  name: string;
  categoryTitle: string;
  billingType: BillingType;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isRange?: boolean;
  isVariable?: boolean;
  suffix?: string;
}

export interface CapturePackagePayload {
  items: CapturedPackageItem[];
  currency: Currency;
  monthlyTotal: number;
  oneTimeTotal: number;
  finalTotal: number;
  hasVariablePricing: boolean;
  referenceCode: string;
  generatedDate: string;
}

export interface CapturePackageResult {
  dataUrl: string;
  blob: Blob;
  filename: string;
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

export async function generatePackageQuotationImage(
  payload: CapturePackagePayload
): Promise<CapturePackageResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with available fonts
    }
  }

  // Group items by category while preserving order
  const groups = new Map<string, CapturedPackageItem[]>();
  for (const item of payload.items) {
    const existing = groups.get(item.categoryTitle) ?? [];
    existing.push(item);
    groups.set(item.categoryTitle, existing);
  }

  const width = 1200;
  const padX = 64;
  const contentW = width - padX * 2;
  const headerH = 220;
  const footerH = 104;

  // Calculate dynamic body height precisely
  let bodyH = 56; // top padding
  for (const [, groupItems] of groups) {
    bodyH += 44; // category title bar
    bodyH += groupItems.length * 76; // item rows
    bodyH += 26; // spacing after group
  }
  const summaryRows =
    1 + (payload.oneTimeTotal > 0 ? 1 : 0);
  const summaryCardH = 156 + summaryRows * 46 + (payload.hasVariablePricing ? 38 : 0);
  const totalHeight = headerH + bodyH + summaryCardH + 56 + footerH;

  const scale = 2; // crisp retina output
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image export canvas.');
  }

  ctx.scale(scale, scale);

  // Outer pure white sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalHeight);

  // Top dark obsidian brand header
  ctx.fillStyle = '#0B0B0B';
  ctx.fillRect(0, 0, width, headerH);

  // Brand orange top accent stripe (exact Frame2Byte #FF3131)
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, 0, width, 10);

  // F2B badge
  drawRoundedRect(ctx, padX, 46, 68, 36, 7);
  ctx.fillStyle = '#FF3131';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 18px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('F2B', padX + 34, 65);

  // FRAME2BYTE wordmark
  ctx.textAlign = 'left';
  ctx.font = '900 32px "Syne", "Plus Jakarta Sans", sans-serif';
  const frameText = 'FRAME';
  const numText = '2';
  const byteText = 'BYTE';
  const wordX = padX + 84;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(frameText, wordX, 65);
  const wFrame = ctx.measureText(frameText).width;
  ctx.fillStyle = '#FF3131';
  ctx.fillText(numText, wordX + wFrame, 65);
  const wNum = ctx.measureText(numText).width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(byteText, wordX + wFrame + wNum, 65);

  // Right meta block: Date + Reference
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '700 13px "Space Grotesk", monospace';
  ctx.fillText(`REF · ${payload.referenceCode}`, width - padX, 56);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.generatedDate, width - padX, 78);

  // F2B.MAKE heading
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FF3131';
  ctx.font = '700 14px "Space Grotesk", monospace';
  ctx.fillText('F2B.MAKE  ·  PACKAGE QUOTATION SUMMARY', padX, 128);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CUSTOM SERVICE PACKAGE', padX, 174);

  // Clean subtle orange separator line below header
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, headerH, width, 4);

  // Table body
  let cursorY = headerH + 46;

  // Column header strip
  ctx.fillStyle = '#737373';
  ctx.font = '700 12px "Space Grotesk", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SERVICE', padX, cursorY);
  ctx.textAlign = 'center';
  ctx.fillText('QTY × UNIT', width - padX - 280, cursorY);
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL', width - padX, cursorY);
  cursorY += 16;

  ctx.fillStyle = '#E5E5E5';
  ctx.fillRect(padX, cursorY, contentW, 1.5);
  cursorY += 28;

  for (const [categoryTitle, groupItems] of groups) {
    // Category kicker
    ctx.fillStyle = '#FF3131';
    ctx.fillRect(padX, cursorY - 9, 4, 18);
    ctx.fillStyle = '#0B0B0B';
    ctx.font = '800 14px "Syne", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(categoryTitle.toUpperCase(), padX + 14, cursorY);
    cursorY += 28;

    for (const item of groupItems) {
      // Soft light-neutral row card
      drawRoundedRect(ctx, padX, cursorY - 12, contentW, 64, 12);
      ctx.fillStyle = '#F7F7F5';
      ctx.fill();
      ctx.strokeStyle = 'rgba(11,11,11,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Service title
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0B0B0B';
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(item.name, padX + 22, cursorY + 12);

      // Subtle billing type subline
      const billingLabel =
        item.billingType === 'one-time' ? 'One-time charge' : 'Monthly recurring';
      const variableHint = item.isRange
        ? ' · Base estimate (range)'
        : item.isVariable
        ? ' · Starting rate'
        : '';
      ctx.fillStyle = item.billingType === 'one-time' ? '#FF3131' : '#666666';
      ctx.font = '700 12px "Space Grotesk", monospace';
      ctx.fillText(
        `${billingLabel.toUpperCase()}${variableHint.toUpperCase()}`,
        padX + 22,
        cursorY + 34
      );

      // Qty × Unit price
      ctx.textAlign = 'center';
      ctx.fillStyle = '#404040';
      ctx.font = '600 17px "Space Grotesk", monospace';
      ctx.fillText(
        `${item.quantity} × ${formatAmount(item.unitPrice, payload.currency)}`,
        width - padX - 280,
        cursorY + 21
      );

      // Individual line total
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0B0B0B';
      ctx.font = '800 21px "Space Grotesk", monospace';
      ctx.fillText(
        formatAmount(item.lineTotal, payload.currency),
        width - padX - 22,
        cursorY + 21
      );

      cursorY += 76;
    }

    cursorY += 20;
  }

  // Summary dark card
  const sumY = cursorY + 6;
  drawRoundedRect(ctx, padX, sumY, contentW, summaryCardH, 20);
  ctx.fillStyle = '#0B0B0B';
  ctx.fill();

  // Top orange accent inside summary card
  drawRoundedRect(ctx, padX + 36, sumY + 28, 56, 4, 2);
  ctx.fillStyle = '#FF3131';
  ctx.fill();

  let rowY = sumY + 66;

  // Monthly recurring subtotal
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Monthly Recurring Subtotal', padX + 36, rowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "Space Grotesk", monospace';
  ctx.fillText(
    `${formatAmount(payload.monthlyTotal, payload.currency)} / mo`,
    width - padX - 36,
    rowY
  );
  rowY += 46;

  // One-time charges (only shown separately when applicable)
  if (payload.oneTimeTotal > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF3131';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('One-Time Charges (Identity / Setup)', padX + 36, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "Space Grotesk", monospace';
    ctx.fillText(
      formatAmount(payload.oneTimeTotal, payload.currency),
      width - padX - 36,
      rowY
    );
    rowY += 46;
  }

  // Divider inside summary card
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(padX + 36, rowY - 14, contentW - 72, 1.5);
  rowY += 26;

  // Final estimated amount
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 22px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('FINAL ESTIMATED TOTAL', padX + 36, rowY + 4);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FF3131';
  ctx.font = '900 42px "Space Grotesk", monospace';
  ctx.fillText(
    formatAmount(payload.finalTotal, payload.currency),
    width - padX - 36,
    rowY + 4
  );

  if (payload.hasVariablePricing) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      '* Estimate includes starting-rate or range-based deliverables. Final quote confirmed after brief review.',
      padX + 36,
      rowY + 48
    );
  }

  // Footer band
  const footerY = totalHeight - footerH;
  ctx.fillStyle = '#E5E5E5';
  ctx.fillRect(padX, footerY, contentW, 1);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0B0B0B';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('frame2bytestudio@gmail.com', padX, footerY + 42);
  ctx.fillStyle = '#666666';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Frame2Byte Studio  ·  Mumbai, India', padX, footerY + 66);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#666666';
  ctx.font = '700 12px "Space Grotesk", monospace';
  ctx.fillText('ESTIMATE VALID FOR 14 DAYS', width - padX, footerY + 54);

  // Export PNG Blob + Data URL
  return canvasToPackageResult(canvas, payload.referenceCode, 'desktop');
}

function groupItemsByCategory(
  items: CapturedPackageItem[]
): Map<string, CapturedPackageItem[]> {
  const groups = new Map<string, CapturedPackageItem[]>();
  for (const item of items) {
    const existing = groups.get(item.categoryTitle) ?? [];
    existing.push(item);
    groups.set(item.categoryTitle, existing);
  }
  return groups;
}

async function canvasToPackageResult(
  canvas: HTMLCanvasElement,
  referenceCode: string,
  variant: 'desktop' | 'mobile'
): Promise<CapturePackageResult> {
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to generate PNG image.'));
      },
      'image/png',
      1.0
    );
  });

  const slug = referenceCode.toLowerCase();
  const suffix = variant === 'mobile' ? '-mobile' : '';
  return {
    dataUrl,
    blob,
    filename: `frame2byte-package-${slug}${suffix}.png`,
  };
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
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

/**
 * Dedicated 9:16 portrait quotation image for mobile F2B.Make.
 * Uses minimum 1080×1920 (exact 9:16) and expands vertically when many
 * services are selected so no item is clipped or shrunk to unreadability.
 */
export async function generateMobilePackageQuotationImage(
  payload: CapturePackagePayload
): Promise<CapturePackageResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with available fonts
    }
  }

  const groups = groupItemsByCategory(payload.items);

  const width = 1080;
  const minHeight = 1920; // exact 9:16 portrait ratio
  const padX = 68;
  const contentW = width - padX * 2;
  const headerH = 310;
  const footerH = 128;

  // Dynamic body height calculation
  let listHeight = 0;
  for (const [, groupItems] of groups) {
    listHeight += 54; // category header
    listHeight += groupItems.length * 116; // comfortable portrait item rows
    listHeight += 36; // space between categories
  }

  const summaryCardH =
    256 + (payload.oneTimeTotal > 0 ? 58 : 0) + (payload.hasVariablePricing ? 48 : 0);

  const requiredHeight = headerH + 64 + listHeight + 28 + summaryCardH + 56 + footerH;
  const totalHeight = Math.max(minHeight, requiredHeight);

  // Use 1.5x scale (1620x2880 min) to stay crisp while well within mobile canvas limits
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
    throw new Error('Could not initialize portrait image export canvas.');
  }
  ctx.scale(safeScale, safeScale);

  // Crisp white sheet background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalHeight);

  // Top dark obsidian brand header
  ctx.fillStyle = '#0B0B0B';
  ctx.fillRect(0, 0, width, headerH);

  // Frame2Byte orange top bar
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, 0, width, 14);

  // Top brand row: F2B badge + wordmark
  drawRoundedRect(ctx, padX, 58, 76, 40, 8);
  ctx.fillStyle = '#FF3131';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 20px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F2B', padX + 38, 79);

  ctx.textAlign = 'left';
  ctx.font = '900 32px "Syne", "Plus Jakarta Sans", sans-serif';
  const wordX = padX + 94;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FRAME', wordX, 79);
  const wFrame = ctx.measureText('FRAME').width;
  ctx.fillStyle = '#FF3131';
  ctx.fillText('2', wordX + wFrame, 79);
  const wTwo = ctx.measureText('2').width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('BYTE', wordX + wFrame + wTwo, 79);

  // Right date/ref meta
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.font = '700 17px "Space Grotesk", monospace';
  ctx.fillText(payload.referenceCode, width - padX, 68);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.generatedDate, width - padX, 94);

  // F2B.Make hero heading inside header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FF3131';
  ctx.font = '700 20px "Space Grotesk", monospace';
  ctx.fillText('F2B.MAKE  ·  PACKAGE ESTIMATE', padX, 166);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 62px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('YOUR PACKAGE', padX, 232);

  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  const totalServices = payload.items.length;
  const totalUnits = payload.items.reduce((sum, i) => sum + i.quantity, 0);
  ctx.fillText(
    `${totalServices} ${totalServices === 1 ? 'service' : 'services'}  ·  ${totalUnits} ${
      totalUnits === 1 ? 'unit' : 'units'
    }  ·  ${payload.currency}`,
    padX,
    276
  );

  // Orange bottom divider on header
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, headerH, width, 6);

  // Body content: grouped categories & service cards
  let cursorY = headerH + 64;

  for (const [categoryTitle, groupItems] of groups) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF3131';
    ctx.font = '800 20px "Space Grotesk", monospace';
    ctx.fillText(categoryTitle.toUpperCase(), padX, cursorY);
    cursorY += 20;

    ctx.fillStyle = 'rgba(11,11,11,0.12)';
    ctx.fillRect(padX, cursorY, contentW, 2);
    cursorY += 24;

    for (const item of groupItems) {
      drawRoundedRect(ctx, padX, cursorY, contentW, 98, 18);
      ctx.fillStyle = '#F7F7F5';
      ctx.fill();
      ctx.strokeStyle = 'rgba(11,11,11,0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Service name (top-left)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0B0B0B';
      ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
      drawTruncatedText(ctx, item.name, padX + 28, cursorY + 34, contentW - 260);

      // Quantity × Unit Price + billing type (bottom-left)
      const billingTag = item.billingType === 'one-time' ? '  ·  One-time' : '';
      const rangeTag = item.isRange ? ' (est.)' : item.isVariable ? '+' : '';
      ctx.fillStyle = item.billingType === 'one-time' ? '#FF3131' : '#5E5E5E';
      ctx.font = '600 21px "Space Grotesk", monospace';
      ctx.fillText(
        `${item.quantity} × ${formatAmount(item.unitPrice, payload.currency)}${rangeTag}${billingTag}`,
        padX + 28,
        cursorY + 69
      );

      // Line total (right-aligned)
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0B0B0B';
      ctx.font = '800 30px "Space Grotesk", monospace';
      ctx.fillText(
        formatAmount(item.lineTotal, payload.currency),
        width - padX - 28,
        cursorY + 51
      );

      cursorY += 116;
    }

    cursorY += 36;
  }

  // Anchor summary card nicely toward the bottom when there's spare 9:16 space
  const bottomSummaryY = totalHeight - footerH - 52 - summaryCardH;
  const sumY = Math.max(cursorY + 12, bottomSummaryY);

  drawRoundedRect(ctx, padX, sumY, contentW, summaryCardH, 28);
  ctx.fillStyle = '#0B0B0B';
  ctx.fill();

  // Accent bar inside summary card
  drawRoundedRect(ctx, padX + 44, sumY + 38, 72, 6, 3);
  ctx.fillStyle = '#FF3131';
  ctx.fill();

  let rowY = sumY + 94;

  // Monthly Subtotal
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.74)';
  ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Monthly Subtotal', padX + 44, rowY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 29px "Space Grotesk", monospace';
  ctx.fillText(
    `${formatAmount(payload.monthlyTotal, payload.currency)}`,
    width - padX - 44,
    rowY
  );
  rowY += 58;

  // One-Time Charges (explicitly separated)
  if (payload.oneTimeTotal > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF3131';
    ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('One-time Charges', padX + 44, rowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 29px "Space Grotesk", monospace';
    ctx.fillText(
      formatAmount(payload.oneTimeTotal, payload.currency),
      width - padX - 44,
      rowY
    );
    rowY += 58;
  }

  // Divider inside summary card
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(padX + 44, rowY - 18, contentW - 88, 2);
  rowY += 38;

  // Estimated Total
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 24px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ESTIMATED TOTAL', padX + 44, rowY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FF3131';
  ctx.font = '900 50px "Space Grotesk", monospace';
  ctx.fillText(
    formatAmount(payload.finalTotal, payload.currency),
    width - padX - 44,
    rowY
  );

  if (payload.hasVariablePricing) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.56)';
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      '* Includes starting-rate or range-based deliverables.',
      padX + 44,
      rowY + 52
    );
  }

  // Footer band
  const footerY = totalHeight - footerH;
  ctx.fillStyle = 'rgba(11,11,11,0.12)';
  ctx.fillRect(padX, footerY, contentW, 1.5);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0B0B0B';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('frame2bytestudio@gmail.com', padX, footerY + 52);

  ctx.fillStyle = '#6B6B6B';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Frame2Byte Studio  ·  @frame2bytestudio', padX, footerY + 86);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6B6B6B';
  ctx.font = '700 15px "Space Grotesk", monospace';
  ctx.fillText('VALID 14 DAYS', width - padX, footerY + 69);

  return canvasToPackageResult(canvas, payload.referenceCode, 'mobile');
}

export function buildWhatsAppSummaryText(payload: CapturePackagePayload): string {
  const lines: string[] = [
    '*FRAME2BYTE — F2B.MAKE PACKAGE SUMMARY*',
    `Ref: ${payload.referenceCode} | ${payload.generatedDate}`,
    '',
  ];

  const monthly = payload.items.filter((i) => i.billingType === 'monthly');
  const oneTime = payload.items.filter((i) => i.billingType === 'one-time');

  if (monthly.length > 0) {
    lines.push('*Monthly Recurring Services:*');
    for (const item of monthly) {
      lines.push(
        `• ${item.name} (${item.quantity} × ${formatAmount(
          item.unitPrice,
          payload.currency
        )}) = ${formatAmount(item.lineTotal, payload.currency)}`
      );
    }
    lines.push(
      `Monthly Subtotal: ${formatAmount(payload.monthlyTotal, payload.currency)}/mo`
    );
    lines.push('');
  }

  if (oneTime.length > 0) {
    lines.push('*One-Time Charges:*');
    for (const item of oneTime) {
      lines.push(
        `• ${item.name} (${item.quantity} × ${formatAmount(
          item.unitPrice,
          payload.currency
        )}) = ${formatAmount(item.lineTotal, payload.currency)}`
      );
    }
    lines.push(
      `One-Time Subtotal: ${formatAmount(payload.oneTimeTotal, payload.currency)}`
    );
    lines.push('');
  }

  lines.push(
    `*Final Estimated Total: ${formatAmount(payload.finalTotal, payload.currency)}*`
  );
  if (payload.hasVariablePricing) {
    lines.push('_(Includes starting-rate / range-based deliverables)_');
  }
  lines.push('');
  lines.push('Frame2Byte Studio · frame2bytestudio@gmail.com');

  return lines.join('\n');
}
