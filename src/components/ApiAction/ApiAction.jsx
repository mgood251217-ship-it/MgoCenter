import Textarea from "../Textarea/Textarea";
import Input from "../Input/Input";
import { useState } from "react";
import { api } from "../../api/axios";
import Button from "../Button/Button";
import "./ApiAction.css";

export default function ApiAction({ label, method = "POST", path, onSuccess }) {
    const [actionPath, setActionPath] = useState(path);
    const [body, setBody] = useState("{}");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setLoading(true);
        setMessage("");
        setError("");

        try {
            const parsedBody = JSON.parse(body);
            const result =
                method === "DELETE"
                    ? await api.delete(actionPath, parsedBody)
                    : await api.post(actionPath, parsedBody);
            setMessage(result?.message || "Aksi berhasil dijalankan.");
            onSuccess?.();
        } catch (cause) {
            setError(cause.message || "Aksi gagal dijalankan.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <form className="api-action" onSubmit={handleSubmit}>
            <h3>{label}</h3>
            <label htmlFor={`path-${label}`}>Path API</label>
            <Input
                id={`path-${label}`}
                value={actionPath}
                onChange={(event) => setActionPath(event.target.value)}
                required
            />
            <label htmlFor={`body-${label}`}>JSON body</label>
            <Textarea
                id={`body-${label}`}
                rows="6"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                spellCheck="false"
            />
            {message ? <p className="api-action-success">{message}</p> : null}
            {error ? (
                <p className="api-action-error" role="alert">
                    {error}
                </p>
            ) : null}
            <Button type="submit" loading={loading}>
                Jalankan {method}
            </Button>
        </form>
    );
}
