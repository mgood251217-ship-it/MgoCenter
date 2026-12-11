import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import PageHeader from '../components/PageHeader/PageHeader'
import './TransactionsPage.css'

function queryString(filters) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      params.set(key, value)
    }
  })
  return params.toString()
}

export default function TransactionsPage() {
  const [data, setData] = useState({
    stores: [],
    current_store_id: '',
    payments: [],
    start_date: '',
    end_date: '',
    search: '',
    limit: 25,
  })
  const [filters, setFilters] = useState({
    store_id: '',
    start_date: '',
    end_date: '',
    search: '',
    limit: 25,
  })
  const [payment, setPayment] = useState({
    order_id: '',
    nominal: '',
    payment_method: 'TRANSFER',
    lunas_method: '',
  })
  const [showForm, setShowForm] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadPayments = useCallback(async (nextFilters = filters) => {
    setLoading(true)
    setError('')
    try {
      const query = queryString(nextFilters)
      const result = await api.get(`/payments${query ? `?${query}` : ''}`)
      setData(result)
      setFilters({
        store_id: result.current_store_id || '',
        start_date: result.start_date || '',
        end_date: result.end_date || '',
        search: result.search || '',
        limit: result.limit || 25,
      })
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    let active = true
    api
      .get('/payments')
      .then((result) => {
        if (active) {
          setData(result)
          setFilters({
            store_id: result.current_store_id || '',
            start_date: result.start_date || '',
            end_date: result.end_date || '',
            search: result.search || '',
            limit: result.limit || 25,
          })
        }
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

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      await api.post(`/stores/${filters.store_id}/payments`, {
        ...payment,
        lunas_method: payment.lunas_method || undefined,
      })
      setMessage('Pembayaran berhasil ditambahkan.')
      setShowForm(false)
      setPayment({
        order_id: '',
        nominal: '',
        payment_method: 'TRANSFER',
        lunas_method: '',
      })
      await loadPayments(filters)
    } catch (cause) {
      setError(cause.message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Data Transaksi / Pembayaran"
        description="Filter pembayaran dan tambah transaksi pada toko aktif."
        actions={
          <Button onClick={() => setShowForm(true)} disabled={!filters.store_id}>
            Tambah Pembayaran
          </Button>
        }
      />
      {message ? <p className="page-success">{message}</p> : null}
      {error ? <p className="page-error" role="alert">{error}</p> : null}
      <section className="transaction-filter-card">
        <label htmlFor="payment-store">Pilih Toko</label>
        <select
          id="payment-store"
          value={filters.store_id}
          onChange={(event) =>
            setFilters({ ...filters, store_id: event.target.value })
          }
        >
          {data.stores.map((store) => (
            <option key={store.store_id} value={store.store_id}>
              {store.name}
            </option>
          ))}
        </select>
        <label htmlFor="payment-start">Dari Tanggal</label>
        <input
          id="payment-start"
          type="date"
          value={filters.start_date}
          onChange={(event) =>
            setFilters({ ...filters, start_date: event.target.value })
          }
        />
        <label htmlFor="payment-end">Sampai Tanggal</label>
        <input
          id="payment-end"
          type="date"
          value={filters.end_date}
          onChange={(event) =>
            setFilters({ ...filters, end_date: event.target.value })
          }
        />
        <label htmlFor="payment-search">Cari</label>
        <input
          id="payment-search"
          value={filters.search}
          onChange={(event) =>
            setFilters({ ...filters, search: event.target.value })
          }
          placeholder="Nomorator / customer"
        />
        <label htmlFor="payment-limit">Tampilkan</label>
        <select
          id="payment-limit"
          value={filters.limit}
          onChange={(event) =>
            setFilters({ ...filters, limit: Number(event.target.value) })
          }
        >
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
        <Button onClick={() => loadPayments(filters)} loading={loading}>
          Cari
        </Button>
      </section>
      {showForm ? (
        <section className="transaction-form-card">
          <h2>Tambah Pembayaran</h2>
          <form onSubmit={handleSubmit}>
            <label htmlFor="payment-order">Order ID</label>
            <input
              id="payment-order"
              value={payment.order_id}
              onChange={(event) =>
                setPayment({ ...payment, order_id: event.target.value })
              }
              required
            />
            <label htmlFor="payment-nominal">Nominal</label>
            <input
              id="payment-nominal"
              type="number"
              value={payment.nominal}
              onChange={(event) =>
                setPayment({ ...payment, nominal: event.target.value })
              }
              required
            />
            <label htmlFor="payment-method">Metode</label>
            <select
              id="payment-method"
              value={payment.payment_method}
              onChange={(event) =>
                setPayment({ ...payment, payment_method: event.target.value })
              }
            >
              <option value="TRANSFER">TRANSFER</option>
              <option value="CASH">CASH</option>
              <option value="EDC">EDC</option>
              <option value="QRIS">QRIS</option>
            </select>
            <label htmlFor="payment-lunas">Metode Pelunasan</label>
            <input
              id="payment-lunas"
              value={payment.lunas_method}
              onChange={(event) =>
                setPayment({ ...payment, lunas_method: event.target.value })
              }
              placeholder="Kosongkan untuk pembayaran biasa"
            />
            <div className="transaction-form-actions">
              <Button type="submit">Simpan Pembayaran</Button>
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
      <section className="transaction-table-card">
        <header>
          <h2>Daftar Pembayaran</h2>
          <span>{data.payments.length} pembayaran</span>
        </header>
        <div className="transaction-table-scroll">
          <table>
            <thead>
              <tr>
                <th>ID / Ref</th>
                <th>Customer</th>
                <th>Metode</th>
                <th>Nominal</th>
                <th>Status</th>
                <th>Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map((row) => (
                <tr key={row.payment_id}>
                  <td>
                    <strong>#{row.payment_id}</strong>
                    <span>{row.nomorator}</span>
                  </td>
                  <td>{row.customer_name}</td>
                  <td>{row.payment_method}</td>
                  <td>{row.nominal}</td>
                  <td>{row.status}</td>
                  <td>{row.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
