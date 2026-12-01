import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, BriefcaseBusiness, CalendarDays, FileText, Plus, TrendingUp, Compass,
} from 'lucide-react';

export type PrimaryKey = 'dashboard' | 'applications' | 'interviews' | 'resume';

export type PrimaryItem = {
  key: PrimaryKey;
  label: string;
  mobileLabel?: string;
  href: '#dashboard' | '#applications' | '#interviews' | '#f/resume';
  icon: LucideIcon;
  group: 'primary';
  badgeKey?: 'applications' | 'interviews';
};

type DrawerItem = {
  key: 'analytics' | 'roadmap';
  label: string;
  href: '#analytics' | '#roadmap';
  icon: LucideIcon;
  group: 'analysis';
};

type AddItem = { key: 'add'; label: string; icon: LucideIcon; group: 'action' };

export const navigationRegistry: Array<PrimaryItem | DrawerItem | AddItem> = [
  { key: 'dashboard', label: 'Việc cần làm', href: '#dashboard', icon: LayoutDashboard, group: 'primary' },
  { key: 'applications', label: 'Ứng tuyển', href: '#applications', icon: BriefcaseBusiness, group: 'primary', badgeKey: 'applications' },
  { key: 'add', label: 'Thêm mới', icon: Plus, group: 'action' },
  { key: 'resume', label: 'Kho CV', href: '#f/resume', icon: FileText, group: 'primary' },
  { key: 'interviews', label: 'Lịch phỏng vấn', mobileLabel: 'Lịch', href: '#interviews', icon: CalendarDays, group: 'primary', badgeKey: 'interviews' },
  { key: 'analytics', label: 'Phân tích', href: '#analytics', icon: TrendingUp, group: 'analysis' },
  { key: 'roadmap', label: 'Kế hoạch kỹ năng', href: '#roadmap', icon: Compass, group: 'analysis' },
];

export const primaryNavigation = navigationRegistry.filter((item): item is PrimaryItem => item.group === 'primary');
export const drawerNavigation = navigationRegistry.filter((item): item is DrawerItem => item.group === 'analysis');
export const mobileNavigation = navigationRegistry
  .filter((item): item is PrimaryItem | AddItem => item.group === 'primary' || item.group === 'action')
  .map(item => item.group === 'primary' ? { ...item, label: item.mobileLabel ?? item.label } : item);
