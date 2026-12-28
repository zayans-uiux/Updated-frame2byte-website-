import { createGeminiClient, getGeminiApiKey } from './geminiClient';
import {
  AccountHistorySignals,
  AccountType,
  AvailabilityStatus,
  BusinessCategory,
  ContentAnalysisSummary,
  EvidenceConfidence,
  FrameScoreBreakdown,
  GrowthOpportunity,
  GrowthVisibilitySignals,
  PipelineMeta,
  PracticalNextStep,
  PrimaryOffering,
  ProfileCustomerViewAnalysis,
  ReasoningFinding,
  ReelAnalysisData,
  StructuredDiagnosticReport,
  VerifiedAccountInfo,
  VulnerabilityPriority,
  WebsiteIntelligence,
} from '../../src/types/instagramAudit';
import {
  classifyAccountFromEvidence,
  createVerifiedDataObject,
} from '../../src/utils/instagramDiagnosticEngine';
import { ProfileRetrievalSnapshot } from './profileRetriever';

type DetectedNiche =
  | 'creative_agency'
  | 'real_estate'
  | 'personal_creator'
  | 'ecommerce'
  | 'restaurant_local'
  | 'saas'
  | 'coach'
  | 'service_general'
  | 'sparse_unknown';

interface CandidateFinding extends ReasoningFinding {
  polarity: 'strength' | 'opportunity';
  priorityLevel: VulnerabilityPriority;
  evidenceWeight: number;
  impactWeight: number;
  conflictTag?: string;
}

const SERVICE_KEYWORDS: Array<[string, RegExp]> = [
  ['branding', /\b(brand(ing| identity)?|logo design|rebrand)\b/i],
  ['video editing', /\b(video edit(ing|s)?|reels? edit(ing|s)?|motion graphics|color grading)\b/i],
  ['graphic design', /\b(graphic design|posters?|carousels?|visual design|packaging)\b/i],
  ['social media management', /\b(social media management|smm|account management|content calendar)\b/i],
  ['content creation', /\b(content creation|content production|ugc|videography|photography|shoots?)\b/i],
  ['web design', /\b(web design|web dev(elopment)?|websites?|landing pages?|shopify|ui\/ux)\b/i],
  ['paid ads', /\b(paid ads|meta ads|google ads|performance marketing|media buying)\b/i],
  ['SEO', /\b(seo|search engine optimization)\b/i],
  ['copywriting', /\b(copywriting|scriptwriting|ghostwriting)\b/i],
  ['digital marketing', /\b(digital marketing|growth marketing|full-?service marketing)\b/i],
  ['consulting', /\b(consulting|strategy|advisory|brand strategy)\b/i],
  ['AI automation', /\b(ai automation|chatbots?|workflow automation)\b/i],
];

const GENERIC_BUZZWORDS = [
  'supercharge',
  'next-level',
  'next level',
  'elevate your',
  'game changer',
  'unlock your',
  'all-in-one',
  'one-stop',
  'revolutionize',
  'passion meets',
  'cutting-edge',
  'take it to the next',
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'are', 'our',
  'has', 'have', 'not', 'but', 'all', 'can', 'will', 'was', 'its', 'they', 'into',
  'more', 'very', 'than', 'when', 'what', 'who', 'bio', 'profile', 'instagram', 'account',
]);

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

function tokenJaccard(a: string, b: string): number {
  const tokA = extractTokens(a);
  const tokB = extractTokens(b);
  if (tokA.length === 0 || tokB.length === 0) return 0;
  const setA = new Set(tokA);
  const setB = new Set(tokB);
  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap++;
  }
  const union = setA.size + setB.size - overlap;
  return union === 0 ? 0 : overlap / union;
}

function ensureSingleSentence(text: string, maxLen = 175): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const firstSentenceMatch = cleaned.match(/^(.+?[.!?])(?:\s|$)/);
  const base = firstSentenceMatch ? firstSentenceMatch[1].trim() : cleaned;
  const clipped = base.length > maxLen ? `${base.slice(0, maxLen - 3).trim()}...` : base;
  return /[.!?]$/.test(clipped) ? clipped : `${clipped}.`;
}

function detectDetailedServices(text: string): string[] {
  const found: string[] = [];
  for (const [label, regex] of SERVICE_KEYWORDS) {
    if (regex.test(text)) found.push(label);
  }
  return found;
}

function isCommercialNiche(niche: DetectedNiche): boolean {
  return (
    niche === 'creative_agency' ||
    niche === 'real_estate' ||
    niche === 'ecommerce' ||
    niche === 'restaurant_local' ||
    niche === 'saas' ||
    niche === 'coach' ||
    niche === 'service_general'
  );
}

function detectRichNiche(
  snapshot: ProfileRetrievalSnapshot,
  website: WebsiteIntelligence,
  content: ContentAnalysisSummary
): {
  niche: DetectedNiche;
  accountType: AccountType;
  primaryOffering?: PrimaryOffering;
  businessCategory: BusinessCategory;
  classificationEvidence: string[];
} {
  const hasRealSignals = Boolean(
    snapshot.bio ||
      snapshot.category ||
      snapshot.website ||
      website.detectedServices.length > 0 ||
      content.sampleSize > 0
  );

  if (!hasRealSignals) {
    return {
      niche: 'sparse_unknown',
      accountType: 'Account type could not be confidently determined',
      businessCategory: 'Other',
      classificationEvidence: [
        'Insufficient public profile metadata, bio text, website signals, or sampled posts to classify the account reliably.',
      ],
    };
  }

  const corpus = [
    snapshot.bio || '',
    snapshot.category || '',
    snapshot.displayName || '',
    website.title || '',
    website.headline || '',
    website.detectedServices.join(' '),
    snapshot.sampledContent
      .slice(0, 8)
      .map((p) => p.caption || '')
      .join(' '),
  ]
    .join(' ')
    .toLowerCase();

  // Real Estate check first (before generic local business)
  if (
    /\b(real estate|realtor|brokerage?|property|properties|homes? for sale|villas?|apartments?|luxury listings?|open house|commercial real estate|estate agent|mortgage)\b/i.test(
      corpus
    )
  ) {
    return {
      niche: 'real_estate',
      accountType: 'Local Business',
      primaryOffering: 'Local services',
      businessCategory: 'Local Business',
      classificationEvidence: [
        'Retrieved profile, website, or caption text contains explicit real estate and property terminology.',
      ],
    };
  }

  // Creative agency / production studio
  if (
    /\b(creative agency|marketing agency|design studio|production studio|video editing|branding agency|social media agency|creative studio|smm agency|web design agency|media agency|ad agency|content studio)\b/i.test(
      corpus
    )
  ) {
    return {
      niche: 'creative_agency',
      accountType: 'Service Business',
      primaryOffering: 'Services',
      businessCategory: 'Service Business',
      classificationEvidence: [
        'Retrieved signals reference creative, design, content, or marketing agency services.',
      ],
    };
  }

  // Delegate to base classifier using enriched verified data (including category + website + captions)
  const verifiedData = createVerifiedDataObject(snapshot.handle, {
    verifiedUsername: snapshot.handle,
    accountName: snapshot.displayName || snapshot.brandName,
    bio: snapshot.bio,
    website: snapshot.website,
    category: snapshot.category,
    captions: snapshot.sampledContent.map((p) => p.caption || '').filter(Boolean),
    metrics: {
      followers: snapshot.followers,
      following: snapshot.following,
      postsCount: snapshot.postsCount,
    },
    profileMetadataRetrieved:
      snapshot.provenance.bio.status !== 'UNAVAILABLE' ||
      snapshot.provenance.followers.status !== 'UNAVAILABLE' ||
      snapshot.provenance.postsCount.status !== 'UNAVAILABLE',
  });

  const base = classifyAccountFromEvidence(verifiedData);
  let niche: DetectedNiche = 'sparse_unknown';

  if (base.accountType === 'Restaurant / Café / Food Brand' || base.accountType === 'Local Business') {
    niche = 'restaurant_local';
  } else if (base.accountType === 'Product Brand' || base.accountType === 'E-commerce') {
    niche = 'ecommerce';
  } else if (base.accountType === 'Content Creator' || base.accountType === 'Personal Brand' || base.accountType === 'Artist / Creative') {
    niche = 'personal_creator';
  } else if (base.accountType === 'SaaS / Startup') {
    niche = 'saas';
  } else if (base.accountType === 'Coach / Educator') {
    niche = 'coach';
  } else if (base.accountType === 'Service Business') {
    niche = 'service_general';
  }

  // Also check website detected services as a fallback classifier
  if (niche === 'sparse_unknown' && website.detectedServices.length > 0) {
    if (website.detectedServices.includes('real estate')) {
      return {
        niche: 'real_estate',
        accountType: 'Local Business',
        primaryOffering: 'Local services',
        businessCategory: 'Local Business',
        classificationEvidence: ['Bio website foregrounds real estate services or listings.'],
      };
    }
    if (website.detectedServices.includes('ecommerce')) {
      return {
        niche: 'ecommerce',
        accountType: 'E-commerce',
        primaryOffering: 'Physical products',
        businessCategory: 'E-commerce',
        classificationEvidence: ['Bio website contains online storefront and purchasing flows.'],
      };
    }
    if (website.detectedServices.includes('dining')) {
      return {
        niche: 'restaurant_local',
        accountType: 'Restaurant / Café / Food Brand',
        primaryOffering: 'Food/beverages',
        businessCategory: 'Restaurant/F&B',
        classificationEvidence: ['Bio website includes menu, dining, or reservation cues.'],
      };
    }
    if (website.detectedServices.includes('saas')) {
      return {
        niche: 'saas',
        accountType: 'SaaS / Startup',
        primaryOffering: 'Software/SaaS',
        businessCategory: 'SaaS',
        classificationEvidence: ['Bio website describes a software product or platform.'],
      };
    }
    if (
      website.detectedServices.some((s) =>
        ['branding', 'marketing', 'content creation', 'video editing', 'social media management', 'web design', 'graphic design'].includes(s)
      )
    ) {
      return {
        niche: 'creative_agency',
        accountType: 'Service Business',
        primaryOffering: 'Services',
        businessCategory: 'Service Business',
        classificationEvidence: [
          `Bio website highlights agency offerings (${website.detectedServices.slice(0, 3).join(', ')}).`,
        ],
      };
    }
  }

  return {
    niche,
    accountType: base.accountType,
    primaryOffering: base.primaryOffering,
    businessCategory: base.businessCategory,
    classificationEvidence: base.classificationEvidence,
  };
}

