import { request, ApiError } from '../transport';
import { validApplications } from '../validation';
import {
  emptyDraft,
  resolveLocalTime,
  deviceTimezone,
  type Application,
  type Draft,
  type Interview,
  type Status,
} from '../domain';
import { fixture, demoDatasets, demoDatasetRecords } from '../demo';
import {
  wireApplicationToUI,
  uiDraftToWireMutation,
  wireInterviewToUI,
  uiInterviewToWireMutation,
  type ApplicationWireDTO,
  type InterviewWireDTO,
  type UrlImportExtractResult,
  type DatasetWireDTO,
  type DatasetRecordWireDTO,
  type DatasetMutationInput,
  type CandidateProfileWireDTO,
  type CandidateProfileMutationInput,
  type AtsMatchResultDTO,
  type CoverLetterResultDTO,
  type JobSubscriptionDTO,
  type SubscriptionMutationInput,
  type CrawlRunResultDTO,
  type InterviewAgendaItemDTO,
  type InterviewFormat,
  type IcsCalendarEvent,
  generateIcsCalendar,
  formatAsCsv,
  formatApplicationsAsCsv,
  deriveActivityTimeline,
  type ActivityTimelineItemDTO,
  type BulkOperationResultDTO,
  type InterviewPrepResultDTO,
  type InterviewEvaluateResultDTO,
  type InterviewQuestionCategory,
  type DomainTrack,
  generateInterviewQuestions,
  evaluateStarAnswer,
  type CsvImportItemInput,
  type CsvImportResultDTO,
  type CsvImportRowErrorDTO,
  parseApplicationsFromCsv,
  calculateAnnualTotalCompensation,
  evaluateOfferDetails,
  compareOffers,
  generateCounterOfferScript,
  type OfferEvaluationInput,
  type OfferComparisonInput,
  type CounterOfferNegotiationInput,
  type OfferEvaluationDTO,
  type OfferComparisonMatrixDTO,
  type CounterOfferScriptDTO,
  type ProPlan,
  type ProOrderDTO,
  type ProPlanDTO,
  type ProStatusDTO,
  type CheckoutResultDTO,
  type AnalyticsSummaryDTO,
  type ApplicationGoalDTO,
  type ApplicationGoalInput,
  type AnalyticsTimeframe,
  calculateAnalyticsSummary,
  calculateGoalProgress,
  type ResumeVariantDTO,
  type ResumeExperienceDTO,
  type ResumeSkillGroupDTO,
  type ResumeTailorInput,
  type ResumeTailorResultDTO,
  type ResumeDiffItem,
  type KeywordCoverageDTO,
  tailorResumeForJob,
  validateResumeInput,
  validateResumeTailorInput,
  type CompanyProfileDTO,
  type CompanyReviewDTO,
  type CompanySalaryBenchmarkDTO,
  type CompanyCultureScoresDTO,
  type CompanyInterviewQuestionDTO,
  calculateCompanyAggregates,
  validateCompanyReviewInput,
  type FollowUpLogDTO,
  type FollowUpCadenceStatusDTO,
  type FollowUpAttentionSummaryDTO,
  type FollowUpEventDTO,
  type FollowUpEventKind,
  type FollowUpTemplateDTO,
  type GenerateFollowUpInput,
  type GeneratedFollowUpDraftDTO,
  DEFAULT_FOLLOW_UP_TEMPLATES,
  calculateFollowUpCadence,
  deriveFollowUpAttention,
  summarizeFollowUpAttention,
  generateFollowUpEmail,
  validateFollowUpLogInput,
  type ContactType,
  type RelationshipStrength,
  type InteractionChannel,
  type ContactDTO,
  type ContactInteractionDTO,
  type ContactMutationInput,
  type InteractionMutationInput,
  type RelationshipHealthDTO,
  calculateRelationshipHealth,
  validateContactInput,
  validateInteractionInput,
  type ApplicationPriority,
  type StageSlaStatus,
  type PipelineMetadataInput,
  calculateStageSla,
  validatePipelineMetadataInput,
  DECISION_DIMENSIONS,
  type DecisionDimensionKey,
  type ApplicationScorecardInput,
  type DecisionMatrixComparison,
  type EvaluatedOpportunity,
  type CategoryWinner,
  DEFAULT_WEIGHT_PROFILE,
  normalizeWeights,
  evaluateDecisionMatrix,
  type ChatMessageDTO,
  type ChatActionReceiptDTO,
  type ChatResponseDTO,
  type ChatHistoryDTO,
  DEFAULT_SUGGESTED_CHAT_PROMPTS,
  type SkillDemandItemDTO,
  type SkillGapAnalysisDTO,
  type LearningMilestoneDTO,
  type CareerRoadmapDTO,
  type MilestoneStatus,
  extractSkillsFromApplications,
  generateCareerRoadmap,
  calculateRoadmapProgress,
  type EmailCategory,
  type ExtractedEmailEntityDTO,
  type IngestionActionType,
  type EmailIngestProposalDTO,
  type EmailIngestApplyResultDTO,
  parseEmailContent,
  generateIngestionProposal,
  type CampaignObjective,
  type OutreachTargetType,
  type OutreachChannel,
  type RecipientStatus,
  type OutreachStepDTO,
  type OutreachRecipientDTO,
  type OutreachCampaignDTO,
  type CampaignAnalyticsDTO,
  type CreateCampaignInputDTO,
  type AddRecipientInputDTO,
  type UpdateRecipientStepInputDTO,
  generateOutreachSequence,
  personalizeMessage,
  computeCampaignMetrics,
  type SimulationTrack,
  type SimulationDifficulty,
  type SimulationPacingMode,
  type TurnEvaluationDTO,
  type SimulationSessionReportDTO,
  type SimulationSessionDTO,
  type StartSimulationInputDTO,
  type SubmitTurnInputDTO,
  getPacingDurationSeconds,
  generateSimulationQuestions,
  evaluateSimulationTurn,
  synthesizeSessionReport,
  type PortfolioDisplaySettings,
  DEFAULT_DISPLAY_SETTINGS,
  type PortfolioConfigDTO,
  type DossierSkillItemDTO,
  type DossierRoadmapProgressDTO,
  type DossierSimulationReadinessDTO,
  type PublicDossierViewDTO,
  type ShareTokenDTO,
  type UpdatePortfolioInputDTO,
  type GenerateTokenInputDTO,
  synthesizePublicDossier,
  type Currency,
  type EquityType,
  type SeniorityLevel,
  type MarketComparisonStatus,
  type EquityGrantDTO,
  type CompensationPackageDTO,
  type EquityVestingMilestoneDTO,
  type AnnualCompensationBreakdownDTO,
  type CompensationForecastScenarioDTO,
  type CompensationBenchmarkDTO,
  type NegotiationLeveragePointDTO,
  type CompensationForecastDTO,
  type CreateCompensationForecastInputDTO,
  computeVestingSchedule,
  calculateNetTakeHomeVnd,
  forecastCompensationScenarios,
  evaluateMarketBenchmark,
  deriveNegotiationLeveragePoints,
  type TrackType,
  type PromotionDimension,
  type GapLevel,
  type PromotionCompetencyDTO,
  type PromotionInitiativeDTO,
  type PromotionReadinessDTO,
  type TrajectoryStepDTO,
  type TrajectorySimulationDTO,
  type SimulateTrajectoryInputDTO,
  type UpdateCompetenciesInputDTO,
  PROMOTION_DIMENSION_METADATA,
  recommendPromotionInitiatives,
  evaluatePromotionReadiness,
  simulateCareerTrajectory,
  type AtsKeywordCategory,
  type KeywordImportance,
  type KeywordGapItemDTO,
  type AtsDiagnosticScoreBreakdownDTO,
  type AtsDiagnosticResultDTO,
  type BulletVariantType,
  type XyzBreakdownDTO,
  type BulletVariantOptionDTO,
  type BulletOptimizationProposalDTO,
  type OptimizedResumeVariantDTO,
  type OptimizeResumeInputDTO,
  type RewriteBulletInputDTO,
  type ApplyRewritesInputDTO,
  ATS_KEYWORD_DICTIONARY,
  extractKeywordsFromText,
  extractBulletsFromResume,
  diagnoseAtsKeywordGaps,
  rewriteBulletPointsXyz,
  synthesizeOptimizedResume,
  type BottleneckSeverity,
  type StageConversionRateDTO,
  type BottleneckDiagnosticDTO,
  type VelocityTargetDTO,
  type PipelineVelocitySimulationDTO,
  type PipelineVelocityReportDTO,
  type CalculateVelocityReportInputDTO,
  type PipelineVelocitySimulationInputDTO,
  computeStageConversionMetrics,
  detectPipelineBottlenecks,
  calculateVelocityTargets,
  simulatePipelineOutcomes,
  type CultureDimension,
  type ReverseInterviewTargetRole,
  type CultureDimensionScoreDTO,
  type ReverseInterviewQuestionDTO,
  type CultureCompatibilityReportDTO,
  type AnalyzeCultureInputDTO,
  type CultureQuestionGenerationInputDTO,
  CULTURE_DIMENSION_LABELS,
  CULTURE_INDUSTRY_BENCHMARKS,
  evaluateCompanyCulture,
  generateReverseInterviewQuestions,
} from '@jobtrack/contract';

