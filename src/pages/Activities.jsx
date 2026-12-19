import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Activities.css";

function localToday() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
}

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function activityDate(value) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
}

function textValue(value, fallback = "-") {
    return value == null || value === "" ? fallback : String(value);
}

export default function Activities() {
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState({
        stores: [],
        rows: [],
        total: 0,
        page: 1,
        totalPages: 1,
        selectedArchive: null,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const { register, handleSubmit, reset } = useForm({
        defaultValues: {
            store_id: params.get("store_id") || "",
            start_date: params.get("start_date") || localToday(),
            end_date: params.get("end_date") || localToday(),
        },
    });
    const query = params.toString();

    async function load(nextQuery = query) {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/activities${nextQuery ? `?${nextQuery}` : ""}`,
            );
            setData(result);
            const next = new URLSearchParams(nextQuery);
            if (!next.get("store_id") && result.store)
                next.set("store_id", String(result.store));
            if (!next.get("start_date") && result.start)
                next.set("start_date", result.start);
            if (!next.get("end_date") && result.end)
                next.set("end_date", result.end);
            if (next.toString() !== nextQuery)
                setParams(next, { replace: true });
            reset({
                store_id: String(result.store || ""),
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

    function pageUrl(page) {
        const next = new URLSearchParams(params);
        next.set("page", String(page));
        return `/activities?${next.toString()}`;
    }

    const activities = data.rows.filter((row) => row.type === "activity");
    const archives = data.rows.filter((row) => row.type === "archive");
    const selectedArchive =
        data.selectedArchive &&
        !archives.some(
            (row) =>
                Number(row.order_id) === Number(data.selectedArchive.order_id),
        )
            ? {
                  ...data.selectedArchive,
                  event_date: data.selectedArchive.deleted_at,
              }
            : null;
    const displayedArchives = selectedArchive
        ? [selectedArchive, ...archives]
        : archives;

    return (
        <div className="activities-page">
            <PageHeader
                title="Aktivitas"
                description="Riwayat perubahan dan order yang dihapus pada toko."
            />
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <form
                className="activities-filter-card"
                onSubmit={handleSubmit(submitFilters)}
            >
                <div className="activities-filter-field activities-store-field">
                    <label htmlFor="activity-store">Toko</label>
                    <select
                        id="activity-store"
                        {...register("store_id")}
                        disabled={!data.stores.length}
                    >
                        {data.stores.length ? (
                            data.stores.map((store) => (
                                <option
                                    key={store.store_id}
                                    value={store.store_id}
                                >
                                    {store.name}
                                    {store.branch ? ` - ${store.branch}` : ""}
                                </option>
                            ))
                        ) : (
                            <option value="">Tidak ada toko</option>
                        )}
                    </select>
                </div>
                <div className="activities-filter-field">
                    <label htmlFor="activity-start">Dari tanggal</label>
                    <input
                        id="activity-start"
                        type="date"
                        {...register("start_date", { required: true })}
                    />
                </div>
                <div className="activities-filter-field">
                    <label htmlFor="activity-end">Sampai tanggal</label>
                    <input
                        id="activity-end"
                        type="date"
                        {...register("end_date", { required: true })}
                    />
                </div>
                <Button type="submit" loading={loading}>
                    <Icon name="search" />
                    Tampilkan
                </Button>
            </form>

            <p className="activities-total">
                {Number(data.total || 0).toLocaleString("id-ID")} aktivitas dan
                arsip order, diurutkan dari yang terbaru.
            </p>
            <section className="activities-section">
                <h2>Aktivitas</h2>
                <div className="activities-table-scroll">
                    <Table className="activities-table">
                        <thead>
                            <tr>
                                <th>Waktu</th>
                                <th>Judul</th>
                                <th>Pesan</th>
                                <th>Keterangan</th>
                                <th>Administrator</th>
                                <th>Order</th>
                                <th>Tanggal Order</th>
                            </tr>
                        </thead>
                        <tbody>
                            {activities.length ? (
                                activities.map((row) => (
                                    <tr key={`activity-${row.activity_id}`}>
                                        <td>{activityDate(row.event_date)}</td>
                                        <td>{textValue(row.title)}</td>
                                        <td className="activities-long-text">
                                            {textValue(row.message)}
                                        </td>
                                        <td className="activities-long-text">
                                            {textValue(row.information)}
                                        </td>
                                        <td>
                                            {row.administrator_name ||
                                                (row.administrator_id
                                                    ? `Akun dihapus (#${row.administrator_id})`
                                                    : "-")}
                                        </td>
                                        <td>
                                            {row.live_order_id ? (
                                                <Link
                                                    to={`/order?store_id=${encodeURIComponent(data.store)}&id=${encodeURIComponent(row.live_order_id)}`}
                                                >
                                                    #{row.order_id}
                                                </Link>
                                            ) : row.archived_order_id ? (
                                                <Link
                                                    to={
                                                        pageUrl(data.page) +
                                                        `&archive_order_id=${row.archived_order_id}#archive-order-${row.archived_order_id}`
                                                    }
                                                >
                                                    #{row.order_id} (arsip)
                                                </Link>
                                            ) : row.order_id ? (
                                                `#${row.order_id} (tidak tersedia)`
                                            ) : (
                                                "-"
                                            )}
                                        </td>
                                        <td>{activityDate(row.order_date)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td
                                        className="activities-empty"
                                        colSpan="7"
                                    >
                                        {loading
                                            ? "Memuat aktivitas..."
                                            : "Tidak ada aktivitas pada halaman ini."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </section>

            <section className="activities-archives">
                <h2>Arsip Order Dihapus</h2>
                {displayedArchives.length ? (
                    displayedArchives.map((row) => (
                        <article
                            className="activities-archive-card"
                            id={`archive-order-${row.order_id}`}
                            key={`archive-${row.order_id}`}
                        >
                            <div className="activities-archive-heading">
                                <strong>Order Dihapus</strong>
                                <time>
                                    {activityDate(
                                        row.event_date || row.deleted_at,
                                    )}
                                </time>
                            </div>
                            <div className="activities-archive-summary">
                                <div>
                                    <strong>
                                        Order #{row.order_id} · Nota{" "}
                                        {textValue(row.nomorator)}
                                    </strong>
                                    <span>{textValue(row.customer_name)}</span>
                                    <small>
                                        Tanggal order: {activityDate(row.date)}
                                    </small>
                                </div>
                                <div>
                                    <strong>{rupiah(row.total)}</strong>
                                    <small>
                                        Dihapus oleh:{" "}
                                        {row.deleted_by_name ||
                                            (row.deleted_by
                                                ? `Akun dihapus (#${row.deleted_by})`
                                                : "-")}
                                    </small>
                                </div>
                            </div>
                            {row.items?.length ? (
                                <div className="activities-table-scroll">
                                    <Table className="activities-table activities-items-table">
                                        <thead>
                                            <tr>
                                                <th>Produk</th>
                                                <th>Finishing</th>
                                                <th>Ukuran</th>
                                                <th>Qty</th>
                                                <th>Harga</th>
                                                <th>Jumlah</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {row.items.map((item, index) => (
                                                <tr
                                                    key={`${row.order_id}-${item.order_item_id || index}`}
                                                >
                                                    <td>
                                                        <strong>
                                                            {textValue(
                                                                item.judul ||
                                                                    item.product_name,
                                                            )}
                                                        </strong>
                                                        {item.variant ? (
                                                            <small>
                                                                Varian:{" "}
                                                                {
                                                                    item.variant
                                                                        .label
                                                                }
                                                            </small>
                                                        ) : null}
                                                        {item.laser_material_name ? (
                                                            <small>
                                                                Bahan:{" "}
                                                                {
                                                                    item.laser_material_name
                                                                }
                                                            </small>
                                                        ) : null}
                                                        {item.product_id ? (
                                                            <small>
                                                                Produk #
                                                                {
                                                                    item.product_id
                                                                }
                                                            </small>
                                                        ) : null}
                                                    </td>
                                                    <td>
                                                        {textValue(
                                                            item.finishing_names ||
                                                                item.finishing,
                                                        )}
                                                    </td>
                                                    <td>
                                                        {textValue(item.size)}
                                                    </td>
                                                    <td>
                                                        {textValue(
                                                            item.quantity,
                                                        )}
                                                    </td>
                                                    <td>{rupiah(item.unit)}</td>
                                                    <td>
                                                        {rupiah(item.amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </Table>
                                </div>
                            ) : (
                                <p className="activities-no-items">
                                    Tidak ada item yang diarsipkan.
                                </p>
                            )}
                        </article>
                    ))
                ) : (
                    <div className="activities-no-archives">
                        {loading
                            ? "Memuat arsip order..."
                            : "Tidak ada arsip order pada halaman ini."}
                    </div>
                )}
            </section>

            {Number(data.totalPages) > 1 ? (
                <nav
                    className="activities-pagination"
                    aria-label="Halaman aktivitas"
                >
                    <Button
                        variant="secondary"
                        disabled={Number(data.page) <= 1 || loading}
                        onClick={() =>
                            setParams((current) => {
                                const next = new URLSearchParams(current);
                                next.set("page", String(Number(data.page) - 1));
                                return next;
                            })
                        }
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
                        onClick={() =>
                            setParams((current) => {
                                const next = new URLSearchParams(current);
                                next.set("page", String(Number(data.page) + 1));
                                return next;
                            })
                        }
                    >
                        Berikutnya
                        <Icon name="arrow-right" />
                    </Button>
                </nav>
            ) : null}
        </div>
    );
}
