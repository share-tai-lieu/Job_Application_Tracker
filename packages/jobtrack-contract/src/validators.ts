import { calculateAnnualTotalCompensation, hasAmbiguousOfferIdentity } from './offer-evaluator.ts';
import {
  APPLICATION_STATUSES,
  WORK_MODES,
  INTERVIEW_FORMATS,
  INTERVIEW_STATUSES,
  SORT_ALLOWLIST,
  INTERVIEW_QUESTION_CATEGORIES,
  DOMAIN_TRACKS,
  type ApplicationStatus,
  type WorkMode,
  type InterviewFormat,
  type InterviewStatus,
  type SortOption,
  type CandidateProfileMutationInput,
  type BulkStatusUpdateDTO,
  type BulkTrashDTO,
  type InterviewPrepRequestDTO,
  type InterviewEvaluateRequestDTO,
  type InterviewQuestionCategory,
  type DomainTrack,
  type CsvImportItemInput,
  type CsvImportRequestDTO,
  type OfferEvaluationInput,
  type OfferComparisonInput,
  type CounterOfferNegotiationInput,
  type NegotiationTone,
  type OfferEvaluationDTO
} from './types.ts';
import { type CheckoutInputDTO, type SimulateWebhookInputDTO, type ProPlan } from './payment.ts';
import { isValidCalendarDate, isValidIsoInstant, isValidIanaTimezone } from './time.ts';
import { normalizeIdentityKey, normalizeUrl } from './normalization.ts';

export interface ValidationSuccess<T> {
  ok: true;
  data: T;
}

