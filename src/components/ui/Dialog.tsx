import { useEffect, useId, useRef, type ReactNode } from 'react';
import { lockScroll } from '../../lib/scroll';

interface Props {
  title: string;
  open: boolean;
  onClose: () => void;
  variant?: 'drawer' | 'modal';
  children: ReactNode;
}

/** Native modal dialog: focus is trapped and restored by the browser, Escape closes. */
export function Dialog({ title, open, onClose, variant = 'modal', children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    const unlock = lockScroll();
    return () => {
      dialog.close();
      unlock();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`sheet sheet-${variant}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {open && (
        <div className="flex h-full flex-col" data-lenis-prevent>
          <div className="flex items-start justify-between gap-6 border-b border-line p-6">
            <h3 id={titleId} className="font-display min-w-0 text-2xl font-bold">
              {title}
            </h3>
            <button type="button" className="btn btn-small shrink-0" onClick={onClose}>
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}
