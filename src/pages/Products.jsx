import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import useAuth from "../auth/useAuth";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Products.css";

const emptyProduct = {
    name: "",
    category_id: "",
    unit_type: "PCS",
    track_stock: true,
    price: "0",
    stock: "0",
};

const emptyFinishing = {
    name: "",
    category_id: "",
    unit_type: "PCS",
    track_stock: true,
    price: "0",
    stock: "0",
};

const emptyCategory = { name: "" };

function globalVariantLabel(options) {
    try {
        const value =
            typeof options === "string" ? JSON.parse(options) : options;
        return Object.values(value || {}).join(" / ") || "Varian";
    } catch {
        return "Varian tidak tersedia";
    }
}

function variantOptionsKey(options) {
    try {
        const value =
            typeof options === "string" ? JSON.parse(options) : options;
        return JSON.stringify(
            Object.entries(value || {})
                .map(([key, item]) => [
                    key.trim().replace(/\s+/g, " ").toUpperCase(),
                    String(item).trim().replace(/\s+/g, " ").toUpperCase(),
                ])
                .sort(([left], [right]) => left.localeCompare(right)),
        );
    } catch {
        return "";
    }
}

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function formatNumber(value) {
    return new Intl.NumberFormat("id-ID").format(Number(value) || 0);
}

function tracksStock(row) {
    return row.track_stock != null
        ? Number(row.track_stock) === 1
        : row.unit_type !== "~";
}

function normalizeUnit(unit) {
    return { M2: "M", CM2: "CM", "~": "PCS" }[unit] || unit || "PCS";
}

function productForm(row) {
    return {
        name: row.name || "",
        category_id: row.category_id || "",
        unit_type: normalizeUnit(row.unit_type),
        track_stock: tracksStock(row),
        price: row.price ?? "0",
        stock: row.stock ?? "0",
    };
}

function buildQuery(storeId, filters) {
    const query = new URLSearchParams();
    if (storeId) query.set("store_id", storeId);
    if (filters.category_id) query.set("category_id", filters.category_id);
    if (filters.search) query.set("search", filters.search);
    query.set("limit", filters.limit);
    query.set("page", filters.page);
    return query.toString();
}

