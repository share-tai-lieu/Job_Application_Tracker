import { useEffect, useRef, useState } from 'react';
import { resumeRepository, type ResumeVariantDTO, type ResumeTailorResultDTO } from '../data';
import { Button, Dialog, Field } from './ui';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';

export type TailorPanel = 'diff' | 'tailored' | 'keywords';

export function ResumeTailorModal({ isOpen, onClose, company = '', position = '', jobDescription = '', onSavedVariant, page = false, panel, onPanel, resumeId, onResume, available = true, registerGuard }: {
  isOpen: boolean; onClose: () => void; company?: string; position?: string; jobDescription?: string;
  onSavedVariant?: (variant: ResumeVariantDTO) => void; page?: boolean; panel?: TailorPanel; onPanel?: (panel: TailorPanel) => void;
  resumeId?: string; onResume?: (id: string) => void; available?: boolean; registerGuard?: RegisterWorkspaceGuard;
}) {
  const [resumes, setResumes] = useState<ResumeVariantDTO[]>([]);
  const [localId, setLocalId] = useState(resumeId ?? '');
  const selectedId = resumeId ?? localId;
  const source = resumes.find(item => item.id === selectedId);
  const [inputCompany, setCompany] = useState(company);
  const [inputPosition, setPosition] = useState(position);
  const [description, setDescription] = useState(jobDescription);
  const [localPanel, setLocalPanel] = useState<TailorPanel>('diff');
  const activePanel = panel ?? localPanel;
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'tailor' | 'save' | null>(null);
  const [lastAction, setLastAction] = useState<'tailor' | 'save'>('tailor');
  const [result, setResult] = useState<ResumeTailorResultDTO | null>(null);
  const [resultKey, setResultKey] = useState('');
  const [receipts, setReceipts] = useState<Record<string, ResumeVariantDTO>>({});
  const [copyStatus, setCopyStatus] = useState<{ text: string; failed: boolean } | null>(null);
  const mounted = useRef(true);
  const pending = useRef(false);
  const loadSequence = useRef(0);
  const sourceKey = JSON.stringify([company, position, jobDescription, available, inputCompany, inputPosition, description, selectedId, source, loadingResumes, loadError]);
  const currentKey = useRef(sourceKey);
  currentKey.current = sourceKey;
  const fresh = Boolean(result && resultKey === sourceKey && source && available && !loadingResumes && !loadError);
  const receipt = receipts[resultKey];
  const touched = Boolean(selectedId || inputCompany !== company || inputPosition !== position || description !== jobDescription || result);
  const canDiscard = useWorkspaceGuard(touched && !(fresh && receipt), Boolean(busy), registerGuard);
  const close = () => { if (!pending.current && canDiscard()) onClose(); };

  useEffect(() => {
    mounted.current = true;
    if (isOpen) void loadResumes();
    const changed = (event: StorageEvent) => { if (event.key === 'jobtrack.resumes.v1') void loadResumes(); };
    window.addEventListener('storage', changed);
    return () => { mounted.current = false; loadSequence.current += 1; window.removeEventListener('storage', changed); };
  }, [isOpen]);

  async function loadResumes() {
    const sequence = ++loadSequence.current;
    setLoadingResumes(true);
    setLoadError('');
    try {
      const list = await resumeRepository.list();
      if (mounted.current && sequence === loadSequence.current) setResumes(list);
    } catch (cause) {
      if (mounted.current && sequence === loadSequence.current) setLoadError((cause as Error).message || 'Không thể tải thư viện CV. Nội dung nhập vẫn được giữ.');
    } finally {
      if (mounted.current && sequence === loadSequence.current) setLoadingResumes(false);
    }
  }

  async function tailor() {
    if (pending.current || !available || loadingResumes || loadError || !source) return;
    setLastAction('tailor');
    if (!inputCompany.trim() || !inputPosition.trim()) { setError('Cần tên công ty và vị trí mục tiêu.'); return; }
    if (!description.trim()) { setError('Cần mô tả công việc đã kiểm chứng để đối chiếu; không dùng ghi chú thay JD.'); return; }
    const key = currentKey.current;
    pending.current = true;
    setBusy('tailor');
    setError('');
    setCopyStatus(null);
    try {
      const next = await resumeRepository.tailor({ resumeId: source.id, jobDetails: { company: inputCompany.trim(), position: inputPosition.trim(), description: description.trim() } });
      if (!mounted.current) return;
      if (key !== currentKey.current) { setError('Nguồn đã thay đổi. Kết quả cũ được bỏ qua; hãy kiểm tra và phân tích lại.'); return; }
      setResult(next);
      setResultKey(key);
    } catch (cause) {
      if (mounted.current) setError((cause as Error).message || 'Chưa phân tích được CV. Dữ liệu nhập vẫn được giữ.');
    } finally { pending.current = false; if (mounted.current) setBusy(null); }
  }

  async function save() {
    if (pending.current || !fresh || !result || receipt) return;
    const key = resultKey;
    const cv = result.tailoredResume;
    pending.current = true;
    setBusy('save');
    setLastAction('save');
    setError('');
    try {
      const created = await resumeRepository.create({ name: cv.name, targetRole: cv.targetRole, summary: cv.summary, experiences: cv.experiences, skillGroups: cv.skillGroups, isMaster: false });
      if (!created?.id || !created.name) throw new Error('Máy chủ chưa trả thông tin phiên bản đã lưu.');
      if (!mounted.current) return;
      setReceipts(current => ({ ...current, [key]: created }));
      setResumes(current => [created, ...current.filter(item => item.id !== created.id)]);
      try { onSavedVariant?.(created); } catch { setError('CV đã được lưu; chưa cập nhật được thông báo giao diện. Hãy xem biên nhận và Kho CV.'); }
    } catch (cause) {
      if (mounted.current) setError(`${(cause as Error).message || 'Chưa xác nhận được kết quả lưu.'} Kiểm tra Kho CV trước khi thử lưu lại để tránh tạo phiên bản trùng.`);
    } finally { pending.current = false; if (mounted.current) setBusy(null); }
  }

  async function copy() {
    if (!fresh || !result || pending.current) return;
    const cv = result.tailoredResume;
    const markdown = [`# ${cv.name}`, `Mục tiêu: ${cv.targetRole || ''}`, '## Tóm tắt', cv.summary, '## Kinh nghiệm', ...cv.experiences.map(item => [`### ${item.role} — ${item.company} (${item.period})`, ...item.bulletPoints.map(text => `- ${text}`), ...(item.technologies?.length ? [`Công nghệ: ${item.technologies.join(', ')}`] : [])].join('\n')), '## Kỹ năng', ...cv.skillGroups.map(group => `- ${group.category}: ${group.skills.join(', ')}`)].join('\n\n');
    setCopyStatus(null);
    try { await navigator.clipboard.writeText(markdown); if (mounted.current) setCopyStatus({ text: 'Đã sao chép Markdown. Chưa gửi CV tới nhà tuyển dụng.', failed: false }); }
    catch { if (mounted.current) setCopyStatus({ text: 'Không thể sao chép. Bạn có thể chọn nội dung trong phần Xem trước CV để sao chép thủ công.', failed: true }); }
  }

  if (!isOpen) return null;
  const originalScore = result?.originalAts?.score ?? null;
  const tailoredScore = result?.tailoredAts?.score ?? null;
  return <Dialog title="May đo CV theo JD" page={page} wide busy={Boolean(busy)} onClose={close}>
    <div className="context-workspace tailor-workspace">
      <p className="context-intro">Đặt tên và vị trí mục tiêu cho một phiên bản CV; đối chiếu từ khóa từ dữ liệu bạn cung cấp. Công cụ giữ nguyên kinh nghiệm, kỹ năng và tóm tắt, không xác minh năng lực hoặc bảo đảm tăng điểm ATS.</p>
      {!available && <div role="alert" className="context-notice">Hồ sơ hoặc JD nguồn đã thay đổi hay không còn khả dụng. Bản nháp được giữ; hãy quay lại kiểm tra trước khi mở lượt mới.</div>}
      {loadingResumes && <p role="status">Đang tải thư viện CV…</p>}
      {loadError && <div role="alert" className="context-notice"><p>{loadError}</p><Button kind="secondary" onClick={() => void loadResumes()} disabled={loadingResumes || Boolean(busy)}>Thử tải lại thư viện</Button></div>}
      {!loadingResumes && !loadError && !resumes.length && <p role="status">Thư viện CV đang trống. Thêm CV của bạn trước khi phân tích.</p>}
      {!loadingResumes && !loadError && selectedId && !source && <p role="alert">Phiên bản CV đã chọn không còn trong thư viện. Không chọn CV khác làm thay thế.</p>}
      <div className="context-actions"><a href="#f/resume" target="_blank" rel="noopener noreferrer">Mở Kho CV (tab mới)</a><Button kind="secondary" onClick={() => void loadResumes()} disabled={loadingResumes || Boolean(busy)}>Tải lại thư viện</Button></div>
      <div className="context-form-grid">
        <Field label="CV nguồn"><select disabled={busy === 'save' || loadingResumes} value={selectedId} onChange={event => { setLocalId(event.target.value); onResume?.(event.target.value); }}><option value="">Chọn một CV</option>{selectedId && !source && <option value={selectedId}>CV đã chọn không còn khả dụng</option>}{resumes.map(item => <option key={item.id} value={item.id}>{item.name}{item.isMaster ? ' · CV chính' : ''}</option>)}</select></Field>
        <Field label="Công ty mục tiêu"><input value={inputCompany} disabled={busy === 'save'} onChange={event => setCompany(event.target.value)} /></Field>
        <Field label="Vị trí mục tiêu"><input value={inputPosition} disabled={busy === 'save'} onChange={event => setPosition(event.target.value)} /></Field>
      </div>
      <Field label="Mô tả công việc đã kiểm chứng"><textarea rows={6} value={description} disabled={busy === 'save'} onChange={event => setDescription(event.target.value)} /></Field>
      <div className="context-actions"><Button onClick={() => void tailor()} disabled={Boolean(busy) || loadingResumes || Boolean(loadError) || !source || !available}>Phân tích và xem trước</Button></div>
      {busy && <p role="status">{busy === 'save' ? 'Đang lưu phiên bản mới. Chưa rời trang cho tới khi có kết quả.' : 'Đang phân tích. Thay đổi đầu vào sẽ làm kết quả đang chờ mất hiệu lực.'}</p>}
      {error && <div role="alert" className="context-notice"><p>{error}</p><Button kind="secondary" onClick={() => void (lastAction === 'save' ? save() : tailor())} disabled={Boolean(busy) || !available || Boolean(loadError) || loadingResumes || !source || (lastAction === 'save' && (!fresh || Boolean(receipt)))}>{lastAction === 'save' ? 'Tôi đã kiểm tra Kho CV, thử lưu lại' : 'Thử phân tích lại'}</Button></div>}
      <nav className="context-panel-nav" aria-label="Các phần may đo CV">{([['diff', 'Khác biệt'], ['tailored', 'Xem trước CV'], ['keywords', 'Từ khóa']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={activePanel === key} onClick={() => onPanel ? onPanel(key) : setLocalPanel(key)}>{label}</button>)}</nav>
      {!result && <p>Chưa có kết quả. Chọn CV nguồn và phân tích JD để xem trước; chưa lưu phiên bản mới.</p>}
      {result && <>
        {!fresh && <p role="status" className="context-notice">Đầu vào hoặc thư viện đã thay đổi. Kết quả cũ chỉ để đối chiếu; cần phân tích lại trước khi sao chép hoặc lưu.</p>}
        <div className="context-result" aria-label="Điểm đối chiếu từ khóa"><p>CV nguồn: {originalScore === null ? 'Chưa đủ dữ liệu' : `${originalScore}/100`} · Phiên bản xem trước: {tailoredScore === null ? 'Chưa đủ dữ liệu' : `${tailoredScore}/100`}</p>{originalScore !== null && tailoredScore !== null && <p>Chênh lệch: {tailoredScore - originalScore} điểm. Không phải xác suất được tuyển.</p>}</div>
        {activePanel === 'diff' && <section aria-labelledby="tailor-diff-heading"><h2 id="tailor-diff-heading">Khác biệt nội dung</h2>{result.diffs.length ? result.diffs.map((item, index) => <div className="context-result" key={index}><h3>{item.section}</h3>{item.originalText && <p>Bản gốc: {item.originalText}</p>}<p>Bản xem trước: {item.tailoredText}</p>{item.reason && <p>{item.reason}</p>}</div>) : <p>Không thay đổi nội dung tóm tắt, kinh nghiệm hoặc kỹ năng. Tên phiên bản và vị trí mục tiêu đã được đặt theo thông tin bạn nhập.</p>}</section>}
        {activePanel === 'tailored' && <section aria-labelledby="tailor-preview-heading" className="context-result"><h2 id="tailor-preview-heading">{result.tailoredResume.name}</h2><p>{result.tailoredResume.targetRole}</p><h3>Tóm tắt</h3><p>{result.tailoredResume.summary || 'Chưa có tóm tắt trong CV nguồn.'}</p><h3>Kinh nghiệm</h3>{!result.tailoredResume.experiences.length && <p>CV nguồn chưa có kinh nghiệm.</p>}{result.tailoredResume.experiences.map((item, index) => <div key={index}><strong>{item.role} · {item.company}</strong><p>{item.period}</p><ul>{item.bulletPoints.map((text, bullet) => <li key={bullet}>{text}</li>)}</ul>{item.technologies?.length ? <p>Công cụ: {item.technologies.join(', ')}</p> : null}</div>)}<h3>Kỹ năng</h3>{!result.tailoredResume.skillGroups.length && <p>CV nguồn chưa có kỹ năng.</p>}{result.tailoredResume.skillGroups.map((group, index) => <p key={index}>{group.category}: {group.skills.join(', ')}</p>)}</section>}
        {activePanel === 'keywords' && <section aria-labelledby="tailor-keywords-heading"><h2 id="tailor-keywords-heading">Đối chiếu từ khóa trong CV nguồn</h2><p>{result.keywordCoverage.filter(item => item.matched).length}/{result.keywordCoverage.length} từ khóa được tìm thấy. Từ khóa chưa có không được tự thêm vào CV.</p><ul className="context-result">{result.keywordCoverage.map((item, index) => <li key={index}>{item.keyword}: {item.matched ? 'Đã tìm thấy' : 'Chưa tìm thấy'}{item.foundIn.length ? ` · ${item.foundIn.join(', ')}` : ''}</li>)}</ul></section>}
        <ul>{result.tailoringNotes.map((text, index) => <li key={index}>{text}</li>)}</ul>
        <div className="context-actions"><Button kind="secondary" onClick={() => void copy()} disabled={!fresh || Boolean(busy)}>Sao chép Markdown</Button><Button onClick={() => void save()} disabled={!fresh || Boolean(busy) || Boolean(receipt)}>Lưu thành bản CV mới</Button></div>
        {receipt && <div role="status" className="context-result" aria-label="Biên nhận lưu CV"><p>Đã lưu phiên bản “{receipt.name}”. CV nguồn và lựa chọn CV chính được giữ nguyên.</p><a href="#f/resume" target="_blank" rel="noopener noreferrer">Xem Kho CV (tab mới)</a><p>Không tạo lại phiên bản này trong cùng lượt xem trước.</p></div>}
      </>}
      {copyStatus && <p role={copyStatus.failed ? 'alert' : 'status'}>{copyStatus.text}</p>}
      {!page && <Button kind="secondary" onClick={close} disabled={Boolean(busy)}>Đóng</Button>}
    </div>
  </Dialog>;
}
