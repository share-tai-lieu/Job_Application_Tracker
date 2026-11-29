export const APPLICATION_STATUSES = [
  'Saved',
  'Applied',
  'Screening',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn'
] as const;

export type ApplicationStatus = typeof APPLICATION_STATUSES[number];

export const APPLICATION_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  Saved: ['Applied', 'Withdrawn'],
  Applied: ['Screening', 'Interview', 'Rejected', 'Withdrawn'],
  Screening: ['Interview', 'Rejected', 'Withdrawn'],
  Interview: ['Offer', 'Rejected', 'Withdrawn'],
  Offer: ['Rejected', 'Withdrawn'],
  Rejected: ['Applied', 'Withdrawn'],
  Withdrawn: ['Applied', 'Rejected']
};

export const REAPPLY_TRANSITIONS = new Set<string>(['Rejected->Applied', 'Withdrawn->Applied']);

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  if (from === to) return false;
  const allowed = APPLICATION_TRANSITIONS[from];
  return Array.isArray(allowed) && allowed.includes(to);
}

export function requiresReapplyConfirmation(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return REAPPLY_TRANSITIONS.has(`${from}->${to}`);
}

export function describeInvalidTransition(from: ApplicationStatus, to: ApplicationStatus): string {
  const allowed = APPLICATION_TRANSITIONS[from] ?? [];
  if (allowed.length === 0) return `Trạng thái "${from}" không thể chuyển sang "${to}".`;
  return `Không thể chuyển từ "${from}" sang "${to}". Chỉ có thể chuyển sang: ${allowed.join(', ')}.`;
}

export const TERMINAL_STATUSES = new Set<ApplicationStatus>(['Rejected', 'Withdrawn']);
export const ACTIVE_STATUSES = new Set<ApplicationStatus>([
  'Saved',
  'Applied',
  'Screening',
  'Interview',
  'Offer'
]);

export const WORK_MODES = ['On-site', 'Hybrid', 'Remote'] as const;
export type WorkMode = typeof WORK_MODES[number];

export const INTERVIEW_FORMATS = ['Online', 'Phone', 'On-site', 'Other'] as const;
export type InterviewFormat = typeof INTERVIEW_FORMATS[number];

export const INTERVIEW_STATUSES = ['Scheduled', 'Completed', 'Cancelled'] as const;
export type InterviewStatus = typeof INTERVIEW_STATUSES[number];

export const SORT_ALLOWLIST = [
  'createdAt:desc',
  'createdAt:asc',
  'appliedAt:desc',
  'appliedAt:asc'
] as const;
export type SortOption = typeof SORT_ALLOWLIST[number];

export const APPLICATION_PRIORITIES = ['urgent', 'target', 'safety', 'backlog'] as const;
export type ApplicationPriority = typeof APPLICATION_PRIORITIES[number];

export interface InterviewWireDTO {
  id: string;
  applicationId: string;
  title: string;
  at: string; // Strict RFC 3339 / ISO 8601 instant UTC or with offset
  timezone: string; // IANA named zone or UTC (no raw offsets)
  format: InterviewFormat;
  location: string | null;
  preparation: string | null;
  notes: string | null;
  status: InterviewStatus;
  createdAt?: string;
  updatedAt?: string;
  applicationVersion?: number;
}

export interface ApplicationWireDTO {
  id: string;
  company: string;
  position: string;
  url: string | null;
  normalizedUrl: string | null;
  source: string | null;
  sourceNormalized: string | null;
  jobCode: string | null;
  jobCodeNormalized: string | null;
  location: string | null;
  workMode: WorkMode | null;
  appliedAt: string | null; // YYYY-MM-DD
  salary: string | null;
  notes: string | null;
  jobDescription: string | null;
  nextAction: string | null;
  deadline: string | null; // ISO instant or null (never empty string on wire)
  status: ApplicationStatus;
  version: number;
  deletedAt?: string | null;
  priority?: ApplicationPriority;
  tags?: string[];
  statusUpdatedAt?: string;
  scorecard?: Record<string, number>;
  createdAt: string;
  updatedAt: string;
  interviews: InterviewWireDTO[];
}

