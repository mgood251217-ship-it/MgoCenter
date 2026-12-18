import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import Icon from '../components/Icon/Icon'
import PageHeader from '../components/PageHeader/PageHeader'
import './Analysis.css'

function localToday() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

function rupiah(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
}

export default function Analysis() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState({ storesData: [], startDate: '', endDate: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const startDate = params.get('start_date') || data.startDate || localToday()
  const endDate = params.get('end_date') || data.endDate || localToday()
  const query = params.toString()

  async function load(nextQuery = query) {
    setLoading(true)
    setError('')
    try {
      const result = await api.get(`/analysis${nextQuery ? `?${nextQuery}` : ''}`)
      setData(result)
      const next = new URLSearchParams(nextQuery)
      if (!next.get('start_date') && result.startDate) next.set('start_date', result.startDate)
      if (!next.get('end_date') && result.endDate) next.set('end_date', result.endDate)
      if (next.toString() !== nextQuery) setParams(next, { replace: true })
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(query) }, [query])

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setParams({ start_date: form.elements.start_date.value, end_date: form.elements.end_date.value })
  }

  return <div className="analysis-page">
    <PageHeader title="Manajemen Pesanan" description="Ringkasan jumlah dan nilai pesanan berdasarkan toko." />
    {error ? <p className="page-error" role="alert">{error}</p> : null}

    <form className="analysis-filter-card" onSubmit={submit}>
      <div className="analysis-filter-field"><label htmlFor="analysis-start">Dari Tanggal</label><input id="analysis-start" name="start_date" type="date" value={startDate} onChange={(event) => setParams({ start_date: event.target.value, end_date: endDate })} required /></div>
      <div className="analysis-filter-field"><label htmlFor="analysis-end">Sampai Tanggal</label><input id="analysis-end" name="end_date" type="date" value={endDate} onChange={(event) => setParams({ start_date: startDate, end_date: event.target.value })} required /></div>
      <Button type="submit" loading={loading}><Icon name="search" />Tampilkan</Button>
    </form>

    <section className="analysis-table-card"><div className="analysis-table-scroll"><table className="analysis-table">
      <thead><tr><th>No</th><th>Nama Toko</th><th>Cabang</th><th>Jumlah Pesanan</th><th>Belum Bayar</th><th>DP</th><th>Lunas</th><th>Total Nominal</th><th>Pendapatan</th></tr></thead>
      <tbody>{data.storesData.length ? data.storesData.map((store, index) => <tr key={`${store.name}-${store.branch}-${index}`}>
        <td>{index + 1}</td><td><strong>{store.name}</strong></td><td>{store.branch}</td>
        <td><span className="analysis-count is-primary">{store.jumlahPesanan}</span></td>
        <td><span className="analysis-count is-danger">{store.belumBayar}</span></td>
        <td><span className="analysis-count is-warning">{store.dp}</span></td>
        <td><span className="analysis-count is-success">{store.lunas}</span></td>
        <td>{rupiah(store.totalNominal)}</td><td><strong>{rupiah(store.pendapatan)}</strong></td>
      </tr>) : <tr><td className="analysis-empty" colSpan="9">{loading ? 'Memuat ringkasan pesanan...' : 'Tidak ada data ditemukan.'}</td></tr>}</tbody>
    </table></div></section>
  </div>
}
