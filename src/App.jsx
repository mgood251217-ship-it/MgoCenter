import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import useAuth from './auth/useAuth'
import AppLayout from './components/AppLayout/AppLayout'
import { centerModules } from './config/modules'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import ModulePage from './pages/ModulePage'
import OrderPage from './pages/OrderPage'
import ProductsPage from './pages/ProductsPage'
import StoresPage from './pages/StoresPage'
import TransactionsPage from './pages/TransactionsPage'
import UsersPage from './pages/UsersPage'

function ProtectedRoute() {
  const { authenticated, loading } = useAuth()

  if (loading) return <div className="app-loading">Memuat sesi...</div>
  if (!authenticated) return <Navigate to="/login" replace />
  return <Outlet />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/order" element={<OrderPage />} />
          <Route path="/stores" element={<StoresPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/users" element={<UsersPage />} />
          {centerModules
            .filter(
              (module) =>
                module.path !== 'order' &&
                module.path !== 'products' &&
                module.path !== 'stores' &&
                module.path !== 'transactions' &&
                module.path !== 'users'
            )
            .map((module) => (
            <Route
              key={module.path}
              path={`/${module.path}`}
              element={
                <ModulePage
                  title={module.title}
                  description={module.description}
                  endpoint={module.endpoint}
                  actions={module.actions}
                />
              }
            />
            ))}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
