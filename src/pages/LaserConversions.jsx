import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./LaserConversions.css";

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function finishingIds(value) {
    if (Array.isArray(value)) return value.map(Number).filter((id) => id > 0);
    return String(value || "")
        .split(",")
        .map(Number)
        .filter((id) => id > 0);
}

const emptyForm = {
    id: 0,
    product_id: "",
    size: "",
    finishing_ids: [],
    price: "",
    product_quantity: "40",
    laser_product_id: "",
    print_quantity: "1",
};

export default function LaserConversions() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [editorOpen, setEditorOpen] = useState(false);
    const [deleteRule, setDeleteRule] = useState(null);
    const formApi = useForm({ defaultValues: emptyForm });
    const form = {
        id: useWatch({ control: formApi.control, name: "id" }) ?? 0,
        product_id:
            useWatch({ control: formApi.control, name: "product_id" }) || "",
        size: useWatch({ control: formApi.control, name: "size" }) || "",
        finishing_ids:
            useWatch({ control: formApi.control, name: "finishing_ids" }) || [],
        price: useWatch({ control: formApi.control, name: "price" }) || "",
        product_quantity:
            useWatch({ control: formApi.control, name: "product_quantity" }) ||
            "40",
        laser_product_id:
            useWatch({ control: formApi.control, name: "laser_product_id" }) ||
            "",
        print_quantity:
            useWatch({ control: formApi.control, name: "print_quantity" }) ||
            "1",
    };

    const query = searchParams.toString();
    const storeId = searchParams.get("store_id") || data?.store_id || "";
    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/laser-conversions${query ? `?${query}` : ""}`,
            );
            setData(result);
            if (!searchParams.get("store_id") && result.store_id) {
                const next = new URLSearchParams(searchParams);
                next.set("store_id", String(result.store_id));
                setSearchParams(next, { replace: true });
            }
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, [query, searchParams, setSearchParams]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        api.get(`/laser-conversions${query ? `?${query}` : ""}`)
            .then((result) => {
                if (!active) return;
                setData(result);
                if (!searchParams.get("store_id") && result.store_id) {
                    const next = new URLSearchParams(searchParams);
                    next.set("store_id", String(result.store_id));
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
    }, [query, searchParams, setSearchParams]);

    const allowedFinishingIds = useMemo(
        () => (data?.productFinishings?.[form.product_id] || []).map(Number),
        [data?.productFinishings, form.product_id],
    );
    const preview = useMemo(() => {
        const productQuantity = Number(form.product_quantity);
        const printQuantity = Number(form.print_quantity);
        if (
            !Number.isInteger(productQuantity) ||
            productQuantity < 1 ||
            !Number.isInteger(printQuantity) ||
            printQuantity < 1
        )
            return "";
        return `Setiap ${productQuantity} produk membutuhkan ${printQuantity} print, dibulatkan ke atas per item order.`;
    }, [form.product_quantity, form.print_quantity]);

    function updateStore(value) {
        const next = new URLSearchParams(searchParams);
        if (value) next.set("store_id", value);
        else next.delete("store_id");
        setSearchParams(next);
    }

    function openEditor(rule = null) {
        setError("");
        setMessage("");
        formApi.reset(
            rule
                ? {
                      id: rule.id,
                      product_id: String(rule.product_id),
                      size: rule.size || "",
                      finishing_ids: finishingIds(rule.finishing_ids),
                      price: rule.price ?? rule.product_price ?? "",
                      product_quantity: String(rule.product_quantity ?? 40),
                      laser_product_id: String(rule.laser_product_id || ""),
                      print_quantity: String(rule.print_quantity ?? 1),
                  }
                : emptyForm,
        );
        setEditorOpen(true);
    }

    function changeProduct(productId) {
        const current = formApi.getValues();
        const allowed = (data?.productFinishings?.[productId] || []).map(
            Number,
        );
        formApi.setValue("product_id", productId);
        formApi.setValue(
            "price",
            current.id
                ? current.price
                : (data?.products?.find(
                      (item) => String(item.product_id) === String(productId),
                  )?.price ?? ""),
        );
        formApi.setValue(
            "finishing_ids",
            current.id
                ? current.finishing_ids.filter((id) =>
                      allowed.includes(Number(id)),
                  )
                : [],
        );
    }

    function toggleFinishing(id, checked) {
        const current = formApi.getValues("finishing_ids") || [];
        formApi.setValue(
            "finishing_ids",
            checked
                ? [...new Set([...current, Number(id)])]
                : current.filter((item) => Number(item) !== Number(id)),
        );
    }

    async function submitForm(values) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/laser-conversions`, {
                command: "save",
                id: values.id,
                product_id: values.product_id,
                size: values.size,
                finishing_ids: values.finishing_ids,
                price: values.price,
                product_quantity: values.product_quantity,
                laser_product_id: values.laser_product_id,
                print_quantity: values.print_quantity,
            });
            setEditorOpen(false);
            setMessage(
                values.id
                    ? "Konversi print laser berhasil diperbarui."
                    : "Konversi print laser berhasil ditambahkan.",
            );
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitDelete() {
        if (!deleteRule) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/laser-conversions`, {
                command: "delete",
                id: deleteRule.id,
            });
            setDeleteRule(null);
            setMessage("Konversi print laser berhasil dihapus.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    const backLink = `/products?${new URLSearchParams({ store_id: String(storeId) })}`;

    return (
        <div className="laser-conversions-page">
            <PageHeader
                className="laser-conversions-header"
                title="Konversi Print Laser"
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
            {error && !editorOpen && !deleteRule ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <section className="laser-filter-card">
                <div>
                    <label htmlFor="laser-store">Toko</label>
                    <select
                        id="laser-store"
                        value={storeId}
                        onChange={(event) => updateStore(event.target.value)}
                    >
                        {(data?.stores || []).map((store) => (
                            <option key={store.store_id} value={store.store_id}>
                                {store.name}
                            </option>
                        ))}
                    </select>
                </div>
            </section>

            {loading ? (
                <p className="page-loading">Memuat konversi laser...</p>
            ) : null}
            {!loading && data && !data.ready ? (
                <div className="laser-notice" role="status">
                    Jalankan SQL <code>product_laser_variants.sql</code>{" "}
                    terlebih dahulu untuk mengaktifkan pengaturan konversi print
                    laser.
                </div>
            ) : null}
            {!loading && data?.ready ? (
                <>
                    {!data.materialsReady ? (
                        <div className="laser-notice" role="status">
                            Dukungan kombinasi bahan belum tersedia. Jalankan
                            SQL{" "}
                            <code>
                                center/utils/product_laser_materials.sql
                            </code>{" "}
                            sebelum mengatur beberapa bahan untuk satu
                            konfigurasi.
                        </div>
                    ) : null}
                    <div className="laser-page-actions">
                        <Button onClick={() => openEditor()}>
                            <Icon name="plus" /> Tambah Konversi
                        </Button>
                    </div>
                    <section className="laser-table-card">
                        <div className="laser-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Produk</th>
                                        <th>Ukuran</th>
                                        <th>Finishing</th>
                                        <th>Harga Final / pcs</th>
                                        <th>Konversi</th>
                                        <th>Bahan Print</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.rules.length ? (
                                        data.rules.map((rule) => (
                                            <tr key={rule.id}>
                                                <td>
                                                    {rule.product_name ||
                                                        `Produk tidak tersedia (#${rule.product_id})`}
                                                    {!rule.valid ? (
                                                        <small className="laser-invalid">
                                                            Periksa produk,
                                                            bahan print, dan
                                                            finishing yang
                                                            diizinkan.
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {rule.size ||
                                                        "Tanpa ukuran"}
                                                </td>
                                                <td>
                                                    {rule.finishing_names ||
                                                        "Tanpa finishing"}
                                                </td>
                                                <td>
                                                    {formatRupiah(
                                                        rule.price ??
                                                            rule.product_price,
                                                    )}
                                                </td>
                                                <td>
                                                    {Number(
                                                        rule.product_quantity,
                                                    )}{" "}
                                                    produk ={" "}
                                                    {Number(
                                                        rule.print_quantity,
                                                    )}{" "}
                                                    print
                                                </td>
                                                <td>
                                                    {rule.laser_name ||
                                                        `Bahan tidak tersedia (#${rule.laser_product_id})`}
                                                </td>
                                                <td>
                                                    <div className="laser-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openEditor(rule)
                                                            }
                                                        >
                                                            <Icon name="pen" />{" "}
                                                            Ubah
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() => {
                                                                setError("");
                                                                setDeleteRule(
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
                                                colSpan="7"
                                                className="laser-empty"
                                            >
                                                Belum ada konversi untuk toko
                                                ini.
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
                    title={form.id ? "Ubah Konversi" : "Tambah Konversi"}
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
                        className="laser-editor-form"
                        onSubmit={formApi.handleSubmit(submitForm)}
                    >
                        <div className="laser-field">
                            <label htmlFor="laser-product">
                                Produk ANEKA CETAK
                            </label>
                            <select
                                id="laser-product"
                                {...formApi.register("product_id", {
                                    required: true,
                                })}
                                onChange={(event) =>
                                    changeProduct(event.target.value)
                                }
                            >
                                <option value="">
                                    Pilih produk ANEKA CETAK
                                </option>
                                {form.product_id &&
                                !(data?.products || []).some(
                                    (item) =>
                                        String(item.product_id) ===
                                        String(form.product_id),
                                ) ? (
                                    <option value={form.product_id}>
                                        Produk tidak tersedia (#
                                        {form.product_id})
                                    </option>
                                ) : null}
                                {(data?.products || []).map((product) => (
                                    <option
                                        key={product.product_id}
                                        value={product.product_id}
                                    >
                                        {product.category} / {product.name} (#
                                        {product.product_id})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="laser-field">
                            <label htmlFor="laser-size">
                                Ukuran (Opsional)
                            </label>
                            <input
                                id="laser-size"
                                maxLength={64}
                                {...formApi.register("size")}
                                placeholder="Contoh: 44 mm / A4"
                            />
                        </div>
                        <fieldset className="laser-finishing-field">
                            <legend>Finishing (Boleh Lebih dari Satu)</legend>
                            <div className="laser-finishing-list">
                                {!form.product_id ? (
                                    <span>Pilih produk terlebih dahulu.</span>
                                ) : null}
                                {form.product_id &&
                                !allowedFinishingIds.length &&
                                !form.finishing_ids.length ? (
                                    <span>
                                        Tidak ada finishing yang diizinkan untuk
                                        produk ini.
                                    </span>
                                ) : null}
                                {(data?.finishings || [])
                                    .filter(
                                        (item) =>
                                            allowedFinishingIds.includes(
                                                Number(item.finishing_id),
                                            ) ||
                                            form.finishing_ids.includes(
                                                Number(item.finishing_id),
                                            ),
                                    )
                                    .map((item) => (
                                        <label key={item.finishing_id}>
                                            <input
                                                type="checkbox"
                                                checked={form.finishing_ids.includes(
                                                    Number(item.finishing_id),
                                                )}
                                                onChange={(event) =>
                                                    toggleFinishing(
                                                        item.finishing_id,
                                                        event.target.checked,
                                                    )
                                                }
                                            />
                                            {item.name}
                                            {item.category
                                                ? ` / ${item.category}`
                                                : ""}
                                            {!allowedFinishingIds.includes(
                                                Number(item.finishing_id),
                                            ) ? (
                                                <small>
                                                    {" "}
                                                    (tidak diizinkan)
                                                </small>
                                            ) : null}
                                        </label>
                                    ))}
                                {form.finishing_ids
                                    .filter(
                                        (id) =>
                                            !(data?.finishings || []).some(
                                                (item) =>
                                                    Number(
                                                        item.finishing_id,
                                                    ) === Number(id),
                                            ),
                                    )
                                    .map((id) => (
                                        <label key={`missing-${id}`}>
                                            <input
                                                type="checkbox"
                                                checked
                                                onChange={(event) =>
                                                    toggleFinishing(
                                                        id,
                                                        event.target.checked,
                                                    )
                                                }
                                            />
                                            Finishing tidak tersedia (#{id}){" "}
                                            <small>(tidak diizinkan)</small>
                                        </label>
                                    ))}
                            </div>
                        </fieldset>
                        <div className="laser-field">
                            <label htmlFor="laser-price">
                                Harga Final / pcs (Rp)
                            </label>
                            <input
                                id="laser-price"
                                type="number"
                                min="0.01"
                                max="9999999999999.99"
                                step="0.01"
                                {...formApi.register("price", {
                                    required: true,
                                })}
                            />
                        </div>
                        <div className="laser-field">
                            <label htmlFor="laser-product-quantity">
                                Jumlah Produk
                            </label>
                            <input
                                id="laser-product-quantity"
                                type="number"
                                min="1"
                                max="1000000"
                                step="1"
                                {...formApi.register("product_quantity", {
                                    required: true,
                                    min: 1,
                                    max: 1000000,
                                })}
                            />
                        </div>
                        <div className="laser-field">
                            <label htmlFor="laser-material">
                                Bahan Print Laser
                            </label>
                            <select
                                id="laser-material"
                                {...formApi.register("laser_product_id", {
                                    required: true,
                                })}
                            >
                                <option value="">Pilih bahan print</option>
                                {form.laser_product_id &&
                                !(data?.laserProducts || []).some(
                                    (item) =>
                                        String(item.product_id) ===
                                        String(form.laser_product_id),
                                ) ? (
                                    <option value={form.laser_product_id}>
                                        Bahan tidak tersedia (#
                                        {form.laser_product_id})
                                    </option>
                                ) : null}
                                {(data?.laserProducts || []).map((item) => (
                                    <option
                                        key={item.product_id}
                                        value={item.product_id}
                                    >
                                        {item.name} (#{item.product_id})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="laser-field">
                            <label htmlFor="laser-print-quantity">
                                Jumlah Print (pcs)
                            </label>
                            <input
                                id="laser-print-quantity"
                                type="number"
                                min="1"
                                max="1000000"
                                step="1"
                                {...formApi.register("print_quantity", {
                                    required: true,
                                    min: 1,
                                    max: 1000000,
                                })}
                            />
                        </div>
                        <p className="laser-preview" aria-live="polite">
                            {preview}
                        </p>
                        <details className="laser-calculation-help">
                            <summary>Cara Perhitungan</summary>
                            <p>
                                Produk berasal dari ANEKA CETAK, bahan print
                                dari LASER A3. Ukuran boleh kosong atau berupa
                                label. Harga final per pcs mencakup finishing
                                yang dicentang.
                            </p>
                            <p>
                                Kebutuhan print dibulatkan ke atas per item
                                order. Jika 25 produk = 2 print, maka 12 produk
                                = 1 print dan 26 produk = 3 print.
                            </p>
                            <p>
                                Satu produk boleh memiliki beberapa kombinasi
                                bahan, ukuran, dan finishing. Pengaturan juga
                                berlaku pada laporan nota lama; jumlah, harga,
                                dan stok pada nota tetap sama.
                            </p>
                        </details>
                        <div className="laser-form-actions">
                            <Button type="submit" loading={saving}>
                                {form.id
                                    ? "Simpan Perubahan"
                                    : "Simpan Konversi"}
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

            {deleteRule ? (
                <Modal
                    title="Hapus Konversi"
                    onClose={() => setDeleteRule(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Hapus konversi{" "}
                        <strong>
                            {deleteRule.product_name ||
                                `Produk #${deleteRule.product_id}`}{" "}
                            /{" "}
                            {deleteRule.laser_name ||
                                `Bahan #${deleteRule.laser_product_id}`}
                            {deleteRule.size ? ` / ${deleteRule.size}` : ""}
                        </strong>
                        ?
                    </p>
                    <p className="laser-delete-help">
                        Perhitungan bawaan produk akan berlaku kembali jika
                        tersedia.
                    </p>
                    <div className="laser-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={submitDelete}
                        >
                            Hapus Konversi
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setDeleteRule(null)}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