export interface ValidationFailure {
  ok: false;
  errors: Record<string, string>;
  message: string;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export interface ValidatedApplicationData {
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
  appliedAt: string | null;
  salary: string | null;
  notes: string | null;
  jobDescription: string | null;
  structuredCompany: string | null;
  structuredIndustry: string | null;
  structuredLocation: string | null;
  structuredWebsite: string | null;
  nextAction: string | null;
  deadline: string | null;
  status: ApplicationStatus;
  confirmReapply: boolean;
}

export interface ValidatedInterviewData {
  title: string;
  at: string;
  timezone: string;
  format: InterviewFormat;
  location: string | null;
  preparation: string | null;
  notes: string | null;
  status: InterviewStatus;
}

const APP_ALLOWED_FIELDS = new Set([
  'jobDescription',
  'structuredCompany',
  'structuredIndustry',
  'structuredLocation',
  'structuredWebsite',
  'company', 'position', 'url', 'source', 'jobCode', 'location',
  'workMode', 'appliedAt', 'salary', 'notes', 'nextAction', 'deadline',
  'status', 'confirmReapply'
]);

const INTERVIEW_ALLOWED_FIELDS = new Set([
  'title', 'at', 'timezone', 'format', 'location', 'preparation', 'notes', 'status'
]);

function checkUnknownFields(body: Record<string, unknown>, allowed: Set<string>): string[] {
  return Object.keys(body).filter(k => !allowed.has(k));
}

export function validateApplicationInput(
  rawBody: unknown,
  isPatch = false
): ValidationResult<Partial<ValidatedApplicationData> & { confirmReapply?: boolean }> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Nội dung yêu cầu chưa hợp lệ.',
      errors: { body: 'Dữ liệu gửi lên phải là một đối tượng JSON.' }
    };
  }

  const b = rawBody as Record<string, unknown>;
  const unknownFields = checkUnknownFields(b, APP_ALLOWED_FIELDS);
  if (unknownFields.length > 0) {
    const fieldMap: Record<string, string> = {};
    for (const f of unknownFields) {
      fieldMap[f] = 'Trường không được hỗ trợ trong giao thức API.';
    }
    return {
      ok: false,
      message: 'Yêu cầu chứa trường không được hỗ trợ.',
      errors: fieldMap
    };
  }

  if (isPatch && Object.keys(b).length === 0) {
    return {
      ok: false,
      message: 'Cần ít nhất một trường để cập nhật.',
      errors: { patch: 'Danh sách trường cập nhật trống.' }
    };
  }

  const errors: Record<string, string> = {};
  const data: Partial<ValidatedApplicationData> = {};

  // Company
  if (!isPatch || 'company' in b) {
    const val = b.company;
    if (typeof val !== 'string' || !val.trim()) {
      errors.company = 'Tên công ty là bắt buộc.';
    } else if (val.trim().length > 250) {
      errors.company = 'Tên công ty không được vượt quá 250 ký tự.';
    } else {
      data.company = val.trim();
    }
  }

  // Position
  if (!isPatch || 'position' in b) {
    const val = b.position;
    if (typeof val !== 'string' || !val.trim()) {
      errors.position = 'Vị trí ứng tuyển là bắt buộc.';
    } else if (val.trim().length > 250) {
      errors.position = 'Vị trí ứng tuyển không được vượt quá 250 ký tự.';
    } else {
      data.position = val.trim();
    }
  }

  // URL
  if ('url' in b && b.url !== undefined && b.url !== null && b.url !== '') {
    const val = b.url;
    if (typeof val !== 'string' || val.length > 2000) {
      errors.url = 'URL tin tuyển dụng không được vượt quá 2000 ký tự.';
    } else {
      const norm = normalizeUrl(val);
      if (norm.error) {
        errors.url = norm.error;
      } else {
        data.url = val.trim();
        data.normalizedUrl = norm.normalized;
      }
    }
  } else if (!isPatch || 'url' in b) {
    data.url = null;
    data.normalizedUrl = null;
  }

  // Source & JobCode
  if ('source' in b && b.source !== undefined && b.source !== null && b.source !== '') {
    const val = b.source;
    if (typeof val !== 'string' || val.length > 128) {
      errors.source = 'Nguồn tuyển dụng không được vượt quá 128 ký tự.';
    } else {
      const norm = normalizeIdentityKey(val);
      if (norm.error) {
        errors.source = norm.error;
      } else {
        data.source = val.trim();
        data.sourceNormalized = norm.normalized;
      }
    }
  } else if (!isPatch || 'source' in b) {
    data.source = null;
    data.sourceNormalized = null;
  }

  if ('jobCode' in b && b.jobCode !== undefined && b.jobCode !== null && b.jobCode !== '') {
    const val = b.jobCode;
    if (typeof val !== 'string' || val.length > 128) {
      errors.jobCode = 'Mã tin tuyển dụng không được vượt quá 128 ký tự.';
    } else {
      const norm = normalizeIdentityKey(val);
      if (norm.error) {
        errors.jobCode = norm.error;
      } else {
        data.jobCode = val.trim();
        data.jobCodeNormalized = norm.normalized;
      }
    }
  } else if (!isPatch || 'jobCode' in b) {
    data.jobCode = null;
    data.jobCodeNormalized = null;
  }

  // Location
  if ('location' in b && b.location !== undefined && b.location !== null && b.location !== '') {
    const val = b.location;
    if (typeof val !== 'string' || val.length > 250) {
      errors.location = 'Địa điểm làm việc không được vượt quá 250 ký tự.';
    } else {
      data.location = val.trim();
    }
  } else if (!isPatch || 'location' in b) {
    data.location = null;
  }

  // Work Mode
  if ('workMode' in b && b.workMode !== undefined && b.workMode !== null && b.workMode !== '') {
    const val = b.workMode as WorkMode;
    if (!WORK_MODES.includes(val)) {
      errors.workMode = `Hình thức làm việc phải là một trong các giá trị: ${WORK_MODES.join(', ')}.`;
    } else {
      data.workMode = val;
    }
  } else if (!isPatch || 'workMode' in b) {
    data.workMode = null;
  }

  // Applied At
  if ('appliedAt' in b && b.appliedAt !== undefined && b.appliedAt !== null && b.appliedAt !== '') {
    const val = b.appliedAt;
    if (typeof val !== 'string' || !isValidCalendarDate(val)) {
      errors.appliedAt = 'Ngày nộp hồ sơ không hợp lệ (định dạng hợp lệ: YYYY-MM-DD theo lịch chuẩn).';
    } else {
      data.appliedAt = val;
    }
  } else if (!isPatch || 'appliedAt' in b) {
    data.appliedAt = null;
  }

  // Salary
  if ('salary' in b && b.salary !== undefined && b.salary !== null && b.salary !== '') {
    const val = b.salary;
    if (typeof val !== 'string' || val.length > 250) {
      errors.salary = 'Mức lương không được vượt quá 250 ký tự.';
    } else {
      data.salary = val.trim();
    }
  } else if (!isPatch || 'salary' in b) {
    data.salary = null;
  }

  // Notes
  if ('notes' in b && b.notes !== undefined && b.notes !== null && b.notes !== '') {
    const val = b.notes;
    if (typeof val !== 'string' || val.length > 5000) {
      errors.notes = 'Ghi chú không được vượt quá 5000 ký tự.';
    } else {
      data.notes = val.trim();
    }
  } else if (!isPatch || 'notes' in b) {
    data.notes = null;
  }

  if ('jobDescription' in b && b.jobDescription !== undefined && b.jobDescription !== null && b.jobDescription !== '') {
    const val = b.jobDescription;
    if (typeof val !== 'string' || val.length > 20000) {
      errors.jobDescription = 'Mô tả công việc không được vượt quá 20.000 ký tự.';
    } else {
      data.jobDescription = val.trim();
    }
  } else if (!isPatch || 'jobDescription' in b) {
    data.jobDescription = null;
  }

  type StructuredField = 'structuredCompany' | 'structuredIndustry' | 'structuredLocation' | 'structuredWebsite';
  const structuredLimits: Record<StructuredField, number> = {
    structuredCompany: 250,
    structuredIndustry: 200,
    structuredLocation: 250,
    structuredWebsite: 500
  };
  for (const field of Object.keys(structuredLimits) as StructuredField[]) {
    const maxLength = structuredLimits[field];
    if (field in b && b[field] !== undefined && b[field] !== null && b[field] !== '') {
      const val = b[field];
      if (typeof val !== 'string' || val.length > maxLength) {
        errors[field] = `Giá trị không hợp lệ (tối đa ${maxLength} ký tự).`;
      } else {
        data[field] = val.trim();
      }
    } else if (!isPatch || field in b) {
      data[field] = null;
    }
  }

  // Next Action
  if ('nextAction' in b && b.nextAction !== undefined && b.nextAction !== null && b.nextAction !== '') {
    const val = b.nextAction;
    if (typeof val !== 'string' || val.length > 250) {
      errors.nextAction = 'Hành động tiếp theo không được vượt quá 250 ký tự.';
    } else {
      data.nextAction = val.trim();
    }
  } else if (!isPatch || 'nextAction' in b) {
    data.nextAction = null;
  }

  // Deadline
  if ('deadline' in b && b.deadline !== undefined && b.deadline !== null && b.deadline !== '') {
    const val = b.deadline;
    if (typeof val !== 'string' || !isValidIsoInstant(val)) {
      errors.deadline = 'Hạn chót phải là mốc thời gian ISO 8601 hợp lệ (VD: 2026-10-20T09:00:00Z).';
    } else {
      data.deadline = val;
    }
  } else if (!isPatch || 'deadline' in b) {
    data.deadline = null;
  }

  // Deadline requires nextAction
  const effectiveDeadline = data.deadline !== undefined ? data.deadline : null;
  const effectiveNextAction = data.nextAction !== undefined ? data.nextAction : null;
  if (effectiveDeadline && !effectiveNextAction && (!isPatch || 'nextAction' in b)) {
    errors.nextAction = 'Cần nhập hành động tiếp theo khi có hạn chót.';
  }

  // Status
  if ('status' in b && b.status !== undefined) {
    const val = b.status as ApplicationStatus;
    if (!APPLICATION_STATUSES.includes(val)) {
      errors.status = `Trạng thái không hợp lệ. Cho phép: ${APPLICATION_STATUSES.join(', ')}.`;
    } else {
      data.status = val;
    }
  } else if (!isPatch) {
    data.status = 'Saved';
  }

  // Confirm Reapply
  const confirmReapply = b.confirmReapply === true;

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu gửi lên chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: { ...data, confirmReapply }
  };
}

