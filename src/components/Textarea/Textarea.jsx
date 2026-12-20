import { forwardRef } from "react";
import "./Textarea.css";

const Textarea = forwardRef(function Textarea(
    { className = "", ...props },
    ref,
) {
    return (
        <textarea
            ref={ref}
            className={`center-textarea ${className}`.trim()}
            {...props}
        />
    );
});

export default Textarea;
