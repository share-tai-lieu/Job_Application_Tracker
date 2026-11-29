import type { ApplicationStatus } from './types.js';
import type { ValidationResult } from './validators.js';

export type OutreachTone =
  | 'polite_check_in'
  | 'value_add'
  | 'urgent_inquiry'
  | 'post_interview_thank_you'
  | 'offer_follow_up';

export interface FollowUpTemplateDTO {
  id: string;
  stage: ApplicationStatus;
  tone: OutreachTone;
  name: string;
  recommendedWaitDays: number;
  subjectTemplate: string;
  bodyTemplate: string;
}

export interface FollowUpLogDTO {
  id: string;
  applicationId: string;
  userId?: string;
  stage: ApplicationStatus;
  tone: OutreachTone;
  sentAt: string;
  recipientEmail?: string;
  subject: string;
  body: string;
  notes?: string;
  createdAt?: string;
}

export interface FollowUpCadenceStatusDTO {
  applicationId: string;
  stage: ApplicationStatus;
  daysSinceLastInteraction: number;
  recommendedWaitDays: number;
  dueDate: string;
  isDue: boolean;
  isOverdue: boolean;
  urgency: 'scheduled' | 'due' | 'overdue';
}

export interface GenerateFollowUpInput {
  company: string;
  position: string;
  stage: ApplicationStatus;
  tone: OutreachTone;
  candidateName?: string;
  recruiterName?: string;
  interviewRound?: string;
  discussionHighlight?: string;
  additionalNotes?: string;
}

export interface GeneratedFollowUpDraftDTO {
  subject: string;
  body: string;
  recommendedWaitDays: number;
  keySuggestions: string[];
}

export const DEFAULT_FOLLOW_UP_TEMPLATES: FollowUpTemplateDTO[] = [
  {
    id: 'tpl-applied-checkin',
    stage: 'Applied',
    tone: 'polite_check_in',
    name: 'Thăm dò tiến độ sau khi nộp hồ sơ (5-7 ngày)',
    recommendedWaitDays: 5,
    subjectTemplate: 'Trao đổi về vị trí {{position}} tại {{company}}',
    bodyTemplate:
      'Kính gửi {{recruiterName}},\n\n' +
      'Tôi viết email để hỏi thêm thông tin về vị trí {{position}} tại {{company}}. Nếu có cập nhật hoặc cần thêm thông tin từ tôi, mong anh/chị cho biết.\n\n' +
      '{{interviewRound}}{{discussionHighlight}}{{additionalNotes}}Trân trọng,'
  },
  {
    id: 'tpl-applied-value-add',
    stage: 'Applied',
    tone: 'value_add',
    name: 'Bổ sung sản phẩm / dự án nổi bật (Value-Add)',
    recommendedWaitDays: 7,
    subjectTemplate: 'Bổ sung thông tin về vị trí {{position}} tại {{company}}',
    bodyTemplate:
      'Kính gửi {{recruiterName}},\n\n' +
      'Tôi muốn bổ sung thông tin liên quan đến vị trí {{position}} tại {{company}}. Mong anh/chị cho biết nếu cần thêm thông tin từ tôi.\n\n' +
      '{{interviewRound}}{{discussionHighlight}}{{additionalNotes}}Trân trọng,'
  },
  {
    id: 'tpl-interview-thank-you',
    stage: 'Interview',
    tone: 'post_interview_thank_you',
    name: 'Thư cảm ơn sau buổi phỏng vấn (Trong 24 giờ)',
    recommendedWaitDays: 1,
    subjectTemplate: 'Lời cảm ơn về cơ hội trao đổi cho vị trí {{position}} tại {{company}}',
    bodyTemplate:
      'Kính gửi {{recruiterName}},\n\n' +
      'Tôi xin cảm ơn anh/chị đã quan tâm đến việc trao đổi về vị trí {{position}} tại {{company}}. Mong anh/chị cho biết nếu có thông tin cần tôi bổ sung.\n\n' +
      '{{interviewRound}}{{discussionHighlight}}{{additionalNotes}}Trân trọng,'
  },
  {
    id: 'tpl-interview-follow-up',
    stage: 'Interview',
    tone: 'polite_check_in',
    name: 'Hỏi thăm kết quả vòng phỏng vấn (Sau 4-5 ngày)',
    recommendedWaitDays: 4,
    subjectTemplate: 'Hỏi thêm thông tin về vị trí {{position}} tại {{company}}',
    bodyTemplate:
      'Kính gửi {{recruiterName}},\n\n' +
      'Tôi muốn hỏi thêm thông tin về vị trí {{position}} tại {{company}}. Mong anh/chị chia sẻ cập nhật khi thuận tiện.\n\n' +
      '{{interviewRound}}{{discussionHighlight}}{{additionalNotes}}Trân trọng,'
  },
  {
    id: 'tpl-offer-follow-up',
    stage: 'Offer',
    tone: 'offer_follow_up',
    name: 'Trao đổi & xác nhận đề nghị công việc (Offer Follow-up)',
    recommendedWaitDays: 2,
    subjectTemplate: 'Trao đổi về đề nghị công việc cho vị trí {{position}} tại {{company}}',
    bodyTemplate:
      'Kính gửi {{recruiterName}},\n\n' +
      'Tôi muốn trao đổi thêm về đề nghị công việc cho vị trí {{position}} tại {{company}}. Mong anh/chị cho biết cách thuận tiện để trao đổi.\n\n' +
      '{{interviewRound}}{{discussionHighlight}}{{additionalNotes}}Trân trọng,'
  }
];

