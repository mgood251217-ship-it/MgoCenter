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
    let inputClass = `center-input ${className}`.trim();
    if (["checkbox", "radio"].includes(inputType))
        inputClass = `center-input-check ${className}`.trim();
    else if (inputType === "file")
        inputClass = `center-input-file ${className}`.trim();
    else if (unstyledTypes.includes(inputType)) inputClass = className;

    return <input ref={ref} className={inputClass} {...props} />;
});

export default Input;
