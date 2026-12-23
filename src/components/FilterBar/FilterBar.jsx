import "./FilterBar.css";

export default function FilterBar({
    as: Element = "form",
    layout = "row",
    columns = 5,
    variant = "default",
    className = "",
    children,
    ...props
}) {
    const classes = [
        "filter-bar",
        `filter-bar-${layout}`,
        `filter-bar-${variant}`,
        className,
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <Element
            className={classes}
            style={
                layout === "grid"
                    ? { "--filter-bar-columns": columns }
                    : undefined
            }
            {...props}
        >
            {children}
        </Element>
    );
}
