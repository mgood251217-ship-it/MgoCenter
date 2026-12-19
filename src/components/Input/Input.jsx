import { forwardRef } from "react";
import "./Input.css";

const Input = forwardRef(function Input({ className = "", ...props }, ref) {
    const inputType = props.type || "text";
    const unstyledTypes = [
        "checkbox",
        "radio",
        "range",
        "file",
        "color",
        "button",
        "submit",
        "reset",
        "image",
        "hidden",
    ];
    const inputClass = unstyledTypes.includes(inputType)
        ? className
        : `center-input ${className}`.trim();

    return (
        <input ref={ref} className={inputClass} {...props} />
    );
});

export default Input;