export const FOLLOW_UP_CADENCE: Readonly<Record<ApplicationStatus, number | null>> = Object.freeze({
  Saved: 7,
  Applied: 5,
  Screening: 4,
  Interview: 3,
  Offer: 2,
  Rejected: null,
  Withdrawn: null
});

export const FOLLOW_UP_OVERDUE_EXTRA_DAYS = 2;

export function stageFollowUpWaitDays(stage: ApplicationStatus): number | null {
  return FOLLOW_UP_CADENCE[stage] ?? null;
}

export function calculateFollowUpCadence(
  applicationId: string,
  stage: ApplicationStatus,
  lastInteractionDate: string | Date,
  customWaitDays?: number,
  now: Date = new Date()
): FollowUpCadenceStatusDTO | null {
  const baseWait = customWaitDays && customWaitDays >= 1 ? customWaitDays : stageFollowUpWaitDays(stage);
  if (baseWait === null) return null;

  const lastTime = new Date(lastInteractionDate).getTime();
  if (!Number.isFinite(lastTime)) return null;

  const nowMs = now.getTime();
  const diffDays = Math.max(0, Math.floor((nowMs - lastTime) / (1000 * 60 * 60 * 24)));

  const waitDays = baseWait;

  const dueTimestamp = lastTime + waitDays * 24 * 60 * 60 * 1000;
  const dueDate = new Date(dueTimestamp).toISOString().split('T')[0];
  const isDue = diffDays >= waitDays;
  const isOverdue = diffDays >= waitDays + FOLLOW_UP_OVERDUE_EXTRA_DAYS;

  const urgency: 'scheduled' | 'due' | 'overdue' = isOverdue
    ? 'overdue'
    : isDue
    ? 'due'
    : 'scheduled';

  return {
    applicationId,
    stage,
    daysSinceLastInteraction: diffDays,
    recommendedWaitDays: waitDays,
    dueDate,
    isDue,
    isOverdue,
    urgency
  };
}

export function generateFollowUpEmail(input: GenerateFollowUpInput): GeneratedFollowUpDraftDTO {
  const stage = input.stage || 'Applied';
  const tone = input.tone || 'polite_check_in';

  const exactTemplate = DEFAULT_FOLLOW_UP_TEMPLATES.find(t => t.stage === stage && t.tone === tone);
  const cadenceTemplate = exactTemplate || DEFAULT_FOLLOW_UP_TEMPLATES.find(t => t.stage === stage) || DEFAULT_FOLLOW_UP_TEMPLATES[0];
  const explicitToneTemplate = DEFAULT_FOLLOW_UP_TEMPLATES.find(t => t.tone === tone);
  const template = exactTemplate || (tone === 'value_add' || tone === 'post_interview_thank_you' || tone === 'offer_follow_up' ? explicitToneTemplate : undefined);
  const neutralSubject = 'Trao đổi về vị trí {{position}} tại {{company}}';
  const neutralBody = 'Kính gửi {{recruiterName}},\n\n' +
    'Tôi viết email để hỏi thêm thông tin về vị trí {{position}} tại {{company}}. Mong anh/chị cho biết nếu có thông tin cần tôi bổ sung.\n\n' +
    '{{interviewRound}}{{discussionHighlight}}{{additionalNotes}}Trân trọng,';
  const hasText = (value: string | undefined): value is string => typeof value === 'string' && value.trim().length > 0;
  const vars: Record<string, string> = {
    company: hasText(input.company) ? input.company : 'quý công ty',
    position: hasText(input.position) ? input.position : 'vị trí tuyển dụng',
    recruiterName: hasText(input.recruiterName) ? input.recruiterName : 'Bộ phận Tuyển dụng',
    interviewRound: hasText(input.interviewRound) ? `Thông tin vòng phỏng vấn: ${input.interviewRound}\n\n` : '',
    discussionHighlight: hasText(input.discussionHighlight) ? `Nội dung muốn trao đổi: ${input.discussionHighlight}\n\n` : '',
    additionalNotes: hasText(input.additionalNotes) ? `${input.additionalNotes}\n\n` : ''
  };
  const render = (text: string): string => text.replace(/\{\{(company|position|recruiterName|interviewRound|discussionHighlight|additionalNotes)\}\}/g, (_match, key: string) => vars[key]);
  return {
    subject: render(template?.subjectTemplate || neutralSubject) + (hasText(input.candidateName) ? ` - ${input.candidateName}` : ''),
    body: render(template?.bodyTemplate || neutralBody) + (hasText(input.candidateName) ? `\n${input.candidateName}` : ''),
    recommendedWaitDays: cadenceTemplate.recommendedWaitDays,
    keySuggestions: [
      'Kiểm tra tên người nhận, công ty và vị trí trước khi gửi.',
      'Chỉ giữ các thông tin đúng với tình huống thực tế và nội dung bạn đã cung cấp.',
      'Đối chiếu thời điểm liên hệ với lịch đã thống nhất với người nhận, nếu có.'
    ]
  };
}

