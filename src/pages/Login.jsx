import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import useAuth from '../auth/useAuth'
import Button from '../components/Button/Button'
import './Login.css'

const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY || ''

export default function Login() {
  const { authenticated, login } = useAuth()
  const navigate = useNavigate()
  const [usernames, setUsernames] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!recaptchaSiteKey || document.querySelector('#mgo-center-recaptcha')) return
    const script = document.createElement('script')
    script.id = 'mgo-center-recaptcha'
    script.src = `https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}`
    script.async = true
    document.head.appendChild(script)
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      let recaptchaResponse = ''
      if (recaptchaSiteKey) {
        if (!window.grecaptcha) throw new Error('Verifikasi reCAPTCHA belum siap.')
        await new Promise((resolve) => window.grecaptcha.ready(resolve))
        recaptchaResponse = await window.grecaptcha.execute(recaptchaSiteKey, {
          action: 'login',
        })
      }
      await login(usernames, password, recaptchaResponse)
      navigate('/dashboard', { replace: true })
    } catch (cause) {
      setError(cause.message || 'Login gagal.')
    } finally {
      setLoading(false)
    }
  }

  if (authenticated) return <Navigate to="/dashboard" replace />

  return (
    <main className="login-page">
      <section className="login-card">
        <header className="login-card-header">
          <span className="login-mark">M</span>
          <h1>App Center</h1>
          <p>Masuk untuk mengelola MGO Center.</p>
        </header>
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            value={usernames}
            onChange={(event) => setUsernames(event.target.value)}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error ? <p className="login-error" role="alert">{error}</p> : null}
          <Button type="submit" loading={loading} className="login-button">
            Sign In
          </Button>
        </form>
      </section>
    </main>
  )
}
