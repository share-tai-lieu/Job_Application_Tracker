import { useEffect, useRef, useState } from 'react';
import { Copy, Link2, RotateCcw, Trash2 } from 'lucide-react';
import { portfolioRepository } from '../data';
import type { PortfolioConfigDTO } from '../domain';
import { Button, Dialog } from './ui';
import { useWorkspaceGuard, type RegisterWorkspaceGuard } from './useWorkspaceGuard';

interface DossierConfigModalProps {
  isOpen?: boolean;
  page?: boolean;
  onClose: () => void;
  registerGuard?: RegisterWorkspaceGuard;
}

export const DossierConfigModal = ({ isOpen = true, page = false, onClose, registerGuard }: DossierConfigModalProps) => {
  const [portfolio, setPortfolio] = useState<PortfolioConfigDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [revoking, setRevoking] = useState(false);
  const requestId = useRef(0);
  const copyVersion = useRef(0);
  const revokePending = useRef(false);
  const canLeave = useWorkspaceGuard(false, revoking, registerGuard);

  async function loadPortfolio() {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setLoadError('');
    setActionError('');
    setMessage('');
    setPortfolio(null);
    try {
      const result = await portfolioRepository.getPortfolio();
      if (currentRequest === requestId.current) setPortfolio(result);
    } catch (error) {
      if (currentRequest === requestId.current) setLoadError(error instanceof Error ? error.message : 'Không tải được liên kết chia sẻ cũ.');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (isOpen) void loadPortfolio();
    return () => { requestId.current += 1; };
  }, [isOpen]);

  async function revokeLink() {
    if (!portfolio?.shareToken || revokePending.current || !window.confirm('Hủy liên kết chia sẻ này? Người nhận sẽ không mở được hồ sơ qua liên kết đó nữa.')) return;
    revokePending.current = true;
    copyVersion.current += 1;
    setRevoking(true);
    setActionError('');
    setMessage('');
    const currentRequest = requestId.current;
    try {
      const revoked = await portfolioRepository.revokeToken();
      if (!revoked) throw new Error('Chưa hủy được liên kết. Hãy thử lại.');
      if (currentRequest !== requestId.current) return;
      setPortfolio(current => current ? { ...current, shareToken: null, tokenExpiresAt: null } : null);
      setMessage('Đã hủy liên kết chia sẻ. Dữ liệu hồ sơ vẫn được giữ lại.');
    } catch (error) {
      if (currentRequest === requestId.current) setActionError(error instanceof Error ? error.message : 'Chưa hủy được liên kết. Hãy thử lại.');
    } finally {
      revokePending.current = false;
      if (currentRequest === requestId.current) setRevoking(false);
    }
  }

  const publicUrl = portfolio?.shareToken ? `${window.location.origin}/#dossier/${portfolio.shareToken}` : '';
  const expired = Boolean(portfolio?.tokenExpiresAt && new Date(portfolio.tokenExpiresAt).getTime() <= Date.now());
  const active = Boolean(portfolio?.shareToken && portfolio.isPublic && !expired);

  async function copyLink() {
    if (!publicUrl || !active || revokePending.current) return;
    const currentRequest = requestId.current;
    const currentCopy = ++copyVersion.current;
    setActionError('');
    setMessage('');
    try {
      await navigator.clipboard.writeText(publicUrl);
      if (currentRequest === requestId.current && currentCopy === copyVersion.current && !revokePending.current) setMessage('Đã sao chép liên kết cũ.');
    } catch {
      if (currentRequest === requestId.current && currentCopy === copyVersion.current) setActionError('Không sao chép được. Bạn có thể chọn và sao chép địa chỉ liên kết bên dưới.');
    }
  }

  if (!isOpen) return null;

  return (
    <Dialog title="Liên kết chia sẻ cũ" page={page} onClose={() => { if (canLeave()) onClose(); }} busy={revoking}>
      <div className="legacy-sharing">
        <div className="settings-stack">
          <section className="settings-card">
            <header>
              <h2>Quản lý liên kết đã tạo</h2>
              <p>JobTrack đã bỏ trình tạo Hồ sơ công khai. Bạn vẫn có thể kiểm tra hoặc hủy liên kết đã chia sẻ trước đây.</p>
            </header>
            {loading ? <p role="status">Đang kiểm tra liên kết cũ…</p> : loadError ? (
              <div role="alert">
                <p>{loadError}</p>
                <div className="settings-actions"><Button kind="secondary" onClick={() => void loadPortfolio()}><RotateCcw size={16} />Thử tải lại</Button></div>
              </div>
            ) : portfolio?.shareToken ? (
              <>
                <p><strong>{expired ? 'Liên kết đã hết hạn' : !portfolio.isPublic ? 'Hồ sơ đang tắt chia sẻ' : 'Liên kết cũ vẫn đang hoạt động'}</strong></p>
                {portfolio.tokenExpiresAt && <p>Thời hạn: {new Date(portfolio.tokenExpiresAt).toLocaleString('vi-VN')}</p>}
                <p className="legacy-sharing-url">{publicUrl}</p>
                <div className="settings-actions">
                  {active && <Button kind="secondary" onClick={() => void copyLink()} disabled={revoking}><Copy size={16} />Sao chép liên kết cũ</Button>}
                  <Button kind="danger" onClick={() => void revokeLink()} disabled={revoking}><Trash2 size={16} />{revoking ? 'Đang hủy liên kết…' : 'Hủy liên kết chia sẻ'}</Button>
                </div>
                <p className="settings-note"><Link2 size={16} />Không tạo liên kết mới hoặc thay đổi nội dung hồ sơ tại đây.</p>
              </>
            ) : <p>Không có liên kết chia sẻ.</p>}
            {actionError && <p role="alert">{actionError}</p>}
            {message && <p role="status">{message}</p>}
          </section>
        </div>
      </div>
    </Dialog>
  );
};
