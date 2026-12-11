import { NavLink, useLocation } from 'react-router-dom'
import useAuth from '../../auth/useAuth'
import './Sidebar.css'

const sidebarGroups = [
  {
    label: 'Data Utama',
    icon: '▦',
    items: [
      {
        path: 'products',
        label: 'Produk',
        icon: '□',
        routes: [
          'products',
          'product-variants',
          'price-tiers',
          'promotions',
          'package-prices',
          'laser-conversions',
        ],
      },
      { path: 'drive', label: 'Google Drive', icon: '△', all: true },
      { path: 'global-products', label: 'Master Produk', icon: '◎', all: true },
      {
        path: 'global-finishings',
        label: 'Master Finishing',
        icon: '◉',
        all: true,
      },
      {
        path: 'global-stock-masters',
        label: 'Master Stok Opname',
        icon: '▰',
        all: true,
      },
      { path: 'stores', label: 'Toko', icon: '▦' },
      { path: 'users', label: 'Pengguna', icon: '♙' },
    ],
  },
  {
    label: 'Operasional',
    icon: '⚙',
    items: [
      {
        path: 'orders',
        label: 'Order',
        icon: '▤',
        routes: ['orders', 'order'],
      },
      { path: 'maklun', label: 'Maklun', icon: '✂' },
      { path: 'global-stocks', label: 'Stok Opname', icon: '▱' },
      { path: 'productions', label: 'Produksi', icon: '⚙' },
      {
        path: 'branch_check',
        label: 'Checklist Cabang',
        icon: '✓',
        routes: ['branch_check', 'checklist_master'],
      },
    ],
  },
  {
    label: 'Keuangan',
    icon: '◇',
    items: [
      { path: 'transactions', label: 'Pembayaran', icon: '₱' },
      { path: 'finance', label: 'Keuangan', icon: '◇' },
      { path: 'piutang', label: 'Piutang', icon: '¤' },
    ],
  },
  {
    label: 'Laporan',
    icon: '↗',
    items: [
      { path: 'analysis', label: 'Analisis', icon: '↗' },
      { path: 'activities', label: 'Aktivitas', icon: '≡', all: true },
      {
        path: 'login-activity',
        label: 'Aktivitas Login',
        icon: '◷',
        all: true,
      },
      {
        path: 'product-history',
        label: 'Riwayat Produk',
        icon: '↻',
        all: true,
      },
    ],
  },
  {
    label: 'Pengaturan',
    icon: '⚙',
    items: [
      { path: 'setting', label: 'Pengaturan Umum', icon: '⚙' },
      {
        path: 'administrator-access',
        label: 'Akses Administrator',
        icon: '♢',
        all: true,
      },
    ],
  },
  {
    label: 'Bantuan',
    icon: '?',
    items: [
      { path: 'helpdesk', label: 'Help Desk', icon: '?' },
      { path: 'tutorials', label: 'Tutorial', icon: '▶' },
    ],
  },
]

function itemActive(item, route) {
  return (item.routes || [item.path]).includes(route)
}

export default function Sidebar() {
  const { administrator } = useAuth()
  const location = useLocation()
  const route = location.pathname.replace(/^\/|\/$/g, '') || 'dashboard'
  const allAccess = administrator?.access === 'ALL'

  return (
    <aside className="sidebar" aria-label="Menu utama Center">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark" aria-hidden="true">M</span>
        <span className="sidebar-brand-name">App Center</span>
      </div>
      <nav>
        <ul className="sidebar-menu">
          <li>
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `sidebar-link${isActive ? ' active' : ''}`
              }
              aria-current={route === 'dashboard' ? 'page' : undefined}
            >
              <span className="sidebar-icon" aria-hidden="true">⌂</span>
              <span className="sidebar-label">Dashboard</span>
            </NavLink>
          </li>
          {sidebarGroups.map((group) => {
            const items = group.items.filter((item) => !item.all || allAccess)
            const active = items.some((item) => itemActive(item, route))
            if (!items.length) return null

            return (
              <li key={group.label}>
                <details
                  className={`sidebar-group${active ? ' has-active' : ''}`}
                  name="center-menu"
                  open={active}
                >
                  <summary>
                    <span className="sidebar-icon" aria-hidden="true">
                      {group.icon}
                    </span>
                    <span>{group.label}</span>
                    <span className="sidebar-chevron" aria-hidden="true">⌄</span>
                  </summary>
                  <ul className="sidebar-submenu">
                    {items.map((item) => {
                      const selected = itemActive(item, route)
                      return (
                        <li key={item.path}>
                          <NavLink
                            to={`/${item.path}`}
                            className={`sidebar-link${selected ? ' active' : ''}`}
                            aria-current={selected ? 'page' : undefined}
                          >
                            <span className="sidebar-icon" aria-hidden="true">
                              {item.icon}
                            </span>
                            <span className="sidebar-label">{item.label}</span>
                          </NavLink>
                        </li>
                      )
                    })}
                  </ul>
                </details>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
