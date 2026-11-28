import { lazy, Suspense, useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui';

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
  featureKey, apps, initialApplicationId, proStatus, notify, onBack, onRefresh
}: {
  featureKey: FeatureKey;
  apps: Application[];
  initialApplicationId?: string;
  proStatus: ProStatusDTO | null;
  notify: (message: string, isError?: boolean) => void;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const companyName = apps.find(app => app.id === initialApplicationId)?.company || apps[0]?.company || '';
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [featureKey, initialApplicationId]);

  return (
    <section className="feature-route" data-feature={featureKey} aria-labelledby="feature-heading">
      <header className="feature-route-header">
        <Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button>
        <h1 id="feature-heading" ref={heading} tabIndex={-1}>{featureTitles[featureKey]}</h1>
      </header>
      <Suspense fallback={<p role="status">Đang tải tính năng…</p>}>
      {featureKey === 'contacts' && <NetworkingContactsModal page onClose={onBack} applications={apps} initialApplicationId={initialApplicationId} notify={notify} />}
      {featureKey === 'email' && <EmailIngestModal page onClose={onBack} onSuccess={onRefresh} notify={notify} />}
      {featureKey === 'decision' && <DecisionMatrixModal page onClose={onBack} applications={apps} onRefreshApps={onRefresh} notify={notify} />}
      {featureKey === 'company' && <CompanyIntelligenceModal page companyName={companyName} onClose={onBack} availableCompanies={Array.from(new Set(apps.map(a => a.company).filter(Boolean)))} />}
      {featureKey === 'resume' && <ResumeManagerModal page onClose={onBack} />}
      {featureKey === 'resumeOptimizer' && (
        <ResumeOptimizerModal
          page
          onClose={onBack}
          applications={apps}
          initialApplicationId={initialApplicationId}
          notify={notify}
        />
      )}
      {featureKey === 'simulation' && <InterviewSimulationModal page onClose={onBack} />}
      {featureKey === 'dossier' && <DossierConfigModal page onClose={onBack} />}
      </Suspense>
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
  if (page === 'trash') {
    return (
      <Suspense fallback={<div className="feature-page" data-feature="trash" aria-busy="true" />}>
        <div className="feature-page" data-feature="trash">
          <h1 className="sr-only">Thùng rác</h1>
          <TrashModal onClose={onBack} onRestored={onRefresh} notify={notify} />
        </div>
      </Suspense>
    );
  }
  if (page === 'pro') {
    return (
      <Suspense fallback={<div className="feature-page" data-feature="pro" aria-busy="true" />}>
        <div className="feature-page" data-feature="pro">
          <h1 className="sr-only">Gói Hội Viên JobTrack Pro</h1>
          <ProUpgradeModal onClose={onBack} onSuccess={() => { onRefresh(); }} notify={notify} />
        </div>
      </Suspense>
    );
  }
  return null;
}
