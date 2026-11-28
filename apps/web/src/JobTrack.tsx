import { Suspense, useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, Check, CircleAlert, LayoutDashboard, LoaderCircle, Menu, Plus, Settings, Trash2, X, CalendarDays, Crown, TrendingUp, Compass } from 'lucide-react';
import { demoMode, repository, proRepository } from './data';
import { canTransition, requiresReapplyConfirmation, type ProStatusDTO } from '@jobtrack/contract';
import { ApiError } from './transport';
import { duplicate, type Application, type Interview, type Status } from './domain';
import { Button, Dialog, Empty, Logo } from './components/ui';
import { ApplicationForm, InterviewForm } from './components/forms';
import Dashboard from './views/Dashboard';
import Applications, { initialFilters } from './views/Applications';
import Detail from './views/Detail';
import Auth from './views/Auth';
import PasswordRecovery from './views/PasswordRecovery';
import InterviewsView from './views/InterviewsView';
import { AnalyticsView } from './views/AnalyticsView';
import { CareerRoadmapView } from './views/CareerRoadmapView';
import QuickAction from './components/QuickAction';
import ImportLinkModal from './components/ImportLinkModal';
import ChatWidget from './components/ChatWidget';
import AiGrantsModal from './components/AiGrantsModal';
import CandidateProfileModal from './components/CandidateProfileModal';
import PublicDossier from './views/PublicDossier';
import FeaturePage, { ExtraPage, extraPages } from './views/FeaturePage';
import { AnalyticsWorkspace } from './views/AnalyticsWorkspace';
import AccountPage from './views/AccountPage';
import PasswordSecurityModal from './components/PasswordSecurityModal';
import Sidebar from './components/Sidebar';
import MobileDrawer from './components/MobileDrawer';
import SettingsView from './views/SettingsView';
import { featureFromHash, featureTitles, type FeatureKey } from './features';
import { applyPreferences, readPreferences } from './preferences';

function readRoute() {
  const hashWithoutPound = location.hash.slice(1);
  const queryStart = hashWithoutPound.indexOf('?');
  const pathPart = queryStart === -1 ? hashWithoutPound : hashWithoutPound.slice(0, queryStart);
  const queryString = queryStart === -1 ? '' : hashWithoutPound.slice(queryStart + 1);
  const queryParams = new URLSearchParams(queryString);

  const [page, id, tab] = pathPart.split('/');
  const rawPage = page || (demoMode ? 'dashboard' : 'auth');
  const authError = queryParams.get('error') || '';
  const appId = queryParams.get('appId') || '';

  return {
    page: rawPage,
    id: id || '',
    appId,
    authError,
    tab: tab === 'interviews' ? 'interviews' as const : tab === 'ai' ? 'ai' as const : 'info' as const
  };
}

function readResetToken(): { active: boolean; token: string | null } {
  const hash = location.hash.slice(1);
  if (hash === 'forgot-password') return { active: true, token: null };
  if (!hash.startsWith('reset-password')) return { active: false, token: null };
  const queryStart = hash.indexOf('?');
  if (queryStart === -1) return { active: true, token: null };
  const params = new URLSearchParams(hash.slice(queryStart + 1));
  return { active: true, token: params.get('token') };
}

