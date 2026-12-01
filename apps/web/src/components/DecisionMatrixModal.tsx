import { useState, useEffect, useRef } from 'react';
import {
  Scale,
  SlidersHorizontal,
  Trophy,
  Award,
  Sparkles,
  Check,
  Copy,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Briefcase,
  ChevronRight,
  Info
} from 'lucide-react';
import { Button, Dialog } from './ui';
import { decisionRepository } from '../data';
import type { Application } from '../domain';
import {
  DECISION_DIMENSIONS,
  type DecisionDimensionKey,
  DIMENSION_METADATA,
  DEFAULT_WEIGHT_PROFILE,
  type DecisionMatrixComparison,
  normalizeWeights
} from '@jobtrack/contract';

interface Props {
  isOpen?: boolean;
  page?: boolean;
  onClose: () => void;
  applications: Application[];
  onRefreshApps?: () => void;
  notify?: (msg: string, isErr?: boolean) => void;
}

export function DecisionMatrixModal({
  isOpen = true,
  page = false,
  onClose,
  applications,
  onRefreshApps,
  notify
}: Props) {
  const [activeTab, setActiveTab] = useState<'matrix' | 'weights' | 'scorecard'>('matrix');
  const [weights, setWeights] = useState<Record<DecisionDimensionKey, number>>({ ...DEFAULT_WEIGHT_PROFILE });
  const [matrix, setMatrix] = useState<DecisionMatrixComparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryLoad, setRetryLoad] = useState(0);
  const matrixRequestId = useRef(0);
  const [savingWeights, setSavingWeights] = useState(false);
  const [savingScores, setSavingScores] = useState(false);
  const [copied, setCopied] = useState(false);

  const [filterStage, setFilterStage] = useState<'all' | 'interview_offer'>('interview_offer');
  const [selectedAppIds, setSelectedAppIds] = useState<string[]>([]);
  const [editingAppId, setEditingAppId] = useState<string>('');
  const [editingScores, setEditingScores] = useState<Partial<Record<DecisionDimensionKey, number>>>({});
  const [editingNotes, setEditingNotes] = useState('');

  const activeApps = applications.filter((a) => !a.deletedAt);
  const candidateApps = filterStage === 'interview_offer'
    ? activeApps.filter((a) => a.status === 'Interview' || a.status === 'Offer')
    : activeApps;

  useEffect(() => {
    if (!isOpen) return;
    async function init() {
      const requestId = ++matrixRequestId.current;
      setLoading(true);
      setLoadError(null);
      try {
        const loadedWeights = await decisionRepository.getWeights();
        if (requestId !== matrixRequestId.current) return;
        setWeights(loadedWeights);

        const initialSelected = (
          candidateApps.length > 0 ? candidateApps : activeApps
        ).slice(0, 4).map((a) => a.id);

        setSelectedAppIds(initialSelected);
        if (initialSelected.length > 0) {
          setEditingAppId(initialSelected[0]);
        }

        const initialMatrix = initialSelected.length > 0 ? await decisionRepository.getMatrix(initialSelected) : null;
        if (requestId !== matrixRequestId.current) return;
        setMatrix(initialMatrix);
      } catch (err) {
        if (requestId === matrixRequestId.current) setLoadError((err as Error).message || 'Không thể tải ma trận đánh giá.');
        notify?.((err as Error).message || 'Không thể tải ma trận đánh giá.', true);
      } finally {
        if (requestId === matrixRequestId.current) setLoading(false);
      }
    }
    void init();
  }, [isOpen, retryLoad]);

  useEffect(() => {
    if (!editingAppId) return;
    const target = applications.find((a) => a.id === editingAppId);
    if (!target) return;

    const safe: Partial<Record<DecisionDimensionKey, number>> = {};

    if (target.scorecard) {
      for (const k of DECISION_DIMENSIONS) {
        if (typeof target.scorecard[k] === 'number' && Number.isFinite(target.scorecard[k])) {
          safe[k] = target.scorecard[k];
        }
      }
      const storedNotes = (target.scorecard as Record<string, unknown>)._notes;
      setEditingNotes(typeof storedNotes === 'string' ? storedNotes : '');
    } else {
      setEditingNotes('');
    }
    setEditingScores(safe);
  }, [editingAppId, applications]);

  async function handleReloadMatrix(ids = selectedAppIds) {
    const requestId = ++matrixRequestId.current;
    setLoadError(null);
    setLoading(true);
    if (ids.length === 0) {
      setMatrix(null);
      setLoading(false);
      return;
    }
    try {
      const data = await decisionRepository.getMatrix(ids);
      if (requestId !== matrixRequestId.current) return;
      setMatrix(data);
    } catch (err) {
      if (requestId === matrixRequestId.current) setLoadError((err as Error).message || 'Không thể tải ma trận đánh giá.');
      notify?.((err as Error).message || 'Lỗi tính toán ma trận.', true);
    } finally {
      if (requestId === matrixRequestId.current) setLoading(false);
    }
  }

  function toggleAppSelection(id: string) {
    let next: string[];
    if (selectedAppIds.includes(id)) {
      next = selectedAppIds.filter((item) => item !== id);
    } else {
      if (selectedAppIds.length >= 5) {
        notify?.('Bạn có thể chọn tối đa 5 cơ hội để so sánh trực diện.', true);
        return;
      }
      next = [...selectedAppIds, id];
    }
    setSelectedAppIds(next);
    void handleReloadMatrix(next);
  }

  async function handleSaveWeights() {
    setSavingWeights(true);
    try {
      const saved = await decisionRepository.saveWeights(weights);
      setWeights(saved);
      notify?.('Đã lưu cấu hình trọng số quyết định.');
      await handleReloadMatrix();
      setActiveTab('matrix');
    } catch (err) {
      notify?.((err as Error).message || 'Không thể lưu trọng số.', true);
    } finally {
      setSavingWeights(false);
    }
  }

  function handleResetWeights() {
    setWeights({ ...DEFAULT_WEIGHT_PROFILE });
  }

  async function handleSaveScorecard() {
    if (!editingAppId) return;
    if (!DECISION_DIMENSIONS.every(key => editingScores[key] !== undefined)) {
      notify?.('Chọn điểm cho đủ 7 tiêu chí trước khi lưu.', true);
      return;
    }
    setSavingScores(true);
    try {
      await decisionRepository.updateScorecard(editingAppId, {
        scores: editingScores as Record<DecisionDimensionKey, number>,
        notes: editingNotes.trim() || undefined
      });
      notify?.('Đã cập nhật phiếu điểm cho cơ hội.');
      onRefreshApps?.();
      await handleReloadMatrix();
      setActiveTab('matrix');
    } catch (err) {
      notify?.((err as Error).message || 'Không thể lưu phiếu điểm.', true);
    } finally {
      setSavingScores(false);
    }
  }

  async function handleCopySummary() {
    if (!matrix || matrix.opportunities.length === 0) return;
    const lines = [
      '# KẾT QUẢ ĐÁNH GIÁ MA TRẬN QUYẾT ĐỊNH NGHỀ NGHIỆP',
      `Ngày phân tích: ${new Date(matrix.analyzedAt).toLocaleDateString('vi-VN')}`
    ];

    if (matrix.opportunities.every(op => op.compositeScore !== null)) {
      const topPick = matrix.opportunities.find(op => op.id === matrix.topPickId);
      if (topPick) lines.push('', `Đứng đầu theo trọng số cá nhân: ${topPick.company} - ${topPick.position} (${topPick.compositeScore}/100)`);
      lines.push('', '## Xếp hạng theo trọng số cá nhân:');
      matrix.opportunities.forEach((op) => {
        lines.push(`${op.rank}. ${op.company} (${op.position}) — ${op.compositeScore}/100 [Trạng thái: ${op.status}]`);
        if (op.strengths.length > 0) lines.push(`   - Điểm cá nhân cao: ${op.strengths.map((s) => DIMENSION_METADATA[s].label).join(', ')}`);
        if (op.weaknesses.length > 0) lines.push(`   - Điểm cá nhân thấp: ${op.weaknesses.map((w) => DIMENSION_METADATA[w].label).join(', ')}`);
      });
    } else {
      lines.push('', 'Chưa xếp hạng: còn tiêu chí chưa được bạn tự chấm điểm.');
      matrix.opportunities.forEach((op) => {
        const missing = DECISION_DIMENSIONS.filter(dim => op.scores[dim] === undefined).length;
        const scores = DECISION_DIMENSIONS.flatMap(dim => {
          const score = op.scores[dim];
          return score === undefined ? [] : [`${DIMENSION_METADATA[dim].label}: ${score}/10`];
        });
        lines.push('', `${op.company} (${op.position}) [Trạng thái: ${op.status}] — còn thiếu ${missing} tiêu chí`);
        lines.push(...scores);
      });
    }

    if (matrix.categoryWinners.length > 0) {
      lines.push('', '## Điểm cao nhất theo tiêu chí đã đủ dữ liệu:');
      matrix.categoryWinners.forEach((w) => {
        const ratedCount = matrix.opportunities.filter((op) => op.scores[w.dimension] !== undefined).length;
        lines.push(`- ${w.dimensionLabel}: ${w.company} (${w.score}/10, ${ratedCount}/${matrix.totalCompared} cơ hội đã chấm)`);
      });
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      notify?.('Đã sao chép tóm tắt đánh giá vào bộ nhớ tạm.');
    } catch {
      notify?.('Không thể sao chép tóm tắt. Hãy kiểm tra quyền truy cập bộ nhớ tạm.', true);
    }
  }

  const topPick = matrix?.opportunities.find(op => op.id === matrix.topPickId) ?? null;
  const unscoredOpportunities = matrix?.opportunities.filter(op => op.compositeScore === null) ?? [];

  if (!isOpen) return null;

  return (
    <Dialog title="Ma trận Quyết định & So sánh Cơ hội" onClose={onClose} wide inline page={page}>
      <div className="decision-matrix-modal">
        <header className="decision-matrix-header">
          <div className="decision-matrix-tabs">
            <button
              className={`dm-tab-btn ${activeTab === 'matrix' ? 'active' : ''}`}
              onClick={() => setActiveTab('matrix')}
            >
              <Scale size={16} />
              <span>Bảng so sánh cơ hội</span>
            </button>
            <button
              className={`dm-tab-btn ${activeTab === 'weights' ? 'active' : ''}`}
              onClick={() => setActiveTab('weights')}
            >
              <SlidersHorizontal size={16} />
              <span>Trọng số ưu tiên cá nhân</span>
            </button>
            <button
              className={`dm-tab-btn ${activeTab === 'scorecard' ? 'active' : ''}`}
              onClick={() => setActiveTab('scorecard')}
            >
              <Award size={16} />
              <span>Chấm điểm cơ hội</span>
            </button>
          </div>
        </header>

        {loading ? (
          <div className="decision-loading">
            <p>Đang tính toán ma trận quyết định…</p>
          </div>
        ) : loadError ? (
          <div role="alert"><p>{loadError}</p><Button kind="secondary" onClick={() => setRetryLoad(value => value + 1)}>Thử tải lại</Button></div>
        ) : (
          <div className="decision-matrix-content">
            {activeTab === 'matrix' && (
              <div className="dm-view-matrix">
                <div className="dm-filter-bar">
                  <div className="dm-stage-toggle">
                    <button
                      className={`dm-stage-btn ${filterStage === 'interview_offer' ? 'active' : ''}`}
                      onClick={() => setFilterStage('interview_offer')}
                    >
                      Chỉ Phỏng vấn & Offer
                    </button>
                    <button
                      className={`dm-stage-btn ${filterStage === 'all' ? 'active' : ''}`}
                      onClick={() => setFilterStage('all')}
                    >
                      Tất cả hồ sơ ({activeApps.length})
                    </button>
                  </div>

                  <div className="dm-app-selector-chips">
                    <span className="dm-selector-label">Chọn cơ hội so sánh:</span>
                    <div className="dm-chips-list">
                      {candidateApps.map((a) => {
                        const isSelected = selectedAppIds.includes(a.id);
                        return (
                          <button
                            key={a.id}
                            className={`dm-chip ${isSelected ? 'selected' : ''}`}
                            onClick={() => toggleAppSelection(a.id)}
                          >
                            {isSelected && <Check size={13} />}
                            <span>{a.company}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {topPick && (
                  <div className="dm-winner-banner">
                    <div className="dm-winner-icon">
                      <Trophy size={28} />
                    </div>
                    <div className="dm-winner-details">
                        <div className="dm-winner-badge">ĐỨNG ĐẦU THEO TRỌNG SỐ CÁ NHÂN</div>
                      <h3 className="dm-winner-title">
                        {topPick.company} — <span className="dm-winner-pos">{topPick.position}</span>
                      </h3>
                      <p className="dm-winner-desc">
                        Đạt <strong>{topPick.compositeScore}/100 điểm</strong> tổng hợp dựa trên phân bổ trọng số ưu tiên của bạn.
                      </p>
                      {topPick.strengths.length > 0 && (
                        <div className="dm-winner-strengths">
                            <span>Tiêu chí bạn chấm cao:</span>
                          {topPick.strengths.map((str) => (
                            <span key={str} className="dm-strength-pill">
                              {DIMENSION_METADATA[str].label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="dm-winner-scorebox">
                      <div className="dm-score-num">{topPick.compositeScore}</div>
                      <div className="dm-score-denom">/ 100</div>
                    </div>
                  </div>
                )}

                {unscoredOpportunities.length > 0 && (
                  <div className="dm-incomplete-note" role="status">
                    <span>Còn {unscoredOpportunities.length} cơ hội chưa được chấm đủ 7 tiêu chí. Chưa có xếp hạng tổng thể.</span>
                    <Button kind="secondary" onClick={() => {
                      setEditingAppId(unscoredOpportunities[0].id);
                      setActiveTab('scorecard');
                    }}>Tiếp tục chấm điểm</Button>
                  </div>
                )}

                {matrix && matrix.categoryWinners.length > 0 && (
                  <div className="dm-category-champions">
                    <h4 className="dm-section-subtitle">
                      <Sparkles size={16} /> Dẫn đầu theo từng tiêu chí
                    </h4>
                    <div className="dm-champions-grid">
                      {matrix.categoryWinners.map((w) => (
                        <div key={w.dimension} className="dm-champ-card">
                          <span className="dm-champ-dim">{w.dimensionLabel}</span>
                          <strong className="dm-champ-company">{w.company}</strong>
                          <span className="dm-champ-score">{w.score}/10</span>
                          <span className="dm-champ-coverage">
                            {matrix.opportunities.filter((op) => op.scores[w.dimension] !== undefined).length}/{matrix.totalCompared} cơ hội đã chấm
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {matrix && matrix.opportunities.length > 0 ? (
                  <div className="dm-matrix-table-wrapper" role="region" aria-label="Bảng so sánh cơ hội, cuộn ngang khi cần" tabIndex={0}>
                    <table className="dm-table">
                      <thead>
                        <tr>
                          <th className="dm-col-criteria">Tiêu chí đánh giá</th>
                          <th className="dm-col-weight">Trọng số</th>
                          {matrix.opportunities.map((op) => (
                            <th key={op.id} className="dm-col-op">
                              <div className="dm-th-company">
                                <span className={`dm-rank-pill ${op.rank === 1 ? 'rank-1' : ''}`}>
                                  {op.rank === null ? 'Chưa xếp hạng' : `#${op.rank}`}
                                </span>
                                <strong>{op.company}</strong>
                              </div>
                              <div className="dm-th-position">{op.position}</div>
                              <div className="dm-th-score">{op.compositeScore === null ? 'Chưa đủ điểm' : `${op.compositeScore} điểm`}</div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {DECISION_DIMENSIONS.map((dim) => {
                          const meta = DIMENSION_METADATA[dim];
                          const weightVal = matrix.appliedWeights[dim];
                          const winner = matrix.categoryWinners.find((w) => w.dimension === dim);

                          return (
                            <tr key={dim}>
                              <td className="dm-td-criteria">
                                <strong>{meta.label}</strong>
                                <small>{meta.description}</small>
                              </td>
                              <td className="dm-td-weight">
                                <span className="dm-weight-badge">{weightVal}%</span>
                              </td>
                              {matrix.opportunities.map((op) => {
                                  const score = op.scores[dim];
                                const isWinner = winner?.winningOpportunityId === op.id;

                                return (
                                  <td
                                    key={op.id}
                                    className={`dm-td-score ${isWinner ? 'is-champ' : ''}`}
                                  >
                                    <div className="dm-cell-score">
                                      <span className="dm-score-val">{score === undefined ? 'Chưa chấm' : `${score}/10`}</span>
                                      {isWinner && <Award size={14} className="dm-champ-icon" />}
                                    </div>
                                    {score !== undefined && <div className="dm-meter-bar">
                                      <div className={`dm-meter-fill ${score >= 8 ? 'high' : score >= 5 ? 'med' : 'low'}`} style={{ width: `${score * 10}%` }} />
                                    </div>}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td colSpan={2} className="dm-td-total-label">
                            <strong>ĐIỂM TỔNG HỢP (COMPOSITE)</strong>
                          </td>
                          {matrix.opportunities.map((op) => (
                            <td key={op.id} className="dm-td-total-score">
                              <span className="dm-final-score">{op.compositeScore === null ? 'Chưa đủ điểm' : op.compositeScore}</span>
                              {op.compositeScore !== null && <span className="dm-final-denom">/ 100</span>}
                              <button
                                className="dm-edit-card-link"
                                onClick={() => {
                                  setEditingAppId(op.id);
                                  setActiveTab('scorecard');
                                }}
                              >
                                Chỉnh điểm
                              </button>
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <div className="dm-empty-state">
                    <AlertCircle size={28} />
                    <p>Chưa có cơ hội nào được chọn để so sánh.</p>
                    <p className="dm-empty-sub">Hãy chọn ít nhất 1 cơ hội từ danh sách phía trên.</p>
                  </div>
                )}

                <div className="dm-footer-actions">
                  <Button kind="secondary" onClick={handleCopySummary}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    <span>{copied ? 'Đã sao chép!' : 'Sao chép tóm tắt đánh giá'}</span>
                  </Button>
                  <Button
                    kind="secondary"
                    onClick={() => setActiveTab('weights')}
                  >
                    <SlidersHorizontal size={16} />
                    <span>Tùy chỉnh trọng số</span>
                  </Button>
                </div>
              </div>
            )}

            {activeTab === 'weights' && (
              <div className="dm-view-weights">
                <div className="dm-weights-intro">
                  <Info size={20} />
                  <div>
                    <h4>Trọng số Ưu tiên Cá nhân</h4>
                    <p>
                      Mỗi người có tiêu chí lựa chọn khác nhau. Kéo thanh trượt để thể hiện mức độ quan trọng
                      của từng tiêu chí. Hệ thống sẽ tự động chuẩn hóa để tổng bằng 100%.
                    </p>
                  </div>
                </div>

                <div className="dm-weights-list">
                  {DECISION_DIMENSIONS.map((dim) => {
                    const meta = DIMENSION_METADATA[dim];
                    const val = weights[dim];

                    return (
                      <div key={dim} className="dm-weight-item">
                        <div className="dm-weight-info">
                          <label className="dm-weight-label" htmlFor={`weight-${dim}`}>{meta.label}</label>
                          <span className="dm-weight-desc">{meta.description}</span>
                        </div>
                        <div className="dm-weight-control">
                          <input
                            id={`weight-${dim}`}
                            type="range"
                            min="0"
                            max="100"
                            value={val}
                            onChange={(e) =>
                              setWeights({
                                ...weights,
                                [dim]: Number(e.target.value)
                              })
                            }
                            className="dm-slider"
                          />
                          <span className="dm-weight-pct">{val}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="dm-weights-actions">
                  <Button kind="ghost" onClick={handleResetWeights}>
                    <RotateCcw size={15} />
                    <span>Đặt lại mặc định</span>
                  </Button>
                  <Button
                    onClick={handleSaveWeights}
                    disabled={savingWeights}
                  >
                    <CheckCircle2 size={16} />
                    <span>{savingWeights ? 'Đang lưu…' : 'Lưu và Áp dụng'}</span>
                  </Button>
                </div>
              </div>
            )}

            {activeTab === 'scorecard' && (
              <div className="dm-view-scorecard">
                <div className="dm-scorecard-selector">
                  <label htmlFor="app-select">Chọn cơ hội để chấm điểm:</label>
                  <select
                    id="app-select"
                    value={editingAppId}
                    onChange={(e) => setEditingAppId(e.target.value)}
                    className="dm-select"
                  >
                    {activeApps.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.company} — {a.position} ({a.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dm-scores-list">
                  {DECISION_DIMENSIONS.map((dim) => {
                    const meta = DIMENSION_METADATA[dim];
                    const score = editingScores[dim];

                    return (
                      <div key={dim} className="dm-score-item">
                        <div className="dm-score-info">
                          <strong className="dm-score-title">{meta.label}</strong>
                          <span className="dm-score-desc">{meta.description}</span>
                        </div>
                        <div className="dm-score-control">
                          <select
                            aria-label={`${meta.label} điểm`}
                            value={score === undefined ? '' : String(score)}
                            onChange={(e) =>
                              setEditingScores({
                                ...editingScores,
                                [dim]: e.target.value ? Number(e.target.value) : undefined
                              })
                            }
                            className="dm-select"
                          >
                            <option value="">Chưa chấm</option>
                            {Array.from({ length: 10 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value}/10</option>)}
                          </select>
                          <div className="dm-score-box">
                            <span className="dm-score-digital">{score ?? '—'}</span>
                            {score !== undefined && <span className="dm-score-ten">/10</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="dm-score-notes">
                  <label htmlFor="dm-notes">Ghi chú & Cảm nhận cá nhân:</label>
                  <textarea
                    id="dm-notes"
                    rows={2}
                    value={editingNotes}
                    onChange={(e) => setEditingNotes(e.target.value)}
                    placeholder="Ấn tượng về phỏng vấn, trao đổi với đồng nghiệp tương lai..."
                    className="dm-textarea"
                  />
                </div>

                <div className="dm-scorecard-actions">
                  <Button
                    onClick={handleSaveScorecard}
                    disabled={savingScores || !DECISION_DIMENSIONS.every(key => editingScores[key] !== undefined)}
                  >
                    <CheckCircle2 size={16} />
                    <span>{savingScores ? 'Đang lưu…' : 'Lưu phiếu điểm'}</span>
                  </Button>
                  {!DECISION_DIMENSIONS.every(key => editingScores[key] !== undefined) && <p role="status">Chọn điểm cho đủ 7 tiêu chí để lưu và so sánh.</p>}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
