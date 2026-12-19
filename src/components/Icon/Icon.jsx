const icons = {
    "arrow-left": "fa-arrow-left",
    "arrow-right": "fa-arrow-right",
    "boxes-stacked": "fa-boxes-stacked",
    box: "fa-box",
    "book-open": "fa-book-open",
    "chart-line": "fa-chart-line",
    check: "fa-check",
    "calendar-alt": "fa-calendar-alt",
    calendar: "fa-calendar",
    "chevron-down": "fa-chevron-down",
    "clipboard-check": "fa-clipboard-check",
    cloud: "fa-cloud",
    cog: "fa-cog",
    copy: "fa-copy",
    database: "fa-database",
    clock: "fa-clock",
    eraser: "fa-eraser",
    edit: "fa-edit",
    eye: "fa-eye",
    "eye-slash": "fa-eye-slash",
    "exchange-alt": "fa-exchange-alt",
    "file-invoice-dollar": "fa-file-invoice-dollar",
    "file-alt": "fa-file-alt",
    "folder-open": "fa-folder-open",
    globe: "fa-globe",
    gift: "fa-gift",
    handshake: "fa-handshake",
    headset: "fa-headset",
    history: "fa-history",
    home: "fa-home",
    "info-circle": "fa-info-circle",
    industry: "fa-industry",
    link: "fa-link",
    "layer-group": "fa-layer-group",
    list: "fa-list",
    "list-alt": "fa-list-alt",
    pen: "fa-pen",
    "play-circle": "fa-play-circle",
    plus: "fa-plus",
    "question-circle": "fa-question-circle",
    search: "fa-search",
    save: "fa-save",
    "sign-in-alt": "fa-sign-in-alt",
    "sliders-h": "fa-sliders-h",
    "shopping-cart": "fa-shopping-cart",
    "sticky-note": "fa-sticky-note",
    sort: "fa-sort",
    "sync-alt": "fa-sync-alt",
    tags: "fa-tags",
    tasks: "fa-tasks",
    times: "fa-times",
    trash: "fa-trash",
    "user-shield": "fa-user-shield",
    users: "fa-users",
    video: "fa-video",
    wallet: "fa-wallet",
    print: "fa-print",
    store: "fa-store",
};

const sizes = {
    small: "0.875em",
    medium: "1em",
    large: "1.25em",
};

export default function Icon({
    name,
    size = "medium",
    className = "",
    style = {},
    ...props
}) {
    const key = String(name || "").replace(/^fa-/, "");
    const iconClass = icons[key] || `fa-${key}`;
    const fontSize =
        typeof size === "number" ? `${size}px` : sizes[size] || size;

    return (
        <i
            className={`fas ${iconClass} ${className}`.trim()}
            style={{ fontSize, ...style }}
            aria-hidden="true"
            {...props}
        />
    );
}