export interface DashboardWireDTO {
  total: number;
  offers: number;
  upcoming: number;
  response: number;
  asOf: string; // ISO instant
}

export interface StructuredErrorDTO {
  code: string;
  message: string;
  requestId?: string;
  fields?: Record<string, string>;
  existing?: {
    id: string;
    status: ApplicationStatus;
  };
}

export interface ApplicationMutationInput {
  company: string;
  position: string;
  url?: string | null;
  source?: string | null;
  jobCode?: string | null;
  location?: string | null;
  workMode?: WorkMode | null;
  appliedAt?: string | null;
  salary?: string | null;
  notes?: string | null;
  nextAction?: string | null;
  deadline?: string | null;
  status?: ApplicationStatus;
  confirmReapply?: boolean;
}

export interface InterviewMutationInput {
  title: string;
  at: string;
  timezone: string;
  format: InterviewFormat;
  location?: string | null;
  preparation?: string | null;
  notes?: string | null;
  status?: InterviewStatus;
}

export interface ListQueryInput {
  q?: string;
  status?: ApplicationStatus | 'all';
  sort?: SortOption;
  includeDeleted?: boolean;
}

export interface AiCommandWireDTO {
  id: string;
  userId: string;
  client: string; // e.g. 'claude-desktop', 'codex', 'antigravity', 'n8n-chat'
  command: string;
  status: 'pending' | 'succeeded' | 'failed' | 'rolled_back';
  inputPayload: Record<string, unknown>;
  resultPayload?: Record<string, unknown> | null;
  errorMessage?: string | null;
  createdAt: string;
}

export interface UrlImportExtractResult {
  company: string;
  position: string;
  url: string;
  location: string | null;
  workMode: WorkMode | null;
  salary: string | null;
  notes: string | null;
  deadline: string | null;
  confidence: {
    company: number;
    position: number;
  };
  rawTextExcerpt?: string;
  isJobPosting: boolean;
  detectionNotes: string[];
}

// ==========================================
// UNIVERSAL DATASET & EXTRACTION CONTRACTS
// ==========================================

export type DatasetColumnType = 'text' | 'number' | 'currency' | 'date' | 'url' | 'list';

export interface DatasetColumnDefinition {
  key: string;
  label: string;
  type: DatasetColumnType;
  required?: boolean;
  unit?: string;
  description?: string;
}

export type DatasetCategory = 'product_research' | 'research_notes' | 'company_list' | 'jobtrack' | 'custom';

