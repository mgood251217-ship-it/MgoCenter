import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Promotions.css";

const emptyForm = {
    category_id: "",
    product_id: "",
    buy_quantity: "10",
    free_quantity: "1",
};

function isEligible(product) {
    const isTimeService =
        String(product.category || "")
            .trim()
            .toUpperCase() === "JASA" &&
        ["SETTING", "POTONG AKRILIK"].includes(
            String(product.name || "")
                .trim()
                .toUpperCase(),
        );
    return (
        !isTimeService &&
        ["PCS", "~"].includes(
            String(product.unit_type || "")
                .trim()
                .toUpperCase(),
        )
    );
}

export default function Promotions() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [editorOpen, setEditorOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [editingProduct, setEditingProduct] = useState(null);
    const form = useForm({ defaultValues: emptyForm });
    const categoryFormId = useWatch({
        control: form.control,
        name: "category_id",
    });
    const productFormId = useWatch({
        control: form.control,
        name: "product_id",
    });
    const buyQuantity = useWatch({
        control: form.control,
        name: "buy_quantity",
    });
    const freeQuantity = useWatch({
        control: form.control,
        name: "free_quantity",
    });

    const query = searchParams.toString();
    const categoryId = searchParams.get("category_id") || "";
    const storeId = searchParams.get("store_id") || data?.store || "";
    const products = data?.products || [];
    const ruleByProduct = useMemo(
        () =>
            new Map(
                (data?.rules || []).map((rule) => [
                    String(rule.product_id),
                    rule,
                ]),
            ),
        [data?.rules],
    );
    const selectedCategoryProducts = products.filter(
        (product) => String(product.category_id) === String(categoryFormId),
    );
    const selectedProduct = products.find(
        (product) => String(product.product_id) === String(productFormId),
    );
    const eligible = selectedProduct ? isEligible(selectedProduct) : false;

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        api.get(`/promotions${query ? `?${query}` : ""}`)
            .then((result) => {
                if (!active) return;
                setData(result);
                const resultStore = result.store;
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
    }, [query, searchParams, setSearchParams]);

    useEffect(() => {
        if (!data?.ready || !data.selected || editorOpen) return;
        const product = products.find(
            (item) => Number(item.product_id) === Number(data.selected),
        );
        if (product) openEditor(product);
        // Open a selected product once its catalog data is available.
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

    function openEditor(product = null) {
        setError("");
        setMessage("");
        setEditingProduct(product);
        const rule = product
            ? ruleByProduct.get(String(product.product_id))
            : null;
        form.reset(
            product
                ? {
                      category_id: String(product.category_id),
                      product_id: String(product.product_id),
                      buy_quantity: String(rule?.buy_quantity ?? 10),
                      free_quantity: String(rule?.free_quantity ?? 1),
                  }
                : { ...emptyForm, category_id: categoryId },
        );
        setEditorOpen(true);
    }

    function changeCategory(value) {
        form.setValue("category_id", value);
        form.setValue("product_id", "");
    }

    function changeProduct(value) {
        const rule = ruleByProduct.get(String(value));
        form.setValue("product_id", value);
        form.setValue("buy_quantity", String(rule?.buy_quantity ?? 10));
        form.setValue("free_quantity", String(rule?.free_quantity ?? 1));
    }

    async function submitPromotion(values) {
        if (!eligible) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/promotions`, {
                command: "save",
                product_id: values.product_id,
                buy_quantity: values.buy_quantity,
                free_quantity: values.free_quantity,
            });
            setEditorOpen(false);
            setMessage("Promo berhasil disimpan.");
            updateQuery({ product_id: "" });
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function submitDelete() {
        if (!deleteTarget) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/promotions`, {
                command: "delete",
                product_id: deleteTarget.product_id,
            });
            setDeleteTarget(null);
            setMessage("Promo berhasil dihapus.");
            updateQuery({ product_id: "" });
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    const backLink = `/products?${new URLSearchParams({ store_id: String(storeId), category_id: categoryId })}`;
    const visibleRules = (data?.rules || []).filter(
        (rule) => !categoryId || String(rule.category_id) === categoryId,
    );
    const previewBuy = Number(buyQuantity);
    const previewFree = Number(freeQuantity);
    const previewValid =
        Number.isInteger(previewBuy) &&
        previewBuy > 0 &&
        Number.isInteger(previewFree) &&
        previewFree > 0;

    return (
        <div className="promotions-page">
            <PageHeader
                className="promotions-header"
                title="Promo Beli Gratis"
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
                <section className="promotion-filter-card">
                    <div className="promotion-filter-field">
                        <label htmlFor="promotion-store">Toko</label>
                        <select
                            id="promotion-store"
                            value={storeId}
                            onChange={(event) =>
                                updateQuery({
                                    store_id: event.target.value,
                                    category_id: "",
                                    product_id: "",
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
                    <div className="promotion-filter-field">
                        <label htmlFor="promotion-category">Kategori</label>
                        <select
                            id="promotion-category"
                            value={categoryId}
                            onChange={(event) =>
                                updateQuery({
                                    category_id: event.target.value,
                                    product_id: "",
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

            {loading ? <p className="page-loading">Memuat promo...</p> : null}
            {!loading && data && !data.ready ? (
                <div className="promotion-notice" role="status">
                    Pengaturan promo belum tersedia. Pastikan tabel promo dan
                    fitur harga bertingkat sudah terpasang.
                </div>
            ) : null}
            {!loading && data?.ready ? (
                <>
                    <div className="promotion-page-actions">
                        <Button onClick={() => openEditor()}>
                            <Icon name="plus" /> Tambah Promo
                        </Button>
                    </div>
                    <section className="promotion-table-card">
                        <div className="promotion-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Kategori / Produk</th>
                                        <th>Promo</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleRules.length ? (
                                        visibleRules.map((rule) => {
                                            const product = products.find(
                                                (item) =>
                                                    Number(item.product_id) ===
                                                    Number(rule.product_id),
                                            );
                                            const name =
                                                rule.product_name ||
                                                `Produk tidak tersedia (#${rule.product_id})`;
                                            return (
                                                <tr key={rule.product_id}>
                                                    <td>
                                                        <small>
                                                            {rule.category ||
                                                                "Tanpa kategori"}
                                                        </small>
                                                        <br />
                                                        {name}
                                                    </td>
                                                    <td>
                                                        Beli{" "}
                                                        {Number(
                                                            rule.buy_quantity,
                                                        )}{" "}
                                                        gratis{" "}
                                                        {Number(
                                                            rule.free_quantity,
                                                        )}
                                                        {product &&
                                                        !isEligible(product) ? (
                                                            <small className="promotion-invalid">
                                                                Produk sudah
                                                                tidak sesuai;
                                                                promo tidak
                                                                diterapkan pada
                                                                nota baru.
                                                            </small>
                                                        ) : null}
                                                    </td>
                                                    <td>
                                                        <div className="promotion-row-actions">
                                                            {product ? (
                                                                <Button
                                                                    variant="info"
                                                                    onClick={() =>
                                                                        openEditor(
                                                                            product,
                                                                        )
                                                                    }
                                                                >
                                                                    <Icon name="pen" />{" "}
                                                                    Ubah
                                                                </Button>
                                                            ) : null}
                                                            <Button
                                                                variant="danger"
                                                                onClick={() => {
                                                                    setError(
                                                                        "",
                                                                    );
                                                                    setDeleteTarget(
                                                                        {
                                                                            ...rule,
                                                                            name,
                                                                        },
                                                                    );
                                                                }}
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
                                                colSpan="3"
                                                className="promotion-empty"
                                            >
                                                Belum ada promo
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
                    title={editingProduct ? "Ubah Promo" : "Tambah Promo"}
                    onClose={() => setEditorOpen(false)}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="promotion-editor-form"
                        onSubmit={form.handleSubmit(submitPromotion)}
                    >
                        {!editingProduct ? (
                            <div className="promotion-picker">
                                <div className="promotion-field">
                                    <label htmlFor="promotion-modal-category">
                                        Kategori
                                    </label>
                                    <select
                                        id="promotion-modal-category"
                                        {...form.register("category_id", {
                                            required: true,
                                        })}
                                        onChange={(event) =>
                                            changeCategory(event.target.value)
                                        }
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
                                <div className="promotion-field">
                                    <label htmlFor="promotion-modal-product">
                                        Produk
                                    </label>
                                    <select
                                        id="promotion-modal-product"
                                        {...form.register("product_id", {
                                            required: true,
                                        })}
                                        onChange={(event) =>
                                            changeProduct(event.target.value)
                                        }
                                        disabled={
                                            !selectedCategoryProducts.length
                                        }
                                    >
                                        <option value="">
                                            {selectedCategoryProducts.length
                                                ? "Pilih produk"
                                                : "Pilih kategori dahulu"}
                                        </option>
                                        {selectedCategoryProducts.map(
                                            (product) => (
                                                <option
                                                    key={product.product_id}
                                                    value={product.product_id}
                                                >
                                                    {product.name} (#
                                                    {product.product_id})
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </div>
                            </div>
                        ) : (
                            <p className="promotion-summary">
                                {editingProduct.category} /{" "}
                                {editingProduct.name}
                            </p>
                        )}
                        {selectedProduct && !eligible ? (
                            <div className="promotion-notice">
                                Promo tersedia untuk produk satuan PCS dan ~
                                yang dihitung per pcs. Produk dengan perhitungan
                                waktu, berat, atau luas mengikuti harga
                                biasanya.
                            </div>
                        ) : null}
                        {eligible ? (
                            <>
                                {ruleByProduct.has(
                                    String(selectedProduct.product_id),
                                ) && !editingProduct ? (
                                    <p className="promotion-help">
                                        Produk ini sudah memiliki promo.
                                        Penyimpanan akan memperbarui promo
                                        tersebut.
                                    </p>
                                ) : null}
                                <div className="promotion-quantities">
                                    <div className="promotion-field">
                                        <label htmlFor="promotion-buy">
                                            Beli (pcs)
                                        </label>
                                        <input
                                            id="promotion-buy"
                                            type="number"
                                            min="1"
                                            max="1000000"
                                            step="1"
                                            {...form.register("buy_quantity", {
                                                required: true,
                                                min: 1,
                                                max: 1000000,
                                            })}
                                        />
                                    </div>
                                    <div className="promotion-field">
                                        <label htmlFor="promotion-free">
                                            Gratis (pcs)
                                        </label>
                                        <input
                                            id="promotion-free"
                                            type="number"
                                            min="1"
                                            max="1000000"
                                            step="1"
                                            {...form.register("free_quantity", {
                                                required: true,
                                                min: 1,
                                                max: 1000000,
                                            })}
                                        />
                                    </div>
                                </div>
                                <p
                                    className="promotion-preview"
                                    aria-live="polite"
                                >
                                    {previewValid
                                        ? `Input ${previewBuy + previewFree} pcs: bayar ${previewBuy}, gratis ${previewFree}. Input ${(previewBuy + previewFree) * 2} pcs: bayar ${previewBuy * 2}, gratis ${previewFree * 2}.`
                                        : ""}
                                </p>
                            </>
                        ) : null}
                        <details className="promotion-howto">
                            <summary>Cara kerja promo</summary>
                            <div>
                                <p>
                                    Isi seluruh barang yang diterima pelanggan,
                                    termasuk bonus. Bonus produk yang sama
                                    dihitung per baris dan berlaku kelipatan.
                                </p>
                                <p>
                                    Stok dan pemakaian bahan mengikuti seluruh
                                    jumlah, termasuk bonus. Biaya produk dan
                                    finishing pada pcs bonus ikut gratis. Promo
                                    memakai harga normal dan tidak digabung
                                    dengan harga bertingkat.
                                </p>
                                <p>
                                    Perubahan atau penghapusan promo tidak
                                    mengganti aturan pada item nota yang sudah
                                    tersimpan.
                                </p>
                            </div>
                        </details>
                        <div className="promotion-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                                disabled={!eligible}
                            >
                                Simpan Promo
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
                    title="Hapus Promo"
                    onClose={() => setDeleteTarget(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Hapus promo untuk <strong>{deleteTarget.name}</strong>?
                    </p>
                    <p className="promotion-help">
                        Aturan pada nota yang sudah tersimpan tetap
                        dipertahankan.
                    </p>
                    <div className="promotion-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={submitDelete}
                        >
                            Hapus Promo
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setDeleteTarget(null)}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
