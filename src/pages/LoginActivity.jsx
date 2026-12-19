import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./LoginActivity.css";

function localToday() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
}

function dateLabel(value) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

const sources = { WEB: "Web", DESKTOP: "Desktop", MOBILE: "Mobile" };

export default function LoginActivity() {
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState({
        stores: [],
        rows: [],
        store: 0,
        source: "",
        start: "",
        end: "",
        page: 1,
        total: 0,
        totalPages: 1,
    });
    const { register, handleSubmit, reset } = useForm({
        defaultValues: {
            store_id: params.get("store_id") || "0",
            source: params.get("source") || "",
            start_date: params.get("start_date") || localToday(),
            end_date: params.get("end_date") || localToday(),
        },
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const query = params.toString();

    async function load(nextQuery = query) {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/login-activity${nextQuery ? `?${nextQuery}` : ""}`,
            );
            setData(result);
            const next = new URLSearchParams(nextQuery);
            if (!next.get("store_id"))
                next.set("store_id", String(result.store || 0));
            if (!next.get("source") && result.source)
                next.set("source", result.source);
            if (!next.get("start_date") && result.start)
                next.set("start_date", result.start);
            if (!next.get("end_date") && result.end)
                next.set("end_date", result.end);
            if (next.toString() !== nextQuery)
                setParams(next, { replace: true });
            reset({
                store_id: String(result.store || 0),
                source: result.source || "",
                start_date: result.start || localToday(),
                end_date: result.end || localToday(),
            });
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load(query);
    }, [query]);

    function submitFilters(values) {
        setParams({ ...values, page: "1" });
    }

    function changePage(page) {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set("page", String(page));
            return next;
        });
    }

    return (
        <div className="login-activity-page">
            <PageHeader
                title="Aktivitas Login"
                description="Pantau riwayat login pengguna dan administrator."
            />
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <form
                className="login-activity-filter"
                onSubmit={handleSubmit(submitFilters)}
            >
                <div className="login-activity-field login-activity-store">
                    <label htmlFor="login-activity-store">Toko</label>
                    <select id="login-activity-store" {...register("store_id")}>
                        <option value="0">Semua toko</option>
                        {data.stores.map((store) => (
                            <option key={store.store_id} value={store.store_id}>
                                {store.name}
                                {store.branch ? ` - ${store.branch}` : ""}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="login-activity-field">
                    <label htmlFor="login-activity-start">Dari tanggal</label>
                    <input
                        id="login-activity-start"
                        type="date"
                        {...register("start_date", { required: true })}
                    />
                </div>
                <div className="login-activity-field">
                    <label htmlFor="login-activity-end">Sampai tanggal</label>
                    <input
                        id="login-activity-end"
                        type="date"
                        {...register("end_date", { required: true })}
                    />
                </div>
                <div className="login-activity-field login-activity-source">
                    <label htmlFor="login-activity-source">Sumber login</label>
                    <select id="login-activity-source" {...register("source")}>
                        <option value="">Semua sumber</option>
                        {Object.entries(sources).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </div>
                <Button type="submit" loading={loading}>
                    <Icon name="search" />
                    Tampilkan
                </Button>
            </form>

            <p className="login-activity-total">
                {Number(data.total || 0).toLocaleString("id-ID")} login
                berhasil, diurutkan dari yang terbaru.
            </p>
            <section className="login-activity-table-card">
                <div className="login-activity-scroll">
                    <Table className="login-activity-table">
                        <thead>
                            <tr>
                                <th>Waktu</th>
                                <th>User</th>
                                <th>Toko</th>
                                <th>Sumber</th>
                                <th>Alamat IP</th>
                                <th>Administrator melalui Center</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.rows.length ? (
                                data.rows.map((row, index) => (
                                    <tr
                                        key={`${row.user_id}-${row.date}-${index}`}
                                    >
                                        <td>{dateLabel(row.date)}</td>
                                        <td>
                                            <strong>
                                                {row.user_name ||
                                                    "User dihapus"}
                                            </strong>
                                            <small>
                                                {row.username || ""} (#
                                                {row.user_id})
                                            </small>
                                        </td>
                                        <td>
                                            {row.store_id == null ? (
                                                "Belum tercatat"
                                            ) : (
                                                <>
                                                    {row.store_name ||
                                                        "Toko dihapus"}
                                                    {row.branch
                                                        ? ` - ${row.branch}`
                                                        : ""}
                                                    <small>
                                                        (#{row.store_id})
                                                    </small>
                                                </>
                                            )}
                                        </td>
                                        <td>
                                            <span className="login-activity-source-badge">
                                                {sources[row.source] ||
                                                    "Belum tercatat"}
                                            </span>
                                        </td>
                                        <td className="login-activity-address">
                                            {row.address || "-"}
                                        </td>
                                        <td>
                                            {row.administrator_id == null
                                                ? "-"
                                                : `${row.administrator_name || "Akun dihapus"} (#${row.administrator_id})`}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td
                                        className="login-activity-empty"
                                        colSpan="6"
                                    >
                                        {loading
                                            ? "Memuat aktivitas login..."
                                            : "Tidak ada aktivitas login yang sesuai."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </section>

            {Number(data.totalPages) > 1 ? (
                <nav
                    className="login-activity-pagination"
                    aria-label="Halaman aktivitas login"
                >
                    <Button
                        variant="secondary"
                        disabled={Number(data.page) <= 1 || loading}
                        onClick={() => changePage(Number(data.page) - 1)}
                    >
                        <Icon name="arrow-left" />
                        Sebelumnya
                    </Button>
                    <span>
                        Halaman {data.page} dari {data.totalPages}
                    </span>
                    <Button
                        variant="secondary"
                        disabled={
                            Number(data.page) >= Number(data.totalPages) ||
                            loading
                        }
                        onClick={() => changePage(Number(data.page) + 1)}
                    >
                        Berikutnya
                        <Icon name="arrow-right" />
                    </Button>
                </nav>
            ) : null}
        </div>
    );
}
