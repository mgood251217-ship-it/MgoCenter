import { Outlet } from "react-router-dom";
import Navbar from "../Navbar/Navbar";
import Sidebar from "../Sidebar/Sidebar";
import "./AppLayout.css";

export default function AppLayout() {
    return (
        <div className="app-shell">
            <Sidebar />
            <div className="app-main">
                <Navbar />
                <main className="app-content">
                    <Outlet />
                </main>
                <footer className="app-footer">MGO Center</footer>
            </div>
        </div>
    );
}
