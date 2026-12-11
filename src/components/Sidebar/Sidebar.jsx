import { NavLink } from 'react-router-dom'
import './Sidebar.css'

const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: '⌂' },
  { label: 'Toko', to: '/stores', icon: '▦' },
  { label: 'Pengguna', to: '/users', icon: '♙' },
  { label: 'Pesanan', to: '/orders', icon: '▤' },
  { label: 'Detail Pesanan', to: '/order', icon: '▧' },
  { label: 'Transaksi', to: '/transactions', icon: '₱' },
  { label: 'Keuangan', to: '/finance', icon: '◇' },
  { label: 'Maklun', to: '/maklun', icon: '✂' },
  { label: 'Produk', to: '/products', icon: '□' },
  { label: 'Varian Produk', to: '/product-variants', icon: '⌘' },
  { label: 'Harga Paket', to: '/package-prices', icon: '▣' },
  { label: 'Konversi Laser', to: '/laser-conversions', icon: '⌁' },
  { label: 'Produk Global', to: '/global-products', icon: '◎' },
  { label: 'Finishing Global', to: '/global-finishings', icon: '◉' },
  { label: 'Stok Global', to: '/global-stocks', icon: '▱' },
  { label: 'Master Stok', to: '/global-stock-masters', icon: '▰' },
  { label: 'Riwayat Produk', to: '/product-history', icon: '↻' },
  { label: 'Aktivitas', to: '/activities', icon: '≡' },
  { label: 'Tingkatan Harga', to: '/price-tiers', icon: '↕' },
  { label: 'Promosi', to: '/promotions', icon: '%' },
  { label: 'Produksi', to: '/productions', icon: '⚙' },
  { label: 'Analisis', to: '/analysis', icon: '↗' },
  { label: 'Piutang', to: '/piutang', icon: '¤' },
  { label: 'Pemeriksaan Cabang', to: '/branch_check', icon: '✓' },
  { label: 'Master Checklist', to: '/checklist_master', icon: '☑' },
  { label: 'Tutorial', to: '/tutorials', icon: '▶' },
  { label: 'Helpdesk', to: '/helpdesk', icon: '?' },
  { label: 'Aktivitas Login', to: '/login-activity', icon: '◷' },
  { label: 'Akses Administrator', to: '/administrator-access', icon: '♢' },
  { label: 'Pengaturan', to: '/setting', icon: '⚙' },
  { label: 'Drive', to: '/drive', icon: '△' },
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
