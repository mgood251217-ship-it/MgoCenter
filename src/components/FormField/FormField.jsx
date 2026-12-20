import "./FormField.css";

export default function FormField({
    label,
    htmlFor,
    hint,
    error,
    className = "",
    children,
}) {
    return (
        <div className={`form-field ${className}`.trim()}>
            {label ? (
                <label className="form-field-label" htmlFor={htmlFor}>
                    {label}
                </label>
            ) : null}
            {children}
            {hint ? <small className="form-field-hint">{hint}</small> : null}
            {error ? (
                <small className="form-field-error" role="alert">
                    {error}
                </small>
            ) : null}
        </div>
    );
}