export function validateInterviewInput(
  rawBody: unknown,
  isPatch = false
): ValidationResult<ValidatedInterviewData> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Nội dung phỏng vấn chưa hợp lệ.',
      errors: { body: 'Dữ liệu phỏng vấn phải là một đối tượng JSON.' }
    };
  }

  const b = rawBody as Record<string, unknown>;
  const unknownFields = checkUnknownFields(b, INTERVIEW_ALLOWED_FIELDS);
  if (unknownFields.length > 0) {
    const fieldMap: Record<string, string> = {};
    for (const f of unknownFields) {
      fieldMap[f] = 'Trường không được hỗ trợ trong giao thức API.';
    }
    return {
      ok: false,
      message: 'Yêu cầu chứa trường không được hỗ trợ.',
      errors: fieldMap
    };
  }

  if (isPatch && Object.keys(b).length === 0) {
    return {
      ok: false,
      message: 'Cần ít nhất một trường để cập nhật phỏng vấn.',
      errors: { patch: 'Danh sách trường cập nhật trống.' }
    };
  }

  const errors: Record<string, string> = {};
  const data: Partial<ValidatedInterviewData> = {};

  // Title
  if (!isPatch || 'title' in b) {
    const val = b.title;
    if (typeof val !== 'string' || !val.trim()) {
      errors.title = 'Tiêu đề phỏng vấn là bắt buộc.';
    } else if (val.trim().length > 200) {
      errors.title = 'Tiêu đề phỏng vấn không được vượt quá 200 ký tự.';
    } else {
      data.title = val.trim();
    }
  }

  // At (Instant)
  if (!isPatch || 'at' in b) {
    const val = b.at;
    if (typeof val !== 'string' || !isValidIsoInstant(val)) {
      errors.at = 'Thời gian phỏng vấn phải là mốc thời gian ISO 8601 hợp lệ.';
    } else {
      data.at = val;
    }
  }

  // Timezone (IANA named zone or UTC)
  if (!isPatch || 'timezone' in b) {
    const val = b.timezone;
    if (typeof val !== 'string' || !isValidIanaTimezone(val)) {
      errors.timezone = 'Múi giờ phải là tên múi giờ IANA chuẩn (VD: Asia/Ho_Chi_Minh, UTC). Không dùng định dạng offset số.';
    } else {
      data.timezone = val.trim();
    }
  }

  // Format
  if (!isPatch || 'format' in b) {
    const val = b.format as InterviewFormat;
    if (!INTERVIEW_FORMATS.includes(val)) {
      errors.format = `Hình thức phỏng vấn phải là một trong: ${INTERVIEW_FORMATS.join(', ')}.`;
    } else {
      data.format = val;
    }
  }

  // Location
  if ('location' in b && b.location !== undefined && b.location !== null && b.location !== '') {
    const val = b.location;
    if (typeof val !== 'string' || val.length > 2000) {
      errors.location = 'Địa điểm phỏng vấn không được vượt quá 2000 ký tự.';
    } else {
      data.location = val.trim();
    }
  } else if (!isPatch || 'location' in b) {
    data.location = null;
  }

  // Preparation
  if ('preparation' in b && b.preparation !== undefined && b.preparation !== null && b.preparation !== '') {
    const val = b.preparation;
    if (typeof val !== 'string' || val.length > 5000) {
      errors.preparation = 'Chuẩn bị phỏng vấn không được vượt quá 5000 ký tự.';
    } else {
      data.preparation = val.trim();
    }
  } else if (!isPatch || 'preparation' in b) {
    data.preparation = null;
  }

  // Notes
  if ('notes' in b && b.notes !== undefined && b.notes !== null && b.notes !== '') {
    const val = b.notes;
    if (typeof val !== 'string' || val.length > 5000) {
      errors.notes = 'Ghi chú phỏng vấn không được vượt quá 5000 ký tự.';
    } else {
      data.notes = val.trim();
    }
  } else if (!isPatch || 'notes' in b) {
    data.notes = null;
  }

  // Status
  if ('status' in b && b.status !== undefined) {
    const val = b.status as InterviewStatus;
    if (!INTERVIEW_STATUSES.includes(val)) {
      errors.status = `Trạng thái phỏng vấn phải là một trong: ${INTERVIEW_STATUSES.join(', ')}.`;
    } else {
      data.status = val;
    }
  } else if (!isPatch) {
    data.status = 'Scheduled';
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu phỏng vấn chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: data as ValidatedInterviewData
  };
}

export function validateListQuery(query: Record<string, unknown>): ValidationResult<{
  q: string;
  status: ApplicationStatus | 'all';
  sort: SortOption;
  includeDeleted: boolean;
}> {
  const allowed = new Set(['q', 'status', 'sort', 'includeDeleted']);
  const unknown = Object.keys(query).filter(k => !allowed.has(k));
  if (unknown.length > 0) {
    const errors: Record<string, string> = {};
    for (const u of unknown) {
      errors[u] = 'Tham số truy vấn không được hỗ trợ.';
    }
    return {
      ok: false,
      message: 'Yêu cầu chứa tham số tìm kiếm không được hỗ trợ.',
      errors
    };
  }

  const q = typeof query.q === 'string' ? query.q.trim() : '';
  let status: ApplicationStatus | 'all' = 'all';
  if (query.status) {
    const s = String(query.status);
    if (s !== 'all' && !APPLICATION_STATUSES.includes(s as ApplicationStatus)) {
      return {
        ok: false,
        message: 'Trạng thái lọc không hợp lệ.',
        errors: { status: `Trạng thái phải là 'all' hoặc một trong: ${APPLICATION_STATUSES.join(', ')}.` }
      };
    }
    status = s as ApplicationStatus | 'all';
  }

  let sort: SortOption = 'createdAt:desc';
  if (query.sort) {
    const s = String(query.sort) as SortOption;
    if (!SORT_ALLOWLIST.includes(s)) {
      return {
        ok: false,
        message: 'Tùy chọn sắp xếp không hợp lệ.',
        errors: { sort: `Tùy chọn sắp xếp phải là một trong: ${SORT_ALLOWLIST.join(', ')}.` }
      };
    }
    sort = s;
  }

  let includeDeleted = false;
  if ('includeDeleted' in query) {
    const val = query.includeDeleted;
    if (val === 'true' || val === true || val === '1') {
      includeDeleted = true;
    } else if (val === 'false' || val === false || val === '0' || val === undefined || val === '') {
      includeDeleted = false;
    } else {
      return {
        ok: false,
        message: 'Tham số includeDeleted không hợp lệ.',
        errors: { includeDeleted: 'includeDeleted phải là giá trị boolean (true/false).' }
      };
    }
  }

  return {
    ok: true,
    data: { q, status, sort, includeDeleted }
  };
}

