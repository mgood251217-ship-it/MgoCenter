import "./Button.css";

export default function Button({
    children,
    variant = "primary",
    type = "button",
    loading = false,
    disabled = false,
    className = "",
    ...props
}) {
    return (
        <button
            type={type}
            className={`button button-${variant} ${className}`.trim()}
            disabled={disabled || loading}
            {...props}
        >
            {loading ? "Memproses..." : children}
        </button>
    );
}
