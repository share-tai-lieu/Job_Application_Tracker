import { Children, Fragment, cloneElement, isValidElement, useEffect, useId, useRef, type AriaAttributes, type ButtonHTMLAttributes, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { ArrowUpRight, BriefcaseBusiness, X } from 'lucide-react';
import { labels, type Status } from '../domain';

export function Button({ kind = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button {...props} className={`button button-${kind} ${className}`} />;
}

export function Logo() {
  return <a href="#dashboard" className="brand" aria-label="JobTrack — Tổng quan"><span className="brand-mark">J</span><span>JobTrack</span></a>;
}

export function Monogram({ company }: { company: string }) {
  const letters = company.trim().split(/\s+/).map(word => word[0]).slice(0, 2).join('').toUpperCase();
  return <span className="monogram" aria-hidden="true">{letters}</span>;
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status status-${status}`}><span aria-hidden="true" />{labels[status]}</span>;
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="empty-state"><span className="empty-icon"><BriefcaseBusiness size={28} strokeWidth={1.5} /></span><h2>{title}</h2><p>{children}</p>{action}</section>;
}

export function Field({ label, error, help, children }: { label: string; error?: string; help?: string; children: ReactNode }) {
  const id = useId();
  const descriptionId = error || help ? `${id}-help` : undefined;
  type ControlProps = AriaAttributes & { id?: string; type?: string; children?: ReactNode };
  let controlId = id;
  let connected = false;
  function enhance(control: ReactElement<ControlProps>) {
    controlId = control.props.id || id;
    connected = true;
    const descriptions = [control.props['aria-describedby'], descriptionId].filter(Boolean).join(' ').split(/\s+/).filter(Boolean);
    return cloneElement(control, {
      id: controlId,
      'aria-invalid': error ? true : control.props['aria-invalid'],
      'aria-describedby': [...new Set(descriptions)].join(' ') || undefined,
    });
  }
  function connect(nodes: ReactNode): ReactNode {
    return Children.map(nodes, node => {
      if (connected || !isValidElement<ControlProps>(node)) return node;
      if (node.type === 'select' || node.type === 'textarea' || node.type === 'input' && node.props.type?.toLowerCase() !== 'hidden') return enhance(node);
      if (typeof node.type === 'string' || node.type === Fragment) return cloneElement(node, {}, connect(node.props.children));
      return node;
    });
  }
  const control = isValidElement<ControlProps>(children) && typeof children.type !== 'string' && children.type !== Fragment ? enhance(children) : connect(children);
  return <div className={`field ${error ? 'field-error' : ''}`}><label htmlFor={controlId}>{label}</label>{control}{(error || help) && <small id={descriptionId} role={error ? 'alert' : undefined}>{error || help}</small>}</div>;
}

function wrapDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
  if (!dialog.matches(':modal') || !(event.target instanceof Element) || event.target.closest('dialog') !== dialog) return;
  const active = dialog.ownerDocument.activeElement;
  const tabIndex = (element: HTMLElement) => element.isContentEditable && !element.hasAttribute('tabindex') ? 0 : element.tabIndex;
  const candidates = [...dialog.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], summary, [tabindex], [contenteditable]:not([contenteditable="false"])')]
    .filter(element => {
      if (tabIndex(element) < 0 || element.matches(':disabled') || element.closest('[inert], [hidden]') || element.closest('dialog') !== dialog || !element.getClientRects().length) return false;
      const visibility = getComputedStyle(element).visibility;
      if (visibility === 'hidden' || visibility === 'collapse') return false;
      if (element.tagName === 'SUMMARY' && element.parentElement?.tagName === 'DETAILS' && element.parentElement.querySelector('summary') !== element) return false;
      return true;
    })
    .sort((left, right) => (tabIndex(left) || Number.MAX_SAFE_INTEGER) - (tabIndex(right) || Number.MAX_SAFE_INTEGER));
  const controls = candidates.filter(element => {
    if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || !element.name) return true;
    const group = candidates.filter((candidate): candidate is HTMLInputElement =>
      candidate instanceof HTMLInputElement && candidate.type === 'radio' && candidate.name === element.name && candidate.form === element.form,
    );
    const selected = group.find(candidate => candidate === active) ?? group.find(candidate => candidate.checked) ?? (event.shiftKey ? group.at(-1) : group[0]);
    return element === selected;
  });
  const boundary = event.shiftKey ? controls[0] : controls.at(-1);
  if (controls.length && active !== boundary) return;
  event.preventDefault();
  (event.shiftKey ? controls.at(-1) ?? dialog : controls[0] ?? dialog).focus();
}

export function Dialog({ title, children, onClose, wide = false, busy = false, inline = false, page = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; busy?: boolean; inline?: boolean; page?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (inline || page) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); if (previous?.isConnected) previous.focus(); };
  }, [inline, page]);
  if (page) return <div className="feature-content">{children}</div>;
  const body = <><header className="dialog-header"><h2 id={id}>{title}</h2><button className="icon-button" aria-label="Đóng" disabled={busy} onClick={onClose}><X size={20} /></button></header>{children}</>;
  if (inline) return <section className={`dialog dialog-inline ${wide ? 'dialog-wide' : ''}`} aria-labelledby={id}>{body}</section>;
  return <dialog ref={ref} className={`dialog ${wide ? 'dialog-wide' : ''}`} aria-labelledby={id}
    onKeyDown={wrapDialogFocus}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget || busy) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}>
    {body}
  </dialog>;
}

export function TextLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="text-link" onClick={onClick}>{children}<ArrowUpRight size={16} /></button>;
}
