import { AlertCircle, X } from 'lucide-react';
import { useEffect } from 'react';
import Mascot from '../Mascot';

export function Button({ children, variant = 'secondary', className = '', loading = false, type = 'button', disabled = false, ...props }) {
  return <button type={type} className={`button button-${variant} inline-flex items-center ${className}`} disabled={loading || disabled} {...props}>{loading && <span className="spinner spinner-small" />}{children}</button>;
}

export function IconButton({ label, children, className = '', ...props }) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

export function PageHeader({ eyebrow, title, subtitle, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow || 'ENGLISH LEARNING'}</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="page-heading-action">{action}</div>}</div>;
}

export function Skeleton({ rows = 4 }) {
  return <div className="skeleton-list">{Array.from({ length: rows }, (_, index) => <div key={index} className="skeleton-row"><span className="skeleton skeleton-avatar" /><span className="skeleton skeleton-line" /><span className="skeleton skeleton-short" /></div>)}</div>;
}

export function EmptyState({ title = 'Chưa có dữ liệu', description = 'Nội dung sẽ xuất hiện tại đây khi có dữ liệu.', icon: Icon = AlertCircle, action, error = false }) {
  return <div className="empty-state"><Mascot variant={error ? 'sad' : 'default'} /><div className="empty-icon"><Icon size={20} /></div><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Modal({ open, title, children, onClose, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);
  if (!open) return null;
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`modal-card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h2>{title}</h2><IconButton label="Đóng" onClick={onClose}><X size={19} /></IconButton></header><div className="modal-body">{children}</div>{footer && <footer className="modal-footer">{footer}</footer>}</section></div>;
}

export function Drawer({ open, title, children, onClose, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);
  if (!open) return null;
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`drawer-panel ${wide ? 'drawer-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><header className="drawer-header"><h2>{title}</h2><IconButton label="Đóng" onClick={onClose}><X size={19} /></IconButton></header><div className="drawer-body">{children}</div>{footer && <footer className="drawer-footer">{footer}</footer>}</section></div>;
}

export function ConfirmButton({ title, description, onConfirm, children, danger = false }) {
  return <button className={`button ${danger ? 'button-danger' : 'button-secondary'}`} onClick={() => {
    if (window.confirm(`${title}\n\n${description}`)) onConfirm();
  }}>{children}</button>;
}

export function FormField({ label, children, hint, className = '' }) {
  return <label className={`form-field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
