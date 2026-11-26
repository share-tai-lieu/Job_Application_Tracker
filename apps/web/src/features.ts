import {
  Building2, Cpu, FileCheck, FileText, Mail, Scale, ShieldCheck,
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

export const featureTitles: Record<FeatureKey, string> = {
  contacts: 'Mạng lưới kết nối',
  email: 'Hộp thư thông minh',
  decision: 'So sánh cơ hội',
  company: 'Hồ sơ công ty',
  resume: 'Thư viện CV',
  resumeOptimizer: 'Tối ưu hóa ATS',
  simulation: 'Luyện phỏng vấn',
  dossier: 'Hồ sơ bảo chứng'
};

export const allFeatures: FeatureItem[] = [
  { label: 'Mạng lưới kết nối', icon: Users, key: 'contacts' },
  { label: 'Hộp thư thông minh', icon: Mail, key: 'email' },
  { label: 'So sánh cơ hội', icon: Scale, key: 'decision' },
  { label: 'Hồ sơ công ty', icon: Building2, key: 'company' },
  { label: 'Thư viện CV', icon: FileText, key: 'resume' },
  { label: 'Tối ưu hóa ATS', icon: FileCheck, key: 'resumeOptimizer' },
  { label: 'Luyện phỏng vấn', icon: Cpu, key: 'simulation' },
  { label: 'Hồ sơ bảo chứng', icon: ShieldCheck, key: 'dossier' },
];

export function featureFromHash(id: string): FeatureKey | null {
  return allFeatures.find(item => item.key === id)?.key ?? null;
}

export const mobileFeatureShortcuts: FeatureItem[] = [
  allFeatures.find(f => f.key === 'contacts')!,
  allFeatures.find(f => f.key === 'email')!,
  allFeatures.find(f => f.key === 'resumeOptimizer')!,
  allFeatures.find(f => f.key === 'simulation')!,
];
