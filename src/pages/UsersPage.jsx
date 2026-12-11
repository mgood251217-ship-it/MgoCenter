import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import PageHeader from '../components/PageHeader/PageHeader'
import './UsersPage.css'

const emptyForm = {
  name: '',
  username: '',
  password: '',
  initial: '',
  role: '',
  store_id: '',
}

function flattenUsers(groupedUsers) {
  return Object.entries(groupedUsers || {}).flatMap(([store, users]) =>
    (users || []).map((user) => ({ ...user, store_name: store }))
  )
}

export default function UsersPage() {
  const [data, setData] = useState({
    groupedUsers: {},
    deletedUsers: [],
    stores: [],
  })
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [picture, setPicture] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await api.get('/users'))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .get('/users')
      .then((result) => {
        if (active) setData(result)
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function openCreate() {
    setEditingId(null)
    setForm(emptyForm)
    setPicture(null)
    setShowForm(true)
  }

  function openEdit(user) {
    setEditingId(user.user_id)
    setForm({
      name: user.name || '',
      username: user.username || '',
      password: '',
      initial: user.initial || '',
      role: user.role || '',
      store_id: user.store_id || '',
    })
    setPicture(null)
    setShowForm(true)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)

    try {
      const formData = new FormData()
      Object.entries(form).forEach(([key, value]) => {
        if (key !== 'password' || value) formData.append(key, value)
      })
      if (picture) formData.append('picture', picture)
      const path = editingId ? `/users/${editingId}/update` : '/users'
      await api.postForm(path, formData)
      setMessage(editingId ? 'User berhasil diperbarui.' : 'User berhasil ditambahkan.')
      setShowForm(false)
      setEditingId(null)
      setForm(emptyForm)
      await loadUsers()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleStatus(userId, restore) {
    setError('')
    try {
      await api.post(`/users/${userId}/${restore ? 'restore' : 'delete'}`, {})
      setMessage(restore ? 'User berhasil dipulihkan.' : 'User berhasil dihapus.')
      await loadUsers()
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function handleMove(userId, storeId) {
    setError('')
    try {
      await api.post(`/users/${userId}/move`, { store_id: storeId })
      setMessage('User berhasil dipindahkan.')
      await loadUsers()
    } catch (cause) {
      setError(cause.message)
    }
  }

  const users = flattenUsers(data.groupedUsers)

  return (
    <div>
      <PageHeader
        title="Pengguna"
        description="Kelola user aktif, toko, peran, foto, dan pemulihan."
        actions={<Button onClick={openCreate}>Tambah User</Button>}
      />
      {message ? <p className="page-success">{message}</p> : null}
      {error ? <p className="page-error" role="alert">{error}</p> : null}
      {showForm ? (
        <section className="user-form-card">
          <h2>{editingId ? 'Edit User' : 'Tambah User'}</h2>
          <form onSubmit={handleSubmit}>
            <label htmlFor="user-name">Nama Lengkap</label>
            <input
              id="user-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
            <label htmlFor="user-username">Username</label>
            <input
              id="user-username"
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
              required
            />
            <label htmlFor="user-password">Password</label>
            <input
              id="user-password"
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              required={!editingId}
            />
            <label htmlFor="user-initial">Initial</label>
            <input
              id="user-initial"
              value={form.initial}
              onChange={(event) => setForm({ ...form, initial: event.target.value })}
              required
            />
            <label htmlFor="user-role">Peran</label>
            <select
              id="user-role"
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value })}
              required
            >
              <option value="">-- Pilih Peran --</option>
              <option value="ADMIN">ADMIN</option>
              <option value="SETTING">SETTING</option>
              <option value="ONLINE">ONLINE</option>
              <option value="PRODUKSI">PRODUKSI</option>
            </select>
            <label htmlFor="user-store">Toko</label>
            <select
              id="user-store"
              value={form.store_id}
              onChange={(event) => setForm({ ...form, store_id: event.target.value })}
              required
            >
              <option value="">-- Pilih Toko --</option>
              {data.stores.map((store) => (
                <option key={store.store_id} value={store.store_id}>
                  {store.name}
                </option>
              ))}
            </select>
            <label htmlFor="user-picture">Foto</label>
            <input
              id="user-picture"
              type="file"
              accept="image/*"
              onChange={(event) => setPicture(event.target.files?.[0] || null)}
            />
            <div className="user-form-actions">
              <Button type="submit" loading={loading}>
                {editingId ? 'Simpan Perubahan' : 'Simpan User'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowForm(false)}
              >
                Batal
              </Button>
            </div>
          </form>
        </section>
      ) : null}
      <section className="user-table-card">
        <header>
          <h2>User Aktif</h2>
          <span>{users.length} user</span>
        </header>
        <div className="user-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Username</th>
                <th>Initial</th>
                <th>Peran</th>
                <th>Toko</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.user_id}>
                  <td><strong>{user.name}</strong></td>
                  <td>{user.username}</td>
                  <td>{user.initial}</td>
                  <td>{user.role}</td>
                  <td>{user.store_name}</td>
                  <td>
                    <div className="user-row-actions">
                      <Button variant="secondary" onClick={() => openEdit(user)}>
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => handleStatus(user.user_id, false)}
                      >
                        Hapus
                      </Button>
                      <select
                        aria-label={`Pindah ${user.name}`}
                        defaultValue=""
                        onChange={(event) =>
                          event.target.value &&
                          handleMove(user.user_id, event.target.value)
                        }
                      >
                        <option value="">Pindah toko...</option>
                        {data.stores.map((store) => (
                          <option key={store.store_id} value={store.store_id}>
                            {store.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {data.deletedUsers.length ? (
        <section className="user-table-card">
          <header>
            <h2>User Dihapus</h2>
            <span>{data.deletedUsers.length} user</span>
          </header>
          <div className="user-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Username</th>
                  <th>Toko</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.deletedUsers.map((user) => (
                  <tr key={user.user_id}>
                    <td>{user.name}</td>
                    <td>{user.username}</td>
                    <td>{user.store_name}</td>
                    <td>
                      <Button
                        variant="secondary"
                        onClick={() => handleStatus(user.user_id, true)}
                      >
                        Pulihkan
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  )
}
