import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./ProductVariants.css";

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function variantLabel(variant) {
    return (
        variant.label ||
        Object.values(variant.options || {}).join(" / ") ||
        `Varian #${variant.id}`
    );
}

function initialOptions(data, variant = null) {
    if (variant)
        return Object.entries(variant.options || {}).map(([name, value]) => ({
            name,
            value,
        }));
    const names = data.variants?.length
        ? Object.keys(data.variants[0].options || {})
        : ["KUALITAS", "PILIHAN"];
    return names.map((name) => ({ name, value: "" }));
}

function optionNameList(rows) {
    return rows.map((row) => row.name.trim().toUpperCase()).filter(Boolean);
}

export default function ProductVariants() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [variantModal, setVariantModal] = useState(false);
    const [editingVariant, setEditingVariant] = useState(null);
    const [optionRows, setOptionRows] = useState([]);
    const [componentRows, setComponentRows] = useState([]);
    const variantForm = useForm({ defaultValues: { price: "" } });
    const groupsForm = useForm({ defaultValues: { rows: [] } });
    const [groupsModal, setGroupsModal] = useState(false);
    const [groupRows, setGroupRows] = useState([]);
    const [deleteVariant, setDeleteVariant] = useState(null);
    const [migrationVariant, setMigrationVariant] = useState(null);
    const [migrationTargetProductId, setMigrationTargetProductId] =
        useState("");
    const [migrationTargetVariants, setMigrationTargetVariants] = useState([]);
    const migrationForm = useForm({
        defaultValues: { target_product_id: "", target_variant_id: "" },
    });
    const variantPrice = variantForm.watch("price") || "";
    const migrationTargetVariantId =
        migrationForm.watch("target_variant_id") || "";
    const [migrationLoading, setMigrationLoading] = useState(false);

    const query = searchParams.toString();
    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/product-variants${query ? `?${query}` : ""}`,
            );
            setData(result);
            if (!searchParams.get("store_id") && result.store) {
                const next = new URLSearchParams(searchParams);
                next.set("store_id", String(result.store));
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
        api.get(`/product-variants${query ? `?${query}` : ""}`)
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
    }, [query, searchParams, setSearchParams]);

    const storeId = searchParams.get("store_id") || data?.store || "";
    const queryCategoryId = searchParams.get("category_id");
    const categoryId = data
        ? data.category
            ? String(data.category)
            : ""
        : queryCategoryId && queryCategoryId !== "0"
          ? queryCategoryId
          : "";
    const productId = data?.selected ? String(data.selected) : "";
    const product = data?.product;
    const hasVariants = Boolean(data?.variants?.length);
    const availableOptionNames = useMemo(
        () => Object.keys(data?.optionChoices || {}),
        [data?.optionChoices],
    );

    function updateQuery(values) {
        const next = new URLSearchParams(searchParams);
        Object.entries(values).forEach(([key, value]) => {
            if (value === "" || value == null) next.delete(key);
            else next.set(key, String(value));
        });
        setSearchParams(next);
    }

    function openVariant(variant = null) {
        setError("");
        setMessage("");
        setEditingVariant(variant);
        const options = initialOptions(data, variant);
        setOptionRows(options);
        variantForm.reset({ price: variant?.price ?? "" });
        setComponentRows(
            variant?.components?.length
                ? variant.components.map((component) => ({
                      rowId: component.recipe_id || 0,
                      name: component.name || "",
                      quantity: component.quantity ?? "1",
                      automatic: false,
                  }))
                : [
                      {
                          rowId: 0,
                          name: defaultComponentName(options),
                          quantity: "1",
                          automatic: true,
                      },
                  ],
        );
        setVariantModal(true);
    }

    function defaultComponentName(options = optionRows) {
        return [product?.name, ...options.map((option) => option.value)]
            .filter(Boolean)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim()
            .toUpperCase();
    }

    function updateOption(index, key, value) {
        const normalized = value.toUpperCase();
        const next = optionRows.map((row, rowIndex) =>
            rowIndex === index ? { ...row, [key]: normalized } : row,
        );
        setOptionRows(next);
        if (key === "value") {
            const autoName = [product?.name, ...next.map((row) => row.value)]
                .filter(Boolean)
                .join(" ")
                .replace(/\s+/g, " ")
                .trim()
                .toUpperCase();
            setComponentRows((components) =>
                components.map((component) =>
                    component.automatic
                        ? { ...component, name: autoName }
                        : component,
                ),
            );
        }
    }

    function addOption() {
        if (optionRows.length >= 8) return;
        setOptionRows((rows) => [...rows, { name: "", value: "" }]);
    }

    function addComponent() {
        setComponentRows((rows) => [
            ...rows,
            {
                rowId: 0,
                name: defaultComponentName(),
                quantity: "1",
                automatic: true,
            },
        ]);
    }

    async function submitVariant(values) {
        const names = optionNameList(optionRows);
        if (
            !names.length ||
            names.length !== optionRows.length ||
            new Set(names).size !== names.length
        ) {
            setError("Nama pilihan varian wajib diisi dan tidak boleh sama.");
            return;
        }
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await api.post(`/stores/${storeId}/product-variants`, {
                product_id: productId,
                variant_id: editingVariant?.id || 0,
                command: "save",
                option_name: names,
                option_value: optionRows.map((row) =>
                    row.value.trim().toUpperCase(),
                ),
                price: values.price,
                component_row_id: componentRows.map((row) => row.rowId || 0),
                component_name: componentRows.map((row) =>
                    row.name.trim().toUpperCase(),
                ),
                component_quantity: componentRows.map((row) => row.quantity),
            });
            setVariantModal(false);
            setMessage(
                editingVariant
                    ? "Varian berhasil diperbarui."
                    : "Varian berhasil ditambahkan.",
            );
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function openGroups() {
        const names = Object.keys(data.variants[0]?.options || {});
        const rows = names.map((name) => ({
            original: name,
            name,
            defaultValue: "",
        }));
        setGroupRows(rows);
        groupsForm.reset({ rows });
        setGroupsModal(true);
        setError("");
    }

    function moveGroup(index, direction) {
        const rows = groupsForm.getValues("rows") || groupRows;
        const target = index + direction;
        if (target < 0 || target >= rows.length) return;
        const next = [...rows];
        [next[index], next[target]] = [next[target], next[index]];
        setGroupRows(next);
        groupsForm.reset({ rows: next });
    }

    async function submitGroups(values) {
        const rows = values.rows || [];
        const names = optionNameList(rows);
        if (
            !names.length ||
            names.length !== rows.length ||
            new Set(names).size !== names.length
        ) {
            setError("Nama jenis varian wajib diisi dan tidak boleh sama.");
            return;
        }
        if (rows.some((row) => !row.original && !row.defaultValue.trim())) {
            setError("Isi nilai awal untuk setiap jenis varian baru.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            await api.post(`/stores/${storeId}/product-variants`, {
                product_id: productId,
                command: "configure_options",
                options_version: data.optionsVersion,
                group_original: rows.map((row) => row.original),
                option_name: names,
                option_value: rows.map((row) =>
                    row.defaultValue.trim().toUpperCase(),
                ),
            });
            setGroupsModal(false);
            setMessage("Jenis varian berhasil diperbarui.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function removeVariant() {
        if (!deleteVariant) return;
        setSaving(true);
        setError("");
        try {
            await api.post(`/stores/${storeId}/product-variants`, {
                product_id: productId,
                variant_id: deleteVariant.id,
                command: "delete",
            });
            setDeleteVariant(null);
            setMessage("Varian berhasil dihapus.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function openMigration(variant) {
        setMigrationVariant(variant);
        setMigrationTargetProductId(String(productId));
        migrationForm.reset({
            target_product_id: String(productId),
            target_variant_id: "",
        });
        setMigrationTargetVariants([]);
        setMigrationLoading(true);
        setError("");
        try {
            const variants = await api.get(
                `/stores/${storeId}/products/${productId}/variants`,
            );
            setMigrationTargetVariants(variants || []);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setMigrationLoading(false);
        }
    }

    async function changeMigrationProduct(event) {
        const id = event.target.value;
        setMigrationTargetProductId(id);
        migrationForm.setValue("target_product_id", id);
        migrationForm.setValue("target_variant_id", "");
        setMigrationTargetVariants([]);
        setMigrationLoading(true);
        setError("");
        try {
            const variants = await api.get(
                `/stores/${storeId}/products/${id}/variants`,
            );
            setMigrationTargetVariants(variants || []);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setMigrationLoading(false);
        }
    }

    async function submitMigration(values) {
        const targetVariant = values.target_variant_id;
        if (
            !migrationVariant ||
            !migrationTargetProductId ||
            targetVariant === ""
        )
            return;
        setSaving(true);
        setError("");
        try {
            await api.post(`/stores/${storeId}/products/migrate`, {
                source_product_id: productId,
                source_variant_id: migrationVariant.id,
                target_product_id: migrationTargetProductId,
                target_variant_id: targetVariant,
            });
            setMigrationVariant(null);
            setMessage("Item order varian berhasil dimigrasikan.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    const backLink = `/products?${new URLSearchParams({ store_id: String(storeId), category_id: String(categoryId || 0) })}`;

    return (
        <div className="product-variants-page">
            <PageHeader
                className="product-variants-header"
                title="Varian Produk"
                actions={
                    <>
                        {product && hasVariants ? (
                            <Button variant="info" onClick={openGroups}>
                                <Icon name="sliders-h" /> Atur Jenis Varian
                            </Button>
                        ) : null}
                        <Link className="button button-secondary" to={backLink}>
                            <Icon name="arrow-left" /> Kembali ke Produk
                        </Link>
                    </>
                }
            />
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}
            {error &&
            !variantModal &&
            !groupsModal &&
            !deleteVariant &&
            !migrationVariant ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <section className="variant-filter-card">
                <div className="variant-filter-field">
                    <label htmlFor="variant-store">Toko</label>
                    <select
                        id="variant-store"
                        value={storeId}
                        onChange={(event) =>
                            updateQuery({
                                store_id: event.target.value,
                                category_id: "",
                                product_id: "",
                            })
                        }
                    >
                        {(data?.stores || []).map((store) => (
                            <option key={store.store_id} value={store.store_id}>
                                {store.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="variant-filter-field">
                    <label htmlFor="variant-category">Kategori</label>
                    <select
                        id="variant-category"
                        value={categoryId}
                        onChange={(event) =>
                            updateQuery({
                                category_id: event.target.value,
                                product_id: "",
                            })
                        }
                    >
                        <option value="">Pilih kategori</option>
                        {(data?.categories || []).map((category) => (
                            <option
                                key={category.category_id}
                                value={category.category_id}
                            >
                                {category.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="variant-filter-field variant-filter-product">
                    <label htmlFor="variant-product">Produk</label>
                    <select
                        id="variant-product"
                        value={productId}
                        disabled={!data?.products?.length}
                        onChange={(event) =>
                            updateQuery({ product_id: event.target.value })
                        }
                    >
                        <option value="">
                            {categoryId
                                ? "Pilih produk"
                                : "Pilih kategori dahulu"}
                        </option>
                        {(data?.products || []).map((item) => (
                            <option
                                key={item.product_id}
                                value={item.product_id}
                            >
                                {item.name} (#{item.product_id})
                            </option>
                        ))}
                    </select>
                </div>
            </section>

            {loading ? (
                <p className="page-loading">Memuat varian produk...</p>
            ) : null}
            {!loading && data && !data.ready ? (
                <div className="variant-notice" role="status">
                    Pengaturan varian dan harga bertingkat belum tersedia pada
                    database ini.
                </div>
            ) : null}
            {!loading && data?.ready && product ? (
                <>
                    <section className="variant-product-summary">
                        <div>
                            <span>Produk</span>
                            <h2>{product.name}</h2>
                            <p>
                                {product.category || "Tanpa Kategori"} · Satuan{" "}
                                {product.unit_type || "PCS"}
                            </p>
                        </div>
                        <Button onClick={() => openVariant()}>
                            <Icon name="plus" /> Tambah Varian
                        </Button>
                    </section>
                    <section className="variant-table-card">
                        <header>
                            <h2>Daftar Varian</h2>
                            <span>{data.variants.length} varian</span>
                        </header>
                        <div className="variant-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Varian</th>
                                        <th>Harga Dasar</th>
                                        <th>Komponen Produksi</th>
                                        <th>Item Order</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.variants.length ? (
                                        data.variants.map((variant) => (
                                            <tr key={variant.id}>
                                                <td>
                                                    {Object.entries(
                                                        variant.options || {},
                                                    ).map(([name, value]) => (
                                                        <div key={name}>
                                                            {name}:{" "}
                                                            <strong>
                                                                {value}
                                                            </strong>
                                                        </div>
                                                    ))}
                                                </td>
                                                <td>
                                                    {formatRupiah(
                                                        variant.price,
                                                    )}
                                                </td>
                                                <td>
                                                    {variant.components?.length
                                                        ? variant.components.map(
                                                              (component) => (
                                                                  <div
                                                                      key={
                                                                          component.recipe_id ||
                                                                          `${component.name}-${component.quantity}`
                                                                      }
                                                                  >
                                                                      {
                                                                          component.name
                                                                      }
                                                                      :{" "}
                                                                      {
                                                                          component.quantity
                                                                      }
                                                                  </div>
                                                              ),
                                                          )
                                                        : "—"}
                                                </td>
                                                <td>
                                                    {Number(
                                                        variant.order_item_count ||
                                                            0,
                                                    ).toLocaleString("id-ID")}
                                                </td>
                                                <td>
                                                    <div className="variant-row-actions">
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openVariant(
                                                                    variant,
                                                                )
                                                            }
                                                        >
                                                            <Icon name="pen" />{" "}
                                                            Ubah
                                                        </Button>
                                                        <Button
                                                            variant="warning"
                                                            disabled={
                                                                !Number(
                                                                    variant.order_item_count,
                                                                )
                                                            }
                                                            onClick={() =>
                                                                openMigration(
                                                                    variant,
                                                                )
                                                            }
                                                            title={
                                                                !Number(
                                                                    variant.order_item_count,
                                                                )
                                                                    ? "Varian ini belum dipakai pada item order"
                                                                    : "Migrasikan item order ke varian lain"
                                                            }
                                                        >
                                                            <Icon name="exchange-alt" />{" "}
                                                            Migrasi
                                                        </Button>
                                                        <Link
                                                            className="button button-secondary"
                                                            to={`/price-tiers?store_id=${storeId}&category_id=${categoryId}&product_id=${productId}&product_variant_id=${variant.id}`}
                                                        >
                                                            Harga Bertingkat
                                                        </Link>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() =>
                                                                setDeleteVariant(
                                                                    variant,
                                                                )
                                                            }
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
                                                colSpan="5"
                                                className="variant-empty"
                                            >
                                                Belum ada varian. Produk ini
                                                masih mengikuti harga biasa.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </section>
                </>
            ) : null}

            {variantModal && product ? (
                <Modal
                    title={`${editingVariant ? "Ubah" : "Tambah"} Varian ${product.name}`}
                    onClose={() => setVariantModal(false)}
                    closeDisabled={saving}
                    size="extra-large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="variant-editor-form"
                        onSubmit={variantForm.handleSubmit(submitVariant)}
                    >
                        <div className="variant-editor-section">
                            <div className="variant-editor-heading">
                                <h3>Jenis dan Nilai Varian</h3>
                                <p>
                                    Pilih atau ketik nama pilihan dan nilainya.
                                    Kombinasi yang sama tidak bisa disimpan.
                                </p>
                            </div>
                            <div className="variant-editor-grid variant-editor-labels">
                                <span>Nama Pilihan</span>
                                <span>Nilai Varian Ini</span>
                                <span />
                            </div>
                            {optionRows.map((row, index) => {
                                const datalistId = `variant-choice-${index}`;
                                const values =
                                    data.optionChoices?.[
                                        row.name.toUpperCase()
                                    ] || [];
                                return (
                                    <div
                                        className="variant-editor-grid"
                                        key={`option-${index}`}
                                    >
                                        <div>
                                            <input
                                                value={row.name}
                                                list={`${datalistId}-names`}
                                                onChange={(event) =>
                                                    updateOption(
                                                        index,
                                                        "name",
                                                        event.target.value,
                                                    )
                                                }
                                                disabled={hasVariants}
                                                maxLength={40}
                                                placeholder="Contoh: UKURAN"
                                                required
                                            />
                                            <datalist
                                                id={`${datalistId}-names`}
                                            >
                                                {availableOptionNames.map(
                                                    (name) => (
                                                        <option
                                                            key={name}
                                                            value={name}
                                                        />
                                                    ),
                                                )}
                                            </datalist>
                                        </div>
                                        <div>
                                            <input
                                                value={row.value}
                                                list={`${datalistId}-values`}
                                                onChange={(event) =>
                                                    updateOption(
                                                        index,
                                                        "value",
                                                        event.target.value,
                                                    )
                                                }
                                                maxLength={80}
                                                placeholder="Contoh: XL"
                                                required
                                            />
                                            <datalist
                                                id={`${datalistId}-values`}
                                            >
                                                {values.map((value) => (
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    />
                                                ))}
                                            </datalist>
                                        </div>
                                        {!hasVariants ? (
                                            <Button
                                                variant="danger"
                                                onClick={() =>
                                                    setOptionRows((rows) =>
                                                        rows.length > 1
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
                                            >
                                                Hapus
                                            </Button>
                                        ) : (
                                            <span />
                                        )}
                                    </div>
                                );
                            })}
                            {!hasVariants && optionRows.length < 8 ? (
                                <Button variant="info" onClick={addOption}>
                                    <Icon name="plus" /> Tambah Pilihan
                                </Button>
                            ) : null}
                        </div>

                        <label htmlFor="variant-price">
                            Harga Dasar Varian (Rp /{" "}
                            {product.unit_type || "PCS"})
                        </label>
                        <input
                            id="variant-price"
                            type="number"
                            min="0.01"
                            max="9999999999999.99"
                            step="0.01"
                            {...variantForm.register("price", {
                                required: true,
                            })}
                        />
                        <p className="variant-help-text">
                            Harga varian menggantikan harga dasar produk.
                            Tambahan ukuran dan finishing tetap mengikuti
                            perhitungan order. Harga bertingkat dapat diatur{" "}
                            <Link
                                to={`/price-tiers?store_id=${storeId}&category_id=${categoryId}&product_id=${productId}${editingVariant ? `&product_variant_id=${editingVariant.id}` : ""}`}
                            >
                                di halaman Harga Bertingkat
                            </Link>
                            . Produk dengan harga paket atau konversi laser
                            dikelola melalui pengaturannya sendiri.
                        </p>

                        <div className="variant-editor-section variant-components-section">
                            <div className="variant-editor-heading">
                                <h3>Komponen Produksi (Opsional)</h3>
                                <p>
                                    Nama meteran terisi otomatis dari produk dan
                                    pilihan varian, dan tetap bisa diedit.
                                </p>
                            </div>
                            <div className="variant-editor-grid variant-editor-labels">
                                <span>Nama di Meteran</span>
                                <span>Jumlah per 1 Satuan Jual</span>
                                <span />
                            </div>
                            {componentRows.map((component, index) => (
                                <div
                                    className="variant-editor-grid"
                                    key={`component-${index}`}
                                >
                                    <input
                                        value={component.name}
                                        onChange={(event) =>
                                            setComponentRows((rows) =>
                                                rows.map((row, rowIndex) =>
                                                    rowIndex === index
                                                        ? {
                                                              ...row,
                                                              name: event.target.value.toUpperCase(),
                                                              automatic: false,
                                                          }
                                                        : row,
                                                ),
                                            )
                                        }
                                        maxLength={150}
                                        placeholder="Nama di meteran"
                                    />
                                    <input
                                        type="number"
                                        min="0.0001"
                                        max="1000000"
                                        step="0.0001"
                                        value={component.quantity}
                                        onChange={(event) =>
                                            setComponentRows((rows) =>
                                                rows.map((row, rowIndex) =>
                                                    rowIndex === index
                                                        ? {
                                                              ...row,
                                                              quantity:
                                                                  event.target
                                                                      .value,
                                                          }
                                                        : row,
                                                ),
                                            )
                                        }
                                        required
                                    />
                                    <Button
                                        variant="danger"
                                        onClick={() =>
                                            setComponentRows((rows) =>
                                                rows.filter(
                                                    (_, rowIndex) =>
                                                        rowIndex !== index,
                                                ),
                                            )
                                        }
                                    >
                                        Hapus
                                    </Button>
                                </div>
                            ))}
                            <Button variant="info" onClick={addComponent}>
                                <Icon name="plus" /> Tambah Komponen
                            </Button>
                        </div>
                        <div className="variant-form-actions">
                            <Button type="submit" loading={saving}>
                                {editingVariant
                                    ? "Simpan Perubahan"
                                    : "Simpan Varian"}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setVariantModal(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {groupsModal ? (
                <Modal
                    title="Atur Jenis Varian"
                    onClose={() => setGroupsModal(false)}
                    closeDisabled={saving}
                    size="extra-large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <form
                        className="groups-form"
                        onSubmit={groupsForm.handleSubmit(submitGroups)}
                    >
                        <p>
                            Harga dan komponen produksi tetap. Jenis yang
                            membuat kombinasi varian menjadi duplikat tidak
                            dapat disimpan.
                        </p>
                        <div className="groups-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>Jenis Varian</th>
                                        <th>Nilai Awal untuk Jenis Baru</th>
                                        <th>Urutan / Hapus</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {groupRows.map((row, index) => (
                                        <tr key={`group-${index}`}>
                                            <td>
                                                <input
                                                    {...groupsForm.register(
                                                        `rows.${index}.name`,
                                                        { required: true },
                                                    )}
                                                    value={row.name}
                                                    list="variant-group-names"
                                                    onChange={(event) => {
                                                        groupsForm.setValue(
                                                            `rows.${index}.name`,
                                                            event.target.value.toUpperCase(),
                                                        );
                                                        setGroupRows((rows) =>
                                                            rows.map(
                                                                (
                                                                    item,
                                                                    rowIndex,
                                                                ) =>
                                                                    rowIndex ===
                                                                    index
                                                                        ? {
                                                                              ...item,
                                                                              name: event.target.value.toUpperCase(),
                                                                          }
                                                                        : item,
                                                            ),
                                                        );
                                                    }}
                                                    required
                                                />
                                                <input
                                                    type="hidden"
                                                    {...groupsForm.register(
                                                        `rows.${index}.original`,
                                                    )}
                                                    value={row.original}
                                                    readOnly
                                                />
                                            </td>
                                            <td>
                                                {row.original ? (
                                                    <small>
                                                        Nilai tiap varian tetap
                                                    </small>
                                                ) : (
                                                    <input
                                                        {...groupsForm.register(
                                                            `rows.${index}.defaultValue`,
                                                            { required: true },
                                                        )}
                                                        value={row.defaultValue}
                                                        onChange={(event) => {
                                                            groupsForm.setValue(
                                                                `rows.${index}.defaultValue`,
                                                                event.target.value.toUpperCase(),
                                                            );
                                                            setGroupRows(
                                                                (rows) =>
                                                                    rows.map(
                                                                        (
                                                                            item,
                                                                            rowIndex,
                                                                        ) =>
                                                                            rowIndex ===
                                                                            index
                                                                                ? {
                                                                                      ...item,
                                                                                      defaultValue:
                                                                                          event.target.value.toUpperCase(),
                                                                                  }
                                                                                : item,
                                                                    ),
                                                            );
                                                        }}
                                                        required
                                                    />
                                                )}
                                            </td>
                                            <td>
                                                <div className="group-row-actions">
                                                    <Button
                                                        variant="secondary"
                                                        onClick={() =>
                                                            moveGroup(index, -1)
                                                        }
                                                        disabled={index === 0}
                                                        aria-label="Naikkan urutan"
                                                    >
                                                        ↑
                                                    </Button>
                                                    <Button
                                                        variant="secondary"
                                                        onClick={() =>
                                                            moveGroup(index, 1)
                                                        }
                                                        disabled={
                                                            index ===
                                                            groupRows.length - 1
                                                        }
                                                        aria-label="Turunkan urutan"
                                                    >
                                                        ↓
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        onClick={() => {
                                                            const rows =
                                                                groupsForm.getValues(
                                                                    "rows",
                                                                ) || groupRows;
                                                            if (
                                                                rows.length > 1
                                                            ) {
                                                                const next =
                                                                    rows.filter(
                                                                        (
                                                                            _,
                                                                            rowIndex,
                                                                        ) =>
                                                                            rowIndex !==
                                                                            index,
                                                                    );
                                                                setGroupRows(
                                                                    next,
                                                                );
                                                                groupsForm.reset(
                                                                    {
                                                                        rows: next,
                                                                    },
                                                                );
                                                            }
                                                        }}
                                                        disabled={
                                                            groupRows.length <=
                                                            1
                                                        }
                                                    >
                                                        Hapus
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                        <datalist id="variant-group-names">
                            {availableOptionNames.map((name) => (
                                <option key={name} value={name} />
                            ))}
                        </datalist>
                        <Button
                            variant="info"
                            onClick={() => {
                                const rows =
                                    groupsForm.getValues("rows") || groupRows;
                                if (rows.length < 8) {
                                    const next = [
                                        ...rows,
                                        {
                                            original: "",
                                            name: "",
                                            defaultValue: "",
                                        },
                                    ];
                                    setGroupRows(next);
                                    groupsForm.reset({ rows: next });
                                }
                            }}
                            disabled={groupRows.length >= 8}
                        >
                            <Icon name="plus" /> Tambah Jenis Varian
                        </Button>
                        <div className="variant-form-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Jenis Varian
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setGroupsModal(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {deleteVariant ? (
                <Modal
                    title="Hapus Varian"
                    onClose={() => setDeleteVariant(null)}
                    closeDisabled={saving}
                    size="small"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        Hapus varian{" "}
                        <strong>{variantLabel(deleteVariant)}</strong>?
                    </p>
                    <div className="variant-form-actions">
                        <Button
                            variant="danger"
                            loading={saving}
                            onClick={removeVariant}
                        >
                            Hapus Varian
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setDeleteVariant(null)}
                        >
                            Batal
                        </Button>
                    </div>
                </Modal>
            ) : null}

            {migrationVariant ? (
                <Modal
                    title="Migrasi Item Order Varian"
                    onClose={() => setMigrationVariant(null)}
                    closeDisabled={saving}
                    size="large"
                >
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <p>
                        <strong>{product?.name}</strong>
                        <br />
                        {variantLabel(migrationVariant)} ·{" "}
                        {formatRupiah(migrationVariant.price)} ·{" "}
                        {Number(
                            migrationVariant.order_item_count,
                        ).toLocaleString("id-ID")}{" "}
                        item order
                    </p>
                    <p className="variant-help-text">
                        Harga, diskon, jumlah, dan stok pada nota tidak dihitung
                        ulang. Nama dan komponen meteran mengikuti produk atau
                        varian tujuan.
                    </p>
                    <form
                        className="migration-form"
                        onSubmit={migrationForm.handleSubmit(submitMigration)}
                    >
                        <label htmlFor="migration-product">Produk tujuan</label>
                        <select
                            id="migration-product"
                            {...migrationForm.register("target_product_id", {
                                required: true,
                            })}
                            onChange={changeMigrationProduct}
                        >
                            {(data.migrationProducts || []).map((item) => (
                                <option
                                    key={item.product_id}
                                    value={item.product_id}
                                >
                                    {item.category} / {item.name} (#
                                    {item.product_id})
                                </option>
                            ))}
                        </select>
                        <label htmlFor="migration-variant">Varian tujuan</label>
                        <select
                            id="migration-variant"
                            {...migrationForm.register("target_variant_id", {
                                required: true,
                            })}
                            onChange={(event) =>
                                migrationForm.setValue(
                                    "target_variant_id",
                                    event.target.value,
                                )
                            }
                            disabled={migrationLoading}
                        >
                            <option value="">
                                {migrationLoading
                                    ? "Memuat varian..."
                                    : "Pilih varian tujuan"}
                            </option>
                            {migrationTargetVariants.length === 0 &&
                            !migrationLoading ? (
                                <option value="0">Tanpa varian</option>
                            ) : null}
                            {migrationTargetVariants
                                .filter(
                                    (variant) =>
                                        !(
                                            String(migrationTargetProductId) ===
                                                String(productId) &&
                                            Number(variant.id) ===
                                                Number(migrationVariant.id)
                                        ),
                                )
                                .map((variant) => (
                                    <option key={variant.id} value={variant.id}>
                                        {variantLabel(variant)} —{" "}
                                        {formatRupiah(variant.price)}
                                    </option>
                                ))}
                        </select>
                        {migrationTargetProductId === String(productId) &&
                        migrationTargetVariants.length === 1 &&
                        Number(migrationTargetVariants[0].id) ===
                            Number(migrationVariant.id) ? (
                            <small className="variant-warning">
                                Tidak ada varian tujuan yang berbeda untuk
                                produk ini.
                            </small>
                        ) : null}
                        <div className="variant-form-actions">
                            <Button
                                type="submit"
                                loading={saving}
                                disabled={
                                    migrationLoading ||
                                    (String(migrationTargetProductId) ===
                                        String(productId) &&
                                        migrationTargetVariants.length === 1 &&
                                        Number(
                                            migrationTargetVariants[0].id,
                                        ) === Number(migrationVariant.id))
                                }
                            >
                                Migrasikan
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setMigrationVariant(null)}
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