function buildGrowthVisibilitySignals(
  snapshot: ProfileRetrievalSnapshot,
  content: ContentAnalysisSummary
): GrowthVisibilitySignals {
  const likesArr = snapshot.sampledContent
    .map((p) => p.likes)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0);
  const commentsArr = snapshot.sampledContent
    .map((p) => p.comments)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0);

  const avgLikes =
    likesArr.length > 0
      ? Math.round(likesArr.reduce((a, b) => a + b, 0) / likesArr.length)
      : null;
  const avgComments =
    commentsArr.length > 0
      ? Math.round(commentsArr.reduce((a, b) => a + b, 0) / commentsArr.length)
      : null;

  let engagementPattern =
    'Public interaction patterns could not be calculated because post engagement counts were unavailable.';
  if (avgLikes !== null && snapshot.followersNumeric && snapshot.followersNumeric > 0) {
    const rate = ((avgLikes + (avgComments || 0)) / snapshot.followersNumeric) * 100;
    engagementPattern = `Sampled public posts average ${avgLikes} likes and ${avgComments ?? 0} comments (~${rate.toFixed(2)}% visible interaction per follower on sampled items).`;
  } else if (avgLikes !== null) {
    engagementPattern = `Sampled public posts average ${avgLikes} likes and ${avgComments ?? 0} comments.`;
  }

  const hasAny =
    snapshot.followers !== null || content.sampleSize > 0 || avgLikes !== null;

  return {
    status:
      snapshot.followers !== null && content.sampleSize >= 4
        ? 'VERIFIED'
        : hasAny
        ? 'PARTIALLY_AVAILABLE'
        : 'UNAVAILABLE',
    followersCount: snapshot.followers,
    recentPostFrequency:
      content.strategyPatterns.medianDaysBetweenPosts !== null
        ? `~1 post every ${content.strategyPatterns.medianDaysBetweenPosts} days (sampled)`
        : null,
    averageLikesSampled: avgLikes,
    averageCommentsSampled: avgComments,
    engagementPattern,
    historicalGrowthNote:
      'Historical follower growth rate cannot be calculated from a single public profile snapshot.',
    privateAnalyticsNotice:
      'Reach, impressions, profile visits, saves, shares, and story views are private Instagram Insights metrics and are not publicly accessible.',
  };
}

function buildAccountHistorySignals(snapshot: ProfileRetrievalSnapshot): AccountHistorySignals {
  const validDates = snapshot.sampledContent
    .map((p) => (p.timestamp ? Date.parse(p.timestamp) : NaN))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);

  const earliestDate = validDates.length > 0 ? new Date(validDates[0]).toISOString().slice(0, 10) : null;

  let restrictionStatus: AccountHistorySignals['restrictionStatus'] = 'UNVERIFIABLE_PUBLICLY';
  let restrictionNote =
    'Account reach restrictions or shadowbans cannot be verified from public profile data alone.';

  if (snapshot.notFound) {
    restrictionStatus = 'NOT_FOUND';
    restrictionNote = 'The requested Instagram handle was reported as not found.';
  } else if (snapshot.isPrivate === true) {
    restrictionStatus = 'PRIVATE_OR_RESTRICTED';
    restrictionNote = 'This account is marked private, limiting public post and caption inspection.';
  } else if (snapshot.retrievalBlockedReason && snapshot.sourcesSucceeded.length === 0) {
    restrictionStatus = 'RETRIEVAL_BLOCKED';
    restrictionNote = `${snapshot.retrievalBlockedReason} This does not indicate an account shadowban.`;
  }

  return {
    earliestAccessiblePostDate: earliestDate,
    isEstimateOnly: Boolean(earliestDate),
    ageNote: earliestDate
      ? `Earliest accessible sampled post is dated ${earliestDate} (approximate estimate only — older posts or creation date may not be visible).`
      : 'Account age could not be estimated because no post timestamps were publicly retrieved.',
    restrictionStatus,
    restrictionNote,
  };
}

function computeEvidenceConfidence(
  snapshot: ProfileRetrievalSnapshot,
  content: ContentAnalysisSummary,
  website: WebsiteIntelligence
): EvidenceConfidence {
  const checks: Array<[string, boolean]> = [
    ['Bio text', snapshot.provenance.bio.status !== 'UNAVAILABLE'],
    ['Follower & post counts', snapshot.provenance.followers.status !== 'UNAVAILABLE' || snapshot.provenance.postsCount.status !== 'UNAVAILABLE'],
    ['Profile category', snapshot.provenance.category.status !== 'UNAVAILABLE'],
    ['Bio website status', snapshot.provenance.website.status !== 'UNAVAILABLE'],
    ['External website content', website.status === 'RETRIEVED'],
    ['Sampled public posts', content.sampleSize > 0],
    ['Caption text & hooks', content.captionIntelligence.status !== 'UNAVAILABLE'],
    ['Visual post media', content.visualIdentity.status !== 'UNAVAILABLE'],
  ];

  const evaluatedDimensions = checks.filter(([, ok]) => ok).map(([label]) => label);
  const unavailableDimensions = checks.filter(([, ok]) => !ok).map(([label]) => label);
  const coveragePercent = Math.round((evaluatedDimensions.length / checks.length) * 100);

  const level: EvidenceConfidence['level'] =
    coveragePercent >= 63 ? 'HIGH' : coveragePercent >= 30 ? 'MEDIUM' : 'LOW';

  const rationale =
    level === 'HIGH'
      ? `Analysis is grounded in ${evaluatedDimensions.length} of ${checks.length} public evidence dimensions.`
      : level === 'MEDIUM'
      ? `Partial public evidence retrieved (${evaluatedDimensions.length}/${checks.length} dimensions); findings stay strictly scoped to observed data.`
      : `Limited public data was accessible from this environment (${evaluatedDimensions.length}/${checks.length} dimensions); unavailable categories were not penalized.`;

  return {
    level,
    coveragePercent,
    evaluatedDimensions,
    unavailableDimensions,
    rationale,
  };
}

