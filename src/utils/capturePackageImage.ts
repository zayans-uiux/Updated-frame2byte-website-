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

export interface ClientDetails {
  name?: string;
  instagramUsername?: string;
  email?: string;
  whatsappNumber?: string;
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
  clientDetails?: ClientDetails;
}

export interface CapturePackageResult {
  dataUrl: string;
  blob: Blob;
  filename: string;
}

interface NormalizedClientEntry {
  label: string;
  value: string;
}

function getNormalizedClientEntries(
  details?: ClientDetails
): NormalizedClientEntry[] {
  if (!details) return [];
  const entries: NormalizedClientEntry[] = [];

  const name = details.name?.trim();
  if (name) {
    entries.push({ label: 'NAME', value: name });
  }

  const rawIg = details.instagramUsername?.trim();
  if (rawIg) {
    const cleanIg = rawIg.replace(/^@+/, '').trim();
    if (cleanIg) {
      entries.push({ label: 'INSTAGRAM', value: `@${cleanIg}` });
    }
  }

  const email = details.email?.trim();
  if (email) {
    entries.push({ label: 'EMAIL', value: email });
  }

  const whatsapp = details.whatsappNumber?.trim();
  if (whatsapp) {
    entries.push({ label: 'WHATSAPP', value: whatsapp });
  }

  return entries;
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

async function ensureFontsReady() {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with available fonts
    }
  }
}

async function canvasToPackageResult(
  canvas: HTMLCanvasElement,
  referenceCode: string,
  variant: 'desktop' | 'mobile'
): Promise<CapturePackageResult> {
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

  // Always compute dataUrl from canvas for preview <img> reliability
  let dataUrl = '';
  try {
    dataUrl = canvas.toDataURL('image/png', 1.0);
  } catch {
    dataUrl = '';
  }

  const slug = referenceCode.toLowerCase();
  const suffix = variant === 'mobile' ? '-mobile' : '';
  return {
    dataUrl,
    blob,
    filename: `frame2byte-package-${slug}${suffix}.png`,
  };
}

/**
 * Desktop / Tablet package quotation image (1200px wide, crisp 2x export).
 * - <= 7 selected services: single-column one-service-per-line layout.
 * - > 7 selected services: compact two-services-per-row layout.
 * - Optional CLIENT DETAILS section placed between selected services and Estimated Total.
 */
