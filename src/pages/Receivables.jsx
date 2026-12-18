import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import Icon from '../components/Icon/Icon'
import PageHeader from '../components/PageHeader/PageHeader'
import './Receivables.css'

function rupiah(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
}

function dateLabel(value) {
  if (!value) return '-'
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
}

function titleCase(value) {
  return String(value || '-').toLocaleLowerCase('id-ID').replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase('id-ID'))
}

export default function Receivables() {
  const [stores, setStores] = useState([])
  const [storeId, setStoreId] = useState('')
  const [data, setData] = useState({ data: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReceivables = useCallback(async (selectedStore = storeId) => {
    setLoading(true)
    setError('')
    try {
      const query = selectedStore ? `?store_id=${encodeURIComponent(selectedStore)}` : ''
      setData(await api.get(`/analysis/receivables${query}`))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [storeId])

  useEffect(() => {
    let active = true
    async function initialize() {
      setLoading(true)
      try {
        const visibleStores = await api.get('/stores/options')
        if (!active) return
        setStores(visibleStores)
        const firstStoreId = visibleStores[0]?.store_id ? String(visibleStores[0].store_id) : ''
        setStoreId(firstStoreId)
        const query = firstStoreId ? `?store_id=${encodeURIComponent(firstStoreId)}` : ''
        setData(await api.get(`/analysis/receivables${query}`))
      } catch (cause) {
        if (active) setError(cause.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [])

  function handleStoreChange(event) {
    const selected = event.target.value
    setStoreId(selected)
    loadReceivables(selected)
  }

  return (
    <div className="receivables-page">
      <PageHeader title="Daftar Piutang Customer" description="Pantau tagihan order yang belum lunas." />
      {error ? <p className="page-error" role="alert">{error}</p> : null}

      <form className="receivables-filter-card" onSubmit={(event) => { event.preventDefault(); loadReceivables(storeId) }}>
        <div className="receivables-filter-field">
          <label htmlFor="receivables-store">Pilih Toko</label>
          <select id="receivables-store" value={storeId} onChange={handleStoreChange} disabled={!stores.length || loading}>
            {stores.length ? stores.map((store) => <option key={store.store_id} value={store.store_id}>{store.name}</option>) : <option value="">Tidak ada toko tersedia</option>}
          </select>
        </div>
      </form>

      <section className="receivables-total-card">
        <span>Total Piutang Berjalan</span>
        <strong>{rupiah(data.total)}</strong>
      </section>

      <section className="receivables-table-card">
        <h2><Icon name="file-invoice-dollar" />Rincian Hutang Customer</h2>
        <div className="receivables-table-scroll"><table className="receivables-table">
          <thead><tr><th>No.</th><th>Tanggal</th><th>Nomorator</th><th>Nama Customer</th><th>Total Order</th><th>Kekurangan (Hutang)</th><th>Kasir</th><th>Aksi</th></tr></thead>
          <tbody>{data.data.length ? data.data.map((row, index) => <tr key={`${row.store_id}-${row.order_id}`}>
            <td>{index + 1}</td><td>{dateLabel(row.date)}</td><td><strong>{row.nomorator}</strong></td><td>{titleCase(row.nama)}</td><td>{rupiah(row.total)}</td><td className="receivables-debt">{rupiah(row.hutang)}</td><td><span className="receivables-cashier">{row.op_initial || '-'}</span></td>
            <td><Link className="receivables-open-button" to={`/order?store_id=${encodeURIComponent(row.store_id)}&id=${encodeURIComponent(row.order_id)}`} title="Buka Order" aria-label="Buka Order"><Icon name="folder-open" /></Link></td>
          </tr>) : <tr><td className="receivables-empty" colSpan="8">{loading ? 'Memuat data piutang...' : 'Tidak ada data piutang / hutang customer saat ini.'}</td></tr>}</tbody>
        </table></div>
      </section>
    </div>
  )
}
