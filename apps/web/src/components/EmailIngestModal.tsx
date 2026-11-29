import { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Calendar,
  Building2,
  Briefcase,
  CheckCircle2,
  Video,
  ArrowRight,
  ExternalLink,
  AlertCircle,
  FileCheck,
  RotateCcw,
  Radar
} from 'lucide-react';
import type {
  EmailCategory,
  EmailIngestProposalDTO,
  EmailIngestApplyResultDTO
} from '@jobtrack/contract';
import { validateEmailApplyInput, isValidIsoInstant, isValidIanaTimezone } from '@jobtrack/contract';
import { emailIngestRepository } from '../data';
import { labels } from '../domain';
import { Button, Dialog } from './ui';
import { SubscriptionsModal } from './SubscriptionsModal';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';

interface Props {
  isOpen?: boolean;
  page?: boolean;
  onClose: () => void;
  onSuccess: () => void;
  notify: (msg: string, error?: boolean) => void;
  initialTab?: 'email' | 'radar';
  registerGuard?: RegisterWorkspaceGuard;
}

const EMAIL_PRESETS = [
  {
    label: 'Mời PV Shopee (Meet)',
    subject: 'Thư mời phỏng vấn kỹ thuật - Shopee',
    sender: 'recruitment@shopee.vn',
    content: `Chào bạn,
Phòng Tuyển dụng Shopee trân trọng gửi thư mời bạn tham gia vòng phỏng vấn chuyên môn cho vị trí Backend Developer.
Thời gian: 14:00 ngày 28/11/2026.
Phòng họp trực tuyến Google Meet: https://meet.google.com/abc-defg-hij
Người liên hệ: Chị Mai Phương (HR)
Email: phuong.mai@shopee.vn
SĐT: 0987112233
Vui lòng xác nhận sự tham dự trước 12:00 ngày 27/11/2026.`
  },
  {
    label: 'Thư Offer Tiki (45M)',
    subject: 'Official Job Offer - Tiki Corporation',
    sender: 'talent@tiki.vn',
    content: `Kính gửi bạn,
Thay mặt Tiki Corporation, chúng tôi rất vui mừng thông báo bạn đã trúng tuyển vị trí Senior React Engineer.
Đính kèm là thư mời nhận việc chính thức (Offer Letter).
Mức lương cơ bản: 45,000,000 VND gross / tháng cùng gói bảo hiểm sức khỏe cao cấp và 15 ngày phép/năm.
Thời gian bắt đầu làm việc dự kiến: 01/12/2026.
Vui lòng phản hồi trước 17:00 ngày 26/11/2026.`
  },
  {
    label: 'Từ chối FPT Software',
    subject: 'Thông báo kết quả ứng tuyển - FPT Software',
    sender: 'hr@fpt.com',
    content: `Chào bạn,
Cảm ơn bạn đã dành thời gian tham gia quy trình phỏng vấn vị trí DevOps Engineer tại FPT Software.
Sau khi cân nhắc kỹ lưỡng, chúng tôi rất tiếc phải thông báo hiện tại hồ sơ của bạn chưa phù hợp nhất với yêu cầu của dự án.
Chúng tôi xin phép lưu trữ hồ sơ của bạn trong hệ thống và sẽ chủ động liên hệ khi có cơ hội phù hợp hơn trong tương lai.
Chúc bạn luôn thành công trên con đường sự nghiệp.`
  },
  {
    label: 'Xác nhận hồ sơ Viettel',
    subject: 'Xác nhận tiếp nhận hồ sơ - Tập đoàn Viettel',
    sender: 'tuyendung@viettel.com.vn',
    content: `Kính gửi ứng viên,
Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel) xin thông báo đã nhận được hồ sơ ứng tuyển vị trí AI Engineer của bạn.
Hồ sơ của bạn đã được chuyển đến Hội đồng Tuyển dụng của Viettel AI Lab.
Bộ phận nhân sự sẽ liên hệ với bạn trong vòng 5 ngày làm việc nếu hồ sơ đáp ứng các tiêu chí vòng sơ loại.
Trân trọng cảm ơn sự quan tâm của bạn đối với Viettel.`
  }
];

