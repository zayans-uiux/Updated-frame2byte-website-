export type AccountType =
  | 'Product Brand'
  | 'Service Business'
  | 'SaaS / Startup'
  | 'E-commerce'
  | 'Restaurant / Café / Food Brand'
  | 'Local Business'
  | 'Personal Brand'
  | 'Content Creator'
  | 'Coach / Educator'
  | 'Artist / Creative'
  | 'Account type could not be confidently determined'
  | 'Other';

export type PrimaryOffering =
  | 'Physical products'
  | 'Services'
  | 'Digital products'
  | 'Software/SaaS'
  | 'Food/beverages'
  | 'Local services'
  | 'Content/Attention';

export type BusinessCategory =
  | 'Restaurant/F&B'
  | 'E-commerce'
  | 'SaaS'
  | 'Creator'
  | 'Personal Brand'
  | 'Local Business'
  | 'Startup'
  | 'Service Business'
  | 'Product Brand'
  | 'Coach/Educator'
  | 'Artist/Creative'
  | 'Other';

export interface VerifiedInstagramData {
  requestedUsername: string;
  verifiedUsername: string;
  accountName: string;
  bio: string | null;
  website: string | null;
  category: string | null;
  media: string[];
  captions: string[];
  highlights: string[];
  metrics: {
    followers?: string | null;
    following?: string | null;
    postsCount?: string | null;
  };
  profileMetadataRetrieved?: boolean;
}

export interface VerifiedAccountInfo {
  username: string;
  handle: string;
  fullName: string;
  profileUrl: string;
  avatarUrl?: string;
  followers?: string | null;
  following?: string | null;
  postsCount?: string | null;
  bio?: string | null;
  externalUrl?: string | null;
  profileMetadataRetrieved?: boolean;
  isVerifiedBadge?: boolean;
  businessCategory: BusinessCategory;
  accountType?: AccountType;
  primaryOffering?: PrimaryOffering;
  categoryWeightingNote: string;
  classificationEvidence?: string[];
  verifiedDataPoints?: string[];
}

export interface FrameScoreBreakdown {
  profileIdentity: number;
  contentStrategy: number;
  reelPerformance: number;
  engagement: number;
  consistency: number;
  brandPresentation: number;
  overallScore: number;
  profileIdentity10: number;
  contentStrategy10: number;
  reelPerformance10: number;
  brandPresentation10: number;
  overallScore10: number;
  scoreStatus: 'MARKET LEADER' | 'STRONG BASELINE' | 'NEEDS HOOK ARCHITECTURE' | 'CRITICAL BOTTLENECK';
}

export interface CompactProfileMetric {
  label: string;
  score: number;
  insight: string;
}

export type BioVulnerabilityType =
  | 'VAGUE_POSITIONING'
  | 'TOO_LONG'
  | 'CONFUSING'
  | 'WEAK_CTA'
  | 'GENERIC_LANGUAGE'
  | 'TOO_CASUAL'
  | 'MISSING_VALUE_PROP'
  | 'MISSING_TRUST_SIGNAL'
  | 'NONE';

export interface ProfileCustomerViewAnalysis {
  metrics: CompactProfileMetric[];
  genericAiWordingDetected: boolean;
  genericWordingNote?: string;
  bioVulnerabilityType?: BioVulnerabilityType;
  bioVulnerabilityDetail?: string;
  visualConsistencyScore?: number;
  visualConsistencyNote?: string;
}

export interface ReelAnalysisData {
  hasVerifiedReelMetrics: boolean;
  reelsAnalyzed?: number;
  averageViews?: string;
  medianViews?: string;
  highestPerformingReel?: string;
  recentPerformance?: string;
  reelConsistency?: string;
  reelPerformanceScore: number;
  contentToOfferAlignment?: 'STRONG' | 'PARTIAL' | 'DISCONNECTED';
  alignmentNote?: string;
}

export type VulnerabilityPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface GrowthOpportunity {
  priority: number;
  priorityLevel?: VulnerabilityPriority;
  category: string;
  title: string;
  diagnosis: string;
  observation?: string;
  opportunity?: string;
  whyItMatters?: string;
  explanation?: string;
}

export interface PracticalNextStep {
  stepNumber: number;
  action: string;
  detail: string;
  timeframe?: string;
}

export type AvailabilityStatus = 'VERIFIED' | 'PARTIALLY_AVAILABLE' | 'UNAVAILABLE';

export interface FieldProvenance<T = string | number | boolean | null> {
  value: T;
  status: AvailabilityStatus;
  source: string;
  retrievedAt: string;
}

export interface ProfileFieldProvenance {
  username: FieldProvenance<string>;
  displayName: FieldProvenance<string | null>;
  bio: FieldProvenance<string | null>;
  profilePicture: FieldProvenance<string | null>;
  followers: FieldProvenance<string | null>;
  following: FieldProvenance<string | null>;
  postsCount: FieldProvenance<string | null>;
  category: FieldProvenance<string | null>;
  isPublic: FieldProvenance<boolean | null>;
  website: FieldProvenance<string | null>;
  recentPosts: FieldProvenance<number>;
  recentReels: FieldProvenance<number>;
}

export interface SampledPostItem {
  id: string;
  type: 'post' | 'reel' | 'carousel';
  caption: string | null;
  timestamp: string | null;
  likes: number | null;
  comments: number | null;
  mediaUrl: string | null;
  permalink?: string | null;
  altText?: string | null;
  source: string;
  retrievedAt: string;
}

export type ContentIntentType =
  | 'promotional'
  | 'educational'
  | 'entertaining'
  | 'informational'
  | 'personal'
  | 'showcase';

