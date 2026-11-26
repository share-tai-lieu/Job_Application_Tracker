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

export const PRO_STORAGE_KEY = 'jobtrack.pro.status.v1';
export const PRO_ORDERS_KEY = 'jobtrack.pro.orders.v1';

export const proRepository = {
  async getStatus(): Promise<ProStatusDTO> {
    try {
      return await request<ProStatusDTO>('/pro/status');
    } catch (err) {
      if (!demoMode) throw err;
      if (typeof localStorage === 'undefined') {
        return { tier: 'free', isPro: false, expiresAt: null };
      }
      const raw = localStorage.getItem(PRO_STORAGE_KEY);
      if (!raw) return { tier: 'free', isPro: false, expiresAt: null };
      try {
        const parsed = JSON.parse(raw);
        if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
          return { tier: 'free', isPro: false, expiresAt: null };
        }
        return parsed;
      } catch {
        return { tier: 'free', isPro: false, expiresAt: null };
      }
    }
  },

  async getPlans(): Promise<ProPlanDTO[]> {
    try {
      const res = await request<{ plans: ProPlanDTO[] }>('/pro/plans');
      return res.plans;
    } catch (err) {
      if (!demoMode) throw err;
      return [
        {
          plan: 'monthly',
          name: 'Gói 1 Tháng',
          amount: 99000,
          currency: 'VND',
          durationDays: 30,
          features: [
            'Không giới hạn quản lý hồ sơ ứng tuyển',
            'AI phân tích độ khớp ATS & gợi ý từ khóa',
            'AI tạo Cover Letter cá nhân hóa không giới hạn',
            'AI Luyện phỏng vấn STAR & chấm điểm chi tiết',
            'So sánh đa offer & AI Đàm phán mức lương'
          ]
        },
        {
          plan: 'quarterly',
          name: 'Job Search Pass (90 ngày)',
          amount: 149000,
          currency: 'VND',
          durationDays: 90,
          highlightBadge: 'Phổ biến nhất',
          savingsPercent: 50,
          features: [
            'Tất cả tính năng của gói 1 tháng',
            'Trả một lần cho trọn chu kỳ tìm việc 90 ngày',
            'Không tự động gia hạn, không tự trừ tiền',
            'Phân tích JD ↔ CV không giới hạn trong 90 ngày'
          ]
        },
        {
          plan: 'yearly',
          name: 'Gói 1 Năm',
          amount: 499000,
          currency: 'VND',
          durationDays: 365,
          highlightBadge: 'Tiết kiệm nhất',
          savingsPercent: 58,
          features: [
            'Tất cả đặc quyền Pro trọn vẹn 365 ngày',
            'Giữ toàn bộ dữ liệu qua nhiều chu kỳ tìm việc',
            'Theo dõi dài hạn và so sánh nhiều giai đoạn',
            'Ưu tiên xử lý khi hệ thống quá tải'
          ]
        }
      ];
    }
  },

  async createCheckout(plan: ProPlan): Promise<CheckoutResultDTO> {
    try {
      return await request<CheckoutResultDTO>('/pro/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan })
      });
    } catch (err) {
      if (!demoMode) throw err;
      const codeSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
      const transferCode = `JTPRO${codeSuffix}`;
      const orderId = `demo_ord_${Date.now()}`;
      const prices: Record<ProPlan, number> = { monthly: 99000, quarterly: 149000, yearly: 499000 };
      const amount = prices[plan] || 99000;
      const order: ProOrderDTO = {
        orderId,
        plan,
        amount,
        currency: 'VND',
        transferCode,
        status: 'pending',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        completedAt: null,
        failureReason: null
      };

      if (typeof localStorage !== 'undefined') {
        const ordersRaw = localStorage.getItem(PRO_ORDERS_KEY);
        const orders = ordersRaw ? JSON.parse(ordersRaw) : {};
        orders[orderId] = order;
        localStorage.setItem(PRO_ORDERS_KEY, JSON.stringify(orders));
      }

      return {
        orderId,
        plan,
        amount,
        currency: 'VND',
        transferCode,
        mode: 'test',
        testNotice: 'Thanh toán đang ở chế độ thử nghiệm: hệ thống chưa kết nối cổng thanh toán thật. Bạn có thể sử dụng nút Mô phỏng Webhook để kích hoạt gói Pro.',
        bankName: null,
        accountNo: null,
        accountName: null,
        vietQrUrl: null,
        instructions: `Đơn hàng ${transferCode} đã được tạo ở chế độ thử nghiệm với số tiền ${amount.toLocaleString('vi-VN')} VND.`
      };
    }
  },

  async getOrder(orderId: string): Promise<ProOrderDTO> {
    try {
      return await request<ProOrderDTO>(`/pro/orders/${encodeURIComponent(orderId)}`);
    } catch (err) {
      if (!demoMode) throw err;
      if (typeof localStorage !== 'undefined') {
        const ordersRaw = localStorage.getItem(PRO_ORDERS_KEY);
        const orders = ordersRaw ? JSON.parse(ordersRaw) : {};
        if (orders[orderId]) return orders[orderId];
      }
      throw err;
    }
  },

  async simulatePaid(orderId: string): Promise<{ success: boolean; replayed?: boolean; orderId: string; plan: ProPlan }> {
    if (demoMode) {
      if (typeof localStorage !== 'undefined') {
        const ordersRaw = localStorage.getItem(PRO_ORDERS_KEY);
        const orders = ordersRaw ? JSON.parse(ordersRaw) : {};
        const order = orders[orderId] as ProOrderDTO | undefined;
        if (!order) throw new ApiError('Không tìm thấy đơn hàng.', 404);
        if (order.status === 'paid') {
          return { success: true, replayed: true, orderId: order.orderId, plan: order.plan };
        }
        order.status = 'paid';
        order.completedAt = new Date().toISOString();
        orders[orderId] = order;
        localStorage.setItem(PRO_ORDERS_KEY, JSON.stringify(orders));

        const days: Record<ProPlan, number> = { monthly: 30, quarterly: 90, yearly: 365 };
        const durationDays = days[order.plan] || 30;
        const currentProRaw = localStorage.getItem(PRO_STORAGE_KEY);
        let baseTime = Date.now();
        if (currentProRaw) {
          try {
            const cur = JSON.parse(currentProRaw);
            if (cur.expiresAt && new Date(cur.expiresAt).getTime() > baseTime) {
              baseTime = new Date(cur.expiresAt).getTime();
            }
          } catch {}
        }
        const expiresAt = new Date(baseTime + durationDays * 24 * 60 * 60 * 1000).toISOString();
        const proStatus: ProStatusDTO = {
          tier: 'pro',
          isPro: true,
          expiresAt,
          plan: order.plan
        };
        localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(proStatus));
        return { success: true, replayed: false, orderId: order.orderId, plan: order.plan };
      }
      return { success: true, orderId, plan: 'monthly' };
    }
    return request<{ success: boolean; replayed?: boolean; orderId: string; plan: ProPlan }>('/pro/test/simulate-webhook', {
      method: 'POST',
      body: JSON.stringify({ orderId })
    });
  }
};

