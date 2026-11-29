import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Application } from '../domain';
import { FollowUpSequencerModal, type FollowUpPanel } from '../components/FollowUpSequencerModal';
import type { RegisterWorkspaceGuard } from '../components/useWorkspaceGuard';
import { Button, Empty } from '../components/ui';
import './ContextTools.css';

export default function FollowUpPage({ apps, appId, panel, onPanel, onBack, registerGuard, onLogged }: {
  apps: Application[]; appId: string; panel: FollowUpPanel; onPanel: (panel: FollowUpPanel) => void;
  onBack: () => void; registerGuard: RegisterWorkspaceGuard; onLogged: () => void | Promise<void>;
}) {
  const current = apps.find(app => app.id === appId && !app.deletedAt);
  const snapshot = useRef<Application | null>(null);
  if (!snapshot.current && current) snapshot.current = current;
  const app = snapshot.current;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [appId]);
  const available = Boolean(app && current && app.company === current.company && app.position === current.position && app.status === current.status);
  return <section className="feature-route follow-up-route" aria-labelledby="follow-up-heading">
    <header className="feature-route-header"><Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button><h1 id="follow-up-heading" ref={heading} tabIndex={-1}>Soạn Follow-up</h1></header>
    {!app ? <Empty title="Không tìm thấy hồ sơ ứng tuyển" action={<a href="#applications">Mở danh sách ứng tuyển</a>}>Mở đúng hồ sơ trước khi soạn thư. Đường dẫn này không chọn hồ sơ khác làm thay thế.</Empty> : <FollowUpSequencerModal isOpen page app={app} available={available} panel={panel} onPanel={onPanel} onClose={onBack} registerGuard={registerGuard} onLogged={onLogged} />}
  </section>;
}
