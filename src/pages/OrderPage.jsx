import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import DataPreview from '../components/DataPreview/DataPreview'
import PageHeader from '../components/PageHeader/PageHeader'
import './OrderPage.css'

export default function OrderPage() {
  const [searchParams] = useSearchParams()
  const [result, setResult] = useState({
    storeId: '',
    orderId: '',
    data: null,
    error: '',
  })
  const storeId = searchParams.get('store_id')
  const orderId = searchParams.get('id')
  const current =
    result.storeId === storeId && result.orderId === orderId
  const data = current ? result.data : null
  const error =
    !storeId || !orderId
      ? 'Parameter store_id dan id diperlukan.'
      : current
        ? result.error
        : ''

  useEffect(() => {
    let active = true

    if (!storeId || !orderId) {
      return () => {
        active = false
      }
    }

    api
      .get(`/stores/${storeId}/orders/${orderId}/overview`)
      .then((response) => {
        if (active) {
          setResult({ storeId, orderId, data: response, error: '' })
        }
      })
      .catch((cause) => {
        if (active) {
          setResult({
            storeId,
            orderId,
            data: null,
            error: cause.message,
          })
        }
      })

    return () => {
      active = false
    }
  }, [storeId, orderId])

  return (
    <div>
      <PageHeader
        title="Detail Pesanan"
        description="Ringkasan order, pembayaran, dan data toko."
      />
      {error ? <p className="page-error" role="alert">{error}</p> : null}
      {!data && !error ? <p className="page-loading">Memuat detail pesanan...</p> : null}
      {data ? <DataPreview data={data} /> : null}
    </div>
  )
}
