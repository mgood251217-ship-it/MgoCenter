import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import Icon from '../components/Icon/Icon'
import Modal from '../components/Modal/Modal'
import PageHeader from '../components/PageHeader/PageHeader'
import './Maklun.css'

const dateToday = () => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}
const rupiah = (value) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
const stockNumber = (value) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(Number(value) || 0)

function dateLabel(value) {
  if (!value) return '-'
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
}

function statusLabel(value) {
  if (value == null) return 'Belum tersedia'
  const normalized = String(value).trim().toUpperCase()
  return { BELUM: 'Belum diproses', DIPROSES: 'Diproses', SELESAI: 'Selesai' }[normalized] || value || 'Belum diproses'
}

export default function Maklun() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState({ stores: [], destinations: [], rows: [], counts: { masuk: 0, keluar: 0 }, total: 0, page: 1, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [targetItem, setTargetItem] = useState(null)
  const [targetStore, setTargetStore] = useState('0')

  const query = params.toString()
  const tab = params.get('tab') === 'keluar' ? 'keluar' : 'masuk'
  const incoming = tab === 'masuk'
  const selectedStore = params.get('store_id') || String(data.store || '')
  const startDate = params.get('start_date') || data.start || dateToday()
  const endDate = params.get('end_date') || data.end || dateToday()
  const page = Number(params.get('page') || data.page || 1)

  async function load(nextQuery = query) {
    setLoading(true)
    setError('')
    try {
      const result = await api.get(`/maklun${nextQuery ? `?${nextQuery}` : ''}`)
      setData(result)
      const next = new URLSearchParams(nextQuery)
      if (!next.get('store_id') && result.store) next.set('store_id', String(result.store))
      if (!next.get('start_date') && result.start) next.set('start_date', result.start)
      if (!next.get('end_date') && result.end) next.set('end_date', result.end)
      if (!next.get('tab')) next.set('tab', result.tab || 'masuk')
      if (next.toString() !== nextQuery) setParams(next, { replace: true })
    } catch (cause) { setError(cause.message) }
    finally { setLoading(false) }
  }

  useEffect(() => { load(query) }, [query])

  function updateQuery(values) {
    const next = new URLSearchParams(params)
    Object.entries(values).forEach(([key, value]) => {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    setParams(next)
  }

  function openAssign(row) {
    setError('')
    setTargetItem(row)
    setTargetStore(String(row.maklun || selectedStore || '0'))
  }

  async function saveAssignment(event) {
    event.preventDefault()
    if (!targetItem) return
    setSaving(true)
    setError('')
    try {
      await api.post(`/stores/${selectedStore}/maklun`, {
        store_id: targetStore,
        order_id: targetItem.order_id,
        order_item_id: targetItem.order_item_id,
      })
      setTargetItem(null)
      setMessage('Maklun berhasil diperbarui.')
      await load(query)
    } catch (cause) { setError(cause.message) }
    finally { setSaving(false) }
  }

  const accessibleStoreIds = new Set((data.stores || []).map((store) => String(store.store_id)))
  const orderStore = incoming ? String(targetItem?.store_id || '') : String(selectedStore)

  return <div className="maklun-page">
    <PageHeader title="Kelola Maklun" description="Pantau pesanan maklun masuk dan atur pengiriman maklun keluar." />
    {message ? <p className="page-success" role="status">{message}</p> : null}
    {error && !targetItem ? <p className="page-error" role="alert">{error}</p> : null}

    <form className="maklun-filter-card" onSubmit={(event) => { event.preventDefault(); updateQuery({ store_id: event.currentTarget.elements.store_id.value, start_date: event.currentTarget.elements.start_date.value, end_date: event.currentTarget.elements.end_date.value, page: '1' }) }}>
      <div className="maklun-filter-field"><label htmlFor="maklun-store">Toko</label><select id="maklun-store" name="store_id" value={selectedStore} onChange={(event) => updateQuery({ store_id: event.target.value, page: '1' })}>{data.stores.length ? data.stores.map((store) => <option key={store.store_id} value={store.store_id}>{store.name}</option>) : <option value="">Tidak ada toko</option>}</select></div>
      <div className="maklun-filter-field"><label htmlFor="maklun-start">Dari tanggal order</label><input id="maklun-start" name="start_date" type="date" value={startDate} onChange={(event) => updateQuery({ start_date: event.target.value, page: '1' })} required /></div>
      <div className="maklun-filter-field"><label htmlFor="maklun-end">Sampai tanggal order</label><input id="maklun-end" name="end_date" type="date" value={endDate} onChange={(event) => updateQuery({ end_date: event.target.value, page: '1' })} required /></div>
      <Button type="submit" loading={loading}><Icon name="search" />Tampilkan</Button>
    </form>

    <nav className="maklun-tabs" aria-label="Jenis Maklun">
      <button type="button" className={incoming ? 'active' : ''} onClick={() => updateQuery({ tab: 'masuk', page: '1' })}>Maklun Masuk <span>{data.counts?.masuk || 0}</span></button>
      <button type="button" className={!incoming ? 'active' : ''} onClick={() => updateQuery({ tab: 'keluar', page: '1' })}>Maklun Keluar <span>{data.counts?.keluar || 0}</span></button>
    </nav>

    <div className="maklun-total">Total {incoming ? 'maklun masuk' : 'maklun keluar'}: <strong>{rupiah(data.total)}</strong></div>
    <section className="maklun-table-card"><div className="maklun-table-scroll"><table className="maklun-table">
      <thead><tr><th>Order</th><th>Item</th><th>Qty</th><th>Tarif</th><th>Jumlah</th><th>{incoming ? 'Dari Cabang' : 'Ke Cabang'}</th><th>Tanggal Order</th><th>Deadline</th><th>Proses</th>{!incoming ? <th>Aksi</th> : null}</tr></thead>
      <tbody>{data.rows.length ? data.rows.map((row) => {
        const sourceStore = incoming ? String(row.store_id) : String(data.store || selectedStore)
        const orderHref = `/order?store_id=${encodeURIComponent(sourceStore)}&id=${encodeURIComponent(row.order_id)}`
        return <tr key={row.order_item_id}>
          <td>{accessibleStoreIds.has(sourceStore) ? <Link to={orderHref}>#{row.order_id}</Link> : <strong>#{row.order_id}</strong>}</td>
          <td className="maklun-item-cell"><strong>{row.judul}</strong>{row.variant ? <small>Varian: {row.variant.label}</small> : null}<small>Ukuran: {row.size || '-'}</small><small>Finishing: {row.finishing_names || '-'}</small></td>
          <td>{stockNumber(row.quantity)}</td><td>{rupiah(row.harga_satuan_calc)}</td><td><strong>{rupiah(row.jumlah_harga_calc)}</strong></td><td>{row.branch_name || '-'}</td><td>{dateLabel(row.date)}</td><td>{dateLabel(row.deadline)}</td><td><span className={`maklun-status ${String(row.maklun_process || '').toUpperCase() === 'SELESAI' ? 'is-complete' : String(row.maklun_process || '').toUpperCase() === 'DIPROSES' ? 'is-progress' : ''}`}>{statusLabel(row.maklun_process)}</span></td>
          {!incoming ? <td><Button variant="secondary" onClick={() => openAssign(row)}>Atur Maklun</Button></td> : null}
        </tr>
      }) : <tr><td className="maklun-empty" colSpan={incoming ? 9 : 10}>{loading ? 'Memuat data maklun...' : 'Tidak ada maklun pada rentang tanggal ini.'}</td></tr>}</tbody>
    </table></div></section>

    {Number(data.totalPages) > 1 ? <nav className="maklun-pagination" aria-label="Halaman maklun">
      <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => updateQuery({ page: String(page - 1) })}><Icon name="arrow-left" />Sebelumnya</Button>
      <span>Halaman {data.page} dari {data.totalPages}</span>
      <Button variant="secondary" disabled={page >= Number(data.totalPages) || loading} onClick={() => updateQuery({ page: String(page + 1) })}>Berikutnya<Icon name="arrow-right" /></Button>
    </nav> : null}

    {targetItem ? <Modal title="Toko Tujuan Maklun" size="small" onClose={() => setTargetItem(null)} closeDisabled={saving}>
      <form className="maklun-modal-form" onSubmit={saveAssignment}>
        {error ? <p className="page-error" role="alert">{error}</p> : null}
        <p>{targetItem.judul}{targetItem.variant ? ` · Varian: ${targetItem.variant.label}` : ''} · Order #{targetItem.order_id}</p>
        <label htmlFor="maklun-target-store">Pilih toko tujuan</label>
        <select id="maklun-target-store" value={targetStore} onChange={(event) => setTargetStore(event.target.value)} required>
          <option value="0">Batalkan Maklun</option>
          {data.destinations.filter((store) => String(store.store_id) !== String(selectedStore)).map((store) => <option key={store.store_id} value={store.store_id}>{store.name}</option>)}
        </select>
        <div className="maklun-modal-actions"><Button type="button" variant="secondary" disabled={saving} onClick={() => setTargetItem(null)}>Batal</Button><Button type="submit" loading={saving}>Simpan Maklun</Button></div>
      </form>
    </Modal> : null}
  </div>
}
