import { Settings, TrendingUp, Compass, MessageCircle, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { allFeatures, type FeatureKey } from '../features';

const pages: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: '#analytics', label: 'Phân tích', icon: TrendingUp },
  { href: '#roadmap', label: 'Kế hoạch kỹ năng', icon: Compass },
];

export default function MobileDrawer({
  open, onClose, onFeature, onSettings, onChat
}: {
  open: boolean;
  onClose: () => void;
  onFeature: (key: FeatureKey) => void;
  onSettings: () => void;
  onChat: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="mobile-drawer"
      aria-label="Công cụ và tài khoản"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="mobile-drawer-panel">
        <header className="mobile-drawer-head">
          <h2>Công cụ và tài khoản</h2>
          <button className="icon-button" aria-label="Đóng" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="mobile-drawer-body">
          <section>
            <h3>Điều hướng</h3>
            <div className="mobile-drawer-grid mobile-drawer-grid-pages">
              {pages.map(page => (
                <a key={page.href} href={page.href} onClick={onClose}>
                  <page.icon size={20} />
                  <span>{page.label}</span>
                </a>
              ))}
            </div>
          </section>

          <section>
            <h3>Chuẩn bị</h3>
            <div className="mobile-drawer-grid">
              {allFeatures.map(item => (
                <button key={item.key} onClick={() => { onFeature(item.key); onClose(); }}>
                  <item.icon size={20} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </section>

          <button className="mobile-drawer-settings" onClick={() => { onChat(); onClose(); }}>
            <MessageCircle size={16} /> Mở trợ lý JobTrack
          </button>

          <button className="mobile-drawer-settings" onClick={() => { onSettings(); onClose(); }}>
            <Settings size={16} /> Tài khoản &amp; cài đặt
          </button>
        </div>
      </div>
    </dialog>
  );
}
