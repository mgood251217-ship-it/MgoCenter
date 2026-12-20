import "./Filter.css";

export default function Filter({
    as: Element = "form",
    layout = "row",
    className = "",
    children,
    ...props
}) {
    return (
        <Element
            className={`filter filter-${layout} ${className}`.trim()}
            {...props}
        >
            {children}
        </Element>
    );
}