function buildEvidenceCandidates(
  snapshot: ProfileRetrievalSnapshot,
  content: ContentAnalysisSummary,
  website: WebsiteIntelligence,
  niche: DetectedNiche
): CandidateFinding[] {
  const candidates: CandidateFinding[] = [];
  const bio = (snapshot.bio || '').trim();
  const bioLower = bio.toLowerCase();
  const bioStatus: AvailabilityStatus = snapshot.provenance.bio.status;
  const bioWords = bio ? bio.split(/\s+/).filter(Boolean).length : 0;

  const hasBioCta = /\b(dm|book|shop|order|click|link|visit|call|email|whatsapp|apply|inquire|menu|reserve|subscribe|download)\b|👇|⬇️|→/i.test(
    bio
  );
  const hasProofInBio = /\b(featured in|award|rated|reviews?|trusted by|\d+\+?\s*(clients|brands|projects|customers|students|sales|properties)|verified|5-?star)\b/i.test(
    bio
  );
  const foundBuzzwords = GENERIC_BUZZWORDS.filter((bw) => bioLower.includes(bw));
  const detailedServices = detectDetailedServices(bio);

  // =========================================================================
  // 1. BIO CLARITY, POSITIONING & SERVICE COMMUNICATION (ONLY WHEN BIO EXISTS)
  // =========================================================================
  if (bio) {
    // Check overstuffed / unfocused service list first (specific individual feedback!)
    if (detailedServices.length >= 4 || (detailedServices.length >= 3 && bioWords >= 24)) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'bio_clarity',
        priorityLevel: 'HIGH',
        evidenceWeight: 9,
        impactWeight: 9,
        category: 'OFFER CLARITY',
        title: 'BIO LISTS TOO MANY SERVICES',
        observation: ensureSingleSentence(
          `Your bio packs ${detailedServices.length} distinct services (${detailedServices.slice(0, 4).join(', ')}) into ${bioWords} words, diluting your primary positioning.`
        ),
        evidence: `Retrieved bio contains ${bioWords} words mentioning: ${detailedServices.join(', ')}.`,
        reasoning: 'Listing many unrelated or broad services forces visitors to guess what the account does best.',
        impact: 'First-time visitors take longer to understand your core offer and who should reach out.',
        recommendation: ensureSingleSentence(
          'Lead with one flagship outcome in the first line and move secondary services to your highlights or website.'
        ),
        evidenceStatus: bioStatus,
      });
    } else if (detailedServices.length >= 1 && detailedServices.length <= 3 && foundBuzzwords.length === 0 && bioWords >= 6) {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'bio_clarity',
        priorityLevel: 'LOW',
        evidenceWeight: 9,
        impactWeight: 8,
        category: 'POSITIONING',
        title: 'CLEAR SERVICE FOCUS',
        observation: ensureSingleSentence(
          `Your bio clearly communicates ${detailedServices.join(', ')} without burying the message in filler.`
        ),
        evidence: `Retrieved bio (${bioWords} words) explicitly specifies: ${detailedServices.join(', ')}.`,
        reasoning: 'Focused service language helps prospective clients self-qualify immediately.',
        impact: 'Stronger first-impression clarity reduces bounce from profile visitors.',
        recommendation: 'Keep this focused positioning consistent across pinned posts and highlights.',
        evidenceStatus: bioStatus,
      });
    } else if (bioWords < 6 && niche !== 'sparse_unknown') {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'bio_clarity',
        priorityLevel: 'MEDIUM',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'BIO CLARITY',
        title: 'BIO POSITIONING IS TOO BRIEF',
        observation: ensureSingleSentence(
          `Your bio is only ${bioWords} word${bioWords === 1 ? '' : 's'}, leaving visitors with limited context on your niche or offer.`
        ),
        evidence: `Retrieved bio length is ${bioWords} words.`,
        reasoning: 'Ultra-short bios rely heavily on the grid alone to explain the account.',
        impact: 'New profile visitors may scroll away without understanding why to follow or inquire.',
        recommendation: ensureSingleSentence(
          'Add one concrete line stating what you offer, who it serves, and what action to take next.'
        ),
        evidenceStatus: bioStatus,
      });
    } else if (bioWords >= 6 && foundBuzzwords.length === 0 && detailedServices.length === 0) {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'bio_clarity',
        priorityLevel: 'LOW',
        evidenceWeight: 7,
        impactWeight: 6,
        category: 'BIO IDENTITY',
        title: 'READABLE PROFILE INTRO',
        observation: ensureSingleSentence(
          `Your bio presents a concise ${bioWords}-word introduction free of generic hype phrases.`
        ),
        evidence: `Retrieved bio contains ${bioWords} words with zero detected cliché buzzwords.`,
        reasoning: 'Plain, grounded language builds more credibility than exaggerated claims.',
        impact: 'Visitors can read your positioning quickly on mobile screens.',
        recommendation: 'Pair the intro with a specific proof point or direct next step.',
        evidenceStatus: bioStatus,
      });
    }

    if (foundBuzzwords.length > 0) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'bio_wording',
        priorityLevel: 'MEDIUM',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'DIFFERENTIATION',
        title: 'GENERIC BUZZWORDS IN BIO',
        observation: ensureSingleSentence(
          `Your bio relies on vague phrases (${foundBuzzwords.slice(0, 2).map((b) => `"${b}"`).join(', ')}) instead of concrete outcomes or proof.`
        ),
        evidence: `Detected generic phrases in retrieved bio: ${foundBuzzwords.join(', ')}.`,
        reasoning: 'Overused marketing slogans fail to distinguish an account from competitors.',
        impact: 'Lowers perceived specificity and trust for discerning buyers.',
        recommendation: ensureSingleSentence(
          'Replace broad buzzwords with specific results, locations, deliverables, or audience cues.'
        ),
        evidenceStatus: bioStatus,
      });
    }

    if (hasProofInBio) {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'bio_proof',
        priorityLevel: 'LOW',
        evidenceWeight: 8,
        impactWeight: 8,
        category: 'SOCIAL PROOF',
        title: 'CREDIBILITY BUILT INTO BIO',
        observation: ensureSingleSentence(
          'Your bio surfaces tangible credibility cues directly above the fold for new visitors.'
        ),
        evidence: 'Retrieved bio includes verifiable proof language (client count, ratings, awards, or features).',
        reasoning: 'Upfront authority signals reduce buyer hesitation before clicking away.',
        impact: 'Increases the likelihood that profile visits turn into link clicks or inquiries.',
        recommendation: 'Back up the bio claim with matching pinned proof posts or client stories.',
        evidenceStatus: bioStatus,
      });
    }

    if (isCommercialNiche(niche) && snapshot.website && !hasBioCta) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'bio_cta',
        priorityLevel: 'MEDIUM',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'CONVERSION CTA',
        title: 'BIO LINK LACKS CLEAR CTA',
        observation: ensureSingleSentence(
          'A website link is present, but the bio gives visitors no explicit prompt explaining why to tap it.'
        ),
        evidence: `Verified bio link (${snapshot.website}) exists without an action verb prompt in bio text.`,
        reasoning: 'Visitors click at higher rates when told the exact destination value (menu, booking, shop, listings).',
        impact: 'Leaves existing profile traffic unconverted.',
        recommendation: ensureSingleSentence(
          'Add a short action line right above your link telling visitors exactly what they will get.'
        ),
        evidenceStatus: bioStatus,
      });
    } else if (hasBioCta && snapshot.website) {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'bio_cta',
        priorityLevel: 'LOW',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'CONVERSION PATH',
        title: 'CLEAR NEXT-STEP PROMPT',
        observation: ensureSingleSentence(
          'Your bio pairs a direct action prompt with an accessible external link.'
        ),
        evidence: 'Retrieved bio includes both CTA phrasing and an active external URL.',
        reasoning: 'Removing guesswork between profile discovery and action improves click-through intent.',
        impact: 'Guides interested visitors smoothly off Instagram to convert.',
        recommendation: 'Verify the linked landing page delivers immediately on the bio promise.',
        evidenceStatus: bioStatus,
      });
    }
  }

  // =========================================================================
  // 2. NICHE-SPECIFIC SIGNALS (ONLY GROUNDED IN ACTUAL BIO/WEBSITE/CONTENT)
  // =========================================================================
  if (niche === 'real_estate' && bio) {
    const mentionsArea = /\b(in|serving|across|area|city|downtown|hills|beach|nyc|la|london|dubai|mumbai|delhi|bangalore|toronto|miami|austin|dallas|chicago|neighborhood|local)\b/i.test(
      bio
    );
    if (!mentionsArea) {
      candidates.push({
        polarity: 'opportunity',
        priorityLevel: 'HIGH',
        evidenceWeight: 8,
        impactWeight: 8,
        category: 'LOCAL POSITIONING',
        title: 'SERVICE AREA NOT IN BIO',
        observation: ensureSingleSentence(
          'Your real estate bio does not state the city or neighborhood market you specialize in.'
        ),
        evidence: 'Retrieved real estate bio lacks explicit geographic location keywords.',
        reasoning: 'Property buyers and sellers search and trust agents anchored to specific neighborhoods.',
        impact: 'Attracting non-local viewers lowers inquiry quality and local discovery.',
        recommendation: ensureSingleSentence(
          'Add your core city, neighborhood, and property focus (buyers, sellers, rentals, or luxury) to line one.'
        ),
        evidenceStatus: bioStatus,
      });
    } else {
      candidates.push({
        polarity: 'strength',
        priorityLevel: 'LOW',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'LOCAL POSITIONING',
        title: 'GEOGRAPHIC FOCUS IS CLEAR',
        observation: ensureSingleSentence(
          'Your bio grounds the real estate profile in a recognizable location for prospective clients.'
        ),
        evidence: 'Retrieved real estate bio explicitly mentions a service area or location.',
        reasoning: 'Local clarity filters in high-intent buyers and sellers.',
        impact: 'Improves local trust and lead relevance.',
        recommendation: 'Reinforce your area focus with neighborhood walkthrough captions.',
        evidenceStatus: bioStatus,
      });
    }
  }

  if (niche === 'restaurant_local' && bio) {
    const mentionsHoursOrLoc = /\b(open|daily|am|pm|mon|tue|wed|thu|fri|sat|sun|st\.|street|road|ave|avenue|located|visit|find us|order|pickup|delivery|reservation|menu)\b/i.test(
      bio
    );
    if (!mentionsHoursOrLoc) {
      candidates.push({
        polarity: 'opportunity',
        priorityLevel: 'HIGH',
        evidenceWeight: 8,
        impactWeight: 8,
        category: 'LOCAL DISCOVERY',
        title: 'VISIT OR ORDER INFO MISSING',
        observation: ensureSingleSentence(
          'Your local business bio lacks quick details on location, hours, menu access, or how to visit.'
        ),
        evidence: 'Retrieved bio does not surface location, operating hours, or ordering instructions.',
        reasoning: 'Local visitors check Instagram specifically to confirm where you are and when to visit.',
        impact: 'Extra friction sends ready-to-buy customers to nearby alternatives.',
        recommendation: ensureSingleSentence(
          'Add your neighborhood, opening hours, and a direct menu or booking link.'
        ),
        evidenceStatus: bioStatus,
      });
    }
  }

  // =========================================================================
  // 3. WEBSITE INTELLIGENCE & BIO-TO-WEBSITE ALIGNMENT (STAGE E)
  // =========================================================================
  if (website.status === 'RETRIEVED') {
    if (website.bioToWebsiteAlignment === 'STRONG') {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'website_alignment',
        priorityLevel: 'LOW',
        evidenceWeight: 9,
        impactWeight: 9,
        category: 'BRAND ALIGNMENT',
        title: 'BIO MATCHES WEBSITE MESSAGE',
        observation: ensureSingleSentence(
          website.alignmentNote
        ),
        evidence: `Retrieved ${website.url} (HTTP ${website.httpStatus}); overlapping terms confirmed.`,
        reasoning: 'Consistent messaging from bio click to homepage confirms visitors landed in the right place.',
        impact: 'Reduces drop-off and reinforces brand professionalism.',
        recommendation: 'Keep headline offers synchronized whenever Instagram positioning updates.',
        evidenceStatus: 'VERIFIED',
      });
    } else if (website.bioToWebsiteAlignment === 'MISMATCH') {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'website_alignment',
        priorityLevel: 'HIGH',
        evidenceWeight: 9,
        impactWeight: 9,
        category: 'MESSAGE MISMATCH',
        title: 'BIO AND WEBSITE DIFFER',
        observation: ensureSingleSentence(website.alignmentNote),
        evidence: `Compared IG bio against ${website.url} (detected site focus: ${website.detectedServices.join(', ') || 'unclassified'}; missing bio terms: ${website.mismatchedTerms.join(', ') || 'none'}).`,
        reasoning: 'Visitors clicking from Instagram expect the linked site to immediately validate what they just read.',
        impact: 'Positioning disconnect lowers conversion and weakens brand trust.',
        recommendation: ensureSingleSentence(
          'Align your homepage hero message and Instagram bio around the exact same primary offer.'
        ),
        evidenceStatus: 'VERIFIED',
      });
    } else if (website.bioToWebsiteAlignment === 'PARTIAL' && website.mismatchedTerms.length > 0) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'website_alignment',
        priorityLevel: 'MEDIUM',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'SITE ALIGNMENT',
        title: 'WEBSITE MISSES BIO OFFERS',
        observation: ensureSingleSentence(
          `Your website highlights some offers, while ${website.mismatchedTerms.slice(0, 3).join(', ')} mentioned in your bio are not clear on the homepage.`
        ),
        evidence: `Inspected ${website.url}; unmatched bio concepts: ${website.mismatchedTerms.join(', ')}.`,
        reasoning: 'Partial overlap creates ambiguity for prospects seeking the specific service advertised on Instagram.',
        impact: 'Some high-intent visitors may leave without realizing you offer what brought them there.',
        recommendation: ensureSingleSentence(
          'Give every offer mentioned in your Instagram bio visible space on the linked landing page.'
        ),
        evidenceStatus: 'VERIFIED',
      });
    }

    if (website.hasCta && website.contactAccessible) {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'website_conversion',
        priorityLevel: 'LOW',
        evidenceWeight: 8,
        impactWeight: 8,
        category: 'CONVERSION READY',
        title: 'WEBSITE READY TO CONVERT',
        observation: ensureSingleSentence(
          `Your linked site exposes clear CTAs (${website.ctaSignals.slice(0, 2).join(', ')}) and direct contact paths (${website.contactChannels.slice(0, 2).join(', ')}).`
        ),
        evidence: `HTTP ${website.httpStatus} from ${website.url} with detected CTA and contact elements.`,
        reasoning: 'Clear actions plus accessible contact methods turn profile traffic into real inquiries.',
        impact: 'Minimizes friction across the final step of the customer journey.',
        recommendation: 'Monitor which Instagram post formats drive the highest-intent inquiries.',
        evidenceStatus: 'VERIFIED',
      });
    } else if (!website.hasCta && isCommercialNiche(niche)) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'website_conversion',
        priorityLevel: 'HIGH',
        evidenceWeight: 8,
        impactWeight: 8,
        category: 'WEBSITE CTA',
        title: 'HOMEPAGE CTA IS WEAK',
        observation: ensureSingleSentence(
          'Your linked website loaded successfully, but no clear booking, shopping, or inquiry CTA stood out in the page copy.'
        ),
        evidence: `Inspected visible HTML copy on ${website.url}; zero standard CTA patterns detected.`,
        reasoning: 'Traffic driven from Instagram needs an unmistakable primary action once the page loads.',
        impact: 'Visitors browse passively and exit without converting.',
        recommendation: ensureSingleSentence(
          'Place one prominent action button (Book, Shop, Menu, or Contact) above the fold on your landing page.'
        ),
        evidenceStatus: 'VERIFIED',
      });
    }
  } else if (website.status === 'NO_WEBSITE_IN_BIO' && isCommercialNiche(niche)) {
    candidates.push({
      polarity: 'opportunity',
      conflictTag: 'website_missing',
      priorityLevel: niche === 'ecommerce' || niche === 'saas' ? 'CRITICAL' : 'HIGH',
      evidenceWeight: 9,
      impactWeight: 9,
      category: 'CONVERSION GATE',
      title: 'NO WEBSITE LINK IN BIO',
      observation: ensureSingleSentence(
        'Verified profile metadata shows no external website link for visitors ready to buy, book, or learn more.'
      ),
      evidence: `Field provenance for bio website is ${snapshot.provenance.website.status} with null value from ${snapshot.provenance.website.source}.`,
      reasoning: 'Commercial accounts lose high-intent leads when there is no self-serve destination outside DMs.',
      impact: 'Forces manual messaging and drops visitors who prefer browsing first.',
      recommendation: ensureSingleSentence(
        'Add a direct link to your storefront, menu, listings, portfolio, or booking page in the bio.'
      ),
      evidenceStatus: 'VERIFIED',
    });
  } else if (
    website.status === 'TEMPORARILY_INACCESSIBLE' ||
    website.status === 'COULD_NOT_RETRIEVE'
  ) {
    if (snapshot.website) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'website_unreachable',
        priorityLevel: 'LOW',
        evidenceWeight: 6,
        impactWeight: 5,
        category: 'WEBSITE ACCESS',
        title: 'BIO LINK UNVERIFIED RIGHT NOW',
        observation: ensureSingleSentence(
          `Your listed website could not be reached during this audit (${website.status === 'TEMPORARILY_INACCESSIBLE' ? 'temporarily inaccessible' : 'retrieval blocked or failed'}).`
        ),
        evidence: `Safe fetch of ${snapshot.website} returned status ${website.status} (HTTP ${website.httpStatus ?? 'none'}).`,
        reasoning: 'Temporary downtime or bot protection prevented page-content comparison without confirming a broken site.',
        impact: 'Bio-to-website alignment could not be verified this run.',
        recommendation: 'Verify the bio link opens quickly on mobile networks.',
        evidenceStatus: 'PARTIALLY_AVAILABLE',
      });
    }
  }

  // =========================================================================
  // 4. CONTENT STRATEGY & CAPTION INTELLIGENCE (STAGE D — ONLY WHEN SAMPLED)
  // =========================================================================
  if (content.sampleSize > 0) {
    const activeBuckets = Object.values(content.intentMix).filter((n) => n > 0).length;

    if (activeBuckets >= 3) {
      candidates.push({
        polarity: 'strength',
        conflictTag: 'content_mix',
        priorityLevel: 'LOW',
        evidenceWeight: 8,
        impactWeight: 8,
        category: 'CONTENT MIX',
        title: 'BALANCED CONTENT VARIETY',
        observation: ensureSingleSentence(
          `Your sampled ${content.sampleSize} posts span ${activeBuckets} distinct intents, avoiding a repetitive feed.`
        ),
        evidence: `Sample intent distribution: ${Object.entries(content.intentMix)
          .filter(([, count]) => count > 0)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}.`,
        reasoning: 'Mixing educational, showcase, entertaining, or informational posts serves both new and warm followers.',
        impact: 'Improves discovery potential while keeping repeat visitors engaged.',
        recommendation: 'Keep rotating formats while anchoring recurring topics to your core offer.',
        evidenceStatus: content.status,
      });
    }

    if (
      content.strategyPatterns.promotionalShare !== null &&
      content.strategyPatterns.promotionalShare >= 65 &&
      content.sampleSize >= 4
    ) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'content_promo',
        priorityLevel: 'HIGH',
        evidenceWeight: 9,
        impactWeight: 8,
        category: 'CONTENT BALANCE',
        title: 'FEED IS HEAVILY PROMOTIONAL',
        observation: ensureSingleSentence(
          `${content.strategyPatterns.promotionalShare}% of your sampled posts read as direct promotions, leaving little room for value or storytelling.`
        ),
        evidence: `${content.intentMix.promotional} of ${content.sampleSize} sampled posts classified as promotional.`,
        reasoning: 'Sales-heavy feeds fatigue non-buying followers and suppress organic sharing.',
        impact: 'Limits new audience discovery between launch periods.',
        recommendation: ensureSingleSentence(
          'Rebalance toward educational, behind-the-scenes, or proof-led posts that earn trust before pitching.'
        ),
        evidenceStatus: content.status,
      });
    }

    if (
      content.strategyPatterns.repetitionScore !== null &&
      content.strategyPatterns.repetitionScore >= 45 &&
      content.sampleSize >= 4
    ) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'content_repetition',
        priorityLevel: 'MEDIUM',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'CAPTION VARIETY',
        title: 'CAPTIONS SOUND REPETITIVE',
        observation: ensureSingleSentence(
          `Sampled captions show high wording overlap (${content.strategyPatterns.repetitionScore}% similarity), risking audience fatigue.`
        ),
        evidence: `Pairwise token similarity across sampled captions averaged ${content.strategyPatterns.repetitionScore}%.`,
        reasoning: 'Reusing near-identical caption templates lowers perceived effort and reader retention.',
        impact: 'Returning followers are more likely to skim past new uploads.',
        recommendation: ensureSingleSentence(
          'Vary opening angles using fresh customer questions, specific results, or quick stories.'
        ),
        evidenceStatus: content.status,
      });
    }

    if (content.captionIntelligence.hookStrengthRate !== null && content.sampleSize >= 3) {
      if (content.captionIntelligence.hookStrengthRate >= 60) {
        candidates.push({
          polarity: 'strength',
          conflictTag: 'caption_hooks',
          priorityLevel: 'LOW',
          evidenceWeight: 8,
          impactWeight: 7,
          category: 'HOOK QUALITY',
          title: 'STRONG OPENING HOOKS',
          observation: ensureSingleSentence(
            `${content.captionIntelligence.hookStrengthRate}% of sampled captions open with specific or curiosity-driven first lines.`
          ),
          evidence: `Evaluated opening lines across ${content.sampleSize} sampled posts.`,
          reasoning: 'Sharp first lines earn the tap on "more" in crowded feeds.',
          impact: 'Supports deeper caption reads and stronger intent signals.',
          recommendation: 'Test pairing your best opening hooks with tighter Reel intros.',
          evidenceStatus: content.captionIntelligence.status,
        });
      } else if (content.captionIntelligence.hookStrengthRate <= 25) {
        candidates.push({
          polarity: 'opportunity',
          conflictTag: 'caption_hooks',
          priorityLevel: 'MEDIUM',
          evidenceWeight: 8,
          impactWeight: 8,
          category: 'HOOK STRATEGY',
          title: 'OPENING LINES LACK HOOKS',
          observation: ensureSingleSentence(
            `Only ${content.captionIntelligence.hookStrengthRate}% of sampled captions open with a clear curiosity or specificity hook.`
          ),
          evidence: `Evaluated opening lines across ${content.sampleSize} sampled captions.`,
          reasoning: 'Generic first lines rarely stop scrollers before Instagram truncates the caption.',
          impact: 'Reduces caption read-through and viewer retention.',
          recommendation: ensureSingleSentence(
            'Lead captions with a sharp question, number, bold claim, or specific takeaway in line one.'
          ),
          evidenceStatus: content.captionIntelligence.status,
        });
      }
    }

    if (
      content.captionIntelligence.ctaRate !== null &&
      content.captionIntelligence.ctaRate < 20 &&
      content.sampleSize >= 4 &&
      isCommercialNiche(niche)
    ) {
      candidates.push({
        polarity: 'opportunity',
        conflictTag: 'caption_cta',
        priorityLevel: 'MEDIUM',
        evidenceWeight: 8,
        impactWeight: 7,
        category: 'CAPTION CTA',
        title: 'POSTS RARELY PROMPT ACTION',
        observation: ensureSingleSentence(
          `Only ${content.captionIntelligence.ctaRate}% of sampled captions invite viewers to comment, save, DM, or click.`
        ),
        evidence: `CTA rate measured at ${content.captionIntelligence.ctaRate}% across ${content.sampleSize} sampled items.`,
        reasoning: 'Without a specific prompt, engaged viewers rarely take the next step.',
        impact: 'Misses warm inquiries and conversation signals on active posts.',
        recommendation: ensureSingleSentence(
          'Close key posts with one simple, relevant prompt tailored to the topic.'
        ),
        evidenceStatus: content.captionIntelligence.status,
      });
    }

    // Cadence ONLY when real timestamp gaps are huge (>= 14 days median)
    if (content.strategyPatterns.medianDaysBetweenPosts !== null) {
      if (content.strategyPatterns.medianDaysBetweenPosts <= 4) {
        candidates.push({
          polarity: 'strength',
          conflictTag: 'cadence',
          priorityLevel: 'LOW',
          evidenceWeight: 8,
          impactWeight: 7,
          category: 'PUBLISHING RHYTHM',
          title: 'ACTIVE PUBLISHING CADENCE',
          observation: ensureSingleSentence(content.strategyPatterns.publishingCadenceNote),
          evidence: `Median gap across sampled post timestamps is ${content.strategyPatterns.medianDaysBetweenPosts} days.`,
          reasoning: 'Steady publishing keeps the account visible to recent followers.',
          impact: 'Maintains momentum across content discovery surfaces.',
          recommendation: 'Protect quality over volume as your library grows.',
          evidenceStatus: content.status,
        });
      } else if (content.strategyPatterns.medianDaysBetweenPosts >= 14) {
        candidates.push({
          polarity: 'opportunity',
          conflictTag: 'cadence',
          priorityLevel: 'MEDIUM',
          evidenceWeight: 8,
          impactWeight: 7,
          category: 'PUBLISHING CADENCE',
          title: 'LONG GAPS BETWEEN POSTS',
          observation: ensureSingleSentence(
            `Sampled posts average ${content.strategyPatterns.medianDaysBetweenPosts} days apart, creating quiet stretches on the feed.`
          ),
          evidence: `Median gap calculated from retrieved post timestamps: ${content.strategyPatterns.medianDaysBetweenPosts} days.`,
          reasoning: 'Multi-week breaks reduce top-of-mind recall between visits.',
          impact: 'Slows compounding audience warmth from returning viewers.',
          recommendation: ensureSingleSentence(
            'Batch 2–3 focused posts ahead of time to shorten multi-week gaps between uploads.'
          ),
          evidenceStatus: content.status,
        });
      }
    }

    // Visual identity (ONLY when real media bytes were inspected via multimodal analysis)
    if (content.visualIdentity.status !== 'UNAVAILABLE') {
      if (
        content.visualIdentity.paletteConsistency === 'high' &&
        (content.visualIdentity.designQuality === 'strong' || content.visualIdentity.brandRecognition === 'strong')
      ) {
        candidates.push({
          polarity: 'strength',
          conflictTag: 'visual_identity',
          priorityLevel: 'LOW',
          evidenceWeight: 9,
          impactWeight: 8,
          category: 'VISUAL IDENTITY',
          title: 'COHESIVE VISUAL SYSTEM',
          observation: ensureSingleSentence(content.visualIdentity.note),
          evidence: `Multimodal visual check: palette=${content.visualIdentity.paletteConsistency}, quality=${content.visualIdentity.designQuality}, recognition=${content.visualIdentity.brandRecognition}.`,
          reasoning: 'Consistent color and layout choices make content recognizable in a fast scroll.',
          impact: 'Elevates perceived brand trust and memorability.',
          recommendation: 'Document these visual rules into reusable templates for future drops.',
          evidenceStatus: content.visualIdentity.status,
        });
      } else if (
        content.visualIdentity.paletteConsistency === 'low' ||
        content.visualIdentity.thumbnailPresentation === 'weak'
      ) {
        candidates.push({
          polarity: 'opportunity',
          conflictTag: 'visual_identity',
          priorityLevel: 'HIGH',
          evidenceWeight: 9,
          impactWeight: 8,
          category: 'VISUAL CONSISTENCY',
          title: 'INCONSISTENT GRID PRESENTATION',
          observation: ensureSingleSentence(content.visualIdentity.note),
          evidence: `Multimodal visual check: palette=${content.visualIdentity.paletteConsistency}, thumbnails=${content.visualIdentity.thumbnailPresentation}.`,
          reasoning: 'Disconnected visual styles weaken instant recognition across sampled posts.',
          impact: 'New visitors perceive the brand as less polished or unified.',
          recommendation: ensureSingleSentence(
            'Standardize a tight color palette, font pairing, and cover layout across your next batch of posts.'
          ),
          evidenceStatus: content.visualIdentity.status,
        });
      }
    }
  }

  // =========================================================================
  // 5. SPARSE / LIMITED PUBLIC EVIDENCE (HONEST BASELINE — ZERO FAKE ROASTING)
  // =========================================================================
  if (
    candidates.length === 0 ||
    (!bio && content.sampleSize === 0 && website.status !== 'RETRIEVED')
  ) {
    if (snapshot.provenance.username.status === 'VERIFIED' && !snapshot.notFound) {
      candidates.push({
        polarity: 'strength',
        priorityLevel: 'LOW',
        evidenceWeight: 6,
        impactWeight: 5,
        category: 'ACCOUNT HANDLE',
        title: 'HANDLE FORMAT VERIFIED',
        observation: ensureSingleSentence(
          `The requested handle ${snapshot.handle} passed Instagram syntax validation and is ready for direct inspection.`
        ),
        evidence: 'Normalized handle syntax checked server-side.',
        reasoning: 'Confirms a valid target profile format before running deeper checks.',
        impact: 'Ensures audit lookups map cleanly to the intended account.',
        recommendation: 'Re-run once public profile metadata or connected Insights are accessible.',
        evidenceStatus: 'PARTIALLY_AVAILABLE',
      });
    }

    if (snapshot.isPrivate === true) {
      candidates.push({
        polarity: 'opportunity',
        priorityLevel: 'LOW',
        evidenceWeight: 9,
        impactWeight: 6,
        category: 'ACCESSIBILITY',
        title: 'ACCOUNT IS PRIVATE',
        observation: ensureSingleSentence(
          'This profile is private, so posts, captions, and content strategy cannot be audited publicly.'
        ),
        evidence: 'Provider reported is_private=true.',
        reasoning: 'Frame.AI respects Instagram privacy settings and does not bypass private access.',
        impact: 'Only public metadata is reflected until the account is switched to public.',
        recommendation: 'Switch to a public creator or business profile if organic brand discovery is a goal.',
        evidenceStatus: 'VERIFIED',
      });
    } else if (!bio && content.sampleSize === 0) {
      const reasonText = snapshot.retrievalBlockedReason
        ? 'Live Instagram metadata was rate-limited or gated behind sign-in during this request.'
        : 'Public bio, website link, and post details were unavailable for this handle during this request.';
      candidates.push({
        polarity: 'opportunity',
        priorityLevel: 'LOW',
        evidenceWeight: 7,
        impactWeight: 5,
        category: 'DATA COVERAGE',
        title: 'PUBLIC DETAILS UNAVAILABLE',
        observation: ensureSingleSentence(
          `${reasonText} Frame.AI avoided guessing missing brand details or inflating flaws.`
        ),
        evidence: `Sources attempted: ${snapshot.sourcesAttempted.join(', ') || 'none'}. Succeeded: ${snapshot.sourcesSucceeded.join(', ') || 'none'}.`,
        reasoning: 'Evaluating unseen bios or posts creates inaccurate advice.',
        impact: 'Scores reflect a neutral baseline rather than penalties for unretrieved data.',
        recommendation: 'Try again shortly or connect a Business/Creator Instagram account for full post-level auditing.',
        evidenceStatus: 'UNAVAILABLE',
      });
    }
  }

  return candidates;
}

