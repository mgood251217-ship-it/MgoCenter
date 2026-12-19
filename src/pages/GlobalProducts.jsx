import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import useAuth from "../auth/useAuth";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./GlobalProducts.css";

const tabs = [
    ["prices", "Tarif Maklun & Kegagalan"],
    ["links", "Hubungkan Produk Lokal"],
    ["import", "Ambil dari Toko"],
];

function labelVariant(value) {
    try {
        const options = typeof value === "string" ? JSON.parse(value) : value;
        return Object.values(options || {}).join(" / ") || "Varian";
    } catch {
        return "Varian tidak tersedia";
    }
}

function toOptions(value) {
    try {
        return typeof value === "string" ? JSON.parse(value) : value || {};
    } catch {
        return {};
    }
}

function newRecipe(name = "", quantity = "1") {
    return { name, quantity };
}

export default function GlobalProducts() {
    const { administrator } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [activeModal, setActiveModal] = useState("");
    const [pendingModal, setPendingModal] = useState("");
    const masterForm = useForm({
        defaultValues: {
            id: "0",
            name: "",
            category: "",
            unit_type: "PCS",
            track_stock: "1",
            save_scope: "global",
            linked_fields: [],
            linked_price: "",
        },
    });
    const [provideMode, setProvideMode] = useState("existing");
    const [selectedVariantIds, setSelectedVariantIds] = useState([]);
    const [variantPrices, setVariantPrices] = useState({});
    const [variantRecipes, setVariantRecipes] = useState({});
    const [variantOptions, setVariantOptions] = useState([
        { name: "", value: "" },
    ]);
    const [newVariantRecipes, setNewVariantRecipes] = useState([newRecipe()]);
    const [editVariantId, setEditVariantId] = useState("");
    const [variantSaveScope, setVariantSaveScope] = useState("global");
    const [addToStores, setAddToStores] = useState(true);
    const pricesForm = useForm({
        defaultValues: {
            maklun_price: "",
            failed_price: "",
            variant_prices: {},
            variant_failure_prices: {},
        },
    });
    const provisionForm = useForm({
        defaultValues: { provide_price: "0", new_variant_price: "" },
    });
    const linkForm = useForm({ defaultValues: { variant_links: {} } });
    const saleForm = useForm({
        defaultValues: { sale_variant_ids: [], variant_sale_prices: {} },
    });
    const masterValues =
        useWatch({ control: masterForm.control }) || masterForm.getValues();
    const [variantSalePrices, setVariantSalePrices] = useState({});
    const [matchAllStores, setMatchAllStores] = useState(false);
    const [linkedPrice, setLinkedPrice] = useState("");

    const query = searchParams.toString();
    const tab = ["prices", "links", "import"].includes(searchParams.get("tab"))
        ? searchParams.get("tab")
        : "prices";
    const storeId = searchParams.get("store_id") || data?.store || "";
    const globalId = Number(searchParams.get("global_id") || 0);
    const global = data?.selected || null;
    const variants = data?.variants || [];
    const products = data?.products || [];
    const local = data?.local || null;
    const selectedGlobalOptions = useMemo(
        () => data?.globalOptions || [],
        [data?.globalOptions],
    );
    const localOptions = data?.localOptions || [];
    const localVariants = data?.localVariants || [];
    const globalCategory =
        searchParams.get("global_category") ?? data?.category ?? "";
    const localCategory =
        searchParams.get("local_category") ?? data?.localCategory ?? "";
    const productId = searchParams.get("product_id") || "0";

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        api.get(`/global-products${query ? `?${query}` : ""}`)
            .then((result) => {
                if (!active) return;
                setData(result);
                if (!searchParams.get("store_id") && result.store) {
                    const next = new URLSearchParams(searchParams);
                    next.set("store_id", String(result.store));
                    setSearchParams(next, { replace: true });
                }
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
    }, [query, searchParams, setSearchParams, refreshKey]);

    useEffect(() => {
        if (
            !pendingModal ||
            !data?.selected ||
            Number(data.selected.id) !== Number(globalId)
        )
            return;
        prepareGlobalModal(pendingModal, data.selected);
        setActiveModal(pendingModal);
        setPendingModal("");
        // The pending modal is opened after its selected product data has loaded.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, pendingModal]);

    useEffect(() => {
        if (
            tab === "prices" &&
            searchParams.get("create") === "1" &&
            data?.ready
        ) {
            openMaster(null);
            updateQuery({ create: "" });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data]);

    function updateQuery(values) {
        const next = new URLSearchParams(searchParams);
        Object.entries(values).forEach(([key, value]) => {
            if (
                value === "" &&
                ["global_category", "local_category"].includes(key)
            )
                next.set(key, "");
            else if (value === "" || value == null) next.delete(key);
            else next.set(key, String(value));
        });
        setSearchParams(next);
    }

    function switchTab(value) {
        updateQuery({
            tab: value,
            global_id: "0",
            product_id: "0",
            create: "",
        });
        setActiveModal("");
        setPendingModal("");
    }

    function prepareGlobalModal(which, product = global) {
        if (!product) return;
        if (which === "master")
            masterForm.reset({
                id: String(product.id || 0),
                name: product.name || "",
                category: product.category || globalCategory,
                unit_type: product.unit_type || "PCS",
                track_stock: String(product.track_stock ?? 1),
                save_scope: "global",
                linked_fields: [],
                linked_price: "",
            });
        if (which === "prices")
            pricesForm.reset({
                maklun_price: String(product.maklun_price ?? 0),
                failed_price: String(product.failed_price ?? 0),
                variant_prices: Object.fromEntries(
                    variants.map((variant) => [
                        variant.id,
                        variant.maklun_price ?? "",
                    ]),
                ),
                variant_failure_prices: Object.fromEntries(
                    variants.map((variant) => [
                        variant.id,
                        variant.failed_price ?? "",
                    ]),
                ),
            });
        if (which === "provision") {
            provisionForm.reset({
                provide_price: variants.length ? "0" : "",
                new_variant_price: "",
            });
            setProvideMode("existing");
            setSelectedVariantIds(
                variants.map((variant) => String(variant.id)),
            );
            setVariantPrices(
                Object.fromEntries(variants.map((variant) => [variant.id, ""])),
            );
            setVariantRecipes(
                Object.fromEntries(
                    variants.map((variant) => [
                        variant.id,
                        data?.provisionRecipes?.[variant.id]?.map((row) =>
                            newRecipe(row.name, String(row.quantity)),
                        ) || [
                            newRecipe(
                                `${product.name} ${labelVariant(variant.options_json)}`.slice(
                                    0,
                                    150,
                                ),
                            ),
                        ],
                    ]),
                ),
            );
            setVariantOptions([{ name: "", value: "" }]);
            setNewVariantRecipes([newRecipe()]);
            setEditVariantId("");
            setVariantSaveScope("global");
            setAddToStores(true);
        }
        if (which === "variant-sale") {
            const initial = Object.fromEntries(
                variants.map((variant) => [
                    variant.id,
                    data?.variantSales?.[variant.id]?.min_price ?? "",
                ]),
            );
            setVariantSalePrices(initial);
            saleForm.reset({
                sale_variant_ids: Object.entries(initial)
                    .filter(([, price]) => price !== "")
                    .map(([id]) => String(id)),
                variant_sale_prices: initial,
            });
        }
        if (which === "prices") setLinkedPrice("");
    }

    function openMaster(product = null) {
        setError("");
        masterForm.reset({
            id: String(product?.id || 0),
            name: product?.name || "",
            category: product?.category || globalCategory,
            unit_type: product?.unit_type || "PCS",
            track_stock: String(product?.track_stock ?? 1),
            save_scope: "global",
            linked_fields: [],
            linked_price: "",
        });
        setActiveModal("master");
    }

    function showGlobalModal(id, which) {
        if (Number(global?.id) === Number(id)) {
            prepareGlobalModal(which, global);
            setActiveModal(which);
            return;
        }
        setPendingModal(which);
        updateQuery({ global_id: String(id), tab: "prices" });
    }

    async function refresh() {
        setRefreshKey((current) => current + 1);
    }

    async function submitGlobal(command, body, close = true) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await api.post("/global-products", {
                command,
                ...body,
            });
            setActiveModal("");
            setPendingModal("");
            const counts = result.counts
                ? Object.entries(result.counts)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(", ")
                : "";
            setMessage(
                [
                    counts,
                    result.issues?.join(" "),
                    result.updated != null
                        ? `Data terhubung diperbarui: ${result.updated}.`
                        : "",
                ]
                    .filter(Boolean)
                    .join(" ") || "Perubahan Master Produk berhasil disimpan.",
            );
            if (close) refresh();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function saveMaster(values) {
        const body = {
            ...values,
            global_id: values.id,
            store_id: storeId,
            maklun_price: values.id === "0" ? 0 : (global?.maklun_price ?? 0),
        };
        if (!data?.globalStockTrackingReady) delete body.track_stock;
        if (
            values.save_scope === "linked" &&
            values.linked_fields.includes("price")
        )
            body.linked_price = values.linked_price;
        submitGlobal("save", body);
    }

    function toggleMasterField(value) {
        const current = masterForm.getValues("linked_fields") || [];
        masterForm.setValue(
            "linked_fields",
            current.includes(value)
                ? current.filter((field) => field !== value)
                : [...current, value],
        );
    }

    function savePrices(values) {
        const body = {
            global_id: globalId,
            store_id: storeId,
            maklun_price: values.maklun_price,
            variant_prices: values.variant_prices,
        };
        if (data?.failureReady) body.failed_price = values.failed_price;
        if (data?.variantFailureReady)
            body.variant_failure_prices = values.variant_failure_prices;
        submitGlobal("prices", body);
    }

    function addOptionRow() {
        setVariantOptions((rows) =>
            rows.length < 8 ? [...rows, { name: "", value: "" }] : rows,
        );
    }
    function changeOption(index, key, value) {
        setVariantOptions((rows) =>
            rows.map((row, i) =>
                i === index ? { ...row, [key]: value.toUpperCase() } : row,
            ),
        );
    }
    function optionPairs() {
        return variantOptions.filter(
            (row) => row.name.trim() || row.value.trim(),
        );
    }

    function saveProvision(values) {
        if (provideMode === "existing") {
            const recipes = Object.fromEntries(
                selectedVariantIds.map((id) => [id, variantRecipes[id] || []]),
            );
            submitGlobal("provide_all", {
                global_id: globalId,
                store_id: storeId,
                provide_price: values.provide_price,
                provide_variant_ids: selectedVariantIds,
                provide_variant_prices: variantPrices,
                provide_recipes: recipes,
            });
        } else if (provideMode === "new") {
            submitGlobal("add_variant", {
                global_id: globalId,
                store_id: storeId,
                variant_option_names: optionPairs().map((row) => row.name),
                variant_option_values: optionPairs().map((row) => row.value),
                add_to_stores: addToStores ? "1" : "0",
                provide_new_price: values.new_variant_price,
                provide_new_recipes: newVariantRecipes,
            });
        } else {
            submitGlobal("edit_variant", {
                global_id: globalId,
                store_id: storeId,
                edit_variant_id: editVariantId,
                variant_save_scope: variantSaveScope,
                variant_option_names: optionPairs().map((row) => row.name),
                variant_option_values: optionPairs().map((row) => row.value),
            });
        }
    }

    function saveVariantSales(values) {
        const ids = Object.entries(variantSalePrices)
            .filter(([, value]) => value !== "")
            .map(([id]) => id);
        submitGlobal("variant_sale_prices", {
            global_id: globalId,
            sale_variant_ids: ids,
            variant_sale_prices: values.variant_sale_prices,
        });
    }

    function saveLink(values) {
        submitGlobal("link", {
            global_id: globalId,
            store_id: storeId,
            product_id: productId,
            variant_links: values.variant_links || {},
        });
    }

    function unlinkProduct() {
        submitGlobal("link", {
            global_id: "0",
            store_id: storeId,
            product_id: productId,
            variant_links: Object.fromEntries(
                localVariants.map((variant) => [variant.id, ""]),
            ),
        });
    }

    function matchProducts(event) {
        event.preventDefault();
        submitGlobal("match", {
            global_id: globalId || 0,
            store_id: storeId,
            all_stores: matchAllStores ? "1" : "0",
        });
    }

    function importProduct(event) {
        event.preventDefault();
        submitGlobal("import_product", {
            store_id: storeId,
            product_id: productId,
        });
    }

    const connectionLabels = {
        linked: "Terhubung",
        unlinked: "Belum terhubung",
        missing: "Master tidak tersedia",
    };
    const localLinked = local?.global_name != null;

    if (administrator?.access !== "ALL")
        return (
            <div className="global-products-page">
                <div className="global-notice" role="alert">
                    Halaman ini hanya tersedia untuk akun dengan akses ALL.
                </div>
            </div>
        );

    return (
        <div className="global-products-page">
            <PageHeader
                className="global-products-header"
                title="Master Produk"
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
            {loading ? (
                <p className="page-loading">Memuat Master Produk...</p>
            ) : null}
            {!loading && data && !data.ready ? (
                <div className="global-notice">
                    Skema Master Produk belum tersedia. Siapkan tabel Master
                    Produk terlebih dahulu.
                </div>
            ) : null}
            {!loading && data?.ready ? (
                <>
                    <nav
                        className="global-tabs"
                        aria-label="Pengelolaan master produk"
                    >
                        {tabs.map(([value, title]) => (
                            <button
                                type="button"
                                key={value}
                                className={tab === value ? "active" : ""}
                                onClick={() => switchTab(value)}
                            >
                                {title}
                            </button>
                        ))}
                    </nav>

                    {tab !== "import" ? (
                        <section className="global-filter-card">
                            <div className="global-field">
                                <label htmlFor="global-category-filter">
                                    Kategori Master
                                </label>
                                <select
                                    id="global-category-filter"
                                    value={globalCategory}
                                    onChange={(event) =>
                                        updateQuery({
                                            global_category: event.target.value,
                                            global_id: "0",
                                        })
                                    }
                                >
                                    {(data.categories || []).map((category) => (
                                        <option
                                            key={category || "__empty"}
                                            value={category}
                                        >
                                            {category || "Tanpa Kategori"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {tab === "links" ? (
                                <div className="global-field global-field-wide">
                                    <label htmlFor="global-target-filter">
                                        Master Produk tujuan
                                    </label>
                                    <select
                                        id="global-target-filter"
                                        value={globalId}
                                        onChange={(event) =>
                                            updateQuery({
                                                global_id: event.target.value,
                                            })
                                        }
                                    >
                                        <option value="0">Pilih produk</option>
                                        {selectedGlobalOptions.map(
                                            (product) => (
                                                <option
                                                    key={product.id}
                                                    value={product.id}
                                                >
                                                    {product.name} (
                                                    {product.unit_type})
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </div>
                            ) : null}
                        </section>
                    ) : null}

                    {tab === "prices" ? (
                        <>
                            <div className="global-page-actions">
                                <Button onClick={() => openMaster()}>
                                    <Icon name="plus" /> Tambah Master Produk
                                </Button>
                            </div>
                            <section className="global-table-card">
                                <div className="global-table-scroll">
                                    <Table>
                                        <thead>
                                            <tr>
                                                <th>Nama Produk</th>
                                                <th>Satuan</th>
                                                <th>Varian</th>
                                                <th>Cabang Terhubung</th>
                                                <th>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {selectedGlobalOptions.map(
                                                (product) => {
                                                    const summary = data
                                                        .catalogSummary?.[
                                                        product.id
                                                    ] || {
                                                        variants: 0,
                                                        stores: 0,
                                                    };
                                                    return (
                                                        <tr key={product.id}>
                                                            <td>
                                                                {product.name}
                                                            </td>
                                                            <td>
                                                                {
                                                                    product.unit_type
                                                                }
                                                            </td>
                                                            <td>
                                                                {
                                                                    summary.variants
                                                                }
                                                            </td>
                                                            <td>
                                                                {summary.stores}{" "}
                                                                cabang
                                                            </td>
                                                            <td>
                                                                <div className="global-row-actions">
                                                                    <Button
                                                                        variant="info"
                                                                        onClick={() =>
                                                                            showGlobalModal(
                                                                                product.id,
                                                                                "master",
                                                                            )
                                                                        }
                                                                    >
                                                                        <Icon name="pen" />{" "}
                                                                        Edit
                                                                        Produk
                                                                    </Button>
                                                                    <Button
                                                                        onClick={() =>
                                                                            showGlobalModal(
                                                                                product.id,
                                                                                "prices",
                                                                            )
                                                                        }
                                                                    >
                                                                        <Icon name="tags" />{" "}
                                                                        Maklun
                                                                        &amp;
                                                                        Kegagalan
                                                                    </Button>
                                                                    <Button
                                                                        onClick={() =>
                                                                            showGlobalModal(
                                                                                product.id,
                                                                                "provision",
                                                                            )
                                                                        }
                                                                    >
                                                                        <Icon name="plus" />{" "}
                                                                        Varian /
                                                                        Tambah
                                                                        ke
                                                                        Cabang
                                                                    </Button>
                                                                    {summary.variants ? (
                                                                        <Button
                                                                            variant="info"
                                                                            onClick={() =>
                                                                                showGlobalModal(
                                                                                    product.id,
                                                                                    "variant-sale",
                                                                                )
                                                                            }
                                                                        >
                                                                            <Icon name="tags" />{" "}
                                                                            Harga
                                                                            Jual
                                                                            Varian
                                                                        </Button>
                                                                    ) : null}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                },
                                            )}
                                            {!selectedGlobalOptions.length ? (
                                                <tr>
                                                    <td
                                                        colSpan="5"
                                                        className="global-empty"
                                                    >
                                                        Belum ada produk pada
                                                        kategori ini.
                                                    </td>
                                                </tr>
                                            ) : null}
                                        </tbody>
                                    </Table>
                                </div>
                            </section>
                        </>
                    ) : null}

                    {tab === "links" ? (
                        <section className="global-filter-card global-link-card">
                            <div className="global-filter-grid">
                                <div className="global-field">
                                    <label htmlFor="link-store">Toko</label>
                                    <select
                                        id="link-store"
                                        value={storeId}
                                        onChange={(event) =>
                                            updateQuery({
                                                store_id: event.target.value,
                                                local_category: "",
                                                product_id: "0",
                                            })
                                        }
                                    >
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
                                <div className="global-field">
                                    <label htmlFor="link-category">
                                        Kategori Lokal
                                    </label>
                                    <select
                                        id="link-category"
                                        value={localCategory}
                                        onChange={(event) =>
                                            updateQuery({
                                                local_category:
                                                    event.target.value,
                                                product_id: "0",
                                            })
                                        }
                                    >
                                        {data.localCategories.map(
                                            (category) => (
                                                <option
                                                    key={category || "__empty"}
                                                    value={category}
                                                >
                                                    {category ||
                                                        "Tanpa Kategori"}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </div>
                                <div className="global-field global-field-wide">
                                    <label htmlFor="link-product">
                                        Produk Lokal
                                    </label>
                                    <select
                                        id="link-product"
                                        value={productId}
                                        onChange={(event) =>
                                            updateQuery({
                                                product_id: event.target.value,
                                            })
                                        }
                                    >
                                        <option value="0">
                                            Pilih produk lokal
                                        </option>
                                        {localOptions.map((product) => (
                                            <option
                                                key={product.product_id}
                                                value={product.product_id}
                                            >
                                                {product.name} (
                                                {product.unit_type}) ·{" "}
                                                {
                                                    connectionLabels[
                                                        product.global_status
                                                    ]
                                                }
                                                {product.global_name
                                                    ? `: ${product.global_name}`
                                                    : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <p>
                                {data.linkedCount} dari {data.productCount}{" "}
                                produk toko ini sudah terhubung ke master
                                global.
                            </p>
                            <p>
                                {data.productCount - data.linkedCount} produk
                                masih perlu dihubungkan.
                            </p>
                            {local ? (
                                <div className="global-local-status">
                                    <p>
                                        Status:{" "}
                                        <strong>
                                            {
                                                connectionLabels[
                                                    local.global_status
                                                ]
                                            }
                                        </strong>
                                        {local.global_name ? (
                                            <>
                                                {" "}
                                                · Master Produk:{" "}
                                                <strong>
                                                    {local.global_name}
                                                </strong>
                                            </>
                                        ) : null}
                                    </p>
                                    {global ? (
                                        <div className="global-form-actions">
                                            <Button
                                                onClick={() =>
                                                    setActiveModal("link")
                                                }
                                            >
                                                <Icon name="link" /> Atur
                                                Hubungan
                                            </Button>
                                        </div>
                                    ) : (
                                        <p>
                                            Pilih master produk tujuan di atas.
                                        </p>
                                    )}
                                    {localLinked ? (
                                        <div className="global-form-actions">
                                            <Button
                                                variant="danger"
                                                onClick={() =>
                                                    setActiveModal("unlink")
                                                }
                                            >
                                                <Icon name="exchange-alt" />{" "}
                                                Lepaskan Hubungan
                                            </Button>
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                            <div className="global-form-actions">
                                <Button
                                    variant="info"
                                    onClick={() => setActiveModal("match")}
                                >
                                    <Icon name="link" /> Hubungkan Nama yang
                                    Sama
                                </Button>
                            </div>
                        </section>
                    ) : null}

                    {tab === "import" ? (
                        <>
                            <section className="global-filter-card">
                                <div className="global-filter-grid">
                                    <div className="global-field">
                                        <label htmlFor="import-store">
                                            Toko Sumber
                                        </label>
                                        <select
                                            id="import-store"
                                            value={storeId}
                                            onChange={(event) =>
                                                updateQuery({
                                                    store_id:
                                                        event.target.value,
                                                    local_category: "",
                                                    product_id: "0",
                                                })
                                            }
                                        >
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
                                    <div className="global-field">
                                        <label htmlFor="import-category">
                                            Kategori Sumber
                                        </label>
                                        <select
                                            id="import-category"
                                            value={localCategory}
                                            onChange={(event) =>
                                                updateQuery({
                                                    local_category:
                                                        event.target.value,
                                                    product_id: "0",
                                                })
                                            }
                                        >
                                            {data.localCategories.map(
                                                (category) => (
                                                    <option
                                                        key={
                                                            category ||
                                                            "__empty"
                                                        }
                                                        value={category}
                                                    >
                                                        {category ||
                                                            "Tanpa Kategori"}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                    </div>
                                    <div className="global-field global-field-wide">
                                        <label htmlFor="import-product">
                                            Produk Sumber yang Belum Terhubung
                                        </label>
                                        <select
                                            id="import-product"
                                            value={productId}
                                            onChange={(event) =>
                                                updateQuery({
                                                    product_id:
                                                        event.target.value,
                                                })
                                            }
                                        >
                                            <option value="0">
                                                Pilih produk sumber
                                            </option>
                                            {localOptions
                                                .filter(
                                                    (product) =>
                                                        !Number(
                                                            product.global_product_id,
                                                        ),
                                                )
                                                .map((product) => (
                                                    <option
                                                        key={product.product_id}
                                                        value={
                                                            product.product_id
                                                        }
                                                    >
                                                        #{product.product_id} ·{" "}
                                                        {product.name} (
                                                        {product.unit_type})
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                </div>
                            </section>
                            {data.importSource ? (
                                <section className="global-filter-card">
                                    <h2>{data.importSource.name}</h2>
                                    <p>
                                        {data.importSource.category ||
                                            "Tanpa Kategori"}{" "}
                                        / {data.importSource.unit_type}
                                        <br />
                                        Kelola stok:{" "}
                                        {Number(
                                            data.importSource.track_stock,
                                        ) === 1
                                            ? "Stok terbatas"
                                            : "Tanpa batas"}
                                    </p>
                                    <p>
                                        Tarif maklun dan kegagalan pada master
                                        baru dimulai dari 0. Produk sumber dan
                                        variannya otomatis dihubungkan.
                                    </p>
                                    {data.localVariants.length ? (
                                        <div className="global-table-scroll">
                                            <Table>
                                                <thead>
                                                    <tr>
                                                        <th>
                                                            Varian yang Diambil
                                                        </th>
                                                        <th>
                                                            Harga Jual Sumber
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {data.localVariants.map(
                                                        (variant) => (
                                                            <tr
                                                                key={variant.id}
                                                            >
                                                                <td>
                                                                    {labelVariant(
                                                                        variant.options_json,
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    {formatCurrency(
                                                                        variant.price,
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )}
                                                </tbody>
                                            </Table>
                                        </div>
                                    ) : (
                                        <p>
                                            Produk sumber tidak memiliki varian.
                                        </p>
                                    )}
                                    {data.importDuplicate ? (
                                        <p>
                                            Master produk serupa sudah ada:{" "}
                                            <strong>
                                                {data.importDuplicate.name}
                                            </strong>
                                            . Beralih ke tab Hubungkan Produk
                                            Lokal untuk menghubungkannya.
                                        </p>
                                    ) : data.importSource.global_product_id ? (
                                        <p>
                                            Produk sumber sudah memiliki
                                            hubungan global.
                                        </p>
                                    ) : !data.globalStockTrackingReady ? (
                                        <p className="global-help">
                                            Siapkan pengaturan kelola stok
                                            master produk terlebih dahulu.
                                        </p>
                                    ) : (
                                        <Button
                                            onClick={() =>
                                                setActiveModal("import")
                                            }
                                        >
                                            <Icon name="plus" /> Tambahkan
                                            Produk dan Varian ke Global
                                        </Button>
                                    )}
                                </section>
                            ) : null}
                        </>
                    ) : null}
                </>
            ) : null}

            {activeModal === "master" ? (
                <Modal
                    title={
                        masterValues.id === "0"
                            ? "Tambah Master Produk"
                            : "Edit Master Produk"
                    }
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="global-editor-form"
                        onSubmit={masterForm.handleSubmit(saveMaster)}
                    >
                        <div className="global-field">
                            <label htmlFor="master-name">Nama Produk</label>
                            <input
                                id="master-name"
                                maxLength="255"
                                {...masterForm.register("name", {
                                    required: true,
                                })}
                            />
                        </div>
                        <div className="global-grid-three">
                            <div className="global-field">
                                <label htmlFor="master-category">
                                    Kategori
                                </label>
                                <input
                                    id="master-category"
                                    maxLength="255"
                                    {...masterForm.register("category")}
                                />
                            </div>
                            <div className="global-field">
                                <label htmlFor="master-unit">Satuan</label>
                                <input
                                    id="master-unit"
                                    list="master-units"
                                    maxLength="10"
                                    {...masterForm.register("unit_type", {
                                        required: true,
                                        setValueAs: (value) =>
                                            value.toUpperCase(),
                                    })}
                                />
                                <datalist id="master-units">
                                    <option value="PCS" />
                                    <option value="M" />
                                    <option value="CM" />
                                    <option value="KG" />
                                    <option value="MENIT" />
                                </datalist>
                            </div>
                            <div className="global-field">
                                <label htmlFor="master-stock">
                                    Kelola Stok
                                </label>
                                <select
                                    id="master-stock"
                                    {...masterForm.register("track_stock")}
                                    disabled={!data?.globalStockTrackingReady}
                                >
                                    <option value="1">Stok terbatas</option>
                                    <option value="0">Tanpa batas</option>
                                </select>
                            </div>
                        </div>
                        {!data?.globalStockTrackingReady ? (
                            <p className="global-help">
                                Pengaturan kelola stok global belum tersedia di
                                skema database.
                            </p>
                        ) : null}
                        {masterValues.id !== "0" ? (
                            <>
                                <fieldset className="global-scope-fieldset">
                                    <legend>Penerapan perubahan</legend>
                                    <label>
                                        <input
                                            type="radio"
                                            value="global"
                                            {...masterForm.register(
                                                "save_scope",
                                            )}
                                        />{" "}
                                        Ubah master produk saja
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            value="linked"
                                            {...masterForm.register(
                                                "save_scope",
                                            )}
                                        />{" "}
                                        Ubah juga produk yang terhubung
                                    </label>
                                </fieldset>
                                {masterValues.save_scope === "linked" ? (
                                    <fieldset className="global-scope-fieldset">
                                        <legend>
                                            Kolom yang diterapkan ke produk
                                            terhubung
                                        </legend>
                                        {[
                                            ["name", "Nama Produk"],
                                            ["category", "Kategori"],
                                            ["unit_type", "Satuan"],
                                            ["track_stock", "Kelola Stok"],
                                            ["price", "Harga Jual"],
                                        ].map(([field, title]) => (
                                            <label key={field}>
                                                <input
                                                    type="checkbox"
                                                    checked={masterValues.linked_fields.includes(
                                                        field,
                                                    )}
                                                    onChange={() =>
                                                        toggleMasterField(field)
                                                    }
                                                    disabled={
                                                        field ===
                                                            "track_stock" &&
                                                        (!data?.stockTrackingReady ||
                                                            !data?.globalStockTrackingReady)
                                                    }
                                                />{" "}
                                                {title}
                                            </label>
                                        ))}
                                        {masterValues.linked_fields.includes(
                                            "price",
                                        ) ? (
                                            <div className="global-field">
                                                <label htmlFor="linked-price">
                                                    Harga jual untuk produk
                                                    terhubung
                                                </label>
                                                <input
                                                    id="linked-price"
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    {...masterForm.register(
                                                        "linked_price",
                                                        { required: true },
                                                    )}
                                                />
                                            </div>
                                        ) : null}
                                        <p className="global-help">
                                            Kategori yang belum ada di cabang
                                            akan dibuat. Produk yang terhubung:{" "}
                                            {data.linkedSummary.products} di{" "}
                                            {data.linkedSummary.stores} cabang.
                                        </p>
                                    </fieldset>
                                ) : null}
                            </>
                        ) : null}
                        <div className="global-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                                disabled={
                                    masterValues.save_scope === "linked" &&
                                    masterValues.linked_fields.length === 0
                                }
                            >
                                Simpan Data Produk
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setActiveModal("")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {activeModal === "prices" && global ? (
                <Modal
                    title={`Tarif Maklun & Kegagalan / ${global.name}`}
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="extra-large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="global-editor-form"
                        onSubmit={pricesForm.handleSubmit(savePrices)}
                    >
                        <div className="global-grid-two">
                            <div className="global-field">
                                <label htmlFor="global-maklun">
                                    Harga Maklun per {global.unit_type}
                                </label>
                                <input
                                    id="global-maklun"
                                    type="number"
                                    min="0"
                                    max="9999999999999.99"
                                    step="0.01"
                                    {...pricesForm.register("maklun_price", {
                                        required: true,
                                    })}
                                />
                            </div>
                            {data.failureReady ? (
                                <div className="global-field">
                                    <label htmlFor="global-failure">
                                        Harga Kegagalan per {global.unit_type}
                                    </label>
                                    <input
                                        id="global-failure"
                                        type="number"
                                        min="0"
                                        max="9999999999999.99"
                                        step="0.01"
                                        {...pricesForm.register(
                                            "failed_price",
                                            { required: true },
                                        )}
                                    />
                                </div>
                            ) : null}
                        </div>
                        {!data.failureReady ? (
                            <p className="global-help">
                                Siapkan tabel harga kegagalan global untuk
                                mengelola biaya kegagalan.
                            </p>
                        ) : !data.variantFailureReady && variants.length ? (
                            <p className="global-help">
                                Harga kegagalan khusus varian belum tersedia.
                            </p>
                        ) : null}
                        {variants.length ? (
                            <>
                                <p>
                                    Harga varian yang kosong mengikuti harga
                                    produk masing-masing.
                                </p>
                                <div className="global-table-scroll">
                                    <Table>
                                        <thead>
                                            <tr>
                                                <th>Varian</th>
                                                <th>Harga Maklun</th>
                                                <th>Harga Kegagalan</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {variants.map((variant) => (
                                                <tr key={variant.id}>
                                                    <td>
                                                        {labelVariant(
                                                            variant.options_json,
                                                        )}
                                                    </td>
                                                    <td>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            placeholder="Ikuti produk"
                                                            {...pricesForm.register(
                                                                `variant_prices.${variant.id}`,
                                                            )}
                                                        />
                                                    </td>
                                                    <td>
                                                        {data.variantFailureReady ? (
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="0.01"
                                                                placeholder="Ikuti produk"
                                                                {...pricesForm.register(
                                                                    `variant_failure_prices.${variant.id}`,
                                                                )}
                                                            />
                                                        ) : (
                                                            "Belum tersedia"
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </Table>
                                </div>
                            </>
                        ) : null}
                        <div className="global-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Harga
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setActiveModal("")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {activeModal === "link" && local && global ? (
                <Modal
                    title="Atur Hubungan Master Produk"
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="global-editor-form"
                        onSubmit={linkForm.handleSubmit(saveLink)}
                    >
                        <p>
                            Hubungkan <strong>{local.name}</strong> ke{" "}
                            <strong>{global.name}</strong> ({global.unit_type}).
                        </p>
                        {localVariants.length ? (
                            <div className="global-table-scroll">
                                <Table>
                                    <thead>
                                        <tr>
                                            <th>Varian Lokal</th>
                                            <th>Varian Global</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {localVariants.map((variant) => (
                                            <tr key={variant.id}>
                                                <td>
                                                    {labelVariant(
                                                        variant.options_json,
                                                    )}
                                                </td>
                                                <td>
                                                    <select
                                                        defaultValue={
                                                            variant.global_variant_id ||
                                                            ""
                                                        }
                                                        {...linkForm.register(
                                                            `variant_links.${variant.id}`,
                                                        )}
                                                    >
                                                        <option value="">
                                                            Ikuti harga master
                                                            produk
                                                        </option>
                                                        {variants.map(
                                                            (target) => (
                                                                <option
                                                                    key={
                                                                        target.id
                                                                    }
                                                                    value={
                                                                        target.id
                                                                    }
                                                                >
                                                                    {labelVariant(
                                                                        target.options_json,
                                                                    )}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            </div>
                        ) : (
                            <p>
                                Produk ini tidak memiliki varian; hanya hubungan
                                produknya yang akan disimpan.
                            </p>
                        )}
                        <div className="global-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                <Icon name="check" /> Simpan Hubungan
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setActiveModal("")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {activeModal === "provision" && global ? (
                <Modal
                    title={`Kelola Produk / Varian / ${global.name}`}
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="extra-large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="global-editor-form"
                        onSubmit={provisionForm.handleSubmit(saveProvision)}
                    >
                        <div className="global-mode-tabs">
                            <label>
                                <input
                                    type="radio"
                                    checked={provideMode === "existing"}
                                    onChange={() => setProvideMode("existing")}
                                />{" "}
                                Produk / varian yang sudah ada
                            </label>
                            <label>
                                <input
                                    type="radio"
                                    checked={provideMode === "new"}
                                    onChange={() => setProvideMode("new")}
                                />{" "}
                                Varian baru
                            </label>
                            {variants.length ? (
                                <label>
                                    <input
                                        type="radio"
                                        checked={provideMode === "edit"}
                                        onChange={() => {
                                            setProvideMode("edit");
                                            setEditVariantId(
                                                String(variants[0]?.id || ""),
                                            );
                                            setVariantOptions(
                                                variants[0]
                                                    ? Object.entries(
                                                          toOptions(
                                                              variants[0]
                                                                  .options_json,
                                                          ),
                                                      ).map(
                                                          ([name, value]) => ({
                                                              name,
                                                              value: String(
                                                                  value,
                                                              ),
                                                          }),
                                                      )
                                                    : [{ name: "", value: "" }],
                                            );
                                        }}
                                    />{" "}
                                    Edit varian
                                </label>
                            ) : null}
                        </div>
                        {provideMode === "existing" ? (
                            <>
                                <div className="global-field">
                                    <label htmlFor="provide-price">
                                        Harga Jual Produk Baru
                                    </label>
                                    <input
                                        id="provide-price"
                                        type="number"
                                        min="0"
                                        max="9999999999999.99"
                                        step="0.01"
                                        {...provisionForm.register(
                                            "provide_price",
                                            { required: variants.length === 0 },
                                        )}
                                    />
                                    <small>
                                        Produk yang memakai varian menggunakan
                                        harga jual tiap varian di bawah.
                                    </small>
                                </div>
                                {variants.length ? (
                                    <div className="global-table-scroll">
                                        <Table>
                                            <thead>
                                                <tr>
                                                    <th>Pilih</th>
                                                    <th>Varian</th>
                                                    <th>Terhubung</th>
                                                    <th>
                                                        Harga Jual Varian Baru
                                                    </th>
                                                    <th>
                                                        Nama Meteran / Jumlah
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {variants.map((variant) => {
                                                    const id = String(
                                                        variant.id,
                                                    );
                                                    const selected =
                                                        selectedVariantIds.includes(
                                                            id,
                                                        );
                                                    const recipes =
                                                        variantRecipes[id] || [
                                                            newRecipe(),
                                                        ];
                                                    return (
                                                        <tr key={id}>
                                                            <td>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={
                                                                        selected
                                                                    }
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        setSelectedVariantIds(
                                                                            (
                                                                                current,
                                                                            ) =>
                                                                                event
                                                                                    .target
                                                                                    .checked
                                                                                    ? [
                                                                                          ...current,
                                                                                          id,
                                                                                      ]
                                                                                    : current.filter(
                                                                                          (
                                                                                              value,
                                                                                          ) =>
                                                                                              value !==
                                                                                              id,
                                                                                      ),
                                                                        )
                                                                    }
                                                                />
                                                            </td>
                                                            <td>
                                                                {labelVariant(
                                                                    variant.options_json,
                                                                )}{" "}
                                                                <Button
                                                                    variant="info"
                                                                    onClick={() => {
                                                                        setProvideMode(
                                                                            "edit",
                                                                        );
                                                                        setEditVariantId(
                                                                            id,
                                                                        );
                                                                        setVariantOptions(
                                                                            Object.entries(
                                                                                toOptions(
                                                                                    variant.options_json,
                                                                                ),
                                                                            ).map(
                                                                                ([
                                                                                    name,
                                                                                    value,
                                                                                ]) => ({
                                                                                    name,
                                                                                    value: String(
                                                                                        value,
                                                                                    ),
                                                                                }),
                                                                            ),
                                                                        );
                                                                    }}
                                                                >
                                                                    Edit
                                                                </Button>
                                                            </td>
                                                            <td>
                                                                {data
                                                                    .variantSales?.[
                                                                    id
                                                                ]
                                                                    ? `${data.variantSales[id].variant_count} varian / ${data.variantSales[id].store_count} cabang`
                                                                    : "Belum terhubung"}
                                                            </td>
                                                            <td>
                                                                <input
                                                                    type="number"
                                                                    min="0.01"
                                                                    step="0.01"
                                                                    value={
                                                                        variantPrices[
                                                                            id
                                                                        ] || ""
                                                                    }
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        setVariantPrices(
                                                                            (
                                                                                current,
                                                                            ) => ({
                                                                                ...current,
                                                                                [id]: event
                                                                                    .target
                                                                                    .value,
                                                                            }),
                                                                        )
                                                                    }
                                                                    required={
                                                                        selected
                                                                    }
                                                                    disabled={
                                                                        !selected
                                                                    }
                                                                />
                                                            </td>
                                                            <td>
                                                                <div className="global-recipe-list">
                                                                    {recipes.map(
                                                                        (
                                                                            recipe,
                                                                            index,
                                                                        ) => (
                                                                            <div
                                                                                className="global-recipe-row"
                                                                                key={`${id}-${index}`}
                                                                            >
                                                                                <input
                                                                                    aria-label="Nama meteran"
                                                                                    value={
                                                                                        recipe.name
                                                                                    }
                                                                                    maxLength="150"
                                                                                    onChange={(
                                                                                        event,
                                                                                    ) =>
                                                                                        setVariantRecipes(
                                                                                            (
                                                                                                current,
                                                                                            ) => ({
                                                                                                ...current,
                                                                                                [id]: recipes.map(
                                                                                                    (
                                                                                                        row,
                                                                                                        i,
                                                                                                    ) =>
                                                                                                        i ===
                                                                                                        index
                                                                                                            ? {
                                                                                                                  ...row,
                                                                                                                  name: event.target.value.toUpperCase(),
                                                                                                              }
                                                                                                            : row,
                                                                                                ),
                                                                                            }),
                                                                                        )
                                                                                    }
                                                                                    required={
                                                                                        selected
                                                                                    }
                                                                                    disabled={
                                                                                        !selected
                                                                                    }
                                                                                />
                                                                                <input
                                                                                    aria-label="Jumlah per produk"
                                                                                    type="number"
                                                                                    min="0.0001"
                                                                                    step="0.0001"
                                                                                    value={
                                                                                        recipe.quantity
                                                                                    }
                                                                                    onChange={(
                                                                                        event,
                                                                                    ) =>
                                                                                        setVariantRecipes(
                                                                                            (
                                                                                                current,
                                                                                            ) => ({
                                                                                                ...current,
                                                                                                [id]: recipes.map(
                                                                                                    (
                                                                                                        row,
                                                                                                        i,
                                                                                                    ) =>
                                                                                                        i ===
                                                                                                        index
                                                                                                            ? {
                                                                                                                  ...row,
                                                                                                                  quantity:
                                                                                                                      event
                                                                                                                          .target
                                                                                                                          .value,
                                                                                                              }
                                                                                                            : row,
                                                                                                ),
                                                                                            }),
                                                                                        )
                                                                                    }
                                                                                    required={
                                                                                        selected
                                                                                    }
                                                                                    disabled={
                                                                                        !selected
                                                                                    }
                                                                                />
                                                                                <Button
                                                                                    variant="danger"
                                                                                    disabled={
                                                                                        !selected ||
                                                                                        recipes.length <=
                                                                                            1
                                                                                    }
                                                                                    onClick={() =>
                                                                                        setVariantRecipes(
                                                                                            (
                                                                                                current,
                                                                                            ) => ({
                                                                                                ...current,
                                                                                                [id]: recipes.filter(
                                                                                                    (
                                                                                                        _,
                                                                                                        i,
                                                                                                    ) =>
                                                                                                        i !==
                                                                                                        index,
                                                                                                ),
                                                                                            }),
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Hapus
                                                                                </Button>
                                                                            </div>
                                                                        ),
                                                                    )}
                                                                    <Button
                                                                        variant="info"
                                                                        disabled={
                                                                            !selected
                                                                        }
                                                                        onClick={() =>
                                                                            setVariantRecipes(
                                                                                (
                                                                                    current,
                                                                                ) => ({
                                                                                    ...current,
                                                                                    [id]: [
                                                                                        ...recipes,
                                                                                        newRecipe(),
                                                                                    ],
                                                                                }),
                                                                            )
                                                                        }
                                                                    >
                                                                        Tambah
                                                                        Nama
                                                                        Meteran
                                                                    </Button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </Table>
                                    </div>
                                ) : null}
                            </>
                        ) : null}
                        {provideMode === "new" && (
                            <div>
                                <div className="global-option-list">
                                    <h3>Pilihan Varian Baru</h3>
                                    {variantOptions.map((row, index) => (
                                        <div
                                            className="global-option-row"
                                            key={`new-${index}`}
                                        >
                                            <div className="global-field">
                                                <label>Nama Pilihan</label>
                                                <input
                                                    value={row.name}
                                                    maxLength="120"
                                                    onChange={(event) =>
                                                        changeOption(
                                                            index,
                                                            "name",
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Contoh: Warna"
                                                />
                                            </div>
                                            <div className="global-field">
                                                <label>Nilai</label>
                                                <input
                                                    value={row.value}
                                                    maxLength="240"
                                                    onChange={(event) =>
                                                        changeOption(
                                                            index,
                                                            "value",
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Contoh: Merah"
                                                />
                                            </div>
                                            <Button
                                                variant="danger"
                                                disabled={
                                                    variantOptions.length <= 1
                                                }
                                                onClick={() =>
                                                    setVariantOptions(
                                                        (current) =>
                                                            current.filter(
                                                                (_, i) =>
                                                                    i !== index,
                                                            ),
                                                    )
                                                }
                                            >
                                                Hapus
                                            </Button>
                                        </div>
                                    ))}
                                    <Button
                                        variant="info"
                                        onClick={addOptionRow}
                                        disabled={variantOptions.length >= 8}
                                    >
                                        <Icon name="plus" /> Tambah Baris
                                        Pilihan
                                    </Button>
                                </div>
                                <label className="global-checkbox">
                                    <input
                                        type="checkbox"
                                        checked={addToStores}
                                        onChange={(event) =>
                                            setAddToStores(event.target.checked)
                                        }
                                    />{" "}
                                    Tambahkan juga ke semua cabang yang belum
                                    terhubung
                                </label>
                                {addToStores && (
                                    <div>
                                        <div className="global-field">
                                            <label htmlFor="new-variant-price">
                                                Harga Jual Varian Baru
                                            </label>
                                            <input
                                                id="new-variant-price"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                {...provisionForm.register(
                                                    "new_variant_price",
                                                    { required: true },
                                                )}
                                            />
                                            <RecipeEditor
                                                rows={newVariantRecipes}
                                                setRows={setNewVariantRecipes}
                                                title="Nama meteran dan jumlah per produk"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        {provideMode === "edit" ? (
                            <>
                                <div className="global-field">
                                    <label htmlFor="edit-variant">
                                        Varian yang Diubah
                                    </label>
                                    <select
                                        id="edit-variant"
                                        value={editVariantId}
                                        onChange={(event) => {
                                            const variant = variants.find(
                                                (row) =>
                                                    String(row.id) ===
                                                    event.target.value,
                                            );
                                            setEditVariantId(
                                                event.target.value,
                                            );
                                            setVariantOptions(
                                                variant
                                                    ? Object.entries(
                                                          toOptions(
                                                              variant.options_json,
                                                          ),
                                                      ).map(
                                                          ([name, value]) => ({
                                                              name,
                                                              value: String(
                                                                  value,
                                                              ),
                                                          }),
                                                      )
                                                    : [{ name: "", value: "" }],
                                            );
                                        }}
                                    >
                                        <option value="">Pilih varian</option>
                                        {variants.map((variant) => (
                                            <option
                                                key={variant.id}
                                                value={variant.id}
                                            >
                                                {labelVariant(
                                                    variant.options_json,
                                                )}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="global-option-list">
                                    {variantOptions.map((row, index) => (
                                        <div
                                            className="global-option-row"
                                            key={`edit-${index}`}
                                        >
                                            <div className="global-field">
                                                <label>
                                                    Nama Pilihan (tetap)
                                                </label>
                                                <input
                                                    value={row.name}
                                                    readOnly
                                                />
                                            </div>
                                            <div className="global-field">
                                                <label>Nilai Pilihan</label>
                                                <input
                                                    value={row.value}
                                                    onChange={(event) =>
                                                        changeOption(
                                                            index,
                                                            "value",
                                                            event.target.value,
                                                        )
                                                    }
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="global-mode-tabs">
                                    <label>
                                        <input
                                            type="radio"
                                            checked={
                                                variantSaveScope === "global"
                                            }
                                            onChange={() =>
                                                setVariantSaveScope("global")
                                            }
                                        />{" "}
                                        Ubah varian global saja
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            checked={
                                                variantSaveScope === "linked"
                                            }
                                            onChange={() =>
                                                setVariantSaveScope("linked")
                                            }
                                        />{" "}
                                        Ubah juga varian cabang yang terhubung
                                    </label>
                                </div>
                            </>
                        ) : null}
                        <div className="global-form-actions">
                            <Button
                                type="submit"
                                loading={saving}
                                disabled={
                                    (provideMode === "existing" &&
                                        variants.length > 0 &&
                                        !selectedVariantIds.length) ||
                                    (provideMode === "edit" && !editVariantId)
                                }
                            >
                                {provideMode === "edit"
                                    ? "Simpan Perubahan Varian"
                                    : provideMode === "new"
                                      ? addToStores
                                          ? "Tambah Varian ke Global dan Semua Cabang"
                                          : "Tambah Varian Global"
                                      : "Tambahkan ke Semua Cabang"}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setActiveModal("")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {activeModal === "variant-sale" && global ? (
                <Modal
                    title={`Harga Jual Varian Semua Cabang / ${global.name}`}
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="global-editor-form"
                        onSubmit={saleForm.handleSubmit(saveVariantSales)}
                    >
                        <p>
                            Pilih varian yang harganya ingin diterapkan ke
                            seluruh cabang yang terhubung.
                        </p>
                        <div className="global-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Ubah</th>
                                        <th>Varian</th>
                                        <th>Harga Saat Ini</th>
                                        <th>Terhubung</th>
                                        <th>Harga Baru</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {variants.map((variant) => {
                                        const sales =
                                            data.variantSales?.[variant.id];
                                        return (
                                            <tr key={variant.id}>
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            variantSalePrices[
                                                                variant.id
                                                            ] !== ""
                                                        }
                                                        disabled={!sales}
                                                        onChange={(event) => {
                                                            const value = event
                                                                .target.checked
                                                                ? String(
                                                                      sales?.min_price ??
                                                                          "",
                                                                  )
                                                                : "";
                                                            setVariantSalePrices(
                                                                (current) => ({
                                                                    ...current,
                                                                    [variant.id]:
                                                                        value,
                                                                }),
                                                            );
                                                            saleForm.setValue(
                                                                `variant_sale_prices.${variant.id}`,
                                                                value,
                                                            );
                                                            saleForm.setValue(
                                                                "sale_variant_ids",
                                                                Object.entries({
                                                                    ...variantSalePrices,
                                                                    [variant.id]:
                                                                        value,
                                                                })
                                                                    .filter(
                                                                        ([
                                                                            ,
                                                                            price,
                                                                        ]) =>
                                                                            price !==
                                                                            "",
                                                                    )
                                                                    .map(
                                                                        ([
                                                                            id,
                                                                        ]) =>
                                                                            String(
                                                                                id,
                                                                            ),
                                                                    ),
                                                            );
                                                        }}
                                                    />
                                                </td>
                                                <td>
                                                    {labelVariant(
                                                        variant.options_json,
                                                    )}
                                                </td>
                                                <td>
                                                    {sales
                                                        ? formatCurrency(
                                                              sales.min_price,
                                                          ) +
                                                          (Number(
                                                              sales.min_price,
                                                          ) ===
                                                          Number(
                                                              sales.max_price,
                                                          )
                                                              ? ""
                                                              : ` - ${formatCurrency(sales.max_price)}`)
                                                        : "-"}
                                                </td>
                                                <td>
                                                    {sales
                                                        ? `${sales.variant_count} varian / ${sales.store_count} cabang`
                                                        : "Belum terhubung"}
                                                </td>
                                                <td>
                                                    <input
                                                        type="number"
                                                        min="0.01"
                                                        step="0.01"
                                                        {...saleForm.register(
                                                            `variant_sale_prices.${variant.id}`,
                                                        )}
                                                        onChange={(event) => {
                                                            setVariantSalePrices(
                                                                (current) => ({
                                                                    ...current,
                                                                    [variant.id]:
                                                                        event
                                                                            .target
                                                                            .value,
                                                                }),
                                                            );
                                                            saleForm.setValue(
                                                                `variant_sale_prices.${variant.id}`,
                                                                event.target
                                                                    .value,
                                                            );
                                                        }}
                                                        disabled={
                                                            !sales ||
                                                            variantSalePrices[
                                                                variant.id
                                                            ] === ""
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </Table>
                        </div>
                        <div className="global-form-actions">
                            <Button type="submit" loading={saving}>
                                Terapkan Harga ke Semua Cabang
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setActiveModal("")}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {activeModal === "unlink" ? (
                <Modal
                    title="Lepaskan Hubungan Produk"
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Lepaskan hubungan produk <strong>{local?.name}</strong>{" "}
                        dari master global?
                    </p>
                    <div className="global-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={unlinkProduct}
                        >
                            Lepaskan Hubungan
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setActiveModal("")}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
            {activeModal === "match" ? (
                <Modal
                    title="Hubungkan Nama yang Sama"
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Produk yang belum terhubung dicocokkan berdasarkan nama,
                        kategori, dan satuan. Varian yang sama ikut dihubungkan.
                    </p>
                    <label className="global-checkbox">
                        <input
                            type="checkbox"
                            checked={matchAllStores}
                            onChange={(event) =>
                                setMatchAllStores(event.target.checked)
                            }
                        />{" "}
                        Terapkan ke semua cabang
                    </label>
                    <div className="global-form-actions">
                        <Button onClick={matchProducts} loading={saving}>
                            Hubungkan
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setActiveModal("")}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
            {activeModal === "import" && data?.importSource ? (
                <Modal
                    title="Ambil Produk dari Toko"
                    onClose={() => setActiveModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        <strong>{data.importSource.name}</strong>
                    </p>
                    <p>
                        Produk dan variannya akan ditambahkan ke master global.
                        Tarif maklun dan kegagalan dimulai dari 0.
                    </p>
                    <div className="global-form-actions">
                        <Button onClick={importProduct} loading={saving}>
                            Tambahkan ke Global
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setActiveModal("")}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}

function RecipeEditor({ rows, setRows, title }) {
    return (
        <section className="global-option-list">
            <h3>{title}</h3>
            {rows.map((row, index) => (
                <div className="global-recipe-row" key={index}>
                    <div className="global-field">
                        <label>Nama Meteran</label>
                        <input
                            value={row.name}
                            onChange={(event) =>
                                setRows((current) =>
                                    current.map((item, i) =>
                                        i === index
                                            ? {
                                                  ...item,
                                                  name: event.target.value.toUpperCase(),
                                              }
                                            : item,
                                    ),
                                )
                            }
                            maxLength="150"
                            required
                        />
                    </div>
                    <div className="global-field">
                        <label>Jumlah per Produk</label>
                        <input
                            type="number"
                            min="0.0001"
                            max="1000000"
                            step="0.0001"
                            value={row.quantity}
                            onChange={(event) =>
                                setRows((current) =>
                                    current.map((item, i) =>
                                        i === index
                                            ? {
                                                  ...item,
                                                  quantity: event.target.value,
                                              }
                                            : item,
                                    ),
                                )
                            }
                            required
                        />
                    </div>
                    <Button
                        variant="danger"
                        disabled={rows.length <= 1}
                        onClick={() =>
                            setRows((current) =>
                                current.filter((_, i) => i !== index),
                            )
                        }
                    >
                        Hapus
                    </Button>
                </div>
            ))}
            <Button
                variant="info"
                onClick={() => setRows((current) => [...current, newRecipe()])}
            >
                <Icon name="plus" /> Tambah Nama Meteran
            </Button>
        </section>
    );
}

function formatCurrency(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
}
