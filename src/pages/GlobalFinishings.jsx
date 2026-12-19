import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./GlobalFinishings.css";

const units = ["PCS", "M", "CM"];
const unitLabel = (unit) =>
    ({ M2: "M", CM2: "CM", "~": "PCS" })[unit] || unit || "PCS";
const number = (value) =>
    new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
        Number(value) || 0,
    );
const currency = (value) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);

export default function GlobalFinishings() {
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [modal, setModal] = useState("");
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
    const pricesForm = useForm({
        defaultValues: { maklun_price: "0", failed_price: "0" },
    });
    const linkForm = useForm({ defaultValues: {} });
    const masterId = useWatch({ control: masterForm.control, name: "id" });
    const saveScope = useWatch({
        control: masterForm.control,
        name: "save_scope",
    });
    const linkedFields =
        useWatch({ control: masterForm.control, name: "linked_fields" }) || [];
    const [allStores, setAllStores] = useState(false);

    const query = params.toString();
    const tab = ["prices", "links"].includes(params.get("tab"))
        ? params.get("tab")
        : "prices";
    const globalId = Number(params.get("global_id") || 0);
    const storeId = params.get("store_id") || data?.store || "";
    const localId = params.get("finishing_id") || "0";
    const selected = data?.selected || null;
    const local = data?.local || null;

    async function reload() {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/global-finishings${query ? `?${query}` : ""}`,
            );
            setData(result);
            if (!params.get("store_id") && result.store) {
                const next = new URLSearchParams(params);
                next.set("store_id", String(result.store));
                setParams(next, { replace: true });
            }
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        reload();
    }, [query, params, setParams]);

    useEffect(() => {
        if (tab === "prices" && params.get("create") === "1" && data?.ready) {
            openMaster(null);
            updateQuery({ create: "" });
        }
    }, [data]);

    function updateQuery(values) {
        const next = new URLSearchParams(params);
        Object.entries(values).forEach(([key, value]) => {
            if (value === "" || value == null) next.delete(key);
            else next.set(key, String(value));
        });
        setParams(next);
    }

    function switchTab(nextTab) {
        updateQuery({
            tab: nextTab,
            global_id: "0",
            finishing_id: "0",
            create: "",
        });
        setModal("");
    }

    function openMaster(item = null) {
        setError("");
        masterForm.reset({
            id: String(item?.id || 0),
            name: item?.name || "",
            category: item?.category || data?.category || "",
            unit_type: unitLabel(item?.unit_type || "PCS"),
            track_stock: String(item?.track_stock ?? 1),
            save_scope: "global",
            linked_fields: [],
            linked_price: "",
        });
        setModal("master");
    }

    function openPrices(item) {
        updateQuery({ global_id: String(item.id), tab: "prices" });
        pricesForm.reset({
            maklun_price: String(item.maklun_price ?? 0),
            failed_price: String(item.failed_price ?? 0),
        });
        setModal("prices");
    }

    async function submit(command, body, successMessage) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await api.post("/global-finishings", {
                command,
                ...body,
            });
            setModal("");
            const counts = result?.counts
                ? Object.entries(result.counts)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(", ")
                : "";
            setMessage(counts || successMessage);
            await reload();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function saveMaster(values) {
        const body = { ...values, global_id: values.id };
        if (
            values.save_scope === "linked" &&
            values.linked_fields.includes("price")
        )
            body.linked_price = values.linked_price;
        submit("save", body, "Master finishing berhasil disimpan.");
    }

    function savePrices(values) {
        submit(
            "prices",
            { global_id: globalId, store_id: storeId, ...values },
            "Tarif finishing berhasil disimpan.",
        );
    }

    function saveLink() {
        submit(
            "link",
            { global_id: globalId, store_id: storeId, finishing_id: localId },
            "Hubungan finishing berhasil disimpan.",
        );
    }

    function toggleLinkedField(field) {
        const current = masterForm.getValues("linked_fields") || [];
        masterForm.setValue(
            "linked_fields",
            current.includes(field)
                ? current.filter((item) => item !== field)
                : [...current, field],
        );
    }

    const connectionLabel = {
        linked: "Terhubung",
        unlinked: "Belum terhubung",
        missing: "Master tidak tersedia",
    };

    return (
        <div className="global-finishings-page">
            <PageHeader
                title="Master Finishing"
                description="Kelola tarif finishing global dan hubungkan finishing cabang."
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
            {loading && !data ? (
                <p className="page-loading">Memuat master finishing...</p>
            ) : null}

            {data && !data.ready ? (
                <section className="gf-card gf-not-ready">
                    Jalankan <code>center/utils/global_finishings.sql</code>{" "}
                    sekali untuk menyiapkan master finishing global.
                </section>
            ) : null}
            {data?.ready ? (
                <>
                    <div className="gf-tabs">
                        <Button
                            variant={tab === "prices" ? "primary" : "secondary"}
                            onClick={() => switchTab("prices")}
                        >
                            Tarif Maklun &amp; Kegagalan
                        </Button>
                        <Button
                            variant={tab === "links" ? "primary" : "secondary"}
                            onClick={() => switchTab("links")}
                        >
                            Hubungkan Finishing Lokal
                        </Button>
                    </div>

                    {tab === "prices" ? (
                        <>
                            <section className="gf-card gf-filter-card">
                                <div className="gf-field">
                                    <label htmlFor="gf-category">
                                        Kategori
                                    </label>
                                    <select
                                        id="gf-category"
                                        value={data.category || ""}
                                        onChange={(event) =>
                                            updateQuery({
                                                global_category:
                                                    event.target.value,
                                                global_id: "0",
                                            })
                                        }
                                    >
                                        {(data.categories || []).map(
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
                            </section>
                            <div className="gf-toolbar">
                                <Button onClick={() => openMaster(null)}>
                                    <Icon name="plus" size={14} />
                                    Tambah Master Finishing
                                </Button>
                            </div>
                            <section className="gf-card gf-table-card">
                                <div className="gf-table-scroll">
                                    <Table className="gf-table">
                                        <thead>
                                            <tr>
                                                <th>Nama Finishing</th>
                                                <th>Satuan</th>
                                                <th>Kelola Stok</th>
                                                <th>Maklun</th>
                                                <th>Kegagalan</th>
                                                <th>Cabang Terhubung</th>
                                                <th>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(data.options || []).map(
                                                (item) => (
                                                    <tr key={item.id}>
                                                        <td>
                                                            <strong>
                                                                {item.name}
                                                            </strong>
                                                            <span className="gf-muted">
                                                                {item.category ||
                                                                    "Tanpa kategori"}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            {unitLabel(
                                                                item.unit_type,
                                                            )}
                                                        </td>
                                                        <td>
                                                            {Number(
                                                                item.track_stock,
                                                            ) === 1
                                                                ? "Terbatas"
                                                                : "Tanpa batas"}
                                                        </td>
                                                        <td>
                                                            {currency(
                                                                item.maklun_price,
                                                            )}
                                                        </td>
                                                        <td>
                                                            {currency(
                                                                item.failed_price,
                                                            )}
                                                        </td>
                                                        <td>
                                                            {Number(
                                                                data
                                                                    .catalogSummary?.[
                                                                    item.id
                                                                ]?.stores || 0,
                                                            )}{" "}
                                                            cabang
                                                        </td>
                                                        <td>
                                                            <div className="gf-row-actions">
                                                                <Button
                                                                    variant="info"
                                                                    onClick={() =>
                                                                        openMaster(
                                                                            item,
                                                                        )
                                                                    }
                                                                >
                                                                    <Icon
                                                                        name="pen"
                                                                        size={
                                                                            14
                                                                        }
                                                                    />
                                                                    Edit
                                                                </Button>
                                                                <Button
                                                                    onClick={() =>
                                                                        openPrices(
                                                                            item,
                                                                        )
                                                                    }
                                                                >
                                                                    <Icon
                                                                        name="wallet"
                                                                        size={
                                                                            14
                                                                        }
                                                                    />
                                                                    Maklun &amp;
                                                                    Kegagalan
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ),
                                            )}
                                            {!data.options?.length ? (
                                                <tr>
                                                    <td
                                                        className="gf-empty"
                                                        colSpan="7"
                                                    >
                                                        Belum ada finishing pada
                                                        kategori ini.
                                                    </td>
                                                </tr>
                                            ) : null}
                                        </tbody>
                                    </Table>
                                </div>
                            </section>
                        </>
                    ) : (
                        <>
                            <section className="gf-card gf-filter-card gf-link-filters">
                                <div className="gf-field">
                                    <label htmlFor="gf-link-category">
                                        Kategori Master
                                    </label>
                                    <select
                                        id="gf-link-category"
                                        value={data.category || ""}
                                        onChange={(event) =>
                                            updateQuery({
                                                global_category:
                                                    event.target.value,
                                                global_id: "0",
                                            })
                                        }
                                    >
                                        {(data.categories || []).map(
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
                                <div className="gf-field gf-field-grow">
                                    <label htmlFor="gf-link-master">
                                        Master Finishing
                                    </label>
                                    <select
                                        id="gf-link-master"
                                        value={globalId || 0}
                                        onChange={(event) =>
                                            updateQuery({
                                                global_id: event.target.value,
                                            })
                                        }
                                    >
                                        <option value="0">
                                            Pilih finishing
                                        </option>
                                        {(data.options || []).map((item) => (
                                            <option
                                                key={item.id}
                                                value={item.id}
                                            >
                                                {item.name} (
                                                {unitLabel(item.unit_type)})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="gf-field">
                                    <label htmlFor="gf-link-store">Toko</label>
                                    <select
                                        id="gf-link-store"
                                        value={storeId}
                                        onChange={(event) =>
                                            updateQuery({
                                                store_id: event.target.value,
                                                finishing_id: "0",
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
                                <div className="gf-field gf-field-grow">
                                    <label htmlFor="gf-link-local">
                                        Finishing Lokal
                                    </label>
                                    <select
                                        id="gf-link-local"
                                        value={localId}
                                        onChange={(event) =>
                                            updateQuery({
                                                finishing_id:
                                                    event.target.value,
                                            })
                                        }
                                    >
                                        <option value="0">
                                            Pilih finishing lokal
                                        </option>
                                        {(data.locals || []).map((item) => (
                                            <option
                                                key={item.finishing_id}
                                                value={item.finishing_id}
                                            >
                                                {item.name} (
                                                {unitLabel(item.unit_type)}) —{" "}
                                                {
                                                    connectionLabel[
                                                        item.global_status
                                                    ]
                                                }
                                                {item.global_name
                                                    ? `: ${item.global_name}`
                                                    : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </section>
                            <section className="gf-card gf-link-summary">
                                <div className="gf-link-counts">
                                    <strong>
                                        {data.linkedCount} dari{" "}
                                        {data.localCount}
                                    </strong>
                                    <span>finishing toko terhubung</span>
                                    <strong>
                                        {data.localCount - data.linkedCount}
                                    </strong>
                                    <span>finishing belum terhubung</span>
                                </div>
                                {local ? (
                                    <div className="gf-selected-local">
                                        <p>
                                            Finishing lokal:{" "}
                                            <strong>{local.name}</strong>
                                        </p>
                                        <p>
                                            Status:{" "}
                                            <strong
                                                className={
                                                    local.global_status ===
                                                    "linked"
                                                        ? "gf-connected"
                                                        : "gf-unconnected"
                                                }
                                            >
                                                {
                                                    connectionLabel[
                                                        local.global_status
                                                    ]
                                                }
                                            </strong>
                                            {local.global_name ? (
                                                <>
                                                    {" "}
                                                    · Master:{" "}
                                                    <strong>
                                                        {local.global_name}
                                                    </strong>
                                                </>
                                            ) : null}
                                        </p>
                                        {selected ? (
                                            <div className="gf-row-actions">
                                                <Button
                                                    onClick={() =>
                                                        setModal("link")
                                                    }
                                                >
                                                    <Icon
                                                        name="link"
                                                        size={14}
                                                    />
                                                    Atur Hubungan
                                                </Button>
                                                {Number(
                                                    local.global_finishing_id,
                                                ) ? (
                                                    <Button
                                                        variant="danger"
                                                        onClick={() =>
                                                            setModal("unlink")
                                                        }
                                                    >
                                                        Lepaskan Hubungan
                                                    </Button>
                                                ) : null}
                                            </div>
                                        ) : (
                                            <p>
                                                Pilih master finishing tujuan di
                                                atas.
                                            </p>
                                        )}
                                    </div>
                                ) : null}
                            </section>
                            <div className="gf-toolbar">
                                <Button
                                    variant="info"
                                    onClick={() => setModal("match")}
                                >
                                    <Icon name="link" size={14} />
                                    Hubungkan Nama yang Sama
                                </Button>
                            </div>
                        </>
                    )}
                </>
            ) : null}

            {modal === "master" ? (
                <Modal
                    title={
                        masterId === "0"
                            ? "Tambah Master Finishing"
                            : "Edit Master Finishing"
                    }
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gf-form"
                        onSubmit={masterForm.handleSubmit(saveMaster)}
                    >
                        <div className="gf-form-grid">
                            <div className="gf-field gf-field-grow">
                                <label htmlFor="gf-name">Nama finishing</label>
                                <input
                                    id="gf-name"
                                    maxLength="255"
                                    {...masterForm.register("name", {
                                        required: true,
                                    })}
                                />
                            </div>
                            <div className="gf-field">
                                <label htmlFor="gf-master-category">
                                    Kategori
                                </label>
                                <input
                                    id="gf-master-category"
                                    maxLength="255"
                                    {...masterForm.register("category")}
                                />
                            </div>
                            <div className="gf-field">
                                <label htmlFor="gf-unit">Satuan</label>
                                <select
                                    id="gf-unit"
                                    {...masterForm.register("unit_type")}
                                >
                                    {units.map((unit) => (
                                        <option key={unit}>{unit}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="gf-field">
                                <label htmlFor="gf-track">Kelola stok</label>
                                <select
                                    id="gf-track"
                                    {...masterForm.register("track_stock")}
                                >
                                    <option value="1">Stok terbatas</option>
                                    <option value="0">Tanpa batas</option>
                                </select>
                            </div>
                        </div>
                        {masterId !== "0" ? (
                            <fieldset className="gf-scope-fieldset">
                                <legend>Terapkan perubahan</legend>
                                <label>
                                    <input
                                        type="radio"
                                        value="global"
                                        {...masterForm.register("save_scope")}
                                    />{" "}
                                    Ubah master finishing saja
                                </label>
                                <label>
                                    <input
                                        type="radio"
                                        value="linked"
                                        {...masterForm.register("save_scope")}
                                    />{" "}
                                    Ubah juga finishing yang terhubung
                                </label>
                                {saveScope === "linked" ? (
                                    <div className="gf-linked-fields">
                                        <p>
                                            {data.catalogSummary?.[masterId]
                                                ?.finishings || 0}{" "}
                                            finishing di{" "}
                                            {data.catalogSummary?.[masterId]
                                                ?.stores || 0}{" "}
                                            cabang terhubung. Pilih data yang
                                            akan disalin:
                                        </p>
                                        <div>
                                            {[
                                                ["name", "Nama"],
                                                ["category", "Kategori"],
                                                ["unit_type", "Satuan"],
                                                ["track_stock", "Kelola stok"],
                                            ].map(([field, label]) => (
                                                <label key={field}>
                                                    <input
                                                        type="checkbox"
                                                        checked={linkedFields.includes(
                                                            field,
                                                        )}
                                                        onChange={() =>
                                                            toggleLinkedField(
                                                                field,
                                                            )
                                                        }
                                                    />{" "}
                                                    {label}
                                                </label>
                                            ))}
                                        </div>
                                        <p className="gf-help">
                                            Kategori cabang yang belum ada akan
                                            dibuat. Jumlah stok tiap cabang
                                            tetap.
                                        </p>
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={linkedFields.includes(
                                                    "price",
                                                )}
                                                onChange={() =>
                                                    toggleLinkedField("price")
                                                }
                                            />{" "}
                                            Harga jual
                                        </label>
                                        {linkedFields.includes("price") ? (
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                {...masterForm.register(
                                                    "linked_price",
                                                    { required: true },
                                                )}
                                                placeholder="Harga jual semua finishing terhubung"
                                            />
                                        ) : null}
                                    </div>
                                ) : null}
                            </fieldset>
                        ) : null}
                        <div className="gf-form-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                <Icon name="save" size={14} />
                                Simpan Data Finishing
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {modal === "prices" && selected ? (
                <Modal
                    title="Tarif Maklun & Kegagalan"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gf-form"
                        onSubmit={pricesForm.handleSubmit(savePrices)}
                    >
                        <p>
                            <strong>{selected.name}</strong>
                            <span className="gf-muted">
                                {Number(
                                    data.catalogSummary?.[selected.id]
                                        ?.finishings || 0,
                                )}{" "}
                                finishing ·{" "}
                                {Number(
                                    data.catalogSummary?.[selected.id]
                                        ?.stores || 0,
                                )}{" "}
                                cabang terhubung
                            </span>
                        </p>
                        <div className="gf-field">
                            <label htmlFor="gf-maklun">
                                Maklun per {unitLabel(selected.unit_type)}
                            </label>
                            <input
                                id="gf-maklun"
                                type="number"
                                min="0"
                                step="0.01"
                                {...pricesForm.register("maklun_price", {
                                    required: true,
                                })}
                            />
                        </div>
                        <div className="gf-field">
                            <label htmlFor="gf-failed">
                                Kegagalan per {unitLabel(selected.unit_type)}
                            </label>
                            <input
                                id="gf-failed"
                                type="number"
                                min="0"
                                step="0.01"
                                {...pricesForm.register("failed_price", {
                                    required: true,
                                })}
                            />
                        </div>
                        <div className="gf-form-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan Harga
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {modal === "link" && selected && local ? (
                <Modal
                    title="Atur Hubungan Finishing"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gf-form"
                        onSubmit={linkForm.handleSubmit(saveLink)}
                    >
                        <p>
                            Hubungkan <strong>{local.name}</strong> ke{" "}
                            <strong>{selected.name}</strong> (
                            {unitLabel(selected.unit_type)}).
                        </p>
                        <p className="gf-muted">
                            Satuan lokal dan master harus sama.
                        </p>
                        <div className="gf-form-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={saving}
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

            {modal === "unlink" && local ? (
                <Modal
                    title="Lepaskan Hubungan Finishing"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="gf-form">
                        <p>
                            Lepaskan hubungan finishing{" "}
                            <strong>{local.name}</strong> dari master global?
                        </p>
                        <div className="gf-form-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={saving}
                                onClick={() =>
                                    submit(
                                        "link",
                                        {
                                            global_id: 0,
                                            store_id: storeId,
                                            finishing_id: localId,
                                        },
                                        "Hubungan finishing dilepaskan.",
                                    )
                                }
                            >
                                Lepaskan Hubungan
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}

            {modal === "match" ? (
                <Modal
                    title="Hubungkan Nama yang Sama"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="gf-form">
                        <p>
                            Finishing yang belum terhubung dicocokkan
                            berdasarkan nama, satuan, dan kategori. Hubungan
                            yang sudah ada dipertahankan.
                        </p>
                        <label className="gf-check">
                            <input
                                type="checkbox"
                                checked={allStores}
                                onChange={(event) =>
                                    setAllStores(event.target.checked)
                                }
                            />{" "}
                            Terapkan ke semua cabang
                        </label>
                        <div className="gf-form-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                loading={saving}
                                onClick={() =>
                                    submit(
                                        "match",
                                        {
                                            store_id: storeId,
                                            all_stores: allStores ? "1" : "0",
                                        },
                                        "Pencocokan finishing selesai.",
                                    )
                                }
                            >
                                Hubungkan
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
