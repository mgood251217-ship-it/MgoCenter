import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import Icon from '../components/Icon/Icon'
import Modal from '../components/Modal/Modal'
import PageHeader from '../components/PageHeader/PageHeader'
import './Transactions.css'

const initialFilters = { store_id: '', start_date: '', end_date: '', search: '', limit: 25, page: 1 }
const emptyPayment = { order_id: '', nominal: '', payment_method: 'TF', lunas_method: '' }

function queryString(filters) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) params.set(key, value)
  })
  return params.toString()
}

function rupiah(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
}

function dateLabel(value) {
  if (!value) return '-'
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
}

function localDateTime(value) {
  return value ? String(value).replace(' ', 'T').slice(0, 16) : ''
}

export default function Transactions() {
  const [data, setData] = useState({ stores: [], current_store_id: '', payments: [], current_page: 1, total_pages: 1, total_items: 0 })
  const [filters, setFilters] = useState(initialFilters)
  const [draft, setDraft] = useState(initialFilters)
  const [payment, setPayment] = useState(emptyPayment)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [editForm, setEditForm] = useState({ nominal: '', payment_method: 'TF', tanggal: '', keterangan: '' })
  const [deleteReason, setDeleteReason] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadPayments = useCallback(async (queryFilters = filters) => {
    setLoading(true)
    setError('')
    try {
      const query = queryString(queryFilters)
      const result = await api.get(`/payments${query ? `?${query}` : ''}`)
      setData(result)
      const nextFilters = {
        store_id: result.current_store_id || '',
        start_date: result.start_date || '',
        end_date: result.end_date || '',
        search: result.search || '',
        limit: Number(result.limit) || 25,
        page: Number(result.current_page) || 1,
      }
      setFilters(nextFilters)
      setDraft(nextFilters)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    loadPayments(initialFilters)
    // Load the initial payment list once when opening the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateDraft(key, value) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function submitFilters(event) {
    event.preventDefault()
    setMessage('')
    loadPayments({ ...draft, page: 1 })
  }

  async function handleCreate(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await api.post(`/stores/${filters.store_id}/payments`, {
        ...payment,
        lunas_method: payment.lunas_method || undefined,
      })
      setMessage('Pembayaran berhasil ditambahkan.')
      setShowForm(false)
      setPayment(emptyPayment)
      await loadPayments(filters)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  function openEdit(row) {
    setError('')
    setEditing(row)
    setEditForm({
      nominal: row.nominal,
      payment_method: row.payment_method === 'CASH' ? 'CASH' : 'TF',
      tanggal: localDateTime(row.date),
      keterangan: '',
    })
  }

  async function handleEdit(event) {
    event.preventDefault()
    if (!editing) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/stores/${editing.store_id}/payments/${editing.payment_id}/update`, {
        order_id: editing.order_id,
        nominal: editForm.nominal,
        payment_method: editForm.payment_method,
        tanggal: editForm.tanggal,
        keterangan: editForm.keterangan,
      })
      setEditing(null)
      setMessage('Pembayaran berhasil diperbarui.')
      await loadPayments(filters)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(event) {
    event.preventDefault()
    if (!deleting || !deleteReason.trim()) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/stores/${deleting.store_id}/payments/${deleting.payment_id}/delete`, {
        order_id: deleting.order_id,
        keterangan_hapus: deleteReason.trim(),
      })
      setDeleting(null)
      setDeleteReason('')
      setMessage('Pembayaran berhasil dihapus.')
      await loadPayments(filters)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="transactions-page">
      <PageHeader
        title="Data Transaksi / Pembayaran"
        description="Tinjau dan kelola pembayaran dari toko yang dipilih."
        actions={<Button onClick={() => { setError(''); setShowForm(true) }} disabled={!filters.store_id}><Icon name="plus" />Tambah Pembayaran</Button>}
      />
      {message ? <p className="page-success" role="status">{message}</p> : null}
      {error && !showForm && !editing && !deleting ? <p className="page-error" role="alert">{error}</p> : null}

      <form className="transactions-filter-card" onSubmit={submitFilters}>
        <div className="transactions-filter-field transactions-store-field">
          <label htmlFor="payment-store">Pilih Toko</label>
          <select id="payment-store" value={draft.store_id} onChange={(event) => updateDraft('store_id', event.target.value)}>
            {data.stores.length ? data.stores.map((store) => <option key={store.store_id} value={store.store_id}>{store.name}</option>) : <option value="">Tidak ada toko tersedia</option>}
          </select>
        </div>
        <div className="transactions-filter-field"><label htmlFor="payment-start">Dari Tanggal</label><input id="payment-start" type="date" value={draft.start_date} onChange={(event) => updateDraft('start_date', event.target.value)} /></div>
        <div className="transactions-filter-field"><label htmlFor="payment-end">Sampai Tanggal</label><input id="payment-end" type="date" value={draft.end_date} onChange={(event) => updateDraft('end_date', event.target.value)} /></div>
        <div className="transactions-filter-field transactions-search-field"><label htmlFor="payment-search">Cari Nomorator / Customer</label><input id="payment-search" value={draft.search} onChange={(event) => updateDraft('search', event.target.value)} placeholder="Ketik pencarian..." /></div>
        <div className="transactions-filter-field transactions-limit-field"><label htmlFor="payment-limit">Tampilkan</label><select id="payment-limit" value={draft.limit} onChange={(event) => updateDraft('limit', Number(event.target.value))}><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></div>
        <Button type="submit" loading={loading}><Icon name="search" />Cari</Button>
      </form>

      <section className="transactions-table-card">
        <div className="transactions-table-scroll"><table className="transactions-table">
          <thead><tr><th>No.</th><th>ID / Ref</th><th>Customer</th><th>Metode</th><th>Nominal</th><th>Status</th><th>Tanggal</th><th>Aksi</th></tr></thead>
          <tbody>{data.payments.length ? data.payments.map((row, index) => <tr key={row.payment_id}>
            <td>{(Number(data.current_page || 1) - 1) * Number(data.limit || 25) + index + 1}</td>
            <td><strong>#{row.payment_id}</strong><span className="transactions-muted">{row.nomorator}</span></td>
            <td><strong>{row.customer_name}</strong></td>
            <td><strong>{row.payment_method === 'TF' ? 'TRANSFER' : row.payment_method}</strong></td>
            <td>{rupiah(row.nominal)}</td>
            <td><span className={`transactions-status ${row.status === 'LUNAS' ? 'is-paid' : 'is-dp'}`}>{row.status}</span></td>
            <td>{dateLabel(row.date)}</td>
            <td><div className="transactions-actions">
              <Link className="transactions-icon-button" to={`/order?store_id=${encodeURIComponent(row.store_id)}&id=${encodeURIComponent(row.order_id)}`} title="Buka Order" aria-label="Buka Order"><Icon name="folder-open" /></Link>
              <Button variant="secondary" className="transactions-icon-button" onClick={() => openEdit(row)} title="Edit Pembayaran" aria-label="Edit Pembayaran"><Icon name="pen" /></Button>
              <Button variant="danger" className="transactions-icon-button" onClick={() => { setDeleting(row); setDeleteReason(''); setError('') }} title="Hapus Pembayaran" aria-label="Hapus Pembayaran"><Icon name="trash" /></Button>
            </div></td>
          </tr>) : <tr><td className="transactions-empty" colSpan="8">{loading ? 'Memuat pembayaran...' : 'Tidak ada pembayaran ditemukan.'}</td></tr>}</tbody>
        </table></div>
        <div className="transactions-pagination">
          <span>Menampilkan total {new Intl.NumberFormat('id-ID').format(Number(data.total_items) || 0)} pembayaran</span>
          {Number(data.total_pages) > 1 ? <div className="transactions-page-buttons">
            <Button variant="secondary" disabled={Number(data.current_page) <= 1 || loading} onClick={() => loadPayments({ ...filters, page: Number(data.current_page) - 1 })}><Icon name="arrow-left" />Sebelumnya</Button>
            <span>Halaman {data.current_page} / {data.total_pages}</span>
            <Button variant="secondary" disabled={Number(data.current_page) >= Number(data.total_pages) || loading} onClick={() => loadPayments({ ...filters, page: Number(data.current_page) + 1 })}>Berikutnya<Icon name="arrow-right" /></Button>
          </div> : null}
        </div>
      </section>

      {showForm ? <Modal title="Tambah Pembayaran" size="small" onClose={() => setShowForm(false)} closeDisabled={busy}>
        <form className="transaction-modal-form" onSubmit={handleCreate}>
          {error ? <p className="page-error" role="alert">{error}</p> : null}
          <label htmlFor="payment-order">Order ID</label><input id="payment-order" value={payment.order_id} onChange={(event) => setPayment({ ...payment, order_id: event.target.value })} required />
          <label htmlFor="payment-nominal">Nominal</label><input id="payment-nominal" type="number" min="0.01" step="0.01" value={payment.nominal} onChange={(event) => setPayment({ ...payment, nominal: event.target.value })} required />
          <label htmlFor="payment-method">Metode</label><select id="payment-method" value={payment.payment_method} onChange={(event) => setPayment({ ...payment, payment_method: event.target.value })}><option value="TF">TRANSFER</option><option value="CASH">CASH</option></select>
          <label htmlFor="payment-settlement">Metode Pelunasan (opsional)</label><select id="payment-settlement" value={payment.lunas_method} onChange={(event) => setPayment({ ...payment, lunas_method: event.target.value })}><option value="">Pembayaran biasa</option><option value="TF">Pelunasan TRANSFER</option><option value="CASH">Pelunasan CASH</option></select>
          <div className="transaction-modal-actions"><Button type="submit" loading={busy}>Simpan Pembayaran</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setShowForm(false)}>Batal</Button></div>
        </form>
      </Modal> : null}

      {editing ? <Modal title={`Edit Pembayaran #${editing.payment_id}`} size="small" onClose={() => setEditing(null)} closeDisabled={busy}>
        <form className="transaction-modal-form" onSubmit={handleEdit}>
          {error ? <p className="page-error" role="alert">{error}</p> : null}
          <label htmlFor="edit-payment-nominal">Nominal Pembayaran (Rp)</label><input id="edit-payment-nominal" type="number" min="0.01" step="0.01" value={editForm.nominal} onChange={(event) => setEditForm({ ...editForm, nominal: event.target.value })} required />
          <label htmlFor="edit-payment-method">Metode Pembayaran</label><select id="edit-payment-method" value={editForm.payment_method} onChange={(event) => setEditForm({ ...editForm, payment_method: event.target.value })} required><option value="CASH">CASH</option><option value="TF">TRANSFER</option></select>
          <label htmlFor="edit-payment-date">Tanggal & Waktu</label><input id="edit-payment-date" type="datetime-local" value={editForm.tanggal} onChange={(event) => setEditForm({ ...editForm, tanggal: event.target.value })} required />
          <label htmlFor="edit-payment-note">Keterangan Perubahan</label><textarea id="edit-payment-note" rows="2" value={editForm.keterangan} onChange={(event) => setEditForm({ ...editForm, keterangan: event.target.value })} placeholder="Catatan perubahan..." />
          <div className="transaction-modal-actions"><Button type="submit" loading={busy}>Simpan Perubahan</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setEditing(null)}>Batal</Button></div>
        </form>
      </Modal> : null}

      {deleting ? <Modal title={`Hapus Pembayaran #${deleting.payment_id}`} size="small" onClose={() => setDeleting(null)} closeDisabled={busy}>
        <form className="transaction-modal-form" onSubmit={handleDelete}>
          {error ? <p className="page-error" role="alert">{error}</p> : null}
          <p>Pembayaran {rupiah(deleting.nominal)} untuk order #{deleting.order_id} akan dihapus.</p>
          <label htmlFor="delete-payment-reason">Alasan / Keterangan Hapus</label><textarea id="delete-payment-reason" rows="3" value={deleteReason} onChange={(event) => setDeleteReason(event.target.value)} placeholder="Masukkan keterangan..." required />
          <div className="transaction-modal-actions"><Button type="submit" variant="danger" loading={busy}>Hapus Pembayaran</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>Batal</Button></div>
        </form>
      </Modal> : null}
    </div>
  )
}
