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

export const SIMULATION_STORAGE_KEY = 'jobtrack_simulation_sessions';

export function loadDemoSessions(): SimulationSessionDTO[] {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(SIMULATION_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as SimulationSessionDTO[];
    } catch {
      return [];
    }
  }

  const initialQuestions = generateSimulationQuestions('system_design', 'senior', 'Senior Backend Engineer', 'Shopee');
  const initialTurn = evaluateSimulationTurn(
    initialQuestions[0],
    'Với Shopee quy mô 100M người dùng, tôi thiết kế distributed notification service phân tầng: Gateway tiếp nhận request, Kafka partition theo user_id, worker pool xử lý rate limiting qua Redis Leaky Bucket. Đo lường giảm drop rate xuống 0.01% và p99 latency dưới 65ms.',
    85,
    'standard_2min',
    'system_design'
  );
  initialTurn.turnNumber = 1;

  const defaultSession: SimulationSessionDTO = {
    id: 'sim-default-01',
    targetRole: 'Senior Backend Engineer',
    targetCompany: 'Shopee',
    track: 'system_design',
    difficulty: 'senior',
    pacingMode: 'standard_2min',
    status: 'in_progress',
    questions: initialQuestions,
    currentQuestionIndex: 1,
    turns: [initialTurn],
    report: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const initialList = [defaultSession];
  saveDemoSessions(initialList);
  return initialList;
}

export function saveDemoSessions(sessions: SimulationSessionDTO[]): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SIMULATION_STORAGE_KEY, JSON.stringify(sessions));
  }
}

export const simulationRepository = {
  async listSessions(): Promise<SimulationSessionDTO[]> {
    if (demoMode) {
      return loadDemoSessions();
    }
    return request<SimulationSessionDTO[]>('/simulation/sessions');
  },

  async getSession(id: string): Promise<SimulationSessionDTO | null> {
    if (demoMode) {
      const list = loadDemoSessions();
      return list.find(s => s.id === id) || null;
    }
    return request<SimulationSessionDTO>(`/simulation/sessions/${encodeURIComponent(id)}`);
  },

  async startSession(input: StartSimulationInputDTO): Promise<SimulationSessionDTO> {
    if (demoMode) {
      const list = loadDemoSessions();
      const sessionId = `sim-${Date.now()}`;
      const questions = generateSimulationQuestions(input.track, input.difficulty, input.targetRole, input.targetCompany);

      const newSession: SimulationSessionDTO = {
        id: sessionId,
        targetRole: input.targetRole,
        targetCompany: input.targetCompany,
        track: input.track,
        difficulty: input.difficulty,
        pacingMode: input.pacingMode,
        status: 'in_progress',
        questions,
        currentQuestionIndex: 0,
        turns: [],
        report: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      list.unshift(newSession);
      saveDemoSessions(list);
      return newSession;
    }
    return request<SimulationSessionDTO>('/simulation/sessions', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async submitTurn(
    sessionId: string,
    input: SubmitTurnInputDTO
  ): Promise<{ session: SimulationSessionDTO; evaluation: TurnEvaluationDTO }> {
    if (demoMode) {
      const list = loadDemoSessions();
      const session = list.find(s => s.id === sessionId);
      if (!session) throw new Error('Phiên phỏng vấn không tồn tại.');
      if (session.status !== 'in_progress') throw new Error('Phiên phỏng vấn đã kết thúc.');

      const currentQuestion = session.questions[session.currentQuestionIndex] || 'Câu hỏi tình huống';
      const evaluation = evaluateSimulationTurn(
        currentQuestion,
        input.answer,
        input.timeTakenSeconds,
        session.pacingMode,
        session.track
      );
      evaluation.turnNumber = session.currentQuestionIndex + 1;

      session.turns.push(evaluation);
      session.currentQuestionIndex += 1;
      if (session.currentQuestionIndex >= session.questions.length) {
        session.status = 'completed';
        session.report = synthesizeSessionReport(session.turns);
      }
      session.updatedAt = new Date().toISOString();
      saveDemoSessions(list);
      return { session, evaluation };
    }
    return request<{ session: SimulationSessionDTO; evaluation: TurnEvaluationDTO }>(
      `/simulation/sessions/${encodeURIComponent(sessionId)}/turn`,
      {
        method: 'POST',
        body: JSON.stringify(input)
      }
    );
  },

  async completeSession(sessionId: string): Promise<SimulationSessionDTO> {
    if (demoMode) {
      const list = loadDemoSessions();
      const session = list.find(s => s.id === sessionId);
      if (!session) throw new Error('Phiên phỏng vấn không tồn tại.');

      session.status = 'completed';
      session.report = synthesizeSessionReport(session.turns);
      session.updatedAt = new Date().toISOString();
      saveDemoSessions(list);
      return session;
    }
    return request<SimulationSessionDTO>(`/simulation/sessions/${encodeURIComponent(sessionId)}/complete`, {
      method: 'POST'
    });
  },

  async deleteSession(sessionId: string): Promise<boolean> {
    if (demoMode) {
      const list = loadDemoSessions();
      const next = list.filter(s => s.id !== sessionId);
      saveDemoSessions(next);
      return true;
    }
    await request(`/simulation/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
    return true;
  }
};

