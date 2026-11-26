export interface ResumeExperienceDTO {
  id: string;
  company: string;
  role: string;
  period: string;
  bulletPoints: string[];
  technologies: string[];
}

export interface ResumeSkillGroupDTO {
  category: string;
  skills: string[];
}

export interface ResumeVariantDTO {
  id: string;
  userId?: string;
  name: string;
  targetRole?: string;
  summary: string;
  experiences: ResumeExperienceDTO[];
  skillGroups: ResumeSkillGroupDTO[];
  isMaster: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeTailorInput {
  resumeId?: string;
  baseResume?: Partial<ResumeVariantDTO>;
  jobDetails: {
    company: string;
    position: string;
    description?: string;
    requiredSkills?: string[];
  };
  focusAreas?: string[];
}

export interface ResumeDiffItem {
  section: 'summary' | 'experience' | 'skills';
  itemRef?: string;
  type: 'added' | 'modified' | 'retained';
  originalText: string;
  tailoredText: string;
  reason?: string;
}

export interface KeywordCoverageDTO {
  keyword: string;
  importance: 'high' | 'medium' | 'bonus';
  matched: boolean;
  foundIn: Array<'summary' | 'experience' | 'skills'>;
}

export type AtsComponentKey =
  | 'keyword_match'
  | 'skills_coverage'
  | 'title_match'
  | 'section_completeness'
  | 'bullet_quality';

export interface AtsSubScoreDTO {
  key: AtsComponentKey;
  weight: number;
  score: number | null;
}

export interface AtsUnscoredComponentDTO {
  key: AtsComponentKey;
  reason: string;
  weightIfAvailable: number;
}

export interface AtsScoreResultDTO {
  score: number | null;
  subScores: AtsSubScoreDTO[];
  keywordCoverage: KeywordCoverageDTO[];
  unscored: AtsUnscoredComponentDTO[];
}

export interface AtsResumeInput {
  targetRole?: string;
  summary?: string;
  experiences?: Array<{
    role?: string;
    bulletPoints?: string[];
    technologies?: string[];
  }>;
  skillGroups?: Array<{
    skills?: string[];
  }>;
  resumeText?: string;
}

export interface AtsScoreContext {
  jobTitle?: string;
  jobDescription?: string;
  requiredSkills?: string[];
  keywordCoverage?: KeywordCoverageDTO[];
}

export interface AtsComponentEvaluation {
  key: AtsComponentKey;
  score: number | null;
  reason?: string;
}

export const ATS_COMPONENT_WEIGHTS: Record<AtsComponentKey, number> = {
  keyword_match: 0.40,
  skills_coverage: 0.20,
  title_match: 0.15,
  section_completeness: 0.15,
  bullet_quality: 0.10
};

export interface ResumeTailorResultDTO {
  originalScore: number;
  tailoredScore: number;
  scoreDelta: number;
  originalAts?: AtsScoreResultDTO;
  tailoredAts?: AtsScoreResultDTO;
  tailoredResume: ResumeVariantDTO;
  diffs: ResumeDiffItem[];
  keywordCoverage: KeywordCoverageDTO[];
  tailoringNotes: string[];
}

export interface ResumeComparisonDTO {
  originalScore: number;
  tailoredScore: number;
  scoreDelta: number;
  diffCount: number;
  improvements: string[];
}

export function validateResumeInput(input: unknown): {
  ok: boolean;
  data: Omit<ResumeVariantDTO, 'id' | 'createdAt' | 'updatedAt'>;
  message?: string;
  errors?: Record<string, string>;
} {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      data: {
        name: '',
        summary: '',
        experiences: [],
        skillGroups: [],
        isMaster: false
      },
      message: 'Dữ liệu CV không hợp lệ.',
      errors: { input: 'Nội dung yêu cầu phải là đối tượng JSON.' }
    };
  }

  const body = input as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    errors.name = 'Tên phiên bản CV không được để trống.';
  } else if (name.length > 150) {
    errors.name = 'Tên phiên bản CV không được vượt quá 150 ký tự.';
  }

  const targetRole = typeof body.targetRole === 'string' ? body.targetRole.trim() : undefined;
  if (targetRole && targetRole.length > 150) {
    errors.targetRole = 'Vị trí mục tiêu không được vượt quá 150 ký tự.';
  }

  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  if (summary.length > 3000) {
    errors.summary = 'Tóm tắt sự nghiệp không được vượt quá 3000 ký tự.';
  }

  let experiences: ResumeExperienceDTO[] = [];
  if (Array.isArray(body.experiences)) {
    experiences = body.experiences.map((exp: any, index: number) => {
      const expCompany = typeof exp.company === 'string' ? exp.company.trim() : '';
      const expRole = typeof exp.role === 'string' ? exp.role.trim() : '';
      if (!expCompany) errors[`experiences[${index}].company`] = 'Tên công ty không được để trống.';
      if (!expRole) errors[`experiences[${index}].role`] = 'Vị trí công việc không được để trống.';
      const bullets = Array.isArray(exp.bulletPoints)
        ? exp.bulletPoints.map((b: any) => String(b || '').trim()).filter(Boolean)
        : [];
      const techs = Array.isArray(exp.technologies)
        ? exp.technologies.map((t: any) => String(t || '').trim()).filter(Boolean)
        : [];
      return {
        id: typeof exp.id === 'string' && exp.id ? exp.id : `exp_${Date.now()}_${index}`,
        company: expCompany,
        role: expRole,
        period: typeof exp.period === 'string' ? exp.period.trim() : '',
        bulletPoints: bullets,
        technologies: techs
      };
    });
  }

  let skillGroups: ResumeSkillGroupDTO[] = [];
  if (Array.isArray(body.skillGroups)) {
    skillGroups = body.skillGroups.map((sg: any) => {
      const cat = typeof sg.category === 'string' ? sg.category.trim() : 'Kỹ năng chuyên môn';
      const skills = Array.isArray(sg.skills)
        ? sg.skills.map((s: any) => String(s || '').trim()).filter(Boolean)
        : [];
      return { category: cat, skills };
    });
  }

  const isMaster = Boolean(body.isMaster);

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      data: {
        name,
        targetRole,
        summary,
        experiences,
        skillGroups,
        isMaster
      },
      message: 'Thông tin CV chưa hợp lệ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      name,
      targetRole,
      summary,
      experiences,
      skillGroups,
      isMaster
    }
  };
}

