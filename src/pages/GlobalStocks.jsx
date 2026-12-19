import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./GlobalStocks.css";

const units = [
    "PCS",
    "ROLL",
    "LEMBAR",
    "RIM",
    "SET",
    "PAK",
    "BOX",
    "BOTOL",
    "KG",
    "GRAM",
    "M",
    "CM",
    "LITER",
    "ML",
];
const money = (value) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
const stockNumber = (value) =>
    new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 }).format(
        Number(value) || 0,
    );
const fold = (value) =>
    String(value || "")
        .trim()
        .replace(/\s+/g, " ")
        .toUpperCase();
const itemLabel = (row) =>
    `${row.name}${row.variant ? ` (${row.variant})` : ""} / ${row.unit_type}`;
const monthNow = () => new Date().toISOString().slice(0, 7);

function buildQuery(params) {
    return params.toString();
}

export default function GlobalStocks() {
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [modal, setModal] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [selectedIds, setSelectedIds] = useState([]);
    const [migrationSources, setMigrationSources] = useState([]);
    const [useWeeklyTable, setUseWeeklyTable] = useState(
        () =>
            typeof window !== "undefined" &&
            window.matchMedia("(max-width: 1000px)").matches,
    );
    const itemForm = useForm({
        defaultValues: {
            id: "",
            name: "",
            category_id: "",
            variant: "",
            unit_type: "PCS",
            price: "0",
        },
    });
    const categoryForm = useForm({ defaultValues: { id: "", name: "" } });
    const filterForm = useForm({
        defaultValues: {
            store_id: params.get("store_id") || "",
            month: params.get("month") || monthNow(),
            search: params.get("search") || "",
        },
    });
    const migrationForm = useForm({
        defaultValues: { category_id: "", target_id: "" },
    });
    const linkForm = useForm({ defaultValues: { master_id: "0" } });
    const importForm = useForm({ defaultValues: { file: null } });
    const itemId = useWatch({ control: itemForm.control, name: "id" });
    const itemUnit = useWatch({ control: itemForm.control, name: "unit_type" });
    const migrationTarget = useWatch({
        control: migrationForm.control,
        name: "target_id",
    });
    const migrationCategory = useWatch({
        control: migrationForm.control,
        name: "category_id",
    });
    const linkTarget = useWatch({
        control: linkForm.control,
        name: "master_id",
    });
    const [linkItem, setLinkItem] = useState(null);

    useEffect(() => {
        const media = window.matchMedia("(max-width: 1000px)");
        const updateTableMode = () => setUseWeeklyTable(media.matches);
        updateTableMode();
        media.addEventListener("change", updateTableMode);
        return () => media.removeEventListener("change", updateTableMode);
    }, []);

    const query = buildQuery(params);
    const tab = params.get("tab") === "pengiriman" ? "pengiriman" : "stok";
    const storeId = params.get("store_id") || String(data?.store || "");
    const selectedCategory = Number(params.get("category_id") || 0);
    const month = params.get("month") || data?.month || monthNow();
    const permissions = data?.permissions || {};
    const isStock = tab === "stok";
    const visibleRows = data?.rows || [];

    async function reload(currentQuery = query) {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/global-stocks${currentQuery ? `?${currentQuery}` : ""}`,
            );
            setData(result);
            filterForm.reset({
                store_id: String(result.store || storeId),
                month: result.month || month,
                search: result.search || "",
            });
            setSelectedIds([]);
            if (!params.get("store_id") || !params.get("month")) {
                const next = new URLSearchParams(params);
                if (!next.get("store_id") && result.store)
                    next.set("store_id", String(result.store));
                if (!next.get("month") && result.month)
                    next.set("month", result.month);
                if (next.toString() !== params.toString())
                    setParams(next, { replace: true });
            }
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        reload(query);
    }, [query]);

    function updateQuery(changes) {
        const next = new URLSearchParams(params);
        Object.entries(changes).forEach(([key, value]) => {
            if (value === "" || value == null) next.delete(key);
            else next.set(key, String(value));
        });
        setParams(next);
    }

    async function submit(command, path, body, successText, formData = false) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const result = formData
                ? await api.postForm(path, body)
                : await api.post(path, body);
            setModal("");
            setDeleteTarget(null);
            setMessage(
                result?.counts
                    ? `Impor selesai: ${result.counts.imported} ditambahkan, ${result.counts.updated} diperbarui, ${result.counts.unchanged} tidak berubah.`
                    : successText,
            );
            await reload(query);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function openItem(row = null) {
        itemForm.reset({
            id: String(row?.id || ""),
            name: row?.name || "",
            category_id: String(
                row?.global_stock_category_id ||
                    selectedCategory ||
                    data?.categories?.[0]?.id ||
                    "",
            ),
            variant: row?.variant || "",
            unit_type: row?.unit_type || "PCS",
            price: String(row?.price ?? 0),
        });
        setModal("item");
    }

    function saveItem(values) {
        const path = values.id
            ? `/stores/${storeId}/global-stocks/items/${values.id}/update`
            : `/stores/${storeId}/global-stocks/items`;
        submit(
            "item",
            path,
            values,
            values.id
                ? "Barang berhasil diperbarui."
                : "Barang berhasil ditambahkan.",
        );
    }

    function openCategory(category = null) {
        categoryForm.reset({
            id: String(category?.id || ""),
            name: category?.name || "",
        });
        setModal(category ? "edit-category" : "categories");
    }

    async function saveCategory(values) {
        if (modal === "edit-category") {
            await submit(
                "category",
                `/stores/${storeId}/global-stocks/categories/${values.id}/update`,
                { name: values.name },
                "Kategori berhasil diperbarui.",
            );
        } else {
            await submit(
                "category",
                `/stores/${storeId}/global-stocks/categories`,
                { name: values.name },
                "Kategori berhasil ditambahkan.",
            );
        }
    }

    function askDelete(type, row) {
        setDeleteTarget({ type, row });
        setModal("delete");
    }

    async function confirmDelete() {
        if (!deleteTarget) return;
        const { type, row } = deleteTarget;
        const path =
            type === "category"
                ? `/stores/${storeId}/global-stocks/categories/${row.id}/delete`
                : `/stores/${storeId}/global-stocks/items/${row.id}/delete`;
        await submit(
            "delete",
            path,
            {},
            `${type === "category" ? "Kategori" : "Barang"} berhasil dihapus.`,
        );
    }

    async function importCsv() {
        const csvFile = importForm.getValues("file")?.[0];
        if (!csvFile) return;
        const body = new FormData();
        body.append("csv_file", csvFile);
        await submit(
            "import",
            `/stores/${storeId}/global-stocks/import`,
            body,
            "CSV berhasil diimpor.",
            true,
        );
        importForm.reset({ file: null });
    }

    async function exportCsv() {
        setError("");
        try {
            const blob = await api.download(
                `/stores/${storeId}/global-stocks/export`,
            );
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = `Master_Barang_${storeId}_${new Date().toISOString().slice(0, 10)}.csv`;
            anchor.click();
            URL.revokeObjectURL(url);
        } catch (cause) {
            setError(cause.message);
        }
    }

    function openMigration(sourceIds = selectedIds) {
        const ids = [...new Set(sourceIds.map(String))];
        setMigrationSources(ids);
        migrationForm.reset({ category_id: "", target_id: "" });
        setModal("migration");
    }

    async function migrate(values) {
        await submit(
            "migrate",
            `/stores/${storeId}/global-stocks/migrate`,
            { target_id: values.target_id, source_ids: migrationSources },
            "Barang dan riwayat stok berhasil digabungkan.",
        );
        setSelectedIds([]);
    }

    function openLink(row) {
        setLinkItem(row);
        linkForm.reset({
            master_id: String(data?.masterLinks?.[row.id]?.reference_id || 0),
        });
        setModal("link");
    }

    async function saveLink(values) {
        await submit(
            "link",
            "/global-stock-masters",
            {
                command: "link",
                store_id: storeId,
                local_id: linkItem.id,
                master_id: values.master_id,
                expected_master_id:
                    data?.masterLinks?.[linkItem.id]?.reference_id || 0,
            },
            "Hubungan master stok berhasil diperbarui.",
        );
    }

    const categoryCounts = useMemo(() => {
        const counts = new Map();
        for (const category of data?.categories || [])
            counts.set(category.name, (counts.get(category.name) || 0) + 1);
        return counts;
    }, [data?.categories]);
    const migrationItems = data?.migrationStocks || [];
    const migrationItemIds = new Set(
        migrationItems.map((item) => String(item.id)),
    );
    const selectedItems = migrationSources
        .map((id) => migrationItems.find((item) => String(item.id) === id))
        .filter(Boolean);
    const migrationUnits = new Set(selectedItems.map((item) => item.unit_type));
    const migrationCandidates = migrationItems.filter(
        (item) =>
            !migrationSources.includes(String(item.id)) &&
            selectedItems.length &&
            item.unit_type === selectedItems[0].unit_type,
    );
    const migrationCategoriesById = new Map();
    for (const item of migrationCandidates) {
        const category = (data?.categories || []).find(
            (row) =>
                String(row.id) === String(item.category_id) ||
                fold(row.name) === fold(item.category),
        );
        if (category)
            migrationCategoriesById.set(String(category.id), category);
    }
    const migrationCategories = [...migrationCategoriesById.values()];
    const migrationTargets = migrationCandidates.filter((item) => {
        const category = (data?.categories || []).find(
            (row) =>
                String(row.id) === String(item.category_id) ||
                fold(row.name) === fold(item.category),
        );
        return String(category?.id || "") === String(migrationCategory);
    });
    const currentLink = linkItem ? data?.masterLinks?.[linkItem.id] : null;
    const occupiedMasters = new Set(
        Object.entries(data?.masterLinks || {})
            .filter(([id]) => String(id) !== String(linkItem?.id))
            .map(([, value]) => String(value.reference_id)),
    );
    const linkOptions = (data?.masterOptions || []).filter(
        (item) =>
            item.unit_type === linkItem?.unit_type &&
            !occupiedMasters.has(String(item.id)),
    );

    function renderStockTable(rows, days, startNumber) {
        const showActions =
            permissions.migrate_global_stock ||
            permissions.edit_global_stock ||
            permissions.delete_global_stock;
        return (
            <div className="global-stocks-scroll">
                <table
                    className={`global-stock-daily-table${days.length <= 7 ? " global-stock-week-table" : ""}`}
                >
                    <colgroup>
                        <col className="gs-col-number" />
                        <col className="gs-col-name" />
                        <col className="gs-col-variant" />
                        <col className="gs-col-unit" />
                        <col className="gs-col-price" />
                        {showActions ? (
                            <col className="gs-col-actions" />
                        ) : null}
                        <col className="gs-col-balance" />
                        <col className="gs-col-kind" />
                        {days.map((day) => (
                            <col key={day} />
                        ))}
                        <col className="gs-col-balance" />
                    </colgroup>
                    <thead>
                        <tr>
                            <th>No.</th>
                            <th>Nama</th>
                            <th>Varian</th>
                            <th>Satuan</th>
                            <th>Harga</th>
                            {showActions ? <th>Aksi</th> : null}
                            <th title="Stok awal bulan">Awal</th>
                            <th>M/K</th>
                            {days.map((day) => (
                                <th
                                    className={
                                        data?.month ===
                                            data?.today?.slice(0, 7) &&
                                        day === Number(data.today.slice(8, 10))
                                            ? "is-today"
                                            : ""
                                    }
                                    key={day}
                                    title={`${data?.month}-${String(day).padStart(2, "0")}`}
                                >
                                    {day}
                                </th>
                            ))}
                            <th>Akhir</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, index) => {
                            const link = data?.masterLinks?.[row.id];
                            const migration = migrationItemIds.has(
                                String(row.id),
                            );
                            const price = Number(row.price) || 0;
                            return (
                                <Fragment key={row.id}>
                                    <tr className="global-stock-in-row">
                                        <td
                                            rowSpan="2"
                                            className="global-stock-number"
                                        >
                                            {startNumber + index + 1}
                                            {permissions.migrate_global_stock ? (
                                                <input
                                                    type="checkbox"
                                                    checked={selectedIds.includes(
                                                        String(row.id),
                                                    )}
                                                    onChange={(event) =>
                                                        setSelectedIds(
                                                            (current) =>
                                                                event.target
                                                                    .checked
                                                                    ? [
                                                                          ...current,
                                                                          String(
                                                                              row.id,
                                                                          ),
                                                                      ]
                                                                    : current.filter(
                                                                          (
                                                                              id,
                                                                          ) =>
                                                                              id !==
                                                                              String(
                                                                                  row.id,
                                                                              ),
                                                                      ),
                                                        )
                                                    }
                                                    aria-label={`Pilih ${itemLabel(row)}`}
                                                />
                                            ) : null}
                                        </td>
                                        <th
                                            rowSpan="2"
                                            className="global-stock-name"
                                        >
                                            {row.name}
                                            <small
                                                className={
                                                    link?.master_id
                                                        ? ""
                                                        : "is-unlinked"
                                                }
                                            >
                                                {link?.master_id ? (
                                                    <>
                                                        Terhubung ·{" "}
                                                        {data?.canManageMasters ? (
                                                            <Link
                                                                to={`/global-stock-masters?tab=links&store_id=${storeId}&local_id=${row.id}`}
                                                            >
                                                                {link.name}
                                                                {link.variant
                                                                    ? ` (${link.variant})`
                                                                    : ""}
                                                            </Link>
                                                        ) : (
                                                            <>
                                                                {link.name}
                                                                {link.variant
                                                                    ? ` (${link.variant})`
                                                                    : ""}
                                                            </>
                                                        )}
                                                    </>
                                                ) : data?.masterLinksReady ? (
                                                    "Belum terhubung"
                                                ) : (
                                                    "Hubungan global belum tersedia"
                                                )}
                                            </small>
                                            {data?.canManageMasters &&
                                            data?.masterLinksReady ? (
                                                <Button
                                                    variant="info"
                                                    className="gs-link-button"
                                                    onClick={() =>
                                                        openLink(row)
                                                    }
                                                >
                                                    <Icon
                                                        name="link"
                                                        size={13}
                                                    />
                                                    {link?.master_id
                                                        ? "Hubungan"
                                                        : "Hubungkan"}
                                                </Button>
                                            ) : null}
                                        </th>
                                        <td rowSpan="2">
                                            {row.variant || "-"}
                                        </td>
                                        <td rowSpan="2">{row.unit_type}</td>
                                        <td rowSpan="2">{money(price)}</td>
                                        {showActions ? (
                                            <td rowSpan="2">
                                                <div className="global-stock-row-actions">
                                                    {permissions.migrate_global_stock ? (
                                                        <Button
                                                            variant="warning"
                                                            disabled={
                                                                !migration
                                                            }
                                                            onClick={() =>
                                                                openMigration([
                                                                    String(
                                                                        row.id,
                                                                    ),
                                                                ])
                                                            }
                                                        >
                                                            Migrasi
                                                        </Button>
                                                    ) : null}
                                                    {permissions.edit_global_stock ? (
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openItem(row)
                                                            }
                                                        >
                                                            Edit
                                                        </Button>
                                                    ) : null}
                                                    {permissions.delete_global_stock ? (
                                                        <Button
                                                            variant="danger"
                                                            onClick={() =>
                                                                askDelete(
                                                                    "item",
                                                                    row,
                                                                )
                                                            }
                                                        >
                                                            Hapus
                                                        </Button>
                                                    ) : null}
                                                </div>
                                            </td>
                                        ) : null}
                                        <td
                                            rowSpan="2"
                                            className="global-stock-balance"
                                        >
                                            {stockNumber(row.sa_awal)}
                                        </td>
                                        <th className="global-stock-kind stock-in">
                                            M
                                        </th>
                                        {days.map((day) => (
                                            <td
                                                key={day}
                                                className="stock-in"
                                                title={`Masuk: ${stockNumber(row.daily?.[day]?.sm)}`}
                                            >
                                                {Number(row.daily?.[day]?.sm)
                                                    ? stockNumber(
                                                          row.daily[day].sm,
                                                      )
                                                    : ""}
                                            </td>
                                        ))}
                                        <td
                                            rowSpan="2"
                                            className="global-stock-balance global-stock-closing"
                                        >
                                            {stockNumber(row.sa_akhir)}
                                        </td>
                                    </tr>
                                    <tr className="global-stock-out-row">
                                        <th className="global-stock-kind stock-out">
                                            K
                                        </th>
                                        {days.map((day) => (
                                            <td
                                                key={day}
                                                className="stock-out"
                                                title={`Keluar: ${stockNumber(row.daily?.[day]?.sk)}`}
                                            >
                                                {Number(row.daily?.[day]?.sk)
                                                    ? stockNumber(
                                                          row.daily[day].sk,
                                                      )
                                                    : ""}
                                            </td>
                                        ))}
                                    </tr>
                                </Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    }

    const allVisibleSelected =
        visibleRows.length > 0 &&
        visibleRows.every((row) => selectedIds.includes(String(row.id)));

    return (
        <div className="global-stocks-page">
            <PageHeader
                title="Stok Opname"
                description="Pantau stok harian dan pengiriman antar cabang."
                actions={
                    <div className="global-stocks-toolbar">
                        {data?.canManageMasters ? (
                            <Link
                                className="button button-secondary"
                                to={`/global-stock-masters?tab=links&store_id=${storeId}`}
                            >
                                Master Stok Opname
                            </Link>
                        ) : null}
                        {storeId && permissions.add_global_stock ? (
                            <Button
                                disabled={!data?.categories?.length}
                                onClick={() => openItem()}
                            >
                                <Icon name="plus" />
                                Tambah Barang
                            </Button>
                        ) : null}
                        {storeId &&
                        (permissions.add_global_stock_category ||
                            permissions.edit_global_stock_category ||
                            permissions.delete_global_stock_category) ? (
                            <Button
                                variant="info"
                                onClick={() => openCategory()}
                            >
                                Kelola Kategori
                            </Button>
                        ) : null}
                        {storeId && permissions.export_global_stock ? (
                            <Button variant="info" onClick={exportCsv}>
                                Ekspor CSV
                            </Button>
                        ) : null}
                        {storeId && permissions.import_global_stock ? (
                            <Button
                                variant="info"
                                onClick={() => {
                                    importForm.reset({ file: null });
                                    setModal("import");
                                }}
                            >
                                Impor CSV
                            </Button>
                        ) : null}
                        <Button
                            variant="secondary"
                            onClick={() => reload(query)}
                        >
                            <Icon name="sync-alt" />
                            Refresh
                        </Button>
                    </div>
                }
            />
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            <form
                className="global-stocks-filter"
                onSubmit={filterForm.handleSubmit((values) =>
                    updateQuery({ ...values, category_id: "0" }),
                )}
            >
                <div className="gs-filter-field">
                    <label htmlFor="gs-store">Toko</label>
                    <select
                        id="gs-store"
                        {...filterForm.register("store_id")}
                        onChange={(event) => {
                            filterForm.setValue("store_id", event.target.value);
                            updateQuery({
                                store_id: event.target.value,
                                category_id: "0",
                            });
                        }}
                    >
                        {data?.stores?.length ? (
                            data.stores.map((store) => (
                                <option
                                    value={store.store_id}
                                    key={store.store_id}
                                >
                                    {store.name}
                                </option>
                            ))
                        ) : (
                            <option value="">Tidak ada toko</option>
                        )}
                    </select>
                </div>
                <div className="gs-filter-field">
                    <label htmlFor="gs-month">Bulan</label>
                    <input
                        id="gs-month"
                        type="month"
                        min="1000-01"
                        max="9999-12"
                        {...filterForm.register("month", { required: true })}
                        onChange={(event) => {
                            filterForm.setValue("month", event.target.value);
                            updateQuery({ month: event.target.value });
                        }}
                    />
                </div>
                <div className="gs-filter-field gs-search-field">
                    <label htmlFor="gs-search">Cari</label>
                    <input
                        id="gs-search"
                        maxLength="200"
                        {...filterForm.register("search")}
                        placeholder={
                            isStock
                                ? "Nama, varian atau satuan"
                                : "Barang atau nama cabang"
                        }
                    />
                </div>
                <Button
                    type="submit"
                    loading={loading}
                    disabled={!data?.stores?.length}
                >
                    Tampilkan
                </Button>
            </form>

            <nav className="global-stock-tabs" aria-label="Laporan stok opname">
                <button
                    type="button"
                    className={isStock ? "active" : ""}
                    onClick={() => updateQuery({ tab: "stok" })}
                >
                    Stok Harian
                </button>
                <button
                    type="button"
                    className={!isStock ? "active" : ""}
                    onClick={() =>
                        updateQuery({ tab: "pengiriman", category_id: "0" })
                    }
                >
                    Riwayat Pengiriman
                </button>
            </nav>
            {isStock && data?.categories?.length ? (
                <nav
                    className="global-stock-tabs global-stock-category-tabs"
                    aria-label="Kategori stok"
                >
                    <button
                        type="button"
                        className={!selectedCategory ? "active" : ""}
                        onClick={() => updateQuery({ category_id: "0" })}
                    >
                        Semua kategori
                    </button>
                    {data.categories.map((category) => (
                        <button
                            type="button"
                            className={
                                Number(category.id) === selectedCategory
                                    ? "active"
                                    : ""
                            }
                            key={category.id}
                            onClick={() =>
                                updateQuery({
                                    category_id: String(category.id),
                                })
                            }
                        >
                            {category.name}
                            {categoryCounts.get(category.name) > 1
                                ? ` (#${category.id})`
                                : ""}
                        </button>
                    ))}
                </nav>
            ) : null}

            <div className="global-stock-report-heading">
                <strong>
                    {data?.storeName || "Belum ada toko yang dapat diakses"}
                </strong>
                <span>
                    {data?.total || 0}{" "}
                    {isStock ? "barang" : "pengiriman / penerimaan"} ·{" "}
                    {data?.month || month}
                </span>
            </div>
            {!visibleRows.length ? (
                <section className="global-stock-empty">
                    {loading
                        ? "Memuat data stok..."
                        : `Tidak ada ${isStock ? "barang stok" : "riwayat pengiriman"} yang sesuai dengan filter.`}
                </section>
            ) : isStock ? (
                <>
                    {permissions.migrate_global_stock ? (
                        <div className="global-stock-bulk">
                            <label>
                                <input
                                    type="checkbox"
                                    checked={allVisibleSelected}
                                    onChange={(event) =>
                                        setSelectedIds(
                                            event.target.checked
                                                ? visibleRows.map((row) =>
                                                      String(row.id),
                                                  )
                                                : [],
                                        )
                                    }
                                />
                                Pilih semua yang ditampilkan
                            </label>
                            <span>{selectedIds.length} barang dipilih</span>
                            <Button
                                variant="warning"
                                disabled={!selectedIds.length}
                                onClick={() => openMigration(selectedIds)}
                            >
                                Migrasi Terpilih
                            </Button>
                        </div>
                    ) : null}
                    <p className="global-stock-legend">
                        <span className="stock-in">M: masuk</span>
                        <span className="stock-out">K: keluar</span>
                        <span>
                            Jumlah harian sudah termasuk pengiriman antar
                            cabang.
                        </span>
                    </p>
                    {Object.entries(data.groups || {}).map(([id, group]) => {
                        const rows = group.rows || [];
                        const weekRanges = [];
                        for (
                            let start = 1;
                            useWeeklyTable && start <= (data.days || 31);
                            start += 7
                        )
                            weekRanges.push(
                                Array.from(
                                    {
                                        length: Math.min(
                                            7,
                                            data.days - start + 1,
                                        ),
                                    },
                                    (_, index) => start + index,
                                ),
                            );
                        const first = visibleRows.findIndex(
                            (row) =>
                                String(row.global_stock_category_id) ===
                                String(id),
                        );
                        return (
                            <section
                                className="global-stock-category-report"
                                key={id}
                            >
                                <h2>
                                    {group.name}
                                    {categoryCounts.get(group.name) > 1
                                        ? ` (#${id})`
                                        : ""}
                                </h2>
                                {useWeeklyTable ? (
                                    <div className="global-stock-week-view">
                                        {weekRanges.map((days) => (
                                            <div
                                                className="global-stock-week"
                                                key={days[0]}
                                            >
                                                <h3>
                                                    Tanggal {days[0]}–
                                                    {days.at(-1)}
                                                </h3>
                                                {renderStockTable(
                                                    rows,
                                                    days,
                                                    first,
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="global-stock-month-view">
                                        {renderStockTable(
                                            rows,
                                            Array.from(
                                                { length: data.days || 31 },
                                                (_, index) => index + 1,
                                            ),
                                            first,
                                        )}
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </>
            ) : (
                <section className="global-stock-deliveries-card">
                    <div className="global-stocks-scroll">
                        <table className="global-stock-deliveries">
                            <thead>
                                <tr>
                                    <th>No.</th>
                                    <th>Tanggal</th>
                                    <th>Jenis</th>
                                    <th>Barang / Varian</th>
                                    <th>Dari Cabang</th>
                                    <th>Ke Cabang</th>
                                    <th>Jumlah</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleRows.map((row, index) => {
                                    const outgoing =
                                        Number(row.sender_id) ===
                                        Number(data.store);
                                    return (
                                        <tr
                                            key={
                                                row.id || `${row.date}-${index}`
                                            }
                                        >
                                            <td>{index + 1}</td>
                                            <td>
                                                {new Date(
                                                    String(row.date).replace(
                                                        " ",
                                                        "T",
                                                    ),
                                                ).toLocaleDateString("id-ID", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                            </td>
                                            <td>
                                                <span
                                                    className={
                                                        outgoing
                                                            ? "stock-out"
                                                            : "stock-in"
                                                    }
                                                >
                                                    {outgoing
                                                        ? "Keluar"
                                                        : "Masuk"}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>{row.item_name}</strong>
                                                <small>
                                                    {row.item_variant
                                                        ? `${row.item_variant} / `
                                                        : ""}
                                                    {row.item_unit_type}
                                                </small>
                                            </td>
                                            <td>{row.from_store}</td>
                                            <td>{row.to_store}</td>
                                            <td>{stockNumber(row.qty)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {modal === "item" ? (
                <Modal
                    title={itemId ? "Edit Barang" : "Tambah Barang"}
                    size="small"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                >
                    <form
                        className="gs-modal-form"
                        onSubmit={itemForm.handleSubmit(saveItem)}
                    >
                        {error ? <p className="page-error">{error}</p> : null}
                        <label htmlFor="gs-item-name">Nama Barang</label>
                        <input
                            id="gs-item-name"
                            maxLength="255"
                            {...itemForm.register("name", { required: true })}
                        />
                        <label htmlFor="gs-item-category">Kategori</label>
                        <select
                            id="gs-item-category"
                            {...itemForm.register("category_id", {
                                required: true,
                            })}
                        >
                            {data?.categories?.map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.name}
                                    {categoryCounts.get(category.name) > 1
                                        ? ` (#${category.id})`
                                        : ""}
                                </option>
                            ))}
                        </select>
                        <label htmlFor="gs-item-variant">
                            Varian (opsional)
                        </label>
                        <input
                            id="gs-item-variant"
                            maxLength="255"
                            {...itemForm.register("variant")}
                            placeholder="Contoh: Y, CMYK, lebar 1,6 m"
                        />
                        <label htmlFor="gs-item-unit">Satuan Stok</label>
                        <select
                            id="gs-item-unit"
                            {...itemForm.register("unit_type")}
                        >
                            {[...new Set([...units, itemUnit])].map((unit) => (
                                <option key={unit}>{unit}</option>
                            ))}
                        </select>
                        <label htmlFor="gs-item-price">Harga per Satuan</label>
                        <input
                            id="gs-item-price"
                            type="number"
                            min="0"
                            step="0.01"
                            {...itemForm.register("price", { required: true })}
                        />
                        <div className="gs-modal-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {modal === "categories" ? (
                <Modal
                    title="Kelola Kategori"
                    size="small"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                >
                    <div className="gs-category-manager">
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <form
                            className="gs-category-create"
                            onSubmit={categoryForm.handleSubmit(saveCategory)}
                        >
                            <label htmlFor="gs-new-category">
                                Kategori Baru
                            </label>
                            <input
                                id="gs-new-category"
                                {...categoryForm.register("name", {
                                    required: true,
                                })}
                            />
                            <Button type="submit" loading={saving}>
                                Tambah
                            </Button>
                        </form>
                        {data?.categories?.map((category) => (
                            <div className="gs-category-row" key={category.id}>
                                <span>{category.name}</span>
                                <div>
                                    {permissions.edit_global_stock_category ? (
                                        <Button
                                            variant="info"
                                            onClick={() =>
                                                openCategory(category)
                                            }
                                        >
                                            Edit
                                        </Button>
                                    ) : null}
                                    {permissions.delete_global_stock_category ? (
                                        <Button
                                            variant="danger"
                                            onClick={() =>
                                                askDelete("category", category)
                                            }
                                        >
                                            Hapus
                                        </Button>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                        <Button
                            variant="secondary"
                            onClick={() => setModal("")}
                        >
                            Tutup
                        </Button>
                    </div>
                </Modal>
            ) : null}

            {modal === "edit-category" ? (
                <Modal
                    title="Edit Kategori"
                    size="small"
                    onClose={() => setModal("categories")}
                    closeDisabled={saving}
                >
                    <form
                        className="gs-modal-form"
                        onSubmit={categoryForm.handleSubmit(saveCategory)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <label htmlFor="gs-category-name">Nama Kategori</label>
                        <input
                            id="gs-category-name"
                            {...categoryForm.register("name", {
                                required: true,
                            })}
                        />
                        <div className="gs-modal-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setModal("categories")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {modal === "delete" ? (
                <Modal
                    title={
                        deleteTarget?.type === "category"
                            ? "Hapus Kategori"
                            : "Hapus Barang"
                    }
                    size="small"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                >
                    <div className="gs-modal-form">
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <p>
                            {deleteTarget?.type === "category"
                                ? `Hapus kategori “${deleteTarget.row.name}” beserta seluruh barang di dalamnya?`
                                : `Hapus barang “${deleteTarget?.row.name}”? Barang yang memiliki riwayat stok atau pengiriman tidak dapat dihapus.`}
                        </p>
                        <div className="gs-modal-actions">
                            <Button
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={saving}
                                onClick={confirmDelete}
                            >
                                Hapus
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}

            {modal === "import" ? (
                <Modal
                    title="Impor CSV Barang"
                    size="small"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                >
                    <form
                        className="gs-modal-form"
                        onSubmit={importForm.handleSubmit(importCsv)}
                    >
                        {error ? <p className="page-error">{error}</p> : null}
                        <p>
                            Toko: <strong>{data?.storeName}</strong>
                        </p>
                        <p>
                            Format: Nama Kategori, Nama Barang, Varian, Satuan,
                            Harga Dasar. Barang baru ditambahkan; harga barang
                            yang sudah ada diperbarui jika harga CSV lebih dari
                            0. Stok dan riwayat tetap.
                        </p>
                        <label htmlFor="gs-csv-file">File CSV (UTF-8)</label>
                        <input
                            id="gs-csv-file"
                            type="file"
                            accept=".csv,text/csv"
                            {...importForm.register("file", { required: true })}
                        />
                        <div className="gs-modal-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button type="submit" loading={saving}>
                                Impor
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {modal === "migration" ? (
                <Modal
                    title="Migrasi Barang Stok"
                    size="medium"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                >
                    <form
                        className="gs-modal-form"
                        onSubmit={migrationForm.handleSubmit(migrate)}
                    >
                        {error ? <p className="page-error">{error}</p> : null}
                        <p>
                            Seluruh stok dan riwayat semua tanggal digabung ke
                            barang tujuan. Barang sumber dihapus setelah
                            berhasil.
                        </p>
                        {!data?.migrationReady ? (
                            <p className="gs-warning">
                                Migrasi belum siap. Skema penyesuaian pembukaan
                                stok belum tersedia.
                            </p>
                        ) : null}
                        <label>Barang Sumber</label>
                        <ul className="gs-migration-list">
                            {selectedItems.map((item) => (
                                <li key={item.id}>
                                    {item.category || "Tanpa Kategori"} /{" "}
                                    {itemLabel(item)} (#{item.id}), stok{" "}
                                    {stockNumber(item.stock)}
                                </li>
                            ))}
                        </ul>
                        {migrationUnits.size > 1 ? (
                            <p className="gs-warning">
                                Pilih barang sumber dengan satuan yang sama.
                            </p>
                        ) : null}
                        <label htmlFor="gs-migration-category">
                            Kategori Tujuan
                        </label>
                        <select
                            id="gs-migration-category"
                            {...migrationForm.register("category_id", {
                                required: true,
                            })}
                            onChange={(event) => {
                                migrationForm.setValue(
                                    "category_id",
                                    event.target.value,
                                    { shouldValidate: true },
                                );
                                migrationForm.setValue("target_id", "", {
                                    shouldValidate: true,
                                });
                            }}
                        >
                            <option value="">Pilih kategori tujuan</option>
                            {migrationCategories.map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.name}
                                </option>
                            ))}
                        </select>
                        <label htmlFor="gs-migration-target">
                            Barang Tujuan
                        </label>
                        <select
                            id="gs-migration-target"
                            {...migrationForm.register("target_id", {
                                required: true,
                            })}
                            disabled={!migrationCategory}
                        >
                            <option value="">
                                {migrationCategory
                                    ? "Pilih barang tujuan"
                                    : "Pilih kategori terlebih dahulu"}
                            </option>
                            {migrationTargets.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.category || "Tanpa Kategori"} /{" "}
                                    {itemLabel(item)} (#{item.id}), stok{" "}
                                    {stockNumber(item.stock)}
                                </option>
                            ))}
                        </select>
                        {migrationTarget
                            ? (() => {
                                  const target = migrationItems.find(
                                      (item) =>
                                          String(item.id) === migrationTarget,
                                  );
                                  const sourceTotal = selectedItems.reduce(
                                      (sum, item) => sum + Number(item.stock),
                                      0,
                                  );
                                  return (
                                      <p>
                                          Stok tercatat: sumber{" "}
                                          {stockNumber(sourceTotal)} + tujuan{" "}
                                          {stockNumber(target?.stock)} ={" "}
                                          {stockNumber(
                                              sourceTotal +
                                                  Number(target?.stock),
                                          )}{" "}
                                          {target?.unit_type}. Saldo bulanan
                                          dihitung ulang dari riwayat.
                                      </p>
                                  );
                              })()
                            : null}
                        <div className="gs-modal-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                loading={saving}
                                disabled={
                                    !data?.migrationReady ||
                                    !selectedItems.length ||
                                    selectedItems.length > 200 ||
                                    migrationUnits.size !== 1 ||
                                    !migrationTarget
                                }
                            >
                                Gabungkan dan Hapus Sumber
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {modal === "link" ? (
                <Modal
                    title="Hubungkan Master Stok Opname"
                    size="small"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                >
                    <form
                        className="gs-modal-form"
                        onSubmit={linkForm.handleSubmit(saveLink)}
                    >
                        {error ? <p className="page-error">{error}</p> : null}
                        <p>
                            {data?.storeName} —{" "}
                            <strong>
                                {linkItem ? itemLabel(linkItem) : ""}
                            </strong>
                        </p>
                        <label htmlFor="gs-link-target">
                            Master Stok Opname
                        </label>
                        <select
                            id="gs-link-target"
                            {...linkForm.register("master_id")}
                        >
                            <option value="0">
                                Belum terhubung / lepaskan hubungan
                            </option>
                            {(currentLink?.master_id
                                ? data?.masterOptions || []
                                : linkOptions
                            ).map((item) => (
                                <option
                                    key={item.id}
                                    value={item.id}
                                    disabled={
                                        (occupiedMasters.has(String(item.id)) &&
                                            String(item.id) !==
                                                String(
                                                    currentLink?.reference_id,
                                                )) ||
                                        item.unit_type !== linkItem?.unit_type
                                    }
                                >
                                    {item.category_name} / {itemLabel(item)}
                                </option>
                            ))}
                        </select>
                        <p>
                            Pilih master dengan satuan yang sama. Master yang
                            sudah dipakai barang lain di cabang ini tidak dapat
                            dipilih.
                        </p>
                        <div className="gs-modal-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Hubungan
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
        </div>
    );
}
