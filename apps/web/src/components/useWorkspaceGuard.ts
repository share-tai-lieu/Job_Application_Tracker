import { useCallback, useEffect } from 'react';

export type RegisterWorkspaceGuard = (guard: (() => boolean) | null) => void;

export function useWorkspaceGuard(dirty: boolean, busy: boolean, registerGuard?: RegisterWorkspaceGuard) {
  const canDiscard = useCallback(() => {
    if (busy) return false;
    return !dirty || window.confirm('Bạn có biểu mẫu chưa hoàn tất. Bỏ thay đổi và tiếp tục?');
  }, [dirty, busy]);
  useEffect(() => {
    registerGuard?.(dirty || busy ? canDiscard : null);
    return () => registerGuard?.(null);
  }, [dirty, busy, canDiscard, registerGuard]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);
  return canDiscard;
}
