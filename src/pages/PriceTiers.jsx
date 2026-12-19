import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./PriceTiers.css";

function measureFor(product) {
    const unit = String(product.unit_type || "")
        .trim()
        .toUpperCase();
    const category = String(product.category || "")
        .trim()
        .toUpperCase();
    const name = String(product.name || "")
        .trim()
        .toUpperCase();
    if (
        unit === "MENIT" ||
        (["PCS", "~"].includes(unit) &&
            category === "JASA" &&
            ["SETTING", "POTONG AKRILIK"].includes(name))
    )
        return null;
    if (["PCS", "~"].includes(unit)) return "pcs";
    if (unit === "CM" || unit === "CM2") return "cm2";
    if (
        (unit === "M" || unit === "M2") &&
        !["DTF", "DTF UV"].includes(category)
    )
        return "m2";
    return null;
}

function unitLabel(measure) {
    return { pcs: "pcs", m2: "m²", cm2: "cm²" }[measure] || "pcs";
}

function unsupportedMessage(product) {
    const category = String(product.category || "")
        .trim()
        .toUpperCase();
    if (["DTF", "DTF UV"].includes(category))
        return "DTF/DTF UV memakai perhitungan khusus. Harga bertingkat untuk perhitungan ini belum tersedia.";
    if (
        String(product.unit_type || "")
            .trim()
            .toUpperCase() === "MENIT" ||
        (category === "JASA" &&
            ["SETTING", "POTONG AKRILIK"].includes(
                String(product.name || "")
                    .trim()
                    .toUpperCase(),
            ))
    )
        return "Harga bertingkat berdasarkan waktu belum tersedia.";
    return "Harga bertingkat tersedia untuk PCS, M/M2, dan CM/CM2.";
}

function tracksStock(product) {
    return product.track_stock != null
        ? Number(product.track_stock) === 1
        : product.unit_type !== "~";
}

function emptyTier() {
    return { quantity_above: "", price: "" };
}

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function formatNumber(value) {
    return Number(value).toLocaleString("id-ID", { maximumFractionDigits: 4 });
}

