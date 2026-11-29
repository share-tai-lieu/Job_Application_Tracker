import './Settings.css';
import { useEffect, useState } from 'react';
import {
  BellRing, Crown, Database, Download, FileSpreadsheet, KeyRound, LoaderCircle, LogOut,
  Mail, Monitor, Moon, ShieldCheck, Sun, Trash2, UserCheck, Wand2
} from 'lucide-react';
import { demoMode, downloadApplicationsCsv, repository } from '../data';
import type { ProStatusDTO } from '@jobtrack/contract';
import type { Application } from '../domain';
import { Button } from '../components/ui';
import { applyPreferences, readPreferences, savePreferences, type Preferences } from '../preferences';

type TabId = 'profile' | 'security' | 'notifications' | 'appearance' | 'data' | 'connections';

const tabs: Array<{ id: TabId; label: string; icon: typeof UserCheck }> = [
  { id: 'profile', label: 'Hồ sơ', icon: UserCheck },
  { id: 'security', label: 'Bảo mật', icon: ShieldCheck },
  { id: 'notifications', label: 'Thông báo', icon: BellRing },
  { id: 'appearance', label: 'Giao diện', icon: Monitor },
  { id: 'data', label: 'Dữ liệu', icon: Database },
  { id: 'connections', label: 'Kết nối', icon: KeyRound }
];
const tabFromId = (id: string): TabId => tabs.some(item => item.id === id) ? id as TabId : 'profile';
const tabFromLocation = (): TabId => {
  const id = location.hash.split('/')[1];
  return tabFromId(id === 'advanced' ? 'data' : id);
};

function Toggle({ checked, onChange, label, help, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; help: string; disabled?: boolean }) {
  return (
    <label className={`settings-toggle ${disabled ? 'is-disabled' : ''}`}>
      <span>
        <strong>{label}</strong>
        <small>{help}</small>
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} />
    </label>
  );
}