export type {
  ResumeVariantDTO,
  ResumeExperienceDTO,
  ResumeSkillGroupDTO,
  ResumeTailorInput,
  ResumeTailorResultDTO,
  ResumeDiffItem,
  KeywordCoverageDTO,
  CompanyProfileDTO,
  CompanyReviewDTO,
  CompanySalaryBenchmarkDTO,
  CompanyCultureScoresDTO,
  CompanyInterviewQuestionDTO,
  FollowUpLogDTO,
  FollowUpCadenceStatusDTO,
  FollowUpTemplateDTO,
  GenerateFollowUpInput,
  GeneratedFollowUpDraftDTO,
  ContactType,
  RelationshipStrength,
  InteractionChannel,
  ContactDTO,
  ContactInteractionDTO,
  ContactMutationInput,
  InteractionMutationInput,
  RelationshipHealthDTO
};

import { KEY, load, store } from './storage';
import { demoMode } from './applications';

export const FOLLOW_UP_STORAGE_KEY = 'jobtrack.follow_ups.v1';

export const FOLLOW_UP_EVENTS_STORAGE_KEY = 'jobtrack.follow_up_events.v1';

export function loadDemoFollowUpEvents(): Record<string, FollowUpEventDTO[]> {
  if (typeof localStorage === 'undefined') return {};
  const stored = localStorage.getItem(FOLLOW_UP_EVENTS_STORAGE_KEY);
  if (!stored) return {};
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, FollowUpEventDTO[]>;
  } catch {
    return {};
  }
}

