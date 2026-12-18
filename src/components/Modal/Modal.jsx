import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icon/Icon";
import "./Modal.css";

export default function Modal({
    title,
    children,
    onClose,
    size = "medium",
    closeDisabled = false,
}) {
    const titleId = useId();
    const dialogRef = useRef(null);
    const closeRef = useRef(onClose);
    const disabledRef = useRef(closeDisabled);
    closeRef.current = onClose;
    disabledRef.current = closeDisabled;

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        const previousFocus = document.activeElement;
        document.body.style.overflow = "hidden";
        const onKeyDown = (event) => {
            if (event.key === "Escape" && !disabledRef.current)
                closeRef.current();
            if (event.key !== "Tab") return;
            const focusable = dialogRef.current?.querySelectorAll(
                'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            );
            if (!focusable?.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", onKeyDown);
        dialogRef.current
            ?.querySelector('input:not([type="hidden"]), select, button')
            ?.focus();
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", onKeyDown);
            previousFocus?.focus?.();
        };
    }, []);

    return createPortal(
        <div
            className="modal-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !closeDisabled)
                    onClose();
            }}
        >
            <section
                ref={dialogRef}
                className={`modal-dialog modal-${size}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
            >
                <header className="modal-header">
                    <h2 id={titleId}>{title}</h2>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={onClose}
                        disabled={closeDisabled}
                        aria-label="Tutup dialog"
                    >
                        <Icon name="times" />
                    </button>
                </header>
                <div className="modal-body">{children}</div>
            </section>
        </div>,
        document.body,
    );
}