export function EmailIngestModal({ isOpen = true, page = false, onClose, onSuccess, notify, initialTab = 'email', registerGuard }: Props) {
  const [subject, setSubject] = useState('');
  const [sender, setSender] = useState('');
  const [emailContent, setEmailContent] = useState('');
  const [parsing, setParsing] = useState(false);
  const parseRequest = useRef(0);
  const sourceRevision = useRef(0);
  const pendingParse = useRef(false);
  const pendingApply = useRef(false);
  const consumed = useRef(false);
  const mounted = useRef(true);
  const contentField = useRef<HTMLTextAreaElement>(null);
  const [proposal, setProposal] = useState<EmailIngestProposalDTO | null>(null);
  const [applying, setApplying] = useState(false);
  const [parseError, setParseError] = useState('');
  const [applyError, setApplyError] = useState('');
  const [receipt, setReceipt] = useState<EmailIngestApplyResultDTO | null>(null);
  const [activeTab, setActiveTab] = useState<'email' | 'radar'>(initialTab);
  const validation = proposal ? validateEmailApplyInput(proposal) : null;
  const canApply = validation?.ok === true;
  const dirty = Boolean(subject || sender || emailContent) && !receipt;
  const canDiscard = useWorkspaceGuard(isOpen && dirty, isOpen && (parsing || applying), registerGuard);
  const close = () => { if (!pendingParse.current && !pendingApply.current && canDiscard()) onClose(); };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; parseRequest.current += 1; };
  }, []);

  if (!isOpen) return null;

  function invalidateProposal() {
    sourceRevision.current += 1;
    consumed.current = false;
    setProposal(null);
    setParseError('');
    setApplyError('');
    setReceipt(null);
  }

  async function handleParse() {
    if (pendingParse.current || pendingApply.current || consumed.current) return;
    if (!emailContent.trim()) {
      setParseError('Vui lòng nhập nội dung email tuyển dụng.');
      return;
    }
    const requestId = ++parseRequest.current;
    const revision = sourceRevision.current;
    pendingParse.current = true;
    setProposal(null);
    setParseError('');
    setApplyError('');
    setParsing(true);
    try {
      const prop = await emailIngestRepository.parseEmail(emailContent, subject, sender);
      if (!mounted.current || requestId !== parseRequest.current || revision !== sourceRevision.current) return;
      setProposal(prop);
    } catch (err) {
      if (!mounted.current || requestId !== parseRequest.current || revision !== sourceRevision.current) return;
      setParseError((err as Error).message || 'Không thể phân tích email.');
    } finally {
      if (mounted.current && requestId === parseRequest.current) {
        pendingParse.current = false;
        setParsing(false);
      }
    }
  }

  async function handleApply() {
    if (!proposal || !canApply || pendingApply.current || pendingParse.current || consumed.current) return;
    pendingApply.current = true;
    setApplyError('');
    setApplying(true);
    try {
      const res = await emailIngestRepository.applyProposal(proposal);
      if (!res.success) throw new Error(res.message || 'Máy chủ chưa xác nhận đã áp dụng đề xuất.');
      if (!mounted.current) return;
      consumed.current = true;
      setReceipt(res);
      setProposal(null);
    } catch (err) {
      if (mounted.current) setApplyError((err as Error).message || 'Chưa nhận được xác nhận áp dụng đề xuất.');
    } finally {
      pendingApply.current = false;
      if (mounted.current) setApplying(false);
    }
    if (consumed.current && mounted.current) {
      notify('Đã nhận kết quả áp dụng email.');
      onSuccess();
    }
  }

  function applyPreset(p: typeof EMAIL_PRESETS[number]) {
    if (pendingApply.current || pendingParse.current) return;
    setSubject(p.subject);
    setSender(p.sender);
    setEmailContent(p.content);
    invalidateProposal();
  }

  function resetEmail() {
    if (pendingApply.current || pendingParse.current) return;
    setSubject('');
    setSender('');
    setEmailContent('');
    invalidateProposal();
    requestAnimationFrame(() => contentField.current?.focus());
  }

  function interviewTime(): string {
    const interview = proposal?.proposedInterview;
    if (!interview || !isValidIsoInstant(interview.at) || !isValidIanaTimezone(interview.timezone)) return 'Chưa xác định ngày giờ hoặc múi giờ hợp lệ';
    return `${new Intl.DateTimeFormat('vi-VN', { timeZone: interview.timezone, dateStyle: 'short', timeStyle: 'short', hour12: false }).format(new Date(interview.at))} · ${interview.timezone} · ${interview.format}`;
  }

  function getCategoryLabel(cat: EmailCategory): string {
    switch (cat) {
      case 'interview_invitation':
        return 'Thư mời phỏng vấn';
      case 'offer':
        return 'Thư mời nhận việc (Offer)';
      case 'rejection':
        return 'Thư từ chối';
      case 'application_ack':
        return 'Xác nhận nhận hồ sơ';
      case 'recruiter_outreach':
        return 'Lời mời kết nối cơ hội';
      case 'general':
      default:
        return 'Email tuyển dụng';
    }
  }

  function getActionLabel(action: EmailIngestProposalDTO['actionType']): string {
    switch (action) {
      case 'create_application':
        return 'Tạo mới hồ sơ ứng tuyển';
      case 'schedule_interview':
        return 'Đề xuất thêm lịch phỏng vấn';
      case 'record_offer':
        return 'Ghi nhận kết quả Offer';
      case 'update_status':
        return 'Cập nhật trạng thái hồ sơ';
      default:
        return 'Cần xác nhận thông tin';
    }
  }

  return (
    <Dialog title="Phân tích email tuyển dụng" onClose={close} busy={parsing || applying} inline page={page}>
      <div className="feature-tabs" role="tablist" aria-label="Nội dung hộp thư">
        <button
          role="tab"
          aria-selected={activeTab === 'email'}
          className={`feature-tab ${activeTab === 'email' ? 'active' : ''}`}
          disabled={applying}
          onClick={() => setActiveTab('email')}
        >
          <Mail size={15} />
          <span>Bóc tách email</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'radar'}
          className={`feature-tab ${activeTab === 'radar' ? 'active' : ''}`}
          disabled={applying || parsing}
          onClick={() => setActiveTab('radar')}
        >
          <Radar size={15} />
          <span>Rada việc làm</span>
        </button>
      </div>

      {activeTab === 'radar' ? (
        <SubscriptionsModal isOpen onClose={close} onScanCompleted={onSuccess} embedded />
      ) : (
      <div className="email-ingest-container">
        <div className="ingest-intro">
          <p>
            Dán email tuyển dụng để đối chiếu công ty, vị trí và lịch hẹn theo quy tắc nhận diện. Kiểm tra lại từng thông tin; JobTrack chỉ cập nhật khi bạn xác nhận áp dụng. Thư thiếu hoặc mơ hồ cần được bổ sung thông tin đã kiểm chứng rồi phân tích lại.
          </p>
        </div>

        {receipt && <section className="email-state-message email-receipt" role="status" aria-label="Kết quả áp dụng email">
          <h2>Đã áp dụng email</h2>
          <p>{receipt.message}</p>
          <div className="email-recovery-actions">
            <a href={`#application/${encodeURIComponent(receipt.applicationId)}`}>Mở hồ sơ vừa cập nhật</a>
            <Button kind="secondary" onClick={resetEmail}>Xử lý email khác</Button>
          </div>
        </section>}

        <fieldset className="email-source-fields" disabled={applying || Boolean(receipt)}>
        <legend className="sr-only">Nội dung email cần đối chiếu</legend>

        <div className="preset-selector-row">
          <span className="preset-label">Mẫu thử nhanh:</span>
          <div className="preset-buttons">
            {EMAIL_PRESETS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                className="preset-btn"
                onClick={() => applyPreset(p)}
                disabled={parsing || applying}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="email-inputs-grid">
          <div className="form-group">
            <label htmlFor="email-subject-input">Tiêu đề email (tùy chọn):</label>
            <input
              id="email-subject-input"
              type="text"
              className="input"
              value={subject}
              onChange={e => { setSubject(e.target.value); invalidateProposal(); }}
              placeholder="VD: Thư mời phỏng vấn kỹ thuật - Shopee"
            />
          </div>

          <div className="form-group">
            <label htmlFor="email-sender-input">Email người gửi (tùy chọn):</label>
            <input
              id="email-sender-input"
              type="text"
              className="input"
              value={sender}
              onChange={e => { setSender(e.target.value); invalidateProposal(); }}
              placeholder="VD: recruitment@shopee.vn"
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="email-content-textarea">Nội dung thư tuyển dụng:</label>
          <textarea
            ref={contentField}
            id="email-content-textarea"
            className="input email-content-area"
            rows={7}
            value={emailContent}
            onChange={e => {
              setEmailContent(e.target.value);
              invalidateProposal();
            }}
            placeholder="Dán toàn bộ nội dung email nhận được tại đây..."
          />
        </div>
        </fieldset>

        {parseError && <div className="email-state-message" role="alert">
          <h2>Chưa phân tích được email</h2>
          <p>{parseError}</p>
          <Button kind="secondary" onClick={handleParse} disabled={parsing || applying}><RotateCcw size={16} aria-hidden="true" />Thử phân tích lại</Button>
        </div>}

        <div className="parse-action-row">
          <Button
            kind="primary"
            onClick={handleParse}
            disabled={parsing || applying || Boolean(receipt) || !emailContent.trim()}
          >
            <Mail size={16} aria-hidden="true" />
            <span>{parsing ? 'Đang phân tích email…' : 'Phân tích & Lập đề xuất'}</span>
          </Button>
        </div>
        {parsing && <p role="status">Đang đối chiếu email. Nếu bạn sửa nội dung, kết quả cũ sẽ được bỏ qua.</p>}

        {proposal && (
          <div className="ingest-proposal-card">
            <div className="proposal-header">
              <div className="proposal-title-box">
                <FileCheck size={20} className="text-blue-600" />
                <div>
                  <h2>{proposal.summary}</h2>
                  <span className="confidence-pill">
                    Nhận diện theo quy tắc · Cần bạn kiểm tra
                  </span>
                </div>
              </div>
              <span className={`action-badge ${proposal.actionType}`}>
                {getActionLabel(proposal.actionType)}
              </span>
            </div>

            <div className="extracted-entities-grid">
              <div className="entity-item">
                <Building2 size={16} />
                <div>
                  <small>Công ty</small>
                  <strong>{proposal.proposedApplication?.company || 'Chưa xác định'}</strong>
                </div>
              </div>

              <div className="entity-item">
                <Briefcase size={16} />
                <div>
                  <small>Vị trí</small>
                  <strong>{proposal.proposedApplication?.position || 'Chưa xác định'}</strong>
                </div>
              </div>

              <div className="entity-item">
                <CheckCircle2 size={16} />
                <div>
                  <small>Trạng thái đề xuất</small>
                  <strong className="status-highlight">
                    {proposal.proposedApplication?.status ? labels[proposal.proposedApplication.status] : 'Chưa xác định'}
                  </strong>
                </div>
              </div>

              {proposal.proposedInterview && (
                <div className="entity-item interview-highlight">
                  <Calendar size={16} />
                  <div>
                    <small>Lịch phỏng vấn</small>
                    <strong>
                      {interviewTime()}
                    </strong>
                  </div>
                </div>
              )}
            </div>

            {proposal.proposedInterview?.location && proposal.proposedInterview.location.startsWith('http') && (
              <div className="meeting-link-box">
                <Video size={16} />
                <span>Link họp:</span>
                <a
                  href={proposal.proposedInterview.location}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="meeting-url"
                >
                  {proposal.proposedInterview.location}
                  <ExternalLink size={13} />
                </a>
              </div>
            )}

            <div className="changes-summary-box">
              <h3>{canApply ? 'Đề xuất sau khi bạn xác nhận:' : 'Thông tin cần xác nhận:'}</h3>
              <ul>
                {proposal.changesSummary.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>

            {!canApply && <div className="email-state-message" role="alert">
              <h3><AlertCircle size={18} aria-hidden="true" />Cần xác nhận trước khi áp dụng</h3>
              <p>{validation && !validation.ok ? validation.message : 'Đề xuất chưa hợp lệ.'}</p>
              <p>Bổ sung công ty, tên vị trí đầy đủ và ngày giờ đã kiểm chứng vào nội dung thư rồi phân tích lại. Với giờ không có múi giờ, quy tắc hiện tại hiểu là giờ Việt Nam (Asia/Ho_Chi_Minh); hãy kiểm tra lại với nhà tuyển dụng. Bạn cũng có thể mở danh sách để chọn đúng hồ sơ và cập nhật thủ công.</p>
              <div className="email-recovery-actions">
                <Button kind="secondary" onClick={() => contentField.current?.focus()}>Bổ sung thông tin và phân tích lại</Button>
                <a href="#applications" target="_blank" rel="noopener noreferrer">Mở danh sách ứng tuyển (tab mới)</a>
              </div>
            </div>}

            {canApply && <p className="email-review-note">Chỉ xác nhận khi công ty, vị trí, ngày giờ và múi giờ khớp thư gốc. Trạng thái đã đi xa hơn hoặc đã đóng không được tự chuyển lùi bởi email này.</p>}

            {applyError && <div className="email-state-message" role="alert">
              <h3>Chưa xác nhận được kết quả áp dụng</h3>
              <p>{applyError}</p>
              <p>Nội dung và đề xuất được giữ lại. Nếu mất kết nối khi đang lưu, hãy kiểm tra hồ sơ trước khi thử lại để tránh thêm lịch trùng.</p>
              <div className="email-recovery-actions">
                <Button kind="secondary" onClick={handleParse} disabled={parsing || applying}>Phân tích lại email</Button>
                <a href={proposal.matchedApplicationId ? `#application/${encodeURIComponent(proposal.matchedApplicationId)}` : '#applications'} target="_blank" rel="noopener noreferrer">Kiểm tra hồ sơ (tab mới)</a>
              </div>
            </div>}

            <div className="proposal-actions">
              <Button
                kind="secondary"
                onClick={() => setProposal(null)}
                disabled={applying || parsing}
              >
                Hủy đề xuất
              </Button>
              <Button
                kind="primary"
                onClick={handleApply}
                disabled={!canApply || applying || parsing}
              >
                <ArrowRight size={16} />
                <span>{applying ? 'Đang áp dụng…' : applyError ? 'Tôi đã kiểm tra, thử áp dụng lại' : 'Xác nhận áp dụng'}</span>
              </Button>
            </div>
          </div>
        )}
      </div>
      )}
    </Dialog>
  );
}
