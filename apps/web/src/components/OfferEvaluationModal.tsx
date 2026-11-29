import { useEffect, useRef, useState } from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import {
  validateOfferEvaluationInput, validateCounterOfferInput,
  type OfferEvaluationDTO, type OfferComparisonMatrixDTO, type CounterOfferScriptDTO,
  type NegotiationTone, type OfferEvaluationInput, type OfferWorkplaceFactorsDTO
} from '@jobtrack/contract';
import { aiRepository } from '../data';
import type { Application } from '../domain';
import { Button, Dialog, Field } from './ui';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';

export type OfferPanel = 'breakdown' | 'factors' | 'compare' | 'negotiate';
type MoneyKey = 'baseSalaryMonthly' | 'bonusMonthsPerYear' | 'annualBonusCash' | 'stockOptionsOrEquityAnnual' | 'allowanceMonthly';
type RatingKey = keyof OfferWorkplaceFactorsDTO | 'compensationSatisfaction';
type OfferDraft = { currency: '' | 'VND' | 'USD'; money: Record<MoneyKey, string>; ratings: Record<RatingKey, string> };
type Action = 'evaluate' | 'compare' | 'negotiate';
const moneyLabels: Record<MoneyKey, string> = {
  baseSalaryMonthly: 'Lương cơ bản tháng (gross)', bonusMonthsPerYear: 'Số tháng thưởng mỗi năm',
  annualBonusCash: 'Thưởng tiền mặt mỗi năm', stockOptionsOrEquityAnnual: 'Cổ phiếu hoặc ESOP quy đổi mỗi năm', allowanceMonthly: 'Phụ cấp mỗi tháng'
};
const ratingLabels: Record<RatingKey, string> = {
  compensationSatisfaction: 'Mức phù hợp của thù lao', workLifeBalance: 'Cân bằng công việc và cuộc sống',
  careerGrowth: 'Cơ hội phát triển', teamAndCulture: 'Đội ngũ và văn hóa', remoteFlexibility: 'Mức độ linh hoạt',
  companyReputationAndStability: 'Uy tín và độ ổn định (chỉ để tham khảo)', healthAndBenefits: 'Phúc lợi'
};
const panels: Array<[OfferPanel, string]> = [['breakdown', 'Thu nhập'], ['factors', 'Tự đánh giá'], ['compare', 'So sánh offer'], ['negotiate', 'Soạn đàm phán']];

function blankDraft(): OfferDraft {
  return { currency: '', money: { baseSalaryMonthly: '', bonusMonthsPerYear: '', annualBonusCash: '', stockOptionsOrEquityAnnual: '', allowanceMonthly: '' }, ratings: { compensationSatisfaction: '', workLifeBalance: '', careerGrowth: '', teamAndCulture: '', remoteFlexibility: '', companyReputationAndStability: '', healthAndBenefits: '' } };
}

function makeInput(app: Application, draft: OfferDraft): OfferEvaluationInput {
  if (!draft.currency) throw new Error('Cần chọn đơn vị tiền tệ đã xác nhận.');
  const compensation = { currency: draft.currency, ...Object.fromEntries(Object.entries(draft.money).filter(([, value]) => value.trim() !== '').map(([key, value]) => [key, Number(value)])) };
  const workplaceFactors = Object.fromEntries(Object.entries(draft.ratings).filter(([key, value]) => key !== 'compensationSatisfaction' && value !== '').map(([key, value]) => [key, Number(value)]));
  const validation = validateOfferEvaluationInput({
    applicationId: app.id, company: app.company, position: app.position, compensation, workplaceFactors,
    ...(draft.ratings.compensationSatisfaction === '' ? {} : { compensationSatisfaction: Number(draft.ratings.compensationSatisfaction) })
  });
  if (!validation.ok) throw new Error(Object.values(validation.errors).join(' '));
  return validation.data;
}

