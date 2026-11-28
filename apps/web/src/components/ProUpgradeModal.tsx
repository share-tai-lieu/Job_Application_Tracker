import { useState, useEffect, useRef } from 'react';
import {
  Crown,
  Sparkles,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Copy,
  CheckCircle2,
  RefreshCw,
  Zap,
  Clock,
  ArrowLeft
} from 'lucide-react';
import { Button, Dialog } from './ui';
import { proRepository } from '../data';
import type {
  ProPlan,
  ProPlanDTO,
  ProStatusDTO,
  CheckoutResultDTO,
  ProOrderDTO
} from '@jobtrack/contract';

interface Props {
  page?: boolean;
  onClose: () => void;
  onSuccess?: (status: ProStatusDTO) => void;
  notify?: (msg: string, isErr?: boolean) => void;
}

export default function ProUpgradeModal({
  page = false,
  onClose,
  onSuccess,
  notify
}: Props) {
  const [view, setView] = useState<'plans' | 'checkout' | 'success'>('plans');
  const [plans, setPlans] = useState<ProPlanDTO[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<ProPlan | null>(null);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<CheckoutResultDTO | null>(null);
  const [order, setOrder] = useState<ProOrderDTO | null>(null);
  const [proStatus, setProStatus] = useState<ProStatusDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(1800);
  const pollTimerRef = useRef<number | null>(null);

  async function loadPlans() {
    setLoadingPlans(true);
    setPlansError(null);
    try {
      const res = await proRepository.getPlans();
      const validPlans = (res || []).filter(plan => ['monthly', 'quarterly', 'yearly'].includes(plan.plan) && Number.isFinite(plan.amount) && plan.amount > 0 && Number.isInteger(plan.durationDays) && plan.durationDays > 0 && Boolean(plan.currency?.trim()));
      setPlans(validPlans);
      setSelectedPlan(validPlans[0]?.plan || null);
      if (validPlans.length === 0) setPlansError('Hiện chưa có gói hợp lệ để đăng ký.');
    } catch (err) {
      setPlansError(err instanceof Error ? err.message : 'Không thể tải danh sách gói.');
    } finally {
      setLoadingPlans(false);
    }
  }

  useEffect(() => {
    void loadPlans();
  }, []);

  useEffect(() => {
    if (view !== 'checkout' || !checkout) {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    let active = true;
    let polling = false;
    const poll = async () => {
      if (!active || polling) return;
      polling = true;
      try {
        const curOrder = await proRepository.getOrder(checkout.orderId);
        if (!active) return;
        setPollError(null);
        setOrder(curOrder);
        if (curOrder.status === 'paid') {
          const status = await proRepository.getStatus();
          if (!active) return;
          setProStatus(status);
          setView('success');
          if (onSuccess) onSuccess(status);
          if (notify) notify('Nâng cấp gói JobTrack Pro thành công!');
        }
      } catch (err) {
        if (active) setPollError(err instanceof Error ? err.message : 'Không thể kiểm tra trạng thái đơn hàng. Sẽ tự thử lại.');
      } finally {
        polling = false;
      }
    };

    pollTimerRef.current = window.setInterval(poll, 3000);

    const timer = setInterval(() => {
      setCountdown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      active = false;
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      clearInterval(timer);
    };
  }, [view, checkout, onSuccess, notify]);

  const handleCreateCheckout = async () => {
    if (busy || loadingPlans || plansError || !selectedPlan || !plans.some(plan => plan.plan === selectedPlan)) return;
    setBusy(true);
    try {
      const res = await proRepository.createCheckout(selectedPlan);
      setCheckout(res);
      setCountdown(1800);
      setView('checkout');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể khởi tạo đơn hàng.';
      if (notify) notify(msg, true);
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateWebhook = async () => {
    if (!checkout) return;
    setSimulating(true);
    try {
      const res = await proRepository.simulatePaid(checkout.orderId);
      if (res.success) {
        const status = await proRepository.getStatus();
        setProStatus(status);
        setView('success');
        if (onSuccess) onSuccess(status);
        if (notify) notify('Mô phỏng thanh toán thành công! Gói Pro đã được kích hoạt.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Mô phỏng thanh toán thất bại.';
      if (notify) notify(msg, true);
    } finally {
      setSimulating(false);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
    if (notify) notify(`Đã sao chép ${field} vào bộ nhớ tạm!`);
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog title="Gói Hội Viên JobTrack Pro" wide onClose={onClose} busy={busy || simulating} inline page={page}>
      <div className="dialog-body">
        <div className="pro-modal-container">
          {view === 'plans' && (
            <div className="pro-view-plans">
              <div className="pro-modal-header">
                <div className="pro-header-badge">
                  <Crown className="w-4 h-4 text-amber-500 mr-1.5 inline" />
                  <span className="font-semibold text-amber-600 dark:text-amber-400 text-xs tracking-wider uppercase">
                    JobTrack Premium
                  </span>
                </div>
                <h2 className="pro-modal-title">Nâng Cấp Hội Viên JobTrack Pro</h2>
                <p className="pro-modal-subtitle">
                  Mở khóa toàn bộ trợ lý AI cao cấp: Mock Interview STAR, So sánh đa Offer & Đàm phán lương
                </p>
              </div>

              {loadingPlans && <p role="status">Đang tải các gói...</p>}
              {plansError && <div role="alert"><p>{plansError}</p><Button kind="secondary" onClick={() => void loadPlans()}>Thử tải lại</Button></div>}
              <div className="pro-pricing-grid">
                {plans.map(p => {
                  const isSelected = selectedPlan === p.plan;
                  return (
                    <div
                      key={p.plan}
                      className={`pro-pricing-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedPlan(p.plan)}
                    >
                      {p.highlightBadge && (
                        <div className="pro-card-badge">{p.highlightBadge}</div>
                      )}
                      <div className="pro-card-header">
                        <div className="pro-plan-name">{p.name || p.plan}</div>
                        <div className="pro-plan-price">
                          <span className="pro-price-amount">
                            {p.amount.toLocaleString('vi-VN')}
                          </span>
                          <span className="pro-price-unit">đ</span>
                        </div>
                        <div className="pro-plan-duration">
                          Thời hạn {p.durationDays} ngày
                          {p.savingsPercent && (
                            <span className="pro-savings-tag">
                              Tiết kiệm {p.savingsPercent}%
                            </span>
                          )}
                        </div>
                      </div>

                      <ul className="pro-feature-list">
                        {(p.features || []).map((feat, idx) => (
                          <li key={idx} className="pro-feature-item">
                            <Check className="w-4 h-4 text-emerald-500 mr-2 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pro-card-footer">
                        <button
                          type="button"
                          className={`pro-select-btn ${isSelected ? 'active' : ''}`}
                          onClick={e => {
                            e.stopPropagation();
                            setSelectedPlan(p.plan);
                          }}
                        >
                          {isSelected ? 'Đang chọn gói này' : 'Chọn gói'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pro-modal-actions">
                <Button
                  kind="primary"
                  onClick={handleCreateCheckout}
                  disabled={busy || loadingPlans || !!plansError || !selectedPlan}
                  className="pro-submit-btn"
                >
                  {busy ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Đang xử lý...
                    </>
                  ) : (
                    <>
                      Tiến hành đăng ký
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {view === 'checkout' && checkout && (
            <div className="pro-view-checkout">
              {pollError && <div role="alert">{pollError}</div>}
              <div className="pro-checkout-header">
                <button
                  type="button"
                  className="pro-back-link"
                  onClick={() => setView('plans')}
                >
                  <ArrowLeft className="w-4 h-4 mr-1 inline" />
                  Quay lại chọn gói
                </button>
                <h2 className="pro-checkout-title">Hướng Dẫn Chuyển Khoản Đăng Ký</h2>
                <div className="pro-countdown-banner">
                  <Clock className="w-4 h-4 mr-1.5 text-amber-500 inline" />
                  <span>Đơn hàng tự động hết hạn sau: <strong>{formatSeconds(countdown)}</strong></span>
                </div>
              </div>

              {checkout.vietQrUrl && (
                <div
                  className="pro-vietqr-card"
                  style={{
                    textAlign: 'center',
                    margin: '16px auto',
                    padding: '18px',
                    background: '#ffffff',
                    borderRadius: '16px',
                    border: '2px solid #2563eb',
                    boxShadow: '0 10px 25px -5px rgba(37, 99, 235, 0.15)',
                    maxWidth: '400px'
                  }}
                >
                  <p style={{ fontWeight: 700, color: '#1e3a8a', marginBottom: '10px', fontSize: '15px' }}>
                    Quét Mã VietQR Bằng App Ngân Hàng / MoMo:
                  </p>
                  <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '12px', display: 'inline-block' }}>
                    <img
                      src={checkout.vietQrUrl}
                      alt="Mã VietQR thanh toán"
                      style={{ maxWidth: '280px', width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }}
                    />
                  </div>
                  <div style={{ marginTop: '12px', fontSize: '13px', color: '#1f2937', textAlign: 'left', lineHeight: '1.6', background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    {checkout.bankName && <div>Ngân hàng: <strong>{checkout.bankName}</strong></div>}
                    {checkout.accountNo && <div>Số tài khoản: <strong style={{ color: '#2563eb' }}>{checkout.accountNo}</strong></div>}
                    {checkout.accountName && <div>Chủ tài khoản: <strong>{checkout.accountName}</strong></div>}
                    <div>Số tiền: <strong style={{ color: '#059669' }}>{checkout.amount.toLocaleString('vi-VN')} VND</strong></div>
                    <div>Nội dung: <strong style={{ color: '#d97706' }}>{checkout.transferCode}</strong></div>
                  </div>
                  {checkout.checkoutUrl && (
                    <div style={{ marginTop: '12px' }}>
                      <a
                        href={checkout.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          background: '#059669',
                          color: '#ffffff',
                          padding: '10px 18px',
                          borderRadius: '8px',
                          fontWeight: 600,
                          textDecoration: 'none',
                          fontSize: '13px'
                        }}
                      >
                        <span>Mở Cổng Thanh Toán PayOS Web</span>
                        <ArrowRight className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                  <p style={{ fontSize: '11px', color: '#6b7280', marginTop: '8px', marginBottom: 0 }}>
                    Hệ thống sẽ tự động kích hoạt gói Pro ngay sau khi bạn hoàn tất chuyển khoản!
                  </p>
                </div>
              )}

              {!checkout.vietQrUrl && checkout.checkoutUrl && (
                <div style={{ textAlign: 'center', margin: '16px 0', padding: '16px', background: 'rgba(5, 150, 105, 0.08)', borderRadius: '12px', border: '1px solid rgba(5, 150, 105, 0.25)' }}>
                  <a
                    href={checkout.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: '#059669',
                      color: '#ffffff',
                      padding: '12px 24px',
                      borderRadius: '8px',
                      fontWeight: 600,
                      textDecoration: 'none',
                      fontSize: '15px'
                    }}
                  >
                    <span>Mở Cổng Thanh Toán PayOS (Quét mã VietQR)</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px', marginBottom: 0 }}>
                    Hỗ trợ chuyển khoản tự động qua Vietcombank, Techcombank, VPBank, MBBank, VietinBank và tất cả ngân hàng tại Việt Nam.
                  </p>
                </div>
              )}

              {checkout.testNotice && (
                <div className="pro-test-mode-notice">
                  <AlertCircle className="w-5 h-5 text-blue-500 mr-2 shrink-0" />
                  <div>
                    <strong className="block font-semibold text-blue-900 dark:text-blue-200">
                      Chế độ thử nghiệm an toàn (Test Mode)
                    </strong>
                    <span className="text-xs text-blue-800 dark:text-blue-300">
                      {checkout.testNotice}
                    </span>
                  </div>
                </div>
              )}

              <div className="pro-checkout-details-box">
                <div className="pro-detail-row">
                  <span className="pro-detail-label">Gói đăng ký:</span>
                  <span className="pro-detail-value font-semibold">
                    {checkout.plan === 'monthly' ? 'Gói 1 Tháng' : checkout.plan === 'quarterly' ? 'Gói 3 Tháng' : 'Gói 1 Năm'}
                  </span>
                </div>
                <div className="pro-detail-row">
                  <span className="pro-detail-label">Số tiền cần thanh toán:</span>
                  <div className="pro-detail-value-group">
                    <span className="pro-detail-amount">
                      {checkout.amount.toLocaleString('vi-VN')} {checkout.currency}
                    </span>
                    <button
                      type="button"
                      className="pro-copy-icon-btn"
                      onClick={() => copyToClipboard(String(checkout.amount), 'số tiền')}
                      title="Sao chép số tiền"
                    >
                      {copiedField === 'số tiền' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="pro-detail-row highlight">
                  <span className="pro-detail-label">Mã nội dung chuyển khoản:</span>
                  <div className="pro-detail-value-group">
                    <span className="pro-transfer-code">{checkout.transferCode}</span>
                    <button
                      type="button"
                      className="pro-copy-icon-btn"
                      onClick={() => copyToClipboard(checkout.transferCode, 'mã chuyển khoản')}
                      title="Sao chép mã"
                    >
                      {copiedField === 'mã chuyển khoản' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="pro-detail-row">
                  <span className="pro-detail-label">Mã đơn hàng:</span>
                  <span className="pro-detail-order-id">{checkout.orderId}</span>
                </div>
              </div>

              <div className="pro-polling-status">
                <RefreshCw className="w-4 h-4 text-blue-500 mr-2 animate-spin inline" />
                <span className="text-xs text-muted-foreground">
                  Hệ thống đang tự động lắng nghe và cập nhật trạng thái thanh toán...
                </span>
              </div>

              <div className="pro-dev-simulate-box">
                <div className="pro-dev-simulate-desc">
                  <Zap className="w-4 h-4 text-amber-500 mr-1.5 inline" />
                  <span className="text-xs font-medium">Dành cho Nhà phát triển & Kiểm thử:</span>
                </div>
                <button
                  type="button"
                  className="pro-simulate-webhook-btn"
                  onClick={handleSimulateWebhook}
                  disabled={simulating}
                >
                  {simulating ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
                      Đang gửi Webhook HMAC-SHA256...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-400" />
                      Mô phỏng thanh toán Webhook thành công
                    </>
                  )}
                </button>
              </div>

            </div>
          )}

          {view === 'success' && (
            <div className="pro-view-success">
              <div className="pro-success-icon-wrap">
                <div className="pro-success-circle">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500" />
                </div>
              </div>

              <h2 className="pro-success-title">Nâng Cấp Gói Pro Thành Công!</h2>
              <p className="pro-success-subtitle">
                Tài khoản của bạn đã được nâng cấp lên hạng <strong>JobTrack Pro</strong>.
              </p>

              {proStatus?.expiresAt && (
                <div className="pro-success-expiry">
                  <Clock className="w-4 h-4 mr-1.5 text-primary inline" />
                  Thời hạn sử dụng đến:{' '}
                  <strong>{new Date(proStatus.expiresAt).toLocaleDateString('vi-VN')}</strong>
                </div>
              )}

              <div className="pro-success-perks">
                <div className="pro-perks-title">Đặc quyền Pro đã mở khóa:</div>
                <div className="pro-perks-grid">
                  <div className="pro-perk-item">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 mr-2 shrink-0" />
                    <span>Quản lý không giới hạn hồ sơ</span>
                  </div>
                  <div className="pro-perk-item">
                    <Sparkles className="w-4 h-4 text-emerald-500 mr-2 shrink-0" />
                    <span>AI Mock Interview STAR chuẩn hóa</span>
                  </div>
                  <div className="pro-perk-item">
                    <Sparkles className="w-4 h-4 text-emerald-500 mr-2 shrink-0" />
                    <span>AI Đàm phán thù lao & Decision Matrix</span>
                  </div>
                  <div className="pro-perk-item">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 mr-2 shrink-0" />
                    <span>Ưu tiên băng thông và tốc độ xử lý</span>
                  </div>
                </div>
              </div>

              <div className="pro-modal-actions center">
                <Button
                  kind="primary"
                  onClick={onClose}
                  className="pro-explore-btn"
                >
                  Bắt đầu trải nghiệm ngay
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