export async function generatePackageQuotationImage(
  payload: CapturePackagePayload
): Promise<CapturePackageResult> {
  await ensureFontsReady();

  const groups = groupItemsByCategory(payload.items);
  const clientEntries = getNormalizedClientEntries(payload.clientDetails);
  const isTwoColumn = payload.items.length > 7;

  const width = 1200;
  const padX = 64;
  const contentW = width - padX * 2;
  const headerH = 220;
  const footerH = 104;
  const colGap = 20;
  const colW = (contentW - colGap) / 2;

  // Calculate dynamic body height precisely
  let bodyH = 46 + 16 + 28; // top padding + column header strip
  for (const [, groupItems] of groups) {
    bodyH += 28; // category title bar
    if (isTwoColumn) {
      const rows = Math.ceil(groupItems.length / 2);
      bodyH += rows * 78;
    } else {
      bodyH += groupItems.length * 76;
    }
    bodyH += 22; // spacing after group
  }

  // Client Details section height (only if at least one field is populated)
  const clientRows = clientEntries.length > 0 ? Math.ceil(clientEntries.length / 2) : 0;
  const clientSectionH =
    clientEntries.length > 0
      ? 24 + 34 + clientRows * 58 + 26 // divider + heading + field rows + bottom pad
      : 0;

  const summaryRows = 1 + (payload.oneTimeTotal > 0 ? 1 : 0);
  const summaryCardH = 156 + summaryRows * 46 + (payload.hasVariablePricing ? 38 : 0);
  const totalHeight = headerH + bodyH + clientSectionH + summaryCardH + 64 + footerH;

  // Guard canvas total pixel area so export remains reliable everywhere
  const maxCanvasPixels = 16000000;
  const desiredScale = 2;
  const safeScale =
    width * desiredScale * (totalHeight * desiredScale) > maxCanvasPixels
      ? Math.sqrt(maxCanvasPixels / (width * totalHeight))
      : desiredScale;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * safeScale);
  canvas.height = Math.round(totalHeight * safeScale);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image export canvas.');
  }

  ctx.scale(safeScale, safeScale);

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

  // F2B.MAKE heading ("Your Package" at top)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FF3131';
  ctx.font = '700 14px "Space Grotesk", monospace';
  ctx.fillText('F2B.MAKE  ·  PACKAGE QUOTATION SUMMARY', padX, 128);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('YOUR PACKAGE', padX, 174);

  // Clean orange separator line below header
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, headerH, width, 4);

  // Table body
  let cursorY = headerH + 46;

  // Column header strip
  ctx.fillStyle = '#737373';
  ctx.font = '700 12px "Space Grotesk", monospace';
  if (isTwoColumn) {
    ctx.textAlign = 'left';
    ctx.fillText('SERVICE', padX, cursorY);
    ctx.textAlign = 'right';
    ctx.fillText('TOTAL', padX + colW, cursorY);

    ctx.textAlign = 'left';
    ctx.fillText('SERVICE', padX + colW + colGap, cursorY);
    ctx.textAlign = 'right';
    ctx.fillText('TOTAL', width - padX, cursorY);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText('SERVICE', padX, cursorY);
    ctx.textAlign = 'center';
    ctx.fillText('QTY × UNIT', width - padX - 280, cursorY);
    ctx.textAlign = 'right';
    ctx.fillText('TOTAL', width - padX, cursorY);
  }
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

    if (isTwoColumn) {
      // Compact 2-services-per-row layout
      for (let i = 0; i < groupItems.length; i += 2) {
        const pair = groupItems.slice(i, i + 2);
        pair.forEach((item, colIdx) => {
          const cardX = padX + colIdx * (colW + colGap);
          const cardY = cursorY - 10;
          const cardH = 66;

          drawRoundedRect(ctx, cardX, cardY, colW, cardH, 12);
          ctx.fillStyle = '#F7F7F5';
          ctx.fill();
          ctx.strokeStyle = 'rgba(11,11,11,0.08)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Measure price first so title can never collide
          const priceText = formatAmount(item.lineTotal, payload.currency);
          ctx.font = '800 18px "Space Grotesk", monospace';
          const priceW = ctx.measureText(priceText).width;
          const textMaxW = colW - 36 - priceW - 14;

          // Service title
          ctx.textAlign = 'left';
          ctx.fillStyle = '#0B0B0B';
          ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
          drawTruncatedText(ctx, item.name, cardX + 18, cardY + 23, textMaxW);

          // Compact qty × unit + billing hint
          const billingTag = item.billingType === 'one-time' ? ' · One-time' : '';
          const rangeTag = item.isRange ? ' (est.)' : item.isVariable ? '+' : '';
          ctx.fillStyle = item.billingType === 'one-time' ? '#FF3131' : '#666666';
          ctx.font = '600 12px "Space Grotesk", monospace';
          drawTruncatedText(
            ctx,
            `${item.quantity} × ${formatAmount(item.unitPrice, payload.currency)}${rangeTag}${billingTag}`,
            cardX + 18,
            cardY + 46,
            textMaxW
          );

          // Line total
          ctx.textAlign = 'right';
          ctx.fillStyle = '#0B0B0B';
          ctx.font = '800 18px "Space Grotesk", monospace';
          ctx.fillText(priceText, cardX + colW - 18, cardY + 34);
        });

        cursorY += 78;
      }
    } else {
      // Existing 1-service-per-line layout (<= 7 services)
      for (const item of groupItems) {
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
        drawTruncatedText(ctx, item.name, padX + 22, cursorY + 12, contentW - 440);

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
    }

    cursorY += 22;
  }

  // Optional CLIENT DETAILS section between selected services and Estimated Total
  if (clientEntries.length > 0) {
    // Horizontal divider after selected services
    ctx.fillStyle = '#E5E5E5';
    ctx.fillRect(padX, cursorY, contentW, 1.5);
    cursorY += 24;

    // Heading
    ctx.fillStyle = '#FF3131';
    ctx.fillRect(padX, cursorY - 8, 4, 16);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0B0B0B';
    ctx.font = '800 13px "Space Grotesk", monospace';
    ctx.fillText('CLIENT DETAILS', padX + 14, cursorY);
    cursorY += 34;

    // Display only filled fields cleanly in a balanced 2-column grid
    for (let i = 0; i < clientEntries.length; i += 2) {
      const pair = clientEntries.slice(i, i + 2);
      const isSingle = pair.length === 1;
      pair.forEach((entry, colIdx) => {
        const boxW = isSingle ? contentW : colW;
        const boxX = padX + colIdx * (colW + colGap);
        drawRoundedRect(ctx, boxX, cursorY - 14, boxW, 48, 10);
        ctx.fillStyle = '#FAFAFA';
        ctx.fill();
        ctx.strokeStyle = 'rgba(11,11,11,0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#737373';
        ctx.font = '700 10.5px "Space Grotesk", monospace';
        ctx.fillText(entry.label, boxX + 16, cursorY + 1);

        ctx.fillStyle = '#0B0B0B';
        ctx.font = '700 15.5px "Plus Jakarta Sans", sans-serif';
        drawTruncatedText(ctx, entry.value, boxX + 16, cursorY + 21, boxW - 32);
      });
      cursorY += 58;
    }

    cursorY += 26;
  }

  // Summary dark card (Estimated Total footer card)
  const sumY = cursorY + 4;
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
  ctx.fillText('ESTIMATED TOTAL', padX + 36, rowY + 4);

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

  return canvasToPackageResult(canvas, payload.referenceCode, 'desktop');
}