const PROFILE_ALLOWED_FIELDS = new Set([
  'fullName',
  'email',
  'phone',
  'cvUrl',
  'portfolioUrl',
  'skills',
  'bio',
  'customAnswers',
  'expectedUpdatedAt'
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+0-9()\s.-]+$/;

function isValidHttpUrl(str: string): boolean {
  try {
    const parsed = new URL(str);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateCandidateProfileInput(rawBody: unknown): ValidationResult<CandidateProfileMutationInput> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu hồ sơ ứng viên không hợp lệ.',
      errors: { _root: 'Nội dung yêu cầu phải là JSON object.' }
    };
  }

  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const unknown = Object.keys(body).filter(k => !PROFILE_ALLOWED_FIELDS.has(k));
  if (unknown.length > 0) {
    for (const u of unknown) {
      errors[u] = 'Trường không được hỗ trợ.';
    }
  }

  let fullName = '';
  if (typeof body.fullName !== 'string' || !body.fullName.trim()) {
    errors.fullName = 'Họ và tên không được để trống.';
  } else if (body.fullName.trim().length > 120) {
    errors.fullName = 'Họ và tên không được vượt quá 120 ký tự.';
  } else {
    fullName = body.fullName.trim();
  }

  let email = '';
  if (typeof body.email !== 'string' || !body.email.trim()) {
    errors.email = 'Email không được để trống.';
  } else if (body.email.trim().length > 254 || !EMAIL_REGEX.test(body.email.trim())) {
    errors.email = 'Email không đúng định dạng hợp lệ.';
  } else {
    email = body.email.trim().toLowerCase();
  }

  let phone: string | null = null;
  if ('phone' in body && body.phone !== null && body.phone !== undefined && body.phone !== '') {
    if (typeof body.phone !== 'string') {
      errors.phone = 'Số điện thoại phải là chuỗi ký tự.';
    } else if (body.phone.trim().length > 30 || !PHONE_REGEX.test(body.phone.trim())) {
      errors.phone = 'Số điện thoại không đúng định dạng hợp lệ.';
    } else {
      phone = body.phone.trim();
    }
  }

  let cvUrl: string | null = null;
  if ('cvUrl' in body && body.cvUrl !== null && body.cvUrl !== undefined && body.cvUrl !== '') {
    if (typeof body.cvUrl !== 'string') {
      errors.cvUrl = 'Đường dẫn CV phải là chuỗi ký tự.';
    } else if (body.cvUrl.trim().length > 2048 || !isValidHttpUrl(body.cvUrl.trim())) {
      errors.cvUrl = 'Đường dẫn CV phải là liên kết web hợp lệ (http hoặc https).';
    } else {
      cvUrl = body.cvUrl.trim();
    }
  }

  let portfolioUrl: string | null = null;
  if ('portfolioUrl' in body && body.portfolioUrl !== null && body.portfolioUrl !== undefined && body.portfolioUrl !== '') {
    if (typeof body.portfolioUrl !== 'string') {
      errors.portfolioUrl = 'Đường dẫn Portfolio phải là chuỗi ký tự.';
    } else if (body.portfolioUrl.trim().length > 2048 || !isValidHttpUrl(body.portfolioUrl.trim())) {
      errors.portfolioUrl = 'Đường dẫn Portfolio phải là liên kết web hợp lệ (http hoặc https).';
    } else {
      portfolioUrl = body.portfolioUrl.trim();
    }
  }

  let skills: string[] = [];
  if ('skills' in body && body.skills !== null && body.skills !== undefined) {
    if (!Array.isArray(body.skills)) {
      errors.skills = 'Danh sách kỹ năng phải là mảng chuỗi ký tự.';
    } else if (body.skills.length > 50) {
      errors.skills = 'Danh sách kỹ năng không được vượt quá 50 phần tử.';
    } else {
      for (let i = 0; i < body.skills.length; i++) {
        const item = body.skills[i];
        if (typeof item !== 'string') {
          errors.skills = 'Từng kỹ năng trong danh sách phải là chuỗi ký tự.';
          break;
        } else if (item.trim().length > 50) {
          errors.skills = 'Tên kỹ năng không được vượt quá 50 ký tự.';
          break;
        } else if (item.trim()) {
          skills.push(item.trim());
        }
      }
    }
  }

  let bio: string | null = null;
  if ('bio' in body && body.bio !== null && body.bio !== undefined && body.bio !== '') {
    if (typeof body.bio !== 'string') {
      errors.bio = 'Mô tả bản thân phải là chuỗi ký tự.';
    } else if (body.bio.trim().length > 2000) {
      errors.bio = 'Mô tả bản thân không được vượt quá 2000 ký tự.';
    } else {
      bio = body.bio.trim();
    }
  }

  let customAnswers: Record<string, string> | undefined = undefined;
  if ('customAnswers' in body && body.customAnswers !== null && body.customAnswers !== undefined) {
    customAnswers = {};
    if (typeof body.customAnswers !== 'object' || Array.isArray(body.customAnswers)) {
      errors.customAnswers = 'Câu trả lời tùy chỉnh phải là đối tượng JSON.';
    } else {
      const entries = Object.entries(body.customAnswers as Record<string, unknown>);
      if (entries.length > 50) {
        errors.customAnswers = 'Số lượng câu trả lời tùy chỉnh không được vượt quá 50.';
      } else {
        for (const [k, v] of entries) {
          if (typeof v !== 'string' || v.length > 1000) {
            errors.customAnswers = `Giá trị của '${k}' phải là chuỗi ký tự không quá 1000 ký tự.`;
            break;
          }
          customAnswers[k] = v;
        }
      }
    }
  }

  let expectedUpdatedAt: string | null = null;
  if ('expectedUpdatedAt' in body && body.expectedUpdatedAt !== null && body.expectedUpdatedAt !== undefined) {
    if (typeof body.expectedUpdatedAt !== 'string') {
      errors.expectedUpdatedAt = 'expectedUpdatedAt phải là chuỗi thời gian hợp lệ.';
    } else {
      expectedUpdatedAt = body.expectedUpdatedAt.trim();
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu hồ sơ ứng viên chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      fullName,
      email,
      phone,
      cvUrl,
      portfolioUrl,
      skills,
      bio,
      customAnswers,
      expectedUpdatedAt
    }
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateBulkStatusInput(rawBody: unknown): ValidationResult<BulkStatusUpdateDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu cập nhật hàng loạt không hợp lệ.',
      errors: { _root: 'Nội dung yêu cầu phải là JSON object.' }
    };
  }

  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const unknown = Object.keys(body).filter(k => k !== 'ids' && k !== 'status');
  if (unknown.length > 0) {
    for (const u of unknown) {
      errors[u] = 'Trường không được hỗ trợ.';
    }
  }

  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    errors.ids = 'Danh sách mã hồ sơ không được để trống.';
  } else if (body.ids.length > 100) {
    errors.ids = 'Số lượng hồ sơ mỗi lần thao tác không được vượt quá 100.';
  } else {
    for (let i = 0; i < body.ids.length; i++) {
      const id = body.ids[i];
      if (typeof id !== 'string' || !UUID_REGEX.test(id.trim())) {
        errors.ids = 'Mã hồ sơ trong danh sách không đúng định dạng UUID.';
        break;
      }
    }
  }

  if (!body.status || typeof body.status !== 'string' || !APPLICATION_STATUSES.includes(body.status as ApplicationStatus)) {
    errors.status = 'Trạng thái ứng tuyển không hợp lệ.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu thao tác hàng loạt chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      ids: (body.ids as string[]).map(id => id.trim()),
      status: body.status as ApplicationStatus
    }
  };
}