export function validateResumeTailorInput(input: unknown): {
  ok: boolean;
  data: ResumeTailorInput;
  message?: string;
  errors?: Record<string, string>;
} {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      data: { jobDetails: { company: '', position: '' } },
      message: 'Yêu cầu may đo CV không hợp lệ.',
      errors: { input: 'Nội dung yêu cầu phải là đối tượng JSON.' }
    };
  }

  const body = input as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const jd = body.jobDetails as Record<string, unknown> | undefined;
  if (!jd || typeof jd !== 'object') {
    errors.jobDetails = 'Thông tin công việc tuyển dụng là bắt buộc.';
    return {
      ok: false,
      data: { jobDetails: { company: '', position: '' } },
      message: 'Thiếu thông tin công việc tuyển dụng.',
      errors
    };
  }

  const company = typeof jd.company === 'string' ? jd.company.trim() : '';
  const position = typeof jd.position === 'string' ? jd.position.trim() : '';

  if (!company) errors['jobDetails.company'] = 'Tên công ty tuyển dụng không được để trống.';
  if (!position) errors['jobDetails.position'] = 'Vị trí ứng tuyển không được để trống.';

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      data: {
        jobDetails: {
          company,
          position,
          description: typeof jd.description === 'string' ? jd.description.trim() : undefined,
          requiredSkills: Array.isArray(jd.requiredSkills) ? jd.requiredSkills.map(s => String(s || '').trim()).filter(Boolean) : []
        }
      },
      message: 'Thông số công việc chưa đầy đủ.',
      errors
    };
  }

  return {
    ok: true,
    data: {
      resumeId: typeof body.resumeId === 'string' ? body.resumeId.trim() : undefined,
      baseResume: typeof body.baseResume === 'object' && body.baseResume !== null ? body.baseResume as Partial<ResumeVariantDTO> : undefined,
      jobDetails: {
        company,
        position,
        description: typeof jd.description === 'string' ? jd.description.trim() : undefined,
        requiredSkills: Array.isArray(jd.requiredSkills) ? jd.requiredSkills.map(s => String(s || '').trim()).filter(Boolean) : []
      },
      focusAreas: Array.isArray(body.focusAreas) ? body.focusAreas.map(f => String(f || '').trim()).filter(Boolean) : []
    }
  };
}

const ATS_COMPONENT_ORDER: readonly AtsComponentKey[] = [
  'keyword_match',
  'skills_coverage',
  'title_match',
  'section_completeness',
  'bullet_quality'
];

const TITLE_STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'in', 'to', 'at', 'with',
  'va', 'tai', 'cho', 'cua', 'la', 've'
]);

const ACTION_VERB_START_REGEX = /^(?:xay dung|phat trien|thiet ke|toi uu|toi uu hoa|trien khai|dan dat|kien truc|nang cap|van hanh|tich hop|chuyen doi|tu dong hoa|do luong|lap trinh|chi dao|dieu phoi|phan tich|giai quyet|thuc hien|dong gop|huong dan|dao tao|cai thien|giam thieu|gia tang|dat duoc|hoan thanh|quan ly|chay|viet|tham gia|chiu trach nhiem|built|developed|designed|optimized|architected|led|engineered|spearheaded|implemented|automated|launched|reduced|increased|improved|scaled|managed|created|delivered|orchestrated|established|executed|conducted|formulated|streamlined|accelerated|collaborated|mentored|directed|refactored|maintained|wrote|handled|analyzed)\b/i;

