import { useNavigate } from 'react-router-dom'
import useAuth from '../../auth/useAuth'
import Button from '../Button/Button'
import './Navbar.css'

export default function Navbar() {
  const { administrator, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="navbar">
      <div>
        <strong>App Center</strong>
        <span className="navbar-user">{administrator?.name || administrator?.username}</span>
      </div>
      <Button variant="danger" onClick={handleLogout}>
        Logout
      </Button>
    </header>
  )
}