export function validateBulkTrashInput(rawBody: unknown): ValidationResult<BulkTrashDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu chuyển thùng rác hàng loạt không hợp lệ.',
      errors: { _root: 'Nội dung yêu cầu phải là JSON object.' }
    };
  }

  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const unknown = Object.keys(body).filter(k => k !== 'ids');
  if (unknown.length > 0) {
    for (const u of unknown) {
      errors[u] = 'Trường không được hỗ trợ.';
    }
  }

  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    errors.ids = 'Danh sách mã hồ sơ không được để trống.';
  } else if (body.ids.length > 100) {
    errors.ids = 'Số lượng hồ sơ mỗi lần thao tác không được vượt quá 100.';
  } else {
    for (let i = 0; i < body.ids.length; i++) {
      const id = body.ids[i];
      if (typeof id !== 'string' || !UUID_REGEX.test(id.trim())) {
        errors.ids = 'Mã hồ sơ trong danh sách không đúng định dạng UUID.';
        break;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu chuyển thùng rác hàng loạt chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      ids: (body.ids as string[]).map(id => id.trim())
    }
  };
}

export function validateInterviewPrepInput(rawBody: unknown): ValidationResult<InterviewPrepRequestDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu chuẩn bị phỏng vấn không hợp lệ.',
      errors: { _root: 'Nội dung yêu cầu phải là JSON object.' }
    };
  }

  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const allowedKeys = new Set(['company', 'position', 'roundTitle', 'notes', 'skills', 'domainTrack']);
  const unknown = Object.keys(body).filter(k => !allowedKeys.has(k));
  if (unknown.length > 0) {
    for (const u of unknown) {
      errors[u] = 'Trường không được hỗ trợ.';
    }
  }

  let position = '';
  if (!body.position || typeof body.position !== 'string' || !body.position.trim()) {
    errors.position = 'Vị trí ứng tuyển là bắt buộc.';
  } else if (body.position.trim().length > 250) {
    errors.position = 'Vị trí ứng tuyển không được vượt quá 250 ký tự.';
  } else {
    position = body.position.trim();
  }

  let company = '';
  if ('company' in body && body.company !== undefined && body.company !== null) {
    if (typeof body.company !== 'string') {
      errors.company = 'Tên công ty phải là chuỗi ký tự.';
    } else if (body.company.trim().length > 250) {
      errors.company = 'Tên công ty không được vượt quá 250 ký tự.';
    } else {
      company = body.company.trim();
    }
  }

  let roundTitle: string | undefined = undefined;
  if ('roundTitle' in body && body.roundTitle !== undefined && body.roundTitle !== null) {
    if (typeof body.roundTitle !== 'string') {
      errors.roundTitle = 'Tên vòng phỏng vấn phải là chuỗi ký tự.';
    } else {
      roundTitle = body.roundTitle.trim();
    }
  }

  let notes: string | null = null;
  if ('notes' in body && body.notes !== undefined && body.notes !== null) {
    if (typeof body.notes !== 'string') {
      errors.notes = 'Ghi chú phải là chuỗi ký tự.';
    } else {
      notes = body.notes.trim();
    }
  }

  let skills: string[] | undefined = undefined;
  if ('skills' in body && body.skills !== undefined && body.skills !== null) {
    if (!Array.isArray(body.skills)) {
      errors.skills = 'Kỹ năng phải là một mảng chuỗi ký tự.';
    } else {
      skills = [];
      for (const s of body.skills) {
        if (typeof s === 'string' && s.trim()) {
          skills.push(s.trim());
        }
      }
    }
  }

  let domainTrack: DomainTrack | undefined = undefined;
  if ('domainTrack' in body && body.domainTrack !== undefined && body.domainTrack !== null) {
    if (typeof body.domainTrack !== 'string' || !DOMAIN_TRACKS.includes(body.domainTrack as DomainTrack)) {
      errors.domainTrack = 'Chuyên môn phỏng vấn không hợp lệ.';
    } else {
      domainTrack = body.domainTrack as DomainTrack;
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu chuẩn bị phỏng vấn chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      position,
      company,
      roundTitle,
      notes,
      skills,
      domainTrack
    }
  };
}

export function validateInterviewEvaluateInput(rawBody: unknown): ValidationResult<InterviewEvaluateRequestDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu đánh giá câu trả lời không hợp lệ.',
      errors: { _root: 'Nội dung yêu cầu phải là JSON object.' }
    };
  }

  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const allowedKeys = new Set(['questionId', 'question', 'category', 'answer', 'targetRole', 'company']);
  const unknown = Object.keys(body).filter(k => !allowedKeys.has(k));
  if (unknown.length > 0) {
    for (const u of unknown) {
      errors[u] = 'Trường không được hỗ trợ.';
    }
  }

  let questionId = '';
  if (typeof body.questionId === 'string' && body.questionId.trim()) {
    questionId = body.questionId.trim();
  }

  let question = '';
  if (!body.question || typeof body.question !== 'string' || !body.question.trim()) {
    errors.question = 'Câu hỏi phỏng vấn là bắt buộc.';
  } else if (body.question.trim().length > 1000) {
    errors.question = 'Câu hỏi không được vượt quá 1000 ký tự.';
  } else {
    question = body.question.trim();
  }

  let category: InterviewQuestionCategory = 'behavioral';
  if (!body.category || typeof body.category !== 'string' || !INTERVIEW_QUESTION_CATEGORIES.includes(body.category as InterviewQuestionCategory)) {
    errors.category = 'Danh mục câu hỏi không hợp lệ.';
  } else {
    category = body.category as InterviewQuestionCategory;
  }

  let answer = '';
  if (!body.answer || typeof body.answer !== 'string' || !body.answer.trim()) {
    errors.answer = 'Câu trả lời của bạn là bắt buộc.';
  } else if (body.answer.trim().length < 5) {
    errors.answer = 'Câu trả lời quá ngắn (cần tối thiểu 5 ký tự).';
  } else if (body.answer.trim().length > 10000) {
    errors.answer = 'Câu trả lời không được vượt quá 10.000 ký tự.';
  } else {
    answer = body.answer.trim();
  }

  let targetRole: string | undefined = undefined;
  if ('targetRole' in body && body.targetRole !== undefined && body.targetRole !== null) {
    if (typeof body.targetRole !== 'string') {
      errors.targetRole = 'Vị trí ứng tuyển phải là chuỗi ký tự.';
    } else {
      targetRole = body.targetRole.trim();
    }
  }

  let company: string | undefined = undefined;
  if ('company' in body && body.company !== undefined && body.company !== null) {
    if (typeof body.company !== 'string') {
      errors.company = 'Tên công ty phải là chuỗi ký tự.';
    } else {
      company = body.company.trim();
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu đánh giá câu trả lời chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      questionId,
      question,
      category,
      answer,
      targetRole,
      company
    }
  };
}

