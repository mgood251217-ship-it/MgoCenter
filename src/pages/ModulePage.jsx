import { useEffect, useState } from 'react'
import { api } from '../api/client'
import PageHeader from '../components/PageHeader/PageHeader'
import './ModulePage.css'

export default function ModulePage({ title, description, endpoint }) {
  const [result, setResult] = useState({ endpoint: '', data: null, error: '' })
  const current = result.endpoint === endpoint
  const data = current ? result.data : null
  const error = current ? result.error : ''

  useEffect(() => {
    let active = true

    if (!endpoint) return () => {
      active = false
    }

    api
      .get(endpoint)
      .then((response) => {
        if (active) setResult({ endpoint, data: response, error: '' })
      })
      .catch((cause) => {
        if (active) setResult({ endpoint, data: null, error: cause.message })
      })

    return () => {
      active = false
    }
  }, [endpoint])

  return (
    <div>
      <PageHeader title={title} description={description} />
      {!endpoint ? (
        <section className="module-card">
          <h2>Modul siap dipindahkan</h2>
          <p>
            Tampilan dan aksi modul ini mengikuti Center lama. Endpoint API
            spesifiknya akan ditambahkan pada migrasi modul berikutnya.
          </p>
        </section>
      ) : (
        <section className="module-card">
          {error ? <p className="page-error" role="alert">{error}</p> : null}
          {!data && !error ? <p className="page-loading">Memuat data...</p> : null}
          {data ? (
            <>
              <h2>Data API</h2>
              <pre>{JSON.stringify(data, null, 2)}</pre>
            </>
          ) : null}
        </section>
      )}
    </div>
  )
}
