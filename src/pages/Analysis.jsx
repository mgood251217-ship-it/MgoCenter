import Filter from "../components/Filter/Filter";
import Input from "../components/Input/Input";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Alert from "../components/Alert/Alert";
import Button from "../components/Button/Button";
import FormField from "../components/FormField/FormField";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Analysis.css";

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

export default function Analysis() {
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState({
        storesData: [],
        startDate: "",
        endDate: "",
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const { register, handleSubmit, reset } = useForm({
        defaultValues: {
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
                `/analysis${nextQuery ? `?${nextQuery}` : ""}`,
            );
            setData(result);
            reset({
                start_date: result.startDate || localToday(),
                end_date: result.endDate || localToday(),
            });
            const next = new URLSearchParams(nextQuery);
            if (!next.get("start_date") && result.startDate)
                next.set("start_date", result.startDate);
            if (!next.get("end_date") && result.endDate)
                next.set("end_date", result.endDate);
            if (next.toString() !== nextQuery)
                setParams(next, { replace: true });
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load(query);
    }, [query]);

    function submit(values) {
        setParams(values);
    }

    const tableRows = data.storesData;
    const tableColumns = [
        { key: "name", title: "Nama Toko", render: (store) => <strong>{store.name}</strong> },
        { key: "branch", title: "Cabang" },
        { key: "jumlahPesanan", title: "Jumlah Pesanan", render: (store) => <span className="analysis-count is-primary">{store.jumlahPesanan}</span> },
        { key: "belumBayar", title: "Belum Bayar", render: (store) => <span className="analysis-count is-danger">{store.belumBayar}</span> },
        { key: "dp", title: "DP", render: (store) => <span className="analysis-count is-warning">{store.dp}</span> },
        { key: "lunas", title: "Lunas", render: (store) => <span className="analysis-count is-success">{store.lunas}</span> },
        { key: "totalNominal", title: "Total Nominal", render: (store) => rupiah(store.totalNominal) },
        { key: "pendapatan", title: "Pendapatan", render: (store) => <strong>{rupiah(store.pendapatan)}</strong> },
    ];

    return (
        <div className="analysis-page">
            <PageHeader
                title="Manajemen Pesanan"
                description="Ringkasan jumlah dan nilai pesanan berdasarkan toko."
            />
            {error ? <Alert type="error">{error}</Alert> : null}

            <Filter as="form"
                className="analysis-filter-card"
                onSubmit={handleSubmit(submit)}
            >
                <FormField
                    className="analysis-filter-field"
                    label="Dari Tanggal"
                    htmlFor="analysis-start"
                >
                    <Input
                        id="analysis-start"
                        type="date"
                        {...register("start_date", { required: true })}
                    />
                </FormField>
                <FormField
                    className="analysis-filter-field"
                    label="Sampai Tanggal"
                    htmlFor="analysis-end"
                >
                    <Input
                        id="analysis-end"
                        type="date"
                        {...register("end_date", { required: true })}
                    />
                </FormField>
                <Button type="submit" loading={loading}>
                    <Icon name="search" />
                    Tampilkan
                </Button>
            </Filter>

            <section className="table-card">
                <Table
                    rows={tableRows}
                    rowKey={(store, index) => `${store.name}-${store.branch}-${index}`}
                    showNumber
                    emptyMessage={loading ? "Memuat ringkasan pesanan..." : "Tidak ada data ditemukan."}
                    columns={tableColumns}
                />
            </section>
        </div>
    );
}
