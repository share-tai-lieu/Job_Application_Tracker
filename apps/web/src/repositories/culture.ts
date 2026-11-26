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

export const DEMO_CULTURE_RADAR_KEY = 'jobtrack_culture_radars_v1';

export function getDemoCultureRadar(company?: string): CultureCompatibilityReportDTO | null {
  try {
    const raw = localStorage.getItem(DEMO_CULTURE_RADAR_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw) as CultureCompatibilityReportDTO[];
    if (!Array.isArray(list) || list.length === 0) return null;
    if (company && company.trim().length > 0) {
      const match = list.find(r => r.company.toLowerCase() === company.trim().toLowerCase());
      if (match) return match;
    }
    return list[0];
  } catch {
    return null;
  }
}

export function saveDemoCultureRadar(report: CultureCompatibilityReportDTO): void {
  try {
    const raw = localStorage.getItem(DEMO_CULTURE_RADAR_KEY);
    let list: CultureCompatibilityReportDTO[] = [];
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    }
    list = [report, ...list.filter(r => r.id !== report.id && r.company.toLowerCase() !== report.company.toLowerCase())];
    localStorage.setItem(DEMO_CULTURE_RADAR_KEY, JSON.stringify(list));
  } catch {
  }
}

export const cultureRadarRepository = {
  async getLatestRadar(company?: string): Promise<CultureCompatibilityReportDTO | null> {
    if (demoMode) {
      const existing = getDemoCultureRadar(company);
      if (existing) return existing;
      const compName = company && company.trim().length > 0 ? company.trim() : 'FPT Software';
      const evaluated = evaluateCompanyCulture(compName);
      const questions = generateReverseInterviewQuestions(evaluated.dimensionScores, 'engineering_manager');
      const fallbackReport: CultureCompatibilityReportDTO = {
        id: `culture-${Date.now()}`,
        userId: 'demo-user',
        company: compName,
        targetRole: 'engineering_manager',
        calculatedAt: new Date().toISOString(),
        overallCompatibilityScore: evaluated.overallScore,
        dimensionScores: evaluated.dimensionScores,
        reverseInterviewQuestions: questions,
        criticalRedFlagsCount: evaluated.criticalRedFlagsCount,
        standoutGreenFlagsCount: evaluated.standoutGreenFlagsCount,
        synthesisSummary: evaluated.synthesisSummary
      };
      saveDemoCultureRadar(fallbackReport);
      return fallbackReport;
    }

    const query = company && company.trim().length > 0 ? `?company=${encodeURIComponent(company.trim())}` : '';
    return request<CultureCompatibilityReportDTO | null>(`/culture/radar${query}`);
  },

  async analyzeCulture(input: AnalyzeCultureInputDTO): Promise<CultureCompatibilityReportDTO> {
    if (demoMode) {
      const evaluated = evaluateCompanyCulture(input.company, input.candidatePreferences);
      const questions = generateReverseInterviewQuestions(
        evaluated.dimensionScores,
        (input.targetRole as ReverseInterviewTargetRole) || 'engineering_manager'
      );
      const report: CultureCompatibilityReportDTO = {
        id: `culture-${Date.now()}`,
        userId: 'demo-user',
        company: input.company,
        targetRole: input.targetRole,
        calculatedAt: new Date().toISOString(),
        overallCompatibilityScore: evaluated.overallScore,
        dimensionScores: evaluated.dimensionScores,
        reverseInterviewQuestions: questions,
        criticalRedFlagsCount: evaluated.criticalRedFlagsCount,
        standoutGreenFlagsCount: evaluated.standoutGreenFlagsCount,
        synthesisSummary: evaluated.synthesisSummary
      };
      saveDemoCultureRadar(report);
      return report;
    }

    return request<CultureCompatibilityReportDTO>('/culture/analyze', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async generateQuestions(input: CultureQuestionGenerationInputDTO): Promise<ReverseInterviewQuestionDTO[]> {
    if (demoMode) {
      const scores = input.dimensionScores && input.dimensionScores.length > 0
        ? input.dimensionScores
        : evaluateCompanyCulture('Standard Tech').dimensionScores;
      return generateReverseInterviewQuestions(scores, input.targetRole || 'engineering_manager');
    }

    return request<ReverseInterviewQuestionDTO[]>('/culture/questions', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }
};