export function validateCsvImportRequest(rawBody: unknown): ValidationResult<CsvImportRequestDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu tải lên phải là một đối tượng JSON hợp lệ.',
      errors: { body: 'Đối tượng body không đúng định dạng.' }
    };
  }

  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const allowedKeys = new Set(['rows', 'skipDuplicates']);
  for (const k of Object.keys(body)) {
    if (!allowedKeys.has(k)) {
      errors[k] = `Trường "${k}" không được phép trong yêu cầu nhập CSV.`;
    }
  }

  if (!('rows' in body) || !Array.isArray(body.rows)) {
    errors.rows = 'Danh sách dòng dữ liệu (rows) là bắt buộc và phải là một mảng.';
    return {
      ok: false,
      message: 'Dữ liệu nhập CSV chưa hợp lệ.',
      errors
    };
  }

  const rawRows = body.rows as unknown[];
  if (rawRows.length === 0) {
    errors.rows = 'Danh sách dòng dữ liệu không được để trống.';
  } else if (rawRows.length > 500) {
    errors.rows = 'Số lượng dòng nhập mỗi lần không được vượt quá 500 dòng.';
  }

  const validatedRows: CsvImportItemInput[] = [];
  const validStatuses: Set<ApplicationStatus> = new Set(['Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn']);
  const validWorkModes: Set<WorkMode> = new Set(['On-site', 'Hybrid', 'Remote']);

  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i];
    if (!r || typeof r !== 'object' || Array.isArray(r)) {
      errors[`rows[${i}]`] = `Dòng thứ ${i + 1} phải là một đối tượng dữ liệu.`;
      continue;
    }

    const rowObj = r as Record<string, unknown>;
    const rowAllowedKeys = new Set([
      'company', 'position', 'status', 'appliedAt', 'salary',
      'location', 'workMode', 'nextAction', 'deadline',
      'source', 'jobCode', 'url', 'notes'
    ]);

    for (const rk of Object.keys(rowObj)) {
      if (!rowAllowedKeys.has(rk)) {
        errors[`rows[${i}].${rk}`] = `Trường "${rk}" không được hỗ trợ trong dòng dữ liệu.`;
      }
    }

    if (typeof rowObj.company !== 'string' || !rowObj.company.trim()) {
      errors[`rows[${i}].company`] = `Dòng thứ ${i + 1} thiếu tên công ty.`;
    } else if (rowObj.company.trim().length > 250) {
      errors[`rows[${i}].company`] = `Dòng thứ ${i + 1} tên công ty vượt quá 250 ký tự.`;
    }

    if (typeof rowObj.position !== 'string' || !rowObj.position.trim()) {
      errors[`rows[${i}].position`] = `Dòng thứ ${i + 1} thiếu vị trí ứng tuyển.`;
    } else if (rowObj.position.trim().length > 250) {
      errors[`rows[${i}].position`] = `Dòng thứ ${i + 1} vị trí ứng tuyển vượt quá 250 ký tự.`;
    }

    let status: ApplicationStatus | undefined = undefined;
    if ('status' in rowObj && rowObj.status !== undefined && rowObj.status !== null) {
      if (typeof rowObj.status !== 'string' || !validStatuses.has(rowObj.status as ApplicationStatus)) {
        errors[`rows[${i}].status`] = `Trạng thái "${String(rowObj.status)}" không hợp lệ.`;
      } else {
        status = rowObj.status as ApplicationStatus;
      }
    }

    let workMode: WorkMode | null = null;
    if ('workMode' in rowObj && rowObj.workMode !== undefined && rowObj.workMode !== null) {
      if (typeof rowObj.workMode !== 'string' || !validWorkModes.has(rowObj.workMode as WorkMode)) {
        errors[`rows[${i}].workMode`] = `Hình thức làm việc "${String(rowObj.workMode)}" không hợp lệ.`;
      } else {
        workMode = rowObj.workMode as WorkMode;
      }
    }

    let appliedAt: string | null = null;
    if ('appliedAt' in rowObj && rowObj.appliedAt !== undefined && rowObj.appliedAt !== null) {
      if (typeof rowObj.appliedAt !== 'string') {
        errors[`rows[${i}].appliedAt`] = `Ngày ứng tuyển phải là chuỗi ký tự.`;
      } else if (rowObj.appliedAt.trim()) {
        const d = rowObj.appliedAt.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !isValidCalendarDate(d)) {
          errors[`rows[${i}].appliedAt`] = `Ngày ứng tuyển "${d}" không đúng lịch hoặc định dạng YYYY-MM-DD.`;
        } else {
          appliedAt = d;
        }
      }
    }

    let url: string | null = null;
    if ('url' in rowObj && rowObj.url !== undefined && rowObj.url !== null) {
      if (typeof rowObj.url !== 'string') {
        errors[`rows[${i}].url`] = `Đường dẫn URL phải là chuỗi ký tự.`;
      } else if (rowObj.url.trim()) {
        const u = rowObj.url.trim();
        if (u.length > 2000) {
          errors[`rows[${i}].url`] = `Đường dẫn URL vượt quá 2000 ký tự.`;
        } else if (!/^https?:\/\//i.test(u)) {
          errors[`rows[${i}].url`] = `Đường dẫn URL phải bắt đầu bằng http:// hoặc https://.`;
        } else {
          url = u;
        }
      }
    }

    validatedRows.push({
      company: typeof rowObj.company === 'string' ? rowObj.company.trim() : '',
      position: typeof rowObj.position === 'string' ? rowObj.position.trim() : '',
      status: status || 'Saved',
      appliedAt,
      salary: typeof rowObj.salary === 'string' && rowObj.salary.trim() ? rowObj.salary.trim().slice(0, 250) : null,
      location: typeof rowObj.location === 'string' && rowObj.location.trim() ? rowObj.location.trim().slice(0, 250) : null,
      workMode,
      nextAction: typeof rowObj.nextAction === 'string' && rowObj.nextAction.trim() ? rowObj.nextAction.trim().slice(0, 250) : null,
      deadline: typeof rowObj.deadline === 'string' && rowObj.deadline.trim() ? rowObj.deadline.trim().slice(0, 50) : null,
      source: typeof rowObj.source === 'string' && rowObj.source.trim() ? rowObj.source.trim().slice(0, 100) : null,
      jobCode: typeof rowObj.jobCode === 'string' && rowObj.jobCode.trim() ? rowObj.jobCode.trim().slice(0, 100) : null,
      url,
      notes: typeof rowObj.notes === 'string' && rowObj.notes.trim() ? rowObj.notes.trim().slice(0, 5000) : null
    });
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Dữ liệu nhập CSV chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      rows: validatedRows,
      skipDuplicates: body.skipDuplicates !== false
    }
  };
}


