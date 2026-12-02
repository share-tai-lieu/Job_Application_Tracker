import { FeatureSurface } from './FeatureSurface';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';
import React, { useState, useEffect, useRef } from 'react';
import {
  type CompanyProfileDTO,
  type CompanyReviewDTO,
  companyRepository
} from '../data';

interface CompanyIntelligenceModalProps {
  isOpen?: boolean;
  page?: boolean;
  companyName: string;
  onClose: () => void;
  onSelectCompany?: (name: string) => void;
  availableCompanies?: string[];
  registerGuard?: RegisterWorkspaceGuard;
}

export function CompanyIntelligenceModal({
  isOpen = true,
  page = false,
  companyName,
  onClose,
  onSelectCompany,
  availableCompanies = [],
  registerGuard
}: CompanyIntelligenceModalProps) {
  const [query, setQuery] = useState<string>(companyName);
  const [activeCompany, setActiveCompany] = useState<string>(companyName);
  const [profile, setProfile] = useState<CompanyProfileDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'salaries' | 'interviews' | 'reviews'>('salaries');

  const [showReviewForm, setShowReviewForm] = useState<boolean>(false);
  const [reviewRole, setReviewRole] = useState<string>('');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewWorkLife, setReviewWorkLife] = useState<number>(4);
  const [reviewComp, setReviewComp] = useState<number>(5);
  const [reviewGrowth, setReviewGrowth] = useState<number>(4);
  const [reviewMgmt, setReviewMgmt] = useState<number>(4);
  const [reviewRecommend, setReviewRecommend] = useState<boolean>(true);
  const [reviewPros, setReviewPros] = useState<string>('');
  const [reviewCons, setReviewCons] = useState<string>('');
  const [reviewAdvice, setReviewAdvice] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  const [enriching, setEnriching] = useState<boolean>(false);
  const [enrichNote, setEnrichNote] = useState<string | null>(null);

  const [showSalaryForm, setShowSalaryForm] = useState<boolean>(false);
  const [salaryRole, setSalaryRole] = useState<string>('');
  const [salaryLevel, setSalaryLevel] = useState<string>('Mid');
  const [salaryAmount, setSalaryAmount] = useState<string>('');
  const [submittingSalary, setSubmittingSalary] = useState<boolean>(false);
  const [salaryRows, setSalaryRows] = useState<Array<{ level: string; count: number; min: number; median: number; max: number }>>([]);
  const [salaryLoadError, setSalaryLoadError] = useState<string | null>(null);
  const [loadingSalaries, setLoadingSalaries] = useState(false);
  const requestId = useRef(0);
  const reviewFormDirty = showReviewForm && JSON.stringify({ reviewRole, reviewRating, reviewWorkLife, reviewComp, reviewGrowth, reviewMgmt, reviewRecommend, reviewPros, reviewCons, reviewAdvice }) !== JSON.stringify({ reviewRole: '', reviewRating: 5, reviewWorkLife: 4, reviewComp: 5, reviewGrowth: 4, reviewMgmt: 4, reviewRecommend: true, reviewPros: '', reviewCons: '', reviewAdvice: '' });
  const salaryFormDirty = showSalaryForm && JSON.stringify({ salaryRole, salaryLevel, salaryAmount }) !== JSON.stringify({ salaryRole: '', salaryLevel: 'Mid', salaryAmount: '' });
  const canDiscard = useWorkspaceGuard(reviewFormDirty || salaryFormDirty, submittingReview || submittingSalary || enriching, registerGuard);

  function resetReviewDraft() {
    setReviewRole('');
    setReviewRating(5);
    setReviewWorkLife(4);
    setReviewComp(5);
    setReviewGrowth(4);
    setReviewMgmt(4);
    setReviewRecommend(true);
    setReviewPros('');
    setReviewCons('');
    setReviewAdvice('');
  }

  function resetSalaryDraft() {
    setSalaryRole('');
    setSalaryLevel('Mid');
    setSalaryAmount('');
  }

  function toggleReviewForm() {
    if (showReviewForm && !canDiscard()) return;
    if (showReviewForm) resetReviewDraft();
    setShowReviewForm(value => !value);
  }

  function toggleSalaryForm() {
    if (showSalaryForm && !canDiscard()) return;
    if (showSalaryForm) resetSalaryDraft();
    setShowSalaryForm(value => !value);
  }

  useEffect(() => {
    if (!isOpen) return;
    if (showReviewForm || showSalaryForm || submittingReview || submittingSalary) return;
    setQuery(companyName);
    setActiveCompany(companyName);
    setActiveTab('salaries');
    setShowReviewForm(false);
    setReviewSuccess(null);
    setError(null);
    if (companyName) {
      void loadProfile(companyName);
    } else {
      requestId.current += 1;
      setProfile(null);
      setLoading(false);
    }
  }, [isOpen, companyName]);

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    const next = query.trim();
    if (!next || !canDiscard()) return;
    resetReviewDraft();
    resetSalaryDraft();
    setActiveCompany(next);
    setError(null);
    if (onSelectCompany) onSelectCompany(next);
    void loadProfile(next);
  }

  async function loadProfile(name: string) {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    setProfile(null);
    setSalaryRows([]);
    setSalaryLoadError(null);
    setReviewSuccess(null);
    setEnrichNote(null);
    setShowSalaryForm(false);
    setShowReviewForm(false);
    resetSalaryDraft();
    resetReviewDraft();
    setLoadingSalaries(false);
    try {
      const data = await companyRepository.get(name);
      if (currentRequest !== requestId.current) return;
      setProfile(data);
      if (data) void loadSalaries(name, currentRequest);
    } catch (err: any) {
      if (currentRequest !== requestId.current) return;
      setError(err?.message || 'Không thể tải hồ sơ thông tin công ty.');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  async function loadSalaries(name: string, currentRequest = requestId.current) {
    setLoadingSalaries(true);
    setSalaryLoadError(null);
    try {
      const rows = await companyRepository.listSalaryContributions(name);
      if (currentRequest === requestId.current) setSalaryRows(rows);
    } catch (err) {
      if (currentRequest === requestId.current) setSalaryLoadError(err instanceof Error ? err.message : 'Không thể tải mức lương.');
    } finally {
      if (currentRequest === requestId.current) setLoadingSalaries(false);
    }
  }

  async function handleEnrich() {
    if (!profile || enriching) return;
    setEnriching(true);
    setEnrichNote(null);
    setError(null);
    const currentRequest = requestId.current;
    try {
      const updated = await companyRepository.enrich(profile.name, profile.website || undefined);
      if (currentRequest !== requestId.current) return;
      setProfile(updated);
      setEnrichNote(
        updated.provenance && Object.keys(updated.provenance).length > 0
          ? 'Đã cập nhật từ nguồn công khai. Mỗi trường có ghi rõ nguồn.'
          : 'Không tìm thấy thông tin đáng tin cậy cho công ty này.'
      );
    } catch (err: any) {
      if (currentRequest !== requestId.current) return;
      setError(err?.message || 'Không tìm được thông tin công ty.');
    } finally {
      setEnriching(false);
    }
  }

  async function handleSalarySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || submittingSalary) return;
    const amount = Number(salaryAmount.replace(/[^0-9]/g, ''));
    if (!salaryRole.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Cần nhập vị trí và mức lương hợp lệ.');
      return;
    }
    setSubmittingSalary(true);
    setError(null);
    const currentRequest = requestId.current;
    try {
      await companyRepository.addSalary(profile.name, {
        role: salaryRole.trim(),
        level: salaryLevel,
        amount,
        currency: 'VND'
      });
      if (currentRequest !== requestId.current) return;
      setShowSalaryForm(false);
      resetSalaryDraft();
      setReviewSuccess('Đã gửi mức lương. Cảm ơn bạn — dữ liệu này giúp người sau.');
      await loadSalaries(profile.name, currentRequest);
    } catch (err: any) {
      if (currentRequest !== requestId.current) return;
      setError(err?.message || 'Không gửi được mức lương.');
    } finally {
      setSubmittingSalary(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || submittingReview) return;
    setSubmittingReview(true);
    setError(null);
    setReviewSuccess(null);
    const currentRequest = requestId.current;
    try {
      await companyRepository.addReview(profile.name, {
        companyName: profile.name,
        role: reviewRole,
        rating: reviewRating,
        workLifeBalance: reviewWorkLife,
        compensationRating: reviewComp,
        careerGrowth: reviewGrowth,
        managementRating: reviewMgmt,
        recommend: reviewRecommend,
        pros: reviewPros,
        cons: reviewCons,
        advice: reviewAdvice || undefined
      });
      if (currentRequest !== requestId.current) return;
      setReviewSuccess('Đã gửi đánh giá thành công! Điểm số công ty đã được cập nhật.');
      setShowReviewForm(false);
      resetReviewDraft();
      await loadProfile(profile.name);
    } catch (err: any) {
      if (currentRequest !== requestId.current) return;
      setError(err?.message || 'Không thể gửi đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
  }

  function formatCurrency(val: number, cur: string) {
    if (cur === 'USD') return `$${val.toLocaleString()}`;
    return `${(val / 1000000).toFixed(0)}M ₫`;
  }

  if (!isOpen) return null;

  return (
    <FeatureSurface page={page} backdropClassName="modal-backdrop" onClose={onClose}>
      <div className="modal-card company-intelligence-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="header-title-group">
            <span className="badge badge-accent">Company Dossier & Intelligence</span>
            <h2 className="modal-title">Hồ Sơ Doanh Nghiệp & Đánh Giá Văn Hóa</h2>
          </div>
          {!page && (<button type="button" className="btn-icon close-company-btn" onClick={onClose} aria-label="Đóng">✕</button>)}
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error" role="alert">{error}<button type="button" className="btn btn-secondary" onClick={() => { if (canDiscard()) void loadProfile(activeCompany); }}>Thử tải lại công ty</button></div>}
          {reviewSuccess && <div className="alert alert-success">{reviewSuccess}</div>}

          <form className="company-search-row" onSubmit={handleSearch}>
            <label htmlFor="company-search-input" className="sr-only">Tên công ty</label>
            <input
              id="company-search-input"
              type="text"
              list="company-search-options"
              placeholder="Nhập tên công ty để tra cứu"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            <datalist id="company-search-options">
              {availableCompanies.map(name => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <button type="submit" className="btn btn-primary" disabled={loading || !query.trim()}>
              {loading ? 'Đang tra…' : 'Tra cứu'}
            </button>
          </form>

          {loading ? (
            <div className="loading-state">Đang tải hồ sơ doanh nghiệp &amp; đối soát dữ liệu thị trường...</div>
          ) : error && !profile ? (
            <p>Chưa tải được hồ sơ công ty.</p>
          ) : !activeCompany ? (
            <div className="empty-state">Nhập tên một công ty để xem hồ sơ.</div>
          ) : !profile ? (
            <div className="empty-state">Không tìm thấy thông tin cho công ty "{activeCompany}".</div>
          ) : (
            <div className="company-dossier-content">
              <div className="company-hero-card">
                <div className="company-identity-row">
                  <div className="company-avatar-box">
                    {profile.logoUrl ? (
                      <img src={profile.logoUrl} alt={profile.name} className="company-logo-img" />
                    ) : (
                      <div className="company-avatar-placeholder">
                        {profile.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="company-info-block">
                    {page ? <h2 className="company-profile-name">{profile.name}</h2> : <h1 className="company-profile-name">{profile.name}</h1>}
                    <div className="company-tags-row">
                      {profile.industry ? (
                        <span className="badge badge-secondary">{profile.industry}</span>
                      ) : (
                        <span className="badge badge-secondary badge-muted">Chưa có ngành</span>
                      )}
                      {profile.size && <span className="company-meta-item">👥 {profile.size}</span>}
                      {profile.headquarters && <span className="company-meta-item">📍 {profile.headquarters}</span>}
                      {profile.website && (
                        <a href={profile.website} target="_blank" rel="noopener noreferrer" className="company-website-link">
                          🌐 {profile.website.replace(/^https?:\/\//, '')}
                        </a>
                      )}
                    </div>

                    {profile.provenance && Object.keys(profile.provenance).length > 0 && (
                      <div className="company-provenance-list">
                        {Object.entries(profile.provenance).map(([field, entry]) => (
                          entry && (
                            <span key={field} className="company-provenance-tag" title={entry.evidence || undefined}>
                              {field === 'industry' ? 'Ngành' : field === 'size' ? 'Quy mô' : field === 'headquarters' ? 'Trụ sở' : field === 'website' ? 'Website' : field}
                              {' · '}
                              {entry.source === 'wikidata' ? 'Wikidata' : entry.source === 'llm_grounded' ? 'Trang web công ty' : entry.source === 'jsonld' ? 'Tin tuyển dụng' : entry.source}
                            </span>
                          )
                        ))}
                      </div>
                    )}

                    {profile.enrichment?.canEnrich && (
                      <div className="company-enrich-row">
                        <button
                          type="button"
                          className="btn btn-secondary company-enrich-btn"
                          onClick={() => void handleEnrich()}
                          disabled={enriching}
                        >
                          {enriching ? 'Đang tìm…' : 'Tìm thông tin công ty'}
                        </button>
                        <span className="muted-text">
                          Đọc website công ty và Wikidata. Không có nguồn thì để trống.
                        </span>
                      </div>
                    )}

                    {enrichNote && <p className="company-enrich-note">{enrichNote}</p>}
                  </div>
                  {profile.cultureScores ? (
                    <div className="company-overall-rating-card">
                      <div className="rating-num-big company-overall-rating">{profile.cultureScores.overall.toFixed(1)}</div>
                      <div className="rating-stars-wrap">
                        {String.fromCharCode(9733).repeat(Math.round(profile.cultureScores.overall))}
                        {String.fromCharCode(9734).repeat(5 - Math.round(profile.cultureScores.overall))}
                      </div>
                      <span className="rating-reviews-count">{profile.cultureScores.totalReviews} đánh giá</span>
                    </div>
                  ) : (
                    <div className="company-overall-rating-card company-overall-rating-empty">
                      <div className="rating-reviews-count">Chưa có đánh giá</div>
                    </div>
                  )}
                </div>

                {profile.cultureScores ? (
                  <div className="culture-metrics-bar-grid">
                    <div className="metric-bar-item">
                      <div className="metric-header">
                        <span>Cân bằng WLB</span>
                        <strong className="score-worklife">{profile.cultureScores.workLife.toFixed(1)}/5</strong>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(profile.cultureScores.workLife / 5) * 100}%` }} />
                      </div>
                    </div>

                    <div className="metric-bar-item">
                      <div className="metric-header">
                        <span>Thu nhập & Phúc lợi</span>
                        <strong className="score-compensation">{profile.cultureScores.compensation.toFixed(1)}/5</strong>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(profile.cultureScores.compensation / 5) * 100}%` }} />
                      </div>
                    </div>

                    <div className="metric-bar-item">
                      <div className="metric-header">
                        <span>Cơ hội phát triển</span>
                        <strong className="score-growth">{profile.cultureScores.careerGrowth.toFixed(1)}/5</strong>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(profile.cultureScores.careerGrowth / 5) * 100}%` }} />
                      </div>
                    </div>

                    <div className="metric-bar-item">
                      <div className="metric-header">
                        <span>Lãnh đạo & Quản lý</span>
                        <strong className="score-management">{profile.cultureScores.management.toFixed(1)}/5</strong>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(profile.cultureScores.management / 5) * 100}%` }} />
                      </div>
                    </div>

                    <div className="metric-bar-item metric-bar-wide">
                      <div className="metric-header">
                        <span>Khuyên bạn bè ứng tuyển</span>
                        <strong className="score-recommend">{profile.cultureScores.recommendRate}%</strong>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill bar-fill-green" style={{ width: `${profile.cultureScores.recommendRate}%` }} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="company-empty-block">
                    <p>Chưa có đánh giá nào từ người dùng JobTrack. Bạn là người đầu tiên?</p>
                    <button type="button" className="btn btn-secondary" onClick={toggleReviewForm}>
                      Viết đánh giá
                    </button>
                  </div>
                )}
              </div>

              <div className="tab-navigation">
                <button
                  type="button"
                  className={`tab-btn tab-salaries ${activeTab === 'salaries' ? 'active' : ''}`}
                  onClick={() => setActiveTab('salaries')}
                >
                  Mặt bằng Lương ({profile.salaryBenchmarks.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn tab-interviews ${activeTab === 'interviews' ? 'active' : ''}`}
                  onClick={() => setActiveTab('interviews')}
                >
                  Câu hỏi Phỏng vấn ({profile.interviewQuestions.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn tab-reviews ${activeTab === 'reviews' ? 'active' : ''}`}
                  onClick={() => setActiveTab('reviews')}
                >
                  Đánh giá ({profile.recentReviews.length})
                </button>
              </div>

              {activeTab === 'salaries' && (
                <div className="tab-pane salaries-pane">
                  <div className="salaries-header-row">
                    <h3 className="section-title">Mức lương do người dùng đóng góp</h3>
                    <span className="muted-text">Chỉ hiện khi có người thật gửi. Chưa có thì để trống.</span>
                  </div>

                  <div className="salary-contribute-row">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={toggleSalaryForm}
                    >
                      {showSalaryForm ? 'Đóng form' : 'Đóng góp mức lương của bạn'}
                    </button>
                  </div>

                  {showSalaryForm && (
                    <form className="salary-form" onSubmit={handleSalarySubmit}><fieldset disabled={submittingSalary} className="workspace-form-fields">
                      <div className="salary-form-grid">
                        <label className="field">
                          <span>Vị trí</span>
                          <input
                            type="text"
                            value={salaryRole}
                            onChange={e => setSalaryRole(e.target.value)}
                            placeholder="VD: Backend Engineer"
                            required
                          />
                        </label>
                        <label className="field">
                          <span>Cấp bậc</span>
                          <select value={salaryLevel} onChange={e => setSalaryLevel(e.target.value)}>
                            <option value="Junior">Junior</option>
                            <option value="Mid">Mid</option>
                            <option value="Senior">Senior</option>
                            <option value="Lead">Lead</option>
                            <option value="Principal">Principal</option>
                          </select>
                        </label>
                        <label className="field">
                          <span>Lương tháng (VND)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={salaryAmount}
                            onChange={e => setSalaryAmount(e.target.value)}
                            placeholder="VD: 25000000"
                            required
                          />
                        </label>
                      </div>
                      <p className="muted-text">Gửi ẩn danh. Mỗi người một lần cho mỗi vị trí và cấp bậc.</p>
                      <button type="submit" className="btn btn-primary" disabled={submittingSalary}>
                        {submittingSalary ? 'Đang gửi…' : 'Gửi mức lương'}
                      </button>
                    </fieldset></form>
                  )}

                  {salaryRows.length > 0 && (
                    <div className="salaries-table-wrap" tabIndex={0} role="region" aria-label="Bảng lương công ty">
                      <table className="salaries-table">
                        <thead>
                          <tr>
                            <th>Cấp bậc</th>
                            <th>Thấp nhất</th>
                            <th>Trung vị</th>
                            <th>Cao nhất</th>
                            <th>Số người gửi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {salaryRows.map(row => (
                            <tr key={row.level} className="salary-row">
                              <td className="font-semibold">{row.level}</td>
                              <td>{row.min.toLocaleString('vi-VN')}đ</td>
                              <td>{row.median.toLocaleString('vi-VN')}đ</td>
                              <td>{row.max.toLocaleString('vi-VN')}đ</td>
                              <td>{row.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {loadingSalaries && <p role="status">Đang tải mức lương...</p>}
                  {salaryLoadError && <div role="alert"><p>{salaryLoadError}</p><button type="button" className="btn btn-secondary" onClick={() => void loadSalaries(profile.name)}>Thử tải lại mức lương</button></div>}

                  {salaryRows.length === 0 && !showSalaryForm && !salaryLoadError && !loadingSalaries && (
                    <div className="company-empty-block">
                      <p>Chưa có ai đóng góp mức lương cho công ty này.</p>
                    </div>
                  )}

                  {profile.salaryBenchmarks.length > 0 && (
                    <div className="salaries-table-wrap" tabIndex={0} role="region" aria-label="Bảng lương công ty">
                      <table className="salaries-table">
                        <thead>
                          <tr>
                            <th>Vị trí</th>
                            <th>Cấp bậc</th>
                            <th>Phổ lương (Min ➔ Max)</th>
                            <th>Trung vị (Median)</th>
                            <th>Mẫu</th>
                          </tr>
                        </thead>
                        <tbody>
                          {profile.salaryBenchmarks.map((sal, i) => (
                            <tr key={i} className="salary-row">
                              <td className="font-semibold">{sal.role}</td>
                              <td>
                                <span className={`badge badge-level-${sal.level.toLowerCase()}`}>{sal.level}</span>
                              </td>
                              <td>
                                <div className="salary-range-cell">
                                  <span className="range-text">
                                    {formatCurrency(sal.min, sal.currency)} - {formatCurrency(sal.max, sal.currency)}
                                  </span>
                                  <div className="salary-range-mini-bar">
                                    <div className="range-fill" />
                                  </div>
                                </div>
                              </td>
                              <td className="font-bold text-accent">
                                {formatCurrency(sal.median, sal.currency)}
                              </td>
                              <td className="muted-text">{sal.sampleSize} báo cáo</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'interviews' && (
                <div className="tab-pane interviews-pane">
                  <div className="interviews-header-row">
                    <h3 className="section-title">Câu hỏi phỏng vấn thực tế & Kinh nghiệm thi tuyển</h3>
                    <span className="muted-text">Thu thập từ các ứng viên đã tham gia tuyển dụng</span>
                  </div>

                  <div className="interview-questions-list">
                    {profile.interviewQuestions.map(q => (
                      <div key={q.id} className="interview-question-card">
                        <div className="question-header">
                          <div className="question-tags">
                            <span className="badge badge-secondary question-category-tag">{q.category.toUpperCase()}</span>
                            <span className={`badge badge-diff-${q.difficulty} question-difficulty-tag`}>
                              Độ khó: {q.difficulty === 'hard' ? 'Khó' : q.difficulty === 'medium' ? 'Vừa' : 'Cơ bản'}
                            </span>
                            <span className="question-role-tag">{q.role}</span>
                          </div>
                        </div>

                        <p className="question-text">"{q.question}"</p>

                        {q.tips && q.tips.length > 0 && (
                          <div className="question-tips-box">
                            <strong>💡 Gợi ý trả lời & Lưu ý:</strong>
                            <ul>
                              {q.tips.map((t, idx) => (
                                <li key={idx}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="tab-pane reviews-pane">
                  <div className="reviews-action-bar">
                    <h3 className="section-title">Nhận xét của nhân viên & ứng viên</h3>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm toggle-review-form-btn"
                      onClick={toggleReviewForm}
                    >
                      {showReviewForm ? '✕ Đóng form' : '+ Viết đánh giá mới'}
                    </button>
                  </div>

                  {showReviewForm && (
                    <form className="add-review-form" onSubmit={handleSubmitReview}><fieldset disabled={submittingReview} className="workspace-form-fields">
                      <h4 className="form-heading">Gửi đánh giá trải nghiệm tại {profile.name}</h4>

                      <div className="form-row">
                        <div className="field-group">
                          <label className="field-label" htmlFor="company-field-1">Vị trí từng đảm nhiệm / Ứng tuyển *</label>
                          <input id="company-field-1"
                            type="text"
                            required
                            className="text-input input-review-role"
                            placeholder="VD: Senior Frontend Engineer..."
                            value={reviewRole}
                            onChange={e => setReviewRole(e.target.value)}
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label" htmlFor="company-field-2">Đánh giá chung (1-5 sao) *</label>
                          <select id="company-field-2"
                            className="select-input select-review-rating"
                            value={reviewRating}
                            onChange={e => setReviewRating(Number(e.target.value))}
                          >
                            <option value={5}>5 sao - Xuất sắc</option>
                            <option value={4}>4 sao - Rất tốt</option>
                            <option value={3}>3 sao - Khá / Ổn</option>
                            <option value={2}>2 sao - Cần cải thiện</option>
                            <option value={1}>1 sao - Kém</option>
                          </select>
                        </div>
                      </div>

                      <div className="ratings-sliders-grid">
                        <div className="field-group">
                          <label className="field-label" htmlFor="company-field-3">Work-Life Balance: {reviewWorkLife}/5</label>
                          <input id="company-field-3"
                            type="range"
                            min="1"
                            max="5"
                            value={reviewWorkLife}
                            onChange={e => setReviewWorkLife(Number(e.target.value))}
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label" htmlFor="company-field-4">Lương & Thưởng: {reviewComp}/5</label>
                          <input id="company-field-4"
                            type="range"
                            min="1"
                            max="5"
                            value={reviewComp}
                            onChange={e => setReviewComp(Number(e.target.value))}
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label" htmlFor="company-field-5">Cơ hội phát triển: {reviewGrowth}/5</label>
                          <input id="company-field-5"
                            type="range"
                            min="1"
                            max="5"
                            value={reviewGrowth}
                            onChange={e => setReviewGrowth(Number(e.target.value))}
                          />
                        </div>

                        <div className="field-group">
                          <label className="field-label" htmlFor="company-field-6">Quản lý & Lãnh đạo: {reviewMgmt}/5</label>
                          <input id="company-field-6"
                            type="range"
                            min="1"
                            max="5"
                            value={reviewMgmt}
                            onChange={e => setReviewMgmt(Number(e.target.value))}
                          />
                        </div>
                      </div>

                      <div className="field-group">
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={reviewRecommend}
                            onChange={e => setReviewRecommend(e.target.checked)}
                          />
                          <span>Khuyên bạn bè ứng tuyển vào công ty này</span>
                        </label>
                      </div>

                      <div className="field-group">
                        <label className="field-label" htmlFor="company-field-7">Điểm mạnh / Trải nghiệm tích cực (Tối thiểu 10 ký tự) *</label>
                        <textarea id="company-field-7"
                          required
                          rows={2}
                          className="textarea-input input-review-pros"
                          placeholder="Những điều bạn thích nhất về môi trường, dự án, đồng nghiệp..."
                          value={reviewPros}
                          onChange={e => setReviewPros(e.target.value)}
                        />
                      </div>

                      <div className="field-group">
                        <label className="field-label" htmlFor="company-field-8">Điểm cần cải thiện / Khó khăn (Tối thiểu 10 ký tự) *</label>
                        <textarea id="company-field-8"
                          required
                          rows={2}
                          className="textarea-input input-review-cons"
                          placeholder="Những hạn chế, áp lực hoặc khâu cần tối ưu..."
                          value={reviewCons}
                          onChange={e => setReviewCons(e.target.value)}
                        />
                      </div>

                      <div className="field-group">
                        <label className="field-label" htmlFor="company-field-9">Lời khuyên dành cho ứng viên mới (Tùy chọn)</label>
                        <input id="company-field-9"
                          type="text"
                          className="text-input input-review-advice"
                          placeholder="Lời khuyên khi phỏng vấn hoặc hòa nhập văn hóa..."
                          value={reviewAdvice}
                          onChange={e => setReviewAdvice(e.target.value)}
                        />
                      </div>

                      <div className="form-actions">
                        <button
                          type="submit"
                          className="btn btn-primary submit-review-btn"
                          disabled={submittingReview}
                        >
                          {submittingReview ? 'Đang gửi...' : 'Đăng đánh giá'}
                        </button>
                      </div>
                    </fieldset></form>
                  )}

                  <div className="reviews-list">
                    {profile.recentReviews.map(rev => (
                      <div key={rev.id} className="review-card">
                        <div className="review-card-header">
                          <div className="review-meta">
                            <strong>{rev.role}</strong>
                            <span className="muted-text">• {new Date(rev.createdAt).toLocaleDateString('vi-VN')}</span>
                          </div>
                          <div className="review-rating-stars">
                            {'★'.repeat(rev.rating)}
                            {'☆'.repeat(5 - rev.rating)}
                          </div>
                        </div>

                        <div className="review-section">
                          <strong className="text-success">Ưu điểm:</strong>
                          <p>{rev.pros}</p>
                        </div>

                        <div className="review-section">
                          <strong className="text-warning">Nhược điểm:</strong>
                          <p>{rev.cons}</p>
                        </div>

                        {rev.advice && (
                          <div className="review-section">
                            <strong>Lời khuyên:</strong>
                            <p className="italic">{rev.advice}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          {onSelectCompany && profile && (
            <button
              type="button"
              className="btn btn-secondary select-company-btn"
              onClick={() => onSelectCompany(profile.name)}
            >
              Chọn công ty này
            </button>
          )}
        </div>
      </div>
    </FeatureSurface>
  );
}
