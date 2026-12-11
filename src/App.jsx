import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import useAuth from './auth/useAuth'
import AppLayout from './components/AppLayout/AppLayout'
import { centerModules } from './config/modules'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import ModulePage from './pages/ModulePage'
import OrderPage from './pages/OrderPage'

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
          <Route path="/order" element={<OrderPage />} />
          {centerModules
            .filter((module) => module.path !== 'order')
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
