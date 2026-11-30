import { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  LoaderCircle,
  Info,
  FileText,
  Send,
  BookOpen
} from 'lucide-react';
import type { Application } from '../domain';
import { aiRepository } from '../data';
import type { CoverLetterResultDTO } from '@jobtrack/contract';
import { Button } from './ui';

export default function AiAssistantPanel({
  app,
  notify,
  hidden = false
}: {
  app: Application;
  notify?: (message: string, isError?: boolean) => void;
  hidden?: boolean;
}) {
  const [letterResult, setLetterResult] = useState<CoverLetterResultDTO | null>(null);
  const [letterLoading, setLetterLoading] = useState(false);
  const [letterError, setLetterError] = useState('');
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [retryLanguage, setRetryLanguage] = useState<'vi' | 'en' | null>(null);
  const [draftLetter, setDraftLetter] = useState('');
  const [draftPitch, setDraftPitch] = useState('');

  const [copiedLetter, setCopiedLetter] = useState(false);
  const [copiedPitch, setCopiedPitch] = useState(false);
  const letterDraftChanged = Boolean(letterResult && (draftLetter !== letterResult.coverLetter || draftPitch !== letterResult.shortPitch));

  function openResumeComparison() {
    const query = new URLSearchParams({ appId: app.id });
    location.hash = `f/resumeOptimizer?${query}`;
  }

  async function handleGenerateCoverLetter(lang = language) {
    if (letterLoading) return;
    if (letterDraftChanged && !window.confirm('Tạo bản nháp mới sẽ thay nội dung bạn đã chỉnh sửa. Tiếp tục?')) return;
    setLetterLoading(true);
    setLetterError('');
    setRetryLanguage(lang);
    try {
      const res = await aiRepository.generateCoverLetter({
        company: app.company,
        position: app.position,
        notes: app.jobDescription || app.notes || '',
        language: lang
      });
      setLetterResult(res);
      setDraftLetter(res.coverLetter);
      setDraftPitch(res.shortPitch);
      setLanguage(lang);
      setRetryLanguage(null);
    } catch (err) {
      const msg = (err as Error).message || 'Không thể tạo thư ứng tuyển.';
      setLetterError(msg);
      notify?.(msg, true);
    } finally {
      setLetterLoading(false);
    }
  }

  function handleLanguageSelection(lang: 'vi' | 'en') {
    if (!letterResult) {
      setLanguage(lang);
      if (letterError) setRetryLanguage(lang);
      return;
    }
    if (language !== lang) void handleGenerateCoverLetter(lang);
  }

  async function copyToClipboard(text: string, type: 'letter' | 'pitch') {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'letter') {
        setCopiedLetter(true);
        setTimeout(() => setCopiedLetter(false), 2000);
      } else {
        setCopiedPitch(true);
        setTimeout(() => setCopiedPitch(false), 2000);
      }
      notify?.('Đã sao chép nội dung vào khay nhớ tạm.');
    } catch {
      notify?.('Không thể tự động sao chép. Hãy chọn văn bản và nhấn Ctrl+C.', true);
    }
  }

  return (
    <div className="ai-assistant-container" role="tabpanel" id="ai-panel" aria-labelledby="ai-tab" hidden={hidden}>
      <div className="ai-header-banner">
        <div className="ai-header-icon">
          <Sparkles size={24} />
        </div>
        <div>
          <h2>Hỗ trợ ứng tuyển</h2>
          <p>
            Soạn bản nháp thư để bạn rà soát và mở công cụ đối chiếu CV với mô tả của vị trí <strong>{app.position}</strong> tại <strong>{app.company}</strong>.
          </p>
        </div>
      </div>

      <div className="ai-assistant-grid">
        <section className="ai-card ats-analyzer-card">
          <div className="ai-card-header">
            <div>
              <h3>Đối chiếu CV với JD</h3>
              <p>So sánh cụm từ trong CV bạn cung cấp với mô tả công việc.</p>
            </div>
          </div>

          <div className="ai-cta-placeholder">
            <p>
              Chọn hoặc tải CV trong công cụ. Kết quả chỉ cho biết cụm từ xuất hiện trong hai văn bản; không chấm điểm ATS hay dự đoán kết quả tuyển dụng.
            </p>
            <Button onClick={openResumeComparison}>
                <FileText size={16} />
                Mở đối chiếu CV & JD
              </Button>
          </div>
        </section>

        <section className="ai-card cover-letter-card" aria-busy={letterLoading}>
          <div className="ai-card-header">
            <div>
              <h3>Bản nháp thư ứng tuyển</h3>
              <p>Mẫu thư có chỗ để bạn tự thêm trải nghiệm và lý do ứng tuyển đã kiểm chứng.</p>
            </div>
            <div className="lang-toggle-group">
              <button
                type="button"
                className={`lang-btn ${language === 'vi' ? 'active' : ''}`}
                aria-pressed={language === 'vi'}
                disabled={letterLoading}
                onClick={() => handleLanguageSelection('vi')}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                aria-pressed={language === 'en'}
                disabled={letterLoading}
                onClick={() => handleLanguageSelection('en')}
              >
                English
              </button>
            </div>
          </div>

          {!letterResult && !letterLoading && (
            <div className="ai-cta-placeholder">
              <p>
                Tạo mẫu theo công ty <strong>{app.company}</strong> và vị trí <strong>{app.position}</strong>. Nội dung không được gửi đi; hãy điền ví dụ thật và kiểm tra lại trước khi sử dụng.
              </p>
              {letterError && <p className="ai-error-text" role="alert">{letterError}</p>}
              <Button onClick={() => void handleGenerateCoverLetter(retryLanguage || language)}>
                <FileText size={16} />
                {letterError ? `Thử lại (${retryLanguage === 'en' ? 'English' : 'Tiếng Việt'})` : 'Tạo bản nháp'}
              </Button>
            </div>
          )}

          {letterLoading && (
            <div className="ai-loading-box">
              <LoaderCircle size={28} className="spin" />
              <p>Đang tạo bản nháp thư ứng tuyển…</p>
            </div>
          )}

          {letterError && letterResult && <p className="ai-error-text" role="alert">{letterError}</p>}

          {letterResult && !letterLoading && (
            <div className="cover-letter-view">
              {letterResult.highlights && letterResult.highlights.length > 0 && (
                <div className="letter-highlights">
                  {letterResult.highlights.map((h, i) => (
                    <span key={i} className="letter-highlight-chip">
                      <Sparkles size={12} />
                      {h}
                    </span>
                  ))}
                </div>
              )}

              <div className="letter-section">
                <div className="letter-section-header">
                  <h4>Thư ứng tuyển</h4>
                  <Button
                    kind="secondary"
                    className="copy-btn"
                    onClick={() => void copyToClipboard(draftLetter, 'letter')}
                  >
                    {copiedLetter ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                    {copiedLetter ? 'Đã sao chép' : 'Sao chép thư'}
                  </Button>
                </div>
                <label className="letter-content-box">
                  <span className="sr-only">Bản nháp thư ứng tuyển</span>
                  <textarea aria-label="Bản nháp thư ứng tuyển" value={draftLetter} onChange={e => setDraftLetter(e.target.value)} rows={10} />
                </label>
              </div>

              <div className="pitch-section">
                <div className="letter-section-header">
                  <h4>
                    <Send size={15} />
                    Tin nhắn ngắn gửi HR (LinkedIn / Email Outreach)
                  </h4>
                  <Button
                    kind="secondary"
                    className="copy-btn"
                    onClick={() => void copyToClipboard(draftPitch, 'pitch')}
                  >
                    {copiedPitch ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                    {copiedPitch ? 'Đã sao chép' : 'Sao chép tin nhắn'}
                  </Button>
                </div>
                <label className="pitch-content-box">
                  <span className="sr-only">Bản nháp tin nhắn ngắn</span>
                  <textarea aria-label="Bản nháp tin nhắn ngắn" value={draftPitch} onChange={e => setDraftPitch(e.target.value)} rows={4} />
                </label>

              <div className="ai-disclaimer">
                <Info size={14} />
                <span>Mẫu không xác minh kinh nghiệm hay lý do ứng tuyển. Chỉnh sửa nội dung và chỉ giữ thông tin bạn có thể xác nhận.</span>
              </div>
              </div>

              <div className="ai-card-footer-actions">
                <Button kind="ghost" disabled={letterLoading} onClick={() => void handleGenerateCoverLetter(retryLanguage || language)}>
                  <RefreshCw size={14} className={letterLoading ? 'spin' : ''} />
                  {letterError ? `Thử lại (${retryLanguage === 'en' ? 'English' : 'Tiếng Việt'})` : 'Tạo lại bản nháp'}
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className="ai-card mock-coach-card">
          <div className="ai-card-header">
            <div className="ai-card-icon-wrapper">
              <BookOpen size={20} />
            </div>
            <div>
              <h3>Luyện trả lời phỏng vấn · STAR Coach</h3>
              <p>Luyện với câu hỏi mẫu theo vị trí và dùng checklist STAR để tự rà soát câu trả lời.</p>
            </div>
          </div>

          <div className="ai-card-body">
            <p className="ai-card-description">
              Các câu hỏi mẫu và phản hồi theo checklist chỉ hỗ trợ luyện tập; chúng không xác minh trải nghiệm hoặc đánh giá khả năng tuyển dụng.
            </p>
            <div className="ai-card-actions">
              <Button kind="primary" onClick={() => { location.hash = `f/coach?${new URLSearchParams({ appId: app.id, scope: 'application' })}`; }} className="launch-mock-btn">
                <Sparkles size={15} />
                <span>Bắt đầu luyện phỏng vấn</span>
              </Button>
            </div>
          </div>
        </section>
      </div>

    </div>
  );
}
