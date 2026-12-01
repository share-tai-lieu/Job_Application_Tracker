import {
  Building2, Cpu, FileCheck, FileText, Mail, Scale,
  Users, type LucideIcon
} from 'lucide-react';

export type FeatureKey =
  | 'contacts'
  | 'email'
  | 'decision'
  | 'company'
  | 'resume'
  | 'resumeOptimizer'
  | 'simulation'
  | 'dossier';

export type FeatureItem = {
  label: string;
  icon: LucideIcon;
  key: FeatureKey;
  className?: string;
};

const featureRegistry: Array<FeatureItem & { legacy?: boolean }> = [
  { label: 'Mạng lưới kết nối', icon: Users, key: 'contacts' },
  { label: 'Hộp thư thông minh', icon: Mail, key: 'email' },
  { label: 'So sánh cơ hội', icon: Scale, key: 'decision' },
  { label: 'Hồ sơ công ty', icon: Building2, key: 'company' },
  { label: 'Thư viện CV', icon: FileText, key: 'resume' },
  { label: 'Đối chiếu CV & JD', icon: FileCheck, key: 'resumeOptimizer' },
  { label: 'Luyện phỏng vấn', icon: Cpu, key: 'simulation' },
  { label: 'Liên kết chia sẻ cũ', icon: FileText, key: 'dossier', legacy: true },
];

export const featureTitles = Object.fromEntries(featureRegistry.map(item => [item.key, item.label])) as Record<FeatureKey, string>;

export const allFeatures: FeatureItem[] = featureRegistry.filter(item => !item.legacy);

export function featureFromHash(id: string): FeatureKey | null {
  return featureRegistry.find(item => item.key === id)?.key ?? null;
}

export const mobileFeatureShortcuts: FeatureItem[] = [
  allFeatures.find(f => f.key === 'contacts')!,
  allFeatures.find(f => f.key === 'email')!,
  allFeatures.find(f => f.key === 'resumeOptimizer')!,
  allFeatures.find(f => f.key === 'simulation')!,
];
