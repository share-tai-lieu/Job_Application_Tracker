import { request, ApiError } from '../transport';
import { validateResumeFile } from '../resume-file';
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

export const RESUMES_STORAGE_KEY = 'jobtrack.resumes.v1';

export const DEFAULT_DEMO_RESUME: ResumeVariantDTO = {
  id: 'resume-master-default',
  name: 'Bản CV Tiêu Chuẩn (Fullstack / Backend)',
  targetRole: 'Senior Software Engineer',
  summary: 'Kỹ sư phần mềm hơn 4 năm kinh nghiệm xây dựng hệ thống web phân tán, microservices hiệu năng cao và giải pháp cloud-native.',
  experiences: [
    {
      id: 'exp-1',
      company: 'Tech Innovations JSC',
      role: 'Senior Software Engineer',
      period: '2023 - Nay',
      bulletPoints: [
        'Thiết kế và phát triển kiến trúc Microservices phục vụ hơn 200,000 người dùng hàng ngày.',
        'Tối ưu hóa thời gian phản hồi API từ 450ms xuống 85ms bằng Redis caching và indexing PostgreSQL.',
        'Dẫn dắt chuyển đổi pipeline CI/CD sang Docker và GitHub Actions, giảm 50% thời gian triển khai.'
      ],
      technologies: ['TypeScript', 'Node.js', 'React', 'PostgreSQL', 'Docker']
    },
    {
      id: 'exp-2',
      company: 'Global Software Solutions',
      role: 'Fullstack Developer',
      period: '2021 - 2023',
      bulletPoints: [
        'Xây dựng các module frontend responsive với React và Redux Toolkit.',
        'Tích hợp cổng thanh toán trực tuyến và hệ thống xác thực bảo mật OAuth 2.0 / JWT.'
      ],
      technologies: ['JavaScript', 'React', 'Node.js', 'MySQL', 'AWS']
    }
  ],
  skillGroups: [
    {
      category: 'Ngôn ngữ lập trình',
      skills: ['TypeScript', 'JavaScript', 'SQL', 'Go', 'HTML5', 'CSS3']
    },
    {
      category: 'Framework & Công cụ',
      skills: ['React', 'Node.js', 'Express', 'PostgreSQL', 'Redis', 'Docker', 'Git', 'CI/CD']
    }
  ],
  isMaster: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

export function loadDemoResumes(): ResumeVariantDTO[] {
  if (typeof localStorage === 'undefined') return [DEFAULT_DEMO_RESUME];
  const stored = localStorage.getItem(RESUMES_STORAGE_KEY);
  if (stored === null) {
    localStorage.setItem(RESUMES_STORAGE_KEY, JSON.stringify([DEFAULT_DEMO_RESUME]));
    return [DEFAULT_DEMO_RESUME];
  }
  try {
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.every(item => item && typeof item.id === 'string' && item.id.trim() && validateResumeInput({ name: item.name, targetRole: item.targetRole, summary: item.summary, experiences: item.experiences, skillGroups: item.skillGroups, isMaster: item.isMaster }).ok)) return parsed;
  } catch {}
  throw new ApiError('Không đọc được thư viện CV đã lưu. Dữ liệu gốc được giữ nguyên; hãy kiểm tra hoặc khôi phục từ bản xuất của bạn.', 422);
}

export function saveDemoResumes(items: ResumeVariantDTO[]): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(RESUMES_STORAGE_KEY, JSON.stringify(items));
  }
}