function DraftFields({ draft, money = true, ratings = false, onChange }: { draft: OfferDraft; money?: boolean; ratings?: boolean; onChange: (draft: OfferDraft) => void }) {
  return <div className="offer-form-grid">
    {money && <>
      <Field label="Đơn vị tiền tệ"><select value={draft.currency} onChange={event => onChange({ ...draft, currency: event.target.value as OfferDraft['currency'] })}><option value="">Chọn tiền tệ</option><option value="VND">VND</option><option value="USD">USD</option></select></Field>
      {(Object.entries(moneyLabels) as Array<[MoneyKey, string]>).map(([key, label]) => <Field key={key} label={label} help={key === 'baseSalaryMonthly' ? 'Số tiền gross mỗi tháng, lớn hơn 0.' : key === 'bonusMonthsPerYear' ? 'Để trống nếu chưa biết; nhập 0 nếu đã xác nhận không có thưởng tháng.' : 'Cùng đơn vị tiền tệ đã chọn. Trống là chưa biết; 0 là đã xác nhận không có.'}><input type="number" min={0} max={key === 'bonusMonthsPerYear' ? 12 : undefined} step="any" value={draft.money[key]} onChange={event => onChange({ ...draft, money: { ...draft.money, [key]: event.target.value } })} /></Field>)}
    </>}
    {ratings && (Object.entries(ratingLabels) as Array<[RatingKey, string]>).map(([key, label]) => <Field key={key} label={label}><select value={draft.ratings[key]} onChange={event => onChange({ ...draft, ratings: { ...draft.ratings, [key]: event.target.value } })}><option value="">Chưa đánh giá</option>{Array.from({ length: 10 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}/10</option>)}</select></Field>)}
  </div>;
}

function moneyText(result: OfferEvaluationDTO, amount: number): string {
  if (result.compensation.unconfirmedFields?.includes('currency')) return `${amount.toLocaleString('vi-VN')} · chưa xác nhận tiền tệ`;
  return new Intl.NumberFormat(result.compensation.currency === 'USD' ? 'en-US' : 'vi-VN', { style: 'currency', currency: result.compensation.currency, maximumFractionDigits: 2 }).format(amount);
}