/**
 * Stage G: Cross-Validation & Anti-Hallucination Pass
 * - Deduplicates similar findings
 * - Eliminates contradictory strength/opportunity pairs on the same tag
 * - Removes ungrounded filler wording
 * - Permits asymmetric counts (does NOT force equal pros & cons!)
 */
function crossValidateFindings(candidates: CandidateFinding[]): {
  strengths: CandidateFinding[];
  opportunities: CandidateFinding[];
} {
  const FILLER_REGEX = /\b(post more consistently|be more consistent|engage more with your audience|keep up the good work|stay active)\b/i;

  const cleaned = candidates.filter((c) => {
    if (FILLER_REGEX.test(c.observation)) return false;
    if (!c.title.trim() || !c.observation.trim()) return false;
    return true;
  });

  // Resolve same-tag contradictions (higher evidenceWeight wins; ties keep opportunity if VERIFIED)
  const byTag = new Map<string, CandidateFinding>();
  const untagged: CandidateFinding[] = [];

  for (const c of cleaned) {
    if (!c.conflictTag) {
      untagged.push(c);
      continue;
    }
    const existing = byTag.get(c.conflictTag);
    if (!existing) {
      byTag.set(c.conflictTag, c);
      continue;
    }
    const existingScore = existing.evidenceWeight * existing.impactWeight;
    const nextScore = c.evidenceWeight * c.impactWeight;
    if (nextScore > existingScore) {
      byTag.set(c.conflictTag, c);
    }
  }

  const dedupeList = (items: CandidateFinding[], maxCount: number): CandidateFinding[] => {
    const sorted = [...items].sort(
      (a, b) => b.evidenceWeight * b.impactWeight - a.evidenceWeight * a.impactWeight
    );
    const out: CandidateFinding[] = [];
    for (const item of sorted) {
      if (out.length >= maxCount) break;
      const isDup = out.some(
        (prev) =>
          prev.title.toLowerCase() === item.title.toLowerCase() ||
          tokenJaccard(prev.observation, item.observation) >= 0.62
      );
      if (!isDup) out.push(item);
    }
    return out;
  };

  const resolved = [...untagged, ...byTag.values()];
  const strengths = dedupeList(
    resolved.filter((c) => c.polarity === 'strength'),
    4
  );
  const opportunities = dedupeList(
    resolved.filter((c) => c.polarity === 'opportunity'),
    4
  );

  // Guard cross-polarity contradiction: never praise website alignment AND say no website
  const hasMissingWebsiteOpp = opportunities.some((o) => o.conflictTag === 'website_missing');
  const filteredStrengths = hasMissingWebsiteOpp
    ? strengths.filter((s) => s.conflictTag !== 'website_alignment' && s.conflictTag !== 'website_conversion')
    : strengths;

  return {
    strengths: filteredStrengths,
    opportunities,
  };
}

