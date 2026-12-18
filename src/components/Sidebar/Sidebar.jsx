import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import useAuth from "../../auth/useAuth";
import Icon from "../Icon/Icon";
import "./Sidebar.css";

const sidebarGroups = [
    {
        label: "Data Utama",
        icon: "fa-database",
        items: [
            {
                path: "products",
                label: "Produk",
                icon: "fa-box",
                routes: [
                    "products",
                    "product-variants",
                    "price-tiers",
                    "promotions",
                    "package-prices",
                    "laser-conversions",
                ],
            },
            {
                path: "drive",
                label: "Google Drive",
                icon: "fa-cloud",
                all: true,
            },
            {
                path: "global-products",
                label: "Master Produk",
                icon: "fa-globe",
                all: true,
            },
            {
                path: "global-finishings",
                label: "Master Finishing",
                icon: "fa-globe",
                all: true,
            },
            {
                path: "global-stock-masters",
                label: "Master Stok Opname",
                icon: "fa-boxes-stacked",
                all: true,
            },
            { path: "stores", label: "Toko", icon: "fa-store" },
            { path: "users", label: "Pengguna", icon: "fa-users" },
            {
                path: "administrator-access",
                label: "Akses Administrator",
                icon: "fa-user-shield",
                all: true,
            },
        ],
    },
    {
        label: "Operasional",
        icon: "fa-tasks",
        items: [
            {
                path: "orders",
                label: "Order",
                icon: "fa-shopping-cart",
                routes: ["orders", "order"],
            },
            { path: "maklun", label: "Maklun", icon: "fa-handshake" },
            {
                path: "global-stocks",
                label: "Stok Opname",
                icon: "fa-boxes-stacked",
            },
            { path: "productions", label: "Produksi", icon: "fa-industry" },
            {
                path: "branch_check",
                label: "Checklist Cabang",
                icon: "fa-clipboard-check",
                routes: ["branch_check", "checklist_master"],
            },
        ],
    },
    {
        label: "Keuangan",
        icon: "fa-wallet",
        items: [
            {
                path: "transactions",
                label: "Pembayaran",
                icon: "fa-exchange-alt",
            },
            { path: "finance", label: "Keuangan", icon: "fa-wallet" },
            {
                path: "piutang",
                label: "Piutang",
                icon: "fa-file-invoice-dollar",
            },
        ],
    },
    {
        label: "Laporan",
        icon: "fa-chart-line",
        items: [
            { path: "analysis", label: "Analisis", icon: "fa-chart-line" },
            {
                path: "activities",
                label: "Aktivitas",
                icon: "fa-list-alt",
                all: true,
            },
            {
                path: "login-activity",
                label: "Aktivitas Login",
                icon: "fa-sign-in-alt",
                all: true,
            },
            {
                path: "product-history",
                label: "Riwayat Produk",
                icon: "fa-history",
                all: true,
            },
        ],
    },
    {
        label: "Bantuan",
        icon: "fa-question-circle",
        items: [
            { path: "helpdesk", label: "Help Desk", icon: "fa-headset" },
            { path: "tutorials", label: "Tutorial", icon: "fa-play-circle" },
        ],
    },
];

function itemActive(item, route) {
    return (item.routes || [item.path]).includes(route);
}

export default function Sidebar() {
    const { administrator } = useAuth();
    const location = useLocation();
    const sidebarRef = useRef(null);
    const route = location.pathname.replace(/^\/+|\/+$/g, "") || "dashboard";
    const allAccess = administrator?.access === "ALL";

    useEffect(() => {
        const sidebar = sidebarRef.current;
        if (!sidebar) return undefined;
        const groups = Array.from(sidebar.querySelectorAll(".sidebar-group"));
        const mobile = window.matchMedia("(max-width: 768px)");
        const closeGroups = () =>
            groups.forEach((group) => {
                group.open = false;
            });
        if (mobile.matches) closeGroups();
        const onMediaChange = () => {
            closeGroups();
            if (!mobile.matches) {
                const active = sidebar.querySelector(
                    ".sidebar-group.has-active",
                );
                if (active) active.open = true;
            }
        };
        const onDocumentClick = (event) => {
            if (mobile.matches && !sidebar.contains(event.target))
                closeGroups();
        };
        const onKeyDown = (event) => {
            if (event.key !== "Escape") return;
            const open = groups.find((group) => group.open);
            if (open) {
                open.open = false;
                open.querySelector("summary")?.focus();
            }
        };
        const onToggle = (event) => {
            const group = event.currentTarget;
            if (group.open)
                groups.forEach((other) => {
                    if (other !== group) other.open = false;
                });
        };
        groups.forEach((group) => group.addEventListener("toggle", onToggle));
        mobile.addEventListener("change", onMediaChange);
        document.addEventListener("click", onDocumentClick);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            groups.forEach((group) =>
                group.removeEventListener("toggle", onToggle),
            );
            mobile.removeEventListener("change", onMediaChange);
            document.removeEventListener("click", onDocumentClick);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, []);

    return (
        <nav
            ref={sidebarRef}
            className="sidebar"
            aria-label="Menu utama Center"
        >
            <div className="sidebar-brand">
                <Icon
                    name="layer-group"
                    className="sidebar-brand-icon"
                    size={20}
                />
                <span>App Center</span>
            </div>
            <ul className="sidebar-menu">
                <li>
                    <NavLink
                        to="/dashboard"
                        title="Dashboard"
                        className={({ isActive }) =>
                            isActive ? "active" : undefined
                        }
                        aria-current={
                            route === "dashboard" ? "page" : undefined
                        }
                    >
                        <Icon name="home" className="sidebar-icon" />
                        <span>Dashboard</span>
                    </NavLink>
                </li>
                {sidebarGroups.map((group) => {
                    const items = group.items.filter(
                        (item) => !item.all || allAccess,
                    );
                    const active = items.some((item) =>
                        itemActive(item, route),
                    );
                    if (!items.length) return null;
                    return (
                        <li key={group.label}>
                            <details
                                className={`sidebar-group${active ? " has-active" : ""}`}
                                name="center-menu"
                                open={active}
                            >
                                <summary title={group.label}>
                                    <Icon
                                        name={group.icon}
                                        className="sidebar-icon"
                                    />
                                    <span>{group.label}</span>
                                    <Icon
                                        name="chevron-down"
                                        className="sidebar-chevron"
                                    />
                                </summary>
                                <ul className="sidebar-submenu">
                                    {items.map((item) => {
                                        const selected = itemActive(
                                            item,
                                            route,
                                        );
                                        return (
                                            <li key={item.path}>
                                                <NavLink
                                                    to={`/${item.path}`}
                                                    className={
                                                        selected
                                                            ? "active"
                                                            : undefined
                                                    }
                                                    aria-current={
                                                        selected
                                                            ? "page"
                                                            : undefined
                                                    }
                                                >
                                                    <Icon
                                                        name={item.icon}
                                                        className="sidebar-icon"
                                                    />
                                                    <span>{item.label}</span>
                                                </NavLink>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </details>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
