import "./ActionGroup.css";

export default function ActionGroup({
    children,
    className = "",
    direction = "row",
    gap = "normal",
    align = "center",
    justify = "start",
    wrap = true,
    minWidth,
}) {
    const classes = [
        "action-group",
        `action-group-${direction}`,
        `action-group-gap-${gap}`,
        `action-group-align-${align}`,
        `action-group-justify-${justify}`,
        wrap ? "action-group-wrap" : "",
        className,
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <div className={classes} style={minWidth ? { minWidth } : undefined}>
            {children}
        </div>
    );
}
