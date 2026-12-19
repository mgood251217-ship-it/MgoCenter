import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Finance.css";

const initialFilters = { store_id: "", start_date: "", end_date: "" };

function queryString(filters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
        if (value !== "" && value !== null && value !== undefined)
            params.set(key, value);
    });
    return params.toString();
}

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function dateLabel(value) {
    if (!value) return "-";
    const raw = String(value).slice(0, 10);
    const [year, month, day] = raw.split("-");
    return year && month && day ? `${day}/${month}/${year}` : raw;
}

export default function Finance() {
    const [data, setData] = useState({
        stores: [],
        finances: [],
        expenditures: [],
        incomes: [],
        expenditure_categories: [],
        totals: {},
    });
    const [filters, setFilters] = useState(initialFilters);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const filterForm = useForm({ defaultValues: initialFilters });
    const editForm = useForm({
        defaultValues: {
            information: "",
            nominal: "",
            date: "",
            expenditure_category_id: "0",
            keterangan: "",
        },
    });
    const deleteForm = useForm({ defaultValues: { keterangan_hapus: "" } });

    const loadFinance = useCallback(
        async (nextFilters = filters) => {
            setLoading(true);
            setError("");
            try {
                const query = queryString(nextFilters);
                const result = await api.get(
                    `/finance${query ? `?${query}` : ""}`,
                );
                setData(result);
                const next = {
                    store_id: result.current_store_id || "",
                    start_date: result.startDate || "",
                    end_date: result.endDate || "",
                };
                setFilters(next);
                filterForm.reset(next);
            } catch (cause) {
                setError(cause.message);
            } finally {
                setLoading(false);
            }
        },
        [filters, filterForm],
    );

    useEffect(() => {
        loadFinance(initialFilters);
        // Load the initial report once when opening the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function openEdit(type, row) {
        setError("");
        setEditing({ type, row });
        editForm.reset({
            information: row.information || "",
            nominal: row.nominal ?? "",
            date: String(row.date || "").slice(0, 10),
            expenditure_category_id: String(row.expenditure_category_id ?? 0),
            keterangan: "",
        });
    }

    async function handleEdit(values) {
        if (!editing) return;
        setBusy(true);
        setError("");
        try {
            const { type, row } = editing;
            const path = type === "expenditure" ? "expenditures" : "income";
            await api.post(
                `/stores/${row.store_id}/${path}/${row[type === "expenditure" ? "expenditure_id" : "income_id"]}/update`,
                {
                    ...values,
                    expenditure_category_id: Number(
                        values.expenditure_category_id,
                    ),
                },
            );
            setEditing(null);
            setMessage(
                `${type === "expenditure" ? "Pengeluaran" : "Pemasukan"} berhasil diubah.`,
            );
            await loadFinance(filters);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDelete(values) {
        if (!deleting || !values.keterangan_hapus.trim()) return;
        setBusy(true);
        setError("");
        try {
            const { type, row } = deleting;
            const path = type === "expenditure" ? "expenditures" : "income";
            const id =
                row[type === "expenditure" ? "expenditure_id" : "income_id"];
            await api.post(`/stores/${row.store_id}/${path}/${id}/delete`, {
                keterangan_hapus: values.keterangan_hapus.trim(),
            });
            setDeleting(null);
            deleteForm.reset({ keterangan_hapus: "" });
            setMessage(
                `${type === "expenditure" ? "Pengeluaran" : "Pemasukan"} berhasil dihapus.`,
            );
            await loadFinance(filters);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setBusy(false);
        }
    }

    const totals = data.totals || {};
    const summary = [
        ["Total Omset", totals.omset],
        ["Total Cash", totals.cash],
        ["Total Omset Offline", totals.offline],
        ["Total Omset Online", totals.online],
        ["Total Saldo", totals.saldo],
        ["Total Transfer", totals.transfer],
        ["Total Pengeluaran", totals.expenditure],
    ];

    return (
        <div className="finance-page">
            <PageHeader
                title="Keuangan (Finance)"
                description="Ringkasan omset, saldo, transfer, pemasukan, dan pengeluaran."
            />
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}
            {error && !editing && !deleting ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <form
                className="finance-filter-card"
                onSubmit={filterForm.handleSubmit((values) => {
                    setMessage("");
                    loadFinance(values);
                })}
            >
                <div className="finance-filter-field finance-store-field">
                    <label htmlFor="finance-store">Pilih Toko</label>
                    <select
                        id="finance-store"
                        {...filterForm.register("store_id")}
                    >
                        <option value="">-- Semua Toko (Global) --</option>
                        {data.stores.map((store) => (
                            <option key={store.store_id} value={store.store_id}>
                                {store.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="finance-filter-field">
                    <label htmlFor="finance-start">Dari Tanggal</label>
                    <input
                        id="finance-start"
                        type="date"
                        {...filterForm.register("start_date")}
                    />
                </div>
                <div className="finance-filter-field">
                    <label htmlFor="finance-end">Sampai Tanggal</label>
                    <input
                        id="finance-end"
                        type="date"
                        {...filterForm.register("end_date")}
                    />
                </div>
                <Button type="submit" loading={loading}>
                    <Icon name="search" />
                    Terapkan
                </Button>
            </form>

            <section className="finance-stats-grid">
                {summary.map(([label, value]) => (
                    <article className="finance-stat-card" key={label}>
                        <h2>{label}</h2>
                        <strong>{rupiah(value)}</strong>
                    </article>
                ))}
            </section>

            <section className="finance-section finance-summary-section">
                <h2>Riwayat Rekap Harian</h2>
                <div className="finance-table-scroll">
                    <Table className="finance-table">
                        <thead>
                            <tr>
                                <th>No.</th>
                                <th>Tanggal</th>
                                <th>Nama Toko</th>
                                <th>Total Omset</th>
                                <th>Cash</th>
                                <th>Omset Offline</th>
                                <th>Omset Online</th>
                                <th>Saldo</th>
                                <th>Transfer</th>
                                <th>Pengeluaran</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.finances.length ? (
                                data.finances.map((row, index) => (
                                    <tr key={`${row.store_id}-${row.date}`}>
                                        <td>{index + 1}</td>
                                        <td>{dateLabel(row.date)}</td>
                                        <td>
                                            <strong>{row.store_name}</strong>
                                        </td>
                                        <td>{rupiah(row.total_omset)}</td>
                                        <td>{rupiah(row.cash)}</td>
                                        <td>{rupiah(row.omset_offline)}</td>
                                        <td>{rupiah(row.omset_online)}</td>
                                        <td>{rupiah(row.saldo)}</td>
                                        <td>{rupiah(row.transfer)}</td>
                                        <td className="finance-negative">
                                            {rupiah(row.expenditure)}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td className="finance-empty" colSpan="10">
                                        {loading
                                            ? "Memuat rekap..."
                                            : "Tidak ada data keuangan ditemukan."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </section>

            <div className="finance-ledger-grid">
                <section className="finance-section">
                    <h2>
                        <Icon name="arrow-down" />
                        Pengeluaran (Expenditure)
                    </h2>
                    <div className="finance-table-scroll">
                        <Table className="finance-table">
                            <thead>
                                <tr>
                                    <th>Toko</th>
                                    <th>Kategori</th>
                                    <th>Keterangan</th>
                                    <th>Nominal</th>
                                    <th>Tanggal</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.expenditures.length ? (
                                    data.expenditures.map((row) => (
                                        <tr key={row.expenditure_id}>
                                            <td>
                                                <strong>
                                                    {row.store_name}
                                                </strong>
                                            </td>
                                            <td>
                                                {row.expenditure_category_name ||
                                                    "-"}
                                            </td>
                                            <td className="finance-information">
                                                {row.information || "-"}
                                            </td>
                                            <td className="finance-negative">
                                                {rupiah(row.nominal)}
                                            </td>
                                            <td>{dateLabel(row.date)}</td>
                                            <td>
                                                <div className="finance-actions">
                                                    <Button
                                                        variant="info"
                                                        className="finance-icon-button"
                                                        onClick={() =>
                                                            openEdit(
                                                                "expenditure",
                                                                row,
                                                            )
                                                        }
                                                        title="Edit Pengeluaran"
                                                        aria-label="Edit Pengeluaran"
                                                    >
                                                        <Icon name="pen" />
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        className="finance-icon-button"
                                                        onClick={() => {
                                                            setDeleting({
                                                                type: "expenditure",
                                                                row,
                                                            });
                                                            deleteForm.reset({
                                                                keterangan_hapus:
                                                                    "",
                                                            });
                                                            setError("");
                                                        }}
                                                        title="Hapus Pengeluaran"
                                                        aria-label="Hapus Pengeluaran"
                                                    >
                                                        <Icon name="trash" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            className="finance-empty"
                                            colSpan="6"
                                        >
                                            {loading
                                                ? "Memuat pengeluaran..."
                                                : "Tidak ada pengeluaran ditemukan."}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </section>

                <section className="finance-section">
                    <h2>
                        <Icon name="arrow-up" />
                        Pemasukan (Income)
                    </h2>
                    <div className="finance-table-scroll">
                        <Table className="finance-table">
                            <thead>
                                <tr>
                                    <th>Toko</th>
                                    <th>Keterangan</th>
                                    <th>Nominal</th>
                                    <th>Tanggal</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.incomes.length ? (
                                    data.incomes.map((row) => (
                                        <tr key={row.income_id}>
                                            <td>
                                                <strong>
                                                    {row.store_name}
                                                </strong>
                                            </td>
                                            <td className="finance-information">
                                                {row.information || "-"}
                                            </td>
                                            <td className="finance-positive">
                                                {rupiah(row.nominal)}
                                            </td>
                                            <td>{dateLabel(row.date)}</td>
                                            <td>
                                                <div className="finance-actions">
                                                    <Button
                                                        variant="info"
                                                        className="finance-icon-button"
                                                        onClick={() =>
                                                            openEdit(
                                                                "income",
                                                                row,
                                                            )
                                                        }
                                                        title="Edit Pemasukan"
                                                        aria-label="Edit Pemasukan"
                                                    >
                                                        <Icon name="pen" />
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        className="finance-icon-button finance-delete-button"
                                                        onClick={() => {
                                                            setDeleting({
                                                                type: "income",
                                                                row,
                                                            });
                                                            deleteForm.reset({
                                                                keterangan_hapus:
                                                                    "",
                                                            });
                                                            setError("");
                                                        }}
                                                        title="Hapus Pemasukan"
                                                        aria-label="Hapus Pemasukan"
                                                    >
                                                        <Icon name="trash" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            className="finance-empty"
                                            colSpan="5"
                                        >
                                            {loading
                                                ? "Memuat pemasukan..."
                                                : "Tidak ada pemasukan ditemukan."}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </section>
            </div>

            {editing ? (
                <Modal
                    title={`Edit ${editing.type === "expenditure" ? "Pengeluaran" : "Pemasukan"}`}
                    size="small"
                    onClose={() => setEditing(null)}
                    closeDisabled={busy}
                >
                    <form
                        className="finance-modal-form"
                        onSubmit={editForm.handleSubmit(handleEdit)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        {editing.type === "expenditure" ? (
                            <>
                                <label htmlFor="finance-category">
                                    Kategori Pengeluaran
                                </label>
                                <select
                                    id="finance-category"
                                    {...editForm.register(
                                        "expenditure_category_id",
                                    )}
                                    required
                                >
                                    <option value="0">Lainnya</option>
                                    {data.expenditure_categories.map(
                                        (category) => (
                                            <option
                                                key={category.id}
                                                value={category.id}
                                            >
                                                {category.name}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </>
                        ) : null}
                        <label htmlFor="finance-information">
                            Info / Keterangan Transaksi
                        </label>
                        <input
                            id="finance-information"
                            {...editForm.register("information", {
                                required: true,
                            })}
                        />
                        <label htmlFor="finance-nominal">Nominal (Rp)</label>
                        <input
                            id="finance-nominal"
                            type="number"
                            step="0.01"
                            min="-9999999999999.99"
                            max="9999999999999.99"
                            {...editForm.register("nominal", {
                                required: true,
                            })}
                        />
                        <label htmlFor="finance-date">Tanggal</label>
                        <input
                            id="finance-date"
                            type="date"
                            {...editForm.register("date", { required: true })}
                        />
                        <label htmlFor="finance-change-note">
                            Alasan / Catatan Perubahan
                        </label>
                        <textarea
                            id="finance-change-note"
                            rows="2"
                            {...editForm.register("keterangan")}
                            placeholder="Tuliskan catatan kenapa data ini diubah..."
                        />
                        <div className="finance-modal-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={busy}
                            >
                                Simpan Perubahan
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setEditing(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {deleting ? (
                <Modal
                    title={`Hapus ${deleting.type === "expenditure" ? "Pengeluaran" : "Pemasukan"}?`}
                    size="small"
                    onClose={() => setDeleting(null)}
                    closeDisabled={busy}
                >
                    <form
                        className="finance-modal-form"
                        onSubmit={deleteForm.handleSubmit(handleDelete)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <p>
                            Masukkan alasan atau keterangan penghapusan data
                            ini.
                        </p>
                        <label htmlFor="finance-delete-reason">
                            Alasan / Keterangan Hapus
                        </label>
                        <textarea
                            id="finance-delete-reason"
                            rows="3"
                            {...deleteForm.register("keterangan_hapus", {
                                required: true,
                            })}
                            placeholder="Keterangan..."
                        />
                        <div className="finance-modal-actions">
                            <Button
                                type="submit"
                                variant="danger"
                                loading={busy}
                            >
                                Hapus Data
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setDeleting(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
        </div>
    );
}
