import { createGeminiClient, getGeminiApiKey } from './geminiClient';
import {
  AvailabilityStatus,
  FieldProvenance,
  ProfileFieldProvenance,
  SampledPostItem,
  SourceDiscrepancy,
} from '../../src/types/instagramAudit';

export interface ProfileRetrievalSnapshot {
  cleanUsername: string;
  handle: string;
  brandName: string;
  profileUrl: string;
  retrievedAt: string;
  notFound: boolean;
  isPrivate: boolean | null;
  retrievalBlockedReason: string | null;
  displayName: string | null;
  bio: string | null;
  profilePicture: string | null;
  followers: string | null;
  followersNumeric: number | null;
  following: string | null;
  postsCount: string | null;
  postsNumeric: number | null;
  category: string | null;
  website: string | null;
  sampledContent: SampledPostItem[];
  provenance: ProfileFieldProvenance;
  discrepancies: SourceDiscrepancy[];
  sourcesAttempted: string[];
  sourcesSucceeded: string[];
  providerStatus: {
    officialGraphApi: 'CONFIGURED' | 'NOT_CONFIGURED';
    thirdPartyPublicProvider: 'CONFIGURED' | 'NOT_CONFIGURED';
    geminiMultimodal: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
  };
}

interface CandidateObservation {
  source: string;
  priority: number; // Higher wins (official=4, thirdParty=3, igDirect=2, search=1)
  retrievedAt: string;
  displayName?: string | null;
  bio?: string | null;
  profilePicture?: string | null;
  followers?: number | string | null;
  following?: number | string | null;
  postsCount?: number | string | null;
  category?: string | null;
  isPublic?: boolean | null;
  website?: string | null;
  posts?: SampledPostItem[];
}