/**
 * Dedicated portrait quotation image for mobile F2B.Make.
 * - <= 7 selected services: existing single-column one-service-per-line layout.
 * - > 7 selected services: compact two-services-per-row layout to avoid tall exports.
 * - Optional CLIENT DETAILS section placed between selected services and Estimated Total.
 * Uses minimum 1080×1920 (exact 9:16) and expands dynamically when needed.
 */
export async function generateMobilePackageQuotationImage(
  payload: CapturePackagePayload
): Promise<CapturePackageResult> {
  await ensureFontsReady();

  const groups = groupItemsByCategory(payload.items);
  const clientEntries = getNormalizedClientEntries(payload.clientDetails);
  const isTwoColumn = payload.items.length > 7;

  const width = 1080;
  const minHeight = 1920; // exact 9:16 portrait ratio
  const padX = 60;
  const contentW = width - padX * 2;
  const colGap = 18;
  const colW = (contentW - colGap) / 2;
  const headerH = 304;
  const footerH = 124;

  // Dynamic body height calculation
  let listHeight = 0;
  for (const [, groupItems] of groups) {
    listHeight += 52; // category header + divider
    if (isTwoColumn) {
      const rows = Math.ceil(groupItems.length / 2);
      listHeight += rows * 114;
    } else {
      listHeight += groupItems.length * 116;
    }
    listHeight += 30; // space between categories
  }

  // Optional client details section height
  const clientSectionH =
    clientEntries.length > 0
      ? 30 + 44 + clientEntries.length * 64 + 28
      : 0;

  const summaryCardH =
    256 + (payload.oneTimeTotal > 0 ? 58 : 0) + (payload.hasVariablePricing ? 48 : 0);

  const requiredHeight =
    headerH + 58 + listHeight + clientSectionH + 24 + summaryCardH + 52 + footerH;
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
  drawRoundedRect(ctx, padX, 56, 76, 40, 8);
  ctx.fillStyle = '#FF3131';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 20px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F2B', padX + 38, 77);

  ctx.textAlign = 'left';
  ctx.font = '900 32px "Syne", "Plus Jakarta Sans", sans-serif';
  const wordX = padX + 94;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FRAME', wordX, 77);
  const wFrame = ctx.measureText('FRAME').width;
  ctx.fillStyle = '#FF3131';
  ctx.fillText('2', wordX + wFrame, 77);
  const wTwo = ctx.measureText('2').width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('BYTE', wordX + wFrame + wTwo, 77);

  // Right date/ref meta
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.font = '700 17px "Space Grotesk", monospace';
  ctx.fillText(payload.referenceCode, width - padX, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.generatedDate, width - padX, 92);

  // F2B.Make hero heading inside header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FF3131';
  ctx.font = '700 20px "Space Grotesk", monospace';
  ctx.fillText('F2B.MAKE  ·  PACKAGE ESTIMATE', padX, 162);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 62px "Syne", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('YOUR PACKAGE', padX, 228);

  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  const totalServices = payload.items.length;
  const totalUnits = payload.items.reduce((sum, i) => sum + i.quantity, 0);
  ctx.fillText(
    `${totalServices} ${totalServices === 1 ? 'service' : 'services'}  ·  ${totalUnits} ${
      totalUnits === 1 ? 'unit' : 'units'
    }  ·  ${payload.currency}`,
    padX,
    270
  );

  // Orange bottom divider on header
  ctx.fillStyle = '#FF3131';
  ctx.fillRect(0, headerH, width, 6);

  // Body content: grouped categories & service cards
  let cursorY = headerH + 58;

  for (const [categoryTitle, groupItems] of groups) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF3131';
    ctx.font = '800 19px "Space Grotesk", monospace';
    ctx.fillText(categoryTitle.toUpperCase(), padX, cursorY);
    cursorY += 18;

    ctx.fillStyle = 'rgba(11,11,11,0.12)';
    ctx.fillRect(padX, cursorY, contentW, 2);
    cursorY += 22;

    if (isTwoColumn) {
      // Compact 2-services-per-row portrait layout (> 7 items)
      for (let i = 0; i < groupItems.length; i += 2) {
        const pair = groupItems.slice(i, i + 2);
        pair.forEach((item, colIdx) => {
          const cardX = padX + colIdx * (colW + colGap);
          const cardH = 98;

          drawRoundedRect(ctx, cardX, cursorY, colW, cardH, 16);
          ctx.fillStyle = '#F7F7F5';
          ctx.fill();
          ctx.strokeStyle = 'rgba(11,11,11,0.08)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Service name (full top line inside compact card)
          ctx.textAlign = 'left';
          ctx.fillStyle = '#0B0B0B';
          ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
          drawTruncatedText(ctx, item.name, cardX + 20, cursorY + 32, colW - 40);

          // Bottom row: Qty × Unit (left) + Line Total (right)
          const priceText = formatAmount(item.lineTotal, payload.currency);
          ctx.font = '800 22px "Space Grotesk", monospace';
          const priceW = ctx.measureText(priceText).width;
          const metaMaxW = colW - 40 - priceW - 12;

          const billingTag = item.billingType === 'one-time' ? ' · 1x' : '';
          const rangeTag = item.isRange ? ' (est.)' : item.isVariable ? '+' : '';
          ctx.fillStyle = item.billingType === 'one-time' ? '#FF3131' : '#5E5E5E';
          ctx.font = '600 17px "Space Grotesk", monospace';
          drawTruncatedText(
            ctx,
            `${item.quantity}×${formatAmount(item.unitPrice, payload.currency)}${rangeTag}${billingTag}`,
            cardX + 20,
            cursorY + 69,
            metaMaxW
          );

          ctx.textAlign = 'right';
          ctx.fillStyle = '#0B0B0B';
          ctx.font = '800 22px "Space Grotesk", monospace';
          ctx.fillText(priceText, cardX + colW - 20, cursorY + 69);
        });

        cursorY += 114;
      }
    } else {
      // Existing 1-service-per-line portrait layout (<= 7 items)
      for (const item of groupItems) {
        drawRoundedRect(ctx, padX, cursorY, contentW, 98, 18);
        ctx.fillStyle = '#F7F7F5';
        ctx.fill();
        ctx.strokeStyle = 'rgba(11,11,11,0.08)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Measure line total first to avoid overlap
        const priceText = formatAmount(item.lineTotal, payload.currency);
        ctx.font = '800 30px "Space Grotesk", monospace';
        const priceW = ctx.measureText(priceText).width;
        const leftMaxW = contentW - 56 - priceW - 20;

        // Service name (top-left)
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0B0B0B';
        ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
        drawTruncatedText(ctx, item.name, padX + 28, cursorY + 34, leftMaxW);

        // Quantity × Unit Price + billing type (bottom-left)
        const billingTag = item.billingType === 'one-time' ? '  ·  One-time' : '';
        const rangeTag = item.isRange ? ' (est.)' : item.isVariable ? '+' : '';
        ctx.fillStyle = item.billingType === 'one-time' ? '#FF3131' : '#5E5E5E';
        ctx.font = '600 21px "Space Grotesk", monospace';
        drawTruncatedText(
          ctx,
          `${item.quantity} × ${formatAmount(item.unitPrice, payload.currency)}${rangeTag}${billingTag}`,
          padX + 28,
          cursorY + 69,
          leftMaxW
        );

        // Line total (right-aligned)
        ctx.textAlign = 'right';
        ctx.fillStyle = '#0B0B0B';
        ctx.font = '800 30px "Space Grotesk", monospace';
        ctx.fillText(priceText, width - padX - 28, cursorY + 51);

        cursorY += 116;
      }
    }

    cursorY += 30;
  }

  // Anchor summary + optional client details toward bottom when spare 9:16 space exists
  const bottomSummaryY = totalHeight - footerH - 48 - summaryCardH;
  const bottomBlockTop = bottomSummaryY - clientSectionH - (clientSectionH > 0 ? 16 : 0);
  const startBottomSectionY = Math.max(cursorY + 6, bottomBlockTop);

  // Optional CLIENT DETAILS section placed right between selected services and Estimated Total
  let sumY = startBottomSectionY;
  if (clientEntries.length > 0) {
    let clientY = startBottomSectionY;

    // Horizontal divider after selected services
    ctx.fillStyle = 'rgba(11,11,11,0.14)';
    ctx.fillRect(padX, clientY, contentW, 2);
    clientY += 30;

    // Section heading
    ctx.fillStyle = '#FF3131';
    ctx.fillRect(padX, clientY - 11, 5, 22);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0B0B0B';
    ctx.font = '800 20px "Space Grotesk", monospace';
    ctx.fillText('CLIENT DETAILS', padX + 18, clientY);
    clientY += 38;

    // Render only entered details cleanly
    for (const entry of clientEntries) {
      drawRoundedRect(ctx, padX, clientY - 16, contentW, 54, 14);
      ctx.fillStyle = '#F7F7F5';
      ctx.fill();
      ctx.strokeStyle = 'rgba(11,11,11,0.08)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#737373';
      ctx.font = '700 14px "Space Grotesk", monospace';
      ctx.fillText(entry.label, padX + 22, clientY + 12);

      const labelW = 148;
      ctx.fillStyle = '#0B0B0B';
      ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
      drawTruncatedText(
        ctx,
        entry.value,
        padX + 22 + labelW,
        clientY + 12,
        contentW - 44 - labelW
      );

      clientY += 64;
    }

    sumY = clientY + 26;
  }

  // Summary dark card (Estimated Total footer card)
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

  const clientEntries = getNormalizedClientEntries(payload.clientDetails);
  if (clientEntries.length > 0) {
    lines.push('*Client Details:*');
    for (const entry of clientEntries) {
      const label = entry.label.charAt(0) + entry.label.slice(1).toLowerCase();
      lines.push(`${label}: ${entry.value}`);
    }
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

export type DownloadOutcome =
  | { status: 'downloaded' }
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'fallback'; message: string };