const QUANTIFIED_METRIC_REGEX = /\b\d+(?:[.,]\d+)?%|\$\d+(?:[.,]\d+)?|(?:\$|usd|vnd|tr|trieu|ty)\s*\d+|\b\d+(?:[.,]\d+)?\s*(?:ms|s|giay|phut|gio|ngay|tuan|thang|nam|x|k|m|b|dau|mau|users|nguoi dung|khach hang|clients|rps|qps|req\/s|members|ky su|nhan su|chien dich|trieu|ty|tr|vnd|usd)\b/i;

function foldDiacritics(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
}

function containsWholeTerm(haystack: string, term: string): boolean {
  const cleanTerm = term.trim().toLowerCase().normalize('NFC');
  if (!cleanTerm) return false;
  const normalizedHaystack = haystack.toLowerCase().normalize('NFC');
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const head = /^[\p{L}\p{N}]/u.test(cleanTerm) ? '(?<![\\p{L}\\p{N}.])' : '';
  const tail = /[\p{L}\p{N}]$/u.test(cleanTerm) ? '(?![\\p{L}\\p{N}])' : '';
  return new RegExp(`${head}${escaped}${tail}`, 'iu').test(normalizedHaystack);
}

function tokenizeTitle(text: string): string[] {
  return foldDiacritics(text)
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/i)
    .map(t => t.trim())
    .filter(t => t.length > 0 && !TITLE_STOPWORDS.has(t));
}

function extractExplicitBulletsFromText(resumeText: string): string[] {
  const lines = resumeText.split(/\r?\n/);
  const bullets: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^[-*•]\s+/.test(trimmed)) {
      const cleaned = trimmed.replace(/^[-*•]\s+/, '').trim();
      if (cleaned) bullets.push(cleaned);
    } else if (/^\d+\.\s+/.test(trimmed)) {
      const cleaned = trimmed.replace(/^\d+\.\s+/, '').trim();
      if (cleaned) bullets.push(cleaned);
    }
  }
  return bullets;
}

interface ParsedResumeSections {
  headline: string;
  summaryText: string;
  experienceText: string;
  skillsText: string;
  hasSummarySection: boolean;
  hasExperienceSection: boolean;
  hasSkillsSection: boolean;
}

function classifyHeading(line: string): 'summary' | 'experience' | 'skills' | 'other' | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const isSubHeading = /^#{2,6}\s+/.test(trimmed);
  const folded = foldDiacritics(trimmed).replace(/^#{1,6}\s*/, '').replace(/[:\-–\s]+$/, '').trim().toLowerCase();
  if (!folded) return null;

  if (/^(?:summary|career summary|professional summary|objective|profile|about(?: me)?|tom tat(?: chuyen mon| su nghiep)?|gioi thieu|muc tieu(?: nghe nghiep)?)$/.test(folded)) {
    return 'summary';
  }
  if (/^(?:experience|work experience|work history|employment(?: history)?|projects?|kinh nghiem(?: lam viec)?|lich su lam viec|qua trinh cong tac|du an)$/.test(folded)) {
    return 'experience';
  }
  if (/^(?:skills?|technical skills|core competencies|technologies|tech stack|ky nang(?: chuyen mon| cong nghe)?|chuyen mon|cong nghe)$/.test(folded)) {
    return 'skills';
  }
  if (isSubHeading || /^(?:education|hoc van|certifications?|chung chi|awards?|giai thuong)$/.test(folded)) {
    return 'other';
  }
  return null;
}

function isContactOrMetaLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/@/.test(trimmed) && /(?:email|phone|tel|github|linkedin|location|\|)/i.test(trimmed)) return true;
  if (/^(?:email|phone|sdt|dien thoai|dia chi|location|github|linkedin)\s*:/i.test(foldDiacritics(trimmed))) return true;
  return false;
}

