import { useEffect, useState } from 'react'
import { api } from '../api/client'
import PageHeader from '../components/PageHeader/PageHeader'
import StatCard from '../components/StatCard/StatCard'
import './Dashboard.css'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .dashboard()
      .then((result) => {
        if (active) setData(result)
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div>
      <PageHeader
        title="Dashboard Overview"
        description="Ringkasan operasional MGO Center."
      />
      {error ? <p className="page-error" role="alert">{error}</p> : null}
      {!data && !error ? <p className="page-loading">Memuat dashboard...</p> : null}
      {data ? (
        <>
          <section className="stats-grid" aria-label="Ringkasan">
            <StatCard label="Total Cabang" value={data.totalCabang} tone="blue" />
            <StatCard label="Total User" value={data.totalUsers} tone="green" />
            <StatCard label="Total Order" value={data.totalOrders} tone="orange" />
            <StatCard
              label="Total Transaksi"
              value={data.totalTransaksiFormatted}
              tone="red"
            />
          </section>
          <section className="location-card">
            <header>
              <h2>Sebaran Lokasi</h2>
              <span>{data.locations?.length || 0} lokasi</span>
            </header>
            {data.locations?.length ? (
              <div className="location-list">
                {data.locations.map((location, index) => (
                  <article key={`${location.name}-${index}`}>
                    <strong>{location.name}</strong>
                    <span>
                      {location.latitude}, {location.longitude}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <p className="empty-state">Belum ada lokasi toko.</p>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
