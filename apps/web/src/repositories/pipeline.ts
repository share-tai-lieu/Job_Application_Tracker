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
import { demoMode, repository } from './applications';

export interface StagnantApplicationItemDTO {
  applicationId: string;
  company: string;
  position: string;
  status: Status;
  priority: ApplicationPriority;
  tags: string[];
  sla: StageSlaStatus;
}

export interface PipelineSummaryDTO {
  totalApplications: number;
  statusCounts: Record<string, number>;
  priorityCounts: Record<string, number>;
  tagCounts: Record<string, number>;
  stagnantCount: number;
}

export const pipelineRepository = {
  async update(applicationId: string, input: PipelineMetadataInput): Promise<Application> {
    const val = validatePipelineMetadataInput(input);
    if (!val.ok) {
      throw new ApiError(val.message || 'Dữ liệu tiến độ không hợp lệ.', 422);
    }
    if (demoMode) {
      const apps = await repository.list();
      const idx = apps.findIndex(a => a.id === applicationId);
      if (idx === -1) throw new ApiError('Không tìm thấy hồ sơ.', 404);
      const current = apps[idx];
      const updated: Application = {
        ...current,
        priority: val.data.priority !== undefined ? val.data.priority : (current.priority || 'target'),
        tags: val.data.tags !== undefined ? val.data.tags : (current.tags || []),
        statusUpdatedAt: val.data.statusUpdatedAt || current.statusUpdatedAt || new Date().toISOString()
      };
      apps[idx] = updated;
      store(apps);
      return updated;
    }
    const res = await request<ApplicationWireDTO>(`/applications/${encodeURIComponent(applicationId)}/pipeline`, {
      method: 'PATCH',
      body: JSON.stringify(input)
    });
    return wireApplicationToUI(res) as Application;
  },

  async getStagnant(): Promise<StagnantApplicationItemDTO[]> {
    if (demoMode) {
      const apps = await repository.list();
      const stagnantList: StagnantApplicationItemDTO[] = [];
      for (const a of apps) {
        if (a.status === 'Rejected' || a.status === 'Withdrawn' || a.deletedAt) continue;
        const refDate = a.statusUpdatedAt || (a.appliedAt ? `${a.appliedAt}T00:00:00Z` : a.createdAt);
        const sla = calculateStageSla(a.status, refDate);
        if (sla.isStagnant) {
          stagnantList.push({
            applicationId: a.id,
            company: a.company,
            position: a.position,
            status: a.status,
            priority: a.priority || 'target',
            tags: a.tags || [],
            sla
          });
        }
      }
      return stagnantList.sort((a, b) => {
        if (a.sla.slaSeverity === 'critical' && b.sla.slaSeverity !== 'critical') return -1;
        if (b.sla.slaSeverity === 'critical' && a.sla.slaSeverity !== 'critical') return 1;
        return b.sla.daysInStage - a.sla.daysInStage;
      });
    }
    return request<StagnantApplicationItemDTO[]>('/applications/stagnant');
  },

  async getSummary(): Promise<PipelineSummaryDTO> {
    if (demoMode) {
      const apps = await repository.list();
      const activeApps = apps.filter(a => !a.deletedAt);
      const statusCounts: Record<string, number> = {};
      const priorityCounts: Record<string, number> = { urgent: 0, target: 0, safety: 0, backlog: 0 };
      const tagCounts: Record<string, number> = {};
      let stagnantCount = 0;

      for (const a of activeApps) {
        statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
        const p = a.priority || 'target';
        if (priorityCounts[p] !== undefined) {
          priorityCounts[p]++;
        }
        if (Array.isArray(a.tags)) {
          for (const t of a.tags) {
            tagCounts[t] = (tagCounts[t] || 0) + 1;
          }
        }
        if (a.status !== 'Rejected' && a.status !== 'Withdrawn') {
          const refDate = a.statusUpdatedAt || (a.appliedAt ? `${a.appliedAt}T00:00:00Z` : a.createdAt);
          const sla = calculateStageSla(a.status, refDate);
          if (sla.isStagnant) {
            stagnantCount++;
          }
        }
      }

      return {
        totalApplications: activeApps.length,
        statusCounts,
        priorityCounts,
        tagCounts,
        stagnantCount
      };
    }
    return request<PipelineSummaryDTO>('/pipeline/summary');
  }
};

