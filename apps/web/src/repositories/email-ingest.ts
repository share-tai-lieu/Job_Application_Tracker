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
  validateEmailApplyInput,
  TERMINAL_STATUSES,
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

export const emailIngestRepository = {
  async parseEmail(content: string, subject?: string, sender?: string): Promise<EmailIngestProposalDTO> {
    if (demoMode) {
      const apps = await repository.list();
      const extracted = parseEmailContent(content, subject, sender);
      const appsSummary = apps.map(a => ({
        id: a.id,
        company: a.company,
        position: a.position,
        status: a.status
      }));
      return generateIngestionProposal(extracted, appsSummary);
    }
    return request<EmailIngestProposalDTO>('/ingest/email/parse', {
      method: 'POST',
      body: JSON.stringify({ emailContent: content, subject, sender })
    });
  },

  async applyProposal(proposal: EmailIngestProposalDTO): Promise<EmailIngestApplyResultDTO> {
    const validation = validateEmailApplyInput(proposal);
    if (!validation.ok) throw new Error(validation.message);
    if (demoMode) {
      if (proposal.actionType === 'create_application') {
        const appData = proposal.proposedApplication!;
        const draft = {
          ...emptyDraft,
          company: appData.company,
          position: appData.position,
          status: appData.status,
          notes: appData.notes || '',
          nextAction: appData.nextAction || ''
        };
        const created = await repository.save(draft);
        let interviewId: string | null = null;
        if (proposal.proposedInterview) {
          const added = await repository.interview(created.id, {
            id: `new-${crypto.randomUUID()}`,
            title: proposal.proposedInterview.title,
            at: proposal.proposedInterview.at,
            timezone: proposal.proposedInterview.timezone,
            format: proposal.proposedInterview.format,
            location: proposal.proposedInterview.location,
            preparation: proposal.proposedInterview.preparation || '',
            notes: proposal.proposedInterview.notes || '',
            status: 'Scheduled'
          }, created.version);
          interviewId = added.id;
        }
        return {
          success: true,
          actionTaken: 'create_application',
          applicationId: created.id,
          interviewId,
          message: `Đã tạo mới hồ sơ ứng tuyển tại ${appData.company}.`
        };
      }

      const targetId = proposal.matchedApplicationId!;
      const apps = await repository.list();
      const current = apps.find(a => a.id === targetId);
      if (!current) {
        throw new Error('Không tìm thấy hồ sơ để cập nhật.');
      }
      const appData = proposal.proposedApplication!;
      const normalizeIdentity = (value: string) => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
      if (normalizeIdentity(current.company) !== normalizeIdentity(appData.company) || normalizeIdentity(current.position) !== normalizeIdentity(appData.position)) {
        throw new ApiError('Công ty hoặc vị trí của hồ sơ đã thay đổi. Hãy phân tích lại email trước khi áp dụng.', 409, 'conflict');
      }

      const statusRank: Record<string, number> = { Saved: 0, Applied: 1, Screening: 2, Interview: 3, Offer: 4, Rejected: 5, Withdrawn: 5 };
      const requestedStatus = appData.status;
      const advances = !(TERMINAL_STATUSES.has(current.status) && !TERMINAL_STATUSES.has(requestedStatus)) && statusRank[requestedStatus] > statusRank[current.status];
      const updatedStatus = advances ? requestedStatus : current.status;
      const updatedApp = await repository.save({
        ...current,
        status: updatedStatus,
        nextAction: proposal.proposedApplication?.nextAction || current.nextAction
      }, current.id, { version: current.version });

      let interviewId: string | null = null;
      if (proposal.actionType === 'schedule_interview' && proposal.proposedInterview) {
        const added = await repository.interview(current.id, {
          id: `new-${crypto.randomUUID()}`,
          title: proposal.proposedInterview.title,
          at: proposal.proposedInterview.at,
          timezone: proposal.proposedInterview.timezone,
          format: proposal.proposedInterview.format,
          location: proposal.proposedInterview.location,
          preparation: proposal.proposedInterview.preparation || '',
          notes: proposal.proposedInterview.notes || '',
          status: 'Scheduled'
        }, updatedApp.version);
        interviewId = added.id;
      }

      return {
        success: true,
        actionTaken: proposal.actionType,
        applicationId: targetId,
        interviewId,
        message: advances ? `Đã cập nhật trạng thái hồ sơ thành "${updatedStatus}".` : `Hồ sơ đang ở "${current.status}", email này không làm lùi trạng thái.`
      };
    }

    return request<EmailIngestApplyResultDTO>('/ingest/email/apply', {
      method: 'POST',
      body: JSON.stringify(proposal)
    });
  }
};

export const OUTREACH_STORAGE_KEY = 'jobtrack.outreach.campaigns.v1';

