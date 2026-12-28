'use client';

import { useEffect, type ReactNode } from 'react';

interface Props {
  id: string;
  open: boolean;
  label: string;
  onClose: () => void;
  boxClassName?: string;
  boxStyle?: React.CSSProperties;
  children: ReactNode;
}

export function Modal({ id, open, label, onClose, boxClassName = '', boxStyle, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div id={id} className={`modal-bg${open ? ' show' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-box ${boxClassName}`} style={boxStyle} role="dialog" aria-modal="true" aria-label={label}>
        <button className="modal-close" type="button" aria-label="Cerrar" onClick={onClose}>
          &times;
        </button>
        {children}
      </div>
    </div>
  );
}
