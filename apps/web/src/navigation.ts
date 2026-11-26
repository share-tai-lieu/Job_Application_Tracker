import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, BriefcaseBusiness, CalendarDays, TrendingUp,
  ShieldCheck, Settings, Trash2, Crown,
} from 'lucide-react';

export type PrimaryKey = 'dashboard' | 'applications' | 'interviews' | 'analytics';

export type PrimaryItem = {
  key: PrimaryKey;
  label: string;
  href: string;
  icon: LucideIcon;
  badgeKey?: 'applications' | 'interviews';
};

export const primaryNavigation: PrimaryItem[] = [
  { key: 'dashboard', label: 'Tổng quan', href: '#dashboard', icon: LayoutDashboard },
  { key: 'applications', label: 'Ứng tuyển', href: '#applications', icon: BriefcaseBusiness, badgeKey: 'applications' },
  { key: 'interviews', label: 'Lịch phỏng vấn', href: '#interviews', icon: CalendarDays, badgeKey: 'interviews' },
  { key: 'analytics', label: 'Phân tích', href: '#analytics', icon: TrendingUp },
];

export type AccountItem = {
  key: 'dossier' | 'settings' | 'trash' | 'pro';
  label: string;
  href: string;
  icon: LucideIcon;
};

export const accountNavigation: AccountItem[] = [
  { key: 'dossier', label: 'Hồ sơ công khai', href: '#f/dossier', icon: ShieldCheck },
  { key: 'settings', label: 'Cài đặt', href: '#settings', icon: Settings },
  { key: 'trash', label: 'Thùng rác', href: '#f/trash', icon: Trash2 },
  { key: 'pro', label: 'Gói Pro', href: '#f/pro', icon: Crown },
];

export const mobileNavigation: Array<{ key: PrimaryKey | 'add' | 'more'; label: string }> = [
  { key: 'dashboard', label: 'Tổng quan' },
  { key: 'applications', label: 'Ứng tuyển' },
  { key: 'add', label: 'Thêm mới' },
  { key: 'interviews', label: 'Lịch' },
  { key: 'more', label: 'Thêm' },
];
