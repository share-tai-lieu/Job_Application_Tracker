import { canTransition, describeInvalidTransition } from '@jobtrack/contract';
import './Applications.css';
import { useState, useMemo, useEffect } from 'react';
import {
  Columns3,
  List,
  Plus,
  Search,
  X,
  ArrowUpRight,
  Globe,
  FileSpreadsheet,
  UploadCloud,
  AlertTriangle,
  Tag,
  Clock,
  ChevronRight,
  Scale,
  MoreHorizontal,
  Sparkles,
  MessageCircle
} from 'lucide-react';
import {
  filtered,
  labels,
  statuses,
  priorityLabels,
  calculateStageSla,
  formatDayMonth,
  type Application,
  type Status,
  type ApplicationPriority
} from '../domain';
import type { FollowUpAttentionSummaryDTO, FollowUpAttentionItemDTO } from '@jobtrack/contract';
import { Button, Empty, Monogram, StatusBadge } from '../components/ui';
import { ApplicationRow, Deadline } from './Dashboard';
import BulkActionBar from '../components/BulkActionBar';
import { repository, pipelineRepository, followUpRepository, downloadApplicationsCsv } from '../data';
import ImportCsvModal from '../components/ImportCsvModal';
import type { CsvImportResultDTO } from '@jobtrack/contract';

export type Filters = {
  query: string;
  status: string;
  sort: string;
  view: 'list' | 'pipeline';
  priority?: string;
  tag?: string;
  onlyAttention?: boolean;
};

export const initialFilters: Filters = {
  query: '',
  status: 'all',
  sort: 'created-desc',
  view: 'list',
  priority: 'all',
  tag: '',
  onlyAttention: false
};

const nextStageMap: Partial<Record<Status, Status>> = {
  Saved: 'Applied',
  Applied: 'Screening',
  Screening: 'Interview',
  Interview: 'Offer'
};

export type KanbanLane = {
  key: string;
  title: string;
  targetStatus: Status;
  icon: string;
  filter: (app: Application) => boolean;
};

export const KANBAN_LANES: KanbanLane[] = [
  {
    key: 'saved',
    title: 'Đã lưu',
    targetStatus: 'Saved',
    icon: '📌',
    filter: app => app.status === 'Saved'
  },
  {
    key: 'applied',
    title: 'Đã nộp',
    targetStatus: 'Applied',
    icon: '📤',
    filter: app => app.status === 'Applied'
  },
  {
    key: 'interview',
    title: 'Đang phỏng vấn',
    targetStatus: 'Interview',
    icon: '🎙️',
    filter: app => app.status === 'Interview' || app.status === 'Screening'
  },
  {
    key: 'offer',
    title: 'Nhận Offer',
    targetStatus: 'Offer',
    icon: '🎉',
    filter: app => app.status === 'Offer'
  },
  {
    key: 'closed',
    title: 'Đã đóng',
    targetStatus: 'Rejected',
    icon: '📁',
    filter: app => app.status === 'Rejected' || app.status === 'Withdrawn'
  }
];