export function defaultDemoCampaign(): OutreachCampaignDTO {
  const steps = generateOutreachSequence('referral_request', 'engineer', 'Senior Frontend Engineer', 'Shopee Vietnam');
  const recipients: OutreachRecipientDTO[] = [
    {
      id: 'demo-rec-1',
      campaignId: 'demo-camp-1',
      contactId: null,
      name: 'Nguyễn Văn Minh',
      title: 'Senior Frontend Architect',
      company: 'Shopee Vietnam',
      channel: 'linkedin',
      email: 'minh.nguyen@shopee.vn',
      linkedinUrl: 'https://linkedin.com/in/minh-shopee',
      currentStepIndex: 1,
      status: 'pending',
      lastContactedAt: null,
      notes: 'Alumni ĐH Bách Khoa',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'demo-rec-2',
      campaignId: 'demo-camp-1',
      contactId: null,
      name: 'Trần Thu Hà',
      title: 'Engineering Manager',
      company: 'Shopee Vietnam',
      channel: 'linkedin',
      email: 'ha.tran@shopee.vn',
      linkedinUrl: 'https://linkedin.com/in/ha-shopee',
      currentStepIndex: 2,
      status: 'replied',
      lastContactedAt: new Date(Date.now() - 86400000).toISOString(),
      notes: 'Đã hẹn gửi CV qua email',
      createdAt: new Date(Date.now() - 172800000).toISOString(),
      updatedAt: new Date(Date.now() - 86400000).toISOString()
    }
  ];
  return {
    id: 'demo-camp-1',
    name: 'Chiến dịch Referral Shopee Q4',
    objective: 'referral_request',
    targetType: 'engineer',
    targetCompany: 'Shopee Vietnam',
    targetRole: 'Senior Frontend Engineer',
    status: 'active',
    steps,
    recipients,
    analytics: computeCampaignMetrics(recipients),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function loadDemoCampaigns(): OutreachCampaignDTO[] {
  if (typeof localStorage === 'undefined') return [defaultDemoCampaign()];
  const raw = localStorage.getItem(OUTREACH_STORAGE_KEY);
  if (!raw) {
    const initial = [defaultDemoCampaign()];
    localStorage.setItem(OUTREACH_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return [defaultDemoCampaign()];
  }
}

export function saveDemoCampaigns(campaigns: OutreachCampaignDTO[]): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(OUTREACH_STORAGE_KEY, JSON.stringify(campaigns));
  }
}

export const outreachRepository = {
  async listCampaigns(): Promise<OutreachCampaignDTO[]> {
    if (demoMode) {
      return loadDemoCampaigns();
    }
    return request<OutreachCampaignDTO[]>('/outreach/campaigns');
  },

  async getCampaign(id: string): Promise<OutreachCampaignDTO | null> {
    if (demoMode) {
      const list = loadDemoCampaigns();
      return list.find(c => c.id === id) || null;
    }
    return request<OutreachCampaignDTO>(`/outreach/campaigns/${encodeURIComponent(id)}`);
  },

  async createCampaign(input: CreateCampaignInputDTO): Promise<OutreachCampaignDTO> {
    if (demoMode) {
      const list = loadDemoCampaigns();
      const campaignId = `camp-${Date.now()}`;
      const steps = input.customSteps && input.customSteps.length > 0
        ? input.customSteps.map((s, idx) => ({ ...s, id: `step-${idx + 1}` }))
        : generateOutreachSequence(input.objective, input.targetType, input.targetRole, input.targetCompany);

      const newCampaign: OutreachCampaignDTO = {
        id: campaignId,
        name: input.name,
        objective: input.objective,
        targetType: input.targetType,
        targetCompany: input.targetCompany,
        targetRole: input.targetRole,
        status: 'active',
        steps,
        recipients: [],
        analytics: computeCampaignMetrics([]),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      list.unshift(newCampaign);
      saveDemoCampaigns(list);
      return newCampaign;
    }
    return request<OutreachCampaignDTO>('/outreach/campaigns', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async addRecipient(campaignId: string, input: AddRecipientInputDTO): Promise<OutreachRecipientDTO> {
    if (demoMode) {
      const list = loadDemoCampaigns();
      const campaign = list.find(c => c.id === campaignId);
      if (!campaign) throw new Error('Chiến dịch không tồn tại.');

      const newRecipient: OutreachRecipientDTO = {
        id: `rec-${Date.now()}`,
        campaignId,
        contactId: input.contactId || null,
        name: input.name,
        title: input.title || '',
        company: input.company,
        channel: input.channel || 'linkedin',
        email: input.email || null,
        linkedinUrl: input.linkedinUrl || null,
        currentStepIndex: 1,
        status: 'pending',
        lastContactedAt: null,
        notes: input.notes || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      campaign.recipients.unshift(newRecipient);
      campaign.analytics = computeCampaignMetrics(campaign.recipients);
      campaign.updatedAt = new Date().toISOString();
      saveDemoCampaigns(list);
      return newRecipient;
    }
    return request<OutreachRecipientDTO>(`/outreach/campaigns/${encodeURIComponent(campaignId)}/recipients`, {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async updateRecipientStep(recipientId: string, input: UpdateRecipientStepInputDTO): Promise<OutreachRecipientDTO> {
    if (demoMode) {
      const list = loadDemoCampaigns();
      let found: OutreachRecipientDTO | null = null;
      for (const c of list) {
        const r = c.recipients.find(rec => rec.id === recipientId);
        if (r) {
          r.currentStepIndex = input.currentStepIndex;
          r.status = input.status;
          if (input.notes !== undefined) r.notes = input.notes;
          if (input.status !== 'pending') r.lastContactedAt = new Date().toISOString();
          r.updatedAt = new Date().toISOString();
          c.analytics = computeCampaignMetrics(c.recipients);
          c.updatedAt = new Date().toISOString();
          found = r;
          break;
        }
      }
      if (!found) throw new Error('Không tìm thấy người nhận.');
      saveDemoCampaigns(list);
      return found;
    }
    return request<OutreachRecipientDTO>(`/outreach/recipients/${encodeURIComponent(recipientId)}/step`, {
      method: 'PATCH',
      body: JSON.stringify(input)
    });
  },

  async deleteCampaign(id: string): Promise<boolean> {
    if (demoMode) {
      const list = loadDemoCampaigns();
      const next = list.filter(c => c.id !== id);
      saveDemoCampaigns(next);
      return true;
    }
    await request(`/outreach/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  }
};