function parseResumeTextSections(resumeText: string): ParsedResumeSections {
  const lines = resumeText.split(/\r?\n/);
  let headline = '';
  const introLines: string[] = [];
  const summaryLines: string[] = [];
  const experienceLines: string[] = [];
  const skillsLines: string[] = [];
  let currentSection: 'intro' | 'summary' | 'experience' | 'skills' | 'other' = 'intro';
  let hasSummaryHeading = false;
  let hasExperienceHeading = false;
  let hasSkillsHeading = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (!headline && /^#\s+/.test(trimmed) && !classifyHeading(trimmed)) {
      headline = trimmed.replace(/^#\s+/, '').trim();
      continue;
    }

    const headingKind = classifyHeading(trimmed);
    if (headingKind === 'summary') {
      currentSection = 'summary';
      hasSummaryHeading = true;
      continue;
    }
    if (headingKind === 'experience') {
      currentSection = 'experience';
      hasExperienceHeading = true;
      continue;
    }
    if (headingKind === 'skills') {
      currentSection = 'skills';
      hasSkillsHeading = true;
      continue;
    }
    if (headingKind === 'other') {
      currentSection = 'other';
      continue;
    }

    if (currentSection === 'intro') {
      if (!isContactOrMetaLine(trimmed) && !/^[-*•]\s+/.test(trimmed) && !/^\d+\.\s+/.test(trimmed)) {
        if (!headline && trimmed.length <= 80 && introLines.length === 0) {
          headline = trimmed;
        } else {
          introLines.push(trimmed);
        }
      } else if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        experienceLines.push(trimmed);
      }
    } else if (currentSection === 'summary') {
      summaryLines.push(trimmed);
    } else if (currentSection === 'experience') {
      experienceLines.push(trimmed);
    } else if (currentSection === 'skills') {
      skillsLines.push(trimmed);
    }
  }

  const summaryText = summaryLines.length > 0 ? summaryLines.join(' ') : introLines.join(' ');
  const experienceText = experienceLines.join(' ');
  const skillsText = skillsLines.join(' ');

  return {
    headline,
    summaryText,
    experienceText,
    skillsText,
    hasSummarySection: hasSummaryHeading || introLines.join(' ').trim().length >= 25,
    hasExperienceSection: hasExperienceHeading || experienceLines.length > 0,
    hasSkillsSection: hasSkillsHeading || skillsLines.length > 0
  };
}

export function redistributeWeights(
  evaluations: AtsComponentEvaluation[],
  baseWeights: Record<AtsComponentKey, number> = ATS_COMPONENT_WEIGHTS
): {
  score: number | null;
  subScores: AtsSubScoreDTO[];
  unscored: AtsUnscoredComponentDTO[];
} {
  const byKey = new Map<AtsComponentKey, AtsComponentEvaluation>();
  for (const ev of evaluations) {
    byKey.set(ev.key, ev);
  }

  let activeWeightSum = 0;
  for (const key of ATS_COMPONENT_ORDER) {
    const ev = byKey.get(key);
    if (ev && ev.score !== null && Number.isFinite(ev.score)) {
      activeWeightSum += baseWeights[key];
    }
  }

  const subScores: AtsSubScoreDTO[] = [];
  const unscored: AtsUnscoredComponentDTO[] = [];
  let weightedSum = 0;

  for (const key of ATS_COMPONENT_ORDER) {
    const baseWeight = baseWeights[key];
    const ev = byKey.get(key);
    const rawScore = ev?.score ?? null;

    if (rawScore === null || !Number.isFinite(rawScore)) {
      subScores.push({ key, weight: 0, score: null });
      unscored.push({
        key,
        reason: ev?.reason || 'Không đủ dữ liệu để đánh giá thành phần này.',
        weightIfAvailable: baseWeight
      });
      continue;
    }

    const clampedScore = Math.max(0, Math.min(100, Math.round(rawScore)));
    const effectiveWeight = activeWeightSum > 0 ? baseWeight / activeWeightSum : 0;
    weightedSum += clampedScore * effectiveWeight;
    subScores.push({
      key,
      weight: Math.round(effectiveWeight * 10000) / 10000,
      score: clampedScore
    });
  }

  const score = activeWeightSum > 0 ? Math.max(0, Math.min(100, Math.round(weightedSum))) : null;
  return { score, subScores, unscored };
}

function evaluateStructuredKeywordCoverage(
  resume: AtsResumeInput,
  sections: ParsedResumeSections | null,
  keywords: string[]
): KeywordCoverageDTO[] {
  const summaryText = [resume.summary || '', sections?.summaryText || ''].join(' ').trim();
  const experienceText = [
    ...(resume.experiences || []).flatMap(e => [e.role || '', ...(e.bulletPoints || []), ...(e.technologies || [])]),
    sections?.experienceText || ''
  ].join(' ').trim();
  const skillsText = [
    ...(resume.skillGroups || []).flatMap(sg => sg.skills || []),
    sections?.skillsText || ''
  ].join(' ').trim();
  const rawFallback = resume.resumeText || '';

  const seen = new Set<string>();
  const coverage: KeywordCoverageDTO[] = [];

  for (const rawKw of keywords) {
    const trimmed = rawKw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const foundIn: Array<'summary' | 'experience' | 'skills'> = [];
    if (summaryText && containsWholeTerm(summaryText, trimmed)) foundIn.push('summary');
    if (experienceText && containsWholeTerm(experienceText, trimmed)) foundIn.push('experience');
    if (skillsText && containsWholeTerm(skillsText, trimmed)) foundIn.push('skills');
    if (foundIn.length === 0 && rawFallback && containsWholeTerm(rawFallback, trimmed)) {
      foundIn.push('summary');
    }

    coverage.push({
      keyword: trimmed,
      importance: 'high',
      matched: foundIn.length > 0,
      foundIn
    });
  }

  return coverage;
}

