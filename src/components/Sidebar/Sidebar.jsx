import { NavLink } from 'react-router-dom'
import './Sidebar.css'

const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: '⌂' },
  { label: 'Toko', to: '/stores', icon: '▦' },
  { label: 'Pengguna', to: '/users', icon: '♙' },
  { label: 'Pesanan', to: '/orders', icon: '▤' },
  { label: 'Transaksi', to: '/transactions', icon: '₱' },
  { label: 'Keuangan', to: '/finance', icon: '◇' },
  { label: 'Maklun', to: '/maklun', icon: '✂' },
  { label: 'Produk', to: '/products', icon: '□' },
  { label: 'Produk Global', to: '/global-products', icon: '◎' },
  { label: 'Stok Global', to: '/global-stocks', icon: '▱' },
  { label: 'Produksi', to: '/productions', icon: '⚙' },
  { label: 'Analisis', to: '/analysis', icon: '↗' },
  { label: 'Tutorial', to: '/tutorials', icon: '▶' },
  { label: 'Helpdesk', to: '/helpdesk', icon: '?' },
]

export default function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Navigasi utama">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark">M</span>
        <span className="sidebar-brand-name">App Center</span>
      </div>
      <nav className="sidebar-nav">
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            <span className="sidebar-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="sidebar-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
