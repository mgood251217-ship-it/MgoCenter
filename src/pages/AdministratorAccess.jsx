import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import Icon from '../components/Icon/Icon'
import PageHeader from '../components/PageHeader/PageHeader'
import './AdministratorAccess.css'

export default function AdministratorAccess() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState({ ready: false, administrators: [], selectedId: 0, selected: null, permissions: {}, definitions: {} })
  const [checked, setChecked] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const administratorId = params.get('administrator_id') || ''
  const query = params.toString()

  async function load(nextQuery = query) {
    setLoading(true)
    setError('')
    try {
      const result = await api.get(`/administrator-access${nextQuery ? `?${nextQuery}` : ''}`)
      setData(result)
      setChecked(Object.entries(result.definitions || {}).flatMap(([, entries]) => Object.keys(entries)).filter((key) => !Object.hasOwn(result.permissions || {}, key) || Number(result.permissions[key]) === 1))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(query) }, [query])

  async function save(event) {
    event.preventDefault()
    if (!data.selectedId || saving) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await api.post('/administrator-access', { administrator_id: data.selectedId, permissions: checked })
      setMessage('Akses administrator disimpan. Perubahan berlaku pada request berikutnya tanpa login ulang.')
      await load(query)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  function toggle(key) {
    setChecked((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key])
  }

  return <div className="administrator-access-page">
    <PageHeader title="Akses Administrator" description="Atur izin tindakan di Center. Akses toko tetap mengikuti pengaturan administrator yang sudah ada. Akun ALL selalu memiliki akses penuh." />
    {error ? <p className="page-error" role="alert">{error}</p> : null}
    {message ? <p className="page-success" role="status">{message}</p> : null}
    {!data.ready ? <div className="administrator-access-warning" role="status">Jalankan <strong>center/utils/administrator_permissions.sql</strong> terlebih dahulu agar izin dapat disimpan.</div> : null}

    <form className="administrator-access-filter" onSubmit={(event) => event.preventDefault()}>
      <label htmlFor="administrator-access-select">Administrator</label>
      <select id="administrator-access-select" value={administratorId} onChange={(event) => setParams(event.target.value ? { administrator_id: event.target.value } : {})} disabled={loading}>
        <option value="">Pilih administrator</option>
        {data.administrators.map((administrator) => <option key={administrator.administrator_id} value={administrator.administrator_id}>{administrator.name} ({administrator.username}) — {administrator.access}</option>)}
      </select>
    </form>

    {data.selected?.access === 'ALL' ? <div className="administrator-access-info"><Icon name="info-circle" />Akun ini memiliki akses ALL. Seluruh tindakan diizinkan.</div> : null}
    {data.selected && data.selected.access !== 'ALL' && data.ready ? <>
      <p className="administrator-access-help">Centang untuk mengizinkan. Izin yang belum pernah diatur mengikuti akses lama. Salin produk memerlukan izin tambah produk dan kategori. Impor katalog toko memerlukan izin terkait katalog. Menghapus produk asal setelah migrasi memerlukan izin hapus produk.</p>
      <form className="administrator-access-form" onSubmit={save}>
        {Object.entries(data.definitions).map(([group, permissions]) => <fieldset className="administrator-access-group" key={group}>
          <legend>{group}</legend>
          <div className="administrator-access-options">{Object.entries(permissions).map(([key, label]) => <label className="administrator-access-option" key={key}>
            <input type="checkbox" checked={checked.includes(key)} onChange={() => toggle(key)} disabled={saving} />
            <span>{label}</span>
          </label>)}</div>
        </fieldset>)}
        <Button type="submit" loading={saving}><Icon name="save" />Simpan Akses</Button>
      </form>
    </> : null}
  </div>
}
