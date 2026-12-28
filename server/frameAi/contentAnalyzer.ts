import { createGeminiClient, getGeminiApiKey } from './geminiClient';
import {
  ContentAnalysisSummary,
  ContentIntentType,
  EvaluatedPostInsight,
  SampledPostItem,
  VisualIdentityAnalysis,
} from '../../src/types/instagramAudit';
import { safePublicFetch } from './safeFetch';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'are', 'our', 'was',
  'have', 'has', 'but', 'not', 'all', 'can', 'will', 'just', 'get', 'out', 'more', 'one',
  'about', 'into', 'how', 'when', 'what', 'who', 'here', 'now', 'new', 'like', 'its', 'they',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#@][a-z0-9._]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersect = 0;
  for (const item of setA) {
    if (setB.has(item)) intersect++;
  }
  const union = setA.size + setB.size - intersect;
  return union === 0 ? 0 : intersect / union;
}

function classifyPostIntent(caption: string, type: SampledPostItem['type']): ContentIntentType {
  const lower = caption.toLowerCase();
  if (/\b(buy|shop|order|discount|sale|offer|limited drop|dm to book|book now|pricing|link in bio|available now)\b/.test(lower)) {
    return 'promotional';
  }
  if (/\b(how to|tips?|guide|steps?|framework|mistakes?|tutorial|learn|why your|secret to|3 ways|5 ways)\b/.test(lower)) {
    return 'educational';
  }
  if (/\b(pov|meme|funny|wait for it|relatable|challenge|behind the scenes|bts)\b/.test(lower)) {
    return 'entertaining';
  }
  if (/\b(announcement|update|launching|now open|hours|location|event|join us|coming soon)\b/.test(lower)) {
    return 'informational';
  }
  if (/\b(my story|grateful|today i|life lately|weekend|personal|reflection)\b/.test(lower)) {
    return 'personal';
  }
  return type === 'reel' ? 'entertaining' : 'showcase';
}

function evaluateHookQuality(caption: string): 'strong' | 'moderate' | 'weak' | 'unknown' {
  const trimmed = caption.trim();
  if (!trimmed) return 'unknown';
  const firstLine = trimmed.split('\n')[0].trim();
  if (firstLine.length < 6) return 'weak';
  const hasCuriosityOrSpecificity =
    /\?/.test(firstLine) ||
    /\d/.test(firstLine) ||
    /\b(how|why|stop|never|mistake|before|after|secret|build|watch|most)\b/i.test(firstLine);
  if (hasCuriosityOrSpecificity && firstLine.length >= 16 && firstLine.length <= 125) {
    return 'strong';
  }
  if (firstLine.length >= 12 && firstLine.length <= 140) return 'moderate';
  return 'weak';
}

function hasCaptionCta(caption: string): boolean {
  return /\b(comment|dm|save|share|follow|link in bio|click|book|shop|order|tap|visit|tag|reply|drop a|let us know)\b/i.test(
    caption
  );
}

/**
 * Optional multimodal visual identity analysis on actually retrieved public media bytes.
 * Never fabricates visual impressions when images are unavailable or quota is limited.
 */
