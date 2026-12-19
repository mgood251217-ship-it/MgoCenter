import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./ChecklistMaster.css";

const entityTitles = {
    table: "Tabel",
    category: "Kategori",
    group: "Grup",
    item: "Item",
};
const createPaths = {
    table: "/checklist-master/table",
    category: "/checklist-master/category",
    group: "/checklist-master/group",
    item: "/checklist-master/item",
};
const updatePaths = {
    table: "/checklist-master/table",
    category: "/checklist-master/category",
    group: "/checklist-master/group",
    item: "/checklist-master/item",
};
const deletePaths = {
    table: "table",
    category: "category",
    group: "group",
    item: "item",
};

export default function ChecklistMaster() {
    const [data, setData] = useState({ tables: [], stores: [] });
    const [editor, setEditor] = useState(null);
    const [visibility, setVisibility] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const entityForm = useForm({ defaultValues: { name: "" } });
    const visibilityForm = useForm({ defaultValues: { store_ids: [] } });

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setData(await api.get("/checklist-master"));
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        loadData();
    }, [loadData]);

    function openEditor(type, node = null, parentId = null, parentType = null) {
        setError("");
        setEditor({ type, node, parentId, parentType });
        entityForm.reset({ name: node?.name || "" });
    }

    async function saveEntity(values) {
        if (!editor) return;
        setBusy(true);
        setError("");
        try {
            const { type, node, parentId, parentType } = editor;
            const path = node
                ? `${updatePaths[type]}/${node.id}/update`
                : createPaths[type];
            const body = { name: values.name.trim() };
            if (!node && parentId) body[`${parentType}_id`] = parentId;
            await api.post(path, body);
            setEditor(null);
            setMessage(
                `${entityTitles[type]} berhasil ${node ? "diperbarui" : "ditambahkan"}.`,
            );
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setBusy(false);
        }
    }

    async function removeEntity(type, node) {
        if (
            !window.confirm(
                `Hapus ${entityTitles[type].toLowerCase()} “${node.name}”? Data di dalamnya akan ikut dinonaktifkan.`,
            )
        )
            return;
        setError("");
        try {
            await api.post(
                `/checklist-master/${deletePaths[type]}/${node.id}/delete`,
                {},
            );
            setMessage(`${entityTitles[type]} berhasil dihapus.`);
            await loadData();
        } catch (cause) {
            setError(cause.message);
        }
    }

    function openVisibility(type, node) {
        setError("");
        setVisibility({ type, node });
        visibilityForm.reset({
            store_ids: (data.stores || [])
                .filter((store) => node.hidden_stores?.includes(store.id))
                .map((store) => String(store.id)),
        });
    }

    async function saveVisibility(values) {
        if (!visibility) return;
        setBusy(true);
        setError("");
        try {
            await api.post("/checklist-master/visibility", {
                entity_type: visibility.type,
                entity_id: visibility.node.id,
                store_ids: values.store_ids || [],
            });
            setVisibility(null);
            setMessage("Tampilan checklist per cabang berhasil diperbarui.");
            await loadData();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setBusy(false);
        }
    }

    function actions(
        type,
        node,
        parentId = null,
        parentType = null,
        canAdd = false,
    ) {
        const hiddenCount = node.hidden_stores?.length || 0;
        return (
            <div className="checklist-master-actions">
                <Button
                    variant="info"
                    title={
                        hiddenCount
                            ? `Disembunyikan di ${hiddenCount} cabang`
                            : "Atur Cabang"
                    }
                    aria-label="Atur cabang"
                    onClick={() => openVisibility(type, node)}
                >
                    <Icon name={hiddenCount ? "eye-slash" : "eye"} />
                </Button>
                <Button
                    variant="secondary"
                    title={`Edit ${entityTitles[type]}`}
                    aria-label={`Edit ${entityTitles[type]}`}
                    onClick={() => openEditor(type, node, parentId, parentType)}
                >
                    <Icon name="pen" />
                </Button>
                <Button
                    variant="danger"
                    title={`Hapus ${entityTitles[type]}`}
                    aria-label={`Hapus ${entityTitles[type]}`}
                    onClick={() => removeEntity(type, node)}
                >
                    <Icon name="trash" />
                </Button>
                {canAdd ? (
                    <Button
                        variant="success"
                        title={`Tambah ${entityTitles[{ table: "category", category: "group", group: "item" }[type]]}`}
                        aria-label="Tambah bagian"
                        onClick={() =>
                            openEditor(
                                {
                                    table: "category",
                                    category: "group",
                                    group: "item",
                                }[type],
                                null,
                                node.id,
                                type,
                            )
                        }
                    >
                        <Icon name="plus" />
                    </Button>
                ) : null}
            </div>
        );
    }

    return (
        <div className="checklist-master-page">
            <PageHeader
                title="Kelola Struktur Checklist"
                description="Atur tabel, kategori, grup, item, dan cabang yang menampilkannya."
                actions={
                    <Button onClick={() => openEditor("table")}>
                        <Icon name="plus" />
                        Tambah Tabel
                    </Button>
                }
            />
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}
            {error && !editor && !visibility ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            {!data.tables.length && !loading ? (
                <div className="checklist-master-empty">
                    Belum ada tabel checklist.
                </div>
            ) : null}
            {loading ? (
                <div className="checklist-master-empty">
                    Memuat struktur checklist...
                </div>
            ) : null}
            {data.tables.map((table) => (
                <section className="checklist-master-table" key={table.id}>
                    <header>
                        <h2>{table.name}</h2>
                        {actions("table", table, null, null, true)}
                    </header>
                    {table.categories.length ? (
                        table.categories.map((category) => (
                            <div
                                className="checklist-master-category"
                                key={category.id}
                            >
                                <header>
                                    <h3>{category.name}</h3>
                                    {actions(
                                        "category",
                                        category,
                                        table.id,
                                        "table",
                                        true,
                                    )}
                                </header>
                                {category.groups.map((group) => (
                                    <div
                                        className="checklist-master-group"
                                        key={group.id}
                                    >
                                        <header>
                                            <h4>{group.name}</h4>
                                            {actions(
                                                "group",
                                                group,
                                                category.id,
                                                "category",
                                                true,
                                            )}
                                        </header>
                                        {group.items.map((item) => (
                                            <div
                                                className="checklist-master-item"
                                                key={item.id}
                                            >
                                                <span>{item.name}</span>
                                                {actions(
                                                    "item",
                                                    item,
                                                    group.id,
                                                    "group",
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        ))
                    ) : (
                        <p className="checklist-master-empty-child">
                            Belum ada kategori pada tabel ini.
                        </p>
                    )}
                </section>
            ))}

            {editor ? (
                <Modal
                    title={`${editor.node ? "Edit" : "Tambah"} ${entityTitles[editor.type]}`}
                    size="small"
                    onClose={() => setEditor(null)}
                    closeDisabled={busy}
                >
                    <form
                        className="checklist-master-modal-form"
                        onSubmit={entityForm.handleSubmit(saveEntity)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <label htmlFor="checklist-entity-name">
                            Nama {entityTitles[editor.type]}
                        </label>
                        <input
                            id="checklist-entity-name"
                            autoFocus
                            maxLength="255"
                            {...entityForm.register("name", { required: true })}
                        />
                        <div className="checklist-master-modal-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={busy}
                            >
                                Simpan
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setEditor(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {visibility ? (
                <Modal
                    title="Sembunyikan di Cabang"
                    size="small"
                    onClose={() => setVisibility(null)}
                    closeDisabled={busy}
                >
                    <form
                        className="checklist-master-modal-form"
                        onSubmit={visibilityForm.handleSubmit(saveVisibility)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <p className="checklist-visibility-description">
                            <strong>{visibility.node.name}</strong>
                            <br />
                            Centang cabang yang tidak perlu menampilkan bagian
                            checklist ini.
                        </p>
                        <div className="checklist-visibility-options">
                            {data.stores.map((store) => (
                                <label key={store.id}>
                                    <input
                                        type="checkbox"
                                        value={String(store.id)}
                                        {...visibilityForm.register(
                                            "store_ids",
                                        )}
                                    />
                                    {store.name}
                                </label>
                            ))}
                            {!data.stores.length ? (
                                <span>Belum ada cabang.</span>
                            ) : null}
                        </div>
                        <div className="checklist-master-modal-actions">
                            <Button
                                variant="success"
                                type="submit"
                                loading={busy}
                            >
                                Simpan
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setVisibility(null)}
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
