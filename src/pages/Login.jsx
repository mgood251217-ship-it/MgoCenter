import Input from "../components/Input/Input";
import PasswordInput from "../components/PasswordInput/PasswordInput";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import useAuth from "../auth/useAuth";
import Button from "../components/Button/Button";
import ThemeToggle from "../components/ThemeToggle/ThemeToggle";
import "./Login.css";

const recaptchaSiteKey =
    import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
    "6LfKclYtAAAAAD9zWKtWXNNl-n3hahu0GmNXthVE";

async function waitForRecaptcha() {
    const deadline = Date.now() + 10000;

    while (!window.grecaptcha?.ready) {
        if (Date.now() >= deadline) {
            throw new Error(
                "Verifikasi reCAPTCHA belum siap. Muat ulang halaman.",
            );
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }

    await new Promise((resolve) => window.grecaptcha.ready(resolve));
    return window.grecaptcha;
}

export default function Login() {
    const { authenticated, login } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const { register, handleSubmit } = useForm({
        defaultValues: { usernames: "", password: "" },
    });

    useEffect(() => {
        if (!recaptchaSiteKey || authenticated) return;
        const script = document.createElement("script");
        script.id = "mgo-center-recaptcha";
        script.src = `https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}`;
        script.async = true;
        document.head.appendChild(script);

        return () => {
            script.remove();
            document.querySelectorAll(".grecaptcha-badge").forEach((badge) => badge.remove());
        };
    }, [authenticated]);

    async function submit({ usernames, password }) {
        setError("");
        setLoading(true);

        try {
            const recaptcha = await waitForRecaptcha();
            const recaptchaResponse = await recaptcha.execute(
                recaptchaSiteKey,
                {
                    action: "login",
                },
            );
            await login(usernames, password, recaptchaResponse);
            navigate("/dashboard", { replace: true });
        } catch (cause) {
            setError(cause.message || "Login gagal.");
        } finally {
            setLoading(false);
        }
    }

    if (authenticated) return <Navigate to="/dashboard" replace />;

    return (
        <main className="login-page">
            <div className="login-toolbar">
                <ThemeToggle />
            </div>
            <section className="login-card">
                <header className="login-card-header">
                    <img src="/logo.png" alt="MGO Center" className="login-mark" />
                    <h1>App Center</h1>
                    <p>Masuk untuk mengelola MGO Center.</p>
                </header>
                <form className="login-form" onSubmit={handleSubmit(submit)}>
                    <label htmlFor="username">Username</label>
                    <Input
                        id="username"
                        autoComplete="username"
                        {...register("usernames", { required: true })}
                        required
                    />
                    <label htmlFor="password">Password</label>
                    <PasswordInput
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        {...register("password", { required: true })}
                        required
                    />
                    {error ? (
                        <p className="login-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <Button
                        type="submit"
                        loading={loading}
                        className="login-button"
                    >
                        Sign In
                    </Button>
                </form>
            </section>
        </main>
    );
}
