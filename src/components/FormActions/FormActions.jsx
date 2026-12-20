import "./FormActions.css";

export default function FormActions({
    fullRow = false,
    separated = false,
    paddingTop = 12,
    marginTop,
    stackOnMobile = false,
    fullWidthOnMobile = false,
    style = {},
    children,
    ...rest
}) {
    const className = [
        "form-actions",
        fullRow && "form-actions-full-row",
        separated && "form-actions-separated",
        stackOnMobile && "form-actions-stack-mobile",
        fullWidthOnMobile && "form-actions-full-width-mobile",
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <div
            className={className}
            style={{
                ...style,
                ...(marginTop === undefined ? {} : { marginTop }),
                ...(separated
                    ? { "--form-actions-padding-top": `${paddingTop}px` }
                    : {}),
            }}
            {...rest}
        >
            {children}
        </div>
    );
}