export default function Applications({
  apps,
  filters,
  onFilters,
  onOpen,
  onAdd,
  onImport,
  onDecisionMatrix,
  onChat,
  onRefresh,
  notify
}: {
  apps: Application[];
  filters: Filters;
  onFilters: (value: Filters) => void;
  onOpen: (app: Application) => void;
  onAdd: () => void;
  onImport?: () => void;
  onDecisionMatrix?: () => void;
  onChat?: () => void;
  onRefresh?: () => Promise<void> | void;
  notify?: (message: string, isError?: boolean) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [draggingAppId, setDraggingAppId] = useState<string | null>(null);
  const [dragOverLaneKey, setDragOverLaneKey] = useState<string | null>(null);
  const [closedCollapsed, setClosedCollapsed] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [attention, setAttention] = useState<FollowUpAttentionSummaryDTO | null>(null);

  useEffect(() => {
    let cancelled = false;
    void followUpRepository
      .getAttention()
      .then(summary => {
        if (!cancelled) setAttention(summary);
      })
      .catch(() => {
        if (!cancelled) setAttention(null);
      });
    return () => {
      cancelled = true;
    };
  }, [apps]);

  const attentionByApp = useMemo(() => {
    const map = new Map<string, FollowUpAttentionItemDTO>();
    for (const item of attention?.items || []) map.set(item.applicationId, item);
    return map;
  }, [attention]);

  async function handleFollowUpEvent(app: Application, kind: 'followed_up' | 'dismissed' | 'ghosted') {
    try {
      await followUpRepository.recordEvent(app.id, { kind });
      const summary = await followUpRepository.getAttention();
      setAttention(summary);
      const label = kind === 'followed_up' ? 'đã đánh dấu follow-up' : kind === 'dismissed' ? 'đã bỏ qua nhắc' : 'đã đánh dấu không phản hồi';
      setLiveAnnouncement(`${app.position} tại ${app.company} ${label}`);
      notify?.(`Đã cập nhật: ${app.position} — ${label}.`);
    } catch (error) {
      notify?.((error as Error).message || 'Không cập nhật được follow-up.', true);
    }
  }

  function laneKeyOf(status: Status) {
    return KANBAN_LANES.find(lane => lane.filter({ status } as Application))?.key ?? KANBAN_LANES[0].key;
  }

  function handleCardKeyDown(event: React.KeyboardEvent<HTMLElement>, app: Application) {
    if (event.target !== event.currentTarget) return;

    if (!event.ctrlKey && !event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    event.preventDefault();
    if (busy) return;

    const currentIndex = KANBAN_LANES.findIndex(lane => lane.key === laneKeyOf(app.status));
    const nextIndex = event.key === 'ArrowRight' ? currentIndex + 1 : currentIndex - 1;
    const target = KANBAN_LANES[nextIndex];
    if (!target) return;
    if (laneKeyOf(app.status) === target.key) return;

    void handleDropOnLane(app.id, target).then(moved => {
      if (!moved) return;
      setLiveAnnouncement(`Đã chuyển ${app.position} tại ${app.company} sang cột ${target.title}`);
      window.setTimeout(() => {
        const card = document.querySelector<HTMLElement>(`[data-card-id="${app.id}"]`);
        card?.focus();
      }, 120);
    });
  }

  async function handleDropOnLane(appId: string, lane: KanbanLane): Promise<boolean> {
    const targetApp = apps.find(a => a.id === appId);
    if (!targetApp) return false;
    if (laneKeyOf(targetApp.status) === lane.key) return false;

    let targetStatus = lane.targetStatus;
    if (lane.key === 'closed') {
      targetStatus = 'Rejected';
    }
    if (lane.key === 'interview' && targetApp.status === 'Applied') targetStatus = 'Screening';
    if (!canTransition(targetApp.status, targetStatus)) {
      notify?.(describeInvalidTransition(targetApp.status, targetStatus), true);
      return false;
    }

    setBusy(true);
    try {
      const result = await repository.bulkUpdateStatus([appId], targetStatus);
      if (result.rejected?.length) {
        notify?.(`Không chuyển được hồ sơ: ${result.rejected[0].reason}`, true);
        return false;
      }
      if (!result.affectedCount) { notify?.('Không có hồ sơ nào được chuyển. Vui lòng tải lại.', true); return false; }
      notify?.(`Đã chuyển "${targetApp.position}" sang "${lane.title}".`);
      await onRefresh?.();
      return true;
    } catch (err) {
      notify?.((err as Error).message || 'Lỗi khi cập nhật trạng thái.', true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const a of apps) {
      if (Array.isArray(a.tags)) {
        for (const t of a.tags) {
          if (t) set.add(t);
        }
      }
    }
    return Array.from(set).sort();
  }, [apps]);

  const attentionApps = useMemo(() => {
    return apps.filter(a => {
      if (a.deletedAt) return false;
      const state = attentionByApp.get(a.id)?.state;
      return state === 'due' || state === 'overdue';
    });
  }, [apps, attentionByApp]);

  const baseVisible = filtered(apps, filters.query, filters.status, filters.sort, filters.priority, filters.tag);
  const visible = useMemo(() => {
    if (!filters.onlyAttention) return baseVisible;
    return baseVisible.filter(a => {
      const state = attentionByApp.get(a.id)?.state;
      return state === 'due' || state === 'overdue';
    });
  }, [baseVisible, filters.onlyAttention, attentionByApp]);

  useEffect(() => {
    setSelectedIds(previous => {
      if (previous.size === 0) return previous;
      const visibleIds = new Set(visible.map(app => app.id));
      const kept = new Set<string>();
      for (const id of previous) {
        if (visibleIds.has(id)) kept.add(id);
      }
      return kept.size === previous.size ? previous : kept;
    });
  }, [visible]);

  const set = (key: keyof Filters, value: unknown) => onFilters({ ...filters, [key]: value });

  function toggleSelect(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (visible.length === 0) return;
    if (selectedIds.size === visible.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visible.map(a => a.id)));
    }
  }

  async function handleBulkStatus(newStatus: Status) {
    if (selectedIds.size === 0) return;
    setBusy(true);
    try {
      const requestedIds = Array.from(selectedIds);
      const res = await repository.bulkUpdateStatus(requestedIds, newStatus);
      const updatedIds = new Set(res.ids);
      const remainingIds = requestedIds.filter(id => !updatedIds.has(id));
      setSelectedIds(new Set(remainingIds));
      if (res.rejected?.length) {
        const reasons = res.rejected.map(item => `${item.company}: ${item.reason}`).join('; ');
        notify?.(`Đã cập nhật ${res.affectedCount}/${requestedIds.length} hồ sơ. Hồ sơ bị từ chối vẫn đang được chọn: ${reasons}`, true);
      } else if (res.affectedCount === requestedIds.length) {
        notify?.(`Đã cập nhật trạng thái "${labels[newStatus]}" cho ${res.affectedCount} hồ sơ.`);
      } else if (res.affectedCount > 0) {
        notify?.(`Đã cập nhật ${res.affectedCount}/${requestedIds.length} hồ sơ. ${remainingIds.length} hồ sơ chưa được chuyển vẫn đang được chọn.`, true);
      } else {
        notify?.('Không có hồ sơ nào được chuyển. Các hồ sơ vẫn đang được chọn; hãy tải lại rồi thử lại.', true);
      }
      await onRefresh?.();
    } catch (err) {
      notify?.((err as Error).message || 'Lỗi khi cập nhật trạng thái hàng loạt.', true);
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkTrash() {
    if (selectedIds.size === 0) return;
    setBusy(true);
    try {
      const res = await repository.bulkMoveToTrash(Array.from(selectedIds));
      notify?.(`Đã chuyển ${res.affectedCount} hồ sơ vào thùng rác.`);
      setSelectedIds(new Set());
      await onRefresh?.();
    } catch (err) {
      notify?.((err as Error).message || 'Lỗi khi chuyển hồ sơ vào thùng rác.', true);
    } finally {
      setBusy(false);
    }
  }

  function handleBulkExportSelected() {
    const targetApps = apps.filter(a => selectedIds.has(a.id));
    if (targetApps.length === 0) return;
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadApplicationsCsv(targetApps, `jobtrack-selected-${dateStr}.csv`);
    notify?.(`Đã xuất ${targetApps.length} hồ sơ ra file CSV.`);
  }

  function handleExportAll() {
    if (apps.length === 0) {
      notify?.('Chưa có hồ sơ nào để xuất CSV.', true);
      return;
    }
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadApplicationsCsv(apps, `jobtrack-applications-${dateStr}.csv`);
    notify?.(`Đã xuất toàn bộ ${apps.length} hồ sơ ra file CSV.`);
  }

  function handleCsvSuccess(res: CsvImportResultDTO) {
    const dupText = res.skippedDuplicatesCount > 0 ? ` (đã bỏ qua ${res.skippedDuplicatesCount} hồ sơ trùng)` : '';
    notify?.(`Đã nhập thành công ${res.importedCount} hồ sơ${dupText}.`);
    onRefresh?.();
  }

  async function handleQuickAdvance(app: Application, nextStatus: Status) {
    setBusy(true);
    try {
      const result = await repository.bulkUpdateStatus([app.id], nextStatus);
      if (result.rejected?.length) {
        notify?.(`Không chuyển được ${app.position}: ${result.rejected[0].reason}`, true);
        return;
      }
      if (!result.affectedCount) { notify?.('Không chuyển được trạng thái. Vui lòng tải lại.', true); return; }
      notify?.(`Đã chuyển ${app.position} tại ${app.company} sang "${labels[nextStatus]}".`);
      await onRefresh?.();
    } catch (err) {
      notify?.((err as Error).message || 'Lỗi khi cập nhật trạng thái.', true);
    } finally {
      setBusy(false);
    }
  }

  async function handlePriorityChange(app: Application, newPriority: ApplicationPriority) {
    setBusy(true);
    try {
      await pipelineRepository.update(app.id, { priority: newPriority });
      notify?.(`Đã đặt ưu tiên "${priorityLabels[newPriority]}" cho ${app.company}.`);
      await onRefresh?.();
    } catch (err) {
      notify?.((err as Error).message || 'Lỗi khi cập nhật mức ưu tiên.', true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="applications-workspace">
      <div className="page-heading">
        <div>
          <h1>Hồ sơ ứng tuyển</h1>
          <p>{apps.length} cơ hội · mỗi hồ sơ một bước tiếp theo.</p>
        </div>
        <div className="page-heading-actions">
          <details className="page-heading-more">
            <summary aria-label="Thao tác khác">
              <MoreHorizontal size={18} />
            </summary>
            <div className="page-heading-more-menu">
              <a className="button button-secondary" href="#analytics">Phân tích ứng tuyển</a>
              <a className="button button-secondary" href="#f/trash">Thùng rác</a>
              <Button kind="secondary" aria-label="Nhập từ file CSV" onClick={() => setShowCsvModal(true)}>
                <UploadCloud size={18} />
                <span>Nhập CSV</span>
              </Button>
              <Button kind="secondary" aria-label="Xuất file CSV" onClick={handleExportAll}>
                <FileSpreadsheet size={18} />
                <span>Xuất CSV</span>
              </Button>
              {onDecisionMatrix && (
                <Button kind="secondary" aria-label="So sánh cơ hội" onClick={onDecisionMatrix}>
                  <Scale size={18} />
                  <span>So sánh cơ hội</span>
                </Button>
              )}
              {onChat && (
                <Button kind="secondary" aria-label="Mở trợ lý JobTrack" onClick={onChat}>
                  <MessageCircle size={18} />
                  <span>Hỏi trợ lý</span>
                </Button>
              )}
              {onImport && (
                <Button kind="secondary" aria-label="Nhập từ link" onClick={onImport}>
                  <Globe size={18} />
                  <span>Nhập từ link</span>
                </Button>
              )}
            </div>
          </details>
          <Button aria-label="Thêm hồ sơ" onClick={onAdd}>
            <Plus size={18} />
            <span>Thêm hồ sơ</span>
          </Button>
        </div>
      </div>

      {attentionApps.length > 0 && (
        <div className="pipeline-sla-banner" role="status">
          <div className="sla-banner-icon">
            <AlertTriangle size={18} />
          </div>
          <div className="sla-banner-text">
            <strong>Cần chú ý: {attentionApps.length} hồ sơ đã quá nhịp follow-up.</strong>
            <span>Gửi email hỏi thăm hoặc bỏ qua nhắc nếu bạn đã chủ động liên hệ qua kênh khác.</span>
          </div>
          <button
            type="button"
            className={`sla-banner-filter-btn ${filters.onlyAttention ? 'active' : ''}`}
            onClick={() => set('onlyAttention', !filters.onlyAttention)}
            aria-pressed={Boolean(filters.onlyAttention)}
          >
            {filters.onlyAttention ? 'Hiện tất cả hồ sơ' : `Cần chú ý (${attentionApps.length})`}
          </button>
        </div>
      )}

      <div className="filter-bar">
        <label className="search-field">
          <Search size={19} />
          <input
            aria-label="Tìm công ty hoặc vị trí"
            type="search"
            placeholder="Tìm công ty hoặc vị trí…"
            value={filters.query}
            onChange={event => set('query', event.target.value)}
          />
          {filters.query && (
            <button className="icon-button" onClick={() => set('query', '')} aria-label="Xóa tìm kiếm">
              <X size={16} />
            </button>
          )}
        </label>
        <label className="select-field">
          <span className="sr-only">Trạng thái hồ sơ</span>
          <select
            aria-label="Trạng thái hồ sơ"
            value={filters.status}
            onChange={event => set('status', event.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            {statuses.map(status => (
              <option key={status} value={status}>
                {labels[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="select-field">
          <span className="sr-only">Mức độ ưu tiên</span>
          <select
            aria-label="Mức độ ưu tiên"
            value={filters.priority || 'all'}
            onChange={event => set('priority', event.target.value)}
          >
            <option value="all">Tất cả mức ưu tiên</option>
            <option value="urgent">🔥 Khẩn cấp (Urgent)</option>
            <option value="target">🎯 Mục tiêu (Target)</option>
            <option value="safety">🛡️ Dự phòng (Safety)</option>
            <option value="backlog">⏳ Xem xét sau (Backlog)</option>
          </select>
        </label>
        <label className="select-field">
          <span className="sr-only">Sắp xếp</span>
          <select
            aria-label="Sắp xếp"
            value={filters.sort}
            onChange={event => set('sort', event.target.value)}
          >
            <option value="created-desc">Mới tạo nhất</option>
            <option value="created-asc">Cũ nhất</option>
            <option value="applied-desc">Ngày nộp mới nhất</option>
            <option value="applied-asc">Ngày nộp cũ nhất</option>
          </select>
        </label>
      </div>

      {allTags.length > 0 && (
        <div className="pipeline-tags-bar" role="group" aria-label="Lọc theo thẻ tag">
          <span className="pipeline-tags-label"><Tag size={13} /> Thẻ:</span>
          <div className="pipeline-tags-chips">
            {allTags.map(t => (
              <button
                key={t}
                type="button"
                className={`pipeline-tag-chip ${filters.tag === t ? 'active' : ''}`}
                onClick={() => set('tag', filters.tag === t ? '' : t)}
              >
                #{t}
              </button>
            ))}
            {filters.tag && (
              <button
                type="button"
                className="pipeline-tag-clear"
                onClick={() => set('tag', '')}
                title="Xóa bộ lọc thẻ"
              >
                <X size={12} /> Bỏ lọc #{filters.tag}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="list-toolbar">
        <div className="view-switch" role="group" aria-label="Kiểu hiển thị">
          <button aria-pressed={filters.view === 'list'} onClick={() => set('view', 'list')}>
            <List size={17} />Danh sách
          </button>
          <button aria-pressed={filters.view === 'pipeline'} onClick={() => set('view', 'pipeline')}>
            <Columns3 size={17} />Pipeline
          </button>
        </div>
        <span role="status">
          {visible.length} hồ sơ{visible.length !== apps.length ? ` / ${apps.length}` : ''}
        </span>
      </div>

      {!visible.length ? (
        <Empty
          title={apps.length ? 'Chưa có kết quả phù hợp' : 'Cơ hội đầu tiên đang chờ bạn'}
          action={
            <Button onClick={() => (apps.length ? onFilters({ ...filters, query: '', status: 'all', priority: 'all', tag: '', onlyAttention: false }) : onAdd())}>
              {apps.length ? 'Xóa bộ lọc' : 'Thêm hồ sơ đầu tiên'}
            </Button>
          }
        >
          {apps.length
            ? 'Thử tìm với tên công ty hoặc vị trí khác, hoặc bỏ bớt các tiêu chí lọc.'
            : 'Lưu một vị trí bạn quan tâm để bắt đầu theo dõi hành trình ứng tuyển.'}
        </Empty>
      ) : filters.view === 'list' ? (
        <section className="application-list" aria-label="Danh sách hồ sơ">
          <div className="table-heading has-checkbox">
            <label className="table-heading-checkbox" title="Chọn tất cả">
              <input
                type="checkbox"
                checked={visible.length > 0 && selectedIds.size === visible.length}
                onChange={toggleSelectAll}
                aria-label="Chọn tất cả hồ sơ"
              />
            </label>
            <span className="th-monogram" />
            <span>Vị trí / công ty</span>
            <span>Trạng thái</span>
            <span>Bước tiếp theo</span>
            <span>Ngày nộp</span>
            <span />
          </div>
          <div role="list" aria-label="Hồ sơ ứng tuyển">
          {visible.map(app => (
            <ApplicationRow
              key={app.id}
              app={app}
              onOpen={onOpen}
              selectable={true}
              selected={selectedIds.has(app.id)}
              onToggleSelect={() => toggleSelect(app.id)}
            />
          ))}
          </div>
        </section>
      ) : (
        <div className="pipeline" role="region" aria-label="Pipeline năm trạng thái tự nhiên, có thể kéo thả" tabIndex={0}>
          {KANBAN_LANES
            .filter(lane => {
              if (filters.status === 'all') return true;
              if (lane.key === 'closed') return filters.status === 'Rejected' || filters.status === 'Withdrawn';
              if (lane.key === 'interview') return filters.status === 'Interview' || filters.status === 'Screening';
              return filters.status === lane.targetStatus;
            })
            .map(lane => {
              const entries = visible.filter(lane.filter);
              const isClosed = lane.key === 'closed';

              return (
                <section
                  className={`pipeline-lane ${dragOverLaneKey === lane.key ? 'drag-over' : ''} ${isClosed && closedCollapsed ? 'lane-collapsed' : ''}`}
                  key={lane.key}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverLaneKey !== lane.key) setDragOverLaneKey(lane.key);
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                    if (dragOverLaneKey === lane.key) setDragOverLaneKey(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverLaneKey(null);
                    const appId = e.dataTransfer.getData('text/plain') || draggingAppId;
                    if (appId) {
                      void handleDropOnLane(appId, lane);
                    }
                  }}
                >
                  <div className="lane-heading">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '15px' }}>{lane.icon}</span>
                      <h2 style={{ fontSize: '13px', fontWeight: 600 }}>{lane.title}</h2>
                      <span className="count">{entries.length}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {isClosed && (
                        <button
                          type="button"
                          style={{
                            background: 'transparent',
                            border: 0,
                            cursor: 'pointer',
                            fontSize: '11px',
                            color: 'var(--muted)',
                            padding: '2px 4px'
                          }}
                          onClick={() => setClosedCollapsed(prev => !prev)}
                          aria-expanded={!closedCollapsed}
                          title={closedCollapsed ? 'Mở rộng cột Đã đóng' : 'Thu gọn cột Đã đóng'}
                        >
                          {closedCollapsed ? 'Mở' : 'Ẩn'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="lane-quick-add-btn"
                        title="Thêm hồ sơ mới"
                        aria-label="Thêm hồ sơ mới"
                        onClick={() => onAdd()}
                        style={{
                          background: 'transparent',
                          border: '1px solid var(--line)',
                          borderRadius: '5px',
                          padding: '10px',
                          minWidth: '44px',
                          minHeight: '44px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--muted)'
                        }}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>

                  {(!isClosed || !closedCollapsed) && entries.map(app => {
                    const refDate = app.statusUpdatedAt || (app.appliedAt ? `${app.appliedAt}T00:00:00Z` : app.createdAt);
                    const sla = calculateStageSla(app.status, refDate);
                    const nextStage = nextStageMap[app.status];
                    const appliedDate = formatDayMonth(app.appliedAt);
                    const appliedLabel = appliedDate ? `📅 ${appliedDate}` : 'Chưa nộp';
                    const sourceLabel = (app.source || '').trim();
                    const metaTitle = sourceLabel ? `${appliedLabel} · ${sourceLabel}` : appliedLabel;

                    return (
                      <div
                        key={app.id}
                        className={`pipeline-card-wrapper ${draggingAppId === app.id ? 'is-dragging' : ''}`}
                        draggable={!busy}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', app.id);
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggingAppId(app.id);
                        }}
                        onDragEnd={() => {
                          setDraggingAppId(null);
                          setDragOverLaneKey(null);
                        }}
                      >
                        <div
                          className="pipeline-card"

                        >
                          <div className="kanban-card-heading">
                            <label><input type="checkbox" checked={selectedIds.has(app.id)} onChange={() => toggleSelect(app.id)} aria-label={`Chọn ${app.position} tại ${app.company}`} /></label>
                            <StatusBadge status={app.status} />
                          </div>
                          <button type="button" className="kanban-open" data-card-id={app.id} onClick={() => onOpen(app)} onKeyDown={event => handleCardKeyDown(event, app)}>
                            <strong>{app.position}</strong><span>{app.company}</span>
                          </button>
                          <p className="card-next-action">{app.nextAction || 'Chưa đặt bước tiếp theo'}</p>
                          <Deadline value={app.deadline} />
                          <div className="kanban-card-tools">
                            <a href={`#f/resumeOptimizer?appId=${encodeURIComponent(app.id)}`}>CV cho vị trí này<ArrowUpRight size={14} /></a>
                            <details><summary>Thao tác</summary><div className="kanban-card-menu">
                              <label>Mức ưu tiên<select value={app.priority || 'target'} disabled={busy} onChange={e => void handlePriorityChange(app, e.target.value as ApplicationPriority)}>{(['urgent', 'target', 'safety', 'backlog'] as ApplicationPriority[]).map(p => <option key={p} value={p}>{priorityLabels[p]}</option>)}</select></label>
                              {nextStage && <Button kind="secondary" disabled={busy} onClick={() => void handleQuickAdvance(app, nextStage)}>{labels[nextStage]}<ChevronRight size={14} /></Button>}
                              {['due', 'overdue'].includes(attentionByApp.get(app.id)?.state || '') && <><Button kind="secondary" disabled={busy} onClick={() => void handleFollowUpEvent(app, 'followed_up')}>Đã gửi follow-up</Button><Button kind="ghost" disabled={busy} onClick={() => void handleFollowUpEvent(app, 'dismissed')}>Bỏ qua nhắc</Button></>}
                            </div></details>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {(!isClosed || !closedCollapsed) && !entries.length && <p className="lane-empty">Chưa có hồ sơ</p>}
                </section>
              );
            })}
        </div>
      )}

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{liveAnnouncement}</div>

      <BulkActionBar
        selectedCount={selectedIds.size}
        onStatusChange={handleBulkStatus}
        onTrash={handleBulkTrash}
        onExportCsv={handleBulkExportSelected}
        onClear={() => setSelectedIds(new Set())}
        busy={busy}
      />

      {showCsvModal && (
        <ImportCsvModal
          onClose={() => setShowCsvModal(false)}
          onSuccess={handleCsvSuccess}
          existingApps={apps.map(a => ({ company: a.company, position: a.position, url: a.url }))}
        />
      )}
    </section>
  );
}