export function validateFollowUpLogInput(raw: unknown): {
  ok: boolean;
  data: Omit<FollowUpLogDTO, 'id' | 'createdAt'>;
  message?: string;
  errors?: Record<string, string>;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      data: {
        applicationId: '',
        stage: 'Applied',
        tone: 'polite_check_in',
        sentAt: new Date().toISOString(),
        subject: '',
        body: ''
      },
      message: 'Dữ liệu nhật ký gửi follow-up không hợp lệ.',
      errors: { input: 'Nội dung phải là đối tượng JSON.' }
    };
  }

  const b = raw as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const applicationId = typeof b.applicationId === 'string' ? b.applicationId.trim() : '';
  if (!applicationId) {
    errors.applicationId = 'Mã hồ sơ ứng tuyển (applicationId) là bắt buộc.';
  }

  const stage = (typeof b.stage === 'string' ? b.stage : 'Applied') as ApplicationStatus;
  const tone = (typeof b.tone === 'string' ? b.tone : 'polite_check_in') as OutreachTone;

  const subject = typeof b.subject === 'string' ? b.subject.trim() : '';
  if (!subject) {
    errors.subject = 'Tiêu đề email follow-up không được để trống.';
  }

  const body = typeof b.body === 'string' ? b.body.trim() : '';
  if (!body || body.length < 10) {
    errors.body = 'Nội dung email follow-up phải chứa ít nhất 10 ký tự.';
  }

  const recipientEmail = typeof b.recipientEmail === 'string' ? b.recipientEmail.trim() : undefined;
  const notes = typeof b.notes === 'string' ? b.notes.trim() : undefined;
  const sentAt = typeof b.sentAt === 'string' && b.sentAt ? b.sentAt : new Date().toISOString();

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      data: {
        applicationId,
        stage,
        tone,
        sentAt,
        recipientEmail,
        subject,
        body,
        notes
      },
      message: 'Thông tin nhật ký gửi email follow-up chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      applicationId,
      stage,
      tone,
      sentAt,
      recipientEmail,
      subject,
      body,
      notes
    }
  };
}

export type FollowUpEventKind = 'followed_up' | 'dismissed' | 'ghosted' | 'reopened';

export interface FollowUpEventDTO {
  id: string;
  applicationId: string;
  kind: FollowUpEventKind;
  note: string | null;
  occurredAt: string;
}

export type FollowUpAttentionState =
  | 'closed'
  | 'ghosted'
  | 'snoozed'
  | 'scheduled'
  | 'due'
  | 'overdue';

export interface FollowUpAttentionItemDTO {
  applicationId: string;
  company: string;
  position: string;
  stage: ApplicationStatus;
  state: FollowUpAttentionState;
  daysSinceAnchor: number;
  waitDays: number | null;
  dueDate: string | null;
  anchorAt: string;
  lastEventKind: FollowUpEventKind | null;
}

export interface FollowUpAttentionSummaryDTO {
  asOf: string;
  timeZone: string;
  counts: {
    attention: number;
    overdue: number;
    snoozed: number;
    ghosted: number;
  };
  items: FollowUpAttentionItemDTO[];
}

const TERMINAL_STAGES: ReadonlySet<ApplicationStatus> = new Set<ApplicationStatus>(['Rejected', 'Withdrawn']);

const SUPPRESSING_KINDS: ReadonlySet<FollowUpEventKind> = new Set<FollowUpEventKind>(['dismissed', 'ghosted']);

export function isFollowUpTerminal(stage: ApplicationStatus): boolean {
  return TERMINAL_STAGES.has(stage);
}

