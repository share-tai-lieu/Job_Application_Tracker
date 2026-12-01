export interface PortfolioDisplaySettings {
  showInterviews: boolean;
  showSalaryExpectation: boolean;
  showRoadmapProgress: boolean;
  showTopSkills: boolean;
  showSimulationScore: boolean;
  anonymizeCandidateName: boolean;
}

export const DEFAULT_DISPLAY_SETTINGS: PortfolioDisplaySettings = {
  showInterviews: false,
  showSalaryExpectation: false,
  showRoadmapProgress: false,
  showTopSkills: false,
  showSimulationScore: false,
  anonymizeCandidateName: true
};

export interface PortfolioConfigDTO {
  id: string;
  userId?: string;
  slug: string;
  title: string;
  bio: string;
  location?: string | null;
  salaryExpectation?: string | null;
  targetRoles: string[];
  displaySettings: PortfolioDisplaySettings;
  isPublic: boolean;
  shareToken?: string | null;
  tokenExpiresAt?: string | null;
  accessCount?: number;
  lastAccessedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DossierSkillItemDTO {
  name: string;
  category: string;
}

export interface DossierRoadmapProgressDTO {
  targetRole: string;
  progressPercent: number;
  completedMilestones: number;
  totalMilestones: number;
}

export interface DossierSimulationReadinessDTO {
  grade: 'Ready' | 'Strong Contender' | 'Needs Practice' | 'High Risk';
  score: number;
  track: string;
}

export interface PublicDossierViewDTO {
  candidateName: string;
  slug: string;
  title: string;
  bio: string;
  location?: string | null;
  targetRoles: string[];
  topSkills: DossierSkillItemDTO[];
  salaryExpectation?: string | null;
}

export interface ShareTokenDTO {
  token: string;
  publicUrl: string;
  accessCount: number;
  lastAccessedAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
}

export interface UpdatePortfolioInputDTO {
  slug?: string;
  title?: string;
  bio?: string;
  location?: string | null;
  salaryExpectation?: string | null;
  targetRoles?: string[];
  displaySettings?: Partial<PortfolioDisplaySettings>;
  isPublic?: boolean;
}

export interface GenerateTokenInputDTO {
  expiryDays?: number;
}

function normalizeDisplaySettings(value: unknown): PortfolioDisplaySettings {
  const settings: PortfolioDisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return settings;

  const stored = value as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_DISPLAY_SETTINGS) as Array<keyof PortfolioDisplaySettings>) {
    if (typeof stored[key] === 'boolean') settings[key] = stored[key] as boolean;
  }
  return settings;
}

export function synthesizePublicDossier(
  config: PortfolioConfigDTO,
  candidateName: string,
  skills: DossierSkillItemDTO[]
): PublicDossierViewDTO {
  const settings = normalizeDisplaySettings(config.displaySettings);

  let displayName = candidateName.trim();
  if (settings.anonymizeCandidateName) {
    const firstInitial = displayName ? displayName.slice(0, 1) : 'K';
    const mainRole = config.targetRoles[0] || 'Kỹ sư chuyên nghiệp';
    displayName = `Kỹ sư ${firstInitial}*** (${mainRole})`;
  }

  const topSkills = settings.showTopSkills ? skills : [];
  const salaryExpectation = settings.showSalaryExpectation ? (config.salaryExpectation || null) : null;

  return {
    candidateName: displayName,
    slug: config.slug,
    title: config.title,
    bio: config.bio,
    location: config.location || null,
    targetRoles: config.targetRoles,
    topSkills,
    salaryExpectation
  };
}

export function validatePortfolioConfigInput(input: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Dữ liệu cấu hình hồ sơ không hợp lệ.'] };
  }

  const p = input as Record<string, unknown>;

  if (p.title !== undefined) {
    if (typeof p.title !== 'string' || !p.title.trim()) {
      errors.push('Tiêu đề hồ sơ không được để trống.');
    } else if (p.title.length > 255) {
      errors.push('Tiêu đề hồ sơ không được vượt quá 255 ký tự.');
    }
  }

  if (p.slug !== undefined) {
    if (typeof p.slug !== 'string' || !p.slug.trim()) {
      errors.push('Định danh liên kết (slug) không được để trống.');
    } else if (!/^[a-z0-9-]+$/.test(p.slug)) {
      errors.push('Slug chỉ được chứa chữ thường không dấu, số và dấu gạch ngang.');
    } else if (p.slug.length < 3 || p.slug.length > 100) {
      errors.push('Slug phải có độ dài từ 3 đến 100 ký tự.');
    }
  }

  if (p.targetRoles !== undefined) {
    if (!Array.isArray(p.targetRoles) || p.targetRoles.length === 0) {
      errors.push('Phải chọn ít nhất một vị trí mục tiêu.');
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateGenerateTokenInput(input: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (input && typeof input === 'object') {
    const p = input as Record<string, unknown>;
    if (p.expiryDays !== undefined) {
      if (typeof p.expiryDays !== 'number' || p.expiryDays < 1 || p.expiryDays > 365) {
        errors.push('Thời hạn chia sẻ phải từ 1 đến 365 ngày.');
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