export function validateOfferEvaluationInput(rawBody: unknown): ValidationResult<OfferEvaluationInput> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) return { ok: false, message: 'Dữ liệu gửi lên phải là đối tượng JSON.', errors: { body: 'Body không đúng định dạng.' } };
  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const allowedKeys = new Set(['applicationId', 'company', 'position', 'compensation', 'compensationSatisfaction', 'workplaceFactors', 'weights']);
  for (const key of Object.keys(body)) if (!allowedKeys.has(key)) errors[key] = 'Trường không được phép trong yêu cầu đánh giá offer.';
  for (const key of ['company', 'position'] as const) if (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > 250) errors[key] = 'Cần nhập chuỗi không rỗng, tối đa 250 ký tự.';
  if (body.applicationId !== undefined && (typeof body.applicationId !== 'string' || !body.applicationId.trim() || body.applicationId.length > 200)) errors.applicationId = 'Định danh hồ sơ chưa hợp lệ.';
  const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
  const rawComp = body.compensation && typeof body.compensation === 'object' && !Array.isArray(body.compensation) ? body.compensation as Record<string, unknown> : null;
  if (!rawComp) errors.compensation = 'Thông tin thù lao phải là một đối tượng.';
  const inputComp = rawComp ?? {};
  const compKeys = ['baseSalaryMonthly', 'currency', 'bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly'];
  for (const key of Object.keys(inputComp)) if (!compKeys.includes(key)) errors[`compensation.${key}`] = 'Trường thù lao không hợp lệ.';
  if (!finite(inputComp.baseSalaryMonthly) || inputComp.baseSalaryMonthly <= 0 || inputComp.baseSalaryMonthly > 10000000000) errors['compensation.baseSalaryMonthly'] = 'Lương cơ bản hàng tháng phải là số dương, không vượt quá giới hạn hệ thống.';
  const compensation: OfferEvaluationInput['compensation'] = { baseSalaryMonthly: inputComp.baseSalaryMonthly as number };
  if (inputComp.currency !== undefined) {
    if (inputComp.currency !== 'VND' && inputComp.currency !== 'USD') errors['compensation.currency'] = 'Loại tiền tệ phải là VND hoặc USD.';
    else compensation.currency = inputComp.currency;
  }
  for (const key of ['bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly'] as const) {
    if (inputComp[key] === undefined) continue;
    const value = inputComp[key];
    if (!finite(value) || (key === 'bonusMonthsPerYear' && value > 12)) errors[`compensation.${key}`] = key === 'bonusMonthsPerYear' ? 'Số tháng thưởng phải từ 0 đến 12.' : 'Khoản tiền phải là số hữu hạn không âm.';
    else compensation[key] = value;
  }
  const factorKeys = ['workLifeBalance', 'careerGrowth', 'teamAndCulture', 'remoteFlexibility', 'companyReputationAndStability', 'healthAndBenefits'];
  const weightDefaults = { compensationWeight: 40, careerGrowthWeight: 20, workLifeBalanceWeight: 15, cultureWeight: 10, remoteWeight: 10, benefitsWeight: 5 };
  const validateRatings = (key: 'workplaceFactors' | 'weights', keys: string[], max: number) => {
    const raw = body[key];
    if (raw === undefined) return undefined;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { errors[key] = 'Cần nhập một đối tượng có các trường được hỗ trợ.'; return undefined; }
    const result: Record<string, number> = {};
    for (const [field, value] of Object.entries(raw)) {
      if (!keys.includes(field)) { errors[`${key}.${field}`] = 'Trường không được hỗ trợ.'; continue; }
      if (value === undefined) continue;
      if (!finite(value) || value < (key === 'weights' ? Number.MIN_VALUE : 1) || value > max) errors[`${key}.${field}`] = key === 'weights' ? 'Trọng số phải là số hữu hạn lớn hơn 0.' : 'Điểm tự đánh giá phải từ 1 đến 10.';
      else result[field] = value;
    }
    return result;
  };
  const workplaceFactors = validateRatings('workplaceFactors', factorKeys, 10);
  const weights = validateRatings('weights', Object.keys(weightDefaults), Number.MAX_SAFE_INTEGER);
  if (weights && Object.entries(weightDefaults).reduce((sum, [key, fallback]) => sum + (weights[key] ?? fallback), 0) > Number.MAX_SAFE_INTEGER) errors.weights = 'Tổng trọng số vượt giới hạn tính toán an toàn.';
  let compensationSatisfaction: number | undefined;
  if (body.compensationSatisfaction !== undefined) {
    const value = body.compensationSatisfaction;
    if (!finite(value) || value < 1 || value > 10) errors.compensationSatisfaction = 'Điểm phù hợp của thù lao phải từ 1 đến 10.';
    else compensationSatisfaction = value;
  }
  if (Object.keys(errors).length === 0) {
    try { calculateAnnualTotalCompensation(compensation); } catch { errors.compensation = 'Tổng thu nhập vượt giới hạn tính toán an toàn.'; }
  }
  if (Object.keys(errors).length > 0) return { ok: false, message: 'Dữ liệu đánh giá offer chưa hợp lệ.', errors };
  return { ok: true, data: {
    applicationId: typeof body.applicationId === 'string' ? body.applicationId.trim() : undefined,
    company: (body.company as string).trim(), position: (body.position as string).trim(), compensation,
    ...(workplaceFactors === undefined ? {} : { workplaceFactors }), ...(weights === undefined ? {} : { weights }),
    ...(compensationSatisfaction === undefined ? {} : { compensationSatisfaction })
  } };
}