/**
 * Cross-platform package image download utility optimized for desktop, Android Chrome, and iOS Safari.
 * - Uses Blob ObjectURL instead of huge base64 data URLs (fixes Android Chrome silent download failures).
 * - Keeps anchor alive asynchronously so mobile download managers finish reading the blob.
 * - On iOS (where <a download> is often ignored for images), prefers the native Web Share API sheet.
 * - Returns an explicit outcome so callers never display false success confirmations.
 */
export async function downloadPackageImage(
  result: CapturePackageResult
): Promise<DownloadOutcome> {
  if (!result || !result.blob || result.blob.size === 0) {
    return {
      status: 'fallback',
      message: 'Image data is unavailable. Press and hold the preview image to save it.',
    };
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (typeof navigator !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      navigator.maxTouchPoints > 1);

  const file =
    typeof File === 'function'
      ? new File([result.blob], result.filename, { type: 'image/png' })
      : null;

  // On iOS Safari/WebKit, <a download> often opens the PNG inline instead of downloading.
  // Use native share sheet (which provides "Save Image") when available.
  if (
    isIOS &&
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: result.filename.replace(/\.png$/i, ''),
        files: [file],
      });
      return { status: 'shared' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Fall through to object URL / manual save viewer
    }
  }

  // Primary download flow for Android Chrome & Desktop: Blob ObjectURL + async cleanup
  const canUseDownloadAttr =
    typeof HTMLAnchorElement !== 'undefined' &&
    'download' in HTMLAnchorElement.prototype;

  if (canUseDownloadAttr && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = result.filename;
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();

      // Give mobile browsers (especially Android Chrome) plenty of time before cleanup
      window.setTimeout(() => {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      }, 1500);
      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 60000);

      return { status: 'downloaded' };
    } catch {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore
        }
      }
    }
  }

  // Secondary fallback: try native Web Share sheet with file if supported
  if (
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: result.filename.replace(/\.png$/i, ''),
        files: [file],
      });
      return { status: 'shared' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
    }
  }

  // Final fallback: signal caller to show the in-app manual save view
  return {
    status: 'fallback',
    message:
      'Direct download is not supported in this browser. Press and hold the image to save it to your device.',
  };
}
