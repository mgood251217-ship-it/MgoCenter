import { useNavigate } from "react-router-dom";
import useAuth from "../../auth/useAuth";
import Button from "../Button/Button";
import ThemeToggle from "../ThemeToggle/ThemeToggle";
import "./Navbar.css";

export default function Navbar() {
    const { administrator, logout } = useAuth();
    const navigate = useNavigate();

    async function handleLogout() {
        await logout();
        navigate("/login", { replace: true });
    }

    return (
        <header className="navbar">
            <div className="navbar-title">
                <img src="/logo.png" alt="" className="navbar-logo" />
                <div>
                    <strong>App Center</strong>
                    <span className="navbar-user">
                        {administrator?.name || administrator?.username}
                    </span>
                </div>
            </div>
            <div className="navbar-actions">
                <ThemeToggle />
                <Button variant="danger" onClick={handleLogout}>
                    Logout
                </Button>
            </div>
        </header>
    );
}