export interface EvaluatedPostInsight {
  id: string;
  type: 'post' | 'reel' | 'carousel';
  intent: ContentIntentType;
  hookQuality: 'strong' | 'moderate' | 'weak' | 'unknown';
  hasCta: boolean;
  hashtagCount: number;
  summary: string;
}

export interface VisualIdentityAnalysis {
  status: AvailabilityStatus;
  paletteConsistency: 'high' | 'moderate' | 'low' | 'unknown';
  typographyConsistency: 'high' | 'moderate' | 'low' | 'unknown';
  designQuality: 'strong' | 'moderate' | 'weak' | 'unknown';
  thumbnailPresentation: 'strong' | 'moderate' | 'weak' | 'unknown';
  brandRecognition: 'strong' | 'moderate' | 'weak' | 'unknown';
  dominantThemes: string[];
  note: string;
}

export interface ContentAnalysisSummary {
  status: AvailabilityStatus;
  sampleSize: number;
  reelsSampled: number;
  postsSampled: number;
  carouselsSampled: number;
  intentMix: Record<ContentIntentType, number>;
  captionIntelligence: {
    status: AvailabilityStatus;
    averageCaptionLength: number;
    readabilityScore: number | null;
    ctaRate: number | null;
    hookStrengthRate: number | null;
    averageHashtags: number | null;
    relevantHashtagSignals: string[];
  };
  visualIdentity: VisualIdentityAnalysis;
  strategyPatterns: {
    varietyScore: number | null;
    repetitionScore: number | null;
    promotionalShare: number | null;
    educationalShare: number | null;
    recurringTopics: string[];
    publishingCadenceNote: string;
    medianDaysBetweenPosts: number | null;
  };
  postEvaluations: EvaluatedPostInsight[];
}

export type WebsiteRetrievalStatus =
  | 'NO_WEBSITE_IN_BIO'
  | 'RETRIEVED'
  | 'COULD_NOT_RETRIEVE'
  | 'TEMPORARILY_INACCESSIBLE'
  | 'BLOCKED_UNSAFE_URL';

export interface WebsiteIntelligence {
  status: WebsiteRetrievalStatus;
  url: string | null;
  reachable: boolean;
  httpStatus: number | null;
  title: string | null;
  metaDescription: string | null;
  headline: string | null;
  messagingThemes: string[];
  detectedServices: string[];
  hasCta: boolean;
  ctaSignals: string[];
  contactAccessible: boolean;
  contactChannels: string[];
  bioToWebsiteAlignment: 'STRONG' | 'PARTIAL' | 'MISMATCH' | 'UNAVAILABLE';
  alignmentNote: string;
  mismatchedTerms: string[];
  retrievedAt: string;
}

export interface GrowthVisibilitySignals {
  status: AvailabilityStatus;
  followersCount: string | null;
  recentPostFrequency: string | null;
  averageLikesSampled: number | null;
  averageCommentsSampled: number | null;
  engagementPattern: string;
  historicalGrowthNote: string;
  privateAnalyticsNotice: string;
}

export interface AccountHistorySignals {
  earliestAccessiblePostDate: string | null;
  isEstimateOnly: boolean;
  ageNote: string;
  restrictionStatus:
    | 'UNVERIFIABLE_PUBLICLY'
    | 'PRIVATE_OR_RESTRICTED'
    | 'NOT_FOUND'
    | 'RETRIEVAL_BLOCKED';
  restrictionNote: string;
}

export interface ReasoningFinding {
  title: string;
  observation: string;
  evidence: string;
  reasoning: string;
  impact: string;
  recommendation: string;
  category: string;
  evidenceStatus: AvailabilityStatus;
}

export interface EvidenceConfidence {
  level: 'HIGH' | 'MEDIUM' | 'LOW';
  coveragePercent: number;
  evaluatedDimensions: string[];
  unavailableDimensions: string[];
  rationale: string;
}

export interface SourceDiscrepancy {
  field: string;
  chosenSource: string;
  chosenValue: string;
  conflictingSource: string;
  conflictingValue: string;
  reason: string;
}

export interface PipelineMeta {
  cacheHit: boolean;
  retrievedAt: string;
  sourcesAttempted: string[];
  sourcesSucceeded: string[];
  stagesCompleted: string[];
  providerStatus: {
    officialGraphApi: 'CONFIGURED' | 'NOT_CONFIGURED';
    thirdPartyPublicProvider: 'CONFIGURED' | 'NOT_CONFIGURED';
    geminiMultimodal: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED';
  };
}

export interface StructuredDiagnosticReport {
  accountVerified: VerifiedAccountInfo;
  frameScore: FrameScoreBreakdown;
  whatsWorking: string[];
  growthOpportunities: GrowthOpportunity[];
  noIssuesDetected?: boolean;
  profileAnalysis: ProfileCustomerViewAnalysis;
  reelAnalysis?: ReelAnalysisData;
  hasVerifiedReelMetrics: boolean;
  nextSteps: PracticalNextStep[];
  helpHeadline: string;
  helpSentence: string;
  rawVerifiedData?: VerifiedInstagramData;
  // Structured intelligence fields (backwards-compatible additive properties)
  fieldProvenance?: ProfileFieldProvenance;
  contentAnalysis?: ContentAnalysisSummary;
  websiteIntelligence?: WebsiteIntelligence;
  growthVisibility?: GrowthVisibilitySignals;
  accountHistory?: AccountHistorySignals;
  evidenceConfidence?: EvidenceConfidence;
  discrepancies?: SourceDiscrepancy[];
  strengthReasons?: ReasoningFinding[];
  opportunityReasons?: ReasoningFinding[];
  pipelineMeta?: PipelineMeta;
}
