import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Application } from '../domain';
import { ResumeTailorModal, type TailorPanel } from '../components/ResumeTailorModal';
import type { RegisterWorkspaceGuard } from '../components/useWorkspaceGuard';
import { Button, Empty } from '../components/ui';
import './ContextTools.css';

export default function TailorPage({ apps, appId, panel, resumeId, onPanel, onResume, onBack, registerGuard }: {
  apps: Application[]; appId: string; panel: TailorPanel; resumeId: string; onPanel: (panel: TailorPanel) => void;
  onResume: (id: string) => void; onBack: () => void; registerGuard: RegisterWorkspaceGuard;
}) {
  const current = apps.find(app => app.id === appId);
  const snapshot = useRef<Application | null>(null);
  if (!snapshot.current && current) snapshot.current = current;
  const app = snapshot.current;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [appId]);
  const available = Boolean(app && current && app.company === current.company && app.position === current.position && app.jobDescription === current.jobDescription);
  return <section className="feature-route tailor-route" aria-labelledby="tailor-heading">
    <header className="feature-route-header"><Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button><h1 id="tailor-heading" ref={heading} tabIndex={-1}>May đo CV theo JD</h1></header>
    {!app ? <Empty title="Không tìm thấy hồ sơ ứng tuyển" action={<a href="#applications">Mở danh sách ứng tuyển</a>}>Mở đúng hồ sơ để chọn CV và JD. Đường dẫn này không lấy hồ sơ khác làm thay thế.</Empty> : <ResumeTailorModal isOpen page company={app.company} position={app.position} jobDescription={app.jobDescription || ''} available={available} resumeId={resumeId} onResume={onResume} panel={panel} onPanel={onPanel} onClose={onBack} registerGuard={registerGuard} />}
  </section>;
}
