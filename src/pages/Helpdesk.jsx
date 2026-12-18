import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import Button from '../components/Button/Button'
import Icon from '../components/Icon/Icon'
import Modal from '../components/Modal/Modal'
import PageHeader from '../components/PageHeader/PageHeader'
import './Helpdesk.css'

const statuses = [
  { value: 'SENT', label: 'Sent' },
  { value: 'OPEN', label: 'Open' },
  { value: 'PROCESS', label: 'Process' },
  { value: 'REJECT', label: 'Reject' },
  { value: 'ACCEPT', label: 'Accept' },
  { value: 'FINISHED', label: 'Finished' },
]
const uploadBase = (import.meta.env.VITE_UPLOAD_URL || 'https://mgood.my.id/uploads').replace(/\/+$/, '')

function dateLabel(value) {
  if (!value) return '-'
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function normalizedStatus(value) {
  const status = String(value || 'SENT').toUpperCase()
  return statuses.some((item) => item.value === status) ? status : 'SENT'
}

export default function Helpdesk() {
  const [tickets, setTickets] = useState([])
  const [answers, setAnswers] = useState({})
  const [statusForm, setStatusForm] = useState({ ticket: null, value: 'SENT' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setTickets(await api.get('/helpdesk'))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadTickets() }, [loadTickets])

  async function saveAnswer(event) {
    event.preventDefault()
    if (!answers.ticket || busy) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/helpdesk/${answers.ticket.id}/answer`, { answer: answers.value })
      setMessage('Jawaban tiket berhasil diperbarui.')
      setAnswers({})
      await loadTickets()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveStatus(event) {
    event.preventDefault()
    if (!statusForm.ticket || busy) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/helpdesk/${statusForm.ticket.id}/status`, { status: statusForm.value })
      setMessage('Status tiket berhasil diperbarui.')
      setStatusForm({ ticket: null, value: 'SENT' })
      await loadTickets()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  const countFor = (status) => tickets.filter((ticket) => normalizedStatus(ticket.status) === status).length

  return <div className="helpdesk-page">
    <PageHeader title="Help Desk" description="Daftar laporan dan permintaan bantuan dari pengguna." />
    {error ? <p className="page-error" role="alert">{error}</p> : null}
    {message ? <p className="page-success" role="status">{message}</p> : null}

    <section className="helpdesk-summary">
      <article><span>Total Ticket</span><strong>{tickets.length}</strong></article>
      {statuses.filter((item) => ['SENT', 'OPEN', 'PROCESS', 'FINISHED'].includes(item.value)).map((item) => <article key={item.value} className={`helpdesk-summary-${item.value.toLowerCase()}`}><span>{item.label}</span><strong>{countFor(item.value)}</strong></article>)}
    </section>

    <section className="helpdesk-table-card"><div className="helpdesk-table-scroll"><table className="helpdesk-table">
      <thead><tr><th>ID</th><th>Pengguna</th><th>Kategori</th><th>Subjek</th><th>Detail</th><th>Jawaban</th><th>Lampiran</th><th>Status</th><th>Waktu</th></tr></thead>
      <tbody>{tickets.length ? tickets.map((ticket) => {
        const status = normalizedStatus(ticket.status)
        const answer = String(ticket.answer || '')
        const picture = ticket.picture && ticket.picture !== '0' ? `${uploadBase}/image/help_center/${encodeURIComponent(ticket.picture)}` : ''
        return <tr key={ticket.id}>
          <td>#{ticket.id}</td>
          <td><strong>{ticket.user_name || 'Unknown'}</strong><small>{ticket.store_name || 'Tanpa Toko'}</small><small>{ticket.username || '-'}</small></td>
          <td><span className="helpdesk-category">{String(ticket.category || '-').toUpperCase()}</span></td>
          <td className="helpdesk-subject">{ticket.subject || '-'}</td>
          <td className="helpdesk-detail">{ticket.detail || '-'}</td>
          <td className="helpdesk-answer"><div>{answer || <span className="helpdesk-muted">Belum dijawab</span>}</div><Button variant="secondary" onClick={() => { setError(''); setAnswers({ ticket, value: answer }) }}><Icon name={answer.trim() ? 'edit' : 'plus'} />{answer.trim() ? 'Edit Jawaban' : 'Tambah Jawaban'}</Button></td>
          <td>{picture ? <a className="helpdesk-attachment" href={picture} target="_blank" rel="noreferrer"><img src={picture} alt="Lampiran tiket" loading="lazy" /></a> : <span className="helpdesk-muted">-</span>}</td>
          <td><span className={`helpdesk-status is-${status.toLowerCase()}`}>{statuses.find((item) => item.value === status)?.label || status}</span><Button className="helpdesk-status-button" variant="secondary" onClick={() => { setError(''); setStatusForm({ ticket, value: status }) }}><Icon name="edit" />Ubah Status</Button></td>
          <td>{dateLabel(ticket.datetime)}</td>
        </tr>
      }) : <tr><td className="helpdesk-empty" colSpan="9">{loading ? 'Memuat tiket...' : 'Belum ada tiket.'}</td></tr>}</tbody>
    </table></div></section>

    {answers.ticket ? <Modal title={`Jawaban Tiket #${answers.ticket.id}`} size="small" onClose={() => setAnswers({})} closeDisabled={busy}>
      <form className="helpdesk-modal-form" onSubmit={saveAnswer}>
        {error ? <p className="page-error" role="alert">{error}</p> : null}
        <label htmlFor="helpdesk-answer">Jawaban</label>
        <textarea id="helpdesk-answer" rows="6" value={answers.value} onChange={(event) => setAnswers((current) => ({ ...current, value: event.target.value }))} placeholder="Tulis jawaban untuk tiket ini..." />
        <div className="helpdesk-modal-actions"><Button type="button" variant="secondary" disabled={busy} onClick={() => setAnswers({})}>Batal</Button><Button type="submit" loading={busy}><Icon name="save" />Simpan Jawaban</Button></div>
      </form>
    </Modal> : null}

    {statusForm.ticket ? <Modal title={`Status Tiket #${statusForm.ticket.id}`} size="small" onClose={() => setStatusForm({ ticket: null, value: 'SENT' })} closeDisabled={busy}>
      <form className="helpdesk-modal-form" onSubmit={saveStatus}>
        {error ? <p className="page-error" role="alert">{error}</p> : null}
        <label htmlFor="helpdesk-status">Pilih status</label>
        <select id="helpdesk-status" value={statusForm.value} onChange={(event) => setStatusForm((current) => ({ ...current, value: event.target.value }))}>{statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
        <div className="helpdesk-modal-actions"><Button type="button" variant="secondary" disabled={busy} onClick={() => setStatusForm({ ticket: null, value: 'SENT' })}>Batal</Button><Button type="submit" loading={busy}><Icon name="save" />Simpan Status</Button></div>
      </form>
    </Modal> : null}
  </div>
}