export function formatCompactCount(raw: string | number | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    if (raw >= 1_000_000_000) {
      return `${(raw / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
    }
    if (raw >= 1_000_000) {
      return `${(raw / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (raw >= 1_000) {
      return `${(raw / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    }
    return String(Math.round(raw));
  }
  const s = String(raw).trim().replace(/,/g, '');
  if (!s || /^(null|none|n\/a|na|unknown|public|active|unavailable)$/i.test(s)) {
    return null;
  }
  const suffixMatch = s.match(/^(\d+(?:\.\d+)?)([KkMmBb])?$/);
  if (!suffixMatch) return null;
  if (suffixMatch[2]) {
    const num = Number(suffixMatch[1]);
    return Number.isFinite(num)
      ? `${num.toFixed(1).replace(/\.0$/, '')}${suffixMatch[2].toUpperCase()}`
      : null;
  }
  const num = Number(suffixMatch[1]);
  return Number.isFinite(num) ? formatCompactCount(num) : null;
}

function parseNumericCount(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.round(raw);
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(/,/g, '');
  const match = s.match(/^(\d+(?:\.\d+)?)([KkMmBb])?$/);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const unit = (match[2] || '').toUpperCase();
  if (unit === 'B') return Math.round(base * 1_000_000_000);
  if (unit === 'M') return Math.round(base * 1_000_000);
  if (unit === 'K') return Math.round(base * 1_000);
  return Math.round(base);
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractMetaContent(html: string, key: string): string | null {
  const patternA = new RegExp(
    `<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const patternB = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${key}["']`,
    'i'
  );
  const match = html.match(patternA) || html.match(patternB);
  return match && match[1] ? decodeHtmlEntities(match[1].trim()) : null;
}

function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Selects a diverse sample of up to maxItems posts/reels (mixing media types and spreading
 * across available timestamps rather than grabbing only consecutive similar posts).
 */
export function selectDiverseContentSample(
  items: SampledPostItem[],
  maxItems = 12
): SampledPostItem[] {
  if (items.length <= maxItems) return items;

  const reels = items.filter((i) => i.type === 'reel');
  const carousels = items.filter((i) => i.type === 'carousel');
  const posts = items.filter((i) => i.type === 'post');

  const selected: SampledPostItem[] = [];
  const usedIds = new Set<string>();

  const pickEvenly = (bucket: SampledPostItem[], quota: number) => {
    if (bucket.length === 0 || quota <= 0) return;
    if (bucket.length <= quota) {
      for (const item of bucket) {
        if (!usedIds.has(item.id)) {
          selected.push(item);
          usedIds.add(item.id);
        }
      }
      return;
    }
    const step = (bucket.length - 1) / Math.max(1, quota - 1);
    for (let i = 0; i < quota; i++) {
      const idx = Math.round(i * step);
      const item = bucket[idx];
      if (item && !usedIds.has(item.id)) {
        selected.push(item);
        usedIds.add(item.id);
      }
    }
  };

  pickEvenly(reels, 5);
  pickEvenly(carousels, 4);
  pickEvenly(posts, 3);

  // Fill any remaining slots across full timeline
  if (selected.length < maxItems) {
    for (const item of items) {
      if (selected.length >= maxItems) break;
      if (!usedIds.has(item.id)) {
        selected.push(item);
        usedIds.add(item.id);
      }
    }
  }

  return selected.slice(0, maxItems);
}

function resolveField<T>(
  field: string,
  candidates: CandidateObservation[],
  getter: (c: CandidateObservation) => T | null | undefined,
  normalizer: (v: T) => string,
  discrepancies: SourceDiscrepancy[],
  fallbackValue: T,
  retrievedAt: string,
  partialSources: Set<string> = new Set(['gemini_google_search'])
): FieldProvenance<T> {
  const valid = candidates
    .map((c) => ({ obs: c, val: getter(c) }))
    .filter((entry): entry is { obs: CandidateObservation; val: T } => {
      if (entry.val === null || entry.val === undefined) return false;
      if (typeof entry.val === 'string' && !entry.val.trim()) return false;
      return true;
    })
    .sort((a, b) => b.obs.priority - a.obs.priority);

  if (valid.length === 0) {
    return {
      value: fallbackValue,
      status: 'UNAVAILABLE',
      source: 'none',
      retrievedAt,
    };
  }

  const winner = valid[0];
  const winnerNorm = normalizer(winner.val);

  for (let i = 1; i < valid.length; i++) {
    const other = valid[i];
    const otherNorm = normalizer(other.val);
    if (otherNorm && winnerNorm && otherNorm !== winnerNorm) {
      discrepancies.push({
        field,
        chosenSource: winner.obs.source,
        chosenValue: winnerNorm,
        conflictingSource: other.obs.source,
        conflictingValue: otherNorm,
        reason: `Preferred ${winner.obs.source} (higher reliability/freshness) over ${other.obs.source}.`,
      });
    }
  }

  const status: AvailabilityStatus = partialSources.has(winner.obs.source)
    ? 'PARTIALLY_AVAILABLE'
    : 'VERIFIED';

  return {
    value: winner.val,
    status,
    source: winner.obs.source,
    retrievedAt: winner.obs.retrievedAt,
  };
}

/**
 * Stages A, B, C:
 * Retrieves publicly accessible Instagram profile metadata & recent public posts/reels
 * using strictly permitted sources, retaining exact source provenance and timestamps.
 * Never bypasses authentication, rate limits, or private account protections.
 */
export async function retrieveProfileAndContent(params: {
  cleanUsername: string;
  handle: string;
  brandName: string;
  profileUrl: string;
}): Promise<ProfileRetrievalSnapshot> {
  const { cleanUsername, handle, brandName, profileUrl } = params;
  const retrievedAt = new Date().toISOString();

  const observations: CandidateObservation[] = [];
  const sourcesAttempted: string[] = [];
  const sourcesSucceeded: string[] = [];
  const discrepancies: SourceDiscrepancy[] = [];

  let notFound = false;
  let isPrivate: boolean | null = null;
  let retrievalBlockedReason: string | null = null;

  const igAccessToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  const igBusinessAccountId = process.env.IG_BUSINESS_ACCOUNT_ID?.trim();
  const rapidApiKey = process.env.INSTAGRAM_RAPIDAPI_KEY?.trim();
  const rapidApiHost = process.env.INSTAGRAM_RAPIDAPI_HOST?.trim();
  const geminiApiKey = getGeminiApiKey();

  const providerStatus: ProfileRetrievalSnapshot['providerStatus'] = {
    officialGraphApi: igAccessToken && igBusinessAccountId ? 'CONFIGURED' : 'NOT_CONFIGURED',
    thirdPartyPublicProvider: rapidApiKey && rapidApiHost ? 'CONFIGURED' : 'NOT_CONFIGURED',
    geminiMultimodal: geminiApiKey ? 'AVAILABLE' : 'NOT_CONFIGURED',
  };

  // Source 1: Official Meta Instagram Graph API (business_discovery) when configured
  if (igAccessToken && igBusinessAccountId) {
    sourcesAttempted.push('instagram_graph_api');
    try {
      const fields = `business_discovery.username(${cleanUsername}){username,name,biography,website,profile_picture_url,followers_count,follows_count,media_count,media.limit(18){id,caption,media_type,media_url,thumbnail_url,timestamp,like_count,comments_count,permalink}}`;
      const graphUrl = `https://graph.facebook.com/v20.0/${encodeURIComponent(
        igBusinessAccountId
      )}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(igAccessToken)}`;
      const res = await fetch(graphUrl, { signal: AbortSignal.timeout(4500) });

      if (res.ok) {
        const json: any = await res.json();
        const bd = json?.business_discovery;
        if (bd && typeof bd === 'object') {
          const mediaList: any[] = Array.isArray(bd.media?.data) ? bd.media.data : [];
          const posts: SampledPostItem[] = mediaList.map((m, idx) => {
            const rawType = String(m.media_type || '').toUpperCase();
            const type: SampledPostItem['type'] =
              rawType === 'VIDEO'
                ? 'reel'
                : rawType === 'CAROUSEL_ALBUM'
                ? 'carousel'
                : 'post';
            return {
              id: String(m.id || `graph-${idx}`),
              type,
              caption: typeof m.caption === 'string' ? m.caption.trim() : null,
              timestamp: typeof m.timestamp === 'string' ? m.timestamp : null,
              likes: typeof m.like_count === 'number' ? m.like_count : null,
              comments: typeof m.comments_count === 'number' ? m.comments_count : null,
              mediaUrl: sanitizeHttpUrl(m.thumbnail_url || m.media_url),
              permalink: sanitizeHttpUrl(m.permalink),
              source: 'instagram_graph_api',
              retrievedAt,
            };
          });

          observations.push({
            source: 'instagram_graph_api',
            priority: 4,
            retrievedAt,
            displayName: typeof bd.name === 'string' ? bd.name.trim() : null,
            bio: typeof bd.biography === 'string' ? bd.biography.trim() : null,
            profilePicture: sanitizeHttpUrl(bd.profile_picture_url),
            followers: typeof bd.followers_count === 'number' ? bd.followers_count : null,
            following: typeof bd.follows_count === 'number' ? bd.follows_count : null,
            postsCount: typeof bd.media_count === 'number' ? bd.media_count : null,
            isPublic: true,
            website: sanitizeHttpUrl(bd.website),
            posts,
          });
          isPrivate = false;
          sourcesSucceeded.push('instagram_graph_api');
        }
      } else {
        const errJson: any = await res.json().catch(() => null);
        if (errJson?.error?.error_subcode === 2207013) {
          notFound = true;
        }
      }
    } catch {
      // Optional official Graph API request failed; fall through
    }
  }

  // Source 2: Permitted third-party public social data provider (only if explicitly configured)
  if (!notFound && rapidApiKey && rapidApiHost && observations.length === 0) {
    sourcesAttempted.push('third_party_public_provider');
    try {
      // Allowlist host characters to prevent header/host injection
      if (/^[a-z0-9.-]+$/i.test(rapidApiHost)) {
        const endpoint = `https://${rapidApiHost}/v1/info?username_or_id_or_url=${encodeURIComponent(
          cleanUsername
        )}`;
        const res = await fetch(endpoint, {
          headers: {
            'X-RapidAPI-Key': rapidApiKey,
            'X-RapidAPI-Host': rapidApiHost,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(4500),
        });
        if (res.status === 404) {
          notFound = true;
        } else if (res.ok) {
          const json: any = await res.json();
          const data = json?.data || json?.user || json;
          if (data && typeof data === 'object') {
            if (data.is_private === true) isPrivate = true;
            else if (data.is_private === false) isPrivate = false;

            const rawMedia: any[] = Array.isArray(data.edge_owner_to_timeline_media?.edges)
              ? data.edge_owner_to_timeline_media.edges.map((e: any) => e?.node).filter(Boolean)
              : Array.isArray(data.posts)
              ? data.posts
              : [];

            const posts: SampledPostItem[] = rawMedia.slice(0, 18).map((node: any, idx: number) => {
              const type: SampledPostItem['type'] =
                node.is_video || node.media_type === 2 || node.product_type === 'clips'
                  ? 'reel'
                  : node.__typename === 'GraphSidecar' || node.media_type === 8
                  ? 'carousel'
                  : 'post';
              const captionText =
                typeof node.caption === 'string'
                  ? node.caption
                  : node.edge_media_to_caption?.edges?.[0]?.node?.text ||
                    node.caption?.text ||
                    null;
              const ts = node.taken_at_timestamp
                ? new Date(Number(node.taken_at_timestamp) * 1000).toISOString()
                : node.taken_at
                ? new Date(Number(node.taken_at) * 1000).toISOString()
                : typeof node.timestamp === 'string'
                ? node.timestamp
                : null;
              return {
                id: String(node.id || `tp-${idx}`),
                type,
                caption: captionText ? String(captionText).trim() : null,
                timestamp: ts,
                likes:
                  typeof node.edge_liked_by?.count === 'number'
                    ? node.edge_liked_by.count
                    : typeof node.like_count === 'number'
                    ? node.like_count
                    : null,
                comments:
                  typeof node.edge_media_to_comment?.count === 'number'
                    ? node.edge_media_to_comment.count
                    : typeof node.comment_count === 'number'
                    ? node.comment_count
                    : null,
                mediaUrl: sanitizeHttpUrl(node.thumbnail_src || node.display_url || node.image_url),
                source: 'third_party_public_provider',
                retrievedAt,
              };
            });

            observations.push({
              source: 'third_party_public_provider',
              priority: 3,
              retrievedAt,
              displayName: data.full_name || null,
              bio: data.biography || null,
              profilePicture: sanitizeHttpUrl(data.profile_pic_url_hd || data.profile_pic_url),
              followers: data.follower_count ?? data.edge_followed_by?.count ?? null,
              following: data.following_count ?? data.edge_follow?.count ?? null,
              postsCount: data.media_count ?? data.edge_owner_to_timeline_media?.count ?? null,
              category: data.category_name || data.category || null,
              isPublic: typeof data.is_private === 'boolean' ? !data.is_private : null,
              website: sanitizeHttpUrl(data.external_url || data.bio_links?.[0]?.url),
              posts,
            });
            sourcesSucceeded.push('third_party_public_provider');
          }
        }
      }
    } catch {
      // Third-party provider unavailable
    }
  }

  // Source 3: Public Instagram web_profile_info metadata (honors 429 / auth limits without bypassing)
  if (!notFound && observations.length === 0) {
    sourcesAttempted.push('instagram_public_profile_info');
    try {
      const apiRes = await fetch(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(
          cleanUsername
        )}`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
            'X-IG-App-ID': '936619743392459',
            Accept: 'application/json',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: AbortSignal.timeout(2200),
        }
      );

      if (apiRes.status === 404) {
        notFound = true;
      } else if (apiRes.status === 429 || apiRes.status === 401 || apiRes.status === 403) {
        retrievalBlockedReason = `Instagram rate-limited or required sign-in (HTTP ${apiRes.status}).`;
      } else if (apiRes.ok) {
        const json: any = await apiRes.json();
        const user = json?.data?.user;
        if (user && typeof user === 'object') {
          if (user.is_private === true) isPrivate = true;
          else if (user.is_private === false) isPrivate = false;

          const edges: any[] = Array.isArray(user.edge_owner_to_timeline_media?.edges)
            ? user.edge_owner_to_timeline_media.edges
            : [];
          const posts: SampledPostItem[] = edges.slice(0, 18).map((e, idx) => {
            const node = e?.node || {};
            const type: SampledPostItem['type'] =
              node.is_video || node.product_type === 'clips'
                ? 'reel'
                : node.__typename === 'GraphSidecar'
                ? 'carousel'
                : 'post';
            return {
              id: String(node.id || `ig-${idx}`),
              type,
              caption: node.edge_media_to_caption?.edges?.[0]?.node?.text || null,
              timestamp: node.taken_at_timestamp
                ? new Date(Number(node.taken_at_timestamp) * 1000).toISOString()
                : null,
              likes:
                typeof node.edge_liked_by?.count === 'number'
                  ? node.edge_liked_by.count
                  : null,
              comments:
                typeof node.edge_media_to_comment?.count === 'number'
                  ? node.edge_media_to_comment.count
                  : null,
              mediaUrl: sanitizeHttpUrl(node.thumbnail_src || node.display_url),
              altText: typeof node.accessibility_caption === 'string' ? node.accessibility_caption : null,
              source: 'instagram_public_profile_info',
              retrievedAt,
            };
          });

          const bioLink =
            sanitizeHttpUrl(user.external_url) ||
            (Array.isArray(user.bio_links)
              ? sanitizeHttpUrl(user.bio_links.find((l: any) => l?.url)?.url)
              : null);

          observations.push({
            source: 'instagram_public_profile_info',
            priority: 2,
            retrievedAt,
            displayName: user.full_name ? String(user.full_name).trim() : null,
            bio: user.biography ? String(user.biography).trim() : null,
            profilePicture: sanitizeHttpUrl(user.profile_pic_url_hd || user.profile_pic_url),
            followers:
              typeof user.edge_followed_by?.count === 'number'
                ? user.edge_followed_by.count
                : null,
            following:
              typeof user.edge_follow?.count === 'number' ? user.edge_follow.count : null,
            postsCount:
              typeof user.edge_owner_to_timeline_media?.count === 'number'
                ? user.edge_owner_to_timeline_media.count
                : null,
            category: user.category_name || null,
            isPublic: typeof user.is_private === 'boolean' ? !user.is_private : null,
            website: bioLink,
            posts,
          });
          sourcesSucceeded.push('instagram_public_profile_info');
        }
      }
    } catch {
      retrievalBlockedReason =
        retrievalBlockedReason || 'Direct Instagram profile metadata timed out.';
    }
  }

  // Source 4: Public HTML meta tags (strictly trusts actual IG metadata; skips login walls)
  if (!notFound && observations.length === 0) {
    sourcesAttempted.push('instagram_public_html');
    try {
      const fetchRes = await fetch(
        `https://www.instagram.com/${encodeURIComponent(cleanUsername)}/`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(2500),
        }
      );

      if (fetchRes.status === 404) {
        notFound = true;
      } else if (fetchRes.ok) {
        const html = await fetchRes.text();
        const ogTitle = extractMetaContent(html, 'og:title');
        const desc = extractMetaContent(html, 'og:description') || extractMetaContent(html, 'description');

        const isLoginShell =
          (ogTitle && /^login\b/i.test(ogTitle)) ||
          (desc && /welcome back to instagram/i.test(desc));

        if (!isLoginShell) {
          const obs: CandidateObservation = {
            source: 'instagram_public_html',
            priority: 2,
            retrievedAt,
          };
          let foundAny = false;

          if (desc) {
            const statsMatch = desc.match(
              /([\d.,]+[KkMmBb]?)\s+Followers?,?\s+([\d.,]+[KkMmBb]?)\s+Following,?\s+([\d.,]+[KkMmBb]?)\s+Posts?/i
            );
            if (statsMatch) {
              obs.followers = statsMatch[1];
              obs.following = statsMatch[2];
              obs.postsCount = statsMatch[3];
              foundAny = true;
            }
          }

          if (ogTitle) {
            const nameMatch = ogTitle.match(/^(.+?)\s*\(@/);
            if (nameMatch?.[1]) {
              obs.displayName = nameMatch[1].trim();
              foundAny = true;
            }
          }

          const extJson = html.match(/"external_url":"(https?:\\\/\\\/[^"]+)"/);
          if (extJson?.[1]) {
            const extUrl = sanitizeHttpUrl(extJson[1].replace(/\\\//g, '/'));
            if (extUrl) {
              obs.website = extUrl;
              foundAny = true;
            }
          }

          if (foundAny) {
            observations.push(obs);
            sourcesSucceeded.push('instagram_public_html');
          }
        } else {
          retrievalBlockedReason =
            retrievalBlockedReason || 'Instagram returned a sign-in page instead of public profile metadata.';
        }
      }
    } catch {
      retrievalBlockedReason =
        retrievalBlockedReason || 'Instagram public page request timed out.';
    }
  }

  // Source 5: Grounded verification via Gemini Google Search (only when key has quota)
  if (!notFound && geminiApiKey && observations.length === 0) {
    sourcesAttempted.push('gemini_google_search');
    try {
      const ai = createGeminiClient(geminiApiKey);
      if (!ai) throw new Error('Gemini client unavailable');

      const prompt = `Look up the public Instagram profile https://www.instagram.com/${cleanUsername}/ using Google Search.
Return ONLY facts explicitly stated in search results for @${cleanUsername}.
NEVER guess follower counts, post counts, bios, categories, or website links. Use null when unverified.
Output strict JSON:
{
  "verifiedUsername": "@${cleanUsername}",
  "exists": boolean | null,
  "displayName": string | null,
  "bio": string | null,
  "followers": string | null,
  "following": string | null,
  "postsCount": string | null,
  "category": string | null,
  "website": string | null
}`;

      const aiPromise = ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        generation_config: { thinking_level: 'minimal' },
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI search timeout')), 2200)
      );

      const aiResult = await Promise.race([aiPromise, timeoutPromise]);
      const rawText = aiResult?.output_text?.trim() || '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.exists === false) {
          notFound = true;
        } else {
          const verifiedHandle = String(parsed.verifiedUsername || '').toLowerCase().replace(/^@+/, '');
          if (verifiedHandle === cleanUsername) {
            observations.push({
              source: 'gemini_google_search',
              priority: 1,
              retrievedAt,
              displayName: typeof parsed.displayName === 'string' ? parsed.displayName.trim() : null,
              bio: typeof parsed.bio === 'string' ? parsed.bio.trim() : null,
              followers: parsed.followers || null,
              following: parsed.following || null,
              postsCount: parsed.postsCount || null,
              category: typeof parsed.category === 'string' ? parsed.category.trim() : null,
              website: sanitizeHttpUrl(parsed.website),
            });
            sourcesSucceeded.push('gemini_google_search');
          }
        }
      }
    } catch {
      // Search grounding has a separate quota from standard Gemini text generation;
      // leave providerStatus.geminiMultimodal as AVAILABLE so Stage D/I can still run.
    }
  }

  // Merge all observations with conflict/discrepancy tracking
  const displayNameProv = resolveField<string | null>(
    'displayName',
    observations,
    (o) => o.displayName ?? null,
    (v) => v || '',
    discrepancies,
    null,
    retrievedAt
  );
  const bioProv = resolveField<string | null>(
    'bio',
    observations,
    (o) => o.bio ?? null,
    (v) => v || '',
    discrepancies,
    null,
    retrievedAt
  );
  const profilePicProv = resolveField<string | null>(
    'profilePicture',
    observations,
    (o) => o.profilePicture ?? null,
    (v) => v || '',
    discrepancies,
    null,
    retrievedAt
  );
  const followersProvRaw = resolveField<string | number | null>(
    'followers',
    observations,
    (o) => o.followers ?? null,
    (v) => formatCompactCount(v) || '',
    discrepancies,
    null,
    retrievedAt
  );
  const followingProvRaw = resolveField<string | number | null>(
    'following',
    observations,
    (o) => o.following ?? null,
    (v) => formatCompactCount(v) || '',
    discrepancies,
    null,
    retrievedAt
  );
  const postsProvRaw = resolveField<string | number | null>(
    'postsCount',
    observations,
    (o) => o.postsCount ?? null,
    (v) => formatCompactCount(v) || '',
    discrepancies,
    null,
    retrievedAt
  );
  const categoryProv = resolveField<string | null>(
    'category',
    observations,
    (o) => o.category ?? null,
    (v) => v || '',
    discrepancies,
    null,
    retrievedAt
  );
  const isPublicProv = resolveField<boolean | null>(
    'isPublic',
    observations,
    (o) => (typeof o.isPublic === 'boolean' ? o.isPublic : null),
    (v) => String(v),
    discrepancies,
    isPrivate === null ? null : !isPrivate,
    retrievedAt
  );
  const websiteProv = resolveField<string | null>(
    'website',
    observations,
    (o) => o.website ?? null,
    (v) => v || '',
    discrepancies,
    null,
    retrievedAt
  );

  // Combine posts from highest-priority source that provided them
  const bestPostsObs = [...observations]
    .sort((a, b) => b.priority - a.priority)
    .find((o) => Array.isArray(o.posts) && o.posts.length > 0);
  const sampledContent = bestPostsObs?.posts ? selectDiverseContentSample(bestPostsObs.posts, 12) : [];
  const reelCount = sampledContent.filter((p) => p.type === 'reel').length;
  const nonReelCount = sampledContent.length - reelCount;

  const provenance: ProfileFieldProvenance = {
    username: {
      value: handle,
      status: notFound ? 'UNAVAILABLE' : 'VERIFIED',
      source: 'user_input_normalized',
      retrievedAt,
    },
    displayName: displayNameProv,
    bio: bioProv,
    profilePicture: profilePicProv,
    followers: {
      ...followersProvRaw,
      value: formatCompactCount(followersProvRaw.value),
    },
    following: {
      ...followingProvRaw,
      value: formatCompactCount(followingProvRaw.value),
    },
    postsCount: {
      ...postsProvRaw,
      value: formatCompactCount(postsProvRaw.value),
    },
    category: categoryProv,
    isPublic: isPublicProv,
    website: websiteProv,
    recentPosts: {
      value: nonReelCount,
      status: bestPostsObs?.posts?.length ? 'VERIFIED' : 'UNAVAILABLE',
      source: bestPostsObs?.source || 'none',
      retrievedAt,
    },
    recentReels: {
      value: reelCount,
      status: bestPostsObs?.posts?.length ? 'VERIFIED' : 'UNAVAILABLE',
      source: bestPostsObs?.source || 'none',
      retrievedAt,
    },
  };

  return {
    cleanUsername,
    handle,
    brandName,
    profileUrl,
    retrievedAt,
    notFound,
    isPrivate,
    retrievalBlockedReason,
    displayName: displayNameProv.value,
    bio: bioProv.value,
    profilePicture: profilePicProv.value,
    followers: provenance.followers.value,
    followersNumeric: parseNumericCount(followersProvRaw.value),
    following: provenance.following.value,
    postsCount: provenance.postsCount.value,
    postsNumeric: parseNumericCount(postsProvRaw.value),
    category: categoryProv.value,
    website: websiteProv.value,
    sampledContent,
    provenance,
    discrepancies,
    sourcesAttempted,
    sourcesSucceeded,
    providerStatus,
  };
}