export const DEMO_VELOCITY_STORAGE_KEY = 'jobtrack_velocity_report_v1';

export function loadDemoVelocityReport(): PipelineVelocityReportDTO | null {
  try {
    const raw = localStorage.getItem(DEMO_VELOCITY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveDemoVelocityReport(report: PipelineVelocityReportDTO): void {
  try {
    localStorage.setItem(DEMO_VELOCITY_STORAGE_KEY, JSON.stringify(report));
  } catch {}
}

export const pipelineVelocityRepository = {
  async getLatestReport(): Promise<PipelineVelocityReportDTO | null> {
    if (demoMode) {
      const existing = loadDemoVelocityReport();
      if (existing) return existing;

      const defaultTargetDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      return this.generateReport({
        targetOfferDate: defaultTargetDate,
        targetOfferCount: 1,
        simulationHorizonWeeks: 12
      });
    }
    return request<PipelineVelocityReportDTO | null>('/pipeline/velocity/report');
  },

  async generateReport(
    input: CalculateVelocityReportInputDTO
  ): Promise<PipelineVelocityReportDTO> {
    if (demoMode) {
      const apps = await repository.list();
      const mappedApps = apps.map(a => ({
        status: a.status,
        appliedAt: a.appliedAt || null,
        createdAt: a.createdAt,
        statusUpdatedAt: a.statusUpdatedAt || a.createdAt,
        interviews: (a.interviews || []).map(i => ({
          id: i.id,
          status: i.status,
          at: i.at
        }))
      }));

      const stageMetrics = computeStageConversionMetrics(mappedApps);
      const bottlenecks = detectPipelineBottlenecks(stageMetrics);

      const now = Date.now();
      const fourWeeksAgo = now - 28 * 24 * 60 * 60 * 1000;
      const recentAppsCount = mappedApps.filter(a => {
        const d = a.appliedAt ? Date.parse(a.appliedAt) : Date.parse(a.createdAt);
        return Number.isFinite(d) && d >= fourWeeksAgo;
      }).length;
      const weeklyVelocity = Math.max(1, Math.round((recentAppsCount / 4) * 10) / 10);

      const velocityTarget = calculateVelocityTargets(
        stageMetrics,
        input.targetOfferDate,
        input.targetOfferCount || 1,
        weeklyVelocity
      );

      const activeVelocity = input.simulatedWeeklyVelocity !== undefined
        ? input.simulatedWeeklyVelocity
        : velocityTarget.recommendedWeeklyApplications;

      const simulation = simulatePipelineOutcomes(
        activeVelocity,
        stageMetrics,
        input.simulationHorizonWeeks || 12
      );

      const report: PipelineVelocityReportDTO = {
        id: `vel-${Date.now()}`,
        userId: 'demo-user',
        targetOfferDate: input.targetOfferDate,
        targetOfferCount: input.targetOfferCount || 1,
        calculatedAt: new Date().toISOString(),
        stageMetrics,
        bottlenecks,
        velocityTarget,
        simulation,
        applicationsAnalyzed: mappedApps.length
      };

      saveDemoVelocityReport(report);
      return report;
    }

    return request<PipelineVelocityReportDTO>('/pipeline/velocity/report', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async simulate(
    input: PipelineVelocitySimulationInputDTO
  ): Promise<PipelineVelocitySimulationDTO> {
    if (demoMode) {
      let metrics = input.stageMetrics;
      if (!metrics || metrics.length === 0) {
        const report = await this.getLatestReport();
        metrics = report ? report.stageMetrics : computeStageConversionMetrics([]);
      }
      return simulatePipelineOutcomes(input.weeklyVelocity, metrics, input.weeksHorizon);
    }

    return request<PipelineVelocitySimulationDTO>('/pipeline/velocity/simulate', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }
};