export default function JobTrack() {
  const [route, setRoute] = useState(readRoute);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      if (typeof localStorage === 'undefined') return true;
      const stored = localStorage.getItem('jobtrack.sidebar.pinned');
      if (stored !== null) return stored !== '1';
      return true;
    } catch {
      return true;
    }
  });
  const toggleSidebar = () => {
    setSidebarCollapsed(current => {
      const next = !current;
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem('jobtrack.sidebar.pinned', next ? '0' : '1');
      } catch {
      }
      return next;
    });
  };
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [authState, setAuthState] = useState<'bootstrapping' | 'authenticated' | 'unauthenticated' | 'error' | 'expired'>('bootstrapping');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [filters, setFilters] = useState(initialFilters);
  const [form, setForm] = useState<'new' | 'edit' | null>(null);
  const [interview, setInterview] = useState<Interview | null | undefined>(undefined);
  const [deletion, setDeletion] = useState<{ app: Application; round?: Interview } | null>(null);
  const [accountEmail, setAccountEmail] = useState('');
  const [actionApp, setActionApp] = useState<Application | null>(null);
  const [reset, setReset] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [grantsModal, setGrantsModal] = useState(false);
  const [passwordModal, setPasswordModal] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [proStatus, setProStatus] = useState<ProStatusDTO | null>(null);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const request = useRef(0);
  const featureHasOrigin = useRef(history.state?.jobtrackFeatureOrigin === true);
  const headingRef = useRef<HTMLElement>(null);
  const selected = apps.find(app => app.id === route.id);
  const isApplications = ['applications', 'application'].includes(route.page);
  const notify = (message: string, isError = false) => setToast({ message, error: isError });
  const navigate = (hash: string) => { location.hash = hash; };

  const backFromFeature = () => {
    if (featureHasOrigin.current) history.back();
    else navigate('dashboard');
  };
  const openFeature = (key: FeatureKey) => navigate(`f/${key}`);
  const open = (app: Application, targetTab?: 'info' | 'interviews' | 'ai' | boolean) => navigate(`application/${app.id}${targetTab === 'interviews' || targetTab === true ? '/interviews' : targetTab === 'ai' ? '/ai' : ''}`);

  async function refresh() {
    const id = ++request.current;
    proRepository.getStatus().then(setProStatus).catch(() => {});
    try { const result = await repository.list(); if (id === request.current) { setApps(result); setError(''); } }
    catch (err) { if (id === request.current) { if (!demoMode && err instanceof ApiError && err.status === 401) { setApps([]); setAuthState('unauthenticated'); navigate('auth'); } else setError((err as Error).message); } }
    finally { if (id === request.current) setLoading(false); }
  }

  async function bootstrap() {
    setLoading(true);
    setError('');
    if (readRoute().page === 'dossier') {
      setAuthState('authenticated');
      setLoading(false);
      return;
    }
    if (demoMode) {
      setAuthState('authenticated');
      void refresh();
      return;
    }
    try {
      const user = await repository.me();
      setCurrentUserId(user.id);
      setAccountEmail(user.email);
      setAuthState('authenticated');
      if (readRoute().page === 'auth') navigate('dashboard');
      void refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthState('unauthenticated');
        setCurrentUserId(null);
        setApps([]);
        navigate('auth');
      } else {
        setAuthState('error');
        setError((err as Error).message || 'Không thể kết nối máy chủ.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    applyPreferences(readPreferences());
  }, []);

  useEffect(() => {
    if (readRoute().page === 'f' && typeof history.state?.jobtrackFeatureOrigin !== 'boolean') {
      history.replaceState({ ...history.state, jobtrackFeatureOrigin: false }, '');
    }
    void bootstrap();
    const change = () => {
      const next = readRoute();
      if (next.page === 'f' && typeof history.state?.jobtrackFeatureOrigin !== 'boolean') {
        history.replaceState({ ...history.state, jobtrackFeatureOrigin: true }, '');
      }
      featureHasOrigin.current = next.page === 'f' && history.state?.jobtrackFeatureOrigin === true;
      setRoute(next);
    };
    const storage = (event: StorageEvent) => { if (demoMode && event.key === 'jobtrack.design.v1') void refresh(); };
    const expired = () => {
      if (form !== null || interview !== undefined || actionApp !== null) {
        setAuthState('expired');
        notify('Phiên làm việc đã hết hạn. Đăng nhập lại để tiếp tục lưu bản nháp.', true);
      } else {
        request.current++;
        setApps([]);
        setAccountEmail('');
        setCurrentUserId(null);
        setForm(null);
        setInterview(undefined);
        setDeletion(null);
        setActionApp(null);
        setError('');
        setLoading(false);
        setAuthState('unauthenticated');
        navigate('auth');
        notify('Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục.', true);
      }
    };
    window.addEventListener('hashchange', change); window.addEventListener('storage', storage); window.addEventListener('jobtrack:session-expired', expired);
    return () => { request.current++; window.removeEventListener('hashchange', change); window.removeEventListener('storage', storage); window.removeEventListener('jobtrack:session-expired', expired); };
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (route.page !== 'f' || !featureFromHash(route.id)) headingRef.current?.focus({ preventScroll: true });
    document.title = `${route.page === 'dashboard' ? 'Tổng quan' : route.page === 'analytics' ? route.id === 'skills' ? 'Kế hoạch kỹ năng' : 'Phân tích & Hiệu suất' : route.page === 'roadmap' ? 'Kế hoạch kỹ năng' : route.page === 'interviews' ? 'Lịch phỏng vấn' : route.page === 'settings' ? 'Cài đặt' : route.page === 'account' ? 'Tài khoản' : route.page === 'f' ? (extraPages[route.id] ?? featureTitles[featureFromHash(route.id) ?? 'contacts']) : route.page === 'auth' ? 'Đăng nhập' : selected?.position || 'Hồ sơ ứng tuyển'} · JobTrack`;
  }, [route.page, route.id, selected?.position]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 6000); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible' && authState === 'authenticated' && !busy) {
        void refresh();
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [authState, busy]);

  useEffect(() => {
    if (demoMode || authState !== 'authenticated') return;
    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events', { withCredentials: true });
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && data.type === 'MUTATION') {
            void refresh();
            const act = String(data.action || '').toLowerCase();
            const actionStr = act === 'create' ? 'thêm mới' : act === 'update' ? 'cập nhật' : act === 'restore' ? 'khôi phục' : 'xóa';
            notify(`Đã đồng bộ thao tác ${actionStr} từ AI / MCP.`);
          }
        } catch {}
      };
    } catch {}
    return () => {
      es?.close();
    };
  }, [authState]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as unknown as { __JOBTRACK_VIEW_STATE__?: unknown }).__JOBTRACK_VIEW_STATE__ = {
        page: route.page,
        selectedId: route.id || null,
        activeTab: route.tab,
        totalApplications: apps.length,
        activeFilters: filters,
        timestamp: new Date().toISOString()
      };
    }
  }, [route, apps.length, filters]);

  async function saved(id: string) { setForm(null); await refresh(); navigate(`application/${id}`); notify('Đã lưu hồ sơ.'); }
  async function changeStatus(status: Status) {
    if (!selected || busy) return;
    if (!canTransition(selected.status, status)) return;
    const confirmReapply = requiresReapplyConfirmation(selected.status, status);
    if (confirmReapply && !window.confirm('Ứng tuyển lại hồ sơ này? Lịch sử ứng tuyển trước sẽ được giữ lại.')) return;
    const conflict = duplicate(apps, selected, selected.id);
    if (!['Rejected', 'Withdrawn'].includes(status) && conflict && !['Rejected', 'Withdrawn'].includes(conflict.status)) { notify('Tin tuyển dụng này đã có một hồ sơ đang hoạt động.', true); return; }
    setBusy(true);
    try { await repository.save({ ...selected, status }, selected.id, { version: selected.version, confirmReapply }); await refresh(); notify('Đã cập nhật trạng thái.'); }
    catch (error) {
      if (error instanceof ApiError && error.status === 401) window.dispatchEvent(new Event('jobtrack:session-expired'));
      else if (error instanceof ApiError && error.status === 412) {
        await refresh();
        notify('Hồ sơ đã được cập nhật ở nơi khác. Đã tải bản mới nhất, vui lòng chọn lại trạng thái.', true);
      } else if (error instanceof ApiError && error.status === 404) {
        notify('Hồ sơ đã bị xóa trên hệ thống.', true);
        navigate('applications');
      } else notify((error as Error).message, true);
    }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!deletion) return;
    setBusy(true);
    try {
      if (deletion.round) await repository.removeInterview(deletion.app.id, deletion.round.id, deletion.app.version); else await repository.moveToTrash(deletion.app.id, deletion.app.version);
      if (!deletion.round) navigate('applications');
      setDeletion(null); await refresh(); notify(deletion.round ? 'Đã xóa vòng phỏng vấn.' : 'Đã chuyển hồ sơ vào thùng rác.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        window.dispatchEvent(new Event('jobtrack:session-expired'));
      } else if (error instanceof ApiError && error.status === 412) {
        try {
          const latestApps = await repository.list();
          const latestApp = latestApps.find(a => a.id === deletion.app.id);
          if (!latestApp) {
            setDeletion(null);
            notify('Hồ sơ đã bị xóa ở nơi khác.');
            navigate('applications');
          } else {
            setDeletion({ app: latestApp, round: deletion.round });
            notify('Hồ sơ đã thay đổi ở nơi khác. Kiểm tra lại nội dung trước khi xác nhận xóa.', true);
          }
        } catch {
          notify((error as Error).message, true);
        }
      } else if (error instanceof ApiError && error.status === 404) {
        setDeletion(null);
        notify('Hồ sơ không còn tồn tại trên hệ thống.');
        navigate('applications');
      } else {
        notify((error as Error).message, true);
      }
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    try { await repository.logout(); request.current++; setApps([]); setAccountEmail(''); setCurrentUserId(null); setAuthState('unauthenticated'); navigate('auth'); }
    catch (error) { notify((error as Error).message, true); }
  }

  function handleLoginSuccess(user?: { id: string; email: string }) {
    if (user) {
      if (currentUserId && user.id !== currentUserId) {
        setForm(null);
        setInterview(undefined);
        setActionApp(null);
        notify('Đã chuyển tài khoản. Bản nháp của tài khoản trước đã bị hủy để bảo mật.');
      }
      setCurrentUserId(user.id);
      setAccountEmail(user.email);
    }
    setAuthState('authenticated');
    void refresh();
    navigate('dashboard');
  }

  const upcomingInterviewsCount = apps.flatMap(a => a.interviews || []).filter(i => i.status === 'Scheduled' && Date.parse(i.at) >= Date.now()).length;


  const mobileNavigation = <><a href="#dashboard" className={route.page === 'dashboard' ? 'active' : ''} aria-current={route.page === 'dashboard' ? 'page' : undefined}><LayoutDashboard size={21} /><span>Tổng quan</span></a><a href="#applications" className={isApplications ? 'active' : ''} aria-current={isApplications ? 'page' : undefined}><BriefcaseBusiness size={21} /><span>Ứng tuyển</span>{apps.length > 0 && <small>{apps.length}</small>}</a><button onClick={() => setForm('new')}><Plus size={21} /><span>Thêm mới</span></button><a href="#interviews" className={route.page === 'interviews' ? 'active' : ''} aria-current={route.page === 'interviews' ? 'page' : undefined}><CalendarDays size={21} /><span>Lịch</span>{upcomingInterviewsCount > 0 && <small>{upcomingInterviewsCount}</small>}</a><button onClick={() => setDrawer(true)} aria-expanded={drawer} aria-haspopup="dialog"><Menu size={21} /><span>Thêm</span></button></>;

  const recovery = readResetToken();
  if (route.page === 'dossier' && route.id) {

  return <div className="jobtrack"><PublicDossier token={route.id} /></div>;
  }
  return <div className="jobtrack"><a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); headingRef.current?.focus(); }}>Đến nội dung chính</a>{recovery.active ? <PasswordRecovery token={recovery.token || undefined} onDone={() => { location.hash = 'auth'; setRoute(readRoute()); }} /> : route.page === 'auth' || authState === 'unauthenticated' ? <Auth onEnter={user => handleLoginSuccess(user)} errorCode={route.authError} onForgot={() => { location.hash = 'forgot-password'; setRoute(readRoute()); }} /> : <div className={`app-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
    <Sidebar
      collapsed={sidebarCollapsed}
      onToggle={toggleSidebar}
      routePage={route.page}
      routeId={route.id ?? ''}
      accountEmail={accountEmail}
      isPro={Boolean(proStatus?.isPro)}
      badges={{ applications: apps.length, interviews: upcomingInterviewsCount }}
      onNavigate={navigate}
      onAccount={() => navigate('account')}
    />
    <div className="workspace"><header className="topbar"><div className="mobile-brand"><Logo /></div><div className="breadcrumb"><span>Không gian cá nhân</span><span>/</span><strong>{route.page === 'dashboard' ? 'Tổng quan' : route.page === 'analytics' ? route.id === 'skills' ? 'Kế hoạch kỹ năng' : 'Phân tích & Hiệu suất' : route.page === 'roadmap' ? 'Kế hoạch kỹ năng' : route.page === 'interviews' ? 'Lịch phỏng vấn' : route.page === 'settings' ? 'Cài đặt' : route.page === 'account' ? 'Tài khoản' : route.page === 'f' ? (extraPages[route.id] ?? featureTitles[featureFromHash(route.id) ?? 'contacts']) : 'Hồ sơ ứng tuyển'}</strong></div><div className="topbar-account">{proStatus?.isPro ? <span className="pro-pill-badge" onClick={() => navigate('f/pro')} style={{ cursor: 'pointer', marginRight: '8px' }}><Crown size={12} />PRO</span> : <button className="pro-upgrade-nav-btn" onClick={() => navigate('f/pro')} style={{ marginRight: '8px' }}><Crown size={14} />Nâng cấp Pro</button>}{demoMode && <span className="demo-label"><span />Dữ liệu mẫu</span>}<button className="avatar" aria-label="Mở tài khoản" onClick={() => navigate('account')}>{demoMode ? 'NT' : 'TK'}</button></div></header>
    <main id="main-content" ref={headingRef} tabIndex={-1} aria-busy={loading || busy}>{loading ? <div className="loading-state" role="status"><LoaderCircle className="spin" size={24} /><p>Đang tải hồ sơ…</p><div className="skeleton-grid"><span /><span /><span /></div></div> : authState === 'error' ? <Empty title="Chưa kết nối được máy chủ" action={<div className="empty-actions"><Button onClick={() => void bootstrap()}>Thử lại</Button></div>}>{error}</Empty> : error ? <Empty title="Chưa tải được hồ sơ" action={<div className="empty-actions"><Button onClick={() => { setLoading(true); void refresh(); }}>Thử lại</Button>{demoMode ? <Button kind="secondary" onClick={() => setReset(true)}>Khôi phục dữ liệu mẫu</Button> : <Button kind="secondary" onClick={() => navigate('auth')}>Đăng nhập lại</Button>}</div>}>{error}</Empty> : route.page === 'dashboard' ? <Dashboard apps={apps} onAction={setActionApp} onOpen={open} onAdd={() => setForm('new')} onList={() => navigate('applications')} onImport={() => setImportModal(true)} /> : route.page === 'analytics' || route.page === 'roadmap' ? <AnalyticsWorkspace skills={route.page === 'roadmap' || route.id === 'skills'} apps={apps} onOpen={open} notify={notify} /> : route.page === 'interviews' ? <InterviewsView apps={apps} onOpen={open} notify={notify} /> : route.page === 'settings' ? <SettingsView apps={apps} accountEmail={accountEmail} proStatus={proStatus} notify={notify} onProfile={() => setProfileModal(true)} onSecurity={() => setPasswordModal(true)} onGrants={() => setGrantsModal(true)} onTrash={() => navigate('f/trash')} onUpgrade={() => navigate('f/pro')} onResumes={() => navigate('f/resume')} /> : route.page === 'account' ? <AccountPage demoMode={demoMode} accountEmail={accountEmail} isPro={Boolean(proStatus?.isPro)} onSettings={() => navigate('settings')} onUpgrade={() => navigate('f/pro')} onResume={() => navigate('f/resume')} onProfile={() => setProfileModal(true)} onGrants={() => setGrantsModal(true)} onPassword={() => setPasswordModal(true)} onResetDemo={() => setReset(true)} onLogout={() => void logout()} /> : route.page === 'f' && extraPages[route.id] ? <ExtraPage page={route.id} proStatus={proStatus} notify={notify} onBack={backFromFeature} onRefresh={() => void refresh()} /> : route.page === 'f' && featureFromHash(route.id) ? <FeaturePage key={`${route.id}:${route.appId}`} featureKey={featureFromHash(route.id)!} apps={apps} initialApplicationId={route.appId} proStatus={proStatus} notify={notify} onBack={backFromFeature} onRefresh={() => void refresh()} /> : route.page === 'applications' ? <Applications apps={apps} filters={filters} onFilters={setFilters} onOpen={open} onAdd={() => setForm('new')} onImport={() => setImportModal(true)} onDecisionMatrix={() => openFeature('decision')} onRefresh={refresh} notify={notify} /> : route.page === 'application' && selected ? <Detail app={selected} allOffers={apps.filter(a => a.status === 'Offer')} tab={route.tab} busy={busy} onTab={tab => open(selected, tab)} onBack={() => navigate('applications')} onEdit={() => setForm('edit')} onAction={() => setActionApp(selected)} onInterview={round => setInterview(round || null)} onDelete={() => setDeletion({ app: selected })} onDeleteInterview={round => setDeletion({ app: selected, round })} onStatus={status => void changeStatus(status)} notify={notify} /> : <Empty title="Không tìm thấy hồ sơ" action={<Button onClick={() => navigate('applications')}>Về danh sách</Button>}>Hồ sơ có thể đã bị xóa hoặc đường dẫn chưa đúng.</Empty>}<footer className="workspace-footer"><span>JobTrack<span className="footer-dot" />Mỗi cơ hội, một bước tiến.</span>{demoMode && <span>Dữ liệu mẫu · lưu trên trình duyệt này</span>}</footer></main></div>
    <nav className="bottom-nav" aria-label="Điều hướng mobile">{mobileNavigation}</nav>
  </div>}
  {actionApp && <QuickAction app={actionApp} onClose={() => setActionApp(null)} onSaved={() => { setActionApp(null); void refresh(); notify('Đã cập nhật bước tiếp theo.'); }} />}
  {form && <ApplicationForm app={form === 'edit' ? selected : undefined} apps={apps} onClose={() => setForm(null)} onSaved={id => void saved(id)} onOpenExisting={id => { setForm(null); navigate(`application/${id}`); }} onReload={() => { setForm(null); void refresh(); notify('Đã tải bản mới nhất.'); }} />}
  {interview !== undefined && selected && <InterviewForm app={selected} interview={interview || undefined} onClose={() => setInterview(undefined)} onSaved={() => { setInterview(undefined); void refresh(); notify('Đã lưu lịch phỏng vấn.'); }} />}
  {deletion && <Dialog title={deletion.round ? 'Xóa vòng phỏng vấn?' : 'Chuyển vào thùng rác?'} onClose={() => setDeletion(null)} busy={busy}><div className="dialog-body"><span className="delete-icon"><Trash2 size={27} /></span><h3>{deletion.round?.title || deletion.app.position}</h3><p className="delete-description">{deletion.round ? 'Chỉ xóa vòng phỏng vấn này. Hồ sơ ứng tuyển vẫn được giữ lại.' : `Chuyển hồ sơ tại ${deletion.app.company} và ${deletion.app.interviews.length} vòng phỏng vấn liên quan vào thùng rác.`}</p><p className={deletion.round ? 'danger-text' : 'muted-text'}>{deletion.round ? 'Không thể khôi phục sau khi xóa.' : 'Bạn có thể khôi phục lại bất kỳ lúc nào từ Thùng rác.'}</p></div><footer className="dialog-actions"><Button kind="secondary" disabled={busy} onClick={() => setDeletion(null)}>Giữ lại</Button><Button kind={deletion.round ? 'danger' : 'primary'} disabled={busy} onClick={() => void remove()}>{busy ? 'Đang chuyển…' : deletion.round ? 'Xóa phỏng vấn' : 'Bỏ vào thùng rác'}</Button></footer></Dialog>}
  {passwordModal && <PasswordSecurityModal onClose={() => setPasswordModal(false)} notify={notify} onAccountDeleted={() => { setPasswordModal(false); setApps([]); setAccountEmail(''); setCurrentUserId(null); setAuthState('unauthenticated'); navigate('auth'); }} />}
  {importModal && <ImportLinkModal apps={apps} onClose={() => setImportModal(false)} onSaved={id => void saved(id)} onOpenExisting={id => { setImportModal(false); navigate(`application/${id}`); }} />}
  {grantsModal && <AiGrantsModal onClose={() => setGrantsModal(false)} />}
  {profileModal && <CandidateProfileModal onClose={() => setProfileModal(false)} onSaved={p => { setProfileModal(false); notify(`Đã lưu hồ sơ ứng viên: ${p.fullName}`); }} />}
      
  {authState === 'authenticated' && <ChatWidget onRefreshApps={() => void refresh()} onNavigate={navigate} />}
  <MobileDrawer open={drawer} onClose={() => setDrawer(false)} onFeature={openFeature} onSettings={() => { navigate('settings'); }} />
  {reset && <Dialog title="Khôi phục dữ liệu mẫu?" busy={busy} onClose={() => setReset(false)}><div className="dialog-body"><p>Các thay đổi trong bản dùng thử này sẽ được thay bằng dữ liệu mẫu ban đầu. Không thể hoàn tác.</p></div><footer className="dialog-actions"><Button kind="secondary" disabled={busy} onClick={() => setReset(false)}>Hủy</Button><Button disabled={busy} onClick={async () => { setBusy(true); try { await repository.reset(); setReset(false); await refresh(); navigate('dashboard'); notify('Đã khôi phục dữ liệu mẫu.'); } catch (error) { notify((error as Error).message, true); } finally { setBusy(false); } }}>Khôi phục</Button></footer></Dialog>}
  {authState === 'expired' && (
    <Dialog title="Xác thực lại phiên làm việc" onClose={() => {}} busy={busy}>
      <div className="dialog-body">
        <div className="notice notice-conflict" role="alert">
          <div>
            <h3>Phiên làm việc đã hết hạn</h3>
            <p>Đăng nhập lại để tiếp tục lưu bản nháp mà không bị mất dữ liệu đang nhập.</p>
          </div>
        </div>
        <Auth
          onEnter={async user => {
            if (!user) {
              try { user = await repository.me(); } catch { return; }
            }
            if (currentUserId && user.id !== currentUserId) {
              setCurrentUserId(user.id);
              setAccountEmail(user.email);
              setAuthState('authenticated');
              setForm(null);
              setInterview(undefined);
              setActionApp(null);
              void refresh();
              notify('Đã đăng nhập tài khoản khác. Bản nháp trước đó đã bị hủy để bảo mật.', true);
            } else {
              setCurrentUserId(user.id);
              setAccountEmail(user.email);
              setAuthState('authenticated');
              notify('Phiên đã được khôi phục. Bạn có thể tiếp tục lưu.');
            }
          }}
        />
      </div>
    </Dialog>
  )}
  {toast && <div className={`toast ${toast.error ? 'toast-error' : ''}`} role={toast.error ? 'alert' : 'status'}>{toast.error ? <CircleAlert size={18} /> : <Check size={18} />}<span>{toast.message}</span><button aria-label="Đóng thông báo" className="icon-button" onClick={() => setToast(null)}><X size={16} /></button></div>}
  </div>;
}
