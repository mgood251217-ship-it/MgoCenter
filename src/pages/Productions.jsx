import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Productions.css";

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

function quantity(value) {
    const amount = Number(value) || 0;
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
        amount,
    );
}

export default function Productions() {
    const [data, setData] = useState({
        stores: [],
        productions: [],
        current_store_id: "",
        start_date: "",
        end_date: "",
    });
    const { register, handleSubmit, reset } = useForm({
        defaultValues: initialFilters,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadReport = useCallback(
        async (nextFilters = initialFilters) => {
            setLoading(true);
            setError("");
            try {
                const query = queryString(nextFilters);
                const result = await api.get(
                    `/production${query ? `?${query}` : ""}`,
                );
                setData(result);
                const next = {
                    store_id: result.current_store_id || "",
                    start_date: result.start_date || "",
                    end_date: result.end_date || "",
                };
                reset(next);
            } catch (cause) {
                setError(cause.message);
            } finally {
                setLoading(false);
            }
        },
        [reset],
    );

    useEffect(() => {
        loadReport(initialFilters);
        // Load the initial report once when opening the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const total = data.productions.reduce(
        (sum, row) => sum + (Number(row.total_omset) || 0),
        0,
    );

    return (
        <div className="production-page">
            <PageHeader
                title="Laporan Produksi / Omset Item"
                description="Rekap jumlah barang terjual dan omset berdasarkan rentang tanggal."
            />
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            <form
                className="production-filter-card"
                onSubmit={handleSubmit(loadReport)}
            >
                <div className="production-filter-field production-store-field">
                    <label htmlFor="production-store">Pilih Toko</label>
                    <select id="production-store" {...register("store_id")}>
                        <option value="">-- Semua Toko (Global) --</option>
                        {data.stores.map((store) => (
                            <option key={store.store_id} value={store.store_id}>
                                {store.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="production-filter-field">
                    <label htmlFor="production-start">Dari Tanggal</label>
                    <input
                        id="production-start"
                        type="date"
                        {...register("start_date")}
                    />
                </div>
                <div className="production-filter-field">
                    <label htmlFor="production-end">Sampai Tanggal</label>
                    <input
                        id="production-end"
                        type="date"
                        {...register("end_date")}
                    />
                </div>
                <Button type="submit" loading={loading}>
                    <Icon name="search" />
                    Terapkan
                </Button>
            </form>

            <section className="production-table-card">
                <div className="production-table-scroll">
                    <Table className="production-table">
                        <thead>
                            <tr>
                                <th>No.</th>
                                <th>Nama Barang / Produk</th>
                                <th>Satuan</th>
                                <th>Total Terjual</th>
                                <th>Total Omset</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.productions.length ? (
                                <>
                                    {data.productions.map((row, index) => (
                                        <tr
                                            key={`${row.nama_barang}-${row.satuan}`}
                                        >
                                            <td>{index + 1}</td>
                                            <td>
                                                <strong>
                                                    {row.nama_barang}
                                                </strong>
                                            </td>
                                            <td>
                                                <span className="production-unit-badge">
                                                    {row.satuan}
                                                </span>
                                            </td>
                                            <td>
                                                {quantity(row.total_terjual)}
                                            </td>
                                            <td className="production-money">
                                                {rupiah(row.total_omset)}
                                            </td>
                                        </tr>
                                    ))}
                                    <tr className="production-grand-total">
                                        <td colSpan="4">GRAND TOTAL OMSET</td>
                                        <td>{rupiah(total)}</td>
                                    </tr>
                                </>
                            ) : (
                                <tr>
                                    <td
                                        className="production-empty"
                                        colSpan="5"
                                    >
                                        {loading
                                            ? "Memuat data produksi..."
                                            : "Tidak ada data produksi ditemukan."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </section>
        </div>
    );
}