export default function Products() {
    const { administrator } = useAuth();
    const [data, setData] = useState({
        stores: [],
        current_store_id: null,
        categories: [],
        products: [],
        finishings: [],
        current_page: 1,
        total_pages: 1,
        total_items: 0,
    });
    const [storeId, setStoreId] = useState("");
    const [filters, setFilters] = useState({
        category_id: "0",
        search: "",
        limit: "25",
        page: "1",
    });
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [productFormVisible, setProductFormVisible] = useState(false);
    const [finishingFormVisible, setFinishingFormVisible] = useState(false);
    const [categoryFormVisible, setCategoryFormVisible] = useState(false);
    const [editingProductId, setEditingProductId] = useState(null);
    const [editingFinishingId, setEditingFinishingId] = useState(null);
    const productEditor = useForm({ defaultValues: emptyProduct });
    const finishingEditor = useForm({ defaultValues: emptyFinishing });
    const categoryEditor = useForm({ defaultValues: emptyCategory });
    const filterEditor = useForm({
        defaultValues: { search: "", category_id: "0", limit: "25" },
    });
    const bulkEditor = useForm({ defaultValues: { category_id: "" } });
    const copyEditor = useForm({ defaultValues: { store_ids: [] } });
    const productFinishingsEditor = useForm({
        defaultValues: { finishing_ids: [] },
    });
    const finishingMigrationEditor = useForm({
        defaultValues: { target_finishing_id: "" },
    });
    const globalLinkEditor = useForm({
        defaultValues: { global_id: "", variant_links: {} },
    });
    const productMigrationEditor = useForm({
        defaultValues: {
            target_product_id: "",
            variant_mapping: {},
            delete_source_products: false,
        },
    });
    const [selectedProductIds, setSelectedProductIds] = useState([]);
    const [bulkCategoryId, setBulkCategoryId] = useState("");
    const [copyRequest, setCopyRequest] = useState(null);
    const [copyTargets, setCopyTargets] = useState([]);
    const [finishingProductId, setFinishingProductId] = useState(null);
    const [selectedFinishingIds, setSelectedFinishingIds] = useState([]);
    const [finishingMigrationId, setFinishingMigrationId] = useState(null);
    const [targetFinishingId, setTargetFinishingId] = useState("");
    const [migrationSource, setMigrationSource] = useState(null);
    const [sourceVariants, setSourceVariants] = useState([]);
    const [targetProductId, setTargetProductId] = useState("");
    const [targetVariants, setTargetVariants] = useState([]);
    const [variantMapping, setVariantMapping] = useState({});
    const [deleteMigrationSource, setDeleteMigrationSource] = useState(false);
    const [migrationLoading, setMigrationLoading] = useState(false);
    const [globalLinkProduct, setGlobalLinkProduct] = useState(null);
    const [globalLinkData, setGlobalLinkData] = useState(null);
    const [globalLinkLoading, setGlobalLinkLoading] = useState(false);
    const [globalLinkSaving, setGlobalLinkSaving] = useState(false);
    const [globalLinkError, setGlobalLinkError] = useState("");
    const [globalLinkCategory, setGlobalLinkCategory] = useState("");
    const [globalLinkId, setGlobalLinkId] = useState("");
    const [globalVariantLinks, setGlobalVariantLinks] = useState({});
    const globalLinkRequest = useRef(0);
    const allAccess = administrator?.access === "ALL";

    const loadProducts = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/products?${buildQuery(storeId, filters)}`,
            );
            setData(result);
            setStoreId(
                (current) => current || String(result.current_store_id || ""),
            );
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, [storeId, filters]);

    useEffect(() => {
        let active = true;
        api.get(`/products?${buildQuery(storeId, filters)}`)
            .then((result) => {
                if (!active) return;
                setData(result);
                setStoreId(
                    (current) =>
                        current || String(result.current_store_id || ""),
                );
            })
            .catch((cause) => {
                if (active) setError(cause.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [storeId, filters]);

    function updateFilters(updater) {
        setLoading(true);
        setSelectedProductIds([]);
        setFilters(updater);
    }

    function changeStore(event) {
        setLoading(true);
        setSelectedProductIds([]);
        setBulkCategoryId("");
        setStoreId(event.target.value);
        updateFilters((current) => ({
            ...current,
            category_id: "0",
            page: "1",
        }));
    }

    function changeCategory(event) {
        updateFilters((current) => ({
            ...current,
            category_id: event.target.value,
            page: "1",
        }));
    }

    function submitSearch(values = filterEditor.getValues()) {
        updateFilters((current) => ({
            ...current,
            search: String(values.search ?? search).trim(),
            limit: values.limit || filters.limit,
            page: "1",
        }));
    }

    function openProduct(row = null) {
        setError("");
        setEditingProductId(row?.product_id || null);
        productEditor.reset(row ? productForm(row) : emptyProduct);
        setProductFormVisible(true);
    }

    function openFinishing(row = null) {
        setError("");
        setEditingFinishingId(row?.finishing_id || null);
        finishingEditor.reset(row ? productForm(row) : emptyFinishing);
        setFinishingFormVisible(true);
    }

    async function submitProductForm(values) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const path = editingProductId
                ? `/stores/${storeId}/products/${editingProductId}/update`
                : `/stores/${storeId}/products`;
            await api.post(path, {
                ...values,
                category_id: values.category_id || null,
                track_stock: values.track_stock ? 1 : 0,
            });
            setMessage(
                editingProductId
                    ? "Produk berhasil diperbarui."
                    : "Produk berhasil ditambahkan.",
            );
            setProductFormVisible(false);
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitFinishingForm(values) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const path = editingFinishingId
                ? `/stores/${storeId}/finishings/${editingFinishingId}/update`
                : `/stores/${storeId}/finishings`;
            await api.post(path, {
                ...values,
                category_id: values.category_id || null,
                track_stock: values.track_stock ? 1 : 0,
            });
            setMessage(
                editingFinishingId
                    ? "Finishing berhasil diperbarui."
                    : "Finishing berhasil ditambahkan.",
            );
            setFinishingFormVisible(false);
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitCategoryForm(values) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/categories`, values);
            setMessage("Kategori berhasil ditambahkan.");
            setCategoryFormVisible(false);
            categoryEditor.reset(emptyCategory);
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function deleteItem(type, id) {
        if (!window.confirm(`Hapus ${type} ini?`)) return;
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/${type}s/${id}/delete`, {});
            setMessage(
                `${type === "product" ? "Produk" : "Finishing"} berhasil dihapus.`,
            );
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        }
    }

    async function deleteCategoryItem(categoryId) {
        if (!window.confirm("Hapus kategori ini?")) return;
        setError("");
        setMessage("");
        try {
            await api.post(
                `/stores/${storeId}/categories/${categoryId}/delete`,
                {},
            );
            setMessage("Kategori berhasil dihapus.");
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        }
    }

    function toggleProductSelection(productId) {
        const id = String(productId);
        setSelectedProductIds((current) =>
            current.includes(id)
                ? current.filter((value) => value !== id)
                : [...current, id],
        );
    }

    function togglePageSelection(checked) {
        const pageIds = data.products.map((row) => String(row.product_id));
        setSelectedProductIds((current) => {
            const remaining = current.filter((id) => !pageIds.includes(id));
            return checked ? [...remaining, ...pageIds] : remaining;
        });
    }

    function openCopy(type, ids) {
        setError("");
        setCopyRequest({ type, ids: ids.map(String) });
        setCopyTargets([]);
    }

    async function submitCopy() {
        if (!copyRequest || !copyTargets.length) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const kind =
                copyRequest.type === "product" ? "products" : "finishings";
            const result = await api.post(`/stores/${storeId}/${kind}/copy`, {
                [copyRequest.type === "product"
                    ? "product_ids"
                    : "finishing_ids"]: copyRequest.ids,
                target_store_ids: copyTargets,
            });
            setCopyRequest(null);
            const copiedCount =
                copyRequest.type === "product"
                    ? result.products
                    : result.finishings;
            const itemLabel =
                copyRequest.type === "product" ? "produk" : "finishing";
            setMessage(
                `${formatNumber(copiedCount || 0)} ${itemLabel} disalin; ${formatNumber(result.skipped || 0)} data yang sudah tersedia dilewati.`,
            );
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function openProductFinishings(row) {
        setError("");
        setFinishingProductId(row.product_id);
        setSelectedFinishingIds(
            (data.product_finishing_links || [])
                .filter(
                    (item) =>
                        Number(item.product_id) === Number(row.product_id),
                )
                .map((item) => String(item.finishing_id)),
        );
    }

    async function submitProductFinishings() {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(
                `/stores/${storeId}/products/${finishingProductId}/finishings`,
                {
                    finishing_ids: selectedFinishingIds,
                },
            );
            setFinishingProductId(null);
            setMessage("Pengaturan finishing produk berhasil disimpan.");
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitFinishingMigration(
        values = finishingMigrationEditor.getValues(),
    ) {
        setTargetFinishingId(values.target_finishing_id || targetFinishingId);
        const target = values.target_finishing_id || targetFinishingId;
        if (!finishingMigrationId || !target) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/finishings/migrate`, {
                source_finishing_id: finishingMigrationId,
                target_finishing_id: target,
            });
            setFinishingMigrationId(null);
            setMessage("Referensi finishing berhasil dimigrasikan.");
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function openProductMigration(row) {
        setMigrationSource(row);
        setSourceVariants([]);
        setTargetProductId("");
        setTargetVariants([]);
        setVariantMapping({});
        setDeleteMigrationSource(false);
        setMigrationLoading(true);
        setError("");
        try {
            const variants = await api.get(
                `/stores/${storeId}/products/${row.product_id}/variants`,
            );
            setSourceVariants(variants || []);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setMigrationLoading(false);
        }
    }

    async function changeMigrationTarget(event) {
        const id = event.target.value;
        setError("");
        setTargetProductId(id);
        setTargetVariants([]);
        setVariantMapping({});
        if (!id) return;
        setMigrationLoading(true);
        try {
            const variants = await api.get(
                `/stores/${storeId}/products/${id}/variants`,
            );
            setTargetVariants(variants || []);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setMigrationLoading(false);
        }
    }

    async function loadGlobalLinkOptions(
        row,
        targetGlobalId = "",
        preferredCategory = "",
    ) {
        const requestId = ++globalLinkRequest.current;
        setGlobalLinkLoading(true);
        setGlobalLinkError("");
        try {
            const query = new URLSearchParams({
                store_id: String(storeId),
                product_id: String(row.product_id),
            });
            if (targetGlobalId !== "") query.set("global_id", targetGlobalId);
            const result = await api.get(
                `/global-products/link-options?${query}`,
            );
            if (requestId !== globalLinkRequest.current) return;
            setGlobalLinkData(result);
            const compatible = (result.globals || []).filter(
                (item) =>
                    normalizeUnit(item.unit_type) ===
                    normalizeUnit(result.local.unit_type),
            );
            const categories = [
                ...new Set(compatible.map((item) => item.category || "")),
            ];
            const selectedId = String(result.global_id || targetGlobalId || "");
            const selected = compatible.find(
                (item) => String(item.id) === selectedId,
            );
            const categoryValue =
                preferredCategory && categories.includes(preferredCategory)
                    ? preferredCategory
                    : selected
                      ? selected.category || ""
                      : categories.includes(result.local.category || "")
                        ? result.local.category || ""
                        : categories[0] || "";
            setGlobalLinkCategory(categoryValue);
            setGlobalLinkId(
                selected ? String(selected.id) : selectedId === "0" ? "0" : "",
            );
            const targets = result.variants || [];
            const mapped = Object.fromEntries(
                (result.local_variants || []).map((localVariant) => {
                    const direct =
                        selected &&
                        String(result.local.global_product_id) ===
                            String(selected.id)
                            ? targets.find(
                                  (item) =>
                                      String(item.id) ===
                                      String(localVariant.global_variant_id),
                              )
                            : null;
                    const matches = targets.filter(
                        (item) =>
                            variantOptionsKey(item.options_json) ===
                            variantOptionsKey(localVariant.options_json),
                    );
                    return [
                        localVariant.id,
                        direct
                            ? String(direct.id)
                            : matches.length === 1
                              ? String(matches[0].id)
                              : "",
                    ];
                }),
            );
            setGlobalVariantLinks(mapped);
        } catch (cause) {
            if (requestId === globalLinkRequest.current)
                setGlobalLinkError(cause.message);
        } finally {
            if (requestId === globalLinkRequest.current)
                setGlobalLinkLoading(false);
        }
    }

    function openGlobalLink(row) {
        setGlobalLinkProduct(row);
        setGlobalLinkData(null);
        setGlobalLinkCategory("");
        setGlobalLinkId("");
        setGlobalVariantLinks({});
        setGlobalLinkError("");
        void loadGlobalLinkOptions(row);
    }

    function changeGlobalLinkTarget(targetId) {
        setGlobalLinkId(targetId);
        setGlobalVariantLinks({});
        if (targetId === "0" || !targetId || !globalLinkProduct) return;
        void loadGlobalLinkOptions(
            globalLinkProduct,
            targetId,
            globalLinkCategory,
        );
    }

    async function submitGlobalLink() {
        if (!globalLinkProduct || globalLinkId === "" || globalLinkLoading)
            return;
        setGlobalLinkSaving(true);
        setGlobalLinkError("");
        try {
            await api.post("/global-products", {
                command: "link",
                global_id: globalLinkId,
                store_id: storeId,
                product_id: globalLinkProduct.product_id,
                variant_links: Object.fromEntries(
                    (globalLinkData?.local_variants || []).map((variant) => [
                        variant.id,
                        globalLinkId === "0"
                            ? ""
                            : globalVariantLinks[variant.id] || "",
                    ]),
                ),
            });
            setGlobalLinkProduct(null);
            setMessage("Hubungan produk ke Master Produk berhasil diperbarui.");
            await loadProducts();
        } catch (cause) {
            setGlobalLinkError(cause.message);
        } finally {
            setGlobalLinkSaving(false);
        }
    }

    async function submitProductMigration() {
        if (!migrationSource || !targetProductId) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const body = {
                source_product_id: migrationSource.product_id,
                target_product_id: targetProductId,
                delete_source_products: deleteMigrationSource ? 1 : 0,
            };
            if (sourceVariants.length && targetVariants.length) {
                body.source_variant_ids = Object.fromEntries(
                    sourceVariants.map((variant) => [
                        variant.id,
                        variantMapping[variant.id] || "",
                    ]),
                );
            } else if (!sourceVariants.length && targetVariants.length) {
                body.target_variant_id = variantMapping.default || "";
            }
            await api.post(`/stores/${storeId}/products/migrate`, body);
            setMigrationSource(null);
            setMessage("Item order berhasil dimigrasikan ke produk tujuan.");
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function updateSelectedCategory(values = bulkEditor.getValues()) {
        const category = values.category_id || bulkCategoryId;
        if (!selectedProductIds.length || !category) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/products/bulk-category`, {
                product_ids: selectedProductIds,
                category_id: category,
            });
            setSelectedProductIds([]);
            setBulkCategoryId("");
            setMessage("Kategori produk terpilih berhasil diperbarui.");
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function deleteSelectedProducts() {
        if (!selectedProductIds.length) return;
        if (
            !window.confirm(
                `Hapus ${selectedProductIds.length} produk terpilih? Produk yang masih dipakai di order akan dilewati.`,
            )
        )
            return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await api.post(
                `/stores/${storeId}/products/bulk-delete`,
                {
                    product_ids: selectedProductIds,
                },
            );
            setSelectedProductIds([]);
            setMessage(
                `${formatNumber(result.deleted || 0)} produk dihapus; ${formatNumber(result.skipped || 0)} produk yang masih dipakai dilewati.`,
            );
            await loadProducts();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function refreshCache() {
        setError("");
        setMessage("");
        try {
            await api.post("/products/refresh-cache", { scope: "all" });
            setMessage("Cache semua cabang berhasil diperbarui.");
        } catch (cause) {
            setError(cause.message);
        }
    }

    async function refreshStoreCache() {
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/products/refresh-cache`, {});
            setMessage("Cache toko berhasil diperbarui.");
        } catch (cause) {
            setError(cause.message);
        }
    }

    const currentStore = data.stores.find(
        (store) => String(store.store_id) === String(storeId),
    );

    return (
        <div>
            <PageHeader
                className="products-page-header"
                title="Data Produk & Finishing"
                actions={
                    <>
                        {allAccess ? (
                            <>
                                <Button variant="info" onClick={refreshCache}>
                                    <Icon name="sync-alt" /> Update Cache Semua
                                    Cabang
                                </Button>
                                {storeId ? (
                                    <Button
                                        variant="info"
                                        onClick={refreshStoreCache}
                                    >
                                        <Icon name="sync-alt" /> Update Cache
                                    </Button>
                                ) : null}
                            </>
                        ) : null}
                        {storeId ? (
                            <>
                                <Link
                                    className="button button-secondary"
                                    to={`/price-tiers?store_id=${storeId}&category_id=${filters.category_id}`}
                                >
                                    <Icon name="layer-group" /> Harga Bertingkat
                                </Link>
                                <Link
                                    className="button button-secondary"
                                    to={`/promotions?store_id=${storeId}&category_id=${filters.category_id}`}
                                >
                                    <Icon name="gift" /> Promo Beli Gratis
                                </Link>
                                <Link
                                    className="button button-secondary"
                                    to={`/product-variants?store_id=${storeId}&category_id=${filters.category_id}`}
                                >
                                    <Icon name="list" /> Varian Produk
                                </Link>
                                <Link
                                    className="button button-secondary"
                                    to={`/package-prices?store_id=${storeId}`}
                                >
                                    <Icon name="boxes-stacked" /> Harga Paket
                                </Link>
                                <Link
                                    className="button button-secondary"
                                    to={`/laser-conversions?store_id=${storeId}`}
                                >
                                    <Icon name="print" /> Konversi Print Laser
                                </Link>
                                <Button
                                    onClick={() => {
                                        setError("");
                                        setCategoryFormVisible(true);
                                    }}
                                >
                                    <Icon name="tags" /> Tambah Kategori
                                </Button>
                                <Button onClick={() => openProduct()}>
                                    <Icon name="box" /> Tambah Produk
                                </Button>
                                <Button
                                    variant="success"
                                    onClick={() => openFinishing()}
                                >
                                    <Icon name="layer-group" /> Tambah Finishing
                                </Button>
                            </>
                        ) : null}
                    </>
                }
            />
            {message ? <p className="page-success">{message}</p> : null}
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <section className="product-filter-card">
                <form onSubmit={filterEditor.handleSubmit(submitSearch)}>
                    <div className="product-filter-field">
                        <label htmlFor="product-store">Pilih Toko</label>
                        <select
                            id="product-store"
                            value={storeId}
                            onChange={changeStore}
                        >
                            {!data.stores.length ? (
                                <option value="">
                                    Tidak ada toko tersedia
                                </option>
                            ) : null}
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
                    <div className="product-filter-field">
                        <label htmlFor="product-category">Kategori</label>
                        <select
                            id="product-category"
                            {...filterEditor.register("category_id")}
                            value={filters.category_id}
                            onChange={(event) => {
                                filterEditor.setValue(
                                    "category_id",
                                    event.target.value,
                                );
                                changeCategory(event);
                            }}
                        >
                            <option value="0">Semua Kategori</option>
                            {data.categories.map((item) => (
                                <option
                                    key={item.category_id}
                                    value={item.category_id}
                                >
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="product-filter-field product-search-field">
                        <label htmlFor="product-search">Cari Data</label>
                        <input
                            id="product-search"
                            {...filterEditor.register("search")}
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                filterEditor.setValue(
                                    "search",
                                    event.target.value,
                                );
                            }}
                            placeholder="Ketik nama produk, varian, atau finishing..."
                        />
                    </div>
                    <div className="product-filter-field">
                        <label htmlFor="product-limit">
                            Tampilkan (Produk)
                        </label>
                        <select
                            id="product-limit"
                            {...filterEditor.register("limit")}
                            value={filters.limit}
                            onChange={(event) => {
                                filterEditor.setValue(
                                    "limit",
                                    event.target.value,
                                );
                                updateFilters((current) => ({
                                    ...current,
                                    limit: event.target.value,
                                    page: "1",
                                }));
                            }}
                        >
                            <option value="25">25</option>
                            <option value="50">50</option>
                            <option value="100">100</option>
                        </select>
                    </div>
                    <Button type="submit">
                        <Icon name="search" /> Cari
                    </Button>
                </form>
            </section>

            {productFormVisible ? (
                <Modal
                    title={
                        editingProductId ? "Edit Produk" : "Tambah Produk Baru"
                    }
                    onClose={() => setProductFormVisible(false)}
                    closeDisabled={saving}
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        onSubmit={productEditor.handleSubmit(submitProductForm)}
                    >
                        <label htmlFor="product-name">Nama Produk</label>
                        <input
                            id="product-name"
                            {...productEditor.register("name", {
                                required: true,
                            })}
                            required
                        />
                        <label htmlFor="product-form-category">Kategori</label>
                        <select
                            id="product-form-category"
                            {...productEditor.register("category_id")}
                        >
                            <option value="">-- Tanpa Kategori --</option>
                            {data.categories.map((item) => (
                                <option
                                    key={item.category_id}
                                    value={item.category_id}
                                >
                                    {item.name}
                                </option>
                            ))}
                        </select>
                        <label htmlFor="product-unit">Satuan</label>
                        <select
                            id="product-unit"
                            {...productEditor.register("unit_type")}
                        >
                            <option value="PCS">PCS</option>
                            <option value="MENIT">MENIT</option>
                            <option value="KG">KG</option>
                            <option value="M">M</option>
                            <option value="CM">CM</option>
                        </select>
                        <label htmlFor="product-price">Harga Jual (Rp)</label>
                        <input
                            id="product-price"
                            type="number"
                            min="0"
                            step="0.01"
                            {...productEditor.register("price", {
                                required: true,
                            })}
                            required
                        />
                        <label htmlFor="product-stock">Stok</label>
                        <input
                            id="product-stock"
                            type="number"
                            step="0.0001"
                            {...productEditor.register("stock", {
                                required: true,
                            })}
                            required
                        />
                        <label className="product-checkbox">
                            <input
                                type="checkbox"
                                {...productEditor.register("track_stock")}
                            />
                            Kelola stok
                        </label>
                        <div className="product-form-actions">
                            <Button type="submit" loading={saving}>
                                {editingProductId
                                    ? "Simpan Perubahan"
                                    : "Simpan Produk"}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setProductFormVisible(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {finishingFormVisible ? (
                <Modal
                    title={
                        editingFinishingId
                            ? "Edit Finishing"
                            : "Tambah Finishing Baru"
                    }
                    onClose={() => setFinishingFormVisible(false)}
                    closeDisabled={saving}
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        onSubmit={finishingEditor.handleSubmit(
                            submitFinishingForm,
                        )}
                    >
                        <label htmlFor="finishing-name">Nama Finishing</label>
                        <input
                            id="finishing-name"
                            {...finishingEditor.register("name", {
                                required: true,
                            })}
                            required
                        />
                        <label htmlFor="finishing-category">Kategori</label>
                        <select
                            id="finishing-category"
                            {...finishingEditor.register("category_id")}
                        >
                            <option value="">-- Tanpa Kategori --</option>
                            {data.categories.map((item) => (
                                <option
                                    key={item.category_id}
                                    value={item.category_id}
                                >
                                    {item.name}
                                </option>
                            ))}
                        </select>
                        <label htmlFor="finishing-unit">Satuan</label>
                        <select
                            id="finishing-unit"
                            {...finishingEditor.register("unit_type")}
                        >
                            <option value="PCS">PCS</option>
                            <option value="MENIT">MENIT</option>
                            <option value="KG">KG</option>
                            <option value="M">M</option>
                            <option value="CM">CM</option>
                        </select>
                        <label htmlFor="finishing-price">Harga Jual (Rp)</label>
                        <input
                            id="finishing-price"
                            type="number"
                            min="0"
                            step="0.01"
                            {...finishingEditor.register("price", {
                                required: true,
                            })}
                            required
                        />
                        <label htmlFor="finishing-stock">Stok</label>
                        <input
                            id="finishing-stock"
                            type="number"
                            step="0.0001"
                            {...finishingEditor.register("stock", {
                                required: true,
                            })}
                            required
                        />
                        <label className="product-checkbox">
                            <input
                                type="checkbox"
                                {...finishingEditor.register("track_stock")}
                            />
                            Kelola stok
                        </label>
                        <div className="product-form-actions">
                            <Button type="submit" loading={saving}>
                                {editingFinishingId
                                    ? "Simpan Perubahan"
                                    : "Simpan Finishing"}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setFinishingFormVisible(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {categoryFormVisible ? (
                <Modal
                    title="Tambah Kategori"
                    onClose={() => setCategoryFormVisible(false)}
                    closeDisabled={saving}
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        onSubmit={categoryEditor.handleSubmit(
                            submitCategoryForm,
                        )}
                    >
                        <label htmlFor="category-name">Nama Kategori</label>
                        <input
                            id="category-name"
                            {...categoryEditor.register("name", {
                                required: true,
                            })}
                            required
                        />
                        <div className="product-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Kategori
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setCategoryFormVisible(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {loading ? <p className="page-loading">Memuat katalog...</p> : null}
            {!loading ? (
                <>
                    <section className="product-table-card" id="daftar-produk">
                        <header>
                            <h2>
                                <Icon name="box" /> Daftar Produk
                            </h2>
                            <span>
                                {currentStore?.name || "Toko"} ·{" "}
                                {data.total_items} produk
                            </span>
                        </header>
                        {data.products.length ? (
                            <form
                                className="product-bulk-actions"
                                onSubmit={bulkEditor.handleSubmit(
                                    updateSelectedCategory,
                                )}
                            >
                                <label htmlFor="bulk-product-category">
                                    Kategori tujuan
                                </label>
                                <select
                                    id="bulk-product-category"
                                    {...bulkEditor.register("category_id")}
                                    value={bulkCategoryId}
                                    onChange={(event) => {
                                        bulkEditor.setValue(
                                            "category_id",
                                            event.target.value,
                                        );
                                        setBulkCategoryId(event.target.value);
                                    }}
                                >
                                    <option value="">Pilih kategori</option>
                                    {data.categories.map((item) => (
                                        <option
                                            key={item.category_id}
                                            value={item.category_id}
                                        >
                                            {item.name}
                                        </option>
                                    ))}
                                </select>
                                <Button
                                    type="submit"
                                    variant="warning"
                                    disabled={
                                        saving ||
                                        !selectedProductIds.length ||
                                        !bulkCategoryId
                                    }
                                >
                                    Ganti Kategori
                                </Button>
                                <Button
                                    type="button"
                                    variant="danger"
                                    disabled={
                                        saving || !selectedProductIds.length
                                    }
                                    onClick={deleteSelectedProducts}
                                >
                                    Hapus Terpilih
                                </Button>
                                <Button
                                    type="button"
                                    variant="info"
                                    disabled={
                                        saving || !selectedProductIds.length
                                    }
                                    onClick={() =>
                                        openCopy("product", selectedProductIds)
                                    }
                                >
                                    Salin ke Cabang
                                </Button>
                                <small aria-live="polite">
                                    {selectedProductIds.length} produk dipilih.
                                </small>
                            </form>
                        ) : null}
                        <div className="product-table-scroll">
                            <Table className="catalog-products-table">
                                <thead>
                                    <tr>
                                        <th className="product-select-column">
                                            <input
                                                type="checkbox"
                                                checked={
                                                    data.products.length > 0 &&
                                                    data.products.every((row) =>
                                                        selectedProductIds.includes(
                                                            String(
                                                                row.product_id,
                                                            ),
                                                        ),
                                                    )
                                                }
                                                onChange={(event) =>
                                                    togglePageSelection(
                                                        event.target.checked,
                                                    )
                                                }
                                                aria-label="Pilih semua produk pada halaman ini"
                                            />
                                        </th>
                                        <th>No</th>
                                        <th>ID Produk</th>
                                        <th>Kategori</th>
                                        <th>Nama Produk</th>
                                        <th>Master Produk</th>
                                        <th>Harga</th>
                                        <th>Stok</th>
                                        <th>Varian</th>
                                        <th>Item Order</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.products.length ? (
                                        data.products.map((row, index) => (
                                            <tr key={row.product_id}>
                                                <td className="product-select-column">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedProductIds.includes(
                                                            String(
                                                                row.product_id,
                                                            ),
                                                        )}
                                                        onChange={() =>
                                                            toggleProductSelection(
                                                                row.product_id,
                                                            )
                                                        }
                                                        aria-label={`Pilih produk ${row.name}`}
                                                    />
                                                </td>
                                                <td>
                                                    {(Number(
                                                        data.current_page,
                                                    ) -
                                                        1) *
                                                        Number(data.limit) +
                                                        index +
                                                        1}
                                                </td>
                                                <td>{row.product_id}</td>
                                                <td>
                                                    <span className="category-badge">
                                                        {row.category ||
                                                            "Tanpa Kategori"}
                                                    </span>
                                                </td>
                                                <td>
                                                    <strong>{row.name}</strong>
                                                    {row.unit_type &&
                                                    row.unit_type !== "~" ? (
                                                        <small>
                                                            {" "}
                                                            ({row.unit_type})
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {row.global_product ? (
                                                        <>
                                                            <strong>
                                                                {allAccess ? (
                                                                    <Link
                                                                        to={`/global-products?tab=prices&global_id=${row.global_product.global_product_id}&store_id=${storeId}`}
                                                                    >
                                                                        {
                                                                            row
                                                                                .global_product
                                                                                .global_name
                                                                        }
                                                                    </Link>
                                                                ) : (
                                                                    row
                                                                        .global_product
                                                                        .global_name
                                                                )}
                                                            </strong>
                                                            <small>
                                                                Maklun:{" "}
                                                                {formatRupiah(
                                                                    row
                                                                        .global_product
                                                                        .reasonable_price,
                                                                )}
                                                                <br />
                                                                Kegagalan:{" "}
                                                                {data.global_failure_prices_ready
                                                                    ? formatRupiah(
                                                                          row
                                                                              .global_product
                                                                              .failed_price,
                                                                      )
                                                                    : "Belum disiapkan"}
                                                            </small>
                                                        </>
                                                    ) : (
                                                        <small className="product-warning">
                                                            {!data.global_products_ready
                                                                ? "Belum disiapkan"
                                                                : row.global_product_id
                                                                  ? "Master tidak tersedia"
                                                                  : "Belum terhubung"}
                                                        </small>
                                                    )}
                                                </td>
                                                <td>
                                                    {formatRupiah(row.price)}
                                                </td>
                                                <td>
                                                    {tracksStock(row)
                                                        ? formatNumber(
                                                              row.stock,
                                                          )
                                                        : "Tanpa batas"}
                                                </td>
                                                <td>
                                                    {formatNumber(
                                                        row.variant_count,
                                                    )}
                                                </td>
                                                <td>
                                                    {formatNumber(
                                                        row.order_item_count,
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="product-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openProduct(row)
                                                            }
                                                        >
                                                            <Icon name="pen" />{" "}
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() =>
                                                                deleteItem(
                                                                    "product",
                                                                    row.product_id,
                                                                )
                                                            }
                                                        >
                                                            <Icon name="trash" />{" "}
                                                            Hapus
                                                        </Button>
                                                        <Link
                                                            className="button button-secondary"
                                                            to={`/product-variants?store_id=${storeId}&category_id=${row.category_id || 0}&product_id=${row.product_id}`}
                                                        >
                                                            Edit Varian
                                                        </Link>
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openCopy(
                                                                    "product",
                                                                    [
                                                                        row.product_id,
                                                                    ],
                                                                )
                                                            }
                                                        >
                                                            <Icon name="copy" />{" "}
                                                            Salin
                                                        </Button>
                                                        {allAccess &&
                                                        data.global_products_ready ? (
                                                            <Button
                                                                variant="info"
                                                                onClick={() =>
                                                                    openGlobalLink(
                                                                        row,
                                                                    )
                                                                }
                                                            >
                                                                <Icon name="link" />{" "}
                                                                {row.global_product
                                                                    ? "Ubah Hubungan"
                                                                    : "Hubungkan Master"}
                                                            </Button>
                                                        ) : null}
                                                        <Button
                                                            variant="warning"
                                                            disabled={
                                                                !Number(
                                                                    row.order_item_count,
                                                                )
                                                            }
                                                            onClick={() =>
                                                                openProductMigration(
                                                                    row,
                                                                )
                                                            }
                                                            title={
                                                                !Number(
                                                                    row.order_item_count,
                                                                )
                                                                    ? "Tidak ada item order untuk dimigrasikan"
                                                                    : "Pindahkan item order ke produk lain"
                                                            }
                                                        >
                                                            <Icon name="exchange-alt" />{" "}
                                                            Migrasi
                                                        </Button>
                                                        {data.finishing_settings_ready ? (
                                                            <Button
                                                                variant="info"
                                                                onClick={() =>
                                                                    openProductFinishings(
                                                                        row,
                                                                    )
                                                                }
                                                            >
                                                                <Icon name="layer-group" />{" "}
                                                                Atur Finishing
                                                            </Button>
                                                        ) : null}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="11"
                                                className="product-empty"
                                            >
                                                Tidak ada produk ditemukan
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                        {data.total_pages > 1 ? (
                            <div className="product-pagination">
                                <span>
                                    Menampilkan total{" "}
                                    {formatNumber(data.total_items)} produk
                                </span>
                                <div>
                                    <Button
                                        variant="secondary"
                                        disabled={
                                            Number(data.current_page) <= 1
                                        }
                                        onClick={() =>
                                            updateFilters((current) => ({
                                                ...current,
                                                page: String(
                                                    Number(current.page) - 1,
                                                ),
                                            }))
                                        }
                                    >
                                        ‹
                                    </Button>
                                    {Array.from(
                                        { length: data.total_pages },
                                        (_, index) => index + 1,
                                    )
                                        .filter(
                                            (page) =>
                                                page >=
                                                    Number(data.current_page) -
                                                        2 &&
                                                page <=
                                                    Number(data.current_page) +
                                                        2,
                                        )
                                        .map((page) => (
                                            <Button
                                                key={page}
                                                variant={
                                                    page ===
                                                    Number(data.current_page)
                                                        ? "primary"
                                                        : "secondary"
                                                }
                                                onClick={() =>
                                                    updateFilters(
                                                        (current) => ({
                                                            ...current,
                                                            page: String(page),
                                                        }),
                                                    )
                                                }
                                            >
                                                {page}
                                            </Button>
                                        ))}
                                    <Button
                                        variant="secondary"
                                        disabled={
                                            Number(data.current_page) >=
                                            data.total_pages
                                        }
                                        onClick={() =>
                                            updateFilters((current) => ({
                                                ...current,
                                                page: String(
                                                    Number(current.page) + 1,
                                                ),
                                            }))
                                        }
                                    >
                                        ›
                                    </Button>
                                </div>
                            </div>
                        ) : null}
                    </section>

                    <section className="product-table-card">
                        <header>
                            <h2>
                                <Icon name="layer-group" /> Daftar Finishing
                            </h2>
                            <span>{data.finishings.length} finishing</span>
                        </header>
                        <div className="product-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Kategori</th>
                                        <th>Nama Finishing</th>
                                        <th>Master Finishing</th>
                                        <th>Harga</th>
                                        <th>Stok</th>
                                        <th>Jumlah Item Order</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.finishings.length ? (
                                        data.finishings.map((row, index) => (
                                            <tr key={row.finishing_id}>
                                                <td>{index + 1}</td>
                                                <td>
                                                    <span className="category-badge">
                                                        {row.category ||
                                                            "Tanpa Kategori"}
                                                    </span>
                                                </td>
                                                <td>
                                                    <strong>{row.name}</strong>
                                                    {row.unit_type &&
                                                    row.unit_type !== "~" ? (
                                                        <small>
                                                            {" "}
                                                            ({row.unit_type})
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {row.global_finishing ? (
                                                        <>
                                                            <strong>
                                                                {
                                                                    row
                                                                        .global_finishing
                                                                        .global_name
                                                                }
                                                            </strong>
                                                            <small>
                                                                Maklun:{" "}
                                                                {formatRupiah(
                                                                    row
                                                                        .global_finishing
                                                                        .reasonable_price,
                                                                )}
                                                                <br />
                                                                Kegagalan:{" "}
                                                                {formatRupiah(
                                                                    row
                                                                        .global_finishing
                                                                        .failed_price,
                                                                )}
                                                            </small>
                                                        </>
                                                    ) : (
                                                        <small className="product-warning">
                                                            {!data.global_finishings_ready
                                                                ? "Belum disiapkan"
                                                                : row.global_finishing_id
                                                                  ? "Master tidak tersedia"
                                                                  : "Belum terhubung"}
                                                        </small>
                                                    )}
                                                </td>
                                                <td>
                                                    {formatRupiah(row.price)}
                                                </td>
                                                <td>
                                                    {tracksStock(row)
                                                        ? formatNumber(
                                                              row.stock,
                                                          )
                                                        : "Tanpa batas"}
                                                </td>
                                                <td>
                                                    {formatNumber(
                                                        row.order_item_count,
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="product-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openFinishing(
                                                                    row,
                                                                )
                                                            }
                                                        >
                                                            <Icon name="pen" />{" "}
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() =>
                                                                deleteItem(
                                                                    "finishing",
                                                                    row.finishing_id,
                                                                )
                                                            }
                                                        >
                                                            <Icon name="trash" />{" "}
                                                            Hapus
                                                        </Button>
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openCopy(
                                                                    "finishing",
                                                                    [
                                                                        row.finishing_id,
                                                                    ],
                                                                )
                                                            }
                                                        >
                                                            <Icon name="copy" />{" "}
                                                            Salin
                                                        </Button>
                                                        <Button
                                                            variant="warning"
                                                            onClick={() => {
                                                                setError("");
                                                                setFinishingMigrationId(
                                                                    row.finishing_id,
                                                                );
                                                                setTargetFinishingId(
                                                                    "",
                                                                );
                                                            }}
                                                        >
                                                            <Icon name="exchange-alt" />{" "}
                                                            Migrasi
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="8"
                                                className="product-empty"
                                            >
                                                Tidak ada finishing ditemukan
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </section>

                    <section className="product-table-card">
                        <header>
                            <h2>
                                <Icon name="tags" /> Daftar Kategori
                            </h2>
                            <span>{data.categories.length} kategori</span>
                        </header>
                        <div className="product-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>No</th>
                                        <th>Category ID</th>
                                        <th>Nama Kategori</th>
                                        <th>Jumlah Produk</th>
                                        <th>Jumlah Finishing</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.categories.length ? (
                                        data.categories.map((row, index) => (
                                            <tr key={row.category_id}>
                                                <td>{index + 1}</td>
                                                <td>{row.category_id}</td>
                                                <td>{row.name}</td>
                                                <td>
                                                    {formatNumber(
                                                        row.product_count,
                                                    )}
                                                </td>
                                                <td>
                                                    {formatNumber(
                                                        row.finishing_count,
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="product-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                updateFilters(
                                                                    (
                                                                        current,
                                                                    ) => ({
                                                                        ...current,
                                                                        category_id:
                                                                            String(
                                                                                row.category_id,
                                                                            ),
                                                                        page: "1",
                                                                    }),
                                                                )
                                                            }
                                                        >
                                                            Lihat Produk
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            disabled={
                                                                Number(
                                                                    row.product_count,
                                                                ) > 0 ||
                                                                Number(
                                                                    row.finishing_count,
                                                                ) > 0
                                                            }
                                                            onClick={() =>
                                                                deleteCategoryItem(
                                                                    row.category_id,
                                                                )
                                                            }
                                                        >
                                                            Hapus
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="6"
                                                className="product-empty"
                                            >
                                                Tidak ada kategori pada toko ini
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </section>
                </>
            ) : null}
            {copyRequest ? (
                <Modal
                    title={`Salin ${copyRequest.type === "product" ? "Produk" : "Finishing"} ke Cabang`}
                    onClose={() => setCopyRequest(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form onSubmit={copyEditor.handleSubmit(submitCopy)}>
                        <fieldset className="copy-store-list">
                            <legend>Pilih cabang tujuan</legend>
                            {data.stores
                                .filter(
                                    (store) =>
                                        String(store.store_id) !==
                                        String(storeId),
                                )
                                .map((store) => (
                                    <label key={store.store_id}>
                                        <input
                                            type="checkbox"
                                            {...copyEditor.register(
                                                "store_ids",
                                            )}
                                            checked={copyTargets.includes(
                                                String(store.store_id),
                                            )}
                                            onChange={(event) =>
                                                setCopyTargets((current) =>
                                                    event.target.checked
                                                        ? [
                                                              ...current,
                                                              String(
                                                                  store.store_id,
                                                              ),
                                                          ]
                                                        : current.filter(
                                                              (id) =>
                                                                  id !==
                                                                  String(
                                                                      store.store_id,
                                                                  ),
                                                          ),
                                                )
                                            }
                                        />
                                        {store.name}
                                    </label>
                                ))}
                            {data.stores.every(
                                (store) =>
                                    String(store.store_id) === String(storeId),
                            ) ? (
                                <p className="page-loading">
                                    Tidak ada cabang lain yang tersedia.
                                </p>
                            ) : null}
                        </fieldset>
                        <div className="product-form-actions">
                            <Button
                                type="submit"
                                loading={saving}
                                disabled={!copyTargets.length}
                            >
                                Salin
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setCopyRequest(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {finishingProductId ? (
                <Modal
                    title="Atur Finishing Produk"
                    onClose={() => setFinishingProductId(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        onSubmit={productFinishingsEditor.handleSubmit(
                            submitProductFinishings,
                        )}
                    >
                        <fieldset className="copy-store-list">
                            <legend>
                                Pilih finishing yang tersedia untuk produk ini
                            </legend>
                            {(data.migration_finishings || data.finishings).map(
                                (item) => (
                                    <label key={item.finishing_id}>
                                        <input
                                            type="checkbox"
                                            {...productFinishingsEditor.register(
                                                "finishing_ids",
                                            )}
                                            checked={selectedFinishingIds.includes(
                                                String(item.finishing_id),
                                            )}
                                            onChange={(event) =>
                                                setSelectedFinishingIds(
                                                    (current) =>
                                                        event.target.checked
                                                            ? [
                                                                  ...current,
                                                                  String(
                                                                      item.finishing_id,
                                                                  ),
                                                              ]
                                                            : current.filter(
                                                                  (id) =>
                                                                      id !==
                                                                      String(
                                                                          item.finishing_id,
                                                                      ),
                                                              ),
                                                )
                                            }
                                        />
                                        {item.name}{" "}
                                        <small>
                                            (
                                            {item.category ||
                                                data.categories.find(
                                                    (category) =>
                                                        Number(
                                                            category.category_id,
                                                        ) ===
                                                        Number(
                                                            item.category_id,
                                                        ),
                                                )?.name ||
                                                "Tanpa Kategori"}
                                            )
                                        </small>
                                    </label>
                                ),
                            )}
                            {!data.finishings.length ? (
                                <p className="page-loading">
                                    Belum ada finishing pada toko ini.
                                </p>
                            ) : null}
                        </fieldset>
                        <div className="product-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setFinishingProductId(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {finishingMigrationId ? (
                <Modal
                    title="Migrasi Finishing"
                    onClose={() => setFinishingMigrationId(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        onSubmit={finishingMigrationEditor.handleSubmit(
                            submitFinishingMigration,
                        )}
                    >
                        <label htmlFor="target-finishing">
                            Gabungkan referensi ke finishing
                        </label>
                        <select
                            id="target-finishing"
                            {...finishingMigrationEditor.register(
                                "target_finishing_id",
                                { required: true },
                            )}
                            value={targetFinishingId}
                            onChange={(event) => {
                                finishingMigrationEditor.setValue(
                                    "target_finishing_id",
                                    event.target.value,
                                );
                                setTargetFinishingId(event.target.value);
                            }}
                            required
                        >
                            <option value="">Pilih finishing tujuan</option>
                            {(data.migration_finishings || data.finishings)
                                .filter(
                                    (item) =>
                                        Number(item.finishing_id) !==
                                        Number(finishingMigrationId),
                                )
                                .filter(
                                    (item) =>
                                        normalizeUnit(item.unit_type) ===
                                        normalizeUnit(
                                            (
                                                data.migration_finishings ||
                                                data.finishings
                                            ).find(
                                                (row) =>
                                                    Number(row.finishing_id) ===
                                                    Number(
                                                        finishingMigrationId,
                                                    ),
                                            )?.unit_type,
                                        ),
                                )
                                .map((item) => (
                                    <option
                                        key={item.finishing_id}
                                        value={item.finishing_id}
                                    >
                                        {item.name} (
                                        {item.category || "Tanpa Kategori"})
                                    </option>
                                ))}
                        </select>
                        <p className="modal-help-text">
                            Semua referensi finishing asal pada produk dan
                            transaksi akan diarahkan ke pilihan ini.
                        </p>
                        <div className="product-form-actions">
                            <Button
                                type="submit"
                                variant="warning"
                                loading={saving}
                            >
                                Migrasikan
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setFinishingMigrationId(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {globalLinkProduct ? (
                <Modal
                    title="Hubungkan Master Produk"
                    onClose={() => {
                        globalLinkRequest.current += 1;
                        setGlobalLinkProduct(null);
                    }}
                    closeDisabled={globalLinkSaving}
                    size="large"
                >
                    {globalLinkError ? (
                        <p className="page-error" role="alert">
                            {globalLinkError}
                        </p>
                    ) : null}
                    <form
                        className="global-product-link-form"
                        onSubmit={globalLinkEditor.handleSubmit(
                            submitGlobalLink,
                        )}
                    >
                        <p id="global-link-product-name">
                            <strong>{globalLinkProduct.name}</strong> (
                            {globalLinkProduct.unit_type})
                        </p>
                        {globalLinkLoading && !globalLinkData ? (
                            <p className="modal-help-text">
                                Memuat pilihan Master Produk...
                            </p>
                        ) : null}
                        {globalLinkData ? (
                            <>
                                <div className="global-product-link-fields">
                                    <div className="product-form-field">
                                        <label htmlFor="global-link-category">
                                            Kategori Master
                                        </label>
                                        <select
                                            id="global-link-category"
                                            value={globalLinkCategory}
                                            onChange={(event) => {
                                                setGlobalLinkCategory(
                                                    event.target.value,
                                                );
                                                setGlobalLinkId("");
                                                setGlobalVariantLinks({});
                                            }}
                                            disabled={globalLinkLoading}
                                        >
                                            {[
                                                ...new Set(
                                                    (
                                                        globalLinkData.globals ||
                                                        []
                                                    )
                                                        .filter(
                                                            (item) =>
                                                                normalizeUnit(
                                                                    item.unit_type,
                                                                ) ===
                                                                normalizeUnit(
                                                                    globalLinkData
                                                                        .local
                                                                        .unit_type,
                                                                ),
                                                        )
                                                        .map(
                                                            (item) =>
                                                                item.category ||
                                                                "",
                                                        ),
                                                ),
                                            ].map((value) => (
                                                <option
                                                    key={value || "__empty"}
                                                    value={value}
                                                >
                                                    {value || "Tanpa Kategori"}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="product-form-field">
                                        <label htmlFor="global-link-target">
                                            Master Produk
                                        </label>
                                        <select
                                            id="global-link-target"
                                            {...globalLinkEditor.register(
                                                "global_id",
                                                { required: true },
                                            )}
                                            value={globalLinkId}
                                            onChange={(event) => {
                                                globalLinkEditor.setValue(
                                                    "global_id",
                                                    event.target.value,
                                                );
                                                changeGlobalLinkTarget(
                                                    event.target.value,
                                                );
                                            }}
                                            disabled={globalLinkLoading}
                                            required
                                        >
                                            <option value="">
                                                Pilih Master Produk
                                            </option>
                                            {Number(
                                                globalLinkData.local
                                                    .global_product_id,
                                            ) > 0 ? (
                                                <option value="0">
                                                    Lepaskan hubungan
                                                </option>
                                            ) : null}
                                            {(globalLinkData.globals || [])
                                                .filter(
                                                    (item) =>
                                                        item.category ===
                                                            globalLinkCategory &&
                                                        normalizeUnit(
                                                            item.unit_type,
                                                        ) ===
                                                            normalizeUnit(
                                                                globalLinkData
                                                                    .local
                                                                    .unit_type,
                                                            ),
                                                )
                                                .map((item) => (
                                                    <option
                                                        key={item.id}
                                                        value={item.id}
                                                    >
                                                        {item.name} (
                                                        {item.unit_type})
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                </div>
                                {globalLinkLoading ? (
                                    <p className="modal-help-text">
                                        Memuat varian Master Produk...
                                    </p>
                                ) : null}
                                {globalLinkId &&
                                globalLinkId !== "0" &&
                                globalLinkData.local_variants?.length ? (
                                    <div className="global-product-link-variants">
                                        <div className="global-product-link-scroll">
                                            <Table>
                                                <thead>
                                                    <tr>
                                                        <th>Varian Lokal</th>
                                                        <th>Varian Global</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {globalLinkData.local_variants.map(
                                                        (variant) => (
                                                            <tr
                                                                key={variant.id}
                                                            >
                                                                <td>
                                                                    {globalVariantLabel(
                                                                        variant.options_json,
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    <select
                                                                        aria-label={`Varian global untuk ${globalVariantLabel(variant.options_json)}`}
                                                                        {...globalLinkEditor.register(
                                                                            `variant_links.${variant.id}`,
                                                                        )}
                                                                        value={
                                                                            globalVariantLinks[
                                                                                variant
                                                                                    .id
                                                                            ] ||
                                                                            ""
                                                                        }
                                                                        onChange={(
                                                                            event,
                                                                        ) => {
                                                                            globalLinkEditor.setValue(
                                                                                `variant_links.${variant.id}`,
                                                                                event
                                                                                    .target
                                                                                    .value,
                                                                            );
                                                                            setGlobalVariantLinks(
                                                                                (
                                                                                    current,
                                                                                ) => ({
                                                                                    ...current,
                                                                                    [variant.id]:
                                                                                        event
                                                                                            .target
                                                                                            .value,
                                                                                }),
                                                                            );
                                                                        }}
                                                                        disabled={
                                                                            globalLinkLoading
                                                                        }
                                                                    >
                                                                        <option value="">
                                                                            Ikuti
                                                                            harga
                                                                            dasar
                                                                            master
                                                                            produk
                                                                        </option>
                                                                        {(
                                                                            globalLinkData.variants ||
                                                                            []
                                                                        ).map(
                                                                            (
                                                                                variantOption,
                                                                            ) => (
                                                                                <option
                                                                                    key={
                                                                                        variantOption.id
                                                                                    }
                                                                                    value={
                                                                                        variantOption.id
                                                                                    }
                                                                                >
                                                                                    {globalVariantLabel(
                                                                                        variantOption.options_json,
                                                                                    )}
                                                                                </option>
                                                                            ),
                                                                        )}
                                                                    </select>
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )}
                                                </tbody>
                                            </Table>
                                        </div>
                                    </div>
                                ) : null}
                                {globalLinkId &&
                                globalLinkId !== "0" &&
                                !globalLinkData.local_variants?.length ? (
                                    <p className="modal-help-text">
                                        Produk lokal ini tidak memiliki varian;
                                        hanya hubungan produknya yang akan
                                        disimpan.
                                    </p>
                                ) : null}
                            </>
                        ) : null}
                        <div className="product-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={globalLinkSaving}
                                disabled={
                                    !globalLinkData ||
                                    globalLinkLoading ||
                                    globalLinkId === ""
                                }
                            >
                                Simpan Hubungan
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setGlobalLinkProduct(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {migrationSource ? (
                <Modal
                    title="Migrasi Item Order"
                    onClose={() => setMigrationSource(null)}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        onSubmit={productMigrationEditor.handleSubmit(
                            submitProductMigration,
                        )}
                    >
                        <label htmlFor="migration-target-product">
                            Produk tujuan
                        </label>
                        <select
                            id="migration-target-product"
                            {...productMigrationEditor.register(
                                "target_product_id",
                                { required: true },
                            )}
                            value={targetProductId}
                            onChange={(event) => {
                                productMigrationEditor.setValue(
                                    "target_product_id",
                                    event.target.value,
                                );
                                changeMigrationTarget(event);
                            }}
                            required
                        >
                            <option value="">
                                Pilih produk dalam kategori yang sama
                            </option>
                            {(data.migration_products || data.products)
                                .filter(
                                    (item) =>
                                        Number(item.product_id) !==
                                        Number(migrationSource.product_id),
                                )
                                .filter(
                                    (item) =>
                                        Number(item.category_id || 0) ===
                                        Number(
                                            migrationSource.category_id || 0,
                                        ),
                                )
                                .filter(
                                    (item) =>
                                        !sourceVariants.length ||
                                        Number(item.variant_count) > 0,
                                )
                                .map((item) => (
                                    <option
                                        key={item.product_id}
                                        value={item.product_id}
                                    >
                                        {item.name}
                                    </option>
                                ))}
                        </select>
                        {migrationLoading ? (
                            <p className="modal-help-text">
                                Memuat pilihan varian...
                            </p>
                        ) : null}
                        {sourceVariants.length && targetVariants.length ? (
                            <fieldset className="migration-variant-list">
                                <legend>
                                    Pasangkan varian sumber ke varian tujuan
                                </legend>
                                {sourceVariants.map((variant) => (
                                    <label
                                        key={variant.id}
                                        htmlFor={`migration-variant-${variant.id}`}
                                    >
                                        <span>
                                            {Object.values(
                                                variant.options || {},
                                            ).join(" / ") ||
                                                `Varian #${variant.id}`}
                                        </span>
                                        <select
                                            id={`migration-variant-${variant.id}`}
                                            value={
                                                variantMapping[variant.id] || ""
                                            }
                                            onChange={(event) =>
                                                setVariantMapping(
                                                    (current) => ({
                                                        ...current,
                                                        [variant.id]:
                                                            event.target.value,
                                                    }),
                                                )
                                            }
                                            required
                                        >
                                            <option value="">
                                                Pilih varian tujuan
                                            </option>
                                            {targetVariants.map((target) => (
                                                <option
                                                    key={target.id}
                                                    value={target.id}
                                                >
                                                    {Object.values(
                                                        target.options || {},
                                                    ).join(" / ") ||
                                                        `Varian #${target.id}`}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                ))}
                            </fieldset>
                        ) : !sourceVariants.length && targetVariants.length ? (
                            <>
                                <label htmlFor="migration-target-variant">
                                    Varian tujuan
                                </label>
                                <select
                                    id="migration-target-variant"
                                    value={variantMapping.default || ""}
                                    onChange={(event) =>
                                        setVariantMapping({
                                            default: event.target.value,
                                        })
                                    }
                                    required
                                >
                                    <option value="">
                                        Pilih varian tujuan
                                    </option>
                                    {targetVariants.map((variant) => (
                                        <option
                                            key={variant.id}
                                            value={variant.id}
                                        >
                                            {Object.values(
                                                variant.options || {},
                                            ).join(" / ") ||
                                                `Varian #${variant.id}`}
                                        </option>
                                    ))}
                                </select>
                            </>
                        ) : null}
                        <label className="product-checkbox">
                            <input
                                type="checkbox"
                                checked={deleteMigrationSource}
                                onChange={(event) =>
                                    setDeleteMigrationSource(
                                        event.target.checked,
                                    )
                                }
                            />
                            Hapus produk sumber setelah migrasi
                        </label>
                        <p className="modal-help-text">
                            Migrasi hanya berlaku untuk produk dalam toko dan
                            kategori yang sama. Konfigurasi paket dan konversi
                            laser dikelola melalui halamannya sendiri.
                        </p>
                        <div className="product-form-actions">
                            <Button
                                type="submit"
                                variant="warning"
                                loading={saving}
                                disabled={
                                    migrationLoading ||
                                    Boolean(
                                        sourceVariants.length &&
                                        targetProductId &&
                                        !targetVariants.length,
                                    )
                                }
                            >
                                Migrasikan
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setMigrationSource(null)}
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