async function analyzeVisualIdentityWithGemini(
  posts: SampledPostItem[],
  accountContext: string
): Promise<{
  visualIdentity: VisualIdentityAnalysis;
  geminiStatus: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
}> {
  const apiKey = getGeminiApiKey();
  const unavailableBase = (note: string): VisualIdentityAnalysis => ({
    status: 'UNAVAILABLE',
    paletteConsistency: 'unknown',
    typographyConsistency: 'unknown',
    designQuality: 'unknown',
    thumbnailPresentation: 'unknown',
    brandRecognition: 'unknown',
    dominantThemes: [],
    note,
  });

  if (!apiKey) {
    return {
      visualIdentity: unavailableBase('Visual media inspection skipped because AI analysis is not configured.'),
      geminiStatus: 'NOT_CONFIGURED',
    };
  }

  const candidatePosts = posts.filter((p) => Boolean(p.mediaUrl)).slice(0, 4);
  if (candidatePosts.length === 0) {
    return {
      visualIdentity: unavailableBase('No publicly accessible post thumbnails were available for visual inspection.'),
      geminiStatus: 'AVAILABLE',
    };
  }

  const imageBlocks: Array<{ type: 'image'; mime_type: string; data: string }> = [];
  for (const post of candidatePosts) {
    if (!post.mediaUrl) continue;
    const imgRes = await safePublicFetch(post.mediaUrl, {
      timeoutMs: 3000,
      maxBytes: 2 * 1024 * 1024,
      asBuffer: true,
      accept: 'image/jpeg,image/png,image/webp,*/*;q=0.5',
    });
    if (imgRes.ok && imgRes.bodyBuffer && imgRes.bodyBuffer.length > 1000) {
      const mime = imgRes.contentType.split(';')[0].trim().toLowerCase();
      if (mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp') {
        imageBlocks.push({
          type: 'image',
          mime_type: mime,
          data: imgRes.bodyBuffer.toString('base64'),
        });
      }
    }
  }

  if (imageBlocks.length === 0) {
    return {
      visualIdentity: unavailableBase('Retrieved post media URLs could not be downloaded for visual inspection.'),
      geminiStatus: 'AVAILABLE',
    };
  }

  try {
    const ai = createGeminiClient(apiKey);
    if (!ai) throw new Error('Gemini client unavailable');

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      generation_config: { thinking_level: 'minimal' },
      input: [
        ...imageBlocks,
        {
          type: 'text',
          text: `Evaluate visual identity strictly from these ${imageBlocks.length} actual Instagram post images for: ${accountContext}.
Do NOT invent anything not visible in the images. Keep note concise (one short sentence).`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            paletteConsistency: { type: 'string', enum: ['high', 'moderate', 'low'] },
            typographyConsistency: { type: 'string', enum: ['high', 'moderate', 'low', 'unknown'] },
            designQuality: { type: 'string', enum: ['strong', 'moderate', 'weak'] },
            thumbnailPresentation: { type: 'string', enum: ['strong', 'moderate', 'weak'] },
            brandRecognition: { type: 'string', enum: ['strong', 'moderate', 'weak'] },
            dominantThemes: { type: 'array', items: { type: 'string' } },
            note: { type: 'string' },
          },
          required: [
            'paletteConsistency',
            'typographyConsistency',
            'designQuality',
            'thumbnailPresentation',
            'brandRecognition',
            'dominantThemes',
            'note',
          ],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        visualIdentity: {
          status: imageBlocks.length >= 3 ? 'VERIFIED' : 'PARTIALLY_AVAILABLE',
          paletteConsistency: parsed.paletteConsistency || 'unknown',
          typographyConsistency: parsed.typographyConsistency || 'unknown',
          designQuality: parsed.designQuality || 'unknown',
          thumbnailPresentation: parsed.thumbnailPresentation || 'unknown',
          brandRecognition: parsed.brandRecognition || 'unknown',
          dominantThemes: Array.isArray(parsed.dominantThemes)
            ? parsed.dominantThemes.slice(0, 4).map(String)
            : [],
          note: typeof parsed.note === 'string' ? parsed.note.trim().slice(0, 220) : 'Visual identity evaluated from retrieved post media.',
        },
        geminiStatus: 'AVAILABLE',
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg)) {
      return {
        visualIdentity: unavailableBase('Visual media inspection skipped because AI quota is temporarily exhausted.'),
        geminiStatus: 'QUOTA_LIMITED',
      };
    }
  }

  return {
    visualIdentity: unavailableBase('Visual identity could not be reliably evaluated from retrieved thumbnails.'),
    geminiStatus: 'AVAILABLE',
  };
}

/**
 * Stage D: Actual post/reel caption strategy & multimodal visual identity analysis.
 */
