import { FeatureSurface } from './FeatureSurface';
import React, { useState, useEffect, useMemo } from 'react';
import {
  FileCheck,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  X,
  Layers,
  ChevronRight,
  Flame,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Search,
  BookOpen,
  Download,
  FileText,
  Printer,
  UploadCloud
} from 'lucide-react';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } from 'docx';
import type { Application } from '../domain.ts';
import {
  type AtsKeywordCategory,
  type KeywordImportance,
  type AtsComponentKey,
  type AtsScoreResultDTO,
  type BulletVariantType,
  type OptimizedResumeVariantDTO,
  type BulletOptimizationProposalDTO,
  diagnoseAtsKeywordGaps,
  extractBulletsFromResume,
  rewriteBulletPointsXyz,
  synthesizeOptimizedResume
} from '../domain.ts';
import { resumeOptimizerRepository } from '../data.ts';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';

const ATS_COMPONENT_META: Record<AtsComponentKey, { title: string; desc: string }> = {
  keyword_match: {
    title: '1. Từ khoá JD',
    desc: 'Tỷ lệ từ khoá trong mô tả công việc có mặt trong CV'
  },
  skills_coverage: {
    title: '2. Kỹ năng kỹ thuật',
    desc: 'Mức độ phủ kỹ năng kỹ thuật yêu cầu trên hồ sơ'
  },
  title_match: {
    title: '3. Khớp chức danh',
    desc: 'Độ khớp giữa chức danh JD và tiêu đề / kinh nghiệm CV'
  },
  section_completeness: {
    title: '4. Cấu trúc 3 mục',
    desc: 'Kiểm tra đủ Tóm tắt, Kinh nghiệm và Kỹ năng'
  },
  bullet_quality: {
    title: '5. Chất lượng bullet',
    desc: 'Động từ hành động, số liệu cụ thể và độ dài đủ ý'
  }
};

function describeMatchSummary(breakdown: AtsScoreResultDTO | null, fallbackScore: number | null): string {
  const score = breakdown ? breakdown.score : fallbackScore;
  if (score === null) {
    return 'Chưa đủ dữ liệu từ CV hoặc JD để chấm điểm.';
  }
  const scoredCount = breakdown ? breakdown.subScores.filter(s => s.score !== null).length : 0;
  const countNote = breakdown ? ` (${scoredCount}/${breakdown.subScores.length} thành phần đã chấm)` : '';
  if (score >= 80) return `Mức khớp cao trên các thành phần đo được${countNote}.`;
  if (score >= 60) return `Mức khớp trung bình${countNote} — bổ sung từ khoá và số liệu còn thiếu bên dưới.`;
  return `Mức khớp thấp${countNote} — cần bổ sung từ khoá trọng yếu và chi tiết kinh nghiệm.`;
}

interface ResumeOptimizerModalProps {
  isOpen?: boolean;
  page?: boolean;
  onClose: () => void;
  applications?: Application[];
  initialApplicationId?: string;
  notify?: (message: string, isError?: boolean) => void;
  registerGuard?: RegisterWorkspaceGuard;
}

const DEFAULT_SAMPLE_RESUME = `# Nguyen Van A - Senior Fullstack Engineer
Email: nguyen.vana@example.com | Phone: 0901 234 567 | Location: Ho Chi Minh City, Vietnam
GitHub: github.com/nguyenvana | LinkedIn: linkedin.com/in/nguyenvana

## Tóm tắt chuyên môn
Kỹ sư phần mềm Fullstack với hơn 5 năm kinh nghiệm thiết kế và phát triển các hệ thống web quy mô lớn. Thành thạo TypeScript, Node.js, React và kiến trúc Microservices.

## Kinh nghiệm làm việc
- Tham gia xây dựng hệ thống thanh toán điện tử cho khách hàng doanh nghiệp sử dụng Node.js và PostgreSQL.
- Chịu trách nhiệm bảo trì hệ thống container Docker và thiết lập quy trình kiểm thử tự động.
- Viết các API endpoint phục vụ ứng dụng di động và tối ưu hóa thời gian phản hồi của cơ sở dữ liệu.
- Làm việc cùng đội ngũ kiểm thử chất lượng để phát hiện và sửa các lỗi phát sinh trên môi trường staging.
- Hướng dẫn và chia sẻ kiến thức kỹ thuật cho các kỹ sư mới gia nhập đội ngũ.

## Kỹ năng chuyên môn
- Ngôn ngữ & Frameworks: JavaScript, TypeScript, Node.js, React, Express
- Cơ sở dữ liệu: PostgreSQL, MongoDB, Redis
- Công cụ & Hạ tầng: Docker, Git, REST API`;

const DEFAULT_SAMPLE_JD = `Vị trí: Senior Fullstack Engineer (Shopee Vietnam)
Yêu cầu chuyên môn:
- Ít nhất 4 năm kinh nghiệm với TypeScript, React, Next.js và Node.js.
- Thành thạo thiết kế cơ sở dữ liệu quan hệ PostgreSQL và bộ nhớ đệm phân tán Redis.
- Kinh nghiệm thực tế với Docker, Kubernetes, CI/CD và kiến trúc Microservices.
- Hiểu biết sâu về System Design, Performance Optimization và High Availability (99.99%).
- Khả năng Technical Leadership, cố vấn kỹ sư và làm việc liên nhóm (Cross-functional).`;

