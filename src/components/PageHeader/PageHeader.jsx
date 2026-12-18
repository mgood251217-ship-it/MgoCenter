import "./PageHeader.css";

export default function PageHeader({
    title,
    description,
    actions,
    className = "",
}) {
    return (
        <header className={`page-header ${className}`.trim()}>
            <div>
                <h1>{title}</h1>
                {description ? <p>{description}</p> : null}
            </div>
            {actions ? (
                <div className="page-header-actions">{actions}</div>
            ) : null}
        </header>
    );
}
