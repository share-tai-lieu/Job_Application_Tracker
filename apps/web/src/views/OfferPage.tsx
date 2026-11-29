import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Application } from '../domain';
import OfferEvaluationModal, { type OfferPanel } from '../components/OfferEvaluationModal';
import { Button, Empty } from '../components/ui';
import type { RegisterWorkspaceGuard } from '../components/useWorkspaceGuard';
import './Offer.css';

export default function OfferPage({ apps, appId, panel, onPanel, onBack, notify, registerGuard }: {
  apps: Application[]; appId: string; panel: OfferPanel; onPanel: (panel: OfferPanel) => void; onBack: () => void;
  notify: (message: string, error?: boolean) => void; registerGuard: RegisterWorkspaceGuard;
}) {
  const current = apps.find(app => app.id === appId);
  const snapshot = useRef<Application | null>(null);
  if (!snapshot.current && current?.status === 'Offer') snapshot.current = current;
  const application = snapshot.current;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [appId]);
  const available = Boolean(application && current?.status === 'Offer' && current.company === application.company && current.position === application.position);
  return <section className="feature-route offer-route" aria-labelledby="offer-heading">
    <header className="feature-route-header"><Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button><h1 id="offer-heading" ref={heading} tabIndex={-1}>Đánh giá Offer</h1></header>
    {!application ? <Empty title={current ? 'Hồ sơ này chưa ở trạng thái Offer' : 'Không tìm thấy hồ sơ Offer'} action={<a href="#applications">Mở danh sách ứng tuyển</a>}>Chọn đúng hồ sơ có lời mời để tính toán. Đường dẫn thiếu, đã xóa hoặc không có quyền truy cập sẽ không lấy hồ sơ khác làm thay thế.</Empty> : <OfferEvaluationModal page application={application} allOffers={apps.filter(app => app.status === 'Offer')} available={available} panel={panel} onPanel={onPanel} onClose={onBack} notify={notify} registerGuard={registerGuard} />}
  </section>;
}