function evaluateKeywordMatch(
  resume: AtsResumeInput,
  sections: ParsedResumeSections | null,
  keywords: string[],
  context?: AtsScoreContext
): { evaluation: AtsComponentEvaluation; keywordCoverage: KeywordCoverageDTO[] } {
  if (context?.keywordCoverage && context.keywordCoverage.length > 0) {
    let matchedWeight = 0;
    let totalWeight = 0;
    for (const item of context.keywordCoverage) {
      const w = item.importance === 'high' ? 3 : item.importance === 'medium' ? 2 : 1;
      totalWeight += w;
      if (item.matched) matchedWeight += w;
    }
    const score = totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : null;
    return {
      evaluation: score === null
        ? { key: 'keyword_match', score: null, reason: 'Thiếu từ khóa từ JD để đối chiếu.' }
        : { key: 'keyword_match', score },
      keywordCoverage: context.keywordCoverage
    };
  }

  const coverage = evaluateStructuredKeywordCoverage(resume, sections, keywords);
  if (coverage.length === 0) {
    return {
      evaluation: {
        key: 'keyword_match',
        score: null,
        reason: 'Thiếu từ khóa từ JD để đối chiếu.'
      },
      keywordCoverage: []
    };
  }

  const matchedCount = coverage.filter(c => c.matched).length;
  return {
    evaluation: {
      key: 'keyword_match',
      score: Math.round((matchedCount / coverage.length) * 100)
    },
    keywordCoverage: coverage
  };
}

function evaluateSkillsCoverage(
  resume: AtsResumeInput,
  sections: ParsedResumeSections | null,
  keywords: string[],
  context?: AtsScoreContext
): AtsComponentEvaluation {
  const sourceSkills = (context?.requiredSkills && context.requiredSkills.length > 0)
    ? context.requiredSkills
    : keywords;

  const uniqueSkills: string[] = [];
  const seen = new Set<string>();
  for (const s of sourceSkills) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueSkills.push(trimmed);
  }

  if (uniqueSkills.length === 0) {
    return {
      key: 'skills_coverage',
      score: null,
      reason: 'Thiếu danh sách kỹ năng yêu cầu từ JD.'
    };
  }

  const structuredSkills = [
    ...(resume.skillGroups || []).flatMap(sg => sg.skills || []),
    ...(resume.experiences || []).flatMap(e => e.technologies || [])
  ].map(s => s.trim()).filter(Boolean);

  const explicitSkillsBlob = [structuredSkills.join(' '), sections?.skillsText || ''].join(' ').trim();
  const fullResumeText = [
    resume.summary || '',
    ...(resume.experiences || []).flatMap(e => [e.role || '', ...(e.bulletPoints || []), ...(e.technologies || [])]),
    structuredSkills.join(' '),
    resume.resumeText || ''
  ].join(' ').trim();

  if (!fullResumeText) {
    return { key: 'skills_coverage', score: 0 };
  }

  const coverageLookup = new Map<string, boolean>();
  for (const item of context?.keywordCoverage || []) {
    coverageLookup.set(item.keyword.toLowerCase(), item.matched);
  }

  let points = 0;
  for (const skill of uniqueSkills) {
    if (explicitSkillsBlob && containsWholeTerm(explicitSkillsBlob, skill)) {
      points += 1;
    } else if (containsWholeTerm(fullResumeText, skill) || coverageLookup.get(skill.toLowerCase())) {
      points += 0.6;
    }
  }

  return {
    key: 'skills_coverage',
    score: Math.round((points / uniqueSkills.length) * 100)
  };
}

