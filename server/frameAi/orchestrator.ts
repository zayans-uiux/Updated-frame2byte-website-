import { StructuredDiagnosticReport } from '../../src/types/instagramAudit';
import {
  parseInstagramInput,
  verifyAccountConsistency,
} from '../../src/utils/instagramDiagnosticEngine';
import { getCachedAudit, setCachedAudit } from './cache';
import { analyzeSampledContent } from './contentAnalyzer';
import { retrieveProfileAndContent } from './profileRetriever';
import { buildEvidenceBackedReport } from './reasoningEngine';
import { analyzeBioWebsite } from './websiteAnalyzer';

export type AuditStageCallback = (
  stage: number,
  status: 'active' | 'completed' | 'failed',
  label: string
) => void;

export const AUDIT_STAGE_LABELS: Record<number, string> = {
  1: 'Finding Instagram Profile',
  2: 'Collecting Profile Information',
  3: 'Analysing Brand Identity',
  4: 'Evaluating Content',
  5: 'Generating Final Report',
};

// Plain interface with optional fields so both strict & non-strict TS configs narrow cleanly
export interface AuditPipelineOutcome {
  ok: boolean;
  report?: StructuredDiagnosticReport;
  status?: number;
  error?: string;
  detail?: string;
  failedStage?: number;
  completedStages?: number[];
}

/**
 * Orchestrates Frame.AI modular pipeline Stages A–I while emitting the 5
 * existing SSE stage events consumed by the mobile & desktop clients.
 */
export async function runFrameAiPipeline(
  rawUsername: unknown,
  onStage?: AuditStageCallback
): Promise<AuditPipelineOutcome> {
  const completedStages: number[] = [];
  const startStage = (stage: number) =>
    onStage?.(stage, 'active', AUDIT_STAGE_LABELS[stage]);
  const completeStage = (stage: number) => {
    if (!completedStages.includes(stage)) completedStages.push(stage);
    onStage?.(stage, 'completed', AUDIT_STAGE_LABELS[stage]);
  };
  const failStage = (stage: number) =>
    onStage?.(stage, 'failed', AUDIT_STAGE_LABELS[stage]);

  // STAGE 1: Input Validation & Cache Lookup (Stage A)
  startStage(1);
  if (!rawUsername || typeof rawUsername !== 'string' || !rawUsername.trim()) {
    failStage(1);
    return {
      ok: false,
      status: 400,
      error: 'Instagram profile not found',
      detail:
        'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
      failedStage: 1,
      completedStages,
    };
  }

  const trimmedInput = rawUsername.trim();
  if (
    /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|tiktok\.com|facebook\.com|fb\.com|x\.com|twitter\.com|linkedin\.com)\//i.test(
      trimmedInput
    )
  ) {
    failStage(1);
    return {
      ok: false,
      status: 400,
      error: 'Instagram profile required',
      detail:
        'Enter an Instagram username (e.g. @yourusername) or an instagram.com profile link.',
      failedStage: 1,
      completedStages,
    };
  }

  const { cleanUsername, handle, brandName, profileUrl } = parseInstagramInput(trimmedInput);
  if (
    !cleanUsername ||
    cleanUsername.length < 1 ||
    cleanUsername.length > 30 ||
    /^\.+|\.$/.test(cleanUsername) ||
    /\.\./.test(cleanUsername)
  ) {
    failStage(1);
    return {
      ok: false,
      status: 400,
      error: 'Instagram profile not found',
      detail:
        'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
      failedStage: 1,
      completedStages,
    };
  }

  // Serve cached audit immediately if fresh
  const cached = getCachedAudit(cleanUsername);
  if (cached) {
    completeStage(1);
    for (const stage of [2, 3, 4, 5]) {
      startStage(stage);
      completeStage(stage);
    }
    const cachedReport: StructuredDiagnosticReport = {
      ...cached,
      pipelineMeta: cached.pipelineMeta
        ? { ...cached.pipelineMeta, cacheHit: true }
        : undefined,
    };
    return { ok: true, report: cachedReport };
  }
  completeStage(1);

  // STAGE 2: Profile & Content Retrieval (Stages B & C)
  startStage(2);
  const snapshot = await retrieveProfileAndContent({
    cleanUsername,
    handle,
    brandName,
    profileUrl,
  });

  if (snapshot.notFound) {
    failStage(2);
    return {
      ok: false,
      status: 404,
      error: 'Instagram profile not found',
      detail:
        'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
      failedStage: 2,
      completedStages,
    };
  }

  if (!verifyAccountConsistency(cleanUsername, snapshot.handle)) {
    failStage(2);
    return {
      ok: false,
      status: 400,
      error: 'Instagram profile not found',
      detail:
        'Check the username for spelling mistakes or make sure the account exists and is publicly accessible.',
      failedStage: 2,
      completedStages,
    };
  }
  completeStage(2);

  // STAGE 3: Brand Identity & Bio Website Intelligence (Stage E)
  startStage(3);
  const profileMetadataAvailable =
    snapshot.provenance.bio.status !== 'UNAVAILABLE' ||
    snapshot.provenance.followers.status !== 'UNAVAILABLE' ||
    snapshot.provenance.postsCount.status !== 'UNAVAILABLE' ||
    snapshot.provenance.website.status !== 'UNAVAILABLE';

  const websiteIntelligence = await analyzeBioWebsite({
    bioWebsiteUrl: snapshot.website,
    profileMetadataAvailable,
    instagramBio: snapshot.bio,
  });
  completeStage(3);

  // STAGE 4: Content Strategy & Visual Identity Analysis (Stage D)
  startStage(4);
  const { summary: contentAnalysis, geminiStatus: contentGeminiStatus } =
    await analyzeSampledContent({
      sampledContent: snapshot.sampledContent,
      accountContext: `${snapshot.handle} (${snapshot.category || 'unspecified category'})`,
    });

  const mergedGeminiStatus: 'AVAILABLE' | 'QUOTA_LIMITED' | 'NOT_CONFIGURED' =
    snapshot.providerStatus.geminiMultimodal === 'QUOTA_LIMITED' ||
    contentGeminiStatus === 'QUOTA_LIMITED'
      ? 'QUOTA_LIMITED'
      : snapshot.providerStatus.geminiMultimodal === 'NOT_CONFIGURED' ||
        contentGeminiStatus === 'NOT_CONFIGURED'
      ? 'NOT_CONFIGURED'
      : 'AVAILABLE';
  completeStage(4);

  // STAGE 5: Reasoning, Cross-Validation, Evidence-Aware Scoring & Report (Stages F–I)
  startStage(5);
  const report = await buildEvidenceBackedReport({
    snapshot,
    contentAnalysis,
    websiteIntelligence,
    geminiStatus: mergedGeminiStatus,
    cacheHit: false,
  });
  setCachedAudit(cleanUsername, report);
  completeStage(5);

  return { ok: true, report };
}
