import { useEffect, useState } from "react";
import Icon from "../Icon/Icon";
import "./Alert.css";

const alertIcons = {
    error: "info-circle",
    info: "info-circle",
    success: "check",
    warning: "info-circle",
};

export default function Alert({
    type = "error",
    message,
    children,
    className = "",
    role,
    onClose,
    ...props
}) {
    const content = message ?? children;
    const [isLeaving, setIsLeaving] = useState(false);
    const [isVisible, setIsVisible] = useState(Boolean(content));

    useEffect(() => {
        if (!content) {
            setIsVisible(false);
            setIsLeaving(false);
            return undefined;
        }

        setIsVisible(true);
        setIsLeaving(false);
        const leaveTimer = window.setTimeout(() => setIsLeaving(true), 4700);
        const closeTimer = window.setTimeout(() => {
            setIsVisible(false);
            onClose?.();
        }, 5000);

        return () => {
            window.clearTimeout(leaveTimer);
            window.clearTimeout(closeTimer);
        };
    }, [content, onClose]);

    if (!content || !isVisible) return null;

    const variant = Object.hasOwn(alertIcons, type) ? type : "error";
    const alertRole =
        role ||
        (variant === "error" || variant === "warning" ? "alert" : "status");
    const close = () => {
        setIsLeaving(true);
        window.setTimeout(() => {
            setIsVisible(false);
            onClose?.();
        }, 300);
    };

    return (
        <div
            className={`alert alert-${variant} ${isLeaving ? "alert-leave" : "alert-enter"} ${className}`.trim()}
            role={alertRole}
            {...props}
        >
            <Icon name={alertIcons[variant]} />
            <div className="alert-message">{content}</div>
            <button
                className="alert-close"
                type="button"
                aria-label="Tutup notifikasi"
                onClick={close}
            >
                <Icon name="times" />
            </button>
            <div className="alert-progress" />
        </div>
    );
}
