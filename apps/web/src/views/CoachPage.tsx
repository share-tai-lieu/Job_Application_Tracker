import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { InterviewAgendaItemDTO } from '@jobtrack/contract';
import type { Application } from '../domain';
import { interviewsRepository } from '../data';
import MockInterviewModal from '../components/MockInterviewModal';
import { Button, Empty } from '../components/ui';

export default function CoachPage({ apps, appId, interviewId, applicationScope, selection, onBack, notify, registerGuard }: {
  apps: Application[];
  appId: string;
  interviewId: string;
  applicationScope: boolean;
  selection: string;
  onBack: () => void;
  notify: (message: string, isError?: boolean) => void;
  registerGuard: (guard: (() => boolean) | null) => void;
}) {
  const app = apps.find(item => item.id === appId);
  const [round, setRound] = useState<InterviewAgendaItemDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const metadata = useRef<InterviewAgendaItemDTO | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setRound(null);
    if (!app || !interviewId || applicationScope) { setLoading(false); return; }
    interviewsRepository.listAgenda().then(items => {
      if (active) {
        const item = items.find(item => item.id === interviewId && item.applicationId === appId) ?? null;
        metadata.current = item;
        setRound(item);
      }
    }).catch(err => {
      if (active) setError((err as Error).message || 'Không thể tải vòng phỏng vấn.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [appId, interviewId, Boolean(app), applicationScope, attempt]);

  async function savePreparation(text: string) {
    if (!metadata.current) {
      const items = await interviewsRepository.listAgenda();
      metadata.current = items.find(item => item.id === interviewId && item.applicationId === appId) ?? null;
    }
    const target = metadata.current;
    if (!target) throw new Error('Vòng phỏng vấn không còn khả dụng.');
    try {
      await interviewsRepository.updateInterview(target.id, {
        preparation: target.preparation?.trim() ? `${target.preparation}\n\n${text}` : text
      }, `"app:${target.applicationId}:v${target.applicationVersion}"`);
      metadata.current = null;
    } catch (err) {
      metadata.current = null;
      throw err;
    }
  }

  return <section className="feature-route coach-route" aria-labelledby="coach-heading">
    <header className="feature-route-header">
      <Button kind="ghost" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Quay lại</Button>
      <h1 id="coach-heading" ref={heading} tabIndex={-1}>Luyện trả lời phỏng vấn · STAR Coach</h1>
    </header>
    {loading ? <p role="status">Đang tải vòng phỏng vấn…</p> : error ? <div role="alert"><p>{error}</p><Button onClick={() => setAttempt(value => value + 1)}>Thử lại</Button></div> : !app || (!round && !applicationScope) ? <Empty title="Không tìm thấy vòng phỏng vấn" action={<Button onClick={onBack}>Quay lại</Button>}>Đường dẫn chưa đúng hoặc bạn không còn quyền truy cập vòng phỏng vấn này.</Empty> : <MockInterviewModal page selection={selection} company={round?.company ?? app.company} position={round?.position ?? app.position} roundTitle={round?.title ?? 'Luyện tập theo hồ sơ ứng tuyển · chưa gắn vòng phỏng vấn'} notes={applicationScope ? app.jobDescription || app.notes : round?.notes} onClose={onBack} onSaveToPrep={applicationScope ? undefined : savePreparation} notify={notify} registerGuard={registerGuard} />}
  </section>;
}