function evaluateTitleMatch(
  resume: AtsResumeInput,
  sections: ParsedResumeSections | null,
  hasResumeContent: boolean,
  context?: AtsScoreContext
): AtsComponentEvaluation {
  const jobTitle = (context?.jobTitle || '').trim();
  if (!jobTitle) {
    return {
      key: 'title_match',
      score: null,
      reason: 'Thiếu chức danh từ JD.'
    };
  }

  if (!hasResumeContent) {
    return { key: 'title_match', score: 0 };
  }

  const headlineCandidates = [
    resume.targetRole || '',
    sections?.headline || '',
    ...((resume.experiences || []).map(e => e.role || ''))
  ].filter(Boolean);

  const headlineText = headlineCandidates.join(' ');
  const summaryText = [resume.summary || '', sections?.summaryText || ''].join(' ').trim();
  const fullText = [headlineText, summaryText, resume.resumeText || ''].join(' ');

  if (headlineText && containsWholeTerm(foldDiacritics(headlineText), foldDiacritics(jobTitle))) {
    return { key: 'title_match', score: 100 };
  }
  if (summaryText && containsWholeTerm(foldDiacritics(summaryText), foldDiacritics(jobTitle))) {
    return { key: 'title_match', score: 75 };
  }
  if (containsWholeTerm(foldDiacritics(fullText), foldDiacritics(jobTitle))) {
    return { key: 'title_match', score: 75 };
  }

  const jdTokens = tokenizeTitle(jobTitle);
  if (jdTokens.length === 0) {
    return { key: 'title_match', score: 0 };
  }

  const candidateTokens = new Set(tokenizeTitle(`${headlineText} ${summaryText}`));
  let matched = 0;
  for (const token of jdTokens) {
    if (candidateTokens.has(token)) matched++;
  }

  return {
    key: 'title_match',
    score: Math.round((matched / jdTokens.length) * 60)
  };
}

function evaluateSectionCompleteness(
  resume: AtsResumeInput,
  sections: ParsedResumeSections | null,
  hasResumeContent: boolean
): AtsComponentEvaluation {
  if (!hasResumeContent) {
    return {
      key: 'section_completeness',
      score: null,
      reason: 'CV chưa có nội dung để kiểm tra bố cục.'
    };
  }

  const hasStructuredSummary = (resume.summary || '').trim().length > 0;
  const hasStructuredExperiences = (resume.experiences || []).length > 0;
  const hasStructuredSkills = (resume.skillGroups || []).some(sg =>
    (sg.skills || []).some(s => s.trim().length > 0)
  );

  const hasSummary = hasStructuredSummary || Boolean(sections?.hasSummarySection);
  const hasExperiences = hasStructuredExperiences || Boolean(sections?.hasExperienceSection);
  const hasSkills = hasStructuredSkills || Boolean(sections?.hasSkillsSection);

  const count = (hasSummary ? 1 : 0) + (hasExperiences ? 1 : 0) + (hasSkills ? 1 : 0);
  return {
    key: 'section_completeness',
    score: Math.round((count / 3) * 100)
  };
}

function hasQuantifiedImpact(bullet: string): boolean {
  const folded = foldDiacritics(bullet);
  if (QUANTIFIED_METRIC_REGEX.test(folded)) return true;
  const multiDigitMatches = folded.match(/\b\d{2,}\b/g) || [];
  return multiDigitMatches.some(numStr => {
    const val = Number(numStr);
    return !(val >= 1990 && val <= 2035 && numStr.length === 4);
  });
}

function evaluateBulletQuality(
  resume: AtsResumeInput
): AtsComponentEvaluation {
  const structuredBullets = (resume.experiences || [])
    .flatMap(e => e.bulletPoints || [])
    .map(b => b.trim())
    .filter(Boolean);

  const textBullets = resume.resumeText ? extractExplicitBulletsFromText(resume.resumeText) : [];
  const bullets = structuredBullets.length > 0 ? structuredBullets : textBullets;

  if (bullets.length === 0) {
    return {
      key: 'bullet_quality',
      score: null,
      reason: 'CV chưa có gạch đầu dòng kinh nghiệm để đánh giá.'
    };
  }

  let actionCount = 0;
  let quantCount = 0;
  let lengthCount = 0;

  for (const bullet of bullets) {
    const folded = foldDiacritics(bullet);
    if (ACTION_VERB_START_REGEX.test(folded)) actionCount++;
    if (hasQuantifiedImpact(bullet)) quantCount++;
    if (bullet.length >= 35 && bullet.length <= 320) lengthCount++;
  }

  const actionRatio = actionCount / bullets.length;
  const quantRatio = quantCount / bullets.length;
  const lengthRatio = lengthCount / bullets.length;

  return {
    key: 'bullet_quality',
    score: Math.round(actionRatio * 35 + quantRatio * 40 + lengthRatio * 25)
  };
}

