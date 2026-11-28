import { useEffect, type ReactNode } from 'react';
import { Btn } from '../common';

export function Modal({ title, pill, children, onClose, footer, className = '', testid, width }: { title: ReactNode; pill?: string; children: ReactNode; onClose: () => void; footer?: ReactNode; className?: string; testid?: string; width?: number | string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return (
    <div className="modal-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid={testid}>
      <div className={`modal ${className}`} role="dialog" aria-modal="true" style={width ? { width } : undefined}>
        <header className="modal-h">
          <span className="mh-ico">◆</span>
          <span className="mh-t">{title}</span>
          {pill && <span className="pill">{pill}</span>}
          <span className="spacer" />
          <span className="wc"><i>_</i><i>□</i><i className="dis">?</i></span>
        </header>
        <div className="modal-b">{children}</div>
        <footer className="modal-f">
          {/* Corporate standard: Close lives in the BOTTOM-LEFT. Always. */}
          <Btn className="close-x" onClick={onClose} testid="modal-close">Close [X]</Btn>
          <span className="spacer" />
          {footer}
        </footer>
      </div>
    </div>
  );
}