export default function PriceTiers() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editorCategory, setEditorCategory] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [returnToEditor, setReturnToEditor] = useState(false);
    const tierForm = useForm({
        defaultValues: { product_id: "", product_variant_id: "0", tiers: [] },
    });
    const {
        fields: tierFields,
        append: appendTier,
        remove: removeTierField,
    } = useFieldArray({ control: tierForm.control, name: "tiers" });
    const form = {
        product_id:
            useWatch({ control: tierForm.control, name: "product_id" }) || "",
        product_variant_id:
            useWatch({
                control: tierForm.control,
                name: "product_variant_id",
            }) || "0",
        tiers: useWatch({ control: tierForm.control, name: "tiers" }) || [],
    };

    const query = searchParams.toString();
    const categoryId = searchParams.get("category_id") || "";
    const storeId = searchParams.get("store_id") || data?.store || "";
    const products = data?.products || [];
    const productById = useMemo(
        () =>
            new Map(
                products.map((product) => [
                    String(product.product_id),
                    product,
                ]),
            ),
        [products],
    );
    const selectedProduct = productById.get(String(form.product_id));
    const variants = data?.variantsByProduct?.[form.product_id] || [];
    const selectedVariant = variants.find(
        (variant) => Number(variant.id) === Number(form.product_variant_id),
    );
    const measure = selectedProduct ? measureFor(selectedProduct) : null;
    const unsupported =
        selectedProduct && !measure ? unsupportedMessage(selectedProduct) : "";
    const variantUnsupported =
        Number(form.product_variant_id) > 0 && !data?.variantReady
            ? "Jalankan SQL product_variant_price_tiers.sql untuk mengatur harga per varian."
            : "";
    const editorWarning = unsupported || variantUnsupported || "";
    const groups = data?.groups || {};

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        api.get(`/price-tiers${query ? `?${query}` : ""}`)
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
        if (!data?.ready || !data.selected || editorOpen) return;
        const product = productById.get(String(data.selected));
        if (product) openEditor(product, Number(data.variantId || 0), true);
        // Open product/variant deep links after catalog data is loaded.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data]);

    function updateQuery(values) {
        const next = new URLSearchParams(searchParams);
        Object.entries(values).forEach(([key, value]) => {
            if (value === "" || value == null) next.delete(key);
            else next.set(key, String(value));
        });
        setSearchParams(next);
    }

    function rulesFor(productId, variantId) {
        return groups[`${productId}:${variantId}`] || [];
    }

    function openEditor(
        product = null,
        variantId = null,
        fromDeepLink = false,
    ) {
        setError("");
        setMessage("");
        const productId = product ? String(product.product_id) : "";
        const productVariants = data?.variantsByProduct?.[productId] || [];
        const targetVariant = product
            ? Number(variantId ?? productVariants[0]?.id ?? 0)
            : 0;
        setEditorCategory(product ? String(product.category_id) : categoryId);
        const saved = product ? rulesFor(productId, targetVariant) : [];
        setEditing(Boolean(saved.length) || fromDeepLink);
        tierForm.reset({
            product_id: productId,
            product_variant_id: String(targetVariant),
            tiers: saved.length
                ? saved.map((tier) => ({
                      quantity_above: String(tier.quantity_above),
                      price: String(tier.price),
                  }))
                : [emptyTier()],
        });
        setEditorOpen(true);
    }

    function setProduct(productId) {
        const product = productById.get(String(productId));
        const productVariants =
            data?.variantsByProduct?.[String(productId)] || [];
        const targetVariant = productVariants[0]?.id || 0;
        const saved = product ? rulesFor(productId, targetVariant) : [];
        setEditing(false);
        tierForm.reset({
            product_id: String(productId),
            product_variant_id: String(targetVariant),
            tiers: saved.length
                ? saved.map((tier) => ({
                      quantity_above: String(tier.quantity_above),
                      price: String(tier.price),
                  }))
                : [emptyTier()],
        });
    }

    function setVariant(variantId) {
        const saved = rulesFor(form.product_id, variantId);
        setEditing(Boolean(saved.length));
        tierForm.reset({
            product_variant_id: String(variantId),
            product_id: form.product_id,
            tiers: saved.length
                ? saved.map((tier) => ({
                      quantity_above: String(tier.quantity_above),
                      price: String(tier.price),
                  }))
                : [emptyTier()],
        });
    }

    function addTier() {
        appendTier(emptyTier());
    }

    function removeTier(index) {
        removeTierField(index);
    }

    async function submitTiers(values) {
        if (!selectedProduct || editorWarning) return;
        const seen = new Set();
        for (const tier of values.tiers) {
            const quantity = Number(tier.quantity_above);
            if (measure === "pcs" && !Number.isInteger(quantity)) {
                setError("Batas jumlah untuk produk PCS harus bilangan bulat.");
                return;
            }
            const key = quantity.toFixed(4);
            if (seen.has(key)) {
                setError(
                    "Batas jumlah yang sama tidak boleh ditulis dua kali.",
                );
                return;
            }
            seen.add(key);
        }
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/price-tiers`, {
                command: "save",
                product_id: values.product_id,
                product_variant_id: values.product_variant_id,
                quantity_above: values.tiers.map((tier) => tier.quantity_above),
                price: values.tiers.map((tier) => tier.price),
            });
            setEditorOpen(false);
            setMessage("Harga bertingkat berhasil disimpan.");
            updateQuery({ product_id: "", product_variant_id: "" });
            setRefreshKey((current) => current + 1);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function openDelete(target, fromEditor = false) {
        const product = productById.get(String(target.product_id));
        setDeleteTarget({
            ...target,
            name:
                target.name || product?.name || `Produk #${target.product_id}`,
        });
        setReturnToEditor(fromEditor);
        if (fromEditor) setEditorOpen(false);
        setError("");
    }

    async function submitDelete() {
        if (!deleteTarget) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/price-tiers`, {
                command: "delete",
                product_id: deleteTarget.product_id,
                product_variant_id: deleteTarget.product_variant_id,
            });
            setDeleteTarget(null);
            setReturnToEditor(false);
            setMessage("Harga bertingkat berhasil dihapus.");
            updateQuery({ product_id: "", product_variant_id: "" });
            setRefreshKey((current) => current + 1);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function cancelDelete() {
        setDeleteTarget(null);
        if (returnToEditor) setEditorOpen(true);
        setReturnToEditor(false);
    }

    const backLink = `/products?${new URLSearchParams({ store_id: String(storeId), category_id: categoryId })}`;
    const visibleGroups = Object.entries(groups).filter(
        ([, rows]) =>
            !categoryId || String(rows[0]?.category_id) === categoryId,
    );
    const basePrice = Number(
        selectedVariant?.price ?? selectedProduct?.price ?? 0,
    );
    const isMinimumPrintUv =
        String(selectedProduct?.category || "")
            .trim()
            .toUpperCase() === "AKRILIK" &&
        String(selectedProduct?.name || "")
            .trim()
            .toUpperCase() === "PRINT UV";
    const selectedUnit = unitLabel(measure);

    return (
        <div className="price-tiers-page">
            <PageHeader
                className="price-tiers-header"
                title="Harga Bertingkat"
                actions={
                    <Link className="button button-secondary" to={backLink}>
                        <Icon name="arrow-left" /> Kembali ke Produk
                    </Link>
                }
            />
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}
            {error && !editorOpen && !deleteTarget ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            {data ? (
                <section className="tier-filter-card">
                    <div className="tier-filter-field">
                        <label htmlFor="tiers-store">Toko</label>
                        <select
                            id="tiers-store"
                            value={storeId}
                            onChange={(event) =>
                                updateQuery({
                                    store_id: event.target.value,
                                    category_id: "",
                                    product_id: "",
                                    product_variant_id: "",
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
                    <div className="tier-filter-field">
                        <label htmlFor="tiers-category">Kategori</label>
                        <select
                            id="tiers-category"
                            value={categoryId}
                            onChange={(event) =>
                                updateQuery({
                                    category_id: event.target.value,
                                    product_id: "",
                                    product_variant_id: "",
                                })
                            }
                        >
                            <option value="">Semua kategori</option>
                            {(data.categories || []).map((category) => (
                                <option
                                    key={category.category_id}
                                    value={category.category_id}
                                >
                                    {category.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </section>
            ) : null}

            {loading ? (
                <p className="page-loading">Memuat harga bertingkat...</p>
            ) : null}
            {!loading && data && !data.ready ? (
                <div className="tier-notice" role="status">
                    Pengaturan harga bertingkat belum tersedia. Periksa
                    pemasangan tabel <code>product_price_tiers</code>.
                </div>
            ) : null}
            {!loading && data?.ready ? (
                <>
                    <div className="tier-page-actions">
                        <Button onClick={() => openEditor()}>
                            <Icon name="plus" /> Tambah Harga Bertingkat
                        </Button>
                    </div>
                    <section className="tier-table-card">
                        <div className="tier-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Kategori / Produk</th>
                                        <th>Varian</th>
                                        <th>Harga Bertingkat</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleGroups.length ? (
                                        visibleGroups.map(([key, rows]) => {
                                            const row = rows[0];
                                            const productId = Number(
                                                row.product_id,
                                            );
                                            const variantId = Number(
                                                row.product_variant_id || 0,
                                            );
                                            const product = productById.get(
                                                String(productId),
                                            );
                                            const name =
                                                row.product_name ||
                                                `Produk tidak tersedia (#${productId})`;
                                            const variantLabel = variantId
                                                ? String(
                                                      row.variant_label ||
                                                          `Varian #${variantId}`,
                                                  ).toUpperCase()
                                                : "Tanpa varian";
                                            const tierUnit = product
                                                ? unitLabel(measureFor(product))
                                                : unitLabel("pcs");
                                            return (
                                                <tr key={key}>
                                                    <td>
                                                        <small>
                                                            {row.category ||
                                                                "Tanpa kategori"}
                                                        </small>
                                                        <br />
                                                        {name}
                                                    </td>
                                                    <td>{variantLabel}</td>
                                                    <td>
                                                        {rows.map(
                                                            (tier, index) => (
                                                                <div
                                                                    key={`${key}-${index}`}
                                                                >
                                                                    Lebih dari{" "}
                                                                    {formatNumber(
                                                                        tier.quantity_above,
                                                                    )}{" "}
                                                                    {tierUnit}:{" "}
                                                                    <strong>
                                                                        {formatRupiah(
                                                                            tier.price,
                                                                        )}
                                                                    </strong>
                                                                </div>
                                                            ),
                                                        )}
                                                    </td>
                                                    <td>
                                                        <div className="tier-row-actions">
                                                            {product ? (
                                                                <Button
                                                                    variant="info"
                                                                    onClick={() =>
                                                                        openEditor(
                                                                            product,
                                                                            variantId,
                                                                        )
                                                                    }
                                                                >
                                                                    <Icon name="pen" />{" "}
                                                                    Ubah
                                                                </Button>
                                                            ) : null}
                                                            <Button
                                                                variant="danger"
                                                                onClick={() =>
                                                                    openDelete({
                                                                        product_id:
                                                                            productId,
                                                                        product_variant_id:
                                                                            variantId,
                                                                        name: `${name} / ${variantLabel}`,
                                                                    })
                                                                }
                                                            >
                                                                <Icon name="trash" />{" "}
                                                                Hapus
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="4"
                                                className="tier-empty"
                                            >
                                                Belum ada harga bertingkat
                                                {categoryId
                                                    ? " pada kategori ini"
                                                    : " di toko ini"}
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

            {editorOpen ? (
                <Modal
                    title={
                        editing
                            ? "Ubah Harga Bertingkat"
                            : "Tambah Harga Bertingkat"
                    }
                    onClose={() => setEditorOpen(false)}
                    closeDisabled={saving}
                    size="extra-large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="tier-editor-form"
                        onSubmit={tierForm.handleSubmit(submitTiers)}
                    >
                        {!editing ? (
                            <div className="tier-picker">
                                <div className="tier-field">
                                    <label htmlFor="tier-modal-category">
                                        Kategori
                                    </label>
                                    <select
                                        id="tier-modal-category"
                                        value={editorCategory}
                                        onChange={(event) => {
                                            setEditorCategory(
                                                event.target.value,
                                            );
                                            tierForm.reset({
                                                product_id: "",
                                                product_variant_id: "0",
                                                tiers: [],
                                            });
                                            setEditing(false);
                                        }}
                                    >
                                        <option value="">Pilih kategori</option>
                                        {(data?.categories || []).map(
                                            (category) => (
                                                <option
                                                    key={category.category_id}
                                                    value={category.category_id}
                                                >
                                                    {category.name}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </div>
                                <div className="tier-field">
                                    <label htmlFor="tier-modal-product">
                                        Produk
                                    </label>
                                    <select
                                        id="tier-modal-product"
                                        {...tierForm.register("product_id", {
                                            required: true,
                                        })}
                                        onChange={(event) =>
                                            setProduct(event.target.value)
                                        }
                                    >
                                        <option value="">Pilih produk</option>
                                        {products
                                            .filter(
                                                (product) =>
                                                    !editorCategory ||
                                                    String(
                                                        product.category_id,
                                                    ) ===
                                                        String(editorCategory),
                                            )
                                            .map((product) => (
                                                <option
                                                    key={product.product_id}
                                                    value={product.product_id}
                                                >
                                                    {product.category} /{" "}
                                                    {product.name} (#
                                                    {product.product_id})
                                                </option>
                                            ))}
                                    </select>
                                </div>
                            </div>
                        ) : (
                            <p className="tier-summary">
                                {selectedProduct?.category || "Tanpa kategori"}{" "}
                                /{" "}
                                {selectedProduct?.name ||
                                    `Produk #${form.product_id}`}
                            </p>
                        )}
                        {selectedProduct ? (
                            <>
                                {variants.length ||
                                Number(form.product_variant_id) ? (
                                    <div className="tier-field">
                                        <label htmlFor="tier-modal-variant">
                                            Varian
                                        </label>
                                        <select
                                            id="tier-modal-variant"
                                            {...tierForm.register(
                                                "product_variant_id",
                                            )}
                                            onChange={(event) =>
                                                setVariant(event.target.value)
                                            }
                                        >
                                            <option value="0">
                                                Tanpa varian (harga produk)
                                            </option>
                                            {variants.map((variant) => (
                                                <option
                                                    key={variant.id}
                                                    value={variant.id}
                                                >
                                                    {variant.label.toUpperCase()}
                                                </option>
                                            ))}
                                            {Number(form.product_variant_id) &&
                                            !selectedVariant ? (
                                                <option
                                                    value={
                                                        form.product_variant_id
                                                    }
                                                >
                                                    Varian tidak tersedia
                                                </option>
                                            ) : null}
                                        </select>
                                    </div>
                                ) : null}
                                {editorWarning ? (
                                    <div className="tier-notice" role="status">
                                        {editorWarning}
                                    </div>
                                ) : (
                                    <>
                                        <div className="tier-base-price">
                                            Harga dasar normal:{" "}
                                            <strong>
                                                {formatRupiah(basePrice)}/
                                                {selectedUnit}
                                            </strong>
                                        </div>
                                        {data?.promotions?.[form.product_id] &&
                                        measure === "pcs" ? (
                                            <div className="tier-promotion-notice">
                                                Promo beli gratis sedang
                                                berlaku. Harga bertingkat
                                                digunakan setelah promo dihapus.
                                            </div>
                                        ) : null}
                                        <p className="tier-quantity-note">
                                            Jumlah dikumpulkan per{" "}
                                            {Number(form.product_variant_id)
                                                ? "varian"
                                                : "produk tanpa varian"}{" "}
                                            dalam satu nota; antar varian tidak
                                            digabung.{" "}
                                            {measure === "pcs"
                                                ? "Batas 10 berarti mulai 11 pcs."
                                                : `Luas = panjang × lebar × jumlah. Batas dihitung dalam ${selectedUnit}.`}
                                        </p>
                                        {selectedProduct &&
                                        !tracksStock(selectedProduct) ? (
                                            <p className="tier-help">
                                                Stok produk tidak dibatasi dan
                                                tidak dikurangi.
                                            </p>
                                        ) : null}
                                        {isMinimumPrintUv ? (
                                            <p className="tier-help">
                                                Minimum tagihan item PRINT UV
                                                tetap Rp7.500.
                                            </p>
                                        ) : null}
                                        <div className="tier-table-scroll tier-editor-table">
                                            <Table>
                                                <thead>
                                                    <tr>
                                                        <th>
                                                            Jumlah lebih dari (
                                                            {selectedUnit})
                                                        </th>
                                                        <th>
                                                            Harga dasar /{" "}
                                                            {selectedUnit} (Rp)
                                                        </th>
                                                        <th>Aksi</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {tierFields.map(
                                                        (field, index) => (
                                                            <tr key={field.id}>
                                                                <td>
                                                                    <input
                                                                        aria-label="Jumlah lebih dari"
                                                                        type="number"
                                                                        min="0"
                                                                        max="999999999999.9999"
                                                                        step={
                                                                            measure ===
                                                                            "pcs"
                                                                                ? "1"
                                                                                : "0.0001"
                                                                        }
                                                                        {...tierForm.register(
                                                                            `tiers.${index}.quantity_above`,
                                                                            {
                                                                                required: true,
                                                                            },
                                                                        )}
                                                                    />
                                                                </td>
                                                                <td>
                                                                    <input
                                                                        aria-label="Harga tingkat"
                                                                        type="number"
                                                                        min="0.01"
                                                                        max="9999999999999.99"
                                                                        step="0.01"
                                                                        {...tierForm.register(
                                                                            `tiers.${index}.price`,
                                                                            {
                                                                                required: true,
                                                                            },
                                                                        )}
                                                                    />
                                                                </td>
                                                                <td>
                                                                    <Button
                                                                        variant="danger"
                                                                        onClick={() =>
                                                                            removeTier(
                                                                                index,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            form
                                                                                .tiers
                                                                                .length <=
                                                                            1
                                                                        }
                                                                    >
                                                                        <Icon name="trash" />{" "}
                                                                        Hapus
                                                                        baris
                                                                    </Button>
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )}
                                                </tbody>
                                            </Table>
                                        </div>
                                        <Button
                                            variant="success"
                                            onClick={addTier}
                                        >
                                            <Icon name="plus" /> Tambah Tingkat
                                        </Button>
                                        <details className="tier-howto">
                                            <summary>Cara perhitungan</summary>
                                            <div>
                                                <p>
                                                    Batas harus dilewati.
                                                    Tingkat tertinggi yang
                                                    terpenuhi berlaku untuk
                                                    seluruh jumlah. Harga
                                                    menggantikan harga dasar;
                                                    biaya finishing tetap
                                                    ditambahkan. Harga paket dan
                                                    konversi print laser
                                                    mengikuti pengaturannya
                                                    masing-masing.
                                                </p>
                                                <p>
                                                    Perubahan berlaku untuk nota
                                                    baru. Nota yang sudah
                                                    tersimpan tetap memakai
                                                    aturan sebelumnya.
                                                </p>
                                            </div>
                                        </details>
                                        {rulesFor(
                                            form.product_id,
                                            form.product_variant_id,
                                        ).length ? (
                                            <Button
                                                variant="danger"
                                                onClick={() =>
                                                    openDelete(
                                                        {
                                                            product_id:
                                                                form.product_id,
                                                            product_variant_id:
                                                                form.product_variant_id,
                                                            name: `${selectedProduct.name}${Number(form.product_variant_id) ? ` / ${selectedVariant?.label || `Varian #${form.product_variant_id}`}` : " (tanpa varian)"}`,
                                                        },
                                                        true,
                                                    )
                                                }
                                            >
                                                <Icon name="trash" /> Hapus
                                                Seluruh Tingkatan
                                            </Button>
                                        ) : null}
                                    </>
                                )}
                            </>
                        ) : null}
                        <div className="tier-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                                disabled={
                                    !selectedProduct || Boolean(editorWarning)
                                }
                            >
                                Simpan Harga Bertingkat
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setEditorOpen(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {deleteTarget ? (
                <Modal
                    title="Hapus Harga Bertingkat"
                    onClose={cancelDelete}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Hapus seluruh tingkatan untuk{" "}
                        <strong>{deleteTarget.name}</strong>?
                    </p>
                    <p className="tier-help">
                        Aturan pada nota yang sudah tersimpan tetap
                        dipertahankan.
                    </p>
                    <div className="tier-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={submitDelete}
                        >
                            Hapus Tingkatan
                        </Button>
                        <Button variant="secondary" onClick={cancelDelete}>
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