export async function analyzeSampledContent(params: {
  sampledContent: SampledPostItem[];
  accountContext: string;
}): Promise<{
  summary: ContentAnalysisSummary;
  geminiStatus: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
}> {
  const { sampledContent, accountContext } = params;

  const emptyIntentMix: Record<ContentIntentType, number> = {
    promotional: 0,
    educational: 0,
    entertaining: 0,
    informational: 0,
    personal: 0,
    showcase: 0,
  };

  if (sampledContent.length === 0) {
    const hasKey = Boolean(getGeminiApiKey());
    return {
      summary: {
        status: 'UNAVAILABLE',
        sampleSize: 0,
        reelsSampled: 0,
        postsSampled: 0,
        carouselsSampled: 0,
        intentMix: emptyIntentMix,
        captionIntelligence: {
          status: 'UNAVAILABLE',
          averageCaptionLength: 0,
          readabilityScore: null,
          ctaRate: null,
          hookStrengthRate: null,
          averageHashtags: null,
          relevantHashtagSignals: [],
        },
        visualIdentity: {
          status: 'UNAVAILABLE',
          paletteConsistency: 'unknown',
          typographyConsistency: 'unknown',
          designQuality: 'unknown',
          thumbnailPresentation: 'unknown',
          brandRecognition: 'unknown',
          dominantThemes: [],
          note: 'No publicly accessible posts or reels were retrieved for visual inspection.',
        },
        strategyPatterns: {
          varietyScore: null,
          repetitionScore: null,
          promotionalShare: null,
          educationalShare: null,
          recurringTopics: [],
          publishingCadenceNote: 'Publishing cadence could not be verified because no recent post timestamps were accessible.',
          medianDaysBetweenPosts: null,
        },
        postEvaluations: [],
      },
      geminiStatus: hasKey ? 'AVAILABLE' : 'NOT_CONFIGURED',
    };
  }

  const intentMix = { ...emptyIntentMix };
  const postEvaluations: EvaluatedPostInsight[] = [];
  const tokenLists: string[][] = [];
  const wordFreq = new Map<string, number>();
  const hashtagFreq = new Map<string, number>();

  let captionSum = 0;
  let captionsPresent = 0;
  let ctaCount = 0;
  let strongHookCount = 0;
  let totalHashtags = 0;
  let readabilitySum = 0;

  for (const item of sampledContent) {
    const caption = (item.caption || '').trim();
    const intent = classifyPostIntent(caption, item.type);
    intentMix[intent]++;

    const hookQuality = evaluateHookQuality(caption);
    const ctaPresent = hasCaptionCta(caption);
    const hashtags = caption.match(/#[a-zA-Z0-9_]+/g) || [];

    if (caption.length > 0) {
      captionsPresent++;
      captionSum += caption.length;
      if (ctaPresent) ctaCount++;
      if (hookQuality === 'strong') strongHookCount++;
      totalHashtags += hashtags.length;

      // Readability heuristic: concise paragraphs / line breaks score higher than giant wall of text
      const sentences = caption.split(/[.!?\n]+/).filter((s) => s.trim().length > 2);
      const avgSentenceLen = sentences.length > 0 ? caption.length / sentences.length : caption.length;
      const lineBreaks = (caption.match(/\n/g) || []).length;
      let readScore = 75;
      if (avgSentenceLen > 160) readScore -= 25;
      else if (avgSentenceLen <= 85) readScore += 12;
      if (lineBreaks >= 2) readScore += 10;
      readabilitySum += Math.max(30, Math.min(100, readScore));

      const tokens = tokenize(caption);
      tokenLists.push(tokens);
      for (const tok of tokens) {
        wordFreq.set(tok, (wordFreq.get(tok) || 0) + 1);
      }
      for (const tag of hashtags) {
        const norm = tag.toLowerCase();
        hashtagFreq.set(norm, (hashtagFreq.get(norm) || 0) + 1);
      }
    }

    postEvaluations.push({
      id: item.id,
      type: item.type,
      intent,
      hookQuality,
      hasCta: ctaPresent,
      hashtagCount: hashtags.length,
      summary: caption
        ? `${item.type.toUpperCase()} (${intent}): ${caption.split('\n')[0].slice(0, 72)}`
        : `${item.type.toUpperCase()} (${intent}) — no caption text`,
    });
  }

  // Pairwise caption repetition score (0–100)
  let pairSims = 0;
  let pairCount = 0;
  for (let i = 0; i < tokenLists.length; i++) {
    for (let j = i + 1; j < tokenLists.length; j++) {
      pairSims += jaccardSimilarity(tokenLists[i], tokenLists[j]);
      pairCount++;
    }
  }
  const repetitionScore = pairCount > 0 ? Math.round((pairSims / pairCount) * 100) : null;

  const activeIntentBuckets = Object.values(intentMix).filter((c) => c > 0).length;
  const varietyScore = Math.round((activeIntentBuckets / 4) * 100);

  const recurringTopics = [...wordFreq.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);

  const relevantHashtagSignals = [...hashtagFreq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag]) => tag);

  // Publishing cadence from real timestamps
  const timestamps = sampledContent
    .map((p) => (p.timestamp ? Date.parse(p.timestamp) : NaN))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => b - a);

  let medianDaysBetweenPosts: number | null = null;
  let publishingCadenceNote = 'Post timestamps were unavailable for cadence calculation.';
  if (timestamps.length >= 2) {
    const gapsDays: number[] = [];
    for (let i = 0; i < timestamps.length - 1; i++) {
      gapsDays.push(Math.max(0, (timestamps[i] - timestamps[i + 1]) / (1000 * 60 * 60 * 24)));
    }
    gapsDays.sort((a, b) => a - b);
    const mid = Math.floor(gapsDays.length / 2);
    medianDaysBetweenPosts = Number(
      (gapsDays.length % 2 === 0 ? (gapsDays[mid - 1] + gapsDays[mid]) / 2 : gapsDays[mid]).toFixed(1)
    );
    publishingCadenceNote =
      medianDaysBetweenPosts <= 2
        ? `Sampled posts appear roughly every ${medianDaysBetweenPosts} days.`
        : medianDaysBetweenPosts <= 7
        ? `Sampled posts appear roughly every ${medianDaysBetweenPosts} days (weekly rhythm).`
        : `Sampled posts average ${medianDaysBetweenPosts} days apart.`;
  }

  const { visualIdentity, geminiStatus } = await analyzeVisualIdentityWithGemini(
    sampledContent,
    accountContext
  );

  const reelsSampled = sampledContent.filter((p) => p.type === 'reel').length;
  const carouselsSampled = sampledContent.filter((p) => p.type === 'carousel').length;
  const postsSampled = sampledContent.length - reelsSampled - carouselsSampled;

  return {
    summary: {
      status: sampledContent.length >= 4 ? 'VERIFIED' : 'PARTIALLY_AVAILABLE',
      sampleSize: sampledContent.length,
      reelsSampled,
      postsSampled,
      carouselsSampled,
      intentMix,
      captionIntelligence: {
        status: captionsPresent > 0 ? 'VERIFIED' : 'UNAVAILABLE',
        averageCaptionLength: captionsPresent > 0 ? Math.round(captionSum / captionsPresent) : 0,
        readabilityScore: captionsPresent > 0 ? Math.round(readabilitySum / captionsPresent) : null,
        ctaRate: captionsPresent > 0 ? Math.round((ctaCount / captionsPresent) * 100) : null,
        hookStrengthRate:
          captionsPresent > 0 ? Math.round((strongHookCount / captionsPresent) * 100) : null,
        averageHashtags:
          captionsPresent > 0 ? Number((totalHashtags / captionsPresent).toFixed(1)) : null,
        relevantHashtagSignals,
      },
      visualIdentity,
      strategyPatterns: {
        varietyScore: Math.min(100, varietyScore),
        repetitionScore,
        promotionalShare: Math.round((intentMix.promotional / sampledContent.length) * 100),
        educationalShare: Math.round((intentMix.educational / sampledContent.length) * 100),
        recurringTopics,
        publishingCadenceNote,
        medianDaysBetweenPosts,
      },
      postEvaluations,
    },
    geminiStatus,
  };
}