export function computeAtsScore(
  resume: AtsResumeInput,
  keywords: string[],
  context?: AtsScoreContext
): AtsScoreResultDTO {
  const rawText = (resume.resumeText || '').trim();
  const sections = rawText ? parseResumeTextSections(rawText) : null;
  const hasResumeContent = Boolean(
    rawText.length > 0 ||
    (resume.targetRole || '').trim().length > 0 ||
    (resume.summary || '').trim().length > 0 ||
    (resume.experiences || []).length > 0 ||
    (resume.skillGroups || []).some(sg => (sg.skills || []).length > 0)
  );

  const keywordResult = evaluateKeywordMatch(resume, sections, keywords, context);
  const skillsEvaluation = evaluateSkillsCoverage(resume, sections, keywords, context);
  const titleEvaluation = evaluateTitleMatch(resume, sections, hasResumeContent, context);
  const sectionEvaluation = evaluateSectionCompleteness(resume, sections, hasResumeContent);
  const bulletEvaluation = evaluateBulletQuality(resume);

  const weighted = redistributeWeights([
    keywordResult.evaluation,
    skillsEvaluation,
    titleEvaluation,
    sectionEvaluation,
    bulletEvaluation
  ]);

  return {
    score: weighted.score,
    subScores: weighted.subScores,
    keywordCoverage: keywordResult.keywordCoverage,
    unscored: weighted.unscored
  };
}

export function calculateResumeAtsScore(
  resume: {
    summary?: string;
    experiences?: Array<{ bulletPoints?: string[]; technologies?: string[] }>;
    skillGroups?: Array<{ skills?: string[] }>;
  },
  keywords: string[]
): { score: number; keywordCoverage: KeywordCoverageDTO[] } {
  if (!keywords || keywords.length === 0) {
    return { score: 100, keywordCoverage: [] };
  }

  const summaryText = (resume.summary || '').toLowerCase();
  const allBullets = (resume.experiences || []).flatMap(e => e.bulletPoints || []).join(' ').toLowerCase();
  const allTechs = (resume.experiences || []).flatMap(e => e.technologies || []).map(t => t.toLowerCase());
  const allSkills = (resume.skillGroups || []).flatMap(sg => sg.skills || []).map(s => s.toLowerCase());

  let totalMatched = 0;
  const coverage: KeywordCoverageDTO[] = [];

  for (const kw of keywords) {
    const k = kw.trim().toLowerCase();
    if (!k) continue;

    const foundIn: Array<'summary' | 'experience' | 'skills'> = [];

    if (summaryText.includes(k)) foundIn.push('summary');
    if (allBullets.includes(k) || allTechs.some(t => t.includes(k))) foundIn.push('experience');
    if (allSkills.some(s => s.includes(k))) foundIn.push('skills');

    const matched = foundIn.length > 0;
    if (matched) totalMatched++;

    coverage.push({
      keyword: kw,
      importance: 'high',
      matched,
      foundIn
    });
  }

  const baseScore = Math.round((totalMatched / keywords.length) * 100);
  const score = Math.max(0, Math.min(100, baseScore));

  return { score, keywordCoverage: coverage };
}

export function generateResumeDiff(
  original: ResumeVariantDTO,
  tailored: ResumeVariantDTO
): ResumeDiffItem[] {
  const diffs: ResumeDiffItem[] = [];

  if (original.summary !== tailored.summary) {
    diffs.push({
      section: 'summary',
      type: 'modified',
      originalText: original.summary,
      tailoredText: tailored.summary,
      reason: 'Bổ sung từ khóa định hướng theo vị trí ứng tuyển.'
    });
  }

  for (let i = 0; i < tailored.experiences.length; i++) {
    const tExp = tailored.experiences[i];
    const oExp = original.experiences.find(e => e.company.toLowerCase() === tExp.company.toLowerCase()) || original.experiences[i];

    if (!oExp) {
      diffs.push({
        section: 'experience',
        itemRef: tExp.company,
        type: 'added',
        originalText: '',
        tailoredText: tExp.bulletPoints.join('\n'),
        reason: 'Thêm mục kinh nghiệm liên quan.'
      });
      continue;
    }

    for (let j = 0; j < tExp.bulletPoints.length; j++) {
      const tBullet = tExp.bulletPoints[j];
      const oBullet = oExp.bulletPoints?.[j];

      if (!oBullet) {
        diffs.push({
          section: 'experience',
          itemRef: `${tExp.company} - Gạch đầu dòng ${j + 1}`,
          type: 'added',
          originalText: '',
          tailoredText: tBullet,
          reason: 'Bổ sung dẫn chứng kỹ năng cụ thể theo JD.'
        });
      } else if (oBullet !== tBullet) {
        diffs.push({
          section: 'experience',
          itemRef: `${tExp.company} - Gạch đầu dòng ${j + 1}`,
          type: 'modified',
          originalText: oBullet,
          tailoredText: tBullet,
          reason: 'Tối ưu động từ hành động và gắn từ khóa công nghệ của JD.'
        });
      }
    }
  }

  const oSkills = original.skillGroups.flatMap(sg => sg.skills);
  const tSkills = tailored.skillGroups.flatMap(sg => sg.skills);
  const addedSkills = tSkills.filter(s => !oSkills.some(os => os.toLowerCase() === s.toLowerCase()));

  if (addedSkills.length > 0) {
    diffs.push({
      section: 'skills',
      type: 'added',
      originalText: oSkills.join(', '),
      tailoredText: tSkills.join(', '),
      reason: `Đưa các kỹ năng trọng tâm của JD lên đầu: ${addedSkills.join(', ')}`
    });
  }

  return diffs;
}

