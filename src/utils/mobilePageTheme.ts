export type MobilePageTheme = 'orange' | 'white' | 'black';

export function getFallbackMobileTheme(pathname: string): MobilePageTheme {
  if (
    pathname.startsWith('/services') ||
    pathname.startsWith('/frameai') ||
    pathname === '/'
  ) {
    return 'orange';
  }
  return 'white';
}

export function classifyRgbTheme(bg: string): MobilePageTheme | null {
  const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
  if (!match) return null;
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  const a = match[4] !== undefined ? Number(match[4]) : 1;

  if (a < 0.25) return null;
  if (r > 200 && g < 110 && b < 110) return 'orange';
  if (r < 48 && g < 48 && b < 48) return 'black';
  if (r > 210 && g > 205 && b > 200) return 'white';
  return null;
}

export function detectThemeAtPoint(
  x: number,
  y: number,
  ignoreContainer: HTMLElement | null,
  pathname: string
): MobilePageTheme {
  if (typeof document === 'undefined') return getFallbackMobileTheme(pathname);

  const elements = document.elementsFromPoint(x, y);
  for (const el of elements) {
    if (ignoreContainer && ignoreContainer.contains(el)) continue;
    if (el.tagName === 'HTML' || el.tagName === 'BODY') continue;

    const style = window.getComputedStyle(el);
    const found = classifyRgbTheme(style.backgroundColor);
    if (found) return found;
  }

  return getFallbackMobileTheme(pathname);
}
