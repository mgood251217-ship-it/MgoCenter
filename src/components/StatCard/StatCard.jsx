import "./StatCard.css";
import Icon from "../Icon/Icon";

export default function StatCard({
    label,
    value,
    tone = "blue",
    icon = "fa-chart-line",
}) {
    return (
        <article className="stat-card">
            <div>
                <span>{label}</span>
                <strong>{value}</strong>
            </div>
            <span className={`stat-card-icon tone-${tone}`} aria-hidden="true">
                <Icon name={icon} size="large" />
            </span>
        </article>
    );
}
