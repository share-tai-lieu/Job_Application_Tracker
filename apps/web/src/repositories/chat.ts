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

export const CHAT_HISTORY_KEY = 'jobtrack.chat_history.v1';

export const chatRepository = {
  async chat(message: string, sessionId = 'default', context?: Record<string, unknown>): Promise<ChatResponseDTO> {
    if (demoMode) {
      const apps = load();
      const lower = message.toLowerCase();
      let reply = '';
      const receipts: ChatActionReceiptDTO[] = [];

      if (lower.includes('hôm nay') || lower.includes('làm gì') || lower.includes('deadline')) {
        const withDeadline = apps.filter(a => a.deadline);
        const interviews = apps.flatMap(a => (a.interviews || []).map(i => ({ ...i, company: a.company, position: a.position })));
        reply = `📋 **Kế hoạch công việc hôm nay (Demo):**\n\n` +
          `• Tổng quan: Bạn có **${apps.length} hồ sơ** đang theo dõi.\n`;
        if (interviews.length > 0) {
          reply += `\n🎯 **Lịch phỏng vấn sắp tới:**\n` +
            interviews.slice(0, 3).map(i => `  - **${i.company}** (${i.position}): ${i.title} vào lúc ${i.at}`).join('\n') + '\n';
        }
        if (withDeadline.length > 0) {
          reply += `\n⏰ **Deadline & Bước tiếp theo:**\n` +
            withDeadline.slice(0, 3).map(a => `  - **${a.company}**: "${a.nextAction || 'Cần cập nhật'}" (Hạn chót: ${a.deadline})`).join('\n') + '\n';
        }
      } else if (lower.includes('phỏng vấn') || lower.includes('chuẩn bị')) {
        reply = `🎯 **Chuẩn bị phỏng vấn (Demo):**\n\n` +
          `1. Xem lại JD và các dự án liên quan.\n` +
          `2. Chuẩn bị 2-3 câu chuyện STAR thực tế.\n` +
          `3. Đặt câu hỏi về lộ trình phát triển và kỳ vọng trong 90 ngày đầu.`;
      } else if (lower.includes('so sánh') || lower.includes('đánh giá') || lower.includes('cơ hội')) {
        reply = `⚖️ **So sánh cơ hội (Demo):** Bạn có thể nhấn vào nút "So sánh cơ hội" trên thanh công cụ để xem ma trận xếp hạng các công ty theo 7 tiêu chí quan trọng nhất!`;
      } else {
        reply = `[JobTrack AI Demo] Tôi đã nhận được tin nhắn: "${message}". Bạn đang quản lý ${apps.length} hồ sơ ứng tuyển trong hệ thống.`;
      }

      const userMsg: ChatMessageDTO = {
        id: `demo-msg-${Date.now()}-u`,
        sender: 'user',
        message,
        createdAt: new Date().toISOString()
      };
      const botMsg: ChatMessageDTO = {
        id: `demo-msg-${Date.now()}-b`,
        sender: 'assistant',
        message: reply,
        receipts,
        provenance: 'local_fallback',
        createdAt: new Date().toISOString()
      };

      if (typeof localStorage !== 'undefined') {
        const existingRaw = localStorage.getItem(CHAT_HISTORY_KEY);
        let historyMap: Record<string, ChatMessageDTO[]> = {};
        try {
          if (existingRaw) historyMap = JSON.parse(existingRaw);
        } catch {
          historyMap = {};
        }
        if (!historyMap[sessionId]) historyMap[sessionId] = [];
        historyMap[sessionId].push(userMsg, botMsg);
        localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(historyMap));
      }

      return {
        reply,
        sessionId,
        receipts,
        provenance: 'local_fallback',
        suggestedPrompts: [...DEFAULT_SUGGESTED_CHAT_PROMPTS],
        timestamp: new Date().toISOString()
      };
    }

    return request<ChatResponseDTO>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, sessionId, context })
    });
  },

  async getHistory(sessionId = 'default'): Promise<ChatHistoryDTO> {
    if (demoMode) {
      if (typeof localStorage === 'undefined') {
        return { sessionId, messages: [], total: 0 };
      }
      const existingRaw = localStorage.getItem(CHAT_HISTORY_KEY);
      let historyMap: Record<string, ChatMessageDTO[]> = {};
      try {
        if (existingRaw) historyMap = JSON.parse(existingRaw);
      } catch {
        historyMap = {};
      }
      const messages = historyMap[sessionId] || [];
      return {
        sessionId,
        messages,
        total: messages.length
      };
    }
    return request<ChatHistoryDTO>(`/ai/chat/history?sessionId=${encodeURIComponent(sessionId)}`);
  },

  async clearHistory(sessionId = 'default'): Promise<{ success: boolean; cleared: number }> {
    if (demoMode) {
      if (typeof localStorage === 'undefined') {
        return { success: true, cleared: 0 };
      }
      const existingRaw = localStorage.getItem(CHAT_HISTORY_KEY);
      let historyMap: Record<string, ChatMessageDTO[]> = {};
      try {
        if (existingRaw) historyMap = JSON.parse(existingRaw);
      } catch {
        historyMap = {};
      }
      const count = (historyMap[sessionId] || []).length;
      delete historyMap[sessionId];
      localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(historyMap));
      return { success: true, cleared: count };
    }
    return request<{ success: boolean; cleared: number }>(`/ai/chat/history?sessionId=${encodeURIComponent(sessionId)}`, {
      method: 'DELETE'
    });
  }
};

export type {
  ChatMessageDTO,
  ChatActionReceiptDTO,
  ChatResponseDTO,
  ChatHistoryDTO,
  SkillDemandItemDTO,
  SkillGapAnalysisDTO,
  LearningMilestoneDTO,
  CareerRoadmapDTO,
  MilestoneStatus
};

