import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Order.css";

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function dateLabel(value, includeTime = true) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(date);
}

function itemSize(item) {
    if (item.size && item.size !== "-") return item.size;
    if (Number(item.panjang) && Number(item.lebar))
        return `${item.panjang} × ${item.lebar} m`;
    return "-";
}

export default function Order() {
    const [searchParams] = useSearchParams();
    const storeId = searchParams.get("store_id") || "";
    const orderId = searchParams.get("id") || "";
    const [overview, setOverview] = useState(null);
    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const noteForm = useForm({ defaultValues: { note: "" } });
    const paymentForm = useForm({
        defaultValues: { nominal: "", payment_method: "TF" },
    });
    const itemFormApi = useForm({
        defaultValues: {
            product_id: "",
            product_variant_id: "",
            laser_product_id: "",
            quantity: "1",
            size: "-",
            panjang: "",
            lebar: "",
            panjangSublim: "",
            lebarSublim: "",
            waktu: "",
            kiloan: "",
            diskon: "",
            finishing: [],
        },
    });
    const maklunForm = useForm({ defaultValues: { store_id: "0" } });
    const paymentEditForm = useForm({
        defaultValues: {
            nominal: "",
            payment_method: "TF",
            tanggal: "",
            keterangan: "",
        },
    });
    const paymentDeleteForm = useForm({
        defaultValues: { keterangan_hapus: "" },
    });
    const itemForm =
        useWatch({ control: itemFormApi.control }) || itemFormApi.getValues();
    const payment = useWatch({ control: paymentForm.control }) || {
        nominal: "",
        payment_method: "TF",
    };
    const note = useWatch({ control: noteForm.control, name: "note" }) || "";
    const [showPaymentForm, setShowPaymentForm] = useState(false);
    const [deletingItem, setDeletingItem] = useState(null);
    const [editingMaklun, setEditingMaklun] = useState(null);
    const maklunTarget =
        useWatch({ control: maklunForm.control, name: "store_id" }) || "0";
    const [editingPayment, setEditingPayment] = useState(null);
    const [deletingPayment, setDeletingPayment] = useState(null);

    const [categoryId, setCategoryId] = useState("");
    const [products, setProducts] = useState([]);
    const [finishings, setFinishings] = useState([]);
    const [variants, setVariants] = useState([]);
    const [laserRules, setLaserRules] = useState([]);
    const [packageRules, setPackageRules] = useState([]);
    const [discountEnabled, setDiscountEnabled] = useState(false);
    const [pricePreview, setPricePreview] = useState(null);
    const setItemForm = (updater) => {
        const current = itemFormApi.getValues();
        const next = typeof updater === "function" ? updater(current) : updater;
        Object.entries(next).forEach(([key, value]) =>
            itemFormApi.setValue(key, value, { shouldDirty: true }),
        );
    };

    const selectedProduct = products.find(
        (product) => String(product.product_id) === String(itemForm.product_id),
    );
    const selectedCategory = (overview?.categories || []).find(
        (category) => String(category.category_id) === String(categoryId),
    );
    const categoryName = String(selectedCategory?.name || "")
        .trim()
        .toUpperCase();
    const productName = String(selectedProduct?.name || "")
        .trim()
        .toUpperCase();
    const productUnit = String(
        selectedProduct?.unit_type || selectedProduct?.unit || "",
    )
        .trim()
        .toUpperCase();
    const clothingSize =
        ["TEKSTIL", "PAKAIAN", "JERSEY"].includes(categoryName) ||
        (categoryName === "DTF" &&
            productName.includes("KAOS") &&
            productUnit === "PCS");
    const showDimensions = ["M", "M2", "CM", "CM2"].includes(productUnit);
    const showWeight =
        productUnit === "KG" ||
        (productName.includes("BAHAN") && productUnit === "PCS");
    const showTime =
        productUnit === "MENIT" ||
        (categoryName === "JASA" &&
            ["PCS", "~"].includes(productUnit) &&
            ["SETTING", "POTONG AKRILIK"].includes(productName));
    const sublimTransfer =
        categoryName === "SUBLIM" &&
        (productName.includes("TRANSFERPAPER") ||
            productName.includes("PRINT PRES"));
    const laserChoices = laserRules.filter(
        (rule) =>
            String(rule.product_id) === String(itemForm.product_id) &&
            Number(rule.valid) === 1,
    );
    const laserItem = categoryName === "ANEKA CETAK" && laserChoices.length > 0;
    const laserMaterials = [
        ...new Map(
            laserChoices.map((rule) => [
                String(rule.laser_product_id),
                rule.laser_name,
            ]),
        ).entries(),
    ];
    const laserSizes = laserChoices.filter(
        (rule) =>
            String(rule.laser_product_id) ===
                String(itemForm.laser_product_id || "") &&
            rule.finishing_ids === itemForm.finishing.join(","),
    );
    const packageChoices = packageRules.filter(
        (rule) =>
            String(rule.product_id) === String(itemForm.product_id) &&
            Number(rule.valid) === 1 &&
            itemForm.finishing.includes(String(rule.finishing_id)),
    );
    const sizeOptions = [
        ...new Set(
            products
                .map((product) =>
                    String(product.name || "")
                        .match(/[\d.]+\s*[x×X]\s*[\d.]+/)?.[0]
                        ?.replace(/\s+/g, ""),
                )
                .filter(Boolean),
        ),
    ];
    const showFinishing = ![
        "PAKET INDOOR OUTDOOR",
        "STAMP",
        "MERCENDISE",
        "MERCENDISE AKRILIK",
    ].includes(categoryName);

    const loadOrder = useCallback(async () => {
        if (!storeId || !orderId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError("");
        try {
            const [summary, items] = await Promise.all([
                api.get(`/stores/${storeId}/orders/${orderId}/overview`),
                api.get(`/stores/${storeId}/orders/${orderId}?unit_schema=4`),
            ]);
            setOverview(summary);
            setDetail(items);
            noteForm.reset({ note: items.note || "" });
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, [storeId, orderId]);

    useEffect(() => {
        loadOrder();
    }, [loadOrder]);

    useEffect(() => {
        if (!storeId || !categoryId) {
            setProducts([]);
            setLaserRules([]);
            setPackageRules([]);
            return;
        }
        let active = true;
        Promise.all([
            api.get(
                `/stores/${storeId}/products?category_id=${encodeURIComponent(categoryId)}`,
            ),
            api
                .get(
                    `/stores/${storeId}/laser-conversions/rules?category_id=${encodeURIComponent(categoryId)}`,
                )
                .catch(() => []),
            api
                .get(
                    `/stores/${storeId}/package-prices/rules?category_id=${encodeURIComponent(categoryId)}`,
                )
                .catch(() => []),
        ])
            .then(([result, laser, packages]) => {
                if (active) {
                    setProducts(Array.isArray(result) ? result : []);
                    setLaserRules(Array.isArray(laser) ? laser : []);
                    setPackageRules(Array.isArray(packages) ? packages : []);
                }
            })
            .catch((cause) => {
                if (active) setError(cause.message);
            });
        return () => {
            active = false;
        };
    }, [storeId, categoryId]);

    useEffect(() => {
        if (!storeId || !itemForm.product_id) {
            setFinishings([]);
            setVariants([]);
            return;
        }
        let active = true;
        Promise.all([
            api.get(
                `/stores/${storeId}/finishings?product_id=${encodeURIComponent(itemForm.product_id)}`,
            ),
            api.get(
                `/stores/${storeId}/products/${encodeURIComponent(itemForm.product_id)}/variants`,
            ),
        ])
            .then(([availableFinishings, availableVariants]) => {
                if (active) {
                    setFinishings(
                        Array.isArray(availableFinishings)
                            ? availableFinishings
                            : [],
                    );
                    setVariants(
                        Array.isArray(availableVariants)
                            ? availableVariants
                            : [],
                    );
                }
            })
            .catch((cause) => {
                if (active) setError(cause.message);
            });
        return () => {
            active = false;
        };
    }, [storeId, itemForm.product_id]);

    useEffect(() => {
        if (!storeId || !orderId || !itemForm.product_id) {
            setPricePreview(null);
            return undefined;
        }
        let active = true;
        const timer = window.setTimeout(async () => {
            try {
                const selectedProduct = products.find(
                    (product) =>
                        String(product.product_id) ===
                        String(itemForm.product_id),
                );
                const sublim =
                    categoryName === "SUBLIM" &&
                    (String(selectedProduct?.name || "")
                        .toUpperCase()
                        .includes("TRANSFERPAPER") ||
                        String(selectedProduct?.name || "")
                            .toUpperCase()
                            .includes("PRINT PRES"));
                const result = await api.post(
                    `/stores/${storeId}/order-price`,
                    {
                        ...itemForm,
                        order_id: orderId,
                        judul: selectedProduct?.name || "",
                        panjang: sublim
                            ? itemForm.panjangSublim
                            : itemForm.panjang,
                        lebar: sublim
                            ? itemForm.lebarSublim
                            : ["DTF", "DTF UV"].includes(categoryName)
                              ? "0.58"
                              : itemForm.lebar,
                        laser_product_id: itemForm.laser_product_id || 0,
                        diskon: discountEnabled ? itemForm.diskon || 0 : 0,
                        product_variant_id: itemForm.product_variant_id || 0,
                        finishing: itemForm.finishing.join(","),
                    },
                );
                if (active) setPricePreview(result?.total ?? null);
            } catch {
                if (active) setPricePreview(null);
            }
        }, 350);
        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [storeId, orderId, itemForm, products, categoryName, discountEnabled]);

    async function saveNote(values) {
        setSaving(true);
        setError("");
        setNotice("");
        try {
            await api.post(`/stores/${storeId}/orders/${orderId}/note`, values);
            setNotice("Catatan berhasil disimpan.");
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function addItem(values) {
        const product = products.find(
            (row) => String(row.product_id) === String(values.product_id),
        );
        if (!product) return;
        setSaving(true);
        setError("");
        setNotice("");
        try {
            await api.post(`/stores/${storeId}/orders/${orderId}/items`, {
                ...values,
                order_id: orderId,
                product_id: values.product_id,
                judul: product.name,
                panjang: sublimTransfer ? values.panjangSublim : values.panjang,
                lebar: sublimTransfer
                    ? values.lebarSublim
                    : ["DTF", "DTF UV"].includes(categoryName)
                      ? "0.58"
                      : values.lebar,
                laser_product_id: values.laser_product_id || 0,
                diskon: discountEnabled ? values.diskon || 0 : 0,
                product_variant_id: values.product_variant_id || 0,
                finishing: values.finishing.join(",") || "-",
            });
            setNotice("Item berhasil ditambahkan.");
            itemFormApi.reset();
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function addPayment(values) {
        setSaving(true);
        setError("");
        setNotice("");
        try {
            await api.post(`/stores/${storeId}/payments`, {
                order_id: orderId,
                nominal: values.nominal,
                payment_method: values.payment_method,
            });
            paymentForm.reset({ nominal: "", payment_method: "TF" });
            setShowPaymentForm(false);
            setNotice("Pembayaran berhasil ditambahkan.");
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function deleteItem() {
        if (!deletingItem) return;
        setSaving(true);
        setError("");
        try {
            await api.post(
                `/stores/${storeId}/order-items/${deletingItem.order_item_id}/delete`,
                { order_id: orderId },
            );
            setDeletingItem(null);
            setNotice("Item order berhasil dihapus.");
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function saveMaklun(values) {
        if (!editingMaklun) return;
        setSaving(true);
        setError("");
        try {
            const result = await api.post(
                `/stores/${storeId}/orders/${orderId}/maklun`,
                {
                    order_id: orderId,
                    order_item_id: editingMaklun.order_item_id,
                    store_id: values.store_id,
                },
            );
            setEditingMaklun(null);
            setNotice(result?.message || "Maklun berhasil diperbarui.");
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function updatePayment(values) {
        if (!editingPayment || !values.keterangan.trim()) return;
        setSaving(true);
        setError("");
        try {
            await api.post(
                `/stores/${storeId}/payments/${editingPayment.payment_id}/update`,
                {
                    order_id: orderId,
                    ...values,
                },
            );
            setEditingPayment(null);
            paymentEditForm.reset({
                nominal: "",
                payment_method: "TF",
                tanggal: "",
                keterangan: "",
            });
            setNotice("Pembayaran berhasil diubah.");
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function removePayment() {
        const values = paymentDeleteForm.getValues();
        if (!deletingPayment || !values.keterangan_hapus.trim()) return;
        setSaving(true);
        setError("");
        try {
            await api.post(
                `/stores/${storeId}/payments/${deletingPayment.payment_id}/delete`,
                {
                    order_id: orderId,
                    keterangan_hapus: values.keterangan_hapus.trim(),
                },
            );
            setDeletingPayment(null);
            paymentDeleteForm.reset({ keterangan_hapus: "" });
            setNotice("Pembayaran berhasil dihapus.");
            await loadOrder();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    if (!storeId || !orderId) {
        return (
            <div>
                <PageHeader title="Detail Order" />
                <p className="page-error" role="alert">
                    Parameter toko dan order diperlukan. Buka order dari daftar
                    pesanan.
                </p>
            </div>
        );
    }

    const order = overview?.order;
    const items = Array.isArray(detail?.items) ? detail.items : [];
    const payments = Array.isArray(overview?.payments) ? overview.payments : [];
    const total = Number(detail?.total ?? order?.total ?? 0);
    const paid = Number(overview?.totalPaid ?? 0);
    const due = Math.max(0, total - paid);
    return (
        <div className="order-page">
            <PageHeader
                title={
                    order
                        ? `Detail Order: ${order.nomorator || orderId}`
                        : "Detail Order"
                }
                description="Informasi pesanan, item, catatan internal, dan pembayaran."
                actions={
                    <Link
                        className="button button-secondary order-back-button"
                        to="/orders"
                    >
                        <Icon name="arrow-left" size={14} />
                        Kembali
                    </Link>
                }
            />
            {notice ? (
                <p className="page-success" role="status">
                    {notice}
                </p>
            ) : null}
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            {loading ? (
                <p className="page-loading">Memuat detail order...</p>
            ) : null}

            {!loading && order ? (
                <>
                    <section className="order-info-grid">
                        <article className="order-info-card">
                            <span>Nama Customer</span>
                            <strong>{order.customer_name || "-"}</strong>
                        </article>
                        <article className="order-info-card">
                            <span>Tanggal Order</span>
                            <strong>
                                <Icon name="calendar-alt" size={14} />
                                {dateLabel(order.date)}
                            </strong>
                        </article>
                        <article className="order-info-card">
                            <span>Tenggat Waktu</span>
                            <strong>
                                <Icon name="clock" size={14} />
                                {dateLabel(order.deadline)}
                            </strong>
                        </article>
                        <article className="order-info-card">
                            <span>Operator Input</span>
                            <strong className="order-operator">
                                {order.operator_initial ||
                                    order.op_initial ||
                                    "-"}
                            </strong>
                        </article>
                    </section>

                    <div className="order-main-grid">
                        <section className="order-panel order-add-item-panel">
                            <header className="order-section-heading">
                                <h2>
                                    <Icon name="plus" size={16} />
                                    Tambah Item
                                </h2>
                            </header>
                            <form
                                className="order-add-item-form"
                                onSubmit={itemFormApi.handleSubmit(addItem)}
                            >
                                <label htmlFor="order-item-category">
                                    Kategori
                                </label>
                                <select
                                    id="order-item-category"
                                    value={categoryId}
                                    onChange={(event) => {
                                        setCategoryId(event.target.value);
                                        setItemForm((current) => ({
                                            ...current,
                                            product_id: "",
                                            product_variant_id: "",
                                            laser_product_id: "",
                                            finishing: [],
                                        }));
                                    }}
                                    required
                                >
                                    <option value="">Pilih kategori</option>
                                    {(overview?.categories || []).map(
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
                                <label htmlFor="order-item-product">
                                    Judul Produk
                                </label>
                                <select
                                    id="order-item-product"
                                    value={itemForm.product_id}
                                    onChange={(event) =>
                                        setItemForm((current) => ({
                                            ...current,
                                            product_id: event.target.value,
                                            product_variant_id: "",
                                            laser_product_id: "",
                                            size: "-",
                                            finishing: [],
                                        }))
                                    }
                                    required
                                    disabled={!categoryId}
                                >
                                    <option value="">Pilih produk</option>
                                    {products.map((product) => (
                                        <option
                                            key={product.product_id}
                                            value={product.product_id}
                                        >
                                            {product.name}
                                        </option>
                                    ))}
                                </select>
                                {itemForm.product_id ? (
                                    <>
                                        {variants.length ? (
                                            <>
                                                <label htmlFor="order-item-variant">
                                                    Varian Produk
                                                </label>
                                                <select
                                                    id="order-item-variant"
                                                    value={
                                                        itemForm.product_variant_id ||
                                                        ""
                                                    }
                                                    onChange={(event) =>
                                                        setItemForm({
                                                            ...itemForm,
                                                            product_variant_id:
                                                                event.target
                                                                    .value,
                                                        })
                                                    }
                                                    required
                                                >
                                                    <option value="">
                                                        Pilih varian
                                                    </option>
                                                    {variants.map((variant) => (
                                                        <option
                                                            key={variant.id}
                                                            value={variant.id}
                                                        >
                                                            {variant.label ||
                                                                Object.values(
                                                                    variant.options ||
                                                                        {},
                                                                ).join(" / ")}
                                                        </option>
                                                    ))}
                                                </select>
                                            </>
                                        ) : null}
                                        {showDimensions ? (
                                            <div className="order-item-dimensions">
                                                <div>
                                                    <label htmlFor="order-item-length">
                                                        Panjang (
                                                        {["CM", "CM2"].includes(
                                                            productUnit,
                                                        ) ||
                                                        categoryName ===
                                                            "AKRILIK"
                                                            ? "cm"
                                                            : "m"}
                                                        )
                                                    </label>
                                                    <input
                                                        id="order-item-length"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={itemForm.panjang}
                                                        placeholder="Pjg"
                                                        onChange={(event) =>
                                                            setItemForm({
                                                                ...itemForm,
                                                                panjang:
                                                                    event.target
                                                                        .value,
                                                            })
                                                        }
                                                        required
                                                    />
                                                </div>
                                                <span className="order-dimension-x">
                                                    ×
                                                </span>
                                                <div>
                                                    <label htmlFor="order-item-width">
                                                        Lebar (
                                                        {["CM", "CM2"].includes(
                                                            productUnit,
                                                        ) ||
                                                        categoryName ===
                                                            "AKRILIK"
                                                            ? "cm"
                                                            : "m"}
                                                        )
                                                    </label>
                                                    <input
                                                        id="order-item-width"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={
                                                            categoryName ===
                                                                "DTF" ||
                                                            categoryName ===
                                                                "DTF UV"
                                                                ? "0.58"
                                                                : itemForm.lebar
                                                        }
                                                        placeholder="Lbr"
                                                        readOnly={
                                                            categoryName ===
                                                                "DTF" ||
                                                            categoryName ===
                                                                "DTF UV"
                                                        }
                                                        onChange={(event) =>
                                                            setItemForm({
                                                                ...itemForm,
                                                                lebar: event
                                                                    .target
                                                                    .value,
                                                            })
                                                        }
                                                        required
                                                    />
                                                </div>
                                            </div>
                                        ) : null}
                                        {sublimTransfer ? (
                                            <div className="order-item-dimensions">
                                                <div>
                                                    <label htmlFor="order-item-sublim-length">
                                                        Panjang (m)
                                                    </label>
                                                    <input
                                                        id="order-item-sublim-length"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={
                                                            itemForm.panjangSublim
                                                        }
                                                        placeholder="Pjg"
                                                        onChange={(event) =>
                                                            setItemForm({
                                                                ...itemForm,
                                                                panjangSublim:
                                                                    event.target
                                                                        .value,
                                                            })
                                                        }
                                                        required
                                                    />
                                                </div>
                                                <span className="order-dimension-x">
                                                    ×
                                                </span>
                                                <div>
                                                    <label htmlFor="order-item-sublim-width">
                                                        Lebar Bahan
                                                    </label>
                                                    <select
                                                        id="order-item-sublim-width"
                                                        value={
                                                            itemForm.lebarSublim
                                                        }
                                                        onChange={(event) =>
                                                            setItemForm({
                                                                ...itemForm,
                                                                lebarSublim:
                                                                    event.target
                                                                        .value,
                                                            })
                                                        }
                                                        required
                                                    >
                                                        <option value="">
                                                            Pilih
                                                        </option>
                                                        {[
                                                            "1.1",
                                                            "1.2",
                                                            "1.5",
                                                            "1.6",
                                                            "1.8",
                                                        ].map((width) => (
                                                            <option
                                                                key={width}
                                                                value={width}
                                                            >
                                                                {width}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        ) : null}
                                        {clothingSize ? (
                                            <div className="order-form-field">
                                                <label htmlFor="order-item-jersey-size">
                                                    Ukuran
                                                </label>
                                                <select
                                                    id="order-item-jersey-size"
                                                    value={
                                                        itemForm.size === "-"
                                                            ? ""
                                                            : itemForm.size
                                                    }
                                                    onChange={(event) =>
                                                        setItemForm({
                                                            ...itemForm,
                                                            size: event.target
                                                                .value,
                                                        })
                                                    }
                                                    required
                                                >
                                                    <option value="">
                                                        Pilih Ukuran
                                                    </option>
                                                    {[
                                                        "XS",
                                                        "S",
                                                        "M",
                                                        "L",
                                                        "XL",
                                                        "2XL",
                                                        "3XL",
                                                        "4XL",
                                                        "5XL",
                                                    ].map((size) => (
                                                        <option
                                                            key={size}
                                                            value={size}
                                                        >
                                                            {size}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        ) : null}
                                        {showWeight ? (
                                            <div className="order-form-field">
                                                <label htmlFor="order-item-weight">
                                                    Kiloan (kg)
                                                </label>
                                                <input
                                                    id="order-item-weight"
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    value={itemForm.kiloan}
                                                    placeholder="Berat (kg)"
                                                    onChange={(event) =>
                                                        setItemForm({
                                                            ...itemForm,
                                                            kiloan: event.target
                                                                .value,
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                        ) : null}
                                        {showTime ? (
                                            <div className="order-form-field">
                                                <label htmlFor="order-item-time">
                                                    Waktu Pengerjaan
                                                </label>
                                                <input
                                                    id="order-item-time"
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    value={itemForm.waktu}
                                                    placeholder="Menit"
                                                    onChange={(event) =>
                                                        setItemForm({
                                                            ...itemForm,
                                                            waktu: event.target
                                                                .value,
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                        ) : null}
                                        {laserItem ? (
                                            <>
                                                <div className="order-form-field">
                                                    <label htmlFor="order-laser-material">
                                                        Bahan
                                                    </label>
                                                    <select
                                                        id="order-laser-material"
                                                        value={
                                                            itemForm.laser_product_id
                                                        }
                                                        onChange={(event) =>
                                                            setItemForm({
                                                                ...itemForm,
                                                                laser_product_id:
                                                                    event.target
                                                                        .value,
                                                                size: "-",
                                                            })
                                                        }
                                                        required
                                                    >
                                                        <option value="">
                                                            Pilih bahan
                                                        </option>
                                                        {laserMaterials.map(
                                                            ([id, name]) => (
                                                                <option
                                                                    key={id}
                                                                    value={id}
                                                                >
                                                                    {name}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </div>
                                                <div className="order-form-field">
                                                    <label htmlFor="order-laser-size">
                                                        Ukuran
                                                    </label>
                                                    <select
                                                        id="order-laser-size"
                                                        value={
                                                            itemForm.size ===
                                                            "-"
                                                                ? ""
                                                                : itemForm.size
                                                        }
                                                        onChange={(event) =>
                                                            setItemForm({
                                                                ...itemForm,
                                                                size:
                                                                    event.target
                                                                        .value ||
                                                                    "-",
                                                            })
                                                        }
                                                        required
                                                    >
                                                        <option value="">
                                                            Pilih ukuran
                                                        </option>
                                                        {laserSizes.map(
                                                            (rule) => (
                                                                <option
                                                                    key={
                                                                        rule.id
                                                                    }
                                                                    value={
                                                                        rule.size ||
                                                                        "-"
                                                                    }
                                                                >
                                                                    {rule.size ||
                                                                        "Tanpa ukuran"}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </div>
                                            </>
                                        ) : sizeOptions.length > 0 ? (
                                            <div className="order-form-field">
                                                <label htmlFor="order-item-size">
                                                    Variasi Ukuran
                                                </label>
                                                <select
                                                    id="order-item-size"
                                                    value={itemForm.size}
                                                    onChange={(event) =>
                                                        setItemForm({
                                                            ...itemForm,
                                                            size: event.target
                                                                .value,
                                                        })
                                                    }
                                                >
                                                    <option value="-">
                                                        Pilih Ukuran
                                                    </option>
                                                    {sizeOptions.map((size) => (
                                                        <option
                                                            key={size}
                                                            value={size}
                                                        >
                                                            {size}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        ) : null}
                                        {packageChoices.length ? (
                                            <div className="order-form-field">
                                                <label htmlFor="order-package-size">
                                                    Ukuran Paket
                                                </label>
                                                <select
                                                    id="order-package-size"
                                                    value={
                                                        itemForm.package_rule_id ||
                                                        ""
                                                    }
                                                    onChange={(event) => {
                                                        const rule =
                                                            packageChoices.find(
                                                                (entry) =>
                                                                    String(
                                                                        entry.id,
                                                                    ) ===
                                                                    event.target
                                                                        .value,
                                                            );
                                                        setItemForm({
                                                            ...itemForm,
                                                            package_rule_id:
                                                                event.target
                                                                    .value,
                                                            panjang:
                                                                rule?.panjang ||
                                                                "",
                                                            lebar:
                                                                rule?.lebar ||
                                                                "",
                                                        });
                                                    }}
                                                >
                                                    <option value="">
                                                        Pilih ukuran paket
                                                    </option>
                                                    {packageChoices.map(
                                                        (rule) => (
                                                            <option
                                                                key={rule.id}
                                                                value={rule.id}
                                                            >
                                                                {Number(
                                                                    rule.panjang,
                                                                ) > 0 &&
                                                                Number(
                                                                    rule.lebar,
                                                                ) > 0
                                                                    ? `${rule.panjang} × ${rule.lebar} m`
                                                                    : "Tanpa ukuran"}{" "}
                                                                —{" "}
                                                                {rupiah(
                                                                    rule.price,
                                                                )}
                                                                /set
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                <small>
                                                    Harga per set sudah termasuk
                                                    bahan dan finishing.
                                                </small>
                                            </div>
                                        ) : null}
                                        {showFinishing && finishings.length ? (
                                            <fieldset className="order-finishing-options">
                                                <legend>Finishing</legend>
                                                {finishings.map((finishing) => (
                                                    <label
                                                        key={
                                                            finishing.finishing_id
                                                        }
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={itemForm.finishing.includes(
                                                                String(
                                                                    finishing.finishing_id,
                                                                ),
                                                            )}
                                                            onChange={(event) =>
                                                                setItemForm(
                                                                    (
                                                                        current,
                                                                    ) => ({
                                                                        ...current,
                                                                        finishing:
                                                                            event
                                                                                .target
                                                                                .checked
                                                                                ? [
                                                                                      ...current.finishing,
                                                                                      String(
                                                                                          finishing.finishing_id,
                                                                                      ),
                                                                                  ]
                                                                                : current.finishing.filter(
                                                                                      (
                                                                                          id,
                                                                                      ) =>
                                                                                          id !==
                                                                                          String(
                                                                                              finishing.finishing_id,
                                                                                          ),
                                                                                  ),
                                                                    }),
                                                                )
                                                            }
                                                        />
                                                        {finishing.name}
                                                    </label>
                                                ))}
                                            </fieldset>
                                        ) : null}
                                    </>
                                ) : null}
                                <div className="order-form-field">
                                    <label htmlFor="order-item-quantity">
                                        Quantity
                                    </label>
                                    <input
                                        id="order-item-quantity"
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={itemForm.quantity}
                                        onChange={(event) =>
                                            setItemForm({
                                                ...itemForm,
                                                quantity: event.target.value,
                                            })
                                        }
                                        required
                                    />
                                </div>
                                <label className="order-discount-toggle">
                                    <input
                                        type="checkbox"
                                        checked={discountEnabled}
                                        onChange={(event) => {
                                            setDiscountEnabled(
                                                event.target.checked,
                                            );
                                            if (!event.target.checked)
                                                setItemForm({
                                                    ...itemForm,
                                                    diskon: "",
                                                });
                                        }}
                                    />
                                    <span>Diskon Item</span>
                                </label>
                                {discountEnabled ? (
                                    <div className="order-form-field">
                                        <label htmlFor="order-item-discount">
                                            Nominal Diskon (Rp)
                                        </label>
                                        <input
                                            id="order-item-discount"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={itemForm.diskon}
                                            onChange={(event) =>
                                                setItemForm({
                                                    ...itemForm,
                                                    diskon: event.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                ) : null}
                                <div className="order-price-preview">
                                    <strong>
                                        Total Harga:{" "}
                                        {pricePreview === null
                                            ? rupiah(0)
                                            : rupiah(pricePreview)}
                                    </strong>
                                </div>
                                <Button
                                    type="submit"
                                    loading={saving}
                                    disabled={!itemForm.product_id}
                                >
                                    <Icon name="plus" size={14} />
                                    Tambah ke Order
                                </Button>
                            </form>
                        </section>

                        <div className="order-right-column">
                            <section className="order-items-card">
                                <header className="order-section-heading">
                                    <h2>
                                        <Icon name="list" size={16} />
                                        Daftar Item Order
                                    </h2>
                                    <span>{items.length} item</span>
                                </header>
                                <div className="order-items-scroll">
                                    <Table className="order-items-table">
                                        <thead>
                                            <tr>
                                                <th>Judul</th>
                                                <th>Finishing</th>
                                                <th>Ukuran</th>
                                                <th>Qty</th>
                                                <th>Sat</th>
                                                <th>Jumlah</th>
                                                <th>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {items.map((item) => (
                                                <tr key={item.order_item_id}>
                                                    <td>
                                                        <strong>
                                                            {item.judul ||
                                                                item.product_name ||
                                                                "-"}
                                                        </strong>
                                                        {item.variant_options_json ? (
                                                            <span className="order-item-subtitle">
                                                                Varian produk
                                                            </span>
                                                        ) : null}
                                                    </td>
                                                    <td>
                                                        {item.finishing_names ||
                                                            item.finishing ||
                                                            "-"}
                                                    </td>
                                                    <td>{itemSize(item)}</td>
                                                    <td>
                                                        {item.quantity ?? "-"}
                                                    </td>
                                                    <td>
                                                        {Number(
                                                            item.unit || 0,
                                                        ).toLocaleString(
                                                            "id-ID",
                                                        )}
                                                    </td>
                                                    <td>
                                                        {rupiah(item.amount)}
                                                    </td>
                                                    <td>
                                                        <div className="order-item-actions">
                                                            <button
                                                                type="button"
                                                                className="order-maklun-item"
                                                                title="Atur Maklun"
                                                                onClick={() => {
                                                                    maklunForm.reset(
                                                                        {
                                                                            store_id:
                                                                                String(
                                                                                    item.maklun ||
                                                                                        "0",
                                                                                ),
                                                                        },
                                                                    );
                                                                    setEditingMaklun(
                                                                        item,
                                                                    );
                                                                }}
                                                            >
                                                                <Icon
                                                                    name="handshake"
                                                                    size={14}
                                                                />
                                                                {item.maklun_store ||
                                                                    "Maklun"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="order-delete-item"
                                                                title="Hapus Item"
                                                                aria-label={`Hapus item ${item.judul || item.product_name || ""}`}
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        item,
                                                                    )
                                                                }
                                                            >
                                                                <Icon name="trash" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {!items.length ? (
                                                <tr>
                                                    <td
                                                        className="order-empty"
                                                        colSpan="7"
                                                    >
                                                        Belum ada item pada
                                                        order ini.
                                                    </td>
                                                </tr>
                                            ) : null}
                                        </tbody>
                                        <tfoot>
                                            <tr>
                                                <th colSpan="5">TOTAL:</th>
                                                <th>{rupiah(total)}</th>
                                                <th />
                                            </tr>
                                        </tfoot>
                                    </Table>
                                </div>
                            </section>
                            <div className="order-bottom-grid">
                                <section className="order-panel">
                                    <header className="order-section-heading">
                                        <h2>
                                            <Icon
                                                name="sticky-note"
                                                size={16}
                                            />
                                            Catatan Internal
                                        </h2>
                                    </header>
                                    <form
                                        className="order-note-form"
                                        onSubmit={noteForm.handleSubmit(
                                            saveNote,
                                        )}
                                    >
                                        <textarea
                                            {...noteForm.register("note")}
                                            rows="4"
                                            placeholder="Ketik catatan khusus untuk order ini..."
                                        />
                                        <Button
                                            variant="success"
                                            type="submit"
                                            loading={saving}
                                        >
                                            <Icon name="save" size={14} />
                                            Simpan Catatan
                                        </Button>
                                    </form>
                                </section>

                                <section className="order-panel order-payment-panel">
                                    <header className="order-section-heading">
                                        <h2>
                                            <Icon name="wallet" size={16} />
                                            Detail Pembayaran
                                        </h2>
                                    </header>
                                    <div className="order-payment-summary">
                                        <div>
                                            <span>Total Tagihan</span>
                                            <strong>{rupiah(total)}</strong>
                                        </div>
                                        <div>
                                            <span>Terbayar</span>
                                            <strong className="order-paid">
                                                {rupiah(paid)}
                                            </strong>
                                        </div>
                                        <div>
                                            <span>Kekurangan</span>
                                            <strong className="order-due">
                                                {rupiah(due)}
                                            </strong>
                                        </div>
                                    </div>
                                    <div className="order-payment-list">
                                        {payments.map((row) => (
                                            <div
                                                className="order-payment-row"
                                                key={row.payment_id}
                                            >
                                                <strong>
                                                    {rupiah(row.nominal)}
                                                </strong>
                                                <span>
                                                    {dateLabel(row.date)}
                                                </span>
                                                <strong>
                                                    {row.payment_method || "-"}
                                                </strong>
                                                <span
                                                    className={
                                                        row.status === "LUNAS"
                                                            ? "order-paid"
                                                            : ""
                                                    }
                                                >
                                                    {row.status || "DP"}
                                                </span>
                                                <div className="order-payment-actions">
                                                    <button
                                                        type="button"
                                                        className="order-edit-payment"
                                                        title="Edit Pembayaran"
                                                        aria-label="Edit pembayaran"
                                                        onClick={() => {
                                                            const date = String(
                                                                row.date || "",
                                                            )
                                                                .replace(
                                                                    " ",
                                                                    "T",
                                                                )
                                                                .slice(0, 16);
                                                            setEditingPayment(
                                                                row,
                                                            );
                                                            paymentEditForm.reset(
                                                                {
                                                                    nominal:
                                                                        String(
                                                                            row.nominal,
                                                                        ),
                                                                    payment_method:
                                                                        row.payment_method ||
                                                                        "TF",
                                                                    tanggal:
                                                                        date,
                                                                    keterangan:
                                                                        "",
                                                                },
                                                            );
                                                        }}
                                                    >
                                                        <Icon name="pen" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="order-delete-item"
                                                        title="Hapus Pembayaran"
                                                        aria-label="Hapus pembayaran"
                                                        onClick={() => {
                                                            paymentDeleteForm.reset(
                                                                {
                                                                    keterangan_hapus:
                                                                        "",
                                                                },
                                                            );
                                                            setDeletingPayment(
                                                                row,
                                                            );
                                                        }}
                                                    >
                                                        <Icon name="trash" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {!payments.length ? (
                                            <p className="order-muted">
                                                Belum ada pembayaran.
                                            </p>
                                        ) : null}
                                    </div>
                                    <div className="order-payment-add">
                                        <Button
                                            onClick={() =>
                                                setShowPaymentForm(true)
                                            }
                                        >
                                            <Icon name="plus" size={14} />
                                            Tambah Pembayaran
                                        </Button>
                                    </div>
                                </section>
                            </div>
                        </div>
                    </div>
                </>
            ) : null}
            {showPaymentForm ? (
                <Modal
                    title="Tambah Pembayaran"
                    onClose={() => {
                        if (!saving) setShowPaymentForm(false);
                    }}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="order-payment-form"
                        onSubmit={paymentForm.handleSubmit(addPayment)}
                    >
                        <label htmlFor="order-payment-amount">
                            Nominal pembayaran
                        </label>
                        <input
                            id="order-payment-amount"
                            type="number"
                            min="1"
                            step="1"
                            {...paymentForm.register("nominal", {
                                required: true,
                            })}
                        />
                        <label htmlFor="order-payment-method">
                            Metode pembayaran
                        </label>
                        <select
                            id="order-payment-method"
                            {...paymentForm.register("payment_method")}
                        >
                            {[
                                ["TF", "Transfer"],
                                ["CASH", "Tunai"],
                            ].map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                        <div className="order-payment-modal-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setShowPaymentForm(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                <Icon name="plus" size={14} />
                                Simpan Pembayaran
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {deletingItem ? (
                <Modal
                    title="Hapus Item Order?"
                    onClose={() => {
                        if (!saving) setDeletingItem(null);
                    }}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="order-delete-confirm">
                        <p>
                            Hapus{" "}
                            <strong>
                                {deletingItem.judul ||
                                    deletingItem.product_name}
                            </strong>{" "}
                            dari order ini?
                        </p>
                        <div>
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setDeletingItem(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={saving}
                                onClick={deleteItem}
                            >
                                <Icon name="trash" size={14} />
                                Hapus Item
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}
            {editingMaklun ? (
                <Modal
                    title="Toko Tujuan Maklun"
                    onClose={() => {
                        if (!saving) setEditingMaklun(null);
                    }}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="order-maklun-form"
                        onSubmit={maklunForm.handleSubmit(saveMaklun)}
                    >
                        <p>
                            {editingMaklun.judul || editingMaklun.product_name}
                        </p>
                        <label htmlFor="order-maklun-target">
                            Pilih toko tujuan
                        </label>
                        <select
                            id="order-maklun-target"
                            {...maklunForm.register("store_id")}
                        >
                            <option value="0">Batalkan Maklun</option>
                            {(overview?.maklunStores || [])
                                .filter(
                                    (store) =>
                                        Number(store.store_id) !==
                                        Number(storeId),
                                )
                                .map((store) => (
                                    <option
                                        key={store.store_id}
                                        value={store.store_id}
                                    >
                                        {store.name}
                                    </option>
                                ))}
                        </select>
                        <div className="order-payment-modal-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setEditingMaklun(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                <Icon name="save" size={14} />
                                Simpan Maklun
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {editingPayment ? (
                <Modal
                    title="Ubah Data Pembayaran"
                    onClose={() => {
                        if (!saving) setEditingPayment(null);
                    }}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="order-payment-form"
                        onSubmit={paymentEditForm.handleSubmit(updatePayment)}
                    >
                        <label htmlFor="edit-payment-nominal">
                            Nominal Pembayaran
                        </label>
                        <input
                            id="edit-payment-nominal"
                            type="number"
                            min="1"
                            step="0.01"
                            {...paymentEditForm.register("nominal", {
                                required: true,
                            })}
                        />
                        <label htmlFor="edit-payment-method">
                            Metode Pembayaran
                        </label>
                        <select
                            id="edit-payment-method"
                            {...paymentEditForm.register("payment_method")}
                        >
                            {[
                                ["CASH", "Tunai"],
                                ["TF", "Transfer"],
                            ].map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                        <label htmlFor="edit-payment-date">
                            Tanggal Pembayaran
                        </label>
                        <input
                            id="edit-payment-date"
                            type="datetime-local"
                            {...paymentEditForm.register("tanggal", {
                                required: true,
                            })}
                        />
                        <label htmlFor="edit-payment-reason">
                            Keterangan / Alasan Ubah
                        </label>
                        <input
                            id="edit-payment-reason"
                            {...paymentEditForm.register("keterangan", {
                                required: true,
                            })}
                            placeholder="Contoh: Koreksi metode pembayaran"
                        />
                        <div className="order-payment-modal-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setEditingPayment(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Perubahan
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
            {deletingPayment ? (
                <Modal
                    title="Hapus Pembayaran?"
                    onClose={() => {
                        if (!saving) setDeletingPayment(null);
                    }}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="order-delete-confirm">
                        <p>
                            Hapus pembayaran{" "}
                            <strong>{rupiah(deletingPayment.nominal)}</strong>?
                            Masukkan alasan penghapusan.
                        </p>
                        <label htmlFor="delete-payment-reason">
                            Keterangan / alasan
                        </label>
                        <input
                            id="delete-payment-reason"
                            {...paymentDeleteForm.register("keterangan_hapus", {
                                required: true,
                            })}
                            placeholder="Contoh: Salah input nominal"
                        />
                        <div>
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setDeletingPayment(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={saving}
                                onClick={removePayment}
                            >
                                <Icon name="trash" size={14} />
                                Hapus Pembayaran
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