export const ResumeOptimizerModal: React.FC<ResumeOptimizerModalProps> = ({
  isOpen = true,
  page = false,
  onClose,
  applications = [],
  initialApplicationId,
  notify,
  registerGuard
}) => {
  const [selectedAppId, setSelectedAppId] = useState<string>(initialApplicationId || '');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [resumeText, setResumeText] = useState('');

  const [activeStep, setActiveStep] = useState<'input' | 'studio' | 'preview'>('input');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [optimization, setOptimization] = useState<OptimizedResumeVariantDTO | null>(null);

  const [selectedVariantTypes, setSelectedVariantTypes] = useState<Record<string, BulletVariantType>>({});
  const [acceptedBullets, setAcceptedBullets] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [savedEdits, setSavedEdits] = useState('{}');
  const [analyzedSource, setAnalyzedSource] = useState('');
  const [copied, setCopied] = useState(false);
  const [keywordFilter, setKeywordFilter] = useState<'all' | 'missing' | 'matched'>('all');
  const [isDragging, setIsDragging] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const pendingSave = React.useRef(false);
  const pendingAnalysis = React.useRef(false);
  const pendingParse = React.useRef(false);
  const lastFile = React.useRef<File | null>(null);
  const fileRequest = React.useRef(0);
  const analysisRequest = React.useRef(0);
  const mounted = React.useRef(true);
  const sourceKey = JSON.stringify([selectedAppId, jobTitle, company, resumeText, jobDescription]);
  const currentSource = React.useRef(sourceKey);
  currentSource.current = sourceKey;
  const sourceChanged = Boolean(optimization && analyzedSource !== sourceKey);
  const missingContext = Boolean(selectedAppId && !applications.some(app => app.id === selectedAppId));
  const editKey = JSON.stringify(acceptedBullets);
  const currentEdits = React.useRef(editKey);
  currentEdits.current = editKey;
  const dirty = optimization ? sourceChanged || editKey !== savedEdits : Boolean(resumeText || jobDescription || jobTitle || company);
  const canDiscard = useWorkspaceGuard(dirty, isSaving || isAnalyzing || isParsingFile, registerGuard);
  const close = () => { if (canDiscard()) onClose(); };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; fileRequest.current += 1; analysisRequest.current += 1; };
  }, []);

  const handleFileUpload = async (file: File) => {
    if (pendingSave.current || pendingAnalysis.current || pendingParse.current) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'doc', 'txt', 'md'].includes(ext || '')) {
      notify?.('Chỉ hỗ trợ file .pdf, .docx, .md hoặc .txt.', true);
      return;
    }
    const requestId = ++fileRequest.current;
    pendingParse.current = true;
    lastFile.current = file;
    const requestedSource = currentSource.current;
    setIsParsingFile(true);
    setActionError('');
    try {
      const text = await resumeOptimizerRepository.parseFile(file);
      if (!mounted.current || requestId !== fileRequest.current) return;
      if (currentSource.current !== requestedSource) {
        setActionError('Nguồn đã thay đổi. Nội dung file đến muộn không được ghi đè bản nháp; chọn lại file nếu cần.');
        return;
      }
      if (!text || text.trim().length === 0) {
        throw new Error('Không trích xuất được chữ từ file.');
      }
      setResumeText(text.trim());
      notify?.(`Đã tải & đọc thành công file: ${file.name}`);
    } catch (err) {
      if (mounted.current && requestId === fileRequest.current && currentSource.current === requestedSource) setActionError('Không thể đọc file: ' + (err as Error).message);
    } finally {
      if (requestId === fileRequest.current) {
        pendingParse.current = false;
        if (mounted.current) setIsParsingFile(false);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  useEffect(() => {
    if (initialApplicationId) {
      setSelectedAppId(initialApplicationId);
    }
  }, [initialApplicationId]);

  useEffect(() => {
    if (!selectedAppId) return;
    const app = applications.find(a => a.id === selectedAppId);
    if (app) {
      setJobTitle(app.position);
      setCompany(app.company);
      setJobDescription(app.jobDescription || '');
    } else {
      setJobTitle('');
      setCompany('');
      setJobDescription('');
    }
  }, [selectedAppId]);

  const handleStartDiagnose = async () => {
    if (pendingAnalysis.current || pendingSave.current || pendingParse.current || missingContext) return;
    if (optimization && editKey !== savedEdits && !window.confirm('Phân tích lại sẽ thay bản nháp đang chỉnh sửa. Tiếp tục?')) return;
    if (!resumeText.trim() || !jobDescription.trim()) {
      notify?.('Vui lòng nhập đầy đủ CV và JD tuyển dụng.', true);
      return;
    }
    pendingAnalysis.current = true;
    const requestId = ++analysisRequest.current;
    const requestedSource = currentSource.current;
    const requestedEdits = currentEdits.current;
    setIsAnalyzing(true);
    setActionError('');
    setSaveMessage('');
    try {
      const res = await resumeOptimizerRepository.diagnose({
        applicationId: selectedAppId || undefined,
        jobTitle,
        company,
        resumeText,
        jobDescription
      });
      if (!mounted.current || requestId !== analysisRequest.current) return;
      if (currentSource.current !== requestedSource || currentEdits.current !== requestedEdits) {
        setActionError('Nguồn đã thay đổi. Bản nháp được giữ nguyên; hãy phân tích lại để dùng nội dung mới.');
        return;
      }
      setOptimization(res);
      setAnalyzedSource(requestedSource);
      setSelectedVariantTypes({});
      setAcceptedBullets({});
      setSavedEdits('{}');

      setActiveStep('studio');
      notify?.('Đã đối chiếu CV và JD. Nội dung CV gốc được giữ nguyên cho tới khi bạn sửa hoặc xác nhận gợi ý.');
    } catch (err) {
      if (mounted.current && requestId === analysisRequest.current && currentSource.current === requestedSource) setActionError((err as Error).message || 'Lỗi khi chẩn đoán CV.');
    } finally {
      if (requestId === analysisRequest.current) {
        pendingAnalysis.current = false;
        if (mounted.current) setIsAnalyzing(false);
      }
    }
  };

  const handleSelectVariant = (proposalId: string, variant: BulletVariantType) => {
    setSelectedVariantTypes(prev => ({
      ...prev,
      [proposalId]: variant
    }));
  };

  const synthesizedPreview = useMemo(() => {
    if (!optimization) return resumeText;
    return synthesizeOptimizedResume(optimization.originalResume, acceptedBullets);
  }, [optimization, acceptedBullets, resumeText]);

  const liveAtsDiagnostic = useMemo(() => {
    if (!optimization) return null;
    const effectiveJobTitle =
      optimization.jobTitle && optimization.jobTitle !== 'Vị trí chưa đặt tên'
        ? optimization.jobTitle
        : undefined;
    return diagnoseAtsKeywordGaps(synthesizedPreview, optimization.targetJobText, {
      jobTitle: effectiveJobTitle
    });
  }, [optimization, synthesizedPreview]);

  const activeAtsBreakdown = useMemo(() => {
    if (!optimization) return null;
    return liveAtsDiagnostic?.atsBreakdown ?? optimization.diagnosticResult.atsBreakdown ?? null;
  }, [optimization, liveAtsDiagnostic]);

  const liveAtsScore = useMemo(() => {
    if (!optimization) return null;
    if (activeAtsBreakdown) return activeAtsBreakdown.score;
    return liveAtsDiagnostic ? liveAtsDiagnostic.atsScore : optimization.diagnosticResult.atsScore;
  }, [optimization, activeAtsBreakdown, liveAtsDiagnostic]);

  const handleCopySynthesized = async () => {
    try {
      await navigator.clipboard.writeText(synthesizedPreview);
      if (!mounted.current) return;
      setCopied(true);
      notify?.('Đã sao chép nội dung CV vào clipboard.');
      setTimeout(() => { if (mounted.current) setCopied(false); }, 2500);
    } catch {
      if (mounted.current) setActionError('Không thể sao chép. Bạn có thể chọn nội dung bản xem trước để sao chép thủ công.');
    }
  };

  const handleDownloadFile = (ext: 'md' | 'txt') => {
    const blob = new Blob([synthesizedPreview], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const cleanCompany = (company || 'Company').replace(/[^a-zA-Z0-9_\u00C0-\u024F\u1EA0-\u1EF9-]/g, '_');
    const cleanTitle = (jobTitle || 'Role').replace(/[^a-zA-Z0-9_\u00C0-\u024F\u1EA0-\u1EF9-]/g, '_');
    a.download = `CV_${cleanCompany}_${cleanTitle}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify?.(`Đã tải xuống bản CV tối ưu dạng .${ext}!`);
  };

  const handleDownloadDocx = async () => {
    try {
      const lines = synthesizedPreview.split('\n');
      const docChildren: Paragraph[] = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) {
          docChildren.push(new Paragraph({ text: '', spacing: { after: 100 } }));
          continue;
        }

        if (line.startsWith('# ')) {
          const titleText = line.replace(/^#\s+/, '');
          docChildren.push(
            new Paragraph({
              text: titleText,
              heading: HeadingLevel.TITLE,
              alignment: AlignmentType.CENTER,
              spacing: { before: 180, after: 100 }
            })
          );
        } else if (line.startsWith('## ')) {
          const headingText = line.replace(/^##\s+/, '');
          docChildren.push(
            new Paragraph({
              text: headingText.toUpperCase(),
              heading: HeadingLevel.HEADING_1,
              spacing: { before: 200, after: 100 },
              border: {
                bottom: {
                  color: '315bef',
                  space: 4,
                  style: BorderStyle.SINGLE,
                  size: 6
                }
              }
            })
          );
        } else if (line.startsWith('- ')) {
          const bulletText = line.replace(/^-\s+/, '');
          docChildren.push(
            new Paragraph({
              children: [new TextRun({ text: bulletText, size: 21, font: 'Calibri' })],
              bullet: { level: 0 },
              spacing: { after: 70 }
            })
          );
        } else {
          docChildren.push(
            new Paragraph({
              children: [new TextRun({ text: line, size: 21, font: 'Calibri' })],
              spacing: { after: 80 }
            })
          );
        }
      }

      const doc = new Document({
        sections: [
          {
            properties: {
              page: {
                margin: {
                  top: 720,
                  right: 720,
                  bottom: 720,
                  left: 720
                }
              }
            },
            children: docChildren
          }
        ]
      });

      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanCompany = (company || 'Company').replace(/[^a-zA-Z0-9_\u00C0-\u024F\u1EA0-\u1EF9-]/g, '_');
      const cleanTitle = (jobTitle || 'Role').replace(/[^a-zA-Z0-9_\u00C0-\u024F\u1EA0-\u1EF9-]/g, '_');
      a.download = `CV_${cleanCompany}_${cleanTitle}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify?.('Đã xuất file Word (.docx) chuẩn ATS thành công!');
    } catch (err) {
      notify?.('Không thể tạo file Word: ' + (err as Error).message, true);
    }
  };

  const handlePrintPdf = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      notify?.('Vui lòng cho phép popup để in / lưu PDF.', true);
      return;
    }
    const cleanCompany = company || 'Company';
    const cleanTitle = jobTitle || 'Position';

    const lines = synthesizedPreview.split('\n');
    let htmlContent = '';
    let inList = false;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (inList) { htmlContent += '</ul>'; inList = false; }
        continue;
      }
      if (line.startsWith('# ')) {
        if (inList) { htmlContent += '</ul>'; inList = false; }
        htmlContent += `<h1 class="cv-name">${line.replace(/^#\s+/, '')}</h1>`;
      } else if (line.startsWith('## ')) {
        if (inList) { htmlContent += '</ul>'; inList = false; }
        htmlContent += `<h2 class="cv-section-title">${line.replace(/^##\s+/, '')}</h2>`;
      } else if (line.startsWith('- ')) {
        if (!inList) { htmlContent += '<ul class="cv-list">'; inList = true; }
        htmlContent += `<li>${line.replace(/^-\s+/, '')}</li>`;
      } else {
        if (inList) { htmlContent += '</ul>'; inList = false; }
        htmlContent += `<p class="cv-p">${line}</p>`;
      }
    }
    if (inList) htmlContent += '</ul>';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>CV_${cleanCompany}_${cleanTitle}</title>
          <meta charset="utf-8" />
          <style>
            @page { size: A4; margin: 15mm 15mm 15mm 15mm; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              line-height: 1.5;
              color: #111827;
              background: #fff;
              padding: 20px;
              max-width: 800px;
              margin: 0 auto;
            }
            .cv-name {
              font-size: 20px;
              font-weight: 700;
              color: #111827;
              margin-bottom: 4px;
              text-align: center;
            }
            .cv-section-title {
              font-size: 13px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.05em;
              color: #1e3a8a;
              border-bottom: 1.5px solid #1e3a8a;
              padding-bottom: 3px;
              margin-top: 14px;
              margin-bottom: 6px;
            }
            .cv-p {
              font-size: 12px;
              color: #374151;
              margin: 3px 0;
            }
            .cv-list {
              margin: 3px 0;
              padding-left: 20px;
            }
            .cv-list li {
              font-size: 12px;
              color: #1f2937;
              margin-bottom: 3px;
              line-height: 1.4;
            }
          </style>
        </head>
        <body>
          ${htmlContent}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleSaveOptimization = async () => {
    if (!optimization || sourceChanged || missingContext || pendingSave.current || pendingAnalysis.current || pendingParse.current) return;
    pendingSave.current = true;
    setIsSaving(true);
    setActionError('');
    setSaveMessage('');
    try {
      await resumeOptimizerRepository.applyRewrites(optimization.id, {
        acceptedBullets
      });
      if (!mounted.current) return;
      setSavedEdits(editKey);
      setSaveMessage('Đã lưu thay đổi CV.');
      notify?.('Đã lưu bản tối ưu hóa CV thành công!');
    } catch (err) {
      if (mounted.current) setActionError(`Chưa lưu được CV. ${(err as Error).message || 'Vui lòng thử lại.'} Bản nháp vẫn được giữ trên màn hình.`);
    } finally {
      pendingSave.current = false;
      if (mounted.current) setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <FeatureSurface page={page} backdropClassName="resume-optimizer-modal-overlay" onClose={close}>
      <div className="resume-optimizer-modal-container" onClick={e => e.stopPropagation()}>
        {missingContext && <div role="alert" className="notice notice-conflict"><p>Không tìm thấy hồ sơ ứng tuyển đã liên kết. Bản nháp vẫn được giữ; hãy chọn hồ sơ khác hoặc tiếp tục nhập thủ công.</p><button type="button" className="optimizer-btn-secondary" disabled={isSaving || isAnalyzing || isParsingFile} onClick={() => setSelectedAppId('')}>Tiếp tục nhập thủ công</button></div>}
        <fieldset disabled={isSaving || missingContext} className="optimizer-controls" aria-label="Chỉnh sửa và xem trước CV">
        <div className="resume-optimizer-header">
          <div className="resume-optimizer-title-area">
            <div className="resume-optimizer-icon-wrapper">
              <FileCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h2 className="resume-optimizer-title">Tối ưu từ khóa ATS cho CV</h2>
              <p className="resume-optimizer-subtitle">Resume ATS Optimizer & Google X-Y-Z Impact Rewriter</p>
            </div>
          </div>
          {!page && (<button className="resume-optimizer-close-btn" onClick={close} aria-label="Đóng modal">
            <X className="w-5 h-5" />
          </button>)}
        </div>
        {actionError && <div role="alert" className="notice notice-conflict"><p>{actionError}</p>{actionError.startsWith('Không thể đọc file:') && lastFile.current && <button type="button" className="optimizer-btn-secondary" onClick={() => { if (lastFile.current) void handleFileUpload(lastFile.current); }}>Thử đọc lại file</button>}</div>}
        {saveMessage && editKey === savedEdits && <p role="status">{saveMessage}</p>}
        {sourceChanged && <p role="status">CV hoặc JD đã thay đổi. Phân tích lại ở bước 1 trước khi xem trước hay lưu bản mới.</p>}

        <div className="resume-optimizer-nav-steps">
          <button
            className={`optimizer-step-btn ${activeStep === 'input' ? 'active' : ''}`}
            onClick={() => setActiveStep('input')}
          >
            <span>1. Nguồn CV & JD Mục tiêu</span>
          </button>
          <button
            className={`optimizer-step-btn ${activeStep === 'studio' ? 'active' : ''}`}
            onClick={() => optimization && setActiveStep('studio')}
            disabled={!optimization || sourceChanged || isAnalyzing || isParsingFile}
          >
            <span>2. Chẩn đoán ATS & X-Y-Z Studio</span>
          </button>
          <button
            className={`optimizer-step-btn ${activeStep === 'preview' ? 'active' : ''}`}
            onClick={() => optimization && setActiveStep('preview')}
            disabled={!optimization || sourceChanged || isAnalyzing || isParsingFile}
          >
            <span>3. Xem trước & Xuất CV</span>
          </button>
        </div>

        <div className="resume-optimizer-body">
          {activeStep === 'input' && (
            <div className="optimizer-input-view">
              <div className="optimizer-job-picker-bar">
                <div className="optimizer-field-group">
                  <label className="optimizer-label">Liên kết hồ sơ ứng tuyển có sẵn</label>
                  <select
                    aria-label="Liên kết hồ sơ ứng tuyển có sẵn" className="optimizer-select optimizer-app-select"
                    value={selectedAppId}
                    onChange={e => setSelectedAppId(e.target.value)}
                  >
                    <option value="">-- Nhập thủ công hoặc chọn từ danh sách --</option>
                    {applications.map(app => (
                      <option key={app.id} value={app.id}>
                        {app.company} · {app.position} ({app.status})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="optimizer-inline-fields">
                  <div className="optimizer-field-group">
                    <label className="optimizer-label">Chức danh mục tiêu</label>
                    <input
                      type="text"
                      aria-label="Chức danh mục tiêu" className="optimizer-input optimizer-job-title-input"
                      value={jobTitle}
                      onChange={e => setJobTitle(e.target.value)}
                    />
                  </div>
                  <div className="optimizer-field-group">
                    <label className="optimizer-label">Công ty</label>
                    <input
                      type="text"
                      aria-label="Công ty" className="optimizer-input optimizer-company-input"
                      value={company}
                      onChange={e => setCompany(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="optimizer-split-editor">
                <div className="optimizer-editor-pane">
                  <div className="optimizer-pane-header">
                    <label className="optimizer-pane-title">Nội dung CV hiện tại</label>
                    <button
                      className="optimizer-text-btn"
                      onClick={() => setResumeText(DEFAULT_SAMPLE_RESUME)}
                    >
                      Chọn CV mẫu
                    </button>
                  </div>

                  <div
                    role="button" tabIndex={0} aria-label="Tải file CV"
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click(); } }}
                    className={`optimizer-dropzone ${isDragging ? 'dragging' : ''}`}
                    onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: isDragging ? '2px dashed var(--primary)' : '1.5px dashed var(--line)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      textAlign: 'center',
                      background: isDragging ? 'var(--soft)' : 'var(--surface)',
                      cursor: 'pointer',
                      marginBottom: '10px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.doc,.txt,.md"
                      style={{ display: 'none' }}
                      onChange={e => {
                        if (e.target.files && e.target.files.length > 0) {
                          void handleFileUpload(e.target.files[0]);
                          e.target.value = '';
                        }
                      }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                      <UploadCloud className="w-5 h-5 text-blue-600" />
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--primary)' }}>
                        {isParsingFile ? 'Đang trích xuất nội dung file CV...' : 'Tải file CV (.pdf, .docx, .md, .txt)'}
                      </span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: '11px', color: 'var(--muted)' }}>
                      Kéo thả file vào đây hoặc bấm để chọn — hệ thống tự động bóc tách chữ
                    </p>
                  </div>

                  <textarea
                    aria-label="Nội dung CV hiện tại" className="optimizer-textarea optimizer-resume-textarea"
                    rows={12}
                    value={resumeText}
                    onChange={e => setResumeText(e.target.value)}
                    placeholder="Dán nội dung văn bản CV của bạn vào đây hoặc tải file lên..."
                  />
                </div>

                <div className="optimizer-editor-pane">
                  <div className="optimizer-pane-header">
                    <label className="optimizer-pane-title">Mô tả công việc (Job Description)</label>
                    <button
                      className="optimizer-text-btn"
                      onClick={() => setJobDescription(DEFAULT_SAMPLE_JD)}
                    >
                      Chọn JD mẫu
                    </button>
                  </div>
                  <textarea
                    aria-label="Mô tả công việc" className="optimizer-textarea optimizer-jd-textarea"
                    rows={12}
                    value={jobDescription}
                    onChange={e => setJobDescription(e.target.value)}
                    placeholder="Dán yêu cầu tuyển dụng (JD) từ công ty vào đây..."
                  />
                </div>
              </div>

              <div className="optimizer-action-row">
                <button
                  className="optimizer-btn-primary optimizer-diagnose-btn"
                  onClick={handleStartDiagnose}
                  disabled={isAnalyzing || isParsingFile}
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {isAnalyzing ? 'Đang phân tích ATS...' : 'Bắt đầu Chẩn đoán & Tối ưu hóa ATS'}
                </button>
              </div>
            </div>
          )}

          {activeStep === 'studio' && optimization && (
            <div className="optimizer-studio-view">
              <div className="optimizer-score-banner">
                <div className="optimizer-score-top-row">
                  <div className="optimizer-score-dial">
                    <div className="optimizer-score-num">{liveAtsScore === null ? '—' : `${liveAtsScore}%`}</div>
                    <div className="optimizer-score-label">Độ khớp CV — JD</div>
                  </div>

                  <div className="optimizer-score-summary">
                    <div className="verdict-title">
                      <ShieldCheck className="w-5 h-5 text-emerald-400" />
                      <span>{describeMatchSummary(activeAtsBreakdown, liveAtsScore)}</span>
                    </div>
                    <p className="verdict-advice">
                      Tính theo 5 thành phần có trọng số (Từ khoá JD 40%, Kỹ năng 20%, Chức danh 15%, Cấu trúc 3 mục 15%, Chất lượng bullet 10%). Thành phần nào thiếu dữ liệu sẽ để trống và chia lại tỷ trọng sang các phần đo được.
                    </p>
                  </div>
                </div>

                {Boolean(liveAtsDiagnostic?.scoreBreakdown?.keywordStuffingPenalty) && (
                  <div className="optimizer-stuffing-warning">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <div>
                      <strong>Cảnh báo lặp từ khóa bất thường (mật độ &gt;4%):</strong>
                      <span> Hãy phân bổ từ khóa tự nhiên trong mô tả dự án thay vì lặp lại nhiều lần.</span>
                    </div>
                  </div>
                )}

                {activeAtsBreakdown && (
                  <div className="optimizer-4pillar-grid">
                    {activeAtsBreakdown.subScores.map(sub => {
                      const meta = ATS_COMPONENT_META[sub.key];
                      const isUnscored = sub.score === null;
                      return (
                        <div key={sub.key} className={`optimizer-pillar-card${isUnscored ? ' is-unscored' : ''}`}>
                          <div className="pillar-header">
                            <span className="pillar-title">{meta.title}</span>
                            <span className="pillar-score">{isUnscored ? 'Chưa chấm' : `${sub.score}/100`}</span>
                          </div>
                          <div className="pillar-bar-bg">
                            <div
                              className="pillar-bar-fill"
                              style={{ width: `${isUnscored ? 0 : Math.min(100, sub.score ?? 0)}%` }}
                            />
                          </div>
                          <div className="pillar-header">
                            <span className="pillar-desc">{meta.desc}</span>
                            <span className="pillar-weight">{Math.round(sub.weight * 100)}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeAtsBreakdown && activeAtsBreakdown.unscored.length > 0 && (
                  <div className="optimizer-unscored-box">
                    <span className="optimizer-unscored-title">Thành phần chưa thể chấm (đã chia lại tỷ trọng):</span>
                    <ul className="optimizer-unscored-list">
                      {activeAtsBreakdown.unscored.map(item => (
                        <li key={item.key}>
                          <strong>{ATS_COMPONENT_META[item.key].title}</strong> ({Math.round(item.weightIfAvailable * 100)}%): {item.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {((liveAtsDiagnostic?.recommendations || optimization.diagnosticResult.recommendations).length > 0) && (
                <div className="optimizer-recommendations-list">
                  {(liveAtsDiagnostic?.recommendations || optimization.diagnosticResult.recommendations).map((rec, rIdx) => (
                    <div key={rIdx} className="optimizer-rec-item">
                      <ChevronRight className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="optimizer-section">
                <div className="optimizer-section-header">
                  <h3 className="optimizer-section-title">Lỗ hổng Từ khóa Tuyển dụng (Keyword Gaps)</h3>
                  <div className="optimizer-filter-tabs">
                    {(['all', 'missing', 'matched'] as const).map(tab => (
                      <button
                        key={tab}
                        className={`optimizer-filter-tab ${keywordFilter === tab ? 'active' : ''}`}
                        onClick={() => setKeywordFilter(tab)}
                      >
                        {tab === 'all' ? 'Tất cả' : tab === 'missing' ? 'Chưa có trong CV' : 'Đã có'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="optimizer-keyword-pills-grid">
                  {(liveAtsDiagnostic?.keywordGaps || optimization.diagnosticResult.keywordGaps)
                    .filter(k => {
                      if (keywordFilter === 'missing') return !k.matched;
                      if (keywordFilter === 'matched') return k.matched;
                      return true;
                    })
                    .map(k => {
                      return (
                        <div
                          key={k.keyword}
                          className={`optimizer-keyword-pill ${k.matched ? 'matched' : 'missing'}`}
                          title={k.matched ? 'Đã tìm thấy trong CV' : 'Chưa tìm thấy trong CV; không tự thêm vào kỹ năng'}
                        >
                          <span className="keyword-text">{k.keyword}</span>
                          <span className={`importance-tag ${k.importance}`}>
                            {k.importance === 'critical' ? 'Trọng yếu' : k.importance === 'recommended' ? 'Khuyên dùng' : 'Tùy chọn'}
                          </span>
                          {!k.matched && (
                            <span className="injection-check">
                              Chưa có trong CV
                            </span>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="optimizer-section">
                <div className="optimizer-section-header">
                  <h3 className="optimizer-section-title">Studio Tinh chỉnh Gạch đầu dòng (Google X-Y-Z Rewriter)</h3>
                  <p className="optimizer-section-desc">
                    Tái cấu trúc theo công thức Google: Đạt được [X], Đo lường bằng [Y], Bằng cách làm [Z]. Tuyệt đối không bịa số liệu ảo.
                  </p>
                </div>

                <div className="optimizer-proposals-list">
                  {optimization.proposals.map((proposal, pIdx) => {
                    const currentVariantType = selectedVariantTypes[proposal.id] || 'metric_driven';
                    const activeVariantObj = proposal.variants.find(v => v.variantType === currentVariantType) || proposal.variants[0] || { rewrittenText: proposal.originalBullet, xyzBreakdown: { accomplishmentX: 'Mô tả kết quả thực tế.', metricY: 'Chỉ thêm số liệu có bằng chứng.', actionZ: 'Giữ đúng vai trò và công cụ đã dùng.' } };
                    const currentAcceptedText = acceptedBullets[proposal.originalBullet] ?? proposal.originalBullet;

                    return (
                      <div key={proposal.id} className="optimizer-proposal-card">
                        <div className="optimizer-original-bullet-box">
                          <span className="bullet-index-tag">Gạch đầu dòng #{pIdx + 1} (Gốc)</span>
                          <div className="original-bullet-text">"{proposal.originalBullet}"</div>
                          <div className="weakness-tag">
                            <AlertCircle className="w-3.5 h-3.5 mr-1 text-amber-500" />
                            {proposal.detectedWeakness}
                          </div>
                        </div>

                        <div className="optimizer-variant-tabs">
                          {proposal.variants.map(variant => (
                            <button
                              key={variant.variantType}
                              className={`optimizer-variant-tab-btn ${currentVariantType === variant.variantType ? 'active' : ''}`}
                              aria-pressed={currentVariantType === variant.variantType}
                              onClick={() => handleSelectVariant(proposal.id, variant.variantType)}
                            >
                              {variant.variantType === 'metric_driven' && '📊 Định lượng (Metrics)'}
                              {variant.variantType === 'leadership' && '👥 Lãnh đạo & Quy mô'}
                              {variant.variantType === 'tech_depth' && '⚡ Kiến trúc & Chuyên sâu'}
                            </button>
                          ))}
                        </div>

                        {activeVariantObj && (
                          <div className="optimizer-variant-content-box">
                            <div className="rewritten-headline">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 mr-2 flex-shrink-0" />
                              <span className="rewritten-text">Gợi ý đang xem: {activeVariantObj.rewrittenText}</span>
                            </div>

                            <div className="xyz-formula-pills">
                              <div className="xyz-pill pill-x">
                                <span className="xyz-label">[X] Thành quả:</span>
                                <span className="xyz-text">{activeVariantObj.xyzBreakdown.accomplishmentX}</span>
                              </div>
                              <div className="xyz-pill pill-y">
                                <span className="xyz-label">[Y] Đo lường:</span>
                                <span className="xyz-text">{activeVariantObj.xyzBreakdown.metricY}</span>
                              </div>
                              <div className="xyz-pill pill-z">
                                <span className="xyz-label">[Z] Hành động:</span>
                                <span className="xyz-text">{activeVariantObj.xyzBreakdown.actionZ}</span>
                              </div>
                            </div>

                            <div className="optimizer-custom-edit-area">
                              <label htmlFor={`optimizer-bullet-${pIdx}`} className="edit-area-label">
                                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                                <span>Tinh chỉnh câu văn & Điền số liệu thực tế của bạn:</span>
                              </label>
                              <textarea
                                id={`optimizer-bullet-${pIdx}`} aria-label={`Chỉnh sửa bullet ${pIdx + 1}`} className="optimizer-custom-edit-input"
                                rows={2}
                                value={currentAcceptedText}
                                onChange={e => {
                                  const val = e.target.value;
                                  setAcceptedBullets(prev => ({
                                    ...prev,
                                    [proposal.originalBullet]: val
                                  }));
                                }}
                                placeholder="Thay thế các placeholder [điền số liệu...] bằng con số thực tế..."
                              />
                              <span className="edit-area-hint">
                                Chỉ ghi kinh nghiệm và số liệu có thật. Đổi thẻ hướng dẫn không tự áp dụng gợi ý vào CV.
                              </span>
                              <div className="empty-actions">
                                <button type="button" className="optimizer-btn-secondary" onClick={() => setAcceptedBullets(prev => ({ ...prev, [proposal.originalBullet]: activeVariantObj.rewrittenText }))}>Tôi xác nhận và dùng gợi ý này</button>
                                <button type="button" className="optimizer-text-btn" onClick={() => setAcceptedBullets(prev => { const next = { ...prev }; delete next[proposal.originalBullet]; return next; })}>Giữ nội dung gốc</button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeStep === 'preview' && (
            <div className="optimizer-preview-view">
              <div className="optimizer-preview-header">
                <div className="preview-status-pill">
                  <ShieldCheck className="w-4 h-4 mr-1 text-emerald-400" />
                  <span>
                    Độ khớp CV — JD: <strong>{liveAtsScore === null ? 'Chưa đủ dữ liệu' : `${liveAtsScore}%`}</strong>
                    {activeAtsBreakdown ? ` (${activeAtsBreakdown.subScores.filter(s => s.score !== null).length}/${activeAtsBreakdown.subScores.length} thành phần)` : ''}
                  </span>
                </div>
                <div className="preview-action-btns" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    className="optimizer-btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', fontSize: '12px', background: 'var(--primary)' }}
                    onClick={handleDownloadDocx}
                    title="Tải xuống tài liệu Microsoft Word chuẩn ATS"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Xuất Word (.docx)</span>
                  </button>
                  <button
                    className="optimizer-btn-secondary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', fontSize: '12px' }}
                    onClick={handlePrintPdf}
                    title="In hoặc Lưu thành file PDF chuẩn A4"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>In / Tải PDF</span>
                  </button>
                  <button
                    className="optimizer-text-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', fontSize: '12px' }}
                    onClick={() => handleDownloadFile('md')}
                    title="Tải xuống định dạng Markdown"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.md</span>
                  </button>
                  <button className="optimizer-copy-btn" onClick={handleCopySynthesized}>
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 mr-1 text-emerald-400" />
                        Đã chép!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-1" />
                        Sao chép
                      </>
                    )}
                  </button>
                </div>
              </div>

              <textarea
                aria-label="Bản CV xem trước" className="optimizer-preview-textarea"
                rows={18}
                value={synthesizedPreview}
                readOnly
              />
            </div>
          )}
        </div>

        {activeStep !== 'input' && <div className="resume-optimizer-footer">
          <button className="optimizer-btn-primary optimizer-save-btn" disabled={sourceChanged || isSaving} onClick={() => void handleSaveOptimization()}>{isSaving ? 'Đang lưu…' : actionError.startsWith('Chưa lưu được CV.') ? 'Thử lưu lại' : 'Lưu thay đổi'}</button>
          {activeStep === 'studio' ? (
            <>
              <button className="optimizer-btn-secondary" onClick={() => setActiveStep('input')}>
                Quay lại
              </button>
              <button
                className="optimizer-btn-secondary"
                disabled={sourceChanged}
                onClick={() => setActiveStep('preview')}
              >
                Xem trước & Xuất CV
                <ChevronRight className="w-4 h-4 ml-1" />
              </button>
            </>
          ) : (
            <>
              <button className="optimizer-btn-secondary" onClick={() => setActiveStep('studio')}>
                Quay lại chỉnh sửa
              </button>
              <button
                className="optimizer-btn-secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                onClick={handlePrintPdf}
              >
                <Printer className="w-4 h-4" />
                In / Lưu PDF
              </button>
              <button
                className="optimizer-btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--primary)' }}
                onClick={handleDownloadDocx}
              >
                <FileText className="w-4 h-4" />
                Xuất file Word (.docx)
              </button>
              <button className="optimizer-btn-secondary optimizer-copy-btn" onClick={handleCopySynthesized}>
                <Copy className="w-4 h-4 mr-2" />
                {copied ? 'Đã sao chép!' : 'Sao chép'}
              </button>
            </>
          )}
        </div>}
        </fieldset>
      </div>
    </FeatureSurface>
  );
};
