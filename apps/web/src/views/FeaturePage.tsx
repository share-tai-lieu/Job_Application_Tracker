import { lazy, Suspense } from 'react';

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
import type { FeatureKey } from '../features';
import { featureGroups } from '../features';
import type { ProStatusDTO } from '@jobtrack/contract';

export const featureTitles: Record<FeatureKey, string> = {
  contacts: 'Mạng lưới kết nối',
  email: 'Hộp thư thông minh',
  decision: 'So sánh cơ hội',
  company: 'Hồ sơ công ty',
  resume: 'Thư viện CV',
  resumeOptimizer: 'Tối ưu hóa ATS',
  simulation: 'Giả lập phỏng vấn',
  dossier: 'Hồ sơ bảo chứng'
};

export const extraPages: Record<string, string> = {
  trash: 'Thùng rác',
  pro: 'Gói Hội Viên JobTrack Pro'
};

export function featureFromHash(id: string): FeatureKey | null {
  for (const group of featureGroups) {
    for (const item of group.items) {
      if (item.key === id) return item.key;
    }
  }
  return null;
}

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
  const companyName = apps[0]?.company || '';

  return (
    <Suspense fallback={<div className="feature-page" data-feature={featureKey} aria-busy="true" />}>
    <div className="feature-page" data-feature={featureKey}>
      <h1 className="sr-only">{featureTitles[featureKey]}</h1>
      {featureKey === 'contacts' && <NetworkingContactsModal isOpen onClose={onBack} applications={apps} notify={notify} />}
      {featureKey === 'email' && <EmailIngestModal isOpen onClose={onBack} onSuccess={onRefresh} notify={notify} />}
      {featureKey === 'decision' && <DecisionMatrixModal isOpen onClose={onBack} applications={apps} onRefreshApps={onRefresh} notify={notify} />}
      {featureKey === 'company' && <CompanyIntelligenceModal isOpen companyName={companyName} onClose={onBack} availableCompanies={Array.from(new Set(apps.map(a => a.company).filter(Boolean)))} />}
      {featureKey === 'resume' && <ResumeManagerModal isOpen onClose={onBack} />}
      {featureKey === 'resumeOptimizer' && (
        <ResumeOptimizerModal
          isOpen
          onClose={onBack}
          applications={apps}
          initialApplicationId={initialApplicationId}
          notify={notify}
        />
      )}
      {featureKey === 'simulation' && <InterviewSimulationModal isOpen onClose={onBack} />}
      {featureKey === 'dossier' && <DossierConfigModal isOpen onClose={onBack} />}
    </div>
    </Suspense>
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
