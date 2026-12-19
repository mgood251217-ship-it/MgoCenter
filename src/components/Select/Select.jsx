import { forwardRef } from "react";
import "./Select.css";

const Select = forwardRef(function Select(
    { children, className = "", ...props },
    ref,
) {
    return (
        <select
            ref={ref}
            className={`center-select ${className}`.trim()}
            {...props}
        >
            {children}
        </select>
    );
});

export default Select;
