import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Check, CircleAlert, LoaderCircle, Settings, Trash2, X, TrendingUp, Compass } from 'lucide-react';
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
import InterviewsView, { type CalendarViewState } from './views/InterviewsView';
import CoachPage from './views/CoachPage';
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
import PasswordSecurityModal from './components/PasswordSecurityModal';
import Sidebar from './components/Sidebar';
import MobileDrawer from './components/MobileDrawer';
import SettingsView from './views/SettingsView';
import { featureFromHash, featureTitles, type FeatureKey } from './features';
import { mobileNavigation as mobileNavigationItems } from './navigation';
import { applyPreferences, readPreferences } from './preferences';
import type { OfferPanel } from './components/OfferEvaluationModal';

const OfferPage = lazy(() => import('./views/OfferPage'));
const TailorPage = lazy(() => import('./views/TailorPage'));
const FollowUpPage = lazy(() => import('./views/FollowUpPage'));
import type { FollowUpPanel } from './components/FollowUpSequencerModal';
import type { TailorPanel } from './components/ResumeTailorModal';

type CoachReturnContext = { hash: '#interviews'; scroll: number; interviewId: string; viewState: CalendarViewState };
type DetailReturnContext = { hash: string; scroll: number; appId: string; tool: 'company' | 'contacts' | 'offer' | 'tailor' | 'follow-up' | 'resumeOptimizer' };