export const resumeRepository = {
  async list(): Promise<ResumeVariantDTO[]> {
    if (demoMode) {
      return loadDemoResumes();
    }
    return request<ResumeVariantDTO[]>('/resumes');
  },

  async get(id: string): Promise<ResumeVariantDTO> {
    if (demoMode) {
      const items = loadDemoResumes();
      const item = items.find(r => r.id === id);
      if (!item) throw new ApiError('Không tìm thấy phiên bản CV.', 404);
      return item;
    }
    return request<ResumeVariantDTO>(`/resumes/${encodeURIComponent(id)}`);
  },

  async create(input: Omit<ResumeVariantDTO, 'id' | 'createdAt' | 'updatedAt'>): Promise<ResumeVariantDTO> {
    const val = validateResumeInput(input);
    if (!val.ok) {
      throw new ApiError(val.message || 'Thông tin CV không hợp lệ.', 422);
    }
    if (demoMode) {
      const items = loadDemoResumes();
      const id = `resume-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date().toISOString();
      if (input.isMaster) {
        items.forEach(r => { r.isMaster = false; });
      }
      const newItem: ResumeVariantDTO = {
        ...val.data,
        id,
        createdAt: now,
        updatedAt: now
      };
      items.unshift(newItem);
      saveDemoResumes(items);
      return newItem;
    }
    return request<ResumeVariantDTO>('/resumes', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async update(id: string, input: Omit<ResumeVariantDTO, 'id' | 'createdAt' | 'updatedAt'>): Promise<ResumeVariantDTO> {
    const val = validateResumeInput(input);
    if (!val.ok) {
      throw new ApiError(val.message || 'Thông tin CV không hợp lệ.', 422);
    }
    if (demoMode) {
      const items = loadDemoResumes();
      const idx = items.findIndex(r => r.id === id);
      if (idx === -1) throw new ApiError('Không tìm thấy phiên bản CV.', 404);
      if (input.isMaster) {
        items.forEach(r => {
          if (r.id !== id) r.isMaster = false;
        });
      }
      const updated: ResumeVariantDTO = {
        ...val.data,
        id,
        createdAt: items[idx].createdAt,
        updatedAt: new Date().toISOString()
      };
      items[idx] = updated;
      saveDemoResumes(items);
      return updated;
    }
    return request<ResumeVariantDTO>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input)
    });
  },

  async delete(id: string): Promise<void> {
    if (demoMode) {
      const items = loadDemoResumes();
      const filtered = items.filter(r => r.id !== id);
      if (filtered.length === items.length) {
        throw new ApiError('Không tìm thấy phiên bản CV để xóa.', 404);
      }
      saveDemoResumes(filtered);
      return;
    }
    await request<void>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  async tailor(input: ResumeTailorInput): Promise<ResumeTailorResultDTO> {
    const val = validateResumeTailorInput(input);
    if (!val.ok) {
      throw new ApiError(val.message || 'Yêu cầu may đo CV chưa hợp lệ.', 422);
    }
    if (demoMode) {
      let base: ResumeVariantDTO | undefined;
      if (val.data.resumeId) {
        base = loadDemoResumes().find(r => r.id === val.data.resumeId);
        if (!base) throw new ApiError('Không tìm thấy phiên bản CV.', 404);
      } else if (val.data.baseResume && val.data.baseResume.name) {
        base = {
          id: 'temp-base',
          name: val.data.baseResume.name,
          targetRole: val.data.baseResume.targetRole,
          summary: val.data.baseResume.summary || '',
          experiences: val.data.baseResume.experiences || [],
          skillGroups: val.data.baseResume.skillGroups || [],
          isMaster: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      } else {
        base = loadDemoResumes().filter(r => r.isMaster).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      }
      if (!base) throw new ApiError('Chưa có CV nguồn để may đo. Hãy chọn một phiên bản CV hoặc cung cấp nội dung CV của bạn.', 422);
      return tailorResumeForJob(base, val.data.jobDetails);
    }
    return request<ResumeTailorResultDTO>('/resumes/tailor', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }
};

export const RESUME_OPTIMIZER_KEY = 'jobtrack.resume_optimizer.v1';

export function loadDemoOptimizations(): OptimizedResumeVariantDTO[] {
  try {
    const raw = localStorage.getItem(RESUME_OPTIMIZER_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveDemoOptimizations(list: OptimizedResumeVariantDTO[]): void {
  localStorage.setItem(RESUME_OPTIMIZER_KEY, JSON.stringify(list));
}

export const resumeOptimizerRepository = {
  async parseFile(file: File): Promise<string> {
    validateResumeFile(file);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'txt' || ext === 'md') {
      return await file.text();
    }
    if (ext === 'docx') {
      try {
        const mammoth = await import('mammoth');
        const arrayBuffer = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer });
        if (res.value && res.value.trim().length > 0) {
          return res.value.trim();
        }
      } catch {
      }
    }
    if (demoMode) {
      throw new ApiError('Bản dùng thử không gửi CV tới máy chủ. Hãy dán nội dung, chọn CV mẫu hoặc dùng file TXT, MD hay DOCX có văn bản.', 0, 'demo_api_disabled');
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Không thể đọc dữ liệu file CV.'));
      reader.onerror = () => reject(new Error('Không thể mở file CV. Hãy chọn lại file và thử lại.'));
      reader.onabort = () => reject(new Error('Đã hủy đọc file CV.'));
      reader.readAsDataURL(file);
    });
    const res = await request<{ text: string }>('/resume/parse-file', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, base64 })
    });
    return res.text;
  },

  async diagnose(input: OptimizeResumeInputDTO): Promise<OptimizedResumeVariantDTO> {
    if (demoMode) {
      const diagnostic = diagnoseAtsKeywordGaps(input.resumeText, input.jobDescription, {
        jobTitle: input.jobTitle
      });
      const bullets = extractBulletsFromResume(input.resumeText);
      const missingCritical = diagnostic.keywordGaps
        .filter(k => !k.matched)
        .slice(0, 6)
        .map(k => k.keyword);
      const proposals = rewriteBulletPointsXyz(bullets, missingCritical);

      const now = new Date().toISOString();
      const variant: OptimizedResumeVariantDTO = {
        id: `opt-${Date.now()}`,
        applicationId: input.applicationId,
        jobTitle: input.jobTitle?.trim() || 'Vị trí chưa đặt tên',
        company: input.company?.trim() || 'Công ty chưa đặt tên',
        originalResume: input.resumeText,
        targetJobText: input.jobDescription,
        diagnosticResult: diagnostic,
        proposals,
        synthesizedResume: input.resumeText,
        createdAt: now,
        updatedAt: now
      };

      const existingList = loadDemoOptimizations();
      saveDemoOptimizations([variant, ...existingList.filter(o => o.id !== variant.id)]);
      return variant;
    }

    return request<OptimizedResumeVariantDTO>('/resume/diagnose', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async applyRewrites(id: string, input: ApplyRewritesInputDTO): Promise<OptimizedResumeVariantDTO> {
    if (demoMode) {
      const list = loadDemoOptimizations();
      const existing = list.find(o => o.id === id);
      if (!existing) {
        throw new Error('Resume optimization record not found.');
      }

      const synthesizedResume = synthesizeOptimizedResume(
        existing.originalResume,
        input.acceptedBullets,
        input.injectedKeywords || []
      );

      const updatedDiagnostic = diagnoseAtsKeywordGaps(synthesizedResume, existing.targetJobText, {
        jobTitle: existing.jobTitle && existing.jobTitle !== 'Vị trí chưa đặt tên' ? existing.jobTitle : undefined
      });

      const updatedProposals = existing.proposals.map(p => {
        const chosen = input.acceptedBullets[p.originalBullet];
        if (chosen) {
          const matchingVariant = p.variants.find(v => v.rewrittenText === chosen);
          return {
            ...p,
            selectedVariant: matchingVariant ? matchingVariant.variantType : p.selectedVariant
          };
        }
        return p;
      });

      const updatedVariant: OptimizedResumeVariantDTO = {
        ...existing,
        diagnosticResult: updatedDiagnostic,
        proposals: updatedProposals,
        synthesizedResume,
        updatedAt: new Date().toISOString()
      };

      const nextList = list.map(o => o.id === id ? updatedVariant : o);
      saveDemoOptimizations(nextList);
      return updatedVariant;
    }

    return request<OptimizedResumeVariantDTO>(`/resume/optimizations/${encodeURIComponent(id)}/apply`, {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },

  async list(): Promise<OptimizedResumeVariantDTO[]> {
    if (demoMode) {
      return loadDemoOptimizations();
    }
    return request<OptimizedResumeVariantDTO[]>('/resume/optimizations');
  },

  async getById(id: string): Promise<OptimizedResumeVariantDTO | null> {
    if (demoMode) {
      const list = loadDemoOptimizations();
      return list.find(o => o.id === id) || null;
    }
    return request<OptimizedResumeVariantDTO>(`/resume/optimizations/${encodeURIComponent(id)}`);
  },

  async delete(id: string): Promise<boolean> {
    if (demoMode) {
      const list = loadDemoOptimizations().filter(o => o.id !== id);
      saveDemoOptimizations(list);
      return true;
    }
    await request(`/resume/optimizations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  }
};