function dayNumberInZone(value: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(value);
  const year = Number(parts.find(part => part.type === 'year')?.value);
  const month = Number(parts.find(part => part.type === 'month')?.value);
  const day = Number(parts.find(part => part.type === 'day')?.value);
  return Math.floor(Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000));
}

function calendarDayInZone(value: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(value);
}

export function deriveFollowUpAttention(input: {
  applicationId: string;
  company: string;
  position: string;
  stage: ApplicationStatus;
  statusUpdatedAt: string | Date;
  anchorAt: string | Date;
  events: Array<{ kind: FollowUpEventKind; occurredAt: string | Date }>;
  timeZone?: string;
  now?: Date;
}): FollowUpAttentionItemDTO {
  const now = input.now ?? new Date();
  const anchorMs = new Date(input.anchorAt).getTime();
  const statusMs = new Date(input.statusUpdatedAt).getTime();

  const waitDays = FOLLOW_UP_CADENCE[input.stage] ?? null;
  const applicableEvents = input.events
    .filter(event => new Date(event.occurredAt).getTime() >= statusMs)
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());

  const latestSuppressing = applicableEvents.find(event => SUPPRESSING_KINDS.has(event.kind)) ?? null;
  const lastEventKind = applicableEvents[0]?.kind ?? null;

  const base: FollowUpAttentionItemDTO = {
    applicationId: input.applicationId,
    company: input.company,
    position: input.position,
    stage: input.stage,
    state: 'scheduled',
    daysSinceAnchor: 0,
    waitDays,
    dueDate: null,
    anchorAt: new Date(anchorMs).toISOString(),
    lastEventKind
  };

  if (isFollowUpTerminal(input.stage) || waitDays === null) {
    return { ...base, state: 'closed' };
  }

  if (!Number.isFinite(anchorMs)) {
    return { ...base, state: 'closed' };
  }

  const timeZone = input.timeZone || 'Asia/Ho_Chi_Minh';
  const anchorDay = dayNumberInZone(new Date(anchorMs), timeZone);
  const todayDay = dayNumberInZone(now, timeZone);
  const daysSinceAnchor = Math.max(0, todayDay - anchorDay);
  const dueDayNumber = anchorDay + waitDays;
  const dueDate = calendarDayInZone(new Date(dueDayNumber * 24 * 60 * 60 * 1000), 'UTC');

  const withDays: FollowUpAttentionItemDTO = { ...base, daysSinceAnchor, dueDate };

  if (latestSuppressing) {
    return {
      ...withDays,
      state: latestSuppressing.kind === 'ghosted' ? 'ghosted' : 'snoozed'
    };
  }

  if (daysSinceAnchor >= waitDays + FOLLOW_UP_OVERDUE_EXTRA_DAYS) {
    return { ...withDays, state: 'overdue' };
  }
  if (daysSinceAnchor >= waitDays) {
    return { ...withDays, state: 'due' };
  }
  return withDays;
}

export function summarizeFollowUpAttention(
  items: FollowUpAttentionItemDTO[],
  timeZone: string,
  now: Date = new Date()
): FollowUpAttentionSummaryDTO {
  return {
    asOf: now.toISOString(),
    timeZone,
    counts: {
      attention: items.filter(item => item.state === 'due' || item.state === 'overdue').length,
      overdue: items.filter(item => item.state === 'overdue').length,
      snoozed: items.filter(item => item.state === 'snoozed').length,
      ghosted: items.filter(item => item.state === 'ghosted').length
    },
    items
  };
}

export function validateFollowUpEventInput(input: unknown): ValidationResult<{ kind: FollowUpEventKind; note: string | null }> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, message: 'Nội dung yêu cầu chưa hợp lệ.', errors: { body: 'Phải là đối tượng JSON.' } };
  }
  const body = input as Record<string, unknown>;
  const kind = body.kind;
  if (kind !== 'followed_up' && kind !== 'dismissed' && kind !== 'ghosted' && kind !== 'reopened') {
    return { ok: false, message: 'Loại sự kiện chưa hợp lệ.', errors: { kind: 'Cho phép: followed_up, dismissed, ghosted, reopened.' } };
  }
  const rawNote = body.note;
  if (rawNote !== undefined && rawNote !== null && typeof rawNote !== 'string') {
    return { ok: false, message: 'Ghi chú chưa hợp lệ.', errors: { note: 'Ghi chú phải là chuỗi.' } };
  }
  const note = typeof rawNote === 'string' ? rawNote.trim() : '';
  if (note.length > 500) {
    return { ok: false, message: 'Ghi chú quá dài.', errors: { note: 'Tối đa 500 ký tự.' } };
  }
  return { ok: true, data: { kind, note: note || null } };
}
