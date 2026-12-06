import { lazy, Suspense, useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, Empty } from '../components/ui';
import type { RegisterWorkspaceGuard } from '../components/useWorkspaceGuard';

const NetworkingContactsModal = lazy(() => import('../components/NetworkingContactsModal').then(m => ({ default: m.NetworkingContactsModal })));
const EmailIngestModal = lazy(() => import('../components/EmailIngestModal').then(m => ({ default: m.EmailIngestModal })));
const DecisionMatrixModal = lazy(() => import('../components/DecisionMatrixModal').then(m => ({ default: m.DecisionMatrixModal })));
const CompanyIntelligenceModal = lazy(() => import('../components/CompanyIntelligenceModal').then(m => ({ default: m.CompanyIntelligenceModal })));
const ResumeManagerModal = lazy(() => import('../components/ResumeManagerModal').then(m => ({ default: m.ResumeManagerModal })));
const ResumeOptimizerModal = lazy(() => import('../components/ResumeOptimizerModal').then(m => ({ default: m.ResumeOptimizerModal })));
const InterviewSimulationModal = lazy(() => import('../components/InterviewSimulationModal').then(m => ({ default: m.InterviewSimulationModal })));
const DossierConfigModal = lazy(() => import('../components/DossierConfigModal').then(m => ({ default: m.DossierConfigModal })));
const TrashModal = lazy(() => import('../components/TrashModal'));
const ProUpgradeModal = lazy(() => import('../components/ProUpgradeModal'));
import type { Application } from '../domain';
import { featureTitles, type FeatureKey } from '../features';
import type { ProStatusDTO } from '@jobtrack/contract';

export const extraPages: Record<string, string> = {
  trash: 'Thùng rác',
  pro: 'Gói Hội Viên JobTrack Pro'
};

export default function FeaturePage({
  featureKey, apps, initialApplicationId, proStatus, notify, onBack, onRefresh, onNextAction, registerGuard
}: {
  featureKey: FeatureKey;
  apps: Application[];
  initialApplicationId?: string;
  proStatus: ProStatusDTO | null;
  notify: (message: string, isError?: boolean) => void;
  onBack: () => void;
  onRefresh: () => void;
  onNextAction?: (applicationId: string) => void;
  registerGuard?: RegisterWorkspaceGuard;
}) {
  const contextualApp = apps.find(app => app.id === initialApplicationId);
  const companyName = contextualApp?.company || '';
  const contextual = featureKey === 'contacts' || featureKey === 'company';
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [featureKey, initialApplicationId]);

  return (
    <section className="feature-route" data-feature={featureKey} aria-labelledby="feature-heading">
      <header className="feature-route-header">
        <Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button>
        <h1 id="feature-heading" ref={heading} tabIndex={-1}>{featureTitles[featureKey]}</h1>
      </header>
      {contextual && initialApplicationId && !contextualApp ? <Empty title="Không tìm thấy hồ sơ ứng tuyển" action={<Button onClick={onBack}>Quay lại</Button>}>Đường dẫn chưa đúng hoặc bạn không còn quyền truy cập hồ sơ này.</Empty> : <>
      {contextual && contextualApp && <p className="workspace-context">{contextualApp.position} · {contextualApp.company}{featureKey === 'contacts' && <> · Chỉ hiển thị liên hệ gắn với hồ sơ này. <a href="#f/contacts">Mở toàn bộ danh bạ</a></>}</p>}
      <Suspense fallback={<p role="status">Đang tải tính năng…</p>}>
      {featureKey === 'contacts' && <NetworkingContactsModal page onClose={onBack} applications={contextualApp ? [contextualApp] : apps} initialApplicationId={initialApplicationId} applicationScopeId={contextualApp?.id} notify={notify} registerGuard={registerGuard} />}
      {featureKey === 'email' && <EmailIngestModal page onClose={onBack} onSuccess={onRefresh} notify={notify} registerGuard={registerGuard} />}
      {featureKey === 'decision' && <DecisionMatrixModal page onClose={onBack} applications={apps} onRefreshApps={onRefresh} notify={notify} />}
      {featureKey === 'company' && <CompanyIntelligenceModal page companyName={companyName} onClose={onBack} availableCompanies={Array.from(new Set(apps.map(a => a.company).filter(Boolean)))} registerGuard={registerGuard} />}
      {featureKey === 'resume' && <ResumeManagerModal page onClose={onBack} />}
      {featureKey === 'resumeOptimizer' && (
        <ResumeOptimizerModal
          page
          onClose={onBack}
          applications={apps}
          initialApplicationId={initialApplicationId}
          notify={notify}
          onNextAction={onNextAction}
          registerGuard={registerGuard}
        />
      )}
      {featureKey === 'simulation' && <InterviewSimulationModal page onClose={onBack} registerGuard={registerGuard} />}
      {featureKey === 'dossier' && <DossierConfigModal page onClose={onBack} registerGuard={registerGuard} />}
      </Suspense>
      </>}
    </section>
  );
}

export function ExtraPage({
  page, proStatus, notify, onBack, onRefresh
}: {
  page: string;
  proStatus: ProStatusDTO | null;
  notify: (message: string, isError?: boolean) => void;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [page]);
  const shell = (title: string, feature: string, child: React.ReactNode) => (
    <section className="feature-route" data-feature={feature} aria-labelledby="feature-heading">
      <header className="feature-route-header">
        <Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button>
        <h1 id="feature-heading" ref={heading} tabIndex={-1}>{title}</h1>
      </header>
      {child}
    </section>
  );
  if (page === 'trash') {
    return (
      shell('Thùng rác', 'trash', <Suspense fallback={<p role="status">Đang tải...</p>}>
        <TrashModal page onClose={onBack} onRestored={onRefresh} notify={notify} />
      </Suspense>)
    );
  }
  if (page === 'pro') {
    return (
      shell('Gói Hội Viên JobTrack Pro', 'pro', <Suspense fallback={<p role="status">Đang tải...</p>}>
        <ProUpgradeModal page onClose={onBack} onSuccess={() => { onRefresh(); }} notify={notify} />
      </Suspense>)
    );
  }
  return null;
}
