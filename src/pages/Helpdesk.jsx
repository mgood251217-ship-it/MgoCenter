import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Helpdesk.css";

const statuses = [
    { value: "SENT", label: "Sent" },
    { value: "OPEN", label: "Open" },
    { value: "PROCESS", label: "Process" },
    { value: "REJECT", label: "Reject" },
    { value: "ACCEPT", label: "Accept" },
    { value: "FINISHED", label: "Finished" },
];
function dateLabel(value) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
}

function normalizedStatus(value) {
    const status = String(value || "SENT").toUpperCase();
    return statuses.some((item) => item.value === status) ? status : "SENT";
}

export default function Helpdesk() {
    const [tickets, setTickets] = useState([]);
    const [answerTicket, setAnswerTicket] = useState(null);
    const [statusTicket, setStatusTicket] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const answerForm = useForm({ defaultValues: { answer: "" } });
    const statusForm = useForm({ defaultValues: { status: "SENT" } });

    const loadTickets = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setTickets(await api.get("/helpdesk"));
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadTickets();
    }, [loadTickets]);

    async function saveAnswer(values) {
        if (!answerTicket || busy) return;
        setBusy(true);
        setError("");
        try {
            await api.post(`/helpdesk/${answerTicket.id}/answer`, values);
            setMessage("Jawaban tiket berhasil diperbarui.");
            setAnswerTicket(null);
            await loadTickets();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setBusy(false);
        }
    }

    async function saveStatus(values) {
        if (!statusTicket || busy) return;
        setBusy(true);
        setError("");
        try {
            await api.post(`/helpdesk/${statusTicket.id}/status`, values);
            setMessage("Status tiket berhasil diperbarui.");
            setStatusTicket(null);
            await loadTickets();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setBusy(false);
        }
    }

    const countFor = (status) =>
        tickets.filter((ticket) => normalizedStatus(ticket.status) === status)
            .length;

    return (
        <div className="helpdesk-page">
            <PageHeader
                title="Help Desk"
                description="Daftar laporan dan permintaan bantuan dari pengguna."
            />
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}

            <section className="helpdesk-summary">
                <article>
                    <span>Total Ticket</span>
                    <strong>{tickets.length}</strong>
                </article>
                {statuses
                    .filter((item) =>
                        ["SENT", "OPEN", "PROCESS", "FINISHED"].includes(
                            item.value,
                        ),
                    )
                    .map((item) => (
                        <article
                            key={item.value}
                            className={`helpdesk-summary-${item.value.toLowerCase()}`}
                        >
                            <span>{item.label}</span>
                            <strong>{countFor(item.value)}</strong>
                        </article>
                    ))}
            </section>

            <section className="helpdesk-table-card">
                <div className="helpdesk-table-scroll">
                    <Table className="helpdesk-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Pengguna</th>
                                <th>Kategori</th>
                                <th>Subjek</th>
                                <th>Detail</th>
                                <th>Jawaban</th>
                                <th>Lampiran</th>
                                <th>Status</th>
                                <th>Waktu</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tickets.length ? (
                                tickets.map((ticket) => {
                                    const status = normalizedStatus(
                                        ticket.status,
                                    );
                                    const answer = String(ticket.answer || "");
                                    const picture = ticket.picture_url || "";
                                    return (
                                        <tr key={ticket.id}>
                                            <td>#{ticket.id}</td>
                                            <td>
                                                <strong>
                                                    {ticket.user_name ||
                                                        "Unknown"}
                                                </strong>
                                                <small>
                                                    {ticket.store_name ||
                                                        "Tanpa Toko"}
                                                </small>
                                                <small>
                                                    {ticket.username || "-"}
                                                </small>
                                            </td>
                                            <td>
                                                <span className="helpdesk-category">
                                                    {String(
                                                        ticket.category || "-",
                                                    ).toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="helpdesk-subject">
                                                {ticket.subject || "-"}
                                            </td>
                                            <td className="helpdesk-detail">
                                                {ticket.detail || "-"}
                                            </td>
                                            <td className="helpdesk-answer">
                                                <div>
                                                    {answer || (
                                                        <span className="helpdesk-muted">
                                                            Belum dijawab
                                                        </span>
                                                    )}
                                                </div>
                                                <Button
                                                    variant="secondary"
                                                    onClick={() => {
                                                        setError("");
                                                        answerForm.reset({
                                                            answer,
                                                        });
                                                        setAnswerTicket(ticket);
                                                    }}
                                                >
                                                    <Icon
                                                        name={
                                                            answer.trim()
                                                                ? "edit"
                                                                : "plus"
                                                        }
                                                    />
                                                    {answer.trim()
                                                        ? "Edit Jawaban"
                                                        : "Tambah Jawaban"}
                                                </Button>
                                            </td>
                                            <td>
                                                {picture ? (
                                                    <a
                                                        className="helpdesk-attachment"
                                                        href={picture}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <img
                                                            src={picture}
                                                            alt="Lampiran tiket"
                                                            loading="lazy"
                                                        />
                                                    </a>
                                                ) : (
                                                    <span className="helpdesk-muted">
                                                        -
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span
                                                    className={`helpdesk-status is-${status.toLowerCase()}`}
                                                >
                                                    {statuses.find(
                                                        (item) =>
                                                            item.value ===
                                                            status,
                                                    )?.label || status}
                                                </span>
                                                <Button
                                                    className="helpdesk-status-button"
                                                    variant="warning"
                                                    onClick={() => {
                                                        setError("");
                                                        statusForm.reset({
                                                            status,
                                                        });
                                                        setStatusTicket(ticket);
                                                    }}
                                                >
                                                    <Icon name="edit" />
                                                    Ubah Status
                                                </Button>
                                            </td>
                                            <td>
                                                {dateLabel(ticket.datetime)}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td className="helpdesk-empty" colSpan="9">
                                        {loading
                                            ? "Memuat tiket..."
                                            : "Belum ada tiket."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </section>

            {answerTicket ? (
                <Modal
                    title={`Jawaban Tiket #${answerTicket.id}`}
                    size="small"
                    onClose={() => setAnswerTicket(null)}
                    closeDisabled={busy}
                >
                    <form
                        className="helpdesk-modal-form"
                        onSubmit={answerForm.handleSubmit(saveAnswer)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <label htmlFor="helpdesk-answer">Jawaban</label>
                        <textarea
                            id="helpdesk-answer"
                            rows="6"
                            {...answerForm.register("answer")}
                            placeholder="Tulis jawaban untuk tiket ini..."
                        />
                        <div className="helpdesk-modal-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setAnswerTicket(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={busy}
                            >
                                <Icon name="save" />
                                Simpan Jawaban
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {statusTicket ? (
                <Modal
                    title={`Status Tiket #${statusTicket.id}`}
                    size="small"
                    onClose={() => setStatusTicket(null)}
                    closeDisabled={busy}
                >
                    <form
                        className="helpdesk-modal-form"
                        onSubmit={statusForm.handleSubmit(saveStatus)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <label htmlFor="helpdesk-status">Pilih status</label>
                        <select
                            id="helpdesk-status"
                            {...statusForm.register("status")}
                        >
                            {statuses.map((item) => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                        <div className="helpdesk-modal-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setStatusTicket(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={busy}
                            >
                                <Icon name="save" />
                                Simpan Status
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
        </div>
    );
}
