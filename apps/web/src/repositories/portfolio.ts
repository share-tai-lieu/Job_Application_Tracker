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

export const PORTFOLIO_STORAGE_KEY = 'jobtrack_candidate_portfolio';

export function loadDemoPortfolio(): PortfolioConfigDTO {
  if (typeof localStorage === 'undefined') {
    return {
      id: 'port-demo-default',
      slug: 'nhat-tan-lead',
      title: 'Lead Software Architect',
      bio: 'Chuyên gia xây dựng hệ thống phần mềm phân tán, microservices chịu tải cao và kiến trúc cloud-native.',
      location: 'Thành phố Hồ Chí Minh, Việt Nam',
      salaryExpectation: '60.000.000 - 80.000.000 VNĐ',
      targetRoles: ['Lead Backend Engineer', 'Solutions Architect'],
      displaySettings: DEFAULT_DISPLAY_SETTINGS,
      isPublic: true,
      shareToken: 'demo-share-token-12345',
      tokenExpiresAt: null,
      accessCount: 14,
      lastAccessedAt: new Date(Date.now() - 3600000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  const raw = localStorage.getItem(PORTFOLIO_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as PortfolioConfigDTO;
    } catch {
    }
  }

  const defaultPortfolio: PortfolioConfigDTO = {
    id: 'port-demo-01',
    slug: 'nhat-tan-lead',
    title: 'Lead Software Architect',
    bio: 'Chuyên gia xây dựng hệ thống phần mềm phân tán, microservices chịu tải cao và kiến trúc cloud-native.',
    location: 'Thành phố Hồ Chí Minh, Việt Nam',
    salaryExpectation: '60.000.000 - 80.000.000 VNĐ',
    targetRoles: ['Lead Backend Engineer', 'Solutions Architect'],
    displaySettings: DEFAULT_DISPLAY_SETTINGS,
    isPublic: true,
    shareToken: 'demo-share-token-12345',
    tokenExpiresAt: null,
    accessCount: 14,
    lastAccessedAt: new Date(Date.now() - 3600000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  saveDemoPortfolio(defaultPortfolio);
  return defaultPortfolio;
}

export function saveDemoPortfolio(portfolio: PortfolioConfigDTO): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify(portfolio));
  }
}

export const portfolioRepository = {
  async getPortfolio(): Promise<PortfolioConfigDTO> {
    if (demoMode) {
      return loadDemoPortfolio();
    }
    return request<PortfolioConfigDTO>('/portfolio');
  },

  async updatePortfolio(input: UpdatePortfolioInputDTO): Promise<PortfolioConfigDTO> {
    if (demoMode) {
      const current = loadDemoPortfolio();
      const updated: PortfolioConfigDTO = {
        ...current,
        title: input.title !== undefined ? input.title.trim() : current.title,
        slug: input.slug !== undefined ? input.slug.trim().toLowerCase() : current.slug,
        bio: input.bio !== undefined ? input.bio : current.bio,
        location: input.location !== undefined ? input.location : current.location,
        salaryExpectation: input.salaryExpectation !== undefined ? input.salaryExpectation : current.salaryExpectation,
        targetRoles: input.targetRoles !== undefined ? input.targetRoles : current.targetRoles,
        isPublic: input.isPublic !== undefined ? input.isPublic : current.isPublic,
        displaySettings: {
          ...current.displaySettings,
          ...(input.displaySettings || {})
        },
        updatedAt: new Date().toISOString()
      };
      saveDemoPortfolio(updated);
      return updated;
    }
    return request<PortfolioConfigDTO>('/portfolio', {
      method: 'PUT',
      body: JSON.stringify(input)
    });
  },

  async generateToken(expiryDays?: number): Promise<ShareTokenDTO> {
    if (demoMode) {
      const current = loadDemoPortfolio();
      const token = `demo-tok-${Date.now()}`;
      const expiresAt = expiryDays ? new Date(Date.now() + expiryDays * 86400000).toISOString() : null;

      current.shareToken = token;
      current.tokenExpiresAt = expiresAt;
      current.updatedAt = new Date().toISOString();
      saveDemoPortfolio(current);

      return {
        token,
        publicUrl: `/dossier/${token}`,
        accessCount: current.accessCount || 0,
        lastAccessedAt: current.lastAccessedAt || null,
        expiresAt,
        isActive: true
      };
    }
    return request<ShareTokenDTO>('/portfolio/token', {
      method: 'POST',
      body: JSON.stringify({ expiryDays })
    });
  },

  async revokeToken(): Promise<boolean> {
    if (demoMode) {
      const current = loadDemoPortfolio();
      current.shareToken = null;
      current.tokenExpiresAt = null;
      current.updatedAt = new Date().toISOString();
      saveDemoPortfolio(current);
      return true;
    }
    await request('/portfolio/token', { method: 'DELETE' });
    return true;
  },

  async getPublicDossier(token: string): Promise<PublicDossierViewDTO | null> {
    if (demoMode) {
      const config = loadDemoPortfolio();
      if (!config.isPublic || config.shareToken !== token) {
        return null;
      }
      if (config.tokenExpiresAt && new Date(config.tokenExpiresAt) < new Date()) {
        return null;
      }

      config.accessCount = (config.accessCount || 0) + 1;
      config.lastAccessedAt = new Date().toISOString();
      saveDemoPortfolio(config);

      const demoSkills: DossierSkillItemDTO[] = [
        { name: 'TypeScript', category: 'Language', verified: true },
        { name: 'Node.js', category: 'Backend', verified: true },
        { name: 'Distributed Systems', category: 'Architecture', verified: true },
        { name: 'PostgreSQL', category: 'Database', verified: true },
        { name: 'System Design', category: 'Architecture', verified: true },
        { name: 'React', category: 'Frontend', verified: true }
      ];

      const demoRoadmap: DossierRoadmapProgressDTO = {
        targetRole: config.targetRoles[0] || 'Lead Software Architect',
        progressPercent: 85,
        completedMilestones: 4,
        totalMilestones: 5
      };

      const demoSimulation: DossierSimulationReadinessDTO = {
        grade: 'Ready',
        score: 92,
        track: 'system_design'
      };

      return synthesizePublicDossier(
        config,
        'Nhật Tân',
        demoSkills,
        demoRoadmap,
        demoSimulation,
        3
      );
    }
    return request<PublicDossierViewDTO>(`/public/dossier/${encodeURIComponent(token)}`);
  }
};

export const COMPENSATION_STORAGE_KEY = 'jobtrack.compensation_forecasts.v1';

export function createDefaultDemoForecast(): CompensationForecastDTO {
  const defaultPkg: CompensationPackageDTO = {
    baseSalaryMonthly: 55000000,
    currency: 'VND',
    hasMonth13: true,
    performanceBonusAnnual: 55000000,
    equityGrant: {
      type: 'esop',
      totalShares: 20000,
      strikePrice: 20000,
      currentFairMarketValue: 60000,
      vestingYears: 4,
      cliffMonths: 12
    }
  };

  const vestingSchedule = computeVestingSchedule(defaultPkg.equityGrant);
  const scenarios = forecastCompensationScenarios(defaultPkg);
  const baseAnnual = defaultPkg.baseSalaryMonthly * 12;
  const m13 = defaultPkg.hasMonth13 ? defaultPkg.baseSalaryMonthly : 0;
  const bonus = defaultPkg.performanceBonusAnnual || 0;
  const annualCash = baseAnnual + m13 + bonus;
  const benchmark = evaluateMarketBenchmark('Senior Frontend Engineer', 'senior', annualCash, 'VND');
  const leveragePoints = deriveNegotiationLeveragePoints(defaultPkg, benchmark, 'Shopee Vietnam');

  return {
    id: 'demo-forecast-shopee-1',
    company: 'Shopee Vietnam',
    role: 'Senior Frontend Engineer',
    level: 'senior',
    package: defaultPkg,
    vestingSchedule,
    scenarios,
    benchmark,
    leveragePoints,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function loadDemoForecasts(): CompensationForecastDTO[] {
  try {
    const raw = localStorage.getItem(COMPENSATION_STORAGE_KEY);
    if (!raw) {
      const initial = [createDefaultDemoForecast()];
      saveDemoForecasts(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [createDefaultDemoForecast()];
  } catch {
    return [createDefaultDemoForecast()];
  }
}

export function saveDemoForecasts(list: CompensationForecastDTO[]): void {
  try {
    localStorage.setItem(COMPENSATION_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

export const compensationRepository = {
  async list(): Promise<CompensationForecastDTO[]> {
    if (demoMode) {
      return loadDemoForecasts();
    }
    return request<CompensationForecastDTO[]>('/compensation/forecasts');
  },

  async getById(id: string): Promise<CompensationForecastDTO | null> {
    if (demoMode) {
      const list = loadDemoForecasts();
      return list.find(f => f.id === id) || null;
    }
    const list = await request<CompensationForecastDTO[]>('/compensation/forecasts');
    return list.find(f => f.id === id) || null;
  },

  async create(input: CreateCompensationForecastInputDTO): Promise<CompensationForecastDTO> {
    if (demoMode) {
      const vestingSchedule = computeVestingSchedule(input.package.equityGrant);
      const scenarios = forecastCompensationScenarios(input.package);
      const baseAnnual = input.package.baseSalaryMonthly * 12;
      const m13 = input.package.hasMonth13 ? input.package.baseSalaryMonthly : 0;
      const bonus = input.package.performanceBonusAnnual || 0;
      const annualCash = baseAnnual + m13 + bonus;
      const benchmark = evaluateMarketBenchmark(input.role, input.level, annualCash, input.package.currency);
      const leveragePoints = deriveNegotiationLeveragePoints(input.package, benchmark, input.company);

      const forecast: CompensationForecastDTO = {
        id: `demo-forecast-${Date.now()}`,
        company: input.company,
        role: input.role,
        level: input.level,
        applicationId: input.applicationId || null,
        package: input.package,
        vestingSchedule,
        scenarios,
        benchmark,
        leveragePoints,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const list = loadDemoForecasts();
      list.unshift(forecast);
      saveDemoForecasts(list);
      return forecast;
    }
    return request<CompensationForecastDTO>('/compensation/forecasts', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async delete(id: string): Promise<boolean> {
    if (demoMode) {
      const list = loadDemoForecasts().filter(f => f.id !== id);
      saveDemoForecasts(list);
      return true;
    }
    await request(`/compensation/forecasts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  },

  async getBenchmark(
    role: string,
    level: SeniorityLevel,
    annualCash: number,
    currency: Currency = 'VND'
  ): Promise<CompensationBenchmarkDTO> {
    if (demoMode) {
      return evaluateMarketBenchmark(role, level, annualCash, currency);
    }
    return request<CompensationBenchmarkDTO>(
      `/compensation/benchmark?role=${encodeURIComponent(role)}&level=${encodeURIComponent(level)}&annualCash=${annualCash}&currency=${currency}`
    );
  }
};

export const CAREER_TRAJECTORY_KEY = 'jobtrack.career_trajectory.v1';

export function loadDemoTrajectory(): TrajectorySimulationDTO | null {
  try {
    const raw = localStorage.getItem(CAREER_TRAJECTORY_KEY);
    if (!raw) {
      const defaultSim = simulateCareerTrajectory({
        currentRole: 'Senior Frontend Engineer',
        currentLevel: 'Senior',
        targetTrack: 'ic',
        targetRole: 'Staff',
        horizonYears: 4,
        userScores: {
          technical_breadth: 75,
          system_scale: 70,
          org_influence: 60,
          mentorship_culture: 65,
          business_impact: 70
        }
      });
      localStorage.setItem(CAREER_TRAJECTORY_KEY, JSON.stringify(defaultSim));
      return defaultSim;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveDemoTrajectory(sim: TrajectorySimulationDTO): void {
  try {
    localStorage.setItem(CAREER_TRAJECTORY_KEY, JSON.stringify(sim));
  } catch {}
}

export const careerTrajectoryRepository = {
  async getTrajectory(): Promise<TrajectorySimulationDTO | null> {
    if (demoMode) {
      return loadDemoTrajectory();
    }
    return request<TrajectorySimulationDTO | null>('/trajectory');
  },

  async simulate(input: SimulateTrajectoryInputDTO): Promise<TrajectorySimulationDTO> {
    if (demoMode) {
      const sim = simulateCareerTrajectory(input);
      saveDemoTrajectory(sim);
      return sim;
    }
    return request<TrajectorySimulationDTO>('/trajectory/simulate', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async updateCompetencies(input: UpdateCompetenciesInputDTO): Promise<TrajectorySimulationDTO> {
    if (demoMode) {
      const existing = loadDemoTrajectory();
      const currentRole = existing ? existing.currentRole : 'Senior Frontend Engineer';
      const currentLevel = existing && existing.readiness ? existing.readiness.currentLevel : 'Senior';
      const targetTrack = existing ? existing.targetTrack : 'ic';
      const targetRole = existing ? existing.targetRole : (targetTrack === 'ic' ? 'Staff' : 'Tech Lead');
      const horizonYears = existing ? existing.horizonYears : 4;
      const sim = simulateCareerTrajectory({
        currentRole,
        currentLevel,
        targetTrack,
        targetRole,
        horizonYears,
        userScores: input.scores
      });
      saveDemoTrajectory(sim);
      return sim;
    }
    return request<TrajectorySimulationDTO>('/trajectory/competencies', {
      method: 'PUT',
      body: JSON.stringify(input)
    });
  }
};

