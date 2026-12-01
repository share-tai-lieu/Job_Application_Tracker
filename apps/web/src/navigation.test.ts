import { describe, expect, it } from 'vitest';
import { BriefcaseBusiness, CalendarDays, Compass, FileText, LayoutDashboard, Plus, TrendingUp } from 'lucide-react';
import { drawerNavigation, mobileNavigation, navigationRegistry, primaryNavigation } from './navigation';

describe('navigation registry', () => {
  it('preserves the four typed primary destinations and badge sources', () => {
    expect(primaryNavigation.map(({ key, label, href, icon, badgeKey, group }) => [key, label, href, icon, badgeKey, group])).toEqual([
      ['dashboard', 'Việc cần làm', '#dashboard', LayoutDashboard, undefined, 'primary'],
      ['applications', 'Ứng tuyển', '#applications', BriefcaseBusiness, 'applications', 'primary'],
      ['resume', 'Kho CV', '#f/resume', FileText, undefined, 'primary'],
      ['interviews', 'Lịch phỏng vấn', '#interviews', CalendarDays, 'interviews', 'primary'],
    ]);
  });

  it('derives five mobile targets with the add action in the center', () => {
    expect(mobileNavigation.map(({ key, label }) => [key, label])).toEqual([
      ['dashboard', 'Việc cần làm'], ['applications', 'Ứng tuyển'], ['add', 'Thêm mới'], ['resume', 'Kho CV'], ['interviews', 'Lịch'],
    ]);
    expect(mobileNavigation[2]).toMatchObject({ key: 'add', group: 'action', icon: Plus });
    expect(mobileNavigation.filter(item => item.group === 'primary').map(item => item.href)).toEqual(primaryNavigation.map(item => item.href));
  });

  it('keeps the existing drawer destinations and unique registry identities', () => {
    expect(drawerNavigation.map(({ href, label, icon, group }) => [href, label, icon, group])).toEqual([
      ['#analytics', 'Phân tích', TrendingUp, 'analysis'], ['#roadmap', 'Kế hoạch kỹ năng', Compass, 'analysis'],
    ]);
    expect(new Set(navigationRegistry.map(item => item.key)).size).toBe(navigationRegistry.length);
    expect(navigationRegistry.filter(item => item.group === 'primary')).toEqual(primaryNavigation);
    expect(navigationRegistry.filter(item => item.group === 'analysis')).toEqual(drawerNavigation);
  });
});
