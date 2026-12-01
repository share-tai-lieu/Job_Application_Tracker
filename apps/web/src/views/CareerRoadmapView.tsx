import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  CheckCircle2,
  Clock,
  BookOpen,
  ArrowRight,
  RefreshCw,
  Sparkles,
  ExternalLink,
  Target,
  Award,
  ChevronRight,
  ListCheck,
  AlertCircle
} from 'lucide-react';
import type {
  SkillGapAnalysisDTO,
  CareerRoadmapDTO,
  LearningMilestoneDTO,
  MilestoneStatus,
  ResourceType
} from '@jobtrack/contract';
import type { Application } from '../domain';
import { careerRoadmapRepository } from '../data';
import { Button, Dialog, Empty } from '../components/ui';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from '../components/useWorkspaceGuard';

interface Props {
  apps: Application[];
  onOpen?: (app: Application) => void;
  notify: (msg: string, error?: boolean) => void;
  registerGuard?: RegisterWorkspaceGuard;
}

export function CareerRoadmapView({ apps, notify, registerGuard }: Props) {
  const [gapAnalysis, setGapAnalysis] = useState<SkillGapAnalysisDTO | null>(null);
  const [roadmap, setRoadmap] = useState<CareerRoadmapDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [targetRoleInput, setTargetRoleInput] = useState('');
  const [focusSkillsInput, setFocusSkillsInput] = useState('');
  const [submittingGenerate, setSubmittingGenerate] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const mounted = useRef(false);
  const readVersion = useRef(0);
  const pendingWrite = useRef(false);
  const openingDraft = useRef({ role: '', skills: '' });
  const busy = submittingGenerate || updatingStatus;
  const dirty = generateModalOpen && (targetRoleInput !== openingDraft.current.role || focusSkillsInput !== openingDraft.current.skills);
  const canDiscard = useWorkspaceGuard(dirty, busy, registerGuard);

  const loadData = useCallback(async () => {
    const version = ++readVersion.current;
    setLoading(true);
    setLoadError('');
    try {
      const [gap, activeRoadmap] = await Promise.all([
        careerRoadmapRepository.getGapAnalysis(),
        careerRoadmapRepository.getRoadmap()
      ]);
      if (!mounted.current || version !== readVersion.current) return;
      setGapAnalysis(gap);
      setRoadmap(activeRoadmap);
    } catch (err) {
      if (!mounted.current || version !== readVersion.current) return;
      setLoadError((err as Error).message || 'Không thể tải kế hoạch kỹ năng.');
    } finally {
      if (mounted.current && version === readVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; readVersion.current++; };
  }, []);

  useEffect(() => {
    void loadData();
  }, [apps, loadData]);

  function acceptRoadmap(updated: CareerRoadmapDTO) {
    readVersion.current++;
    setRoadmap(updated);
    setLoadError('');
    setLoading(false);
  }

  function openGenerate() {
    if (pendingWrite.current) return;
    const role = roadmap?.targetRole ?? '';
    openingDraft.current = { role, skills: '' };
    setTargetRoleInput(role);
    setFocusSkillsInput('');
    setGenerateError('');
    setGenerateModalOpen(true);
  }

  function closeGenerate() {
    if (pendingWrite.current || !canDiscard()) return;
    setGenerateModalOpen(false);
    setGenerateError('');
  }

  async function handleStatusChange(milestoneId: string, status: MilestoneStatus) {
    if (pendingWrite.current) return;
    pendingWrite.current = true;
    setUpdatingStatus(true);
    try {
      const updated = await careerRoadmapRepository.updateMilestone(milestoneId, status);
      if (!mounted.current) return;
      acceptRoadmap(updated);
      const statusLabel = status === 'completed' ? 'Hoàn thành' : status === 'in_progress' ? 'Đang học' : 'Chưa bắt đầu';
      notify(`Đã cập nhật cột mốc thành "${statusLabel}".`);
    } catch (err) {
      if (mounted.current) notify((err as Error).message || 'Không thể cập nhật trạng thái cột mốc.', true);
    } finally {
      pendingWrite.current = false;
      if (mounted.current) setUpdatingStatus(false);
    }
  }

  async function handleGenerateRoadmap(e: React.FormEvent) {
    e.preventDefault();
    if (pendingWrite.current) return;
    const focusSkills = focusSkillsInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (focusSkills.length === 0 && (gapAnalysis?.recommendedFocusSkills.length ?? 0) === 0) {
      notify('Nhập ít nhất một kỹ năng cần học để tạo kế hoạch.', true);
      return;
    }

    pendingWrite.current = true;
    setSubmittingGenerate(true);
    setGenerateError('');
    try {
      const generated = await careerRoadmapRepository.generateRoadmap({
        targetRole: targetRoleInput.trim(),
        focusSkills: focusSkills.length > 0 ? focusSkills : undefined
      });

      if (!mounted.current) return;
      if (generated.milestones.length === 0) {
        const message = 'Chưa có kỹ năng để lập kế hoạch. Hãy nhập ít nhất một kỹ năng cần học.';
        setGenerateError(message);
        notify(message, true);
        return;
      }

      acceptRoadmap(generated);
      setGenerateModalOpen(false);
      notify(`Đã tạo thành công lộ trình 4 tuần cho vị trí: ${generated.targetRole}`);
    } catch (err) {
      if (mounted.current) {
        const message = (err as Error).message || 'Không thể tạo lộ trình mới.';
        setGenerateError(message);
        notify(message, true);
      }
    } finally {
      pendingWrite.current = false;
      if (mounted.current) setSubmittingGenerate(false);
    }
  }

  function getResourceTypeLabel(type: ResourceType): string {
    switch (type) {
      case 'course':
        return 'Khóa học';
      case 'project':
        return 'Dự án mẫu';
      case 'documentation':
        return 'Tài liệu chuẩn';
      case 'article':
      default:
        return 'Bài viết chuyên sâu';
    }
  }

  const requiresExplicitFocusSkills = (gapAnalysis?.recommendedFocusSkills.length ?? 0) === 0;
  const generateDialog = generateModalOpen ? (
    <Dialog title="Tạo kế hoạch kỹ năng" onClose={closeGenerate} busy={busy}>
      <form onSubmit={handleGenerateRoadmap} className="generate-roadmap-form">
        {generateError && <p className="notice notice-error" role="alert">{generateError}</p>}
        <div className="form-group">
          <label htmlFor="target-role-input">Vị trí mục tiêu:</label>
          <input id="target-role-input" type="text" className="input" required disabled={busy} value={targetRoleInput} onChange={e => setTargetRoleInput(e.target.value)} placeholder="VD: Senior React & Cloud Engineer, Staff Backend Specialist..." />
        </div>
        <div className="form-group">
          <label htmlFor="focus-skills-input">Kỹ năng ưu tiên{requiresExplicitFocusSkills ? ' (bắt buộc)' : ' (tùy chọn)'}:</label>
          <input id="focus-skills-input" type="text" className="input" required={requiresExplicitFocusSkills} disabled={busy} value={focusSkillsInput} onChange={e => setFocusSkillsInput(e.target.value)} placeholder="VD: Docker, Kubernetes, System Design, GraphQL..." />
          <small className="field-hint">
            {requiresExplicitFocusSkills ? 'Chưa có kỹ năng được đề xuất; hãy nhập ít nhất một kỹ năng cần học.' : 'Để trống để dùng các kỹ năng được đề xuất từ hồ sơ ứng tuyển.'}
          </small>
        </div>
        <div className="dialog-actions">
          <Button kind="secondary" type="button" onClick={closeGenerate} disabled={busy}>Hủy</Button>
          <Button kind="primary" type="submit" disabled={busy}><Sparkles size={16} /><span>{submittingGenerate ? 'Đang thiết kế lộ trình…' : 'Tạo lộ trình ngay'}</span></Button>
        </div>
      </form>
    </Dialog>
  ) : null;

  const loadNotice = loadError ? <div className="notice notice-error" role="alert"><p>{loadError}</p><Button kind="secondary" disabled={loading || busy} onClick={() => void loadData()}>Thử lại</Button></div> : null;
  if (loadError && !gapAnalysis && !roadmap) return <section><h1>Kế hoạch kỹ năng</h1><Empty title="Chưa tải được kế hoạch kỹ năng" action={<Button disabled={loading || busy} onClick={() => void loadData()}>Thử lại</Button>}>{loadError}</Empty>{generateDialog}</section>;
  if (!loading && (!roadmap || !roadmap.milestones.length)) return <section><h1>Kế hoạch kỹ năng</h1>{loadNotice}<Empty title="Chưa đủ dữ liệu để lập kế hoạch" action={<div className="empty-actions"><Button kind="primary" onClick={openGenerate} disabled={busy}><Sparkles size={16} /> Tạo kế hoạch kỹ năng</Button><a className="button button-secondary" href="#applications">Bổ sung hồ sơ ứng tuyển</a></div>}>Thêm mô tả công việc và kỹ năng trong hồ sơ để xác định nội dung cần học.</Empty>{generateDialog}</section>;
  return (
    <div className="career-roadmap-view">
      <div className="view-header">
        <div className="view-title-group">
          <div className="roadmap-header-icon">
            <Compass size={24} />
          </div>
          <div>
            <h1>Kế hoạch kỹ năng</h1>
            <p className="roadmap-subtitle">
              Đối chiếu từ khóa trong chức danh và ghi chú ứng tuyển với kỹ năng bạn đã nhập. Kế hoạch 4 tuần và số giờ là khung mẫu để bạn tự điều chỉnh.
            </p>
          </div>
        </div>

        <div className="roadmap-header-actions">
          <Button
            kind="primary"
            onClick={openGenerate}
            disabled={loading || busy}
          >
            <Sparkles size={16} />
            <span>Tạo lại kế hoạch</span>
          </Button>
          <button
            type="button"
            className="icon-button roadmap-refresh-btn"
            title="Làm mới lộ trình"
            onClick={() => void loadData()}
            disabled={loading || busy}
          >
            <RefreshCw size={17} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {loadNotice}
      {loading && !roadmap ? (
        <div className="roadmap-loading-state">
          <RefreshCw size={24} className="spin text-blue-500" />
          <p>Đang đối chiếu từ khóa kỹ năng…</p>
        </div>
      ) : (
        <div className="roadmap-content">
          <div className="roadmap-top-grid">
            <div className="roadmap-card skill-coverage-card">
              <div className="card-header">
                <div className="card-title-group">
                  <Award size={18} className="text-emerald-500" />
                    <h2>Mức trùng từ khóa</h2>
                </div>
                <span className="coverage-badge">
                  {gapAnalysis?.coverageScore ?? 0}%
                </span>
              </div>

              <div className="coverage-meter-wrapper">
                <div className="coverage-meter-bar" role="progressbar" aria-label="Độ phù hợp kỹ năng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={gapAnalysis?.coverageScore ?? 0}>
                  <div
                    className="coverage-meter-fill"
                    style={{ width: `${gapAnalysis?.coverageScore ?? 0}%` }}
                  />
                </div>
                <div className="coverage-meta-text">
                  <span>
                    Đã phân tích <strong>{gapAnalysis?.totalApplicationsAnalyzed ?? apps.length}</strong> hồ sơ ứng tuyển
                  </span>
                  <span>
                    {(gapAnalysis?.coverageScore ?? 0) >= 70 ? 'Nhiều từ khóa đã khớp' : 'Còn từ khóa chưa khớp'}
                  </span>
                </div>
              </div>

              <div className="skills-section">
                <h4>Kỹ năng đã sở hữu ({gapAnalysis?.matchedSkills.length ?? 0})</h4>
                <div className="skill-pills-list">
                  {gapAnalysis?.matchedSkills && gapAnalysis.matchedSkills.length > 0 ? (
                    gapAnalysis.matchedSkills.map((s, idx) => (
                      <span key={idx} className="skill-pill matched">
                        <CheckCircle2 size={13} />
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="muted-text">Chưa có kỹ năng đã khớp</span>
                  )}
                </div>
              </div>
            </div>

            <div className="roadmap-card skill-gap-card">
              <div className="card-header">
                <div className="card-title-group">
                  <Target size={18} className="text-amber-500" />
                  <h2>Từ khóa chưa thấy trong hồ sơ kỹ năng</h2>
                </div>
                <span className="missing-count-badge">
                  {gapAnalysis?.missingSkills.length ?? 0} kỹ năng
                </span>
              </div>

              <p className="card-desc">
                Từ khóa được phát hiện trong chức danh và ghi chú của các hồ sơ ứng tuyển. Số lần đếm số hồ sơ nhắc đến, không xác định yêu cầu bắt buộc.
              </p>

              <div className="skill-demands-list">
                {gapAnalysis?.missingSkills && gapAnalysis.missingSkills.length > 0 ? (
                  gapAnalysis.missingSkills.map((d, idx) => (
                    <div key={idx} className="demand-item">
                      <div className="demand-skill-name">
                        <strong>{d.skill}</strong>
                        <span className="demand-category-tag">{d.category}</span>
                      </div>
                      <div className="demand-meta">
                        <span className="demand-count-tag">
                          {d.count} hồ sơ ({d.targetCompanies.slice(0, 2).join(', ')})
                        </span>
                        <span className={`proficiency-tag ${d.proficiency}`}>
                          {d.proficiency === 'required' ? 'Lặp lại' : 'Được nhắc đến'}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (gapAnalysis?.totalApplicationsAnalyzed ?? 0) === 0 ? (
                  <div className="empty-gap-notice">
                    <span>Chưa có hồ sơ nào để đối chiếu. Thêm hồ sơ ứng tuyển để xem các từ khóa được nhắc trong chức danh và ghi chú.</span>
                  </div>
                ) : (
                  <div className="empty-gap-notice">
                    <CheckCircle2 size={20} className="text-emerald-500" />
                    <span>Các từ khóa phát hiện đều trùng với kỹ năng trong hồ sơ bạn đã nhập.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {roadmap && (
            <div className="roadmap-timeline-section">
              <div className="roadmap-timeline-header">
                <div>
                  <h2>{roadmap.title}</h2>
                  <p className="target-role-sub">
                    {roadmap.targetRole ? <>Mục tiêu: <strong>{roadmap.targetRole}</strong> · </> : 'Chưa chọn vị trí mục tiêu · '}
                    Thời lượng khung: {roadmap.durationWeeks} tuần
                  </p>
                </div>
                <div className="overall-progress-box">
                  <div className="progress-labels">
                    <span>Tiến độ hoàn thành</span>
                    <strong>{roadmap.overallProgressPercent}%</strong>
                  </div>
                  <div className="overall-progress-bar" role="progressbar" aria-label="Tiến độ hoàn thành kế hoạch" aria-valuemin={0} aria-valuemax={100} aria-valuenow={roadmap.overallProgressPercent}>
                    <div
                      className="overall-progress-fill"
                      style={{ width: `${roadmap.overallProgressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="milestones-grid">
                {roadmap.milestones.map(m => (
                  <div key={m.id} className={`milestone-card status-${m.status}`}>
                    <div className="milestone-top-bar">
                      <span className="week-badge">Tuần {m.week}</span>
                      <div className="milestone-status-controls">
                        <select
                          value={m.status}
                          disabled={busy}
                          aria-label={`Trạng thái tuần ${m.week}`}
                          onChange={e => handleStatusChange(m.id, e.target.value as MilestoneStatus)}
                          className={`status-select ${m.status}`}
                        >
                          <option value="pending">Chưa bắt đầu</option>
                          <option value="in_progress">Đang học</option>
                          <option value="completed">Đã hoàn thành</option>
                        </select>
                      </div>
                    </div>

                    <h3 className="milestone-title">{m.title}</h3>
                    <p className="milestone-desc">{m.description}</p>

                    <div className="milestone-meta-row">
                      <span className="skill-focus-tag">
                        <Sparkles size={12} />
                        {m.skill}
                      </span>
                      <span className="hours-tag">
                        <Clock size={12} />
                        {m.estimatedHours} giờ tham khảo
                      </span>
                    </div>

                    <div className="milestone-resources">
                      <h4>
                        <BookOpen size={14} />
                        <span>Tài nguyên học tập gợi ý</span>
                      </h4>
                      {m.resources.length > 0 ? (
                        <ul className="resources-list">
                          {m.resources.map((r, rIdx) => (
                            <li key={rIdx}>
                              <a
                                href={r.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="resource-link"
                              >
                                <span className="resource-type-pill">
                                  {getResourceTypeLabel(r.type)}
                                </span>
                                <span className="resource-title">{r.title}</span>
                                <ExternalLink size={13} className="ext-icon" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted-text">Chưa có tài liệu được xác minh cho kỹ năng này.</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {generateDialog}
    </div>
  );
}