/**
 * Stage H: Evidence-aware intelligent scoring
 * Preserves the exact /10 pillar contract (overallScore10 = avg of 4 primary pillars)
 * while refusing to penalize categories simply because data is UNAVAILABLE.
 */
function mapFindingToPillars(category: string, title = ''): {
  profileIdentity: boolean;
  contentStrategy: boolean;
  reelPerformance: boolean;
  brandPresentation: boolean;
  engagement: boolean;
  consistency: boolean;
} {
  const key = `${category} ${title}`.toUpperCase();
  const profileIdentity =
    /\b(OFFER|BIO|PROFILE|POSITIONING|LOCAL|GATE|CTA|CONVERSION|LEAD|INQUIRY|BOOKING|CONTACT|SETUP)\b/.test(
      key
    );
  const contentStrategy =
    /\b(CONTENT|CAPTION|MIX|STRATEGY|EDUCATIONAL|PROMO|PILLAR|SERIES|STORY|TOPIC|DISCOVERY|TAG)\b/.test(
      key
    );
  const reelPerformance =
    /\b(REEL|VIDEO|HOOK|RETENTION|ASMR|SHORT|FORMAT|CADENCE|RHYTHM|PUBLISHING)\b/.test(key);
  const brandPresentation =
    /\b(BRAND|VISUAL|GRID|HIGHLIGHT|STYLE|DESIGN|IDENTITY|MISMATCH|ALIGNMENT|WEBSITE|SITE|DIFFERENTIATION|PRESENTATION|AESTHETIC)\b/.test(
      key
    );
  const engagement =
    /\b(PROOF|CREDIBILITY|TRUST|CASE|TESTIMONIAL|REVIEW|AUTHORITY|ENGAGEMENT|COMMUNITY|CTA|SOCIAL|DEMAND|SHOWCASE)\b/.test(
      key
    );
  const consistency =
    /\b(CADENCE|RHYTHM|PUBLISHING|CONSISTENCY|MIX|VARIETY|REPETIT|HIGHLIGHT|STRUCTURE)\b/.test(key);

  // If a free-form category didn't match any specific pillar, apply to the primary two strategy pillars
  if (!profileIdentity && !contentStrategy && !reelPerformance && !brandPresentation) {
    return {
      profileIdentity: true,
      contentStrategy: true,
      reelPerformance: false,
      brandPresentation: false,
      engagement,
      consistency,
    };
  }

  return {
    profileIdentity,
    contentStrategy,
    reelPerformance,
    brandPresentation,
    engagement,
    consistency,
  };
}

