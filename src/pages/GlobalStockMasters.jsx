import ActionGroup from "../components/ActionGroup/ActionGroup";
import FilterBar from "../components/FilterBar/FilterBar";
import { formatRupiah as money } from "../utils/formatRupiah";
import FormActions from "../components/FormActions/FormActions";
import Input from "../components/Input/Input";
import Select from "../components/Select/Select";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../api/axios";
import Button from "../components/Button/Button";
import Alert from "../components/Alert/Alert";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./GlobalStockMasters.css";

const commonUnits = ["PCS", "ROLL", "RIM", "PAK", "BOX", "DUS", "BOTOL"];
const fold = (value) =>
    String(value || "")
        .trim()
        .toUpperCase();
const labelItem = (item) =>
    `${item.name}${item.variant ? ` (${item.variant})` : ""} / ${item.unit_type}`;

export default function GlobalStockMasters() {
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
            category_id: "",
            name: "",
            variant: "",
            unit_type: "PCS",
            price: "0",
            save_scope: "global",
            linked_fields: [],
        },
    });
    const categoryForm = useForm({ defaultValues: { id: "0", name: "" } });
    const linkForm = useForm({
        defaultValues: { local_id: "", master_id: "" },
    });
    const provideForm = useForm({ defaultValues: { master_id: "" } });
    const searchForm = useForm({
        defaultValues: { search: params.get("search") || "" },
    });
    const masterId = useWatch({ control: masterForm.control, name: "id" });
    const saveScope = useWatch({
        control: masterForm.control,
        name: "save_scope",
    });
    const linkedFields =
        useWatch({ control: masterForm.control, name: "linked_fields" }) || [];
    const selectedLocalId = linkForm.watch("local_id");
    const linkTarget = linkForm.watch("master_id");
    const provideMasterId = provideForm.watch("master_id");
    const [action, setAction] = useState({
        command: "",
        id: "",
        master_id: "",
        provide_scope: "variant",
        title: "",
        item: null,
    });
    const [targetScope, setTargetScope] = useState("all");
    const [targetStoreIds, setTargetStoreIds] = useState([]);
    const [showStoresFor, setShowStoresFor] = useState(null);

    const query = params.toString();
    const tab = params.get("tab") === "links" ? "links" : "master";
    const storeId = params.get("store_id") || data?.store || "";
    const categoryId = Number(params.get("category_id") || 0);
    const search = params.get("search") || "";

    async function reload() {
        setLoading(true);
        setError("");
        try {
            const result = await api.get(
                `/global-stock-masters${query ? `?${query}` : ""}`,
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
    }, [query]);

    useEffect(() => {
        if (!data?.ready) return;
        const localId = Number(params.get("local_id") || 0);
        const masterId = Number(params.get("id") || 0);
        if (tab === "links" && localId) {
            const item = data.localItems?.find(
                (row) => Number(row.id) === localId,
            );
            if (item) {
                openLink(item);
                updateQuery({ local_id: "0" });
            }
        } else if (tab === "master" && masterId) {
            const item = data.items?.find((row) => Number(row.id) === masterId);
            if (item) {
                openMaster(item);
                updateQuery({ id: "0" });
            }
        } else if (tab === "master" && params.get("create") === "1") {
            openMaster();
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
        updateQuery({ tab: nextTab, id: "0", local_id: "0" });
        setModal("");
    }

    function toggleLinkedField(field) {
        masterForm.setValue(
            "linked_fields",
            linkedFields.includes(field)
                ? linkedFields.filter((item) => item !== field)
                : [...linkedFields, field],
        );
    }

    function openMaster(item = null) {
        masterForm.reset({
            id: String(item?.id || 0),
            category_id: String(item?.category_id || categoryId || ""),
            name: item?.name || "",
            variant: item?.variant || "",
            unit_type: item?.unit_type || "PCS",
            price: String(item?.price ?? 0),
            save_scope: "global",
            linked_fields: [],
        });
        setModal("master");
    }

    function openLink(local = null) {
        const row = local || data?.local;
        linkForm.reset({
            local_id: String(row?.id || ""),
            master_id: String(row?.global_stock_master_id || 0),
        });
        setModal("link");
    }

    function openAction(command, item = null, scope = "variant") {
        const title =
            command === "delete"
                ? "Hapus Barang Master"
                : command === "auto_link"
                  ? "Hubungkan Nama Sama Semua Cabang"
                  : scope === "category"
                    ? "Tambahkan Semua Barang Kategori ke Cabang"
                    : scope === "product"
                      ? "Tambah Semua Varian ke Cabang"
                      : "Tambah Barang ke Cabang";
        setAction({
            command,
            id: String(item?.id || ""),
            master_id: String(item?.id || ""),
            provide_scope: scope,
            title,
            item,
        });
        setTargetScope("all");
        setTargetStoreIds([]);
        setModal("action");
    }

    async function submit(command, body, successText) {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const payload = { command, ...body };
            let result;
            if (command === "delete")
                result = await api.delete(
                    `/global-stock-masters/${body.id}`,
                    payload,
                );
            else if (command === "item" && Number(body.id) > 0)
                result = await api.put(
                    `/global-stock-masters/${body.id}`,
                    payload,
                );
            else if (command === "category" && body.delete === "1")
                result = await api.delete(
                    `/global-stock-master-categories/${body.id}`,
                    payload,
                );
            else if (command === "category" && Number(body.id) > 0)
                result = await api.put(
                    `/global-stock-master-categories/${body.id}`,
                    payload,
                );
            else result = await api.post("/global-stock-masters", payload);
            setModal("");
            const counts = result?.counts
                ? Object.entries(result.counts)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(", ")
                : result?.linked != null
                  ? `Terhubung: ${result.linked}; perlu diperiksa: ${result.ambiguous || 0}.`
                  : "";
            const details = [counts, result?.issues?.join(" ")]
                .filter(Boolean)
                .join(" ");
            setMessage(details || successText);
            await reload();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    function saveMaster(values) {
        submit("item", values, "Barang master berhasil disimpan.");
    }

    function saveCategory(values) {
        submit("category", values, "Kategori master berhasil disimpan.");
    }

    function deleteCategory(category) {
        categoryForm.reset({ id: String(category.id), name: category.name });
        setModal("delete-category");
    }

    function saveLink(values) {
        const local = (data?.localItems || []).find(
            (item) => String(item.id) === selectedLocalId,
        );
        submit(
            "link",
            {
                store_id: storeId,
                local_id: values.local_id,
                master_id: values.master_id,
                expected_master_id: local?.global_stock_master_id || 0,
            },
            "Hubungan barang cabang berhasil disimpan.",
        );
    }

    function runAction() {
        if (action.command === "auto_link") {
            submit("auto_link", {}, "Pencocokan nama barang selesai.");
            return;
        }
        if (action.command === "delete") {
            submit(
                "delete",
                { id: action.id },
                "Barang master berhasil dihapus.",
            );
            return;
        }
        submit(
            "provide_all",
            {
                master_id: action.master_id,
                provide_scope: action.provide_scope,
                ...(targetScope === "selected"
                    ? { target_store_ids: targetStoreIds }
                    : {}),
            },
            "Penambahan barang ke cabang selesai.",
        );
    }

    const masterById = Object.fromEntries(
        (data?.items || []).map((item) => [String(item.id), item]),
    );
    const categoryById = Object.fromEntries(
        (data?.categories || []).map((category) => [
            String(category.id),
            category,
        ]),
    );
    const occupiedMasters = new Set(
        (data?.localItems || [])
            .map((local) => String(local.global_stock_master_id || ""))
            .filter(Boolean),
    );
    const local = (data?.localItems || []).find(
        (item) => String(item.id) === selectedLocalId,
    );
    const occupiedInStore = new Set(
        (data?.localItems || [])
            .filter(
                (item) =>
                    String(item.id) !== selectedLocalId &&
                    item.global_stock_master_id,
            )
            .map((item) => String(item.global_stock_master_id)),
    );
    const allUnits = [
        ...new Set([
            ...commonUnits,
            ...(data?.items || []).map((item) => item.unit_type),
        ]),
    ];

    return (
        <div className="global-stock-masters-page">
            <PageHeader
                title="Master Stok Opname"
                description="Daftar barang acuan untuk menghubungkan stok opname antar cabang."
                actions={
                    <Link
                        className="button button-secondary"
                        to="/global-stocks"
                    >
                        Stok Opname
                    </Link>
                }
            />
            {message ? <Alert type="success">{message}</Alert> : null}
            {error ? <Alert type="error">{error}</Alert> : null}
            {loading && !data ? (
                <p className="page-loading">Memuat master stok opname...</p>
            ) : null}
            {data && !data.ready ? (
                <section className="gsm-card gsm-warning">
                    Skema Master Stok Opname belum tersedia. Periksa konfigurasi
                    database.
                </section>
            ) : null}
            {data?.ready ? (
                <>
                    <div className="gsm-tabs">
                        <Button
                            variant={tab === "master" ? "primary" : "secondary"}
                            onClick={() => switchTab("master")}
                        >
                            Daftar Barang
                        </Button>
                        <Button
                            variant={tab === "links" ? "primary" : "secondary"}
                            onClick={() => switchTab("links")}
                        >
                            Hubungkan Barang Cabang
                        </Button>
                    </div>
                    <FilterBar
                        as="form"
                        className="gsm-filter"
                        onSubmit={searchForm.handleSubmit(({ search: value }) =>
                            updateQuery({ search: value }),
                        )}
                        variant="card"
                    >
                        {tab === "links" ? (
                            <div className="gsm-field">
                                <label htmlFor="gsm-store">Toko</label>
                                <Select
                                    id="gsm-store"
                                    value={storeId}
                                    onChange={(event) =>
                                        updateQuery({
                                            store_id: event.target.value,
                                            local_id: "0",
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
                                </Select>
                            </div>
                        ) : null}
                        <div className="gsm-field">
                            <label htmlFor="gsm-search">Cari Barang</label>
                            <Input
                                id="gsm-search"
                                {...searchForm.register("search")}
                                defaultValue={search}
                                onChange={(event) => {
                                    searchForm.setValue(
                                        "search",
                                        event.target.value,
                                    );
                                    updateQuery({ search: event.target.value });
                                }}
                                placeholder="Cari nama, varian, satuan..."
                            />
                        </div>
                        <Button type="submit">
                            <Icon name="search" size={14} />
                            Tampilkan
                        </Button>
                    </FilterBar>
                    <div className="gsm-toolbar">
                        {tab === "master" ? (
                            <>
                                <Button onClick={() => openMaster()}>
                                    <Icon name="plus" size={14} />
                                    Tambah Barang
                                </Button>
                                <Button
                                    variant="info"
                                    onClick={() => setModal("categories")}
                                >
                                    Kelola Kategori
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button onClick={() => openLink()}>
                                    <Icon name="link" size={14} />
                                    Atur Hubungan
                                </Button>
                                <Button
                                    variant="success"
                                    onClick={() => {
                                        provideForm.reset({ master_id: "" });
                                        setModal("provide");
                                    }}
                                >
                                    Tambah Barang ke Toko Ini
                                </Button>
                            </>
                        )}
                        <Button
                            variant="info"
                            onClick={() => openAction("auto_link")}
                        >
                            <Icon name="link" size={14} />
                            Hubungkan Nama Sama Semua Cabang
                        </Button>
                    </div>

                    <nav
                        className="gsm-category-tabs"
                        aria-label="Kategori master stok opname"
                    >
                        <Button
                            size="small"
                            type="button"
                            variant={!categoryId ? "primary" : "secondary"}
                            onClick={() => updateQuery({ category_id: "0" })}
                        >
                            Semua kategori
                        </Button>
                        {(data.categories || []).map((category) => (
                            <Button
                                size="small"
                                type="button"
                                key={category.id}
                                variant={
                                    Number(category.id) === categoryId
                                        ? "primary"
                                        : "secondary"
                                }
                                onClick={() =>
                                    updateQuery({
                                        category_id: String(category.id),
                                    })
                                }
                            >
                                {category.name}
                            </Button>
                        ))}
                    </nav>

                    {tab === "master" ? (
                        <>
                            {Object.entries(data.groups || {}).map(
                                ([id, group]) => (
                                    <section
                                        className="gsm-card gsm-category-section"
                                        key={id}
                                    >
                                        <header>
                                            <h2>{group.name}</h2>
                                            <Button
                                                onClick={() =>
                                                    openAction(
                                                        "provide_all",
                                                        group.products?.[0]
                                                            ?.rows?.[0],
                                                        "category",
                                                    )
                                                }
                                                disabled={
                                                    !group.products?.[0]
                                                        ?.rows?.[0]
                                                }
                                            >
                                                Tambahkan Semua Barang Kategori
                                                ke Cabang
                                            </Button>
                                        </header>
                                        <div className="gsm-table-scroll">
                                            <table className="gsm-table">
                                                <thead>
                                                    <tr>
                                                        <th>Nama</th>
                                                        <th>Varian</th>
                                                        <th>Satuan</th>
                                                        <th>Harga Acuan</th>
                                                        <th>
                                                            Cabang Terhubung
                                                        </th>
                                                        <th>Aksi</th>
                                                    </tr>
                                                </thead>
                                                {group.products?.map(
                                                    (product) => (
                                                        <tbody
                                                            key={product.name}
                                                        >
                                                            {product.rows.map(
                                                                (
                                                                    item,
                                                                    index,
                                                                ) => (
                                                                    <tr
                                                                        key={
                                                                            item.id
                                                                        }
                                                                    >
                                                                        {index ===
                                                                        0 ? (
                                                                            <th
                                                                                className="gsm-product-name"
                                                                                rowSpan={
                                                                                    product
                                                                                        .rows
                                                                                        .length
                                                                                }
                                                                            >
                                                                                {
                                                                                    product.name
                                                                                }
                                                                                {product
                                                                                    .rows
                                                                                    .length >
                                                                                1 ? (
                                                                                    <Button
                                                                                        onClick={() =>
                                                                                            openAction(
                                                                                                "provide_all",
                                                                                                item,
                                                                                                "product",
                                                                                            )
                                                                                        }
                                                                                    >
                                                                                        Tambah
                                                                                        Semua
                                                                                        Varian
                                                                                        ke
                                                                                        Cabang
                                                                                    </Button>
                                                                                ) : null}
                                                                            </th>
                                                                        ) : null}
                                                                        <td>
                                                                            {item.variant ||
                                                                                "-"}
                                                                            {product
                                                                                .rows
                                                                                .length >
                                                                            1 ? (
                                                                                <small>
                                                                                    {" "}
                                                                                    #
                                                                                    {
                                                                                        item.id
                                                                                    }
                                                                                </small>
                                                                            ) : null}
                                                                        </td>
                                                                        <td>
                                                                            {
                                                                                item.unit_type
                                                                            }
                                                                        </td>
                                                                        <td>
                                                                            {money(
                                                                                item.price,
                                                                            )}
                                                                        </td>
                                                                        <td>
                                                                            <Button
                                                                                variant={
                                                                                    Number(
                                                                                        item.linked_count,
                                                                                    )
                                                                                        ? "secondary"
                                                                                        : "secondary"
                                                                                }
                                                                                disabled={
                                                                                    !Number(
                                                                                        item.linked_count,
                                                                                    )
                                                                                }
                                                                                onClick={() =>
                                                                                    setShowStoresFor(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                            >
                                                                                {Number(
                                                                                    item.linked_count,
                                                                                )}{" "}
                                                                                cabang
                                                                            </Button>
                                                                        </td>
                                                                        <td>
                                                                            <ActionGroup minWidth="275px" gap="compact">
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
                                                                                            13
                                                                                        }
                                                                                    />
                                                                                    Edit
                                                                                </Button>
                                                                                <Button
                                                                                    variant="danger"
                                                                                    disabled={
                                                                                        Number(
                                                                                            item.linked_count,
                                                                                        ) >
                                                                                        0
                                                                                    }
                                                                                    title={
                                                                                        Number(
                                                                                            item.linked_count,
                                                                                        )
                                                                                            ? "Masih terhubung dengan barang cabang"
                                                                                            : ""
                                                                                    }
                                                                                    onClick={() =>
                                                                                        openAction(
                                                                                            "delete",
                                                                                            item,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Hapus
                                                                                </Button>
                                                                                <Button
                                                                                    onClick={() =>
                                                                                        openAction(
                                                                                            "provide_all",
                                                                                            item,
                                                                                            "variant",
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Tambah
                                                                                    ke
                                                                                    Semua
                                                                                    Cabang
                                                                                </Button>
                                                                            </ActionGroup>
                                                                        </td>
                                                                    </tr>
                                                                ),
                                                            )}
                                                        </tbody>
                                                    ),
                                                )}
                                            </table>
                                        </div>
                                    </section>
                                ),
                            )}
                            {!Object.keys(data.groups || {}).length ? (
                                <section className="gsm-card gsm-empty">
                                    Belum ada barang master yang sesuai.
                                </section>
                            ) : null}
                        </>
                    ) : (
                        <>
                            {Object.entries(data.localGroups || {}).map(
                                ([id, group]) => (
                                    <section
                                        className="gsm-card gsm-category-section"
                                        key={id}
                                    >
                                        <header>
                                            <h2>{group.name}</h2>
                                        </header>
                                        <div className="gsm-table-scroll">
                                            <table className="gsm-table">
                                                <thead>
                                                    <tr>
                                                        <th>Nama</th>
                                                        <th>Varian</th>
                                                        <th>Satuan</th>
                                                        <th>
                                                            Master Stok Opname
                                                        </th>
                                                        <th>Aksi</th>
                                                    </tr>
                                                </thead>
                                                {group.products?.map(
                                                    (product) => (
                                                        <tbody
                                                            key={product.name}
                                                        >
                                                            {product.rows.map(
                                                                (
                                                                    item,
                                                                    index,
                                                                ) => (
                                                                    <tr
                                                                        key={
                                                                            item.id
                                                                        }
                                                                    >
                                                                        {index ===
                                                                        0 ? (
                                                                            <th
                                                                                className="gsm-product-name"
                                                                                rowSpan={
                                                                                    product
                                                                                        .rows
                                                                                        .length
                                                                                }
                                                                            >
                                                                                {
                                                                                    product.name
                                                                                }
                                                                            </th>
                                                                        ) : null}
                                                                        <td>
                                                                            {item.variant ||
                                                                                "-"}{" "}
                                                                            <small>
                                                                                #
                                                                                {
                                                                                    item.id
                                                                                }
                                                                            </small>
                                                                        </td>
                                                                        <td>
                                                                            {
                                                                                item.unit_type
                                                                            }
                                                                        </td>
                                                                        <td>
                                                                            {masterById[
                                                                                String(
                                                                                    item.global_stock_master_id,
                                                                                )
                                                                            ]
                                                                                ? labelItem(
                                                                                      masterById[
                                                                                          String(
                                                                                              item.global_stock_master_id,
                                                                                          )
                                                                                      ],
                                                                                  )
                                                                                : "Belum terhubung"}
                                                                        </td>
                                                                        <td>
                                                                            <Button
                                                                                onClick={() =>
                                                                                    openLink(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <Icon
                                                                                    name="link"
                                                                                    size={
                                                                                        13
                                                                                    }
                                                                                />
                                                                                Atur
                                                                                Hubungan
                                                                            </Button>
                                                                        </td>
                                                                    </tr>
                                                                ),
                                                            )}
                                                        </tbody>
                                                    ),
                                                )}
                                            </table>
                                        </div>
                                    </section>
                                ),
                            )}
                            {!Object.keys(data.localGroups || {}).length ? (
                                <section className="gsm-card gsm-empty">
                                    Tidak ada barang yang sesuai.
                                </section>
                            ) : null}
                        </>
                    )}
                </>
            ) : null}

            {modal === "master" ? (
                <Modal
                    title={
                        masterId === "0"
                            ? "Tambah Barang Master"
                            : "Edit Barang Master"
                    }
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gsm-form"
                        onSubmit={masterForm.handleSubmit(saveMaster)}
                    >
                        <div className="gsm-field">
                            <label htmlFor="gsm-master-category">
                                Kategori
                            </label>
                            <Select
                                id="gsm-master-category"
                                {...masterForm.register("category_id", {
                                    required: true,
                                })}
                            >
                                <option value="">Pilih kategori</option>
                                {(data.categories || []).map((category) => (
                                    <option
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                    </option>
                                ))}
                            </Select>
                        </div>
                        <div className="gsm-field">
                            <label htmlFor="gsm-master-name">Nama</label>
                            <Input
                                id="gsm-master-name"
                                maxLength="255"
                                {...masterForm.register("name", {
                                    required: true,
                                })}
                            />
                        </div>
                        <div className="gsm-field">
                            <label htmlFor="gsm-master-variant">Varian</label>
                            <Input
                                id="gsm-master-variant"
                                maxLength="255"
                                {...masterForm.register("variant")}
                            />
                        </div>
                        <div className="gsm-field">
                            <label htmlFor="gsm-master-unit">Satuan</label>
                            <Select
                                id="gsm-master-unit"
                                {...masterForm.register("unit_type")}
                            >
                                {allUnits.map((unit) => (
                                    <option key={unit}>{unit}</option>
                                ))}
                            </Select>
                        </div>
                        <div className="gsm-field">
                            <label htmlFor="gsm-master-price">
                                Harga Acuan
                            </label>
                            <Input
                                id="gsm-master-price"
                                type="number"
                                min="0"
                                step="0.01"
                                {...masterForm.register("price", {
                                    required: true,
                                })}
                            />
                        </div>
                        {masterId !== "0" ? (
                            <fieldset className="gsm-scope">
                                <legend>Penerapan perubahan</legend>
                                <label>
                                    <Input
                                        type="radio"
                                        value="global"
                                        {...masterForm.register("save_scope")}
                                    />{" "}
                                    Ubah barang master ini saja
                                </label>
                                <label>
                                    <Input
                                        type="radio"
                                        value="linked"
                                        {...masterForm.register("save_scope")}
                                    />{" "}
                                    Ubah juga barang cabang yang terhubung
                                </label>
                                {saveScope === "linked" ? (
                                    <div className="gsm-linked-fields">
                                        <p>
                                            Pilih kolom yang diterapkan ke
                                            barang atau varian cabang terhubung.
                                        </p>
                                        {[
                                            ["name", "Nama"],
                                            ["variant", "Varian"],
                                            ["category", "Kategori"],
                                            ["unit_type", "Satuan"],
                                            ["price", "Harga acuan"],
                                        ].map(([field, title]) => (
                                            <label key={field}>
                                                <Input
                                                    type="checkbox"
                                                    checked={linkedFields.includes(
                                                        field,
                                                    )}
                                                    onChange={() =>
                                                        toggleLinkedField(field)
                                                    }
                                                />{" "}
                                                {title}
                                            </label>
                                        ))}
                                    </div>
                                ) : null}
                            </fieldset>
                        ) : null}
                        <FormActions fullRow separated>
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
                                Simpan Barang Master
                            </Button>
                        </FormActions>
                    </form>
                </Modal>
            ) : null}

            {modal === "categories" ? (
                <Modal
                    title="Kelola Kategori Master"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="gsm-form">
                        <form
                            className="gsm-category-create"
                            onSubmit={categoryForm.handleSubmit((values) =>
                                submit(
                                    "category",
                                    { id: "0", name: values.name },
                                    "Kategori master berhasil ditambahkan.",
                                ),
                            )}
                        >
                            <div className="gsm-field">
                                <label htmlFor="gsm-new-category">
                                    Nama Kategori Baru
                                </label>
                                <Input
                                    id="gsm-new-category"
                                    {...categoryForm.register("name", {
                                        required: true,
                                    })}
                                />
                            </div>
                            <Button type="submit" loading={saving}>
                                Tambah Kategori
                            </Button>
                        </form>
                        <div className="gsm-category-list">
                            {(data.categories || []).map((category) => (
                                <div key={category.id}>
                                    <span>{category.name}</span>
                                    <div>
                                        <Button
                                            variant="info"
                                            onClick={() => {
                                                categoryForm.reset({
                                                    id: String(category.id),
                                                    name: category.name,
                                                });
                                                setModal("edit-category");
                                            }}
                                        >
                                            Edit
                                        </Button>
                                        <Button
                                            variant="danger"
                                            onClick={() =>
                                                deleteCategory(category)
                                            }
                                        >
                                            Hapus
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </Modal>
            ) : null}

            {modal === "edit-category" ? (
                <Modal
                    title="Edit Kategori Master"
                    onClose={() => setModal("categories")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gsm-form"
                        onSubmit={categoryForm.handleSubmit(saveCategory)}
                    >
                        <div className="gsm-field">
                            <label htmlFor="gsm-edit-category">
                                Nama Kategori
                            </label>
                            <Input
                                id="gsm-edit-category"
                                {...categoryForm.register("name", {
                                    required: true,
                                })}
                            />
                        </div>
                        <FormActions fullRow separated>
                            <Button
                                variant="secondary"
                                onClick={() => setModal("categories")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                            >
                                Simpan
                            </Button>
                        </FormActions>
                    </form>
                </Modal>
            ) : null}

            {modal === "delete-category" ? (
                <Modal
                    title="Hapus Kategori Master"
                    onClose={() => setModal("categories")}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="gsm-form">
                        <p>
                            Hapus kategori “{categoryForm.getValues("name")}”
                            beserta barang master di dalamnya? Hubungan barang
                            cabang akan dilepas.
                        </p>
                        <FormActions fullRow separated>
                            <Button
                                variant="secondary"
                                onClick={() => setModal("categories")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={saving}
                                onClick={() =>
                                    submit(
                                        "category",
                                        {
                                            id: categoryForm.getValues("id"),
                                            delete: "1",
                                        },
                                        "Kategori master berhasil dihapus.",
                                    )
                                }
                            >
                                Hapus Kategori
                            </Button>
                        </FormActions>
                    </div>
                </Modal>
            ) : null}

            {modal === "link" ? (
                <Modal
                    title="Atur Hubungan Barang Cabang"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gsm-form"
                        onSubmit={linkForm.handleSubmit(saveLink)}
                    >
                        <div className="gsm-field">
                            <label htmlFor="gsm-local-item">
                                Barang Cabang
                            </label>
                            <Select
                                id="gsm-local-item"
                                {...linkForm.register("local_id", {
                                    required: true,
                                })}
                                onChange={(event) => {
                                    const row = (data.localItems || []).find(
                                        (item) =>
                                            String(item.id) ===
                                            event.target.value,
                                    );
                                    linkForm.setValue(
                                        "local_id",
                                        event.target.value,
                                    );
                                    linkForm.setValue(
                                        "master_id",
                                        String(
                                            row?.global_stock_master_id || 0,
                                        ),
                                    );
                                }}
                            >
                                <option value="">Pilih barang cabang</option>
                                {(data.localItems || []).map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.category_name} / {labelItem(item)}{" "}
                                        (#{item.id})
                                    </option>
                                ))}
                            </Select>
                        </div>
                        <div className="gsm-field">
                            <label htmlFor="gsm-link-target">
                                Barang Master
                            </label>
                            <Select
                                id="gsm-link-target"
                                {...linkForm.register("master_id", {
                                    required: true,
                                })}
                                disabled={!local}
                            >
                                <option value="">Pilih barang master</option>
                                <option value="0">
                                    Belum terhubung / lepaskan hubungan
                                </option>
                                {(data.items || []).map((item) => {
                                    const conflict = occupiedInStore.has(
                                        String(item.id),
                                    );
                                    const unitConflict =
                                        fold(item.unit_type) !==
                                        fold(local?.unit_type);
                                    return (
                                        <option
                                            key={item.id}
                                            value={item.id}
                                            disabled={conflict || unitConflict}
                                        >
                                            {item.category_name} /{" "}
                                            {labelItem(item)}
                                            {conflict
                                                ? " (sudah dipakai di cabang ini)"
                                                : unitConflict
                                                  ? " (satuan berbeda)"
                                                  : ""}
                                        </option>
                                    );
                                })}
                            </Select>
                        </div>
                        <p className="gsm-help">
                            {local
                                ? "Pilih barang master dengan satuan yang sama. Jika master sudah dipakai barang lain, gabungkan barang melalui Migrasi di Stok Opname."
                                : "Pilih barang cabang terlebih dahulu."}
                        </p>
                        <FormActions fullRow separated>
                            <Button
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={saving}
                                disabled={!local || !linkTarget}
                            >
                                Simpan Hubungan
                            </Button>
                        </FormActions>
                    </form>
                </Modal>
            ) : null}

            {modal === "provide" ? (
                <Modal
                    title="Tambah Barang ke Toko Ini"
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <form
                        className="gsm-form"
                        onSubmit={provideForm.handleSubmit(({ master_id }) =>
                            submit(
                                "provide",
                                { store_id: storeId, master_id },
                                "Barang berhasil ditambahkan ke toko.",
                            ),
                        )}
                    >
                        <p>
                            Barang ditambahkan dengan stok awal 0 dan otomatis
                            terhubung ke master.
                        </p>
                        <div className="gsm-field">
                            <label htmlFor="gsm-provide-master">
                                Barang Master
                            </label>
                            <Select
                                id="gsm-provide-master"
                                {...provideForm.register("master_id", {
                                    required: true,
                                })}
                            >
                                <option value="">Pilih barang</option>
                                {(data.items || [])
                                    .filter(
                                        (item) =>
                                            !occupiedMasters.has(
                                                String(item.id),
                                            ),
                                    )
                                    .map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {item.category_name} /{" "}
                                            {labelItem(item)}
                                        </option>
                                    ))}
                            </Select>
                        </div>
                        <FormActions fullRow separated>
                            <Button
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button type="submit" loading={saving}>
                                Tambahkan ke Toko
                            </Button>
                        </FormActions>
                    </form>
                </Modal>
            ) : null}

            {modal === "action" ? (
                <Modal
                    title={action.title}
                    onClose={() => setModal("")}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="gsm-form">
                        <p>
                            <strong>
                                {action.item ? labelItem(action.item) : ""}
                            </strong>
                        </p>
                        <p>
                            {action.command === "delete"
                                ? "Hapus barang ini dari master stok opname?"
                                : action.command === "auto_link"
                                  ? "Hubungkan barang cabang yang cocok berdasarkan kategori, nama, varian, dan satuan. Barang duplikat dilewati."
                                  : "Cabang yang sudah terhubung dilewati. Barang lama yang cocok dihubungkan; barang baru dibuat dengan stok awal 0."}
                        </p>
                        {action.command === "provide_all" ? (
                            <fieldset className="gsm-scope">
                                <legend>Cabang tujuan</legend>
                                <label>
                                    <Input
                                        type="radio"
                                        name="gsm-target-scope"
                                        checked={targetScope === "all"}
                                        onChange={() => setTargetScope("all")}
                                    />{" "}
                                    Semua cabang
                                </label>
                                <label>
                                    <Input
                                        type="radio"
                                        name="gsm-target-scope"
                                        checked={targetScope === "selected"}
                                        onChange={() =>
                                            setTargetScope("selected")
                                        }
                                    />{" "}
                                    Cabang tertentu
                                </label>
                                {targetScope === "selected" ? (
                                    <div className="gsm-store-list">
                                        {(data.stores || []).map((store) => (
                                            <label key={store.store_id}>
                                                <Input
                                                    type="checkbox"
                                                    checked={targetStoreIds.includes(
                                                        String(store.store_id),
                                                    )}
                                                    onChange={(event) =>
                                                        setTargetStoreIds(
                                                            (current) =>
                                                                event.target
                                                                    .checked
                                                                    ? [
                                                                          ...current,
                                                                          String(
                                                                              store.store_id,
                                                                          ),
                                                                      ]
                                                                    : current.filter(
                                                                          (
                                                                              id,
                                                                          ) =>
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
                                    </div>
                                ) : null}
                            </fieldset>
                        ) : null}
                        <FormActions fullRow separated>
                            <Button
                                variant="secondary"
                                onClick={() => setModal("")}
                            >
                                Batal
                            </Button>
                            <Button
                                variant={
                                    action.command === "delete"
                                        ? "danger"
                                        : "primary"
                                }
                                loading={saving}
                                disabled={
                                    action.command === "provide_all" &&
                                    targetScope === "selected" &&
                                    !targetStoreIds.length
                                }
                                onClick={runAction}
                            >
                                {action.command === "delete"
                                    ? "Hapus"
                                    : action.command === "auto_link"
                                      ? "Hubungkan"
                                      : "Tambahkan"}
                            </Button>
                        </FormActions>
                    </div>
                </Modal>
            ) : null}

            {showStoresFor ? (
                <Modal
                    title="Cabang Terhubung"
                    onClose={() => setShowStoresFor(null)}
                    size="small"
                >
                    <div className="gsm-form">
                        <p>
                            <strong>{labelItem(showStoresFor)}</strong>
                        </p>
                        {showStoresFor.linked_stores?.length ? (
                            <ul className="gsm-stores-list">
                                {showStoresFor.linked_stores.map((store) => (
                                    <li key={store.store_id}>{store.name}</li>
                                ))}
                            </ul>
                        ) : (
                            <p>Belum ada cabang yang terhubung.</p>
                        )}
                        <FormActions fullRow separated>
                            <Button onClick={() => setShowStoresFor(null)}>
                                Tutup
                            </Button>
                        </FormActions>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
