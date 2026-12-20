import "./Button.css";

export default function Button({
    children,
    variant = "primary",
    size = "medium",
    type = "button",
    loading = false,
    disabled = false,
    className = "",
    ...props
}) {
    return (
        <button
            type={type}
            className={`button button-${variant} button-size-${size} ${className}`.trim()}
            disabled={disabled || loading}
            {...props}
        >
            {loading ? "Memproses..." : children}
        </button>
    );
}