function calculateEvidenceAwareScore(
  strengths: CandidateFinding[],
  opportunities: CandidateFinding[],
  content: ContentAnalysisSummary,
  website: WebsiteIntelligence,
  snapshot: ProfileRetrievalSnapshot
): FrameScoreBreakdown {
  // Calibrated baseline before applying verified/partial findings
  let profileIdentity = 74;
  let contentStrategy = 74;
  let reelPerformance = 74;
  let brandPresentation = 74;
  let engagement = 74;
  let consistency = 74;

  const actionableOpps = opportunities.filter(
    (o) =>
      o.evidenceStatus !== 'UNAVAILABLE' &&
      o.category !== 'DATA COVERAGE' &&
      o.category !== 'ACCESSIBILITY'
  );
  const meaningfulStrengths = strengths.filter(
    (s) => s.evidenceStatus !== 'UNAVAILABLE' && s.category !== 'ACCOUNT HANDLE'
  );

  // Apply verified/partial strengths upward
  for (const s of meaningfulStrengths) {
    const bonus = s.evidenceStatus === 'VERIFIED' ? 6 : 4;
    const targets = mapFindingToPillars(s.category, s.title);
    if (targets.profileIdentity) profileIdentity += bonus;
    if (targets.contentStrategy) contentStrategy += bonus;
    if (targets.reelPerformance) reelPerformance += Math.round(bonus * 0.8);
    if (targets.brandPresentation) brandPresentation += bonus;
    if (targets.engagement) engagement += Math.round(bonus * 0.7);
    if (targets.consistency) consistency += Math.round(bonus * 0.8);
  }

  // Apply ONLY evidence-backed / actionable opportunities (skip UNAVAILABLE / access notes!)
  for (const o of actionableOpps) {
    const basePenalty =
      o.priorityLevel === 'CRITICAL'
        ? 12
        : o.priorityLevel === 'HIGH'
        ? 8
        : o.priorityLevel === 'MEDIUM'
        ? 5
        : 2;
    const penalty =
      o.evidenceStatus === 'VERIFIED' ? basePenalty : Math.max(2, Math.round(basePenalty * 0.7));
    const targets = mapFindingToPillars(o.category, o.title);
    if (targets.profileIdentity) profileIdentity -= penalty;
    if (targets.contentStrategy) contentStrategy -= penalty;
    if (targets.reelPerformance) reelPerformance -= Math.round(penalty * 0.75);
    if (targets.brandPresentation) brandPresentation -= penalty;
    if (targets.engagement) engagement -= Math.round(penalty * 0.5);
    if (targets.consistency) consistency -= Math.round(penalty * 0.6);
  }

  // Objective nudges from actual retrieved content telemetry
  if (content.sampleSize > 0) {
    if (content.reelsSampled >= 3) reelPerformance += 4;
    if (content.captionIntelligence.readabilityScore !== null) {
      if (content.captionIntelligence.readabilityScore >= 80) contentStrategy += 3;
      else if (content.captionIntelligence.readabilityScore <= 50) contentStrategy -= 4;
    }
    if (content.captionIntelligence.hookStrengthRate !== null) {
      if (content.captionIntelligence.hookStrengthRate >= 60) reelPerformance += 3;
      else if (content.captionIntelligence.hookStrengthRate <= 25) reelPerformance -= 4;
    }
    if (content.visualIdentity.status !== 'UNAVAILABLE') {
      if (content.visualIdentity.designQuality === 'strong') brandPresentation += 5;
      else if (content.visualIdentity.designQuality === 'weak') brandPresentation -= 6;
    }
  }

  if (website.status === 'RETRIEVED') {
    if (website.bioToWebsiteAlignment === 'STRONG') brandPresentation += 4;
    else if (website.bioToWebsiteAlignment === 'MISMATCH') brandPresentation -= 5;
    if (website.hasCta && website.contactAccessible) profileIdentity += 4;
  }

  // Only fall back to a calm neutral baseline when there is NO live evidence AND NO actionable findings
  const hasRealSignals =
    snapshot.provenance.bio.status !== 'UNAVAILABLE' ||
    content.sampleSize > 0 ||
    website.status === 'RETRIEVED' ||
    meaningfulStrengths.length > 0 ||
    actionableOpps.length > 0;

  if (!hasRealSignals) {
    profileIdentity = 70;
    contentStrategy = 70;
    reelPerformance = 70;
    brandPresentation = 70;
    engagement = 70;
    consistency = 70;
  }

  const clamp = (n: number) => Math.max(38, Math.min(96, Math.round(n)));
  profileIdentity = clamp(profileIdentity);
  contentStrategy = clamp(contentStrategy);
  reelPerformance = clamp(reelPerformance);
  brandPresentation = clamp(brandPresentation);
  engagement = clamp(engagement);
  consistency = clamp(consistency);

  const toTen = (val: number) => Math.round((val / 10) * 10) / 10;
  const profileIdentity10 = toTen(profileIdentity);
  const contentStrategy10 = toTen(contentStrategy);
  const reelPerformance10 = toTen(reelPerformance);
  const brandPresentation10 = toTen(brandPresentation);

  const overallScore10 =
    Math.round(
      ((profileIdentity10 + contentStrategy10 + reelPerformance10 + brandPresentation10) / 4) * 10
    ) / 10;
  const overallScore = Math.round(overallScore10 * 10);

  const scoreStatus: FrameScoreBreakdown['scoreStatus'] =
    overallScore10 >= 8.5
      ? 'MARKET LEADER'
      : overallScore10 >= 7.5
      ? 'STRONG BASELINE'
      : overallScore10 >= 6.0
      ? 'NEEDS HOOK ARCHITECTURE'
      : 'CRITICAL BOTTLENECK';

  return {
    profileIdentity,
    contentStrategy,
    reelPerformance,
    engagement,
    consistency,
    brandPresentation,
    overallScore,
    profileIdentity10,
    contentStrategy10,
    reelPerformance10,
    brandPresentation10,
    overallScore10,
    scoreStatus,
  };
}

/**
 * Stage I: Gemini-powered analysis & concise phrasing via Interactions API.
 * Supports both GEMINI_KEY and GEMINI_API_KEY using fast gemini-3.5-flash-lite.
 * - When live evidence coverage >= 35%: tightens and refines verified findings strictly.
 * - When live Instagram metadata was rate-limited/unavailable: generates a tailored,
 *   handle-specific strategic audit brief (keeping fieldProvenance strictly UNAVAILABLE
 *   and never inventing follower counts, post counts, private reach metrics, or shadowbans).
 */
