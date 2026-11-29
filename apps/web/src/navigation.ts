import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, BriefcaseBusiness, CalendarDays, FileText, Settings,
} from 'lucide-react';

export type PrimaryKey = 'dashboard' | 'applications' | 'interviews' | 'resume';

export type PrimaryItem = {
  key: PrimaryKey;
  label: string;
  href: string;
  icon: LucideIcon;
  badgeKey?: 'applications' | 'interviews';
};

export const primaryNavigation: PrimaryItem[] = [
  { key: 'dashboard', label: 'Việc cần làm', href: '#dashboard', icon: LayoutDashboard },
  { key: 'applications', label: 'Ứng tuyển', href: '#applications', icon: BriefcaseBusiness, badgeKey: 'applications' },
  { key: 'resume', label: 'Kho CV', href: '#f/resume', icon: FileText },
  { key: 'interviews', label: 'Lịch phỏng vấn', href: '#interviews', icon: CalendarDays, badgeKey: 'interviews' },
];

export type AccountItem = {
  key: 'settings';
  label: string;
  href: string;
  icon: LucideIcon;
};

export const accountNavigation: AccountItem[] = [
  { key: 'settings', label: 'Cài đặt', href: '#settings', icon: Settings },
];

export const mobileNavigation: Array<{ key: PrimaryKey | 'add'; label: string }> = [
  { key: 'dashboard', label: 'Việc cần làm' },
  { key: 'applications', label: 'Ứng tuyển' },
  { key: 'add', label: 'Thêm mới' },
  { key: 'resume', label: 'Kho CV' },
  { key: 'interviews', label: 'Lịch' },
];
