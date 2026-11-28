import type { ReactNode } from 'react';

export function FeatureSurface({ page, backdropClassName, onClose, children }: {
  page: boolean;
  backdropClassName: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return <div className={page ? 'feature-content' : backdropClassName} onClick={page ? undefined : onClose}>{children}</div>;
}