export function tailorResumeForJob(
  baseResume: ResumeVariantDTO,
  jobDetails: { company: string; position: string; description?: string; requiredSkills?: string[] }
): ResumeTailorResultDTO {
  const jdText = `${jobDetails.position} ${jobDetails.description || ''}`.toLowerCase();
  const jdSkills = jobDetails.requiredSkills || [];

  const commonKeywords = [
    'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker', 'AWS', 'REST API',
    'Microservices', 'GraphQL', 'CI/CD', 'Git', 'Agile', 'Scrum', 'Performance',
    'Security', 'Optimization', 'Clean Architecture', 'Unit Test', 'Tailwind',
    'Next.js', 'Kubernetes', 'Redis', 'Python', 'Java', 'Golang'
  ];

  const extractedKeywords = new Set<string>(jdSkills);
  for (const kw of commonKeywords) {
    if (jdText.includes(kw.toLowerCase())) {
      extractedKeywords.add(kw);
    }
  }
  let keywordsList = Array.from(extractedKeywords);
  if (keywordsList.length === 0) {
    keywordsList = [jobDetails.position];
  }

  const originalAts = computeAtsScore(baseResume, keywordsList, {
    jobTitle: jobDetails.position,
    jobDescription: jobDetails.description,
    requiredSkills: jobDetails.requiredSkills
  });

  const tailored: ResumeVariantDTO = JSON.parse(JSON.stringify(baseResume));
  tailored.name = `CV - ${jobDetails.position} (${jobDetails.company})`;
  tailored.targetRole = jobDetails.position;

  const relevantKeywordsStr = keywordsList.slice(0, 5).join(', ');
  tailored.summary = `${baseResume.summary ? baseResume.summary + ' ' : ''}Định hướng chuyên sâu cho vị trí ${jobDetails.position} tại ${jobDetails.company}, phát huy thế mạnh về ${relevantKeywordsStr} để tạo giá trị đo lường được cho sản phẩm.`;

  const topJdKeywords = keywordsList.slice(0, 4);
  const updatedSkillGroups = tailored.skillGroups.map(sg => {
    const existingLower = sg.skills.map(s => s.toLowerCase());
    const matchedFromJd = topJdKeywords.filter(k => !existingLower.includes(k.toLowerCase()));
    return {
      ...sg,
      skills: [...matchedFromJd, ...sg.skills]
    };
  });
  if (updatedSkillGroups.length === 0) {
    updatedSkillGroups.push({ category: 'Kỹ năng trọng tâm', skills: keywordsList });
  }
  tailored.skillGroups = updatedSkillGroups;

  for (const exp of tailored.experiences) {
    exp.bulletPoints = exp.bulletPoints.map((bullet, idx) => {
      if (idx === 0 && topJdKeywords[0] && !bullet.toLowerCase().includes(topJdKeywords[0].toLowerCase())) {
        return `${bullet.replace(/\.$/, '')}, trực tiếp áp dụng ${topJdKeywords[0]} nhằm tối ưu hóa hiệu năng và chất lượng dự án.`;
      }
      return bullet;
    });
  }

  const tailoredAts = computeAtsScore(tailored, keywordsList, {
    jobTitle: jobDetails.position,
    jobDescription: jobDetails.description,
    requiredSkills: jobDetails.requiredSkills
  });
  const diffs = generateResumeDiff(baseResume, tailored);

  const originalScore = originalAts.score ?? 0;
  const tailoredScore = tailoredAts.score ?? originalScore;
  const scoreDelta = tailoredScore - originalScore;

  return {
    originalScore,
    tailoredScore: Math.min(100, tailoredScore),
    scoreDelta,
    originalAts,
    tailoredAts,
    tailoredResume: tailored,
    diffs,
    keywordCoverage: tailoredAts.keywordCoverage,
    tailoringNotes: [
      `Đã phân tích ${keywordsList.length} từ khóa trọng tâm từ JD vị trí ${jobDetails.position}.`,
      'Tối ưu hóa phần tóm tắt mở đầu hướng thẳng vào mục tiêu của nhà tuyển dụng.',
      'Bổ sung các từ khóa công nghệ yêu cầu vào nhóm kỹ năng chuyên môn.',
      'Tinh chỉnh các bullet points mô tả dự án theo động từ hành động và tác động cụ thể.'
    ]
  };
}
