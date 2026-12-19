import { forwardRef, useState } from "react";
import Icon from "../Icon/Icon";
import Input from "../Input/Input";
import "./PasswordInput.css";

const PasswordInput = forwardRef(function PasswordInput(
    { className = "", ...props },
    ref,
) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="center-password-input">
            <Input
                ref={ref}
                className={`center-password-input-control ${className}`.trim()}
                {...props}
                type={visible ? "text" : "password"}
            />
            <button
                type="button"
                className="center-password-input-toggle"
                aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={visible}
                onClick={() => setVisible((current) => !current)}
                disabled={props.disabled}
            >
                <Icon name={visible ? "eye-slash" : "eye"} />
            </button>
        </div>
    );
});

export default PasswordInput;