export default function OfferEvaluationModal({ application, allOffers = [], onClose, notify, page = false, panel, onPanel, available = true, registerGuard }: {
  application: Application; allOffers?: Application[]; onClose: () => void; notify?: (message: string, error?: boolean) => void;
  page?: boolean; panel?: OfferPanel; onPanel?: (panel: OfferPanel) => void; available?: boolean; registerGuard?: RegisterWorkspaceGuard;
}) {
  const [localPanel, setLocalPanel] = useState<OfferPanel>('breakdown');
  const activePanel = panel ?? localPanel;
  const [drafts, setDrafts] = useState<Record<string, OfferDraft>>(() => ({ [application.id]: blankDraft() }));
  const [selectedIds, setSelectedIds] = useState([application.id]);
  const snapshots = useRef(new Map([[application.id, application]]));
  const draft = drafts[application.id] ?? blankDraft();
  const [evaluation, setEvaluation] = useState<OfferEvaluationDTO | null>(null);
  const [evaluationKey, setEvaluationKey] = useState('');
  const [matrix, setMatrix] = useState<OfferComparisonMatrixDTO | null>(null);
  const [matrixKey, setMatrixKey] = useState('');
  const [script, setScript] = useState<CounterOfferScriptDTO | null>(null);
  const [scriptKey, setScriptKey] = useState('');
  const generatedText = useRef('');
  const [target, setTarget] = useState('');
  const [tone, setTone] = useState<NegotiationTone>('polite_confident');
  const [strengths, setStrengths] = useState('');
  const [competitorId, setCompetitorId] = useState('');
  const [competitorConfirmed, setCompetitorConfirmed] = useState(false);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const [lastAction, setLastAction] = useState<Action>('evaluate');
  const [copyMessage, setCopyMessage] = useState('');
  const pending = useRef(false);
  const mounted = useRef(true);
  const contextKey = JSON.stringify([application.id, application.company, application.position, available]);
  const inputsKey = JSON.stringify([contextKey, draft]);
  const selectedContexts = selectedIds.map(id => allOffers.find(app => app.id === id && app.status === 'Offer'));
  const comparisonKey = JSON.stringify([contextKey, selectedIds.map((id, index) => [id, selectedContexts[index]?.company, selectedContexts[index]?.position, drafts[id]])]);
  const negotiationKey = JSON.stringify([inputsKey, comparisonKey, target, tone, strengths, competitorId, competitorConfirmed]);
  const keys = { evaluate: inputsKey, compare: comparisonKey, negotiate: negotiationKey };
  const currentKeys = useRef(keys);
  currentKeys.current = keys;
  const dirty = Object.values(drafts).some(item => item.currency !== '' || Object.values(item.money).some(Boolean) || Object.values(item.ratings).some(Boolean)) || selectedIds.length > 1 || Boolean(target || strengths || script);
  const canDiscard = useWorkspaceGuard(dirty, Boolean(busy), registerGuard);
  const close = () => { if (!pending.current && canDiscard()) onClose(); };
  const identitiesValid = selectedIds.every((id, index) => {
    const actual = selectedContexts[index];
    const original = snapshots.current.get(id);
    return actual && original && actual.company === original.company && actual.position === original.position;
  });
  const choices = [...allOffers, ...selectedIds.filter(id => !allOffers.some(app => app.id === id)).map(id => snapshots.current.get(id)!).filter(Boolean)];
  const competitors = matrix && matrixKey === comparisonKey && identitiesValid ? matrix.offers.filter(offer => offer.applicationId && offer.applicationId !== application.id && offer.compensation.isComplete === true && offer.compensation.currency === evaluation?.compensation.currency) : [];

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  function updateDraft(id: string, value: OfferDraft) {
    setDrafts(current => ({ ...current, [id]: value }));
    setEvaluation(null);
    setMatrix(null);
    setError('');
    setCopyMessage('');
  }

  function selectOffer(app: Application, checked: boolean) {
    snapshots.current.set(app.id, app);
    setSelectedIds(current => checked ? [...current, app.id] : current.filter(id => id !== app.id));
    setDrafts(current => current[app.id] ? current : { ...current, [app.id]: blankDraft() });
    setMatrix(null);
    setError('');
  }

  async function execute<T>(action: Action, request: () => Promise<T>, accept: (result: T, key: string) => void) {
    if (pending.current || !available) return;
    const key = currentKeys.current[action];
    pending.current = true;
    setBusy(action);
    setError('');
    setLastAction(action);
    try {
      const result = await request();
      if (!mounted.current) return;
      if (currentKeys.current[action] !== key) { setError('Dữ liệu đã thay đổi. Kết quả cũ đã được bỏ qua; hãy kiểm tra và thực hiện lại.'); return; }
      accept(result, key);
    } catch (cause) {
      if (mounted.current) setError((cause as Error).message || 'Chưa thể hoàn tất thao tác. Nội dung nhập vẫn được giữ.');
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  function calculate() {
    if (pending.current || !available) return;
    setLastAction('evaluate');
    try {
      const input = makeInput(application, draft);
      void execute('evaluate', () => aiRepository.evaluateOffer(input), (result, key) => { setEvaluation(result); setEvaluationKey(key); });
    } catch (cause) { setError((cause as Error).message); }
  }

  function compare() {
    if (pending.current || !available) return;
    setLastAction('compare');
    try {
      if (selectedIds.length < 2 || !identitiesValid) throw new Error('Cần ít nhất hai hồ sơ Offer còn khả dụng, đúng danh tính. Bỏ chọn hồ sơ đã đổi hoặc không còn quyền truy cập.');
      const offers = selectedIds.map((id, index) => makeInput(selectedContexts[index]!, drafts[id] ?? blankDraft()));
      void execute('compare', () => aiRepository.compareOffers({ offers }), (result, key) => { setMatrix(result); setMatrixKey(key); });
    } catch (cause) { setError((cause as Error).message); }
  }

  function generate() {
    if (pending.current || !available) return;
    setLastAction('negotiate');
    try {
      if (!evaluation || evaluationKey !== inputsKey) throw new Error('Hãy tính lại thu nhập từ dữ liệu đã xác nhận trước khi tạo bản nháp.');
      const other = competitors.find(offer => offer.applicationId === competitorId);
      if (competitorId && (!other || !competitorConfirmed)) throw new Error('Cần xác nhận lời mời khác còn khả dụng, đầy đủ và cùng tiền tệ trước khi nhắc trong bản nháp.');
      const validation = validateCounterOfferInput({ offer: evaluation, targetSalary: target.trim() === '' ? undefined : Number(target), tone,
        keyStrengths: strengths.split('\n').map(text => text.trim()).filter(Boolean),
        ...(other && competitorId ? { competitiveOffer: { company: other.company, position: other.position, annualTotalCompensation: other.compensation.annualTotalCompensation, currency: other.compensation.currency, confirmed: competitorConfirmed } } : {})
      });
      if (!validation.ok) throw new Error(Object.values(validation.errors).join(' '));
      const edited = script && JSON.stringify([script.emailSubject, script.emailBody, script.shortScriptForCall]) !== generatedText.current;
      if (edited && !window.confirm('Bản nháp đàm phán đã được chỉnh sửa. Thay bằng mẫu mới?')) return;
      void execute('negotiate', () => aiRepository.generateCounterOffer(validation.data), (result, key) => { setScript(result); setScriptKey(key); generatedText.current = JSON.stringify([result.emailSubject, result.emailBody, result.shortScriptForCall]); });
    } catch (cause) { setError((cause as Error).message); }
  }

  async function copy(text: string) {
    setCopyMessage('');
    try { await navigator.clipboard.writeText(text); if (mounted.current) setCopyMessage('Đã sao chép nội dung đã chọn.'); }
    catch { if (mounted.current) setCopyMessage('Không thể sao chép. Bạn có thể chọn và sao chép nội dung thủ công.'); }
  }

  const retry = lastAction === 'evaluate' ? calculate : lastAction === 'compare' ? compare : generate;
  const staleScript = Boolean(script && scriptKey !== negotiationKey);

  return <Dialog title="Đánh giá Offer" page={page} wide onClose={close} busy={Boolean(busy)}>
    <div className="offer-workspace">
      <p className="offer-context">{application.position} · {application.company}</p>
      <p className="offer-help">Công cụ tính từ số liệu bạn xác nhận và điểm bạn tự đánh giá. Nội dung nhập chưa được lưu; không phải dữ liệu khảo sát thị trường hay khuyến nghị nhận việc.</p>
      {!available && <div role="alert" className="offer-notice"><p>Hồ sơ đã đổi thông tin, trạng thái hoặc không còn khả dụng. Bản nháp được giữ; các yêu cầu mới đã bị chặn. Quay lại hồ sơ để kiểm tra trước khi mở lượt mới.</p></div>}
      <nav className="offer-panel-nav" aria-label="Các phần của Offer">{panels.map(([key, label]) => <button key={key} type="button" aria-pressed={activePanel === key} onClick={() => onPanel ? onPanel(key) : setLocalPanel(key)}>{label}</button>)}</nav>
      {busy && <p role="status">Đang xử lý. Chỉnh sửa đầu vào sẽ làm kết quả đang chờ không còn hiệu lực.</p>}
      {error && <div role="alert" className="offer-notice"><p>{error}</p><Button kind="secondary" onClick={retry} disabled={Boolean(busy) || !available}><RotateCcw size={16} aria-hidden="true" />Thử lại thao tác</Button></div>}

      {activePanel === 'breakdown' && <section aria-labelledby="offer-money-heading">
        <h2 id="offer-money-heading">Thu nhập từ các khoản đã nhập</h2>
        {application.salary && <p className="offer-help">Lương ghi trong hồ sơ: {application.salary}. Xác nhận lại đơn vị, kỳ trả và gross/net trước khi nhập số tiền mỗi tháng.</p>}
        <DraftFields draft={draft} onChange={value => updateDraft(application.id, value)} />
        <Button onClick={calculate} disabled={Boolean(busy) || !available}>Tính thu nhập</Button>
        {evaluation && evaluationKey === inputsKey && <div className="offer-result" aria-label="Kết quả tính thu nhập">
          <h3>{evaluation.compensation.isComplete ? 'Tổng từ các khoản đã xác nhận' : 'Tạm tính từ các khoản đã nhập'}</h3>
          <strong className="offer-total">{moneyText(evaluation, evaluation.compensation.annualSubtotal ?? evaluation.compensation.annualTotalCompensation)} / năm</strong>
          {!evaluation.compensation.isComplete && <p>Còn khoản chưa xác nhận: {evaluation.compensation.unconfirmedFields?.map(key => key === 'currency' ? 'đơn vị tiền tệ' : moneyLabels[key]).join(', ')}. Phần trống không được coi là đã xác nhận bằng 0.</p>}
          <dl><div><dt>Lương và phụ cấp tháng đã nhập</dt><dd>{moneyText(evaluation, evaluation.breakdownSummary.monthlyGross)}</dd></div><div><dt>Phần lương và phụ cấp quy ra năm</dt><dd>{moneyText(evaluation, evaluation.breakdownSummary.annualGuaranteed)}</dd></div><div><dt>Thưởng và cổ phiếu quy ra năm</dt><dd>{moneyText(evaluation, evaluation.breakdownSummary.annualVariable)}</dd></div></dl>
          <p className="offer-help">Đây là phép tính theo dữ liệu bạn nhập, không xác nhận nghĩa vụ chi trả hoặc tính bảo đảm của các khoản này.</p>
        </div>}
      </section>}

      {activePanel === 'factors' && <section aria-labelledby="offer-factors-heading">
        <h2 id="offer-factors-heading">Bạn tự đánh giá</h2>
        <p className="offer-help">Trống nghĩa là chưa biết. Uy tín và độ ổn định chỉ được hiển thị để tham khảo, không nằm trong điểm tổng hợp.</p>
        <DraftFields draft={draft} money={false} ratings onChange={value => updateDraft(application.id, value)} />
        <p className="offer-help">Hồ sơ trọng số cá nhân mặc định: thù lao 40%, phát triển 20%, cân bằng 15%, văn hóa 10%, linh hoạt 10%, phúc lợi 5%.</p>
        <Button onClick={calculate} disabled={Boolean(busy) || !available}>Tính điểm tự đánh giá</Button>
        {evaluation && evaluationKey === inputsKey && <div className="offer-result"><h3>{evaluation.weightedScore === null ? 'Chưa đủ dữ liệu đánh giá' : `Điểm theo đánh giá của bạn: ${evaluation.weightedScore}/100`}</h3><p>Đã nhập {evaluation.assessment?.providedDimensionCount ?? 0}/6 nhóm có trọng số.</p>{evaluation.assessment?.missingDimensions.length ? <p>Còn thiếu: {evaluation.assessment.missingDimensions.map(key => ratingLabels[key]).join(', ')}.</p> : null}<ul>{[...evaluation.pros, ...evaluation.cons].map(text => <li key={text}>{text}</li>)}</ul></div>}
      </section>}

      {activePanel === 'compare' && <section aria-labelledby="offer-compare-heading">
        <h2 id="offer-compare-heading">So sánh lời mời đang có</h2>
        <p className="offer-help">Chọn hồ sơ thực tế và nhập riêng số liệu đã xác nhận cho từng lời mời. Không tạo offer đối thủ hoặc quy đổi tiền tệ thay bạn.</p>
        {allOffers.length < 2 && <p role="status">Chưa có lời mời thứ hai để so sánh. Giữ hồ sơ thực tế khi có thêm Offer.</p>}
        <div className="offer-choice-list">{choices.map(app => <label key={app.id}><input type="checkbox" checked={selectedIds.includes(app.id)} onChange={event => selectOffer(app, event.target.checked)} />{app.company} · {app.position}{!allOffers.some(current => current.id === app.id) ? ' · không còn khả dụng' : ''}</label>)}</div>
        {selectedIds.map(id => {
          const app = snapshots.current.get(id);
          return app ? <details key={id} className="offer-compare-input"><summary>{app.company} · {app.position}</summary><fieldset><legend>Số liệu của {app.company} · {app.position}</legend><DraftFields draft={drafts[id] ?? blankDraft()} ratings onChange={value => updateDraft(id, value)} /></fieldset></details> : null;
        })}
        <Button onClick={compare} disabled={Boolean(busy) || !available || selectedIds.length < 2}>So sánh dữ liệu đã nhập</Button>
        {matrix && matrixKey !== comparisonKey && <p role="status">Hồ sơ so sánh đã thay đổi. Kết quả cũ không còn hiệu lực; hãy kiểm tra các hồ sơ được chọn và so sánh lại.</p>}
        {matrix && matrixKey === comparisonKey && <div className="offer-result"><p>{matrix.recommendationSummary}</p><div className="offer-table-region" role="region" aria-label="Bảng so sánh lời mời" tabIndex={0}><table><thead><tr><th scope="col">Hồ sơ</th><th scope="col">Thu nhập năm</th><th scope="col">Điểm tự đánh giá</th><th scope="col">Thứ hạng</th></tr></thead><tbody>{matrix.offers.map((offer, index) => <tr key={offer.applicationId ?? index}><th scope="row">{offer.company}<br />{offer.position}</th><td>{moneyText(offer, offer.compensation.annualTotalCompensation)}{!offer.compensation.isComplete && <span> · chưa đầy đủ</span>}</td><td>{offer.weightedScore === null ? 'Chưa đủ dữ liệu' : `${offer.weightedScore}/100`}</td><td>{matrix.comparability?.rankingAvailable ? matrix.rankedOffers.find(row => row.offer.applicationId === offer.applicationId)?.rank ?? '—' : 'Chưa xếp hạng'}</td></tr>)}</tbody></table></div></div>}
      </section>}

      {activePanel === 'negotiate' && <section aria-labelledby="offer-negotiate-heading">
        <h2 id="offer-negotiate-heading">Soạn bản nháp trao đổi đãi ngộ</h2>
        <p className="offer-help">Tính thu nhập trước, nhập mức mong muốn và rà soát nội dung trước khi dùng. Công cụ chỉ soạn mẫu, không gửi email hoặc xác nhận nhận việc.</p>
        <div className="offer-form-grid"><Field label="Lương cơ bản tháng mong muốn"><input type="number" min={0} step="any" value={target} onChange={event => setTarget(event.target.value)} /></Field><Field label="Giọng văn"><select value={tone} onChange={event => setTone(event.target.value as NegotiationTone)}><option value="polite_confident">Lịch sự</option><option value="collaborative">Hợp tác</option><option value="firm_competitive">Rõ ràng</option></select></Field><Field label="Điểm bạn muốn trao đổi (mỗi dòng một ý, tùy chọn)"><textarea rows={3} value={strengths} onChange={event => setStrengths(event.target.value)} /></Field><Field label="Lời mời khác đã so sánh (tùy chọn)"><select value={competitorId} onChange={event => { setCompetitorId(event.target.value); setCompetitorConfirmed(false); }}><option value="">Không nhắc lời mời khác</option>{competitors.map(offer => <option key={offer.applicationId} value={offer.applicationId}>{offer.company} · {offer.position}</option>)}</select></Field></div>
        {competitorId && <label className="offer-confirm"><input type="checkbox" checked={competitorConfirmed} onChange={event => setCompetitorConfirmed(event.target.checked)} />Tôi đã xác nhận lời mời khác, số liệu và quyền đề cập thông tin này.</label>}
        {(!evaluation || evaluationKey !== inputsKey) && <p>Chưa có kết quả thu nhập hiện tại. Mở phần Thu nhập để tính từ dữ liệu đã xác nhận.</p>}
        <Button onClick={generate} disabled={Boolean(busy) || !available || !evaluation || evaluationKey !== inputsKey}>Tạo bản nháp đàm phán</Button>
        {script && <div className="offer-script-editor">
          {staleScript && <p role="status">Đầu vào đã thay đổi. Bản nháp cũ được giữ để bạn rà soát, chưa được tạo lại theo đầu vào mới.</p>}
          <Field label="Tiêu đề thư"><input disabled={busy === 'negotiate'} value={script.emailSubject} onChange={event => setScript({ ...script, emailSubject: event.target.value })} /></Field>
          <Field label="Nội dung thư đàm phán"><textarea disabled={busy === 'negotiate'} rows={12} value={script.emailBody} onChange={event => setScript({ ...script, emailBody: event.target.value })} /></Field>
          <Button kind="secondary" onClick={() => void copy(`${script.emailSubject}\n\n${script.emailBody}`)}><Copy size={16} aria-hidden="true" />Sao chép thư</Button>
          <Field label="Nội dung trao đổi qua điện thoại"><textarea disabled={busy === 'negotiate'} rows={5} value={script.shortScriptForCall} onChange={event => setScript({ ...script, shortScriptForCall: event.target.value })} /></Field>
          <Button kind="secondary" onClick={() => void copy(script.shortScriptForCall)}><Copy size={16} aria-hidden="true" />Sao chép lời thoại</Button>
          {copyMessage && <p role={copyMessage.startsWith('Không thể') ? 'alert' : 'status'}>{copyMessage}</p>}
          <ul>{script.talkingPoints.map(text => <li key={text}>{text}</li>)}</ul>
          {script.leverageItems.length > 0 && <ul>{script.leverageItems.map(text => <li key={text}>{text}</li>)}</ul>}
          <p className="offer-help">{script.walkAwayAdvice}</p>
        </div>}
      </section>}
      {!page && <div className="offer-dialog-actions"><Button kind="secondary" onClick={close} disabled={Boolean(busy)}>Đóng</Button></div>}
    </div>
  </Dialog>;
}