export default function SettingsView({
  apps, accountEmail, proStatus, initialTab, notify, onProfile, onSecurity, onGrants, onTrash, onUpgrade, onLogout, onResetDemo
}: {
  apps: Application[];
  accountEmail: string;
  proStatus: ProStatusDTO | null;
  initialTab: string;
  notify: (message: string, isError?: boolean) => void;
  onProfile: () => void;
  onSecurity: () => void;
  onGrants: () => void;
  onTrash: () => void;
  onUpgrade: () => void;
  onLogout: () => void;
  onResetDemo: () => void;
}) {
  const [tab, setTab] = useState<TabId>(() => tabFromId(initialTab));
  useEffect(() => {
    const change = () => setTab(tabFromLocation());
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => { setTab(tabFromId(initialTab)); }, [initialTab]);
  const [preferences, setPreferences] = useState<Preferences>(readPreferences);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    applyPreferences(preferences);
  }, [preferences]);

  function updatePreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences(current => {
      const next = { ...current, [key]: value };
      savePreferences(next);
      return next;
    });
  }

  async function exportJson() {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await repository.exportAllData();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `jobtrack-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      notify('Đã tải bản xuất dữ liệu JSON.');
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setExporting(false);
    }
  }

  function exportCsv() {
    if (apps.length === 0) {
      notify('Chưa có hồ sơ nào để xuất CSV.', true);
      return;
    }
    downloadApplicationsCsv(apps, `jobtrack-applications-${new Date().toISOString().slice(0, 10)}.csv`);
    notify(`Đã xuất ${apps.length} hồ sơ ra CSV.`);
  }

  return (
    <section className="settings-view" aria-labelledby="settings-title">
      <div className="page-heading">
        <div>
          <h1 id="settings-title">Cài đặt</h1>
          <p>Tài khoản, bảo mật và dữ liệu của bạn ở một nơi.</p>
        </div>
      </div>

      <nav className="settings-tabs" aria-label="Nhóm cài đặt">
        {tabs.map(item => (
          <a
            key={item.id}
            href={`#settings/${item.id}`}
            className={tab === item.id ? 'active' : ''}
            aria-current={tab === item.id ? 'page' : undefined}
          >
            <item.icon size={16} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>

      {tab === 'profile' && (
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Tài khoản</h2>
              <p>Email dùng để đăng nhập tài khoản.</p>
            </header>
            <dl className="settings-rows">
              <div>
                <dt>Email</dt>
                <dd>{accountEmail || 'Chưa đăng nhập'}</dd>
              </div>
              <div>
                <dt>Gói dịch vụ</dt>
                <dd>{proStatus?.isPro ? `Pro${proStatus.expiresAt ? ` · hết hạn ${new Date(proStatus.expiresAt).toLocaleDateString('vi-VN')}` : ''}` : 'Miễn phí'}</dd>
              </div>
              <div>
                <dt>Hồ sơ ứng tuyển</dt>
                <dd>{apps.length} hồ sơ đang theo dõi</dd>
              </div>
            </dl>
            <div className="settings-actions">
              <Button kind="secondary" onClick={onProfile}><UserCheck size={16} />Hồ sơ ứng viên</Button>
              <Button kind="secondary" onClick={onUpgrade}><Crown size={16} className="text-amber-500" />{proStatus?.isPro ? 'Quản lý gói Pro' : 'Nâng cấp Pro'}</Button>
            </div>
          </section>
        </div>
      )}

      {tab === 'connections' && (
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Kết nối AI & MCP</h2>
              <p>Kết nối trợ lý AI bên ngoài với JobTrack qua Model Context Protocol.</p>
            </header>
            <div className="settings-actions">
              <Button kind="secondary" onClick={onGrants}><KeyRound size={16} />Quản lý kết nối AI & MCP</Button>
            </div>
          </section>
        </div>
      )}

      {tab === 'security' && (
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Đăng nhập & mật khẩu</h2>
              <p>Đổi mật khẩu, đăng xuất mọi thiết bị khác hoặc xoá tài khoản vĩnh viễn.</p>
            </header>
            <div className="settings-actions">
              <Button kind="secondary" onClick={onSecurity}><KeyRound size={16} />Mật khẩu & phiên đăng nhập</Button>
              <Button kind="secondary" onClick={onLogout}><LogOut size={16} />Đăng xuất</Button>
            </div>
            {demoMode && <p className="settings-note">Bạn đang ở chế độ dữ liệu mẫu nên thao tác bảo mật bị tắt.</p>}
          </section>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Nhắc deadline qua email</h2>
              <p>JobTrack có dịch vụ nhắc deadline phía máy chủ; việc gửi phụ thuộc cấu hình vận hành. Trang này hiện không có công tắc tài khoản để bật hoặc tắt dịch vụ đó.</p>
            </header>
            <p className="settings-note"><Mail size={14} />Các lựa chọn ở trang này không thay đổi việc gửi email. JobTrack chưa có email nhắc lịch phỏng vấn, bản tin tuần hoặc thông báo tính năng mới.</p>
          </section>
        </div>
      )}

      {tab === 'appearance' && (
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Mật độ hiển thị</h2>
              <p>Ảnh hưởng tới khoảng cách dòng trong bảng và danh sách hồ sơ.</p>
            </header>
            <div className="settings-choice" role="radiogroup" aria-label="Mật độ hiển thị">
              <label className={preferences.density === 'comfortable' ? 'active' : ''}>
                <input type="radio" name="display-density" value="comfortable" checked={preferences.density === 'comfortable'} onChange={() => updatePreference('density', 'comfortable')} />
                <Sun size={18} />
                <strong>Thoáng</strong>
                <small>Dễ đọc, phù hợp màn hình lớn.</small>
              </label>
              <label className={preferences.density === 'compact' ? 'active' : ''}>
                <input type="radio" name="display-density" value="compact" checked={preferences.density === 'compact'} onChange={() => updatePreference('density', 'compact')} />
                <Moon size={18} />
                <strong>Gọn</strong>
                <small>Hiển thị nhiều hồ sơ hơn trên một màn hình.</small>
              </label>
            </div>
          </section>
          <section className="settings-card">
            <header>
              <h2>Khả năng tiếp cận</h2>
            </header>
            <div className="settings-toggles">
              <Toggle
                label="Tăng độ tương phản"
                help="Viền và chữ đậm hơn cho người nhìn kém."
                checked={preferences.highContrast}
                onChange={next => updatePreference('highContrast', next)}
              />
              <Toggle
                label="Giảm chuyển động"
                help="Tắt hiệu ứng chuyển trang và hoạt ảnh."
                checked={preferences.reduceMotion}
                onChange={next => updatePreference('reduceMotion', next)}
              />
            </div>
          </section>
          <section className="settings-card">
            <header>
              <h2>Thanh điều hướng</h2>
              <p>Thu gọn sidebar thành dải biểu tượng 64px, rê chuột để xem tên tính năng.</p>
            </header>
            <p className="settings-note"><Wand2 size={14} />Dùng nút mũi tên ở đầu sidebar để chuyển đổi. Lựa chọn được ghi nhớ trên trình duyệt này.</p>
          </section>
        </div>
      )}

      {tab === 'data' && (
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Xuất dữ liệu</h2>
              <p>Tải bản dữ liệu ở chế độ hiện tại hoặc xuất danh sách hồ sơ ra CSV.</p>
            </header>
            <div className="settings-actions">
              <Button kind="secondary" disabled={exporting} onClick={() => void exportJson()}>
                {exporting ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}
                {exporting ? 'Đang chuẩn bị…' : 'Xuất JSON đầy đủ'}
              </Button>
              <Button kind="secondary" onClick={exportCsv}><FileSpreadsheet size={16} />Xuất CSV hồ sơ</Button>
            </div>
            <p className="settings-note">{apps.length} hồ sơ sẽ được đưa vào bản xuất.</p>
          </section>
          <section className="settings-card">
            <header>
              <h2>Lưu trữ</h2>
              <p>{demoMode ? 'Dữ liệu mẫu được lưu trên trình duyệt này.' : 'Dữ liệu tài khoản được lưu trên máy chủ JobTrack.'}</p>
            </header>
          </section>
          {demoMode && <section className="settings-card">
            <header>
              <h2>Dữ liệu mẫu</h2>
              <p>Khôi phục sẽ thay các thay đổi trong bản dùng thử bằng dữ liệu mẫu ban đầu.</p>
            </header>
            <div className="settings-actions">
              <Button kind="secondary" onClick={onResetDemo}><Wand2 size={16} />Khôi phục dữ liệu mẫu</Button>
            </div>
          </section>}
          <section className="settings-card">
            <header>
              <h2>Thùng rác</h2>
              <p>Hồ sơ đã xoá được giữ lại để khôi phục hoặc xoá vĩnh viễn.</p>
            </header>
            <div className="settings-actions">
              <Button kind="secondary" onClick={onTrash}><Trash2 size={16} />Mở thùng rác</Button>
            </div>
          </section>
          <section className="settings-card">
            <header>
              <h2>Liên kết đã chia sẻ</h2>
              <p>Kiểm tra trạng thái hoặc thu hồi liên kết Hồ sơ công khai đã tạo trước đây.</p>
            </header>
            <div className="settings-actions">
              <a className="button button-secondary" href="#f/dossier">Liên kết chia sẻ cũ</a>
            </div>
          </section>
          <section className="settings-card settings-danger">
            <header>
              <h2>Xoá tài khoản</h2>
              <p>Xoá vĩnh viễn tài khoản và mọi dữ liệu liên quan. Không thể hoàn tác.</p>
            </header>
            <div className="settings-actions">
              <Button kind="danger" onClick={onSecurity}><Trash2 size={16} />Xoá tài khoản vĩnh viễn</Button>
            </div>
          </section>
        </div>
      )}

    </section>
  );
}