export function validateOfferComparisonInput(rawBody: unknown): ValidationResult<OfferComparisonInput> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) return { ok: false, message: 'Dữ liệu phải là đối tượng JSON.', errors: { body: 'Body không hợp lệ.' } };
  const body = rawBody as Record<string, unknown>;
  if (!Array.isArray(body.offers) || body.offers.length < 2 || body.offers.length > 5) return { ok: false, message: 'Cần từ 2 đến 5 lời mời để so sánh.', errors: { offers: 'Số lượng lời mời chưa hợp lệ.' } };
  const errors: Record<string, string> = {};
  const offers: OfferEvaluationInput[] = [];
  for (const [index, raw] of body.offers.entries()) {
    const result = validateOfferEvaluationInput(raw);
    if (!result.ok) for (const [key, message] of Object.entries(result.errors)) errors[`offers[${index}].${key}`] = message;
    else offers.push(result.data);
  }
  if (Object.keys(errors).length === 0 && hasAmbiguousOfferIdentity(offers)) errors.offers = 'Danh sách chứa hồ sơ trùng định danh hoặc chưa phân biệt được công ty và vị trí.';
  return Object.keys(errors).length > 0 ? { ok: false, message: 'Danh sách so sánh chưa hợp lệ.', errors } : { ok: true, data: { offers } };
}

export function validateCounterOfferInput(rawBody: unknown): ValidationResult<CounterOfferNegotiationInput> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) return { ok: false, message: 'Dữ liệu phải là đối tượng JSON.', errors: { body: 'Body không hợp lệ.' } };
  const body = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
  const identity = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 250;
  for (const key of Object.keys(body)) if (!['offer', 'targetSalary', 'tone', 'keyStrengths', 'competitiveOffer'].includes(key)) errors[key] = 'Trường không được hỗ trợ.';
  const offer = object(body.offer) ? body.offer : {};
  const comp = object(offer.compensation) ? offer.compensation : {};
  if (!identity(offer.company) || !identity(offer.position) || !finite(comp.baseSalaryMonthly)) errors.offer = 'Cần tên công ty, vị trí và mức lương cơ bản đã xác nhận.';
  if (comp.currency !== 'VND' && comp.currency !== 'USD') errors['offer.compensation.currency'] = 'Cần xác nhận đơn vị tiền tệ.';
  if (comp.unconfirmedFields !== undefined && (!Array.isArray(comp.unconfirmedFields) || comp.unconfirmedFields.some(field => typeof field !== 'string' || !['currency', 'bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly'].includes(field)) || comp.unconfirmedFields.includes('currency'))) errors['offer.compensation.unconfirmedFields'] = 'Thông tin đơn vị tiền tệ chưa được xác nhận hoặc metadata không hợp lệ.';
  if (!finite(body.targetSalary) || body.targetSalary <= 0) errors.targetSalary = 'Mức lương mong muốn phải là số hữu hạn lớn hơn 0.';
  const tone = body.tone === undefined ? 'polite_confident' : body.tone;
  if (!['polite_confident', 'collaborative', 'firm_competitive'].includes(tone as string)) errors.tone = 'Phong cách đàm phán không hợp lệ.';
  let keyStrengths: string[] | undefined;
  if (body.keyStrengths !== undefined) {
    if (!Array.isArray(body.keyStrengths) || body.keyStrengths.length > 10 || body.keyStrengths.some(value => typeof value !== 'string' || !value.trim() || value.length > 500)) errors.keyStrengths = 'Tối đa 10 điểm do bạn nhập, mỗi điểm là chuỗi không rỗng tối đa 500 ký tự.';
    else keyStrengths = body.keyStrengths.map(value => (value as string).trim());
  }
  if (body.competitiveOffer !== undefined) {
    const competing = body.competitiveOffer;
    if (!object(competing) || !identity(competing.company) || !identity(competing.position) || !finite(competing.annualTotalCompensation) || !['VND', 'USD'].includes(competing.currency as string) || competing.currency !== comp.currency || competing.confirmed !== true) errors.competitiveOffer = 'Lời mời khác cần được xác nhận và có cùng đơn vị tiền tệ, công ty, vị trí, tổng thu nhập hợp lệ.';
  }
  if (Object.keys(errors).length > 0) return { ok: false, message: 'Thông tin tạo bản nháp đàm phán chưa hợp lệ.', errors };
  return { ok: true, data: {
    offer: body.offer as OfferEvaluationDTO, targetSalary: body.targetSalary as number, tone: tone as NegotiationTone,
    ...(keyStrengths === undefined ? {} : { keyStrengths }),
    ...(body.competitiveOffer === undefined ? {} : { competitiveOffer: body.competitiveOffer as CounterOfferNegotiationInput['competitiveOffer'] })
  } };
}


export function validateCheckoutInput(rawBody: unknown): ValidationResult<CheckoutInputDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu yêu cầu thanh toán không hợp lệ.',
      errors: { _root: 'Request body phải là JSON object.' }
    };
  }

  const b = rawBody as Record<string, unknown>;
  const plan: ProPlan = (b.plan === 'quarterly' || b.plan === 'yearly') ? b.plan : 'monthly';

  return {
    ok: true,
    data: {
      plan
    }
  };
}

export function validateSimulateWebhookInput(rawBody: unknown): ValidationResult<SimulateWebhookInputDTO> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      message: 'Dữ liệu kiểm thử webhook không hợp lệ.',
      errors: { _root: 'Request body phải là JSON object.' }
    };
  }

  const b = rawBody as Record<string, unknown>;
  const errors: Record<string, string> = {};

  if (!b.orderId || typeof b.orderId !== 'string' || b.orderId.trim() === '') {
    errors.orderId = 'Mã đơn hàng không được để trống.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Thông tin đơn hàng kiểm thử chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      orderId: (b.orderId as string).trim()
    }
  };
}
