import {
  useEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";

export interface SheetProps {
  open?: boolean;
  onClose: () => void;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

const BASE =
  "mt-auto mr-0 mb-0 ml-0 w-full max-w-full bg-white rounded-t-sheet shadow-2xl p-0 backdrop:bg-black/40";

export function Sheet({
  open = true,
  onClose,
  ariaLabel,
  className,
  children,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === ref.current) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-label={ariaLabel}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={className ? `${BASE} ${className}` : BASE}
    >
      {children}
    </dialog>
  );
}