function readDetailReturn(): DetailReturnContext | null {
  const value = history.state?.jobtrackDetailReturn;
  if (!value || typeof value.hash !== 'string' || !/^#application\/[A-Za-z0-9_-]+(?:\/(?:interviews|ai))?$/.test(value.hash) || !Number.isFinite(value.scroll) || value.scroll < 0 || value.scroll > 1000000 || typeof value.appId !== 'string' || !['company', 'contacts', 'offer', 'tailor', 'follow-up', 'resumeOptimizer'].includes(value.tool)) return null;
  if (value.hash.split('/')[1] !== value.appId) return null;
  return { hash: value.hash, scroll: value.scroll, appId: value.appId, tool: value.tool };
}

function readCoachReturn(): CoachReturnContext | null {
  const value = history.state?.jobtrackCoachReturn;
  if (!value || value.hash !== '#interviews' || !Number.isFinite(value.scroll) || value.scroll < 0 || value.scroll > 1000000 || typeof value.interviewId !== 'string' || value.interviewId.length > 200) return null;
  const state = value.viewState;
  if (!state || !['all', 'upcoming', 'today', 'overdue', 'completed'].includes(state.statusFilter) || !['all', 'Online', 'On-site', 'Phone', 'Other'].includes(state.formatFilter)) return null;
  const prepChecks = Object.fromEntries(Object.entries(state.prepChecks || {}).filter(([key, checked]) => key.length <= 220 && typeof checked === 'boolean')) as Record<string, boolean>;
  return { hash: '#interviews', scroll: value.scroll, interviewId: value.interviewId, viewState: { statusFilter: state.statusFilter, formatFilter: state.formatFilter, prepChecks } };
}

function readRoute() {
  const hashWithoutPound = location.hash.slice(1);
  const queryStart = hashWithoutPound.indexOf('?');
  const pathPart = queryStart === -1 ? hashWithoutPound : hashWithoutPound.slice(0, queryStart);
  const queryString = queryStart === -1 ? '' : hashWithoutPound.slice(queryStart + 1);
  const queryParams = new URLSearchParams(queryString);

  const [page, id, tab] = pathPart.split('/');
  const rawPage = page || (demoMode ? 'dashboard' : 'auth');
  const normalizedPage = rawPage === 'account' ? 'settings' : rawPage;
  const normalizedId = rawPage === 'account' ? 'profile' : rawPage === 'settings' && id === 'advanced' ? 'data' : id || '';
  const authError = queryParams.get('error') || '';
  const appId = queryParams.get('appId') || '';
  const rawPanel = queryParams.get('panel');
  const offerPanel: OfferPanel = rawPanel === 'factors' || rawPanel === 'compare' || rawPanel === 'negotiate' ? rawPanel : 'breakdown';

  return {
    page: normalizedPage,
    id: normalizedId,
    appId,
    offerPanel,
    tailorPanel: (rawPanel === 'tailored' || rawPanel === 'keywords' ? rawPanel : 'diff') as TailorPanel,
    followUpPanel: (rawPanel === 'history' ? 'history' : 'draft') as FollowUpPanel,
    resumeId: queryParams.get('resumeId') || '',
    interviewId: queryParams.get('interviewId') || '',
    coachSelection: new URLSearchParams({ category: queryParams.get('category') || '', questionId: queryParams.get('questionId') || '' }).toString(),
    coachApplicationScope: queryParams.get('scope') === 'application',
    authError,
    tab: tab === 'interviews' ? 'interviews' as const : tab === 'ai' ? 'ai' as const : 'info' as const
  };
}

function legacySettingsTarget(hash: string): string | null {
  const queryStart = hash.indexOf('?');
  const path = hash.slice(1, queryStart === -1 ? undefined : queryStart);
  const query = queryStart === -1 ? '' : hash.slice(queryStart);
  if (path === 'account') return `#settings/profile${query}`;
  if (path === 'settings/advanced') return `#settings/data${query}`;
  return null;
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
  const [refreshError, setRefreshError] = useState('');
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
  const [chatOpen, setChatOpen] = useState(false);
  const chatReturnFocus = useRef<HTMLElement | null>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const routeGuard = useRef<(() => boolean) | null>(null);
  const hasOpenDraft = useRef(false);
  hasOpenDraft.current = form !== null || interview !== undefined || actionApp !== null;
  const historyPosition = useRef<number>(history.state?.jobtrackPosition ?? 0);
  const returning = useRef(false);
  const coachOrigin = useRef<CoachReturnContext | null>(readCoachReturn());
  const detailOrigin = useRef<DetailReturnContext | null>(readDetailReturn());
  const [calendarState, setCalendarState] = useState<CalendarViewState>(() => readCoachReturn()?.viewState ?? { statusFilter: 'all', formatFilter: 'all', prepChecks: {} });
  const registerRouteGuard = useRef((guard: (() => boolean) | null) => { routeGuard.current = guard; }).current;
  const featureHasOrigin = useRef(history.state?.jobtrackFeatureOrigin === true);
  const headingRef = useRef<HTMLElement>(null);
  const selected = apps.find(app => app.id === route.id);
  const isApplications = ['applications', 'application'].includes(route.page);
  const notify = (message: string, isError = false) => setToast({ message, error: isError });
  const navigate = (hash: string) => { location.hash = hash; };
  const openApplicationNextAction = (applicationId: string) => {
    const app = apps.find(item => item.id === applicationId);
    if (!app) {
      notify('Không tìm thấy hồ sơ ứng tuyển. Chọn hồ sơ khác để đặt bước tiếp theo.', true);
      return;
    }
    setActionApp(app);
  };
  const openChat = () => {
    chatReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setChatOpen(true);
  };
  const closeChat = () => {
    setChatOpen(false);
    window.requestAnimationFrame(() => {
      const trigger = chatReturnFocus.current;
      const dialog = trigger?.closest('dialog');
      if (trigger?.isConnected && (!dialog || dialog.open)) trigger.focus();
      else avatarButtonRef.current?.focus();
    });
  };

  const backFromFeature = () => {
    if (featureHasOrigin.current) history.back();
    else navigate(route.id === 'coach' ? route.coachApplicationScope && route.appId ? `application/${encodeURIComponent(route.appId)}/ai` : 'interviews' : route.appId && ['company', 'contacts', 'offer', 'tailor', 'follow-up', 'resumeOptimizer'].includes(route.id) ? apps.some(app => app.id === route.appId) ? `application/${encodeURIComponent(route.appId)}` : 'applications' : ['offer', 'tailor', 'follow-up'].includes(route.id) ? 'applications' : 'dashboard');
  };
  const openDetailTool = (tool: 'company' | 'contacts' | 'offer' | 'tailor' | 'follow-up' | 'resumeOptimizer') => {
    if (!selected) return;
    detailOrigin.current = { hash: location.hash, scroll: window.scrollY, appId: selected.id, tool };
    history.replaceState({ ...history.state, jobtrackDetailReturn: detailOrigin.current }, '');
    const params = new URLSearchParams({ appId: selected.id });
    if (tool === 'offer') params.set('panel', 'breakdown');
    if (tool === 'tailor') params.set('panel', 'diff');
    if (tool === 'follow-up') params.set('panel', 'draft');
    navigate(`f/${tool}?${params}`);
  };
  const changeOfferPanel = (panel: OfferPanel) => {
    history.replaceState(history.state, '', `#f/offer?${new URLSearchParams({ appId: route.appId, panel })}`);
    setRoute(readRoute());
  };
  const changeTailorLocation = (panel: TailorPanel, resumeId = route.resumeId) => {
    const params = new URLSearchParams({ appId: route.appId, panel });
    if (resumeId) params.set('resumeId', resumeId);
    history.replaceState(history.state, '', `#f/tailor?${params}`);
    setRoute(readRoute());
  };
  const changeFollowUpPanel = (panel: FollowUpPanel) => {
    history.replaceState(history.state, '', `#f/follow-up?${new URLSearchParams({ appId: route.appId, panel })}`);
    setRoute(readRoute());
  };
  const restoreDetail = () => {
    const origin = detailOrigin.current;
    if (!origin || location.hash !== origin.hash) return;
    requestAnimationFrame(() => {
      const trigger = document.getElementById(`tool-${origin.tool}-${origin.appId}`);
      const menu = trigger?.closest('details');
      if (menu) menu.open = true;
      trigger?.focus({ preventScroll: true });
      window.scrollTo({ top: origin.scroll, behavior: 'instant' });
    });
  };
  const openCoach = (appId: string, interviewId: string) => {
    coachOrigin.current = { hash: '#interviews', scroll: window.scrollY, interviewId, viewState: calendarState };
    history.replaceState({ ...history.state, jobtrackCoachReturn: coachOrigin.current }, '');
    navigate(`f/coach?${new URLSearchParams({ appId, interviewId })}`);
  };
  const restoreCalendar = () => {
    const origin = coachOrigin.current;
    if (!origin || location.hash !== origin.hash) return;
    requestAnimationFrame(() => {
      document.getElementById(`coach-trigger-${origin.interviewId}`)?.focus({ preventScroll: true });
      window.scrollTo({ top: origin.scroll, behavior: 'instant' });
    });
  };
  const openFeature = (key: FeatureKey) => navigate(`f/${key}`);
  const open = (app: Application, targetTab?: 'info' | 'interviews' | 'ai' | boolean) => navigate(`application/${app.id}${targetTab === 'interviews' || targetTab === true ? '/interviews' : targetTab === 'ai' ? '/ai' : ''}`);

  async function refresh() {
    const id = ++request.current;
    proRepository.getStatus().then(setProStatus).catch(() => {});
    try { const result = await repository.list(); if (id === request.current) { setApps(result); setError(''); setRefreshError(''); } }
    catch (err) { if (id === request.current) { if (!demoMode && err instanceof ApiError && err.status === 401) { if (routeGuard.current || hasOpenDraft.current) setAuthState('expired'); else { setApps([]); setAuthState('unauthenticated'); navigate('auth'); } } else if (routeGuard.current || hasOpenDraft.current) setRefreshError((err as Error).message); else setError((err as Error).message); } }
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
    history.replaceState({ ...history.state, jobtrackPosition: historyPosition.current }, '');
    applyPreferences(readPreferences());
  }, []);

  useEffect(() => {
    const legacyTarget = legacySettingsTarget(location.hash);
    if (legacyTarget) {
      history.replaceState(history.state, '', legacyTarget);
      setRoute(readRoute());
    }
    if (readRoute().page === 'f' && typeof history.state?.jobtrackFeatureOrigin !== 'boolean') {
      history.replaceState({ ...history.state, jobtrackFeatureOrigin: false }, '');
    }
    void bootstrap();
    const change = (event: HashChangeEvent) => {
      if (returning.current) { returning.current = false; return; }
      const nextPosition = history.state?.jobtrackPosition ?? historyPosition.current + 1;
      if (routeGuard.current && !routeGuard.current()) {
        if (nextPosition !== historyPosition.current) {
          returning.current = true;
          history.go(historyPosition.current - nextPosition);
        } else history.replaceState(history.state, '', event.oldURL);
        return;
      }
      const legacyTarget = legacySettingsTarget(location.hash);
      if (legacyTarget) history.replaceState(history.state, '', legacyTarget);
      historyPosition.current = nextPosition;
      history.replaceState({ ...history.state, jobtrackPosition: nextPosition }, '');
      const next = readRoute();
      if (next.page === 'f' && next.id === 'coach' && coachOrigin.current) {
        history.replaceState({ ...history.state, jobtrackCoachReturn: coachOrigin.current }, '');
      }
      if (next.page === 'f' && next.id === detailOrigin.current?.tool && next.appId === detailOrigin.current.appId) {
        history.replaceState({ ...history.state, jobtrackDetailReturn: detailOrigin.current }, '');
      }
      if (next.page === 'f' && typeof history.state?.jobtrackFeatureOrigin !== 'boolean') {
        history.replaceState({ ...history.state, jobtrackFeatureOrigin: true }, '');
      }
      featureHasOrigin.current = next.page === 'f' && history.state?.jobtrackFeatureOrigin === true;
      setRoute(next);
    };
    const storage = (event: StorageEvent) => { if (demoMode && event.key === 'jobtrack.design.v1') void refresh(); };
    const expired = () => {
      if (hasOpenDraft.current || routeGuard.current) {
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
    if (route.page !== 'f' || (!featureFromHash(route.id) && route.id !== 'coach' && route.id !== 'offer' && route.id !== 'tailor' && route.id !== 'follow-up')) headingRef.current?.focus({ preventScroll: true });
    document.title = `${route.page === 'dashboard' ? 'Việc cần làm' : route.page === 'analytics' ? route.id === 'skills' ? 'Kế hoạch kỹ năng' : 'Phân tích & Hiệu suất' : route.page === 'roadmap' ? 'Kế hoạch kỹ năng' : route.page === 'interviews' ? 'Lịch phỏng vấn' : route.page === 'settings' ? 'Cài đặt' : route.page === 'f' ? (route.id === 'coach' ? 'STAR Coach' : route.id === 'offer' ? 'Đánh giá Offer' : route.id === 'tailor' ? 'May đo CV theo JD' : route.id === 'follow-up' ? 'Soạn Follow-up' : extraPages[route.id] ?? featureTitles[featureFromHash(route.id) ?? 'contacts']) : route.page === 'auth' ? 'Đăng nhập' : selected?.position || 'Hồ sơ ứng tuyển'} · JobTrack`;
  }, [route.page, route.id, route.appId, selected?.position]);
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


  const mobileNavigation = mobileNavigationItems.map(item => {
    if (item.group === 'action') return <button key={item.key} onClick={() => setForm('new')}><item.icon size={21} /><span>{item.label}</span></button>;
    const active = item.key === 'applications' ? isApplications : item.key === 'resume' ? route.page === 'f' && route.id === 'resume' : route.page === item.key;
    const badge = item.badgeKey === 'applications' ? apps.length : item.badgeKey === 'interviews' ? upcomingInterviewsCount : 0;
    return <a key={item.key} href={item.href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}><item.icon size={21} /><span>{item.label}</span>{badge > 0 && <small>{badge}</small>}</a>;
  });

  const recovery = readResetToken();
  if (route.page === 'dossier' && route.id) {

  return <div className="jobtrack"><PublicDossier token={route.id} /></div>;
  }
  return <div className="jobtrack"><a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); headingRef.current?.focus(); }}>Đến nội dung chính</a>{recovery.active ? <PasswordRecovery token={recovery.token || undefined} onDone={() => { location.hash = 'auth'; setRoute(readRoute()); }} /> : route.page === 'auth' || authState === 'unauthenticated' ? <Auth onEnter={user => handleLoginSuccess(user)} errorCode={route.authError} onForgot={() => { location.hash = 'forgot-password'; setRoute(readRoute()); }} /> : <div className={`app-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
    <Sidebar
      collapsed={sidebarCollapsed}
      onToggle={toggleSidebar}
      routePage={isApplications ? 'applications' : route.page}
      routeId={route.id ?? ''}
      accountEmail={accountEmail}
      badges={{ applications: apps.length, interviews: upcomingInterviewsCount }}
      onTools={() => setDrawer(true)}
      onAccount={() => navigate('settings/profile')}
    />
    <div className="workspace"><header className="topbar"><div className="mobile-brand"><Logo /></div><div className="breadcrumb"><span>Không gian cá nhân</span><span>/</span><strong>{route.page === 'dashboard' ? 'Tổng quan' : route.page === 'analytics' ? route.id === 'skills' ? 'Kế hoạch kỹ năng' : 'Phân tích & Hiệu suất' : route.page === 'roadmap' ? 'Kế hoạch kỹ năng' : route.page === 'interviews' ? 'Lịch phỏng vấn' : route.page === 'settings' ? 'Cài đặt' : route.page === 'f' ? (route.id === 'coach' ? 'STAR Coach' : route.id === 'offer' ? 'Đánh giá Offer' : route.id === 'tailor' ? 'May đo CV theo JD' : route.id === 'follow-up' ? 'Soạn Follow-up' : extraPages[route.id] ?? featureTitles[featureFromHash(route.id) ?? 'contacts']) : 'Hồ sơ ứng tuyển'}</strong></div><div className="topbar-account">{demoMode && <span className="demo-label"><span />Demo · Dữ liệu tổng hợp</span>}<button ref={avatarButtonRef} className="avatar" aria-label="Mở công cụ và tài khoản" aria-haspopup="dialog" aria-expanded={drawer} onClick={() => setDrawer(true)}>{demoMode ? 'NT' : 'TK'}</button></div></header>
    {refreshError && <div className="notice notice-conflict" role="alert"><p>{refreshError}</p><p>{"Ch\u01b0a \u0111\u1ed3ng b\u1ed9 \u0111\u01b0\u1ee3c h\u1ed3 s\u01a1. B\u1ea3n nh\u00e1p v\u1eabn \u0111\u01b0\u1ee3c gi\u1eef."}</p><Button onClick={() => void refresh()}>{"Th\u1eed \u0111\u1ed3ng b\u1ed9 l\u1ea1i"}</Button></div>}<main id="main-content" ref={headingRef} tabIndex={-1} aria-busy={loading || busy}>{loading ? <div className="loading-state" role="status"><LoaderCircle className="spin" size={24} /><p>Đang tải hồ sơ…</p><div className="skeleton-grid"><span /><span /><span /></div></div> : authState === 'error' ? <Empty title="Chưa kết nối được máy chủ" action={<div className="empty-actions"><Button onClick={() => void bootstrap()}>Thử lại</Button></div>}>{error}</Empty> : error ? <Empty title="Chưa tải được hồ sơ" action={<div className="empty-actions"><Button onClick={() => { setLoading(true); void refresh(); }}>Thử lại</Button>{demoMode ? <Button kind="secondary" onClick={() => setReset(true)}>Khôi phục dữ liệu mẫu</Button> : <Button kind="secondary" onClick={() => navigate('auth')}>Đăng nhập lại</Button>}</div>}>{error}</Empty> : route.page === 'dashboard' ? <Dashboard apps={apps} onAction={setActionApp} onOpen={open} onAdd={() => setForm('new')} onList={() => navigate('applications')} onImport={() => setImportModal(true)} onStartApplication={() => openFeature('resumeOptimizer')} /> : route.page === 'analytics' || route.page === 'roadmap' ? <AnalyticsWorkspace skills={route.page === 'roadmap' || route.id === 'skills'} apps={apps} onOpen={open} notify={notify} registerGuard={registerRouteGuard} /> : route.page === 'interviews' ? <InterviewsView apps={apps} onOpen={open} notify={notify} viewState={calendarState} onViewState={setCalendarState} onCoach={openCoach} onReady={restoreCalendar} /> : route.page === 'settings' ? <SettingsView key={route.id || 'profile'} initialTab={route.id} apps={apps} accountEmail={accountEmail} proStatus={proStatus} notify={notify} onProfile={() => setProfileModal(true)} onSecurity={() => setPasswordModal(true)} onGrants={() => setGrantsModal(true)} onTrash={() => navigate('f/trash')} onUpgrade={() => navigate('f/pro')} onLogout={() => void logout()} onResetDemo={() => setReset(true)} /> : route.page === 'f' && route.id === 'coach' ? <CoachPage key={`${route.appId}:${route.interviewId}:${route.coachApplicationScope}`} apps={apps} appId={route.appId} interviewId={route.interviewId} applicationScope={route.coachApplicationScope} selection={route.coachSelection} onBack={backFromFeature} notify={notify} registerGuard={registerRouteGuard} /> : route.page === 'f' && route.id === 'offer' ? <Suspense fallback={<p role="status">Đang tải công cụ…</p>}><OfferPage key={route.appId} apps={apps} appId={route.appId} panel={route.offerPanel} onPanel={changeOfferPanel} onBack={backFromFeature} notify={notify} registerGuard={registerRouteGuard} /></Suspense> : route.page === 'f' && route.id === 'tailor' ? <Suspense fallback={<p role="status">Đang tải công cụ…</p>}><TailorPage key={route.appId} apps={apps} appId={route.appId} panel={route.tailorPanel} resumeId={route.resumeId} onPanel={panel => changeTailorLocation(panel)} onResume={id => changeTailorLocation(route.tailorPanel, id)} onBack={backFromFeature} registerGuard={registerRouteGuard} /></Suspense> : route.page === 'f' && route.id === 'follow-up' ? <Suspense fallback={<p role="status">Đang tải công cụ…</p>}><FollowUpPage key={route.appId} apps={apps} appId={route.appId} panel={route.followUpPanel} onPanel={changeFollowUpPanel} onBack={backFromFeature} onLogged={refresh} registerGuard={registerRouteGuard} /></Suspense> : route.page === 'f' && extraPages[route.id] ? <ExtraPage page={route.id} proStatus={proStatus} notify={notify} onBack={backFromFeature} onRefresh={() => void refresh()} /> : route.page === 'f' && featureFromHash(route.id) ? <FeaturePage key={`${route.id}:${route.appId}`} featureKey={featureFromHash(route.id)!} registerGuard={registerRouteGuard} apps={apps} initialApplicationId={route.appId} proStatus={proStatus} notify={notify} onNextAction={openApplicationNextAction} onBack={backFromFeature} onRefresh={() => void refresh()} /> : route.page === 'applications' ? <Applications apps={apps} filters={filters} onFilters={setFilters} onOpen={open} onAdd={() => setForm('new')} onImport={() => setImportModal(true)} onDecisionMatrix={() => openFeature('decision')} onChat={openChat} onRefresh={refresh} notify={notify} /> : route.page === 'application' && selected ? <Detail app={selected} onTool={openDetailTool} onReady={restoreDetail} tab={route.tab} busy={busy} onTab={tab => open(selected, tab)} onBack={() => navigate('applications')} onEdit={() => setForm('edit')} onAction={() => setActionApp(selected)} onInterview={round => setInterview(round || null)} onDelete={() => setDeletion({ app: selected })} onDeleteInterview={round => setDeletion({ app: selected, round })} onStatus={status => void changeStatus(status)} notify={notify} onChat={openChat} /> : <Empty title="Không tìm thấy hồ sơ" action={<Button onClick={() => navigate('applications')}>Về danh sách</Button>}>Hồ sơ có thể đã bị xóa hoặc đường dẫn chưa đúng.</Empty>}</main></div>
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
      
  {authState === 'authenticated' && <ChatWidget open={chatOpen} onClose={closeChat} /> }
  <MobileDrawer open={drawer} onClose={() => setDrawer(false)} onFeature={openFeature} onSettings={() => { navigate('settings'); }} onChat={openChat} />
  {reset && <Dialog title="Khôi phục dữ liệu mẫu?" busy={busy} onClose={() => setReset(false)}><div className="dialog-body"><p>Hồ sơ ứng tuyển và các vòng phỏng vấn trong bản demo sẽ được thay bằng dữ liệu mẫu tổng hợp ban đầu. CV và dữ liệu mẫu khác được giữ nguyên. Không thể hoàn tác.</p></div><footer className="dialog-actions"><Button kind="secondary" disabled={busy} onClick={() => setReset(false)}>Hủy</Button><Button disabled={busy} onClick={async () => { setBusy(true); try { await repository.reset(); setReset(false); await refresh(); navigate('dashboard'); notify('Đã khôi phục dữ liệu mẫu.'); } catch (error) { notify((error as Error).message, true); } finally { setBusy(false); } }}>Khôi phục</Button></footer></Dialog>}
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
              routeGuard.current = null;
              coachOrigin.current = null;
              detailOrigin.current = null;
              setCalendarState({ statusFilter: 'all', formatFilter: 'all', prepChecks: {} });
              setApps([]);
              setCurrentUserId(user.id);
              setAccountEmail(user.email);
              setAuthState('authenticated');
              setForm(null);
              setInterview(undefined);
              setActionApp(null);
              void refresh();
              navigate('dashboard');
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
