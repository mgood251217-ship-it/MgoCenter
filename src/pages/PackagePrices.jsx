import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./PackagePrices.css";

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function tracksStock(product) {
    return product.track_stock != null
        ? Number(product.track_stock) === 1
        : product.unit_type !== "~";
}

function newBundleRow(item = {}) {
    return {
        product_id: String(item.product_id || ""),
        product_variant_id: String(item.product_variant_id || ""),
        laser_conversion_id: String(item.laser_conversion_id || ""),
        size: item.size || "",
        quantity: String(item.quantity || 1),
    };
}

const emptyPackageForm = {
    id: 0,
    product_id: "",
    finishing_id: "",
    panjang: "",
    lebar: "",
    price: "",
};

export default function PackagePrices() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [packageModalOpen, setPackageModalOpen] = useState(false);
    const [editingPackage, setEditingPackage] = useState(null);
    const [packageCategoryId, setPackageCategoryId] = useState("");
    const [deletePackage, setDeletePackage] = useState(null);
    const [bundleModalOpen, setBundleModalOpen] = useState(false);
    const [editingBundle, setEditingBundle] = useState(null);
    const [bundleProductId, setBundleProductId] = useState("");
    const [bundlePrice, setBundlePrice] = useState("");
    const [bundleRows, setBundleRows] = useState([
        newBundleRow(),
        newBundleRow(),
    ]);
    const [deleteBundle, setDeleteBundle] = useState(null);
    const packageForm = useForm({ defaultValues: emptyPackageForm });
    const bundleForm = useForm({
        defaultValues: { product_id: "", price: "" },
    });
    const packageProductId = useWatch({
        control: packageForm.control,
        name: "product_id",
    });
    const packageFinishingId = useWatch({
        control: packageForm.control,
        name: "finishing_id",
    });

    const query = searchParams.toString();
    const tab = searchParams.get("tab") === "bundles" ? "bundles" : "packages";
    const storeId =
        searchParams.get("store_id") || data?.store_id || data?.store || "";

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const endpoint =
                tab === "bundles" ? "/product-bundles" : "/package-prices";
            const result = await api.get(
                `${endpoint}${query ? `?${query}` : ""}`,
            );
            setData(result);
            const resultStore = result.store_id || result.store;
            if (!searchParams.get("store_id") && resultStore) {
                const next = new URLSearchParams(searchParams);
                next.set("store_id", String(resultStore));
                setSearchParams(next, { replace: true });
            }
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, [query, searchParams, setSearchParams, tab]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        const endpoint =
            tab === "bundles" ? "/product-bundles" : "/package-prices";
        api.get(`${endpoint}${query ? `?${query}` : ""}`)
            .then((result) => {
                if (!active) return;
                setData(result);
                const resultStore = result.store_id || result.store;
                if (!searchParams.get("store_id") && resultStore) {
                    const next = new URLSearchParams(searchParams);
                    next.set("store_id", String(resultStore));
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
    }, [query, searchParams, setSearchParams, tab]);

    const categories = useMemo(() => {
        const map = new Map();
        for (const row of [...(data?.products || []), ...(data?.rules || [])]) {
            if (row.category_id)
                map.set(
                    String(row.category_id),
                    row.category || "Tanpa Kategori",
                );
        }
        return [...map.entries()].sort((a, b) =>
            a[1].localeCompare(b[1], "id"),
        );
    }, [data?.products, data?.rules]);

    const categoryId = searchParams.get("category_id") || "";
    const visibleRules = (data?.rules || []).filter(
        (rule) =>
            !categoryId ||
            categoryId === "0" ||
            String(rule.category_id) === categoryId,
    );
    const formProduct = (data?.products || []).find(
        (item) => String(item.product_id) === String(packageProductId),
    );
    const packageSupportsSize = Boolean(
        editingPackage?.requires_size || formProduct?.supports_size,
    );
    const packageRequiresSize = Boolean(
        editingPackage?.requires_size || formProduct?.requires_size,
    );

    const bundleProducts = data?.products || [];
    const parentProducts = bundleProducts.filter(
        (product) =>
            String(product.category).trim().toUpperCase() === "PELENGKAP" &&
            ["PCS", "~"].includes(product.unit_type) &&
            !tracksStock(product) &&
            !(data?.variants || []).some(
                (variant) =>
                    Number(variant.product_id) === Number(product.product_id),
            ),
    );

    function updateQuery(values) {
        const next = new URLSearchParams(searchParams);
        Object.entries(values).forEach(([key, value]) => {
            if (value === "" || value == null) next.delete(key);
            else next.set(key, String(value));
        });
        setSearchParams(next);
    }

    function switchTab(nextTab) {
        updateQuery({
            tab: nextTab === "bundles" ? "bundles" : "",
            category_id: "",
        });
    }

    function updatePackageProduct(productId) {
        const product = data?.products?.find(
            (item) => String(item.product_id) === String(productId),
        );
        setPackageCategoryId(product ? String(product.category_id) : "");
        packageForm.setValue("product_id", productId);
        packageForm.setValue("panjang", "");
        packageForm.setValue("lebar", "");
    }

    function openPackage(rule = null) {
        setError("");
        setMessage("");
        setEditingPackage(rule);
        setPackageCategoryId(rule ? String(rule.category_id || "") : "");
        packageForm.reset(
            rule
                ? {
                      id: rule.id,
                      product_id: String(rule.product_id),
                      finishing_id: String(rule.finishing_id),
                      panjang:
                          Number(rule.panjang) > 0 ? String(rule.panjang) : "",
                      lebar: Number(rule.lebar) > 0 ? String(rule.lebar) : "",
                      price: String(rule.price ?? ""),
                  }
                : emptyPackageForm,
        );
        setPackageModalOpen(true);
    }

    async function submitPackage(values) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/package-prices`, {
                command: editingPackage ? "update" : "add",
                id: values.id,
                product_id: values.product_id,
                finishing_id: values.finishing_id,
                panjang: packageSupportsSize ? values.panjang : "",
                lebar: packageSupportsSize ? values.lebar : "",
                price: values.price,
            });
            setPackageModalOpen(false);
            setMessage(
                editingPackage
                    ? "Paket berhasil diperbarui."
                    : "Paket berhasil ditambahkan.",
            );
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitDeletePackage() {
        if (!deletePackage) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/package-prices`, {
                command: "delete",
                id: deletePackage.id,
            });
            setDeletePackage(null);
            setMessage("Paket berhasil dihapus.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function resetBundleEditor(bundle = null) {
        setEditingBundle(bundle);
        setBundleProductId(String(bundle?.product_id || ""));
        setBundlePrice(bundle?.price == null ? "" : String(bundle.price));
        setBundleRows(
            bundle?.items?.length
                ? bundle.items.map(newBundleRow)
                : [newBundleRow(), newBundleRow()],
        );
        bundleForm.reset({
            product_id: String(bundle?.product_id || ""),
            price: bundle?.price == null ? "" : String(bundle.price),
        });
    }

    function openBundle(bundle = null) {
        setError("");
        setMessage("");
        resetBundleEditor(bundle);
        setBundleModalOpen(true);
    }

    function updateBundleProduct(index, productId) {
        const variants = (data?.variants || []).filter(
            (item) => String(item.product_id) === String(productId),
        );
        const rules = (data?.rules || []).filter(
            (item) => String(item.product_id) === String(productId),
        );
        setBundleRows((rows) =>
            rows.map((row, rowIndex) =>
                rowIndex === index
                    ? {
                          ...newBundleRow(),
                          product_id: productId,
                          product_variant_id:
                              variants.length === 1
                                  ? String(variants[0].id)
                                  : "",
                          laser_conversion_id:
                              rules.length === 1 ? String(rules[0].id) : "",
                          quantity: row.quantity || "1",
                      }
                    : row,
            ),
        );
    }

    function updateBundleRow(index, key, value) {
        setBundleRows((rows) =>
            rows.map((row, rowIndex) =>
                rowIndex === index ? { ...row, [key]: value } : row,
            ),
        );
    }

    function handleBundleParentChange(productId) {
        setBundleProductId(productId);
        bundleForm.setValue("product_id", productId);
        const existing = (data?.bundles || []).find(
            (bundle) => String(bundle.product_id) === String(productId),
        );
        if (existing) resetBundleEditor(existing);
        else {
            setEditingBundle(null);
            setBundlePrice("");
            setBundleRows([newBundleRow(), newBundleRow()]);
        }
    }

    async function submitBundle(values) {
        if (bundleRows.length < 2) {
            setError("Isi paket harus minimal dua baris produk.");
            return;
        }
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/product-bundles`, {
                product_id: values.product_id || bundleProductId,
                price: values.price || bundlePrice,
                items: bundleRows.map((row) => ({
                    product_id: row.product_id,
                    product_variant_id: row.product_variant_id || 0,
                    laser_conversion_id: row.laser_conversion_id || 0,
                    size: row.size,
                    quantity: row.quantity,
                })),
            });
            setBundleModalOpen(false);
            setMessage(
                editingBundle
                    ? "Paket gabungan berhasil diperbarui."
                    : "Paket gabungan berhasil ditambahkan.",
            );
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitDeleteBundle() {
        if (!deleteBundle) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(
                `/stores/${storeId}/product-bundles/${deleteBundle.id}/delete`,
                {},
            );
            setDeleteBundle(null);
            setMessage("Paket gabungan berhasil dihapus.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    const backLink = `/products?${new URLSearchParams({ store_id: String(storeId) })}`;

    return (
        <div className="package-prices-page">
            <PageHeader
                className="package-prices-header"
                title="Harga Paket"
                actions={
                    <Link className="button button-secondary" to={backLink}>
                        <Icon name="arrow-left" /> Kembali ke Produk
                    </Link>
                }
            />
            <nav className="package-tabs" aria-label="Jenis harga paket">
                <button
                    type="button"
                    className={tab === "packages" ? "active" : ""}
                    onClick={() => switchTab("packages")}
                >
                    Produk + Finishing
                </button>
                <button
                    type="button"
                    className={tab === "bundles" ? "active" : ""}
                    onClick={() => switchTab("bundles")}
                >
                    Gabungan Produk
                </button>
            </nav>
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}
            {error &&
            !packageModalOpen &&
            !deletePackage &&
            !bundleModalOpen &&
            !deleteBundle ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            {data ? (
                <section className="package-filter-card">
                    <div className="package-filter-field">
                        <label htmlFor="package-store">Toko</label>
                        <select
                            id="package-store"
                            value={storeId}
                            onChange={(event) =>
                                updateQuery({
                                    store_id: event.target.value,
                                    category_id: "",
                                })
                            }
                        >
                            {(data.stores || []).map((store) => (
                                <option
                                    key={store.store_id}
                                    value={store.store_id}
                                >
                                    {store.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    {tab === "packages" ? (
                        <div className="package-filter-field">
                            <label htmlFor="package-category">Kategori</label>
                            <select
                                id="package-category"
                                value={categoryId}
                                onChange={(event) =>
                                    updateQuery({
                                        category_id: event.target.value,
                                    })
                                }
                            >
                                <option value="">Semua Kategori</option>
                                {categories.map(([id, name]) => (
                                    <option key={id} value={id}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : null}
                </section>
            ) : null}

            {loading ? (
                <p className="page-loading">Memuat harga paket...</p>
            ) : null}
            {!loading && data && !data.ready ? (
                <div className="package-notice" role="status">
                    {tab === "bundles" ? (
                        "Pengaturan paket gabungan belum tersedia."
                    ) : (
                        <>
                            Tabel harga paket belum tersedia. Periksa migrasi
                            database untuk <code>product_package</code>.
                        </>
                    )}
                </div>
            ) : null}

            {!loading && data?.ready && tab === "packages" ? (
                <>
                    <div className="package-page-actions">
                        <Button onClick={() => openPackage()}>
                            <Icon name="plus" /> Tambah Paket
                        </Button>
                    </div>
                    <section className="package-table-card">
                        <div className="package-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Kategori / Bahan</th>
                                        <th>Finishing</th>
                                        <th>Ukuran (m)</th>
                                        <th>Harga Final / Set</th>
                                        <th>Jumlah Item Order</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleRules.length ? (
                                        visibleRules.map((rule) => (
                                            <tr key={rule.id}>
                                                <td>
                                                    <small>
                                                        {rule.category ||
                                                            "Tanpa Kategori"}
                                                    </small>
                                                    <br />
                                                    {rule.product_name ||
                                                        `Bahan tidak tersedia (#${rule.product_id})`}
                                                    {!rule.valid ? (
                                                        <small className="package-invalid">
                                                            Bahan / finishing
                                                            perlu diperiksa.
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {rule.finishing_name ||
                                                        `Finishing tidak tersedia (#${rule.finishing_id})`}
                                                </td>
                                                <td>
                                                    {rule.requires_size
                                                        ? `${Number(rule.panjang)} × ${Number(rule.lebar)}`
                                                        : "Tanpa Ukuran"}
                                                </td>
                                                <td>
                                                    {formatRupiah(rule.price)}
                                                </td>
                                                <td>
                                                    {Number(
                                                        rule.order_item_count ||
                                                            0,
                                                    ).toLocaleString("id-ID")}
                                                </td>
                                                <td>
                                                    <div className="package-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openPackage(
                                                                    rule,
                                                                )
                                                            }
                                                        >
                                                            <Icon name="pen" />{" "}
                                                            Ubah
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() => {
                                                                setError("");
                                                                setDeletePackage(
                                                                    rule,
                                                                );
                                                            }}
                                                        >
                                                            <Icon name="trash" />{" "}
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
                                                className="package-empty"
                                            >
                                                Belum ada paket
                                                {categoryId
                                                    ? " pada kategori ini"
                                                    : " untuk toko ini"}
                                                .
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </section>
                </>
            ) : null}

            {!loading && data?.ready && tab === "bundles" ? (
                <>
                    {(data.warnings || []).map((warning, index) => (
                        <div
                            className="package-notice"
                            key={`warning-${index}`}
                        >
                            {warning}
                        </div>
                    ))}
                    <div className="package-page-actions">
                        <Button onClick={() => openBundle()}>
                            <Icon name="plus" /> Tambah Paket Gabungan
                        </Button>
                    </div>
                    <section className="package-table-card">
                        <div className="package-table-scroll">
                            <Table className="bundle-list-table">
                                <thead>
                                    <tr>
                                        <th>Paket</th>
                                        <th>Harga</th>
                                        <th>Isi</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.bundles?.length ? (
                                        data.bundles.map((bundle) => (
                                            <tr key={bundle.id}>
                                                <td>
                                                    {bundle.name ||
                                                        "Produk tidak tersedia"}
                                                    {bundle.error ? (
                                                        <small className="package-invalid">
                                                            {bundle.error}
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {formatRupiah(bundle.price)}
                                                </td>
                                                <td>
                                                    {(
                                                        bundle.display_items ||
                                                        bundle.contents ||
                                                        []
                                                    ).map((item, index) => (
                                                        <div
                                                            key={`${bundle.id}-${index}`}
                                                        >
                                                            {Number(
                                                                item.quantity,
                                                            )}{" "}
                                                            × {item.label}
                                                        </div>
                                                    ))}
                                                </td>
                                                <td>
                                                    <div className="package-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openBundle(
                                                                    bundle,
                                                                )
                                                            }
                                                        >
                                                            <Icon name="pen" />{" "}
                                                            Ubah
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() => {
                                                                setError("");
                                                                setDeleteBundle(
                                                                    bundle,
                                                                );
                                                            }}
                                                        >
                                                            <Icon name="trash" />{" "}
                                                            Hapus
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="4"
                                                className="package-empty"
                                            >
                                                Belum ada paket gabungan.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </section>
                </>
            ) : null}

            {packageModalOpen ? (
                <Modal
                    title={editingPackage ? "Ubah Paket" : "Tambah Paket"}
                    onClose={() => setPackageModalOpen(false)}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="package-editor-form"
                        onSubmit={packageForm.handleSubmit(submitPackage)}
                    >
                        {editingPackage ? (
                            <p className="package-edit-summary">
                                {editingPackage.category || "Tanpa Kategori"} /{" "}
                                {editingPackage.product_name ||
                                    `Bahan #${editingPackage.product_id}`}{" "}
                                /{" "}
                                {editingPackage.finishing_name ||
                                    `Finishing #${editingPackage.finishing_id}`}
                                {editingPackage.requires_size
                                    ? ` / ${Number(editingPackage.panjang)} × ${Number(editingPackage.lebar)} m`
                                    : " / Tanpa Ukuran"}
                            </p>
                        ) : (
                            <fieldset className="package-product-picker">
                                <div className="package-field">
                                    <label htmlFor="package-modal-category">
                                        Kategori
                                    </label>
                                    <select
                                        id="package-modal-category"
                                        value={packageCategoryId}
                                        onChange={(event) => {
                                            const first = data.products.find(
                                                (item) =>
                                                    String(item.category_id) ===
                                                    event.target.value,
                                            );
                                            setPackageCategoryId(
                                                event.target.value,
                                            );
                                            packageForm.setValue(
                                                "product_id",
                                                first
                                                    ? String(first.product_id)
                                                    : "",
                                            );
                                            packageForm.setValue("panjang", "");
                                            packageForm.setValue("lebar", "");
                                        }}
                                        required
                                    >
                                        <option value="">Pilih Kategori</option>
                                        {categories.map(([id, name]) => (
                                            <option key={id} value={id}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="package-field">
                                    <label htmlFor="package-target-product">
                                        Bahan yang Digunakan
                                    </label>
                                    <select
                                        id="package-target-product"
                                        {...packageForm.register("product_id", {
                                            required: true,
                                        })}
                                        onChange={(event) =>
                                            updatePackageProduct(
                                                event.target.value,
                                            )
                                        }
                                    >
                                        <option value="">Pilih Bahan</option>
                                        {data.products
                                            .filter(
                                                (item) =>
                                                    !packageCategoryId ||
                                                    String(item.category_id) ===
                                                        packageCategoryId,
                                            )
                                            .map((item) => (
                                                <option
                                                    key={item.product_id}
                                                    value={item.product_id}
                                                >
                                                    {item.category} /{" "}
                                                    {item.name} (#
                                                    {item.product_id})
                                                </option>
                                            ))}
                                    </select>
                                </div>
                            </fieldset>
                        )}
                        <div className="package-field">
                            <label htmlFor="package-finishing">
                                Finishing Paket
                            </label>
                            <select
                                id="package-finishing"
                                {...packageForm.register("finishing_id", {
                                    required: true,
                                })}
                            >
                                <option value="">Pilih Finishing</option>
                                {(data.finishings || []).map((item) => (
                                    <option
                                        key={item.finishing_id}
                                        value={item.finishing_id}
                                    >
                                        {item.name} (#{item.finishing_id})
                                    </option>
                                ))}
                                {editingPackage &&
                                !(data.finishings || []).some(
                                    (item) =>
                                        String(item.finishing_id) ===
                                        String(packageFinishingId),
                                ) ? (
                                    <option value={packageFinishingId}>
                                        Finishing tidak tersedia (#
                                        {packageFinishingId})
                                    </option>
                                ) : null}
                            </select>
                            <small>
                                Finishing boleh berbeda kategori; otomatis
                                ditambahkan ke produk saat disimpan.
                            </small>
                        </div>
                        {packageSupportsSize ? (
                            <fieldset className="package-dimensions">
                                <div className="package-field">
                                    <label htmlFor="package-length">
                                        Panjang (m)
                                    </label>
                                    <input
                                        id="package-length"
                                        type="number"
                                        min="0.0001"
                                        max="999999.9999"
                                        step="0.0001"
                                        {...packageForm.register("panjang", {
                                            required: packageRequiresSize,
                                        })}
                                    />
                                </div>
                                <div className="package-field">
                                    <label htmlFor="package-width">
                                        Lebar (m)
                                    </label>
                                    <input
                                        id="package-width"
                                        type="number"
                                        min="0.0001"
                                        max="999999.9999"
                                        step="0.0001"
                                        {...packageForm.register("lebar", {
                                            required: packageRequiresSize,
                                        })}
                                    />
                                </div>
                                {!packageRequiresSize ? (
                                    <p>
                                        Ukuran opsional. Meteran dan stok LASER
                                        A3 tetap dihitung per pcs.
                                    </p>
                                ) : (
                                    <p>
                                        Ukuran wajib untuk produk kategori
                                        INDOOR / OUTDOOR.
                                    </p>
                                )}
                            </fieldset>
                        ) : null}
                        <div className="package-field">
                            <label htmlFor="package-price">
                                Harga Final / Set (Rp)
                            </label>
                            <input
                                id="package-price"
                                type="number"
                                min="0.01"
                                max="9999999999999.99"
                                step="0.01"
                                {...packageForm.register("price", {
                                    required: true,
                                })}
                            />
                        </div>
                        <p className="package-help-text">
                            Perubahan pengaturan tidak mengubah item dan harga
                            pada nota lama.
                        </p>
                        <div className="package-form-actions">
                            <Button type="submit" loading={saving}>
                                {editingPackage
                                    ? "Simpan Perubahan"
                                    : "Simpan Paket"}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setPackageModalOpen(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {deletePackage ? (
                <Modal
                    title="Hapus Paket"
                    onClose={() => setDeletePackage(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Hapus paket{" "}
                        <strong>
                            {deletePackage.product_name ||
                                `Bahan #${deletePackage.product_id}`}{" "}
                            /{" "}
                            {deletePackage.finishing_name ||
                                `Finishing #${deletePackage.finishing_id}`}
                        </strong>
                        ?
                    </p>
                    <p className="package-help-text">
                        Item dan harga pada nota lama tetap tersimpan.
                    </p>
                    <div className="package-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={submitDeletePackage}
                        >
                            Hapus Paket
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setDeletePackage(null)}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}

            {bundleModalOpen ? (
                <Modal
                    title={
                        editingBundle
                            ? "Ubah Paket Gabungan"
                            : "Tambah Paket Gabungan"
                    }
                    onClose={() => setBundleModalOpen(false)}
                    closeDisabled={saving}
                    size="extra-large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="bundle-editor-form"
                        onSubmit={bundleForm.handleSubmit(submitBundle)}
                    >
                        <div className="bundle-editor-top">
                            <div className="package-field">
                                <label htmlFor="bundle-parent">
                                    Produk Paket
                                </label>
                                <select
                                    id="bundle-parent"
                                    {...bundleForm.register("product_id", {
                                        required: true,
                                    })}
                                    value={bundleProductId}
                                    onChange={(event) =>
                                        handleBundleParentChange(
                                            event.target.value,
                                        )
                                    }
                                    required
                                >
                                    <option value="">Pilih Produk Paket</option>
                                    {parentProducts.map((item) => (
                                        <option
                                            key={item.product_id}
                                            value={item.product_id}
                                        >
                                            #{item.product_id} {item.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="package-field">
                                <label htmlFor="bundle-price">
                                    Harga Paket (Rp)
                                </label>
                                <input
                                    id="bundle-price"
                                    type="number"
                                    min="0.01"
                                    max="9999999999999.99"
                                    step="0.01"
                                    {...bundleForm.register("price", {
                                        required: true,
                                    })}
                                    value={bundlePrice}
                                    onChange={(event) => {
                                        bundleForm.setValue(
                                            "price",
                                            event.target.value,
                                        );
                                        setBundlePrice(event.target.value);
                                    }}
                                    required
                                />
                            </div>
                        </div>
                        <div className="bundle-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Produk</th>
                                        <th>Varian</th>
                                        <th>Konversi Print Laser</th>
                                        <th>Ukuran (Opsional)</th>
                                        <th>Jumlah</th>
                                        <th />
                                    </tr>
                                </thead>
                                <tbody>
                                    {bundleRows.map((row, index) => {
                                        const variants = (
                                            data.variants || []
                                        ).filter(
                                            (item) =>
                                                String(item.product_id) ===
                                                String(row.product_id),
                                        );
                                        const rules = (data.rules || []).filter(
                                            (item) =>
                                                String(item.product_id) ===
                                                String(row.product_id),
                                        );
                                        const itemProduct = bundleProducts.find(
                                            (item) =>
                                                String(item.product_id) ===
                                                String(row.product_id),
                                        );
                                        const isLaserProduct =
                                            String(itemProduct?.category || "")
                                                .trim()
                                                .toUpperCase() ===
                                            "ANEKA CETAK";
                                        return (
                                            <tr key={`bundle-row-${index}`}>
                                                <td data-label="Produk">
                                                    <select
                                                        value={row.product_id}
                                                        onChange={(event) =>
                                                            updateBundleProduct(
                                                                index,
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        required
                                                    >
                                                        <option value="">
                                                            Pilih Produk Isi
                                                        </option>
                                                        {bundleProducts
                                                            .filter(
                                                                (item) =>
                                                                    Number(
                                                                        item.product_id,
                                                                    ) !==
                                                                        Number(
                                                                            bundleProductId,
                                                                        ) &&
                                                                    !(
                                                                        data.bundles ||
                                                                        []
                                                                    ).some(
                                                                        (
                                                                            bundle,
                                                                        ) =>
                                                                            Number(
                                                                                bundle.product_id,
                                                                            ) ===
                                                                            Number(
                                                                                item.product_id,
                                                                            ),
                                                                    ),
                                                            )
                                                            .map((item) => (
                                                                <option
                                                                    key={
                                                                        item.product_id
                                                                    }
                                                                    value={
                                                                        item.product_id
                                                                    }
                                                                >
                                                                    {
                                                                        item.category
                                                                    }{" "}
                                                                    /{" "}
                                                                    {item.name}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </td>
                                                <td data-label="Varian">
                                                    <select
                                                        value={
                                                            row.product_variant_id
                                                        }
                                                        onChange={(event) =>
                                                            updateBundleRow(
                                                                index,
                                                                "product_variant_id",
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        required={
                                                            variants.length > 0
                                                        }
                                                        disabled={
                                                            !row.product_id ||
                                                            !variants.length
                                                        }
                                                    >
                                                        <option value="">
                                                            {variants.length
                                                                ? "Pilih Varian"
                                                                : "Tanpa Varian"}
                                                        </option>
                                                        {variants.map(
                                                            (item) => (
                                                                <option
                                                                    key={
                                                                        item.id
                                                                    }
                                                                    value={
                                                                        item.id
                                                                    }
                                                                >
                                                                    {item.label}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </td>
                                                <td data-label="Konversi Print Laser">
                                                    <select
                                                        value={
                                                            row.laser_conversion_id
                                                        }
                                                        onChange={(event) =>
                                                            updateBundleRow(
                                                                index,
                                                                "laser_conversion_id",
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        required={
                                                            isLaserProduct ||
                                                            rules.length > 0
                                                        }
                                                        disabled={
                                                            !row.product_id ||
                                                            !rules.length
                                                        }
                                                    >
                                                        <option value="">
                                                            {rules.length
                                                                ? "Pilih Konversi"
                                                                : isLaserProduct
                                                                  ? "Belum Ada Konversi"
                                                                  : "Tanpa Konversi"}
                                                        </option>
                                                        {rules.map((item) => (
                                                            <option
                                                                key={item.id}
                                                                value={item.id}
                                                            >
                                                                {[
                                                                    item.laser_name,
                                                                    item.size,
                                                                    item.finishing_names,
                                                                ]
                                                                    .filter(
                                                                        Boolean,
                                                                    )
                                                                    .join(
                                                                        " / ",
                                                                    )}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td data-label="Ukuran">
                                                    <input
                                                        value={row.size}
                                                        onChange={(event) =>
                                                            updateBundleRow(
                                                                index,
                                                                "size",
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        maxLength={80}
                                                        placeholder="Ukuran"
                                                        disabled={
                                                            rules.length > 0
                                                        }
                                                    />
                                                </td>
                                                <td data-label="Jumlah">
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max="10000"
                                                        step="1"
                                                        value={row.quantity}
                                                        onChange={(event) =>
                                                            updateBundleRow(
                                                                index,
                                                                "quantity",
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        required
                                                    />
                                                </td>
                                                <td>
                                                    <Button
                                                        variant="danger"
                                                        onClick={() =>
                                                            setBundleRows(
                                                                (rows) =>
                                                                    rows.length >
                                                                    2
                                                                        ? rows.filter(
                                                                              (
                                                                                  _,
                                                                                  rowIndex,
                                                                              ) =>
                                                                                  rowIndex !==
                                                                                  index,
                                                                          )
                                                                        : rows,
                                                            )
                                                        }
                                                        disabled={
                                                            bundleRows.length <=
                                                            2
                                                        }
                                                    >
                                                        Hapus
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </Table>
                        </div>
                        <div className="bundle-editor-controls">
                            <Button
                                variant="info"
                                onClick={() =>
                                    setBundleRows((rows) =>
                                        rows.length < 30
                                            ? [...rows, newBundleRow()]
                                            : rows,
                                    )
                                }
                                disabled={bundleRows.length >= 30}
                            >
                                <Icon name="plus" /> Tambah Isi
                            </Button>
                            <span>
                                {bundleRows.length} baris isi · minimal 2,
                                maksimal 30
                            </span>
                        </div>
                        <div className="package-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Paket
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setBundleModalOpen(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {deleteBundle ? (
                <Modal
                    title="Hapus Paket Gabungan"
                    onClose={() => setDeleteBundle(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Hapus pengaturan paket{" "}
                        <strong>
                            {deleteBundle.name ||
                                `Produk #${deleteBundle.product_id}`}
                        </strong>
                        ?
                    </p>
                    <p className="package-help-text">
                        Produk, stok, dan nota lama tetap tersimpan.
                    </p>
                    <div className="package-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={submitDeleteBundle}
                        >
                            Hapus Paket
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setDeleteBundle(null)}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
