import { FeatureSurface } from './FeatureSurface';
import React, { useState, useEffect } from 'react';
import {
  type ResumeVariantDTO,
  type ResumeExperienceDTO,
  type ResumeSkillGroupDTO,
  resumeRepository
} from '../data';

interface ResumeManagerModalProps {
  isOpen?: boolean;
  page?: boolean;
  onClose: () => void;
  onSelectVariant?: (variant: ResumeVariantDTO) => void;
}

export function ResumeManagerModal({
  isOpen = true,
  page = false,
  onClose,
  onSelectVariant
}: ResumeManagerModalProps) {
  const [resumes, setResumes] = useState<ResumeVariantDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editingResume, setEditingResume] = useState<ResumeVariantDTO | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  const [formName, setFormName] = useState<string>('');
  const [formRole, setFormRole] = useState<string>('');
  const [formSummary, setFormSummary] = useState<string>('');
  const [formExperiencesText, setFormExperiencesText] = useState<string>('');
  const [formSkillsText, setFormSkillsText] = useState<string>('');
  const [formIsMaster, setFormIsMaster] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setMessage(null);
      setEditingResume(null);
      setIsCreating(false);
      void loadResumes();
    }
  }, [isOpen]);

  async function loadResumes() {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await resumeRepository.list();
      setResumes(list);
    } catch (err: any) {
      setLoadError(err?.message || 'Không thể tải danh sách phiên bản CV.');
    } finally {
      setLoading(false);
    }
  }

  function handleStartCreate() {
    setIsCreating(true);
    setEditingResume(null);
    setFormName('');
    setFormRole('');
    setFormSummary('');
    setFormExperiencesText('');
    setFormSkillsText('');
    setFormIsMaster(resumes.length === 0);
  }

  function handleStartEdit(resume: ResumeVariantDTO) {
    setEditingResume(resume);
    setIsCreating(false);
    setFormName(resume.name);
    setFormRole(resume.targetRole || '');
    setFormSummary(resume.summary);
    setFormExperiencesText(
      resume.experiences
        .map((e: ResumeExperienceDTO) => `${e.company} | ${e.role} | ${e.period}\n${e.bulletPoints.map((b: string) => `- ${b}`).join('\n')}`)
        .join('\n\n')
    );
    setFormSkillsText(
      resume.skillGroups
        .map((g: ResumeSkillGroupDTO) => `${g.category}: ${g.skills.join(', ')}`)
        .join('\n')
    );
    setFormIsMaster(resume.isMaster);
  }

  function parseExperiences(text: string): ResumeExperienceDTO[] {
    const blocks = text.split(/\n\s*\n/).filter(b => b.trim());
    return blocks.map((block, idx) => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      const header = lines[0] || '';
      const parts = header.split('|').map(p => p.trim());
      const [company, role, period] = parts;
      const bulletPoints = lines
        .slice(1)
        .map(l => l.replace(/^[-*•]\s*/, '').trim())
        .filter(Boolean);
      if (!company || !role || !period || bulletPoints.length === 0) {
        throw new Error(`Kinh nghiệm ${idx + 1} cần có công ty, chức danh, thời gian và ít nhất một mô tả do bạn cung cấp.`);
      }

      return {
        id: `exp-${idx + 1}`,
        company,
        role,
        period,
        bulletPoints,
        technologies: []
      };
    });
  }

  function parseSkillGroups(text: string): ResumeSkillGroupDTO[] {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    return lines.map(line => {
      const parts = line.split(':');
      if (parts.length >= 2) {
        const category = parts[0].trim();
        const skills = parts[1].split(',').map(s => s.trim()).filter(Boolean);
        return { category, skills };
      }
      return { category: 'Kỹ năng', skills: line.split(',').map(s => s.trim()).filter(Boolean) };
    });
  }

  async function handleSave() {
    if (!formName.trim()) {
      setError('Vui lòng nhập tên phiên bản CV.');
      return;
    }
    setError(null);
    try {
      const experiences = parseExperiences(formExperiencesText);
      const skillGroups = parseSkillGroups(formSkillsText);
      const payload = {
        name: formName.trim(),
        targetRole: formRole.trim() || undefined,
        summary: formSummary.trim(),
        experiences,
        skillGroups,
        isMaster: formIsMaster
      };

      if (editingResume) {
        await resumeRepository.update(editingResume.id, payload);
        setMessage(`Đã cập nhật bản CV "${formName}" thành công.`);
      } else {
        await resumeRepository.create(payload);
        setMessage(`Đã thêm mới bản CV "${formName}" thành công.`);
      }
      setIsCreating(false);
      setEditingResume(null);
      await loadResumes();
    } catch (err: any) {
      setError(err?.message || 'Không thể lưu phiên bản CV.');
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa bản CV "${name}"?`)) return;
    try {
      await resumeRepository.delete(id);
      setMessage(`Đã xóa bản CV "${name}".`);
      await loadResumes();
    } catch (err: any) {
      setError(err?.message || 'Không thể xóa bản CV.');
    }
  }

  async function handleSetMaster(resume: ResumeVariantDTO) {
    try {
      await resumeRepository.update(resume.id, {
        name: resume.name,
        targetRole: resume.targetRole,
        summary: resume.summary,
        experiences: resume.experiences,
        skillGroups: resume.skillGroups,
        isMaster: true
      });
      setMessage(`Đã đặt "${resume.name}" làm CV chính.`);
      await loadResumes();
    } catch (err: any) {
      setError(err?.message || 'Không thể đặt làm CV chính.');
    }
  }

  function handleExport(resume: ResumeVariantDTO) {
    const md = [
      `# ${resume.name}`,
      `**Vị trí mục tiêu**: ${resume.targetRole || 'Chưa thiết lập'}\n`,
      `## Tóm tắt chuyên môn`,
      `${resume.summary}\n`,
      `## Kinh nghiệm làm việc`,
      ...resume.experiences.map((e: ResumeExperienceDTO) => [
        `### ${e.role} — ${e.company} (${e.period})`,
        ...e.bulletPoints.map((b: string) => `- ${b}`),
        e.technologies && e.technologies.length > 0 ? `*Công nghệ*: ${e.technologies.join(', ')}` : '',
        ''
      ].filter(Boolean).join('\n')),
      `## Kỹ năng`,
      ...resume.skillGroups.map((g: ResumeSkillGroupDTO) => `- **${g.category}**: ${g.skills.join(', ')}`)
    ].join('\n');

    navigator.clipboard.writeText(md).then(() => {
      setMessage(`Đã sao chép nội dung "${resume.name}" vào clipboard dưới dạng Markdown!`);
      setTimeout(() => setMessage(null), 3500);
    });
  }

  if (!isOpen) return null;

  return (
    <FeatureSurface page={page} backdropClassName="modal-backdrop" onClose={onClose}>
      <div className="modal-card resume-manager-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="header-title-group">
            <span className="badge badge-accent">Resume Repository</span>
            <h2 className="modal-title">Thư viện CV · bản gốc và bản theo vị trí</h2>
          </div>
          {page && <a className="button button-secondary" href="#f/dossier">Chia sẻ hồ sơ</a>}
          {!page && (<button type="button" className="btn-icon close-manager-btn" onClick={onClose} aria-label="Đóng">✕</button>)}
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          {message && <div className="alert alert-success">{message}</div>}

          {!isCreating && !editingResume ? (
            <div className="manager-list-view">
              <div className="manager-toolbar">
                <span className="count-label">Tổng cộng {resumes.length} phiên bản CV</span>
                <button
                  type="button"
                  className="btn btn-primary btn-create-resume add-resume-btn"
                  onClick={handleStartCreate}
                >
                  + Thêm phiên bản mới
                </button>
              </div>

              {loading ? (
                <div className="loading-state">Đang tải danh sách CV...</div>
              ) : loadError ? (
                <div className="empty-state" role="alert">
                  <p>Không tải được thư viện CV.</p>
                  <p>{loadError}</p>
                  <button type="button" className="btn btn-secondary" onClick={() => void loadResumes()}>Thử tải lại</button>
                </div>
              ) : resumes.length === 0 ? (
                <div className="empty-state">Chưa có phiên bản CV nào. Hãy tạo bản CV đầu tiên của bạn!</div>
              ) : (
                <div className="resume-variants-grid">
                  {resumes.map(r => (
                    <div key={r.id} className={`resume-variant-item resume-card ${r.isMaster ? 'is-master' : ''}`}>
                      <div className="variant-header">
                        <div className="variant-title-wrap">
                          <h3 className="variant-name">{r.name}</h3>
                          {r.isMaster && <span className="badge badge-primary master-badge">CV Chính (Master)</span>}
                        </div>
                        <div className="variant-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline btn-export-resume"
                            onClick={() => handleExport(r)}
                            title="Sao chép Markdown"
                          >
                            Export
                          </button>
                          {!r.isMaster && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline btn-set-master"
                              onClick={() => handleSetMaster(r)}
                              title="Đặt làm CV chính"
                            >
                              Đặt làm chính
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline btn-edit-resume"
                            onClick={() => handleStartEdit(r)}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger btn-delete-resume"
                            onClick={() => handleDelete(r.id, r.name)}
                          >
                            Xóa
                          </button>
                        </div>
                      </div>

                      <div className="variant-role">{r.targetRole || 'Chưa đặt mục tiêu vị trí'}</div>
                      <p className="variant-summary">{r.summary}</p>

                      <div className="variant-meta">
                        <span>{r.experiences.length} kinh nghiệm</span>
                        <span>•</span>
                        <span>{r.skillGroups.reduce((acc: number, g: ResumeSkillGroupDTO) => acc + g.skills.length, 0)} kỹ năng</span>
                      </div>

                      {onSelectVariant && (
                        <div className="variant-select-bar">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm select-this-variant-btn"
                            onClick={() => {
                              onSelectVariant(r);
                              onClose();
                            }}
                          >
                            Chọn phiên bản này
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="manager-form-view">
              <div className="form-header">
                <h3>{editingResume ? `Chỉnh sửa: ${editingResume.name}` : 'Tạo mới phiên bản CV'}</h3>
              </div>

              <div className="field-group">
                <label className="field-label">Tên phiên bản CV *</label>
                <input
                  type="text"
                  aria-label="Tên phiên bản CV" className="text-input input-resume-name"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="VD: CV Frontend React, CV Fullstack Tech Lead..."
                />
              </div>

              <div className="field-group">
                <label className="field-label">Vị trí mục tiêu</label>
                <input
                  type="text"
                  aria-label="Vị trí mục tiêu" className="text-input input-resume-role"
                  value={formRole}
                  onChange={e => setFormRole(e.target.value)}
                  placeholder="VD: Senior React Developer"
                />
              </div>

              <div className="field-group">
                <label className="field-label">Tóm tắt chuyên môn (Professional Summary)</label>
                <textarea
                  aria-label="Tóm tắt chuyên môn" className="textarea-input input-resume-summary"
                  rows={3}
                  value={formSummary}
                  onChange={e => setFormSummary(e.target.value)}
                  placeholder="Kỹ sư phần mềm giàu kinh nghiệm..."
                />
              </div>

              <div className="field-group">
                <label className="field-label">Kinh nghiệm làm việc (Mỗi khối cách nhau bởi dòng trống, định dạng: Công ty | Vị trí | Thời gian)</label>
                <textarea
                  aria-label="Kinh nghiệm làm việc" className="textarea-input input-resume-experiences"
                  rows={6}
                  value={formExperiencesText}
                  onChange={e => setFormExperiencesText(e.target.value)}
                  placeholder={'Acme Corp | Senior Frontend | 2023 - Nay\n- Xây dựng hệ thống UI\n- Tối ưu hiệu năng Web'}
                />
              </div>

              <div className="field-group">
                <label className="field-label">Nhóm kỹ năng (Mỗi dòng một nhóm, ví dụ: Nhóm: Kỹ năng 1, Kỹ năng 2)</label>
                <textarea
                  aria-label="Nhóm kỹ năng" className="textarea-input input-resume-skills"
                  rows={4}
                  value={formSkillsText}
                  onChange={e => setFormSkillsText(e.target.value)}
                  placeholder={'Ngôn ngữ: TypeScript, JavaScript, SQL\nFramework: React, Node.js, Express'}
                />
              </div>

              <div className="field-group checkbox-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    className="checkbox-input input-resume-master"
                    checked={formIsMaster}
                    onChange={e => setFormIsMaster(e.target.checked)}
                  />
                  <span>Đặt phiên bản này làm CV chính (Master Resume)</span>
                </label>
              </div>

              <div className="form-actions-bar">
                <button
                  type="button"
                  className="btn btn-secondary cancel-form-btn"
                  onClick={() => {
                    setIsCreating(false);
                    setEditingResume(null);
                  }}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn btn-primary save-resume-btn"
                  onClick={handleSave}
                >
                  Lưu phiên bản CV
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </FeatureSurface>
  );
}