export function saveDemoFollowUpEvents(value: Record<string, FollowUpEventDTO[]>): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(FOLLOW_UP_EVENTS_STORAGE_KEY, JSON.stringify(value));
}

export function loadDemoFollowUpLogs(): Record<string, FollowUpLogDTO[]> {
  if (typeof localStorage === 'undefined') return {};
  const stored = localStorage.getItem(FOLLOW_UP_STORAGE_KEY);
  if (stored === null) return {};
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid log map');
    for (const [appId, logs] of Object.entries(parsed)) {
      if (!Array.isArray(logs) || logs.some(log => !log || typeof log !== 'object' || typeof log.id !== 'string' || !log.id.trim() || log.applicationId !== appId || typeof log.sentAt !== 'string' || !Number.isFinite(Date.parse(log.sentAt)) || !['Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'].includes(log.stage) || !['polite_check_in', 'value_add', 'urgent_inquiry', 'post_interview_thank_you', 'offer_follow_up'].includes(log.tone) || (log.notes !== undefined && typeof log.notes !== 'string') || (log.recipientEmail !== undefined && typeof log.recipientEmail !== 'string') || !validateFollowUpLogInput(log).ok)) throw new Error('invalid log entry');
    }
    return parsed as Record<string, FollowUpLogDTO[]>;
  } catch {
    throw new ApiError('Nhật ký demo không đọc được. Dữ liệu đã lưu được giữ nguyên; hãy kiểm tra bản dữ liệu trước khi thử lại.', 422);
  }
}

