import { ChevronLeft, ChevronRight, Wrench } from 'lucide-react';
import { primaryNavigation, accountNavigation } from '../navigation';
import { Logo } from './ui';

type Props = {
  collapsed: boolean;
  onToggle: () => void;
  routePage: string;
  routeId: string;
  accountEmail: string;
  badges: { applications: number; interviews: number };
  onTools: () => void;
  onAccount: () => void;
};

export default function Sidebar({
  collapsed, onToggle, routePage, routeId, accountEmail, badges, onTools, onAccount
}: Props) {
  const hint = (label: string) => (collapsed ? label : undefined);
  const isActive = (href: string) => `#${routePage === 'f' ? `f/${routeId}` : routePage}` === href;

  return (
    <aside className="sidebar" aria-label="Thanh điều hướng" data-rail={collapsed ? 'true' : 'false'}>
      <div className="sidebar-head">
        <Logo />
        <button
          className="sidebar-toggle"
          onClick={onToggle}
          aria-label={collapsed ? 'Ghim thanh điều hướng mở rộng' : 'Thu thanh điều hướng thành biểu tượng'}
          aria-pressed={!collapsed}
          title={collapsed ? 'Ghim mở rộng' : 'Thu gọn'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav aria-label="Điều hướng chính">
        <div className="sidebar-main">
          {primaryNavigation.map(item => {
            const active = isActive(item.href);
            return (
              <a
                key={item.key}
                href={item.href}
                className={`sidebar-link${active ? ' active' : ''}`}
                title={hint(item.label)}
                data-label={item.label}
                aria-current={active ? 'page' : undefined}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
                {item.badgeKey && badges[item.badgeKey] > 0 && <small>{badges[item.badgeKey]}</small>}
              </a>
            );
          })}
        </div>
      </nav>

      <div className="sidebar-account-menu">
        <button className="sidebar-link sidebar-tools" onClick={onTools} title={hint('Công cụ')} data-label="Công cụ" aria-haspopup="dialog">
          <Wrench size={15} /><span>Công cụ</span>
        </button>
        {accountNavigation.map(item => {
          const active = isActive(item.href);
          return (
            <a
              key={item.key}
              href={item.href}
              className={`sidebar-link${active ? ' active' : ''}`}
              title={hint(item.label)}
              data-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <item.icon size={15} />
              <span>{item.label}</span>
            </a>
          );
        })}
      </div>

      <button className="sidebar-account" onClick={onAccount} title={hint('Tài khoản')} data-label="Tài khoản">
        <span className="avatar">{accountEmail ? accountEmail.slice(0, 2).toUpperCase() : 'TK'}</span>
        <span>
          <strong>{accountEmail ? accountEmail.split('@')[0] : 'Tài khoản'}</strong>
          <small>Không gian cá nhân</small>
        </span>
        <ChevronRight size={16} />
      </button>
    </aside>
  );
}
