import './StatCard.css'

export default function StatCard({ label, value, tone = 'blue', icon = '●' }) {
  return (
    <article className="stat-card">
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <span className={`stat-card-icon tone-${tone}`} aria-hidden="true">
        {icon}
      </span>
    </article>
  )
}