async function enhanceReportWithGemini(params: {
  handle: string;
  brandName: string;
  niche: DetectedNiche;
  strengths: CandidateFinding[];
  opportunities: CandidateFinding[];
  evidenceSummary: string;
  geminiStatus: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
  coveragePercent: number;
  retrievalBlockedReason: string | null;
}): Promise<{
  strengths: CandidateFinding[];
  opportunities: CandidateFinding[];
  aiNextSteps?: PracticalNextStep[];
  aiHelpSentence?: string;
  aiFocusLabel?: string;
  geminiUsed: boolean;
  geminiStatus: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
}> {
  const apiKey = getGeminiApiKey();
  if (!apiKey || params.geminiStatus === 'QUOTA_LIMITED') {
    return {
      strengths: params.strengths,
      opportunities: params.opportunities,
      geminiUsed: false,
      geminiStatus: apiKey ? params.geminiStatus : 'NOT_CONFIGURED',
    };
  }

  const ai = createGeminiClient(apiKey);
  if (!ai) {
    return {
      strengths: params.strengths,
      opportunities: params.opportunities,
      geminiUsed: false,
      geminiStatus: 'NOT_CONFIGURED',
    };
  }

  const FORBIDDEN_CLAIMS =
    /\b(shadowban|shadow-ban|reach dropped|impressions|saves rate|story views|\d+[kmb]?\s+followers?|\d+\s+posts?\s+total)\b/i;

  try {
    // Mode A: Live profile evidence retrieved -> refine & tighten findings strictly from evidence
    if (params.coveragePercent >= 35 && (params.strengths.length > 0 || params.opportunities.length > 0)) {
      const prompt = `Tighten the wording of these verified Instagram audit findings for ${params.handle} (${params.niche}).
Rules:
- Keep the exact same count and meaning of strengths and opportunities.
- Do NOT invent new metrics, reach, impressions, shadowbans, followers, websites, or flaws.
- Each observation must be ONE short, sharp, plain-English sentence (under 22 words).
- Each title must be 2–5 words UPPERCASE.

Verified evidence context: ${params.evidenceSummary}
Input strengths: ${JSON.stringify(params.strengths.map((s) => ({ title: s.title, observation: s.observation })))}
Input opportunities: ${JSON.stringify(params.opportunities.map((o) => ({ title: o.title, observation: o.observation })))}`;

      const aiPromise = ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              strengths: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    observation: { type: 'string' },
                  },
                  required: ['title', 'observation'],
                },
              },
              opportunities: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    observation: { type: 'string' },
                  },
                  required: ['title', 'observation'],
                },
              },
            },
            required: ['strengths', 'opportunities'],
          },
        },
        store: false,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini polish timeout')), 7500)
      );

      const interaction = await Promise.race([aiPromise, timeoutPromise]);
      const raw = interaction?.output_text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        const nextStrengths = params.strengths.map((item, idx) => {
          const polished = parsed?.strengths?.[idx];
          if (!polished?.title || !polished?.observation) return item;
          if (FORBIDDEN_CLAIMS.test(polished.observation)) return item;
          return {
            ...item,
            title: String(polished.title).trim().toUpperCase().slice(0, 48),
            observation: ensureSingleSentence(String(polished.observation), 160),
          };
        });

        const nextOpportunities = params.opportunities.map((item, idx) => {
          const polished = parsed?.opportunities?.[idx];
          if (!polished?.title || !polished?.observation) return item;
          if (FORBIDDEN_CLAIMS.test(polished.observation)) return item;
          return {
            ...item,
            title: String(polished.title).trim().toUpperCase().slice(0, 48),
            observation: ensureSingleSentence(String(polished.observation), 160),
          };
        });

        return {
          strengths: nextStrengths,
          opportunities: nextOpportunities,
          geminiUsed: true,
          geminiStatus: 'AVAILABLE',
        };
      }
    }

    // Mode B: Live Instagram metadata was gated/rate-limited -> generate a genuinely tailored,
    // handle-specific strategic audit using Gemini (zero fabricated follower/post/private numbers!)
    const strategicPrompt = `You are Frame.AI, a senior Instagram brand strategist at Frame2Byte.
The user requested an audit for Instagram handle "${params.handle}" (brand clue from handle: "${params.brandName}").
Live Instagram metadata could not be retrieved right now (${params.retrievalBlockedReason || 'public metadata unavailable'}).

Generate a sharp, specific, genuinely helpful strategic Instagram audit tailored directly to the brand/niche implied by "${params.handle}" / "${params.brandName}".
Strict honesty rules:
- NEVER invent follower counts, following counts, post counts, view counts, bio quotes, website URLs, reach, impressions, saves, or shadowbans.
- Do NOT claim you literally viewed their bio, reels, or highlights; phrase observations around typical positioning, content hook, and conversion priorities for this handle's likely niche.
- Return inferredFocus as a concise 2–4 word niche label (e.g. "Creative Production Studio", "Artisan Bakery Brand").
- Return 2–3 distinct strengths/opportunities anchored in the handle and niche (e.g. handle clarity, positioning angle, niche demand).
- Return 3 distinct, specific, non-generic growth priorities with priorityLevel (CRITICAL, HIGH, or MEDIUM), category chosen from ["PROFILE IDENTITY", "CONTENT STRATEGY", "REEL PERFORMANCE", "BRAND PRESENTATION", "CONVERSION PATH", "SOCIAL PROOF", "DISCOVERY"], title (2–5 words uppercase), one crisp sentence observation (under 20 words), and one crisp sentence recommendation (under 22 words).
- Return 3 practical nextSteps with short action title and one-sentence detail.
- Return 1 concise helpSentence in Frame2Byte voice (starting with "Frame2Byte can..." or explaining how Frame2Byte helps ${params.handle} turn attention into inquiries — never say "I can help").`;

    const aiPromise = ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: strategicPrompt,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            inferredFocus: { type: 'string' },
            strengths: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  category: {
                    type: 'string',
                    enum: [
                      'PROFILE IDENTITY',
                      'CONTENT STRATEGY',
                      'REEL PERFORMANCE',
                      'BRAND PRESENTATION',
                      'CONVERSION PATH',
                      'SOCIAL PROOF',
                      'DISCOVERY',
                    ],
                  },
                  observation: { type: 'string' },
                },
                required: ['title', 'category', 'observation'],
              },
            },
            opportunities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  category: {
                    type: 'string',
                    enum: [
                      'PROFILE IDENTITY',
                      'CONTENT STRATEGY',
                      'REEL PERFORMANCE',
                      'BRAND PRESENTATION',
                      'CONVERSION PATH',
                      'SOCIAL PROOF',
                      'DISCOVERY',
                    ],
                  },
                  priorityLevel: { type: 'string', enum: ['CRITICAL', 'HIGH', 'MEDIUM'] },
                  observation: { type: 'string' },
                  recommendation: { type: 'string' },
                },
                required: ['title', 'category', 'priorityLevel', 'observation', 'recommendation'],
              },
            },
            nextSteps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  action: { type: 'string' },
                  detail: { type: 'string' },
                },
                required: ['action', 'detail'],
              },
            },
            helpSentence: { type: 'string' },
          },
          required: ['inferredFocus', 'strengths', 'opportunities', 'nextSteps', 'helpSentence'],
        },
      },
      store: false,
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Gemini generation timeout')), 12000)
    );

    const interaction = await Promise.race([aiPromise, timeoutPromise]);
    const raw = interaction?.output_text?.trim();
    if (raw) {
      const parsed = JSON.parse(raw);

      const genStrengths: CandidateFinding[] = (Array.isArray(parsed.strengths) ? parsed.strengths : [])
        .slice(0, 3)
        .filter((s: any) => s?.title && s?.observation && !FORBIDDEN_CLAIMS.test(String(s.observation)))
        .map((s: any) => ({
          polarity: 'strength' as const,
          priorityLevel: 'LOW' as const,
          evidenceWeight: 7,
          impactWeight: 6,
          category: String(s.category || 'BRAND FOCUS').trim().toUpperCase().slice(0, 24),
          title: String(s.title).trim().toUpperCase().slice(0, 48),
          observation: ensureSingleSentence(String(s.observation), 155),
          evidence: 'Handle-based strategic assessment (live Instagram metadata was gated during this request).',
          reasoning: 'Derived from handle clarity and likely audience expectations without inventing private metrics.',
          impact: 'Supports sharper first-impression positioning.',
          recommendation: 'Validate this positioning directly against your top-performing pinned posts.',
          evidenceStatus: 'PARTIALLY_AVAILABLE' as const,
        }));

      const genOpps: CandidateFinding[] = (Array.isArray(parsed.opportunities) ? parsed.opportunities : [])
        .slice(0, 3)
        .filter(
          (o: any) =>
            o?.title &&
            o?.observation &&
            o?.recommendation &&
            !FORBIDDEN_CLAIMS.test(String(o.observation)) &&
            !FORBIDDEN_CLAIMS.test(String(o.recommendation))
        )
        .map((o: any) => {
          const prio: VulnerabilityPriority =
            o.priorityLevel === 'CRITICAL' || o.priorityLevel === 'HIGH' || o.priorityLevel === 'MEDIUM'
              ? o.priorityLevel
              : 'HIGH';
          return {
            polarity: 'opportunity' as const,
            priorityLevel: prio,
            evidenceWeight: 7,
            impactWeight: 8,
            category: String(o.category || 'CONTENT STRATEGY').trim().toUpperCase().slice(0, 24),
            title: String(o.title).trim().toUpperCase().slice(0, 48),
            observation: ensureSingleSentence(String(o.observation), 155),
            evidence: 'Strategic audit generated via Gemini using the requested handle context (live profile fields remained unverified).',
            reasoning: 'Highlights high-leverage improvements typical for this positioning angle.',
            impact: 'Directly strengthens profile clarity, hook retention, and visitor-to-lead flow.',
            recommendation: ensureSingleSentence(String(o.recommendation), 155),
            evidenceStatus: 'PARTIALLY_AVAILABLE' as const,
          };
        });

      const genSteps: PracticalNextStep[] = (Array.isArray(parsed.nextSteps) ? parsed.nextSteps : [])
        .slice(0, 3)
        .filter((st: any) => st?.action && st?.detail)
        .map((st: any, idx: number) => ({
          stepNumber: idx + 1,
          action: String(st.action).trim().slice(0, 64),
          detail: ensureSingleSentence(String(st.detail), 155),
        }));

      if (genStrengths.length > 0 && genOpps.length > 0) {
        const cleanHelp =
          typeof parsed.helpSentence === 'string' && !FORBIDDEN_CLAIMS.test(parsed.helpSentence)
            ? ensureSingleSentence(parsed.helpSentence, 220)
            : undefined;
        let cleanFocus: string | undefined;
        if (typeof parsed.inferredFocus === 'string') {
          const rawFocus = parsed.inferredFocus.trim();
          cleanFocus = rawFocus.length > 80 ? rawFocus.slice(0, 80).replace(/\s+\S*$/, '') : rawFocus;
        }
        return {
          strengths: genStrengths,
          opportunities: genOpps,
          aiNextSteps: genSteps.length > 0 ? genSteps : undefined,
          aiHelpSentence: cleanHelp,
          aiFocusLabel: cleanFocus || undefined,
          geminiUsed: true,
          geminiStatus: 'AVAILABLE',
        };
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg)) {
      return {
        strengths: params.strengths,
        opportunities: params.opportunities,
        geminiUsed: false,
        geminiStatus: 'QUOTA_LIMITED',
      };
    }
    console.warn('Frame.AI Gemini enhancement notice:', msg.slice(0, 140));
  }

  return {
    strengths: params.strengths,
    opportunities: params.opportunities,
    geminiUsed: false,
    geminiStatus: params.geminiStatus,
  };
}

/**
 * Stages F, G, H, I:
 * Produces a fully backwards-compatible StructuredDiagnosticReport backed by
 * individual evidence, cross-validation, anti-hallucination, and transparent provenance.
 */