export function saveDemoFollowUpLogs(map: Record<string, FollowUpLogDTO[]>): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(FOLLOW_UP_STORAGE_KEY, JSON.stringify(map));
  }
}

export const followUpRepository = {
  async getFollowUps(appId: string): Promise<{ cadence: FollowUpCadenceStatusDTO | null; templates: FollowUpTemplateDTO[]; logs: FollowUpLogDTO[] }> {
    if (demoMode) {
      const apps = load();
      const app = apps.find(a => a.id === appId && !a.deletedAt);
      if (!app) throw new ApiError('Hồ sơ không tồn tại hoặc đã bị xóa.', 404);
      const allLogs = loadDemoFollowUpLogs();
      const logs = allLogs[appId] || [];
      const lastDate = logs[0]?.sentAt || app.interviews?.[0]?.at || app.appliedAt || app.createdAt;
      const cadence = calculateFollowUpCadence(app.id, app.status as any, lastDate);
      return {
        cadence,
        templates: DEFAULT_FOLLOW_UP_TEMPLATES,
        logs
      };
    }
    return request<{ cadence: FollowUpCadenceStatusDTO | null; templates: FollowUpTemplateDTO[]; logs: FollowUpLogDTO[] }>(
      `/applications/${encodeURIComponent(appId)}/follow-ups`
    );
  },

  async generateDraft(appId: string, input: Partial<GenerateFollowUpInput>): Promise<GeneratedFollowUpDraftDTO> {
    if (demoMode) {
      const apps = load();
      const app = apps.find(a => a.id === appId && !a.deletedAt);
      if (!app) throw new ApiError('Hồ sơ không tồn tại hoặc đã bị xóa.', 404);
      const fullInput: GenerateFollowUpInput = {
        company: app.company,
        position: app.position,
        stage: (input.stage || app.status) as any,
        tone: input.tone || 'polite_check_in',
        candidateName: input.candidateName,
        recruiterName: input.recruiterName,
        interviewRound: input.interviewRound,
        discussionHighlight: input.discussionHighlight,
        additionalNotes: input.additionalNotes
      };
      return generateFollowUpEmail(fullInput);
    }
    return request<GeneratedFollowUpDraftDTO>(
      `/applications/${encodeURIComponent(appId)}/follow-ups/generate`,
      {
        method: 'POST',
        body: JSON.stringify(input)
      }
    );
  },

  async createLog(
    appId: string,
    input: {
      stage: string;
      tone: string;
      recipientEmail?: string;
      subject: string;
      body: string;
      notes?: string;
    }
  ): Promise<FollowUpLogDTO> {
    const val = validateFollowUpLogInput({ applicationId: appId, ...input });
    if (!val.ok) {
      throw new ApiError(val.message || 'Dữ liệu nhật ký follow-up chưa hợp lệ.', 422);
    }
    if (demoMode) {
      if (!load().some(app => app.id === appId && !app.deletedAt)) throw new ApiError('Hồ sơ không tồn tại hoặc đã bị xóa.', 404);
      const allLogs = loadDemoFollowUpLogs();
      const existing = allLogs[appId] || [];
      const newLog: FollowUpLogDTO = {
        id: `ful-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        applicationId: appId,
        userId: 'demo-user',
        stage: val.data.stage,
        tone: val.data.tone,
        recipientEmail: val.data.recipientEmail || undefined,
        subject: val.data.subject,
        body: val.data.body,
        notes: val.data.notes || undefined,
        sentAt: val.data.sentAt || new Date().toISOString()
      };
      allLogs[appId] = [newLog, ...existing];
      saveDemoFollowUpLogs(allLogs);
      return newLog;
    }
    return request<FollowUpLogDTO>(
      `/applications/${encodeURIComponent(appId)}/follow-ups/logs`,
      {
        method: 'POST',
        body: JSON.stringify(input)
      }
    );
  },

  async getDueFollowUps(): Promise<FollowUpCadenceStatusDTO[]> {
    if (demoMode) {
      const apps = load();
      const activeApps = apps.filter(a => !['rejected', 'withdrawn', 'archived'].includes(a.status.toLowerCase()));
      const allLogs = loadDemoFollowUpLogs();
      const dueList: FollowUpCadenceStatusDTO[] = [];
      for (const app of activeApps) {
        const logs = allLogs[app.id] || [];
        const lastDate = logs[0]?.sentAt || app.interviews?.[0]?.at || app.appliedAt || app.createdAt;
        const cadence = calculateFollowUpCadence(app.id, app.status as any, lastDate);
        if (cadence && (cadence.urgency === 'due' || cadence.urgency === 'overdue')) {
          dueList.push(cadence);
        }
      }
      return dueList.sort((a, b) => {
        if (a.urgency === 'overdue' && b.urgency !== 'overdue') return -1;
        if (b.urgency === 'overdue' && a.urgency !== 'overdue') return 1;
        return b.daysSinceLastInteraction - a.daysSinceLastInteraction;
      });
    }
    return request<FollowUpCadenceStatusDTO[]>('/follow-ups/due');
  },

  async getAttention(): Promise<FollowUpAttentionSummaryDTO> {
    if (demoMode) {
      const apps = load();
      const allLogs = loadDemoFollowUpLogs();
      const allEvents = loadDemoFollowUpEvents();
      const items = apps
        .filter(app => !app.deletedAt)
        .map(app => {
          const candidates: number[] = [];
          if (app.statusUpdatedAt) candidates.push(new Date(app.statusUpdatedAt).getTime());
          if (app.appliedAt) candidates.push(new Date(app.appliedAt).getTime());
          if (app.createdAt) candidates.push(new Date(app.createdAt).getTime());
          for (const log of allLogs[app.id] || []) candidates.push(new Date(log.sentAt).getTime());
          for (const interview of app.interviews || []) {
            const at = new Date(interview.at).getTime();
            if (Number.isFinite(at) && at <= Date.now()) candidates.push(at);
          }
          for (const event of allEvents[app.id] || []) {
            if (event.kind === 'followed_up') candidates.push(new Date(event.occurredAt).getTime());
          }
          const finite = candidates.filter(value => Number.isFinite(value));
          const anchorMs = finite.length ? Math.max(...finite) : new Date(app.createdAt).getTime();
          return deriveFollowUpAttention({
            applicationId: app.id,
            company: app.company,
            position: app.position,
            stage: app.status,
            statusUpdatedAt: app.statusUpdatedAt || app.createdAt,
            anchorAt: new Date(anchorMs).toISOString(),
            events: (allEvents[app.id] || []).map(event => ({ kind: event.kind, occurredAt: event.occurredAt })),
            timeZone: 'Asia/Ho_Chi_Minh'
          });
        });

      const rank: Record<string, number> = { overdue: 0, due: 1, snoozed: 2, ghosted: 3, scheduled: 4, closed: 5 };
      items.sort((a, b) => {
        const byState = (rank[a.state] ?? 9) - (rank[b.state] ?? 9);
        if (byState !== 0) return byState;
        return b.daysSinceAnchor - a.daysSinceAnchor;
      });

      return summarizeFollowUpAttention(items, 'Asia/Ho_Chi_Minh');
    }
    return request<FollowUpAttentionSummaryDTO>('/follow-ups/attention');
  },

  async recordEvent(applicationId: string, input: { kind: FollowUpEventKind; note?: string | null }): Promise<FollowUpEventDTO> {
    if (demoMode) {
      const all = loadDemoFollowUpEvents();
      const event: FollowUpEventDTO = {
        id: `demo-event-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        applicationId,
        kind: input.kind,
        note: input.note || null,
        occurredAt: new Date().toISOString()
      };
      all[applicationId] = [event, ...(all[applicationId] || [])];
      saveDemoFollowUpEvents(all);
      return event;
    }
    return request<FollowUpEventDTO>(`/applications/${encodeURIComponent(applicationId)}/follow-up-events`, {
      method: 'POST',
      body: JSON.stringify({ kind: input.kind, note: input.note || null })
    });
  },

  async listEvents(applicationId: string): Promise<FollowUpEventDTO[]> {
    if (demoMode) return loadDemoFollowUpEvents()[applicationId] || [];
    return request<FollowUpEventDTO[]>(`/applications/${encodeURIComponent(applicationId)}/follow-up-events`);
  }
};

