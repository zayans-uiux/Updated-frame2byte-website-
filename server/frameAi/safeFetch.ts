import dns from 'dns';
import net from 'net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  'ip6-localhost',
  'ip6-loopback',
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // Loopback 127.0.0.0/8
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0) return true; // 192.0.0.0/24
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === '::' || norm === '::1') return true;
  if (norm.startsWith('fc') || norm.startsWith('fd')) return true; // ULA fc00::/7
  if (norm.startsWith('fe8') || norm.startsWith('fe9') || norm.startsWith('fea') || norm.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (norm.startsWith('ff')) return true; // Multicast
  // IPv4-mapped IPv6 ::ffff:x.x.x.x
  if (norm.startsWith('::ffff:')) {
    const v4 = norm.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

export function isPrivateIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

export async function validateSafePublicUrl(rawUrl: string): Promise<{
  safe: boolean;
  url?: URL;
  reason?: string;
}> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { safe: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { safe: false, reason: 'Only http and https URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { safe: false, reason: 'Credentialed URLs are not permitted.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    return { safe: false, reason: 'Internal or local hostnames are blocked.' };
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      return { safe: false, reason: 'Private or loopback IP addresses are blocked.' };
    }
    return { safe: true, url: parsed };
  }

  try {
    const records = await dns.promises.lookup(host, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { safe: false, reason: 'Hostname could not be resolved.' };
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        return { safe: false, reason: 'Hostname resolves to a non-public address.' };
      }
    }
  } catch {
    return { safe: false, reason: 'DNS resolution failed.' };
  }

  return { safe: true, url: parsed };
}

export interface SafeFetchResult {
  ok: boolean;
  status: number | null;
  finalUrl: string | null;
  contentType: string;
  bodyText?: string;
  bodyBuffer?: Buffer;
  blocked?: boolean;
  error?: string;
}

export async function safePublicFetch(
  rawUrl: string,
  options?: {
    timeoutMs?: number;
    maxBytes?: number;
    maxRedirects?: number;
    asBuffer?: boolean;
    accept?: string;
  }
): Promise<SafeFetchResult> {
  const timeoutMs = options?.timeoutMs ?? 3500;
  const maxBytes = options?.maxBytes ?? 512 * 1024;
  const maxRedirects = options?.maxRedirects ?? 3;
  const accept = options?.accept ?? 'text/html,application/xhtml+xml,*/*;q=0.8';

  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = await validateSafePublicUrl(currentUrl);
    if (!check.safe || !check.url) {
      return {
        ok: false,
        status: null,
        finalUrl: null,
        contentType: '',
        blocked: true,
        error: check.reason || 'Blocked URL.',
      };
    }

    try {
      const response = await fetch(check.url.toString(), {
        headers: {
          'User-Agent': 'Frame2ByteAuditBot/1.0 (+https://frame2byte.studio)',
          Accept: accept,
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });

      // Follow validated redirects manually
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return {
            ok: false,
            status: response.status,
            finalUrl: check.url.toString(),
            contentType: '',
            error: 'Redirect without location header.',
          };
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }

      const contentType = response.headers.get('content-type') || '';
      const contentLengthHeader = Number(response.headers.get('content-length') || 0);
      if (contentLengthHeader > maxBytes) {
        return {
          ok: false,
          status: response.status,
          finalUrl: check.url.toString(),
          contentType,
          error: 'Response exceeds safe size limit.',
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          finalUrl: check.url.toString(),
          contentType,
          error: `HTTP ${response.status}`,
        };
      }

      // Stream-read capped to maxBytes
      const reader = response.body?.getReader();
      if (!reader) {
        return {
          ok: true,
          status: response.status,
          finalUrl: check.url.toString(),
          contentType,
          bodyText: options?.asBuffer ? undefined : '',
          bodyBuffer: options?.asBuffer ? Buffer.alloc(0) : undefined,
        };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
        }
      }

      const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      return {
        ok: true,
        status: response.status,
        finalUrl: check.url.toString(),
        contentType,
        bodyBuffer: options?.asBuffer ? buf : undefined,
        bodyText: options?.asBuffer ? undefined : buf.toString('utf8'),
      };
    } catch (err) {
      return {
        ok: false,
        status: null,
        finalUrl: check.url.toString(),
        contentType: '',
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  return {
    ok: false,
    status: null,
    finalUrl: null,
    contentType: '',
    error: 'Too many redirects.',
  };
}
