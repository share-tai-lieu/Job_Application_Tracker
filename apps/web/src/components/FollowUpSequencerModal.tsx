import { useEffect, useRef, useState, type FormEvent } from 'react';
import { type FollowUpCadenceStatusDTO, type FollowUpLogDTO, type GeneratedFollowUpDraftDTO, followUpRepository } from '../data';
import { deviceTimezone, labels, type Application } from '../domain';
import type { OutreachTone } from '@jobtrack/contract';
import { Button, Dialog, Field } from './ui';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';

export type FollowUpPanel = 'draft' | 'history';
const tones: { value: OutreachTone; label: string }[] = [
  { value: 'polite_check_in', label: 'Hỏi thăm thông tin' },
  { value: 'value_add', label: 'Bổ sung thông tin' },
  { value: 'post_interview_thank_you', label: 'Lời cảm ơn' },
  { value: 'urgent_inquiry', label: 'Hỏi cập nhật kết quả' },
  { value: 'offer_follow_up', label: 'Trao đổi đề nghị công việc' }
];
const initialOptions = { tone: 'polite_check_in' as OutreachTone, candidateName: '', recruiterName: '', interviewRound: '', discussionHighlight: '', additionalNotes: '' };

export function FollowUpSequencerModal({ isOpen, app, onClose, page = false, panel, onPanel, available = true, registerGuard, onLogged }: {
  isOpen: boolean; app: Application; onClose: () => void; page?: boolean; panel?: FollowUpPanel;
  onPanel?: (panel: FollowUpPanel) => void; available?: boolean; registerGuard?: RegisterWorkspaceGuard; onLogged?: () => void | Promise<void>;
}) {
  const [localPanel, setLocalPanel] = useState<FollowUpPanel>('draft');
  const activePanel = panel ?? localPanel;
  const [options, setOptions] = useState(initialOptions);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [recipient, setRecipient] = useState('');
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<GeneratedFollowUpDraftDTO | null>(null);
  const [cadence, setCadence] = useState<FollowUpCadenceStatusDTO | null>(null);
  const [cadenceStale, setCadenceStale] = useState(false);
  const [logs, setLogs] = useState<FollowUpLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'generate' | 'log' | 'copy' | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [showLog, setShowLog] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [receipts, setReceipts] = useState<Record<string, FollowUpLogDTO>>({});
  const [savedEditorKey, setSavedEditorKey] = useState('');
  const mounted = useRef(true);
  const pending = useRef(false);
  const sequence = useRef(0);
  const editorKey = JSON.stringify([app.id, app.company, app.position, app.status, available, options, subject, body, recipient, notes]);
  const currentKey = useRef(editorKey);
  currentKey.current = editorKey;
  const logKey = JSON.stringify([app.status, options.tone, subject.trim(), body.trim(), recipient.trim(), notes.trim()]);
  const receipt = receipts[logKey];
  const touched = Boolean(subject || body || recipient || notes || JSON.stringify(options) !== JSON.stringify(initialOptions));
  const canDiscard = useWorkspaceGuard(touched && editorKey !== savedEditorKey, Boolean(busy), registerGuard);
  const close = () => { if (!pending.current && canDiscard()) onClose(); };
  const setPanel = (next: FollowUpPanel) => { if (onPanel) onPanel(next); else setLocalPanel(next); };
  const option = (name: keyof typeof options, value: string) => setOptions(current => ({ ...current, [name]: value }));

  useEffect(() => {
    mounted.current = true;
    if (isOpen) void loadData();
    const changed = (event: StorageEvent) => { if (event.key === 'jobtrack.follow_ups.v1') void loadData(); };
    window.addEventListener('storage', changed);
    return () => { mounted.current = false; sequence.current += 1; window.removeEventListener('storage', changed); };
  }, [isOpen, app.id]);
  useEffect(() => { setConfirmed(false); setCopyStatus(''); }, [editorKey]);

  async function loadData() {
    const request = ++sequence.current;
    setLoading(true);
    setLoadError('');
    try {
      const result = await followUpRepository.getFollowUps(app.id);
      if (mounted.current && request === sequence.current) { setCadence(result.cadence); setLogs(result.logs); setCadenceStale(false); }
    } catch (cause) {
      if (mounted.current && request === sequence.current) setLoadError((cause as Error).message || 'Chưa tải được lịch sử. Bản nháp vẫn được giữ.');
    } finally { if (mounted.current && request === sequence.current) setLoading(false); }
  }

  async function fillTemplate() {
    if (pending.current || !available) return;
    if ((subject || body) && !window.confirm('Điền lại mẫu sẽ thay tiêu đề và nội dung hiện tại. Tiếp tục?')) return;
    const key = currentKey.current;
    pending.current = true;
    setBusy('generate');
    setError('');
    try {
      const result = await followUpRepository.generateDraft(app.id, { stage: app.status, ...options });
      if (!mounted.current) return;
      if (key !== currentKey.current) { setError('Dữ liệu đã thay đổi trong lúc điền mẫu. Bản nháp hiện tại được giữ; hãy kiểm tra rồi thử lại.'); return; }
      setDraft(result);
      setSubject(result.subject);
      setBody(result.body);
    } catch (cause) { if (mounted.current) setError((cause as Error).message || 'Không thể điền mẫu. Bản nháp vẫn được giữ.'); }
    finally { pending.current = false; if (mounted.current) setBusy(null); }
  }

  async function copy() {
    if (pending.current || !subject.trim() || !body.trim()) return;
    const key = currentKey.current;
    pending.current = true;
    setBusy('copy');
    setCopyStatus('');
    try {
      await navigator.clipboard.writeText(`Tiêu đề: ${subject}\n\n${body}`);
      if (mounted.current && key === currentKey.current) setCopyStatus('Đã sao chép bản nháp. Chưa gửi email hoặc ghi nhật ký.');
    } catch { if (mounted.current) setCopyStatus('Không thể sao chép tự động. Hãy chọn tiêu đề và nội dung để sao chép thủ công.'); }
    finally { pending.current = false; if (mounted.current) setBusy(null); }
  }

  async function record(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !available || loading || loadError || receipt || !confirmed) return;
    if (!subject.trim() || body.trim().length < 10) { setError('Cần tiêu đề và nội dung tối thiểu 10 ký tự để ghi nhận.'); return; }
    const key = currentKey.current;
    const payloadKey = logKey;
    pending.current = true;
    setBusy('log');
    setError('');
    try {
      const result = await followUpRepository.createLog(app.id, { stage: app.status, tone: options.tone, subject, body, recipientEmail: recipient || undefined, notes: notes || undefined });
      if (!result?.id || result.applicationId !== app.id) throw new Error('Máy chủ chưa xác nhận nhật ký của đúng hồ sơ.');
      if (!mounted.current) return;
      sequence.current += 1;
      setLoading(false);
      setReceipts(current => ({ ...current, [payloadKey]: result }));
      setLogs(current => [result, ...current.filter(item => item.id !== result.id)]);
      setSavedEditorKey(key);
      setCadenceStale(true);
      setShowLog(false);
      try { await onLogged?.(); } catch { if (mounted.current) setError('Nhật ký đã lưu; chưa đồng bộ được danh sách hồ sơ. Biên nhận vẫn được giữ.'); }
    } catch (cause) {
      if (mounted.current) setError(`${(cause as Error).message || 'Chưa xác nhận được nhật ký.'} Kiểm tra lịch sử trước khi thử ghi lại để tránh trùng.`);
    } finally { pending.current = false; if (mounted.current) setBusy(null); }
  }

  const timestamp = (value: string) => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('vi-VN', { timeZone: deviceTimezone }) : 'Chưa rõ thời điểm';
  if (!isOpen) return null;
  return <Dialog title="Soạn Follow-up" page={page} wide busy={Boolean(busy)} onClose={close}>
    <div className="context-workspace follow-up-workspace" aria-busy={Boolean(busy)}>
      <p className="context-intro">{app.position} · {app.company} · {labels[app.status]}. Soạn hoặc điền mẫu, sửa rồi sao chép sang ứng dụng email. JobTrack không gửi hoặc lên lịch gửi thư từ màn này.</p>
      {!available && <div className="context-notice" role="alert">Hồ sơ đã thay đổi hoặc không còn truy cập được. Bản nháp được giữ để bạn sao chép; hãy mở lại đúng hồ sơ trước khi điền mẫu hoặc ghi nhật ký.</div>}
      {error && <div className="context-notice" role="alert">{error}</div>}
      {receipt && <div className="context-result" role="status"><strong>Đã ghi nhận nhật ký</strong><p>Mã: {receipt.id} · {timestamp(receipt.sentAt)} ({deviceTimezone}). Đây là ghi nhận của bạn, không phải xác nhận gửi hoặc nhận email.</p></div>}
      <nav className="context-panel-nav" aria-label="Nội dung Follow-up"><button aria-pressed={activePanel === 'draft'} onClick={() => setPanel('draft')}>Soạn thư</button><button aria-pressed={activePanel === 'history'} onClick={() => setPanel('history')}>Nhật ký liên hệ</button></nav>
      {activePanel === 'draft' ? <>
        <section aria-labelledby="follow-up-options"><h2 id="follow-up-options">Thông tin để điền mẫu</h2><p>Chỉ nhập thông tin bạn đã kiểm chứng. Đổi lựa chọn không tự thay nội dung thư.</p>
          <fieldset className="context-fields" disabled={busy === 'log'}><div className="context-form-grid">
            <Field label="Loại thư"><select value={options.tone} onChange={event => option('tone', event.target.value)}>{tones.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
            <Field label="Tên của bạn (không bắt buộc)"><input value={options.candidateName} onChange={event => option('candidateName', event.target.value)} /></Field>
            <Field label="Tên người nhận (không bắt buộc)"><input value={options.recruiterName} onChange={event => option('recruiterName', event.target.value)} /></Field>
            <Field label="Vòng phỏng vấn đã xác nhận (không bắt buộc)"><input value={options.interviewRound} onChange={event => option('interviewRound', event.target.value)} /></Field>
            <Field label="Nội dung muốn trao đổi (không bắt buộc)"><textarea rows={3} value={options.discussionHighlight} onChange={event => option('discussionHighlight', event.target.value)} /></Field>
            <Field label="Thông tin bổ sung đã kiểm chứng (không bắt buộc)"><textarea rows={3} value={options.additionalNotes} onChange={event => option('additionalNotes', event.target.value)} /></Field>
          </div></fieldset>
          <div className="context-actions"><Button kind="secondary" disabled={Boolean(busy) || !available} onClick={() => void fillTemplate()}>{busy === 'generate' ? 'Đang điền mẫu…' : 'Điền mẫu thư'}</Button></div>
        </section>
        <section aria-labelledby="follow-up-editor"><h2 id="follow-up-editor">Bản nháp email</h2>
          <Field label="Tiêu đề thư"><input disabled={busy === 'log'} value={subject} onChange={event => setSubject(event.target.value)} /></Field>
          <Field label="Nội dung thư"><textarea rows={13} disabled={busy === 'log'} value={body} onChange={event => setBody(event.target.value)} /></Field>
          <div className="context-actions"><Button kind="secondary" disabled={Boolean(busy) || !subject.trim() || !body.trim()} onClick={() => void copy()}>Sao chép bản nháp</Button><Button disabled={Boolean(busy) || !available || Boolean(receipt) || !subject.trim() || body.trim().length < 10} onClick={() => setShowLog(current => !current)}>{showLog ? 'Ẩn bước ghi nhận' : 'Ghi nhận thư đã gửi bên ngoài'}</Button></div>
          {copyStatus && <p role="status">{copyStatus}</p>}
          {showLog && <form className="context-result" onSubmit={event => void record(event)} aria-labelledby="follow-up-confirm"><h3 id="follow-up-confirm">Xác nhận ghi nhật ký thủ công</h3><p>Chỉ ghi sau khi bạn đã gửi đúng nội dung này bằng ứng dụng email. Thời điểm ghi nhận dùng múi giờ {deviceTimezone}.</p>
            <fieldset className="context-fields" disabled={busy === 'log'}><div className="context-form-grid"><Field label="Email người nhận (không bắt buộc)"><input type="email" value={recipient} onChange={event => setRecipient(event.target.value)} /></Field><Field label="Ghi chú nhật ký (không bắt buộc)"><textarea rows={3} value={notes} onChange={event => setNotes(event.target.value)} /></Field></div></fieldset>
            <label className="context-confirm"><input type="checkbox" checked={confirmed} disabled={busy === 'log'} onChange={event => setConfirmed(event.target.checked)} />Tôi đã gửi nội dung này bên ngoài JobTrack.</label>
            <div className="context-actions"><Button type="submit" disabled={Boolean(busy) || loading || Boolean(loadError) || !confirmed || !available || Boolean(receipt)}>{busy === 'log' ? 'Đang ghi nhận…' : 'Lưu nhật ký'}</Button><Button type="button" kind="ghost" disabled={busy === 'log'} onClick={() => setShowLog(false)}>Hủy ghi nhận</Button></div>
          </form>}
          {draft && <div className="context-result"><h3>Kiểm tra trước khi gửi</h3><ul>{draft.keySuggestions.map(item => <li key={item}>{item}</li>)}</ul></div>}
        </section>
      </> : <section aria-labelledby="follow-up-history"><h2 id="follow-up-history">Nhật ký liên hệ</h2><p>Những lần người dùng đã ghi nhận, không phải bằng chứng email đã được chuyển phát. Múi giờ hiển thị: {deviceTimezone}.</p>
        {logs.map(log => <details className="context-result" key={log.id}><summary>{log.subject}</summary><p>{timestamp(log.sentAt)} · {tones.find(item => item.value === log.tone)?.label || log.tone} · {labels[log.stage] || log.stage}</p>{log.recipientEmail && <p>Người nhận đã ghi: {log.recipientEmail}</p>}<div className="context-mail-body">{log.body}</div>{log.notes && <p>Ghi chú: {log.notes}</p>}</details>)}
        {!loading && !loadError && !logs.length && <p>Chưa có nhật ký liên hệ cho hồ sơ này.</p>}
      </section>}
      <section aria-labelledby="follow-up-cadence"><h2 id="follow-up-cadence">Nhịp liên hệ tham khảo</h2>
        {loading ? <p role="status">Đang tải nhịp liên hệ và nhật ký…</p> : loadError ? <div className="context-notice" role="alert"><p>{loadError}</p><p>Chưa xác nhận được lịch sử mới nhất. Bản nháp và biên nhận vẫn được giữ; thử tải lại chỉ đọc dữ liệu.</p></div> : cadenceStale ? <p>Nhật ký đã lưu. Tải lại lịch sử để cập nhật nhịp tham khảo.</p> : cadence ? <p>Gợi ý sau {cadence.recommendedWaitDays} ngày; mốc tham khảo {cadence.dueDate}. Bạn tự đối chiếu với lịch đã thống nhất với người nhận.</p> : <p>Không có nhịp liên hệ được đề xuất cho trạng thái này.</p>}
        <div className="context-actions"><Button kind="secondary" disabled={loading || Boolean(busy) || !available} onClick={() => void loadData()}>Tải lại lịch sử</Button></div>
      </section>
    </div>
  </Dialog>;
}