export interface DatasetWireDTO {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  category: DatasetCategory;
  schemaVersion: number;
  columns: DatasetColumnDefinition[];
  recordCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DatasetProvenance {
  selector?: string;
  rawText?: string;
  confidence?: number;
  aiDerived?: boolean;
}

export interface DatasetRecordWireDTO {
  id: string;
  datasetId: string;
  userId: string;
  data: Record<string, unknown>;
  sourceUrl: string | null;
  sourceTitle: string | null;
  capturedAt: string;
  provenance?: DatasetProvenance;
  createdAt: string;
  updatedAt: string;
}

export interface DatasetMutationInput {
  name: string;
  description?: string | null;
  category?: DatasetCategory;
  columns: DatasetColumnDefinition[];
}

export interface DatasetRecordMutationInput {
  data: Record<string, unknown>;
  sourceUrl?: string | null;
  sourceTitle?: string | null;
  capturedAt?: string;
  provenance?: DatasetProvenance;
}

export interface ExtractedTableData {
  headers: string[];
  rows: Record<string, string>[];
  rowCount: number;
  sourceUrl: string;
  pageTitle: string;
}

export interface ExtractedItemData {
  title: string;
  fields: Record<string, unknown>;
  sourceUrl: string;
  sourceTitle: string;
  capturedAt: string;
  rawTextExcerpt?: string;
}

export interface ExtractedPagePayload {
  url: string;
  title: string;
  timestamp: string;
  tables: ExtractedTableData[];
  repeatingLists: ExtractedTableData[];
  selectedText: string | null;
  metadata: {
    description?: string;
    ogTitle?: string;
    ogImage?: string;
    jsonLd?: unknown[];
  };
  jobPosting?: UrlImportExtractResult | null;
}

export interface CandidateProfileWireDTO {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  cvUrl: string | null;
  portfolioUrl: string | null;
  skills: string[];
  bio: string | null;
  customAnswers: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateProfileMutationInput {
  fullName: string;
  email: string;
  phone?: string | null;
  cvUrl?: string | null;
  portfolioUrl?: string | null;
  skills?: string[];
  bio?: string | null;
  customAnswers?: Record<string, string>;
  expectedUpdatedAt?: string | null;
}

export interface AtsKeywordBreakdown {
  skill: string;
  foundInCv: boolean;
  importance: 'high' | 'medium' | 'bonus';
}

export interface AtsMatchResultDTO {
  score: number;
  overallFit: 'Xuất sắc' | 'Phù hợp' | 'Tiềm năng' | 'Cần bổ sung kỹ năng';
  matchedSkills: string[];
  missingSkills: string[];
  recommendations: string[];
  keywordBreakdown: AtsKeywordBreakdown[];
}

export interface AtsMatchInput {
  company: string;
  position: string;
  notes?: string | null;
}

export interface CoverLetterResultDTO {
  coverLetter: string;
  shortPitch: string;
  highlights: string[];
}

export interface CoverLetterInput {
  company: string;
  position: string;
  notes?: string | null;
  language?: 'vi' | 'en';
}

export interface JobSubscriptionDTO {
  id: string;
  userId: string;
  title: string;
  keywords: string[];
  location: string | null;
  minSalary: number | null;
  sources: string[];
  isActive: boolean;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionMutationInput {
  title: string;
  keywords?: string[];
  location?: string | null;
  minSalary?: number | null;
  sources?: string[];
  isActive?: boolean;
}

export interface CrawlRunResultDTO {
  subscriptionId: string;
  subscriptionTitle: string;
  found: number;
  matched: number;
  saved: number;
  skippedDuplicates: number;
  items: Array<{
    company: string;
    position: string;
    status: 'saved' | 'duplicate_url' | 'duplicate_identity';
  }>;
}

export interface InterviewAgendaItemDTO extends InterviewWireDTO {
  company: string;
  position: string;
  applicationStatus: ApplicationStatus;
  applicationVersion: number;
}

export interface BulkStatusUpdateDTO {
  ids: string[];
  status: ApplicationStatus;
}

export interface BulkTrashDTO {
  ids: string[];
}

export interface BulkRejectionDTO {
  id: string;
  company: string;
  position: string;
  from: ApplicationStatus;
  to: ApplicationStatus;
  reason: string;
}

export interface BulkOperationResultDTO {
  affectedCount: number;
  ids: string[];
  rejected?: BulkRejectionDTO[];
}

export type ActivityTimelineType =
  | 'created'
  | 'applied'
  | 'interview'
  | 'status_changed'
  | 'notes_updated';

export interface ActivityTimelineItemDTO {
  id: string;
  timestamp: string;
  type: ActivityTimelineType;
  title: string;
  description?: string;
  badge?: string;
}

export const INTERVIEW_QUESTION_CATEGORIES = [
  'technical',
  'behavioral',
  'situational',
  'reverse_qa'
] as const;

export type InterviewQuestionCategory = typeof INTERVIEW_QUESTION_CATEGORIES[number];

export const DOMAIN_TRACKS = [
  'frontend',
  'backend',
  'fullstack',
  'devops',
  'mobile',
  'general'
] as const;

export type DomainTrack = typeof DOMAIN_TRACKS[number];

export interface StarGuidelines {
  situation: string;
  task: string;
  action: string;
  result: string;
}

export interface MockInterviewQuestionDTO {
  id: string;
  question: string;
  category: InterviewQuestionCategory;
  intent: string;
  domainTrack: DomainTrack;
  starGuidelines: StarGuidelines;
  sampleAnswer: string;
}

export interface InterviewPrepRequestDTO {
  company: string;
  position: string;
  roundTitle?: string;
  notes?: string | null;
  skills?: string[];
  domainTrack?: DomainTrack;
}

export interface InterviewPrepResultDTO {
  company: string;
  position: string;
  domainTrack: DomainTrack;
  roleLevel: 'Junior' | 'Mid-level' | 'Senior' | 'Lead';
  questions: MockInterviewQuestionDTO[];
  reverseQuestions: string[];
  tips: string[];
}

export interface InterviewEvaluateRequestDTO {
  questionId: string;
  question: string;
  category: InterviewQuestionCategory;
  answer: string;
  targetRole?: string;
  company?: string;
}

export interface StarRubricScoreDTO {
  situationScore: number;
  taskScore: number;
  actionScore: number;
  resultScore: number;
  clarityScore: number;
}

export interface InterviewEvaluateResultDTO {
  overallScore: number;
  verdict: 'Xuất sắc' | 'Đạt yêu cầu' | 'Cần cải thiện';
  strengths: string[];
  improvements: string[];
  improvedAnswer: string;
  rubric: StarRubricScoreDTO;
}

export interface CsvImportRowErrorDTO {
  rowNumber: number;
  field: string;
  message: string;
  rawVal?: string;
}

export interface CsvImportRowDTO {
  rowNumber: number;
  company: string;
  position: string;
  status: ApplicationStatus;
  appliedAt: string | null;
  salary: string | null;
  location: string | null;
  workMode: WorkMode | null;
  nextAction: string | null;
  deadline: string | null;
  source: string | null;
  jobCode: string | null;
  url: string | null;
  notes: string | null;
  isValid: boolean;
  isDuplicate?: boolean;
  duplicateReason?: string;
  errors: string[];
  warnings?: string[];
}

export interface CsvImportPreviewDTO {
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  duplicateRowsCount: number;
  delimiter: ',' | ';';
  hasBom: boolean;
  headersFound: string[];
  rows: CsvImportRowDTO[];
  globalErrors: string[];
}

export interface CsvImportItemInput {
  company: string;
  position: string;
  status?: ApplicationStatus;
  appliedAt?: string | null;
  salary?: string | null;
  location?: string | null;
  workMode?: WorkMode | null;
  nextAction?: string | null;
  deadline?: string | null;
  source?: string | null;
  jobCode?: string | null;
  url?: string | null;
  notes?: string | null;
}

export interface CsvImportRequestDTO {
  rows: CsvImportItemInput[];
  skipDuplicates?: boolean;
}

export interface CsvImportResultDTO {
  importedCount: number;
  skippedDuplicatesCount: number;
  failedCount: number;
  insertedIds: string[];
  errors: CsvImportRowErrorDTO[];
}

export type OfferCompensationField = 'currency' | 'bonusMonthsPerYear' | 'annualBonusCash' | 'stockOptionsOrEquityAnnual' | 'allowanceMonthly';
export type OfferAssessmentDimension = 'compensationSatisfaction' | 'careerGrowth' | 'workLifeBalance' | 'teamAndCulture' | 'remoteFlexibility' | 'healthAndBenefits';

export interface OfferCompensationDTO {
  baseSalaryMonthly: number;
  currency: 'VND' | 'USD';
  bonusMonthsPerYear: number;
  annualBonusCash: number;
  stockOptionsOrEquityAnnual: number;
  allowanceMonthly: number;
  annualTotalCompensation: number;
  annualSubtotal?: number;
  unconfirmedFields?: OfferCompensationField[];
  isComplete?: boolean;
}

export interface OfferWorkplaceFactorsDTO {
  workLifeBalance: number;
  careerGrowth: number;
  teamAndCulture: number;
  remoteFlexibility: number;
  companyReputationAndStability: number;
  healthAndBenefits: number;
}

export interface OfferWeightsDTO {
  compensationWeight: number;
  workLifeBalanceWeight: number;
  careerGrowthWeight: number;
  cultureWeight: number;
  remoteWeight: number;
  benefitsWeight: number;
}

export type OfferWorkplaceAssessmentDTO = { [K in keyof OfferWorkplaceFactorsDTO]: number | null };

export interface OfferEvaluationDTO {
  applicationId?: string;
  company: string;
  position: string;
  compensation: OfferCompensationDTO;
  workplaceFactors: OfferWorkplaceAssessmentDTO;
  compensationSatisfaction?: number | null;
  weights: OfferWeightsDTO;
  weightedScore: number | null;
  grade: 'Xuất sắc' | 'Tốt' | 'Cân nhắc' | 'Không khuyến nghị' | 'Chưa đủ dữ liệu';
  pros: string[];
  cons: string[];
  assessment?: {
    basis: 'user_self_assessment';
    requiredDimensions: OfferAssessmentDimension[];
    missingDimensions: OfferAssessmentDimension[];
    providedDimensionCount: number;
    weightsSource: 'default_personal_profile' | 'custom_personal_profile';
    displayOnlyFactors: Array<'companyReputationAndStability'>;
  };
  breakdownSummary: {
    monthlyGross: number;
    annualGuaranteed: number;
    annualVariable: number;
    annualTotal: number;
    annualSubtotal?: number;
    basis?: 'user_supplied_amounts';
  };
}

export interface OfferComparisonMatrixDTO {
  offers: OfferEvaluationDTO[];
  rankedOffers: Array<{
    offer: OfferEvaluationDTO;
    rank: number;
    deltaScore: number;
  }>;
  bestOverallOfferId?: string;
  bestCompensationOfferId?: string;
  bestWorkLifeBalanceOfferId?: string;
  recommendationSummary: string;
  comparability?: {
    rankingAvailable: boolean;
    compensationComparable: boolean;
    reasons: Array<'insufficient_offers' | 'mixed_currency' | 'unconfirmed_compensation' | 'missing_assessment' | 'different_weights' | 'ambiguous_identity'>;
  };
}

export type NegotiationTone =
  | 'polite_confident'
  | 'collaborative'
  | 'firm_competitive';

export interface CounterOfferScriptDTO {
  tone: NegotiationTone;
  targetSalary: number;
  targetIncreasePercent: number | null;
  emailSubject: string;
  emailBody: string;
  shortScriptForCall: string;
  talkingPoints: string[];
  leverageItems: string[];
  walkAwayAdvice: string;
}

export interface OfferEvaluationInput {
  applicationId?: string;
  company: string;
  position: string;
  compensation: {
    baseSalaryMonthly: number;
    currency?: 'VND' | 'USD';
    bonusMonthsPerYear?: number;
    annualBonusCash?: number;
    stockOptionsOrEquityAnnual?: number;
    allowanceMonthly?: number;
  };
  workplaceFactors?: Partial<OfferWorkplaceFactorsDTO>;
  compensationSatisfaction?: number;
  weights?: Partial<OfferWeightsDTO>;
}

export interface OfferComparisonInput {
  offers: OfferEvaluationInput[];
}

export interface CounterOfferNegotiationInput {
  offer: OfferEvaluationDTO;
  targetSalary: number;
  competitiveOffer?: {
    company: string;
    position: string;
    annualTotalCompensation: number;
    currency?: 'VND' | 'USD';
    confirmed?: boolean;
  };
  keyStrengths?: string[];
  tone?: NegotiationTone;
}
