import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./ProductHistory.css";

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function dateLabel(value) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
}

export default function ProductHistory() {
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState({
        ready: true,
        stores: [],
        rows: [],
        total: 0,
        totalPages: 1,
        store: 0,
        search: "",
        page: 1,
    });
    const { register, handleSubmit, reset } = useForm({
        defaultValues: {
            store_id: params.get("store_id") || "0",
            search: params.get("search") || "",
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
                `/product-history${nextQuery ? `?${nextQuery}` : ""}`,
            );
            setData(result);
            const next = new URLSearchParams(nextQuery);
            if (!next.get("store_id"))
                next.set("store_id", String(result.store || 0));
            if (next.toString() !== nextQuery)
                setParams(next, { replace: true });
            reset({
                store_id: String(result.store || 0),
                search: result.search || "",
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

    function submitFilters(filters) {
        const next = new URLSearchParams();
        next.set("store_id", filters.store_id || "0");
        if (filters.search.trim()) next.set("search", filters.search.trim());
        next.set("page", "1");
        setParams(next);
    }

    function changePage(page) {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set("page", String(page));
            return next;
        });
    }

    return (
        <div className="product-history-page">
            <PageHeader
                title="Riwayat Tambah Produk"
                description="Riwayat penambahan produk melalui Center. Nama dan harga mengikuti data saat ini; produk atau akun yang sudah dihapus tetap ditampilkan dengan ID."
                actions={
                    <Link
                        className="button button-secondary product-history-back"
                        to="/products"
                    >
                        <Icon name="arrow-left" />
                        Kembali ke Produk
                    </Link>
                }
            />
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            {!data.ready ? (
                <div className="product-history-not-ready" role="status">
                    Jalankan <code>center/utils/product_creation_logs.sql</code>{" "}
                    sekali untuk menyiapkan pencatatan penambahan produk.
                </div>
            ) : (
                <>
                    <form
                        className="product-history-filter"
                        onSubmit={handleSubmit(submitFilters)}
                    >
                        <div className="product-history-field product-history-store">
                            <label htmlFor="product-history-store">Toko</label>
                            <select
                                id="product-history-store"
                                {...register("store_id")}
                            >
                                <option value="0">Semua toko</option>
                                {data.stores.map((store) => (
                                    <option
                                        key={store.store_id}
                                        value={store.store_id}
                                    >
                                        {store.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="product-history-field product-history-search">
                            <label htmlFor="product-history-search">
                                Cari produk atau pembuat
                            </label>
                            <input
                                id="product-history-search"
                                type="search"
                                maxLength="200"
                                {...register("search")}
                                placeholder="Nama / ID produk, nama pembuat, atau username"
                            />
                        </div>
                        <Button type="submit" loading={loading}>
                            <Icon name="search" />
                            Tampilkan
                        </Button>
                    </form>

                    <p className="product-history-total">
                        {Number(data.total || 0).toLocaleString("id-ID")}{" "}
                        penambahan produk
                    </p>
                    <section className="product-history-table-card">
                        <div className="product-history-scroll">
                            <Table className="product-history-table">
                                <thead>
                                    <tr>
                                        <th>Waktu</th>
                                        <th>Ditambahkan oleh</th>
                                        <th>Toko</th>
                                        <th>Produk</th>
                                        <th>Kategori</th>
                                        <th>Harga saat ini</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.rows.length ? (
                                        data.rows.map((row) => (
                                            <tr key={row.id}>
                                                <td>
                                                    {dateLabel(row.created_at)}
                                                </td>
                                                <td>
                                                    <strong>
                                                        {row.administrator_name ||
                                                            "Akun dihapus"}
                                                    </strong>
                                                    <small>
                                                        {row.administrator_username ||
                                                            ""}{" "}
                                                        (#{row.administrator_id}
                                                        )
                                                    </small>
                                                </td>
                                                <td>
                                                    {row.store_id == null ? (
                                                        "-"
                                                    ) : (
                                                        <>
                                                            {row.store_name ||
                                                                "Toko dihapus"}{" "}
                                                            (#{row.store_id})
                                                        </>
                                                    )}
                                                </td>
                                                <td>
                                                    <strong>
                                                        {row.product_name ||
                                                            "Produk dihapus"}
                                                    </strong>
                                                    <small>
                                                        (#{row.product_id})
                                                    </small>
                                                </td>
                                                <td>
                                                    {row.product_name !== null
                                                        ? row.category_name ||
                                                          "Tanpa Kategori"
                                                        : "-"}
                                                </td>
                                                <td>
                                                    {row.price == null ? (
                                                        "-"
                                                    ) : (
                                                        <>
                                                            {rupiah(row.price)}{" "}
                                                            / {row.unit_type}
                                                        </>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                className="product-history-empty"
                                                colSpan="6"
                                            >
                                                {loading
                                                    ? "Memuat riwayat produk..."
                                                    : "Belum ada penambahan produk yang sesuai."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </section>

                    {Number(data.totalPages) > 1 ? (
                        <nav
                            className="product-history-pagination"
                            aria-label="Halaman riwayat produk"
                        >
                            <Button
                                variant="secondary"
                                disabled={Number(data.page) <= 1 || loading}
                                onClick={() =>
                                    changePage(Number(data.page) - 1)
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
                                    Number(data.page) >=
                                        Number(data.totalPages) || loading
                                }
                                onClick={() =>
                                    changePage(Number(data.page) + 1)
                                }
                            >
                                Berikutnya
                                <Icon name="arrow-right" />
                            </Button>
                        </nav>
                    ) : null}
                </>
            )}
        </div>
    );
}