export async function buildEvidenceBackedReport(params: {
  snapshot: ProfileRetrievalSnapshot;
  contentAnalysis: ContentAnalysisSummary;
  websiteIntelligence: WebsiteIntelligence;
  geminiStatus: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
  cacheHit?: boolean;
}): Promise<StructuredDiagnosticReport> {
  const { snapshot, contentAnalysis, websiteIntelligence } = params;

  const { niche, accountType, primaryOffering, businessCategory, classificationEvidence } =
    detectRichNiche(snapshot, websiteIntelligence, contentAnalysis);

  const evidenceConfidence = computeEvidenceConfidence(
    snapshot,
    contentAnalysis,
    websiteIntelligence
  );
  const growthVisibility = buildGrowthVisibilitySignals(snapshot, contentAnalysis);
  const accountHistory = buildAccountHistorySignals(snapshot);

  // Stage F: Build individual evidence-backed findings
  const rawCandidates = buildEvidenceCandidates(
    snapshot,
    contentAnalysis,
    websiteIntelligence,
    niche
  );

  // Stage G: Cross-validate & remove contradictions / filler
  let { strengths, opportunities } = crossValidateFindings(rawCandidates);

  // Stage I: Gemini-powered refinement (with live evidence) or tailored strategic audit (when IG metadata is gated)
  const enhanced = await enhanceReportWithGemini({
    handle: snapshot.handle,
    brandName: snapshot.brandName,
    niche,
    strengths,
    opportunities,
    evidenceSummary: `evaluated=[${evidenceConfidence.evaluatedDimensions.join(', ')}]; unavailable=[${evidenceConfidence.unavailableDimensions.join(', ')}]`,
    geminiStatus: params.geminiStatus,
    coveragePercent: evidenceConfidence.coveragePercent,
    retrievalBlockedReason: snapshot.retrievalBlockedReason,
  });

  if (enhanced.geminiUsed) {
    const revalidated = crossValidateFindings([...enhanced.strengths, ...enhanced.opportunities]);
    strengths = revalidated.strengths;
    opportunities = revalidated.opportunities;
  }

  // Stage H: Evidence-aware /10 scoring
  const frameScore = calculateEvidenceAwareScore(
    strengths,
    opportunities,
    contentAnalysis,
    websiteIntelligence,
    snapshot
  );

  // Map back to legacy fields seamlessly (NO UI changes!)
  const whatsWorking = strengths.map((s) => ensureSingleSentence(s.observation, 150));

  const growthOpportunities: GrowthOpportunity[] = opportunities.map((o, idx) => ({
    priority: idx + 1,
    priorityLevel: o.priorityLevel,
    category: o.category,
    title: o.title,
    diagnosis: ensureSingleSentence(o.observation, 160),
    observation: ensureSingleSentence(o.observation, 160),
    opportunity: ensureSingleSentence(o.recommendation, 160),
    whyItMatters: ensureSingleSentence(o.impact, 140),
    explanation: ensureSingleSentence(o.reasoning, 160),
  }));

  const actionableOpps = opportunities.filter(
    (o) => o.category !== 'DATA COVERAGE' && o.category !== 'ACCESSIBILITY'
  );
  const nextSteps: PracticalNextStep[] =
    enhanced.aiNextSteps && enhanced.aiNextSteps.length > 0
      ? enhanced.aiNextSteps
      : actionableOpps.length > 0
      ? actionableOpps.slice(0, 3).map((o, idx) => ({
          stepNumber: idx + 1,
          action: o.title
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          detail: ensureSingleSentence(o.recommendation, 150),
        }))
      : [
          {
            stepNumber: 1,
            action:
              evidenceConfidence.level === 'LOW'
                ? 'Enable Deeper Profile Access'
                : 'Maintain Current Brand Alignment',
            detail:
              evidenceConfidence.level === 'LOW'
                ? 'Re-run when public metadata is accessible or connect an official Instagram Business account for post-level auditing.'
                : 'Keep testing new opening hooks while preserving the strengths confirmed in this report.',
          },
        ];

  const topOpp = actionableOpps[0];
  const helpSentence =
    enhanced.aiHelpSentence ||
    (topOpp
      ? ensureSingleSentence(
          `Your biggest lever is addressing ${topOpp.title.toLowerCase()}—Frame2Byte can turn that into a structured creative and conversion system for ${snapshot.handle}.`,
          220
        )
      : evidenceConfidence.level === 'LOW'
      ? `Only limited public signals were accessible for ${snapshot.handle} during this run; Frame2Byte can perform a full hands-on profile, content, and funnel review with your team.`
      : `${snapshot.handle} already shows solid fundamentals—Frame2Byte can help scale your highest-performing content formats and conversion pathways.`);

  const verifiedAccount: VerifiedAccountInfo = {
    username: snapshot.cleanUsername,
    handle: snapshot.handle,
    fullName: snapshot.displayName || snapshot.brandName,
    profileUrl: snapshot.profileUrl,
    avatarUrl: snapshot.profilePicture || undefined,
    followers: snapshot.followers,
    following: snapshot.following,
    postsCount: snapshot.postsCount,
    bio: snapshot.bio,
    externalUrl: snapshot.website,
    profileMetadataRetrieved:
      snapshot.provenance.bio.status !== 'UNAVAILABLE' ||
      snapshot.provenance.followers.status !== 'UNAVAILABLE' ||
      snapshot.provenance.postsCount.status !== 'UNAVAILABLE' ||
      snapshot.provenance.website.status !== 'UNAVAILABLE',
    businessCategory,
    accountType,
    primaryOffering,
    categoryWeightingNote:
      niche === 'sparse_unknown'
        ? enhanced.aiFocusLabel
          ? `AI strategic review (${enhanced.aiFocusLabel}) — live public metrics were unretrieved.`
          : `Evidence confidence: ${evidenceConfidence.level} (${evidenceConfidence.coveragePercent}% coverage). Unavailable fields were not penalized.`
        : `Calibrated for ${accountType} (${evidenceConfidence.level} evidence confidence, ${evidenceConfidence.coveragePercent}% coverage).`,
    classificationEvidence,
    verifiedDataPoints: evidenceConfidence.evaluatedDimensions,
  };

  const profileAnalysis: ProfileCustomerViewAnalysis = {
    metrics: [
      {
        label: 'Bio Clarity',
        score: frameScore.profileIdentity,
        insight:
          snapshot.provenance.bio.status !== 'UNAVAILABLE'
            ? ensureSingleSentence(
                opportunities.find((o) => o.conflictTag === 'bio_clarity')?.observation ||
                  strengths.find((s) => s.conflictTag === 'bio_clarity')?.observation ||
                  'Bio copy evaluated against customer decision clarity.',
                130
              )
            : 'Bio text was unavailable; neutral baseline applied.',
      },
      {
        label: 'Conversion Gate',
        score:
          websiteIntelligence.status === 'RETRIEVED'
            ? websiteIntelligence.hasCta && websiteIntelligence.contactAccessible
              ? 88
              : 68
            : websiteIntelligence.status === 'NO_WEBSITE_IN_BIO'
            ? 50
            : 70,
        insight: ensureSingleSentence(websiteIntelligence.alignmentNote, 130),
      },
      {
        label: 'Brand Identity',
        score: frameScore.brandPresentation,
        insight:
          contentAnalysis.visualIdentity.status !== 'UNAVAILABLE'
            ? ensureSingleSentence(contentAnalysis.visualIdentity.note, 130)
            : websiteIntelligence.status === 'RETRIEVED'
            ? ensureSingleSentence(websiteIntelligence.alignmentNote, 130)
            : 'Visual post media was unavailable; neutral baseline applied.',
      },
    ],
    genericAiWordingDetected: opportunities.some((o) => o.conflictTag === 'bio_wording'),
    genericWordingNote: opportunities.find((o) => o.conflictTag === 'bio_wording')?.observation,
    visualConsistencyScore:
      contentAnalysis.visualIdentity.status !== 'UNAVAILABLE'
        ? contentAnalysis.visualIdentity.paletteConsistency === 'high'
          ? 88
          : contentAnalysis.visualIdentity.paletteConsistency === 'moderate'
          ? 70
          : 50
        : undefined,
    visualConsistencyNote:
      contentAnalysis.visualIdentity.status !== 'UNAVAILABLE'
        ? contentAnalysis.visualIdentity.note
        : undefined,
  };

  const reelAnalysis: ReelAnalysisData | undefined =
    contentAnalysis.reelsSampled > 0
      ? {
          hasVerifiedReelMetrics: false, // View counts require Insights or explicit play_count
          reelsAnalyzed: contentAnalysis.reelsSampled,
          reelConsistency: contentAnalysis.strategyPatterns.publishingCadenceNote,
          reelPerformanceScore: frameScore.reelPerformance,
          contentToOfferAlignment:
            websiteIntelligence.bioToWebsiteAlignment === 'STRONG'
              ? 'STRONG'
              : websiteIntelligence.bioToWebsiteAlignment === 'MISMATCH'
              ? 'DISCONNECTED'
              : 'PARTIAL',
          alignmentNote: `${contentAnalysis.reelsSampled} public reel(s) sampled for caption hooks and intent; private view retention metrics are not publicly exposed.`,
        }
      : undefined;

  const toReasoningFinding = (c: CandidateFinding): ReasoningFinding => ({
    title: c.title,
    observation: c.observation,
    evidence: c.evidence,
    reasoning: c.reasoning,
    impact: c.impact,
    recommendation: c.recommendation,
    category: c.category,
    evidenceStatus: c.evidenceStatus,
  });

  const pipelineMeta: PipelineMeta = {
    cacheHit: Boolean(params.cacheHit),
    retrievedAt: snapshot.retrievedAt,
    sourcesAttempted: snapshot.sourcesAttempted,
    sourcesSucceeded: snapshot.sourcesSucceeded,
    stagesCompleted: [
      'A_INPUT_VALIDATION',
      'B_PROFILE_RETRIEVAL',
      'C_CONTENT_SAMPLING',
      'D_CONTENT_ANALYSIS',
      'E_WEBSITE_INTELLIGENCE',
      'F_REASONING_ENGINE',
      'G_CROSS_VALIDATION',
      'H_EVIDENCE_SCORING',
      'I_REPORT_GENERATION',
    ],
    providerStatus: {
      ...snapshot.providerStatus,
      geminiMultimodal: enhanced.geminiStatus,
    },
  };

  return {
    accountVerified: verifiedAccount,
    frameScore,
    whatsWorking,
    growthOpportunities,
    noIssuesDetected: actionableOpps.length === 0 && evidenceConfidence.level !== 'LOW',
    profileAnalysis,
    reelAnalysis,
    hasVerifiedReelMetrics: false,
    nextSteps,
    helpHeadline: `TURN ATTENTION INTO REVENUE FOR ${snapshot.handle.toUpperCase()}`,
    helpSentence,
    rawVerifiedData: {
      requestedUsername: snapshot.handle,
      verifiedUsername: snapshot.handle,
      accountName: snapshot.displayName || snapshot.brandName,
      bio: snapshot.bio,
      website: snapshot.website,
      category: snapshot.category,
      media: snapshot.sampledContent.map((p) => p.mediaUrl || '').filter(Boolean),
      captions: snapshot.sampledContent.map((p) => p.caption || '').filter(Boolean),
      highlights: [],
      metrics: {
        followers: snapshot.followers,
        following: snapshot.following,
        postsCount: snapshot.postsCount,
      },
      profileMetadataRetrieved: verifiedAccount.profileMetadataRetrieved,
    },
    fieldProvenance: snapshot.provenance,
    contentAnalysis,
    websiteIntelligence,
    growthVisibility,
    accountHistory,
    evidenceConfidence,
    discrepancies: snapshot.discrepancies,
    strengthReasons: strengths.map(toReasoningFinding),
    opportunityReasons: opportunities.map(toReasoningFinding),
    pipelineMeta,
  };
}
