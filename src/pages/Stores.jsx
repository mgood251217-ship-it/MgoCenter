import ActionGroup from "../components/ActionGroup/ActionGroup";
import FormActions from "../components/FormActions/FormActions";
import { titleCase } from "../utils/titleCase";
import Textarea from "../components/Textarea/Textarea";
import Input from "../components/Input/Input";
import Select from "../components/Select/Select";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Alert from "../components/Alert/Alert";
import Button from "../components/Button/Button";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Stores.css";

const emptyForm = {
    name: "",
    branch: "",
    address: "",
    nomor: "",
    email: "",
    owner_id: "",
};

export default function Stores() {
    const [data, setData] = useState({ stores: [], all_users: [] });
    const [editingId, setEditingId] = useState(null);
    const [logo, setLogo] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const form = useForm({ defaultValues: emptyForm });

    const loadStores = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await api.get("/stores");
            setData(result);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        api.get("/stores")
            .then((result) => {
                if (active) setData(result);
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
    }, []);

    function openCreate() {
        setEditingId(null);
        form.reset(emptyForm);
        setLogo(null);
        setShowForm(true);
    }

    function openEdit(store) {
        setEditingId(store.store_id);
        form.reset({
            name: store.name || "",
            branch: store.branch || "",
            address: store.address || "",
            nomor: store.nomor || "",
            email: store.email || "",
            owner_id: store.owner_id || "",
        });
        setLogo(null);
        setShowForm(true);
    }

    async function handleSubmit(values) {
        setMessage("");
        setError("");
        setLoading(true);

        try {
            const formData = new FormData();
            Object.entries(values).forEach(([key, value]) =>
                formData.append(key, value),
            );
            if (logo) formData.append("logo", logo);
            if (editingId) await api.putForm(`/stores/${editingId}`, formData);
            else await api.postForm("/stores", formData);
            setMessage(
                editingId
                    ? "Toko berhasil diperbarui."
                    : "Toko berhasil ditambahkan.",
            );
            setShowForm(false);
            setEditingId(null);
            form.reset(emptyForm);
            await loadStores();
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleDesktopLogin(storeId) {
        setError("");
        try {
            const result = await api.post(
                `/stores/${storeId}/desktop-login`,
                {},
            );
            window.location.href = result.url;
        } catch (cause) {
            setError(cause.message);
        }
    }

    return (
        <div>
            <PageHeader
                title="Cabang & Toko"
                description="Kelola cabang, manager, logo, dan akses MgoDesktop."
                actions={<Button onClick={openCreate}>Tambah Toko</Button>}
            />
            {message ? <Alert type="success">{message}</Alert> : null}
            {error ? <Alert type="error">{error}</Alert> : null}
            {showForm ? (
                <Modal
                    title={editingId ? "Edit Cabang" : "Tambah Toko Baru"}
                    size="small"
                    onClose={() => setShowForm(false)}
                    closeDisabled={loading}
                >
                    <form
                        className="modal-form-stack store-modal-form"
                        onSubmit={form.handleSubmit(handleSubmit)}
                    >
                        <label htmlFor="store-name">Nama Toko</label>
                        <Input
                            id="store-name"
                            {...form.register("name", { required: true })}
                            required
                        />
                        <label htmlFor="store-branch">Cabang</label>
                        <Input
                            id="store-branch"
                            {...form.register("branch", { required: true })}
                            required
                        />
                        <label htmlFor="store-address">Alamat</label>
                        <Textarea
                            id="store-address"
                            rows="4"
                            {...form.register("address")}
                        />
                        <label htmlFor="store-number">Nomor</label>
                        <Input id="store-number" {...form.register("nomor")} />
                        <label htmlFor="store-email">Email</label>
                        <Input
                            id="store-email"
                            type="email"
                            {...form.register("email")}
                        />
                        <label htmlFor="store-owner">Manager</label>
                        <Select id="store-owner" {...form.register("owner_id")}>
                            <option value="">-- Pilih Manager --</option>
                            {data.all_users.map((user) => (
                                <option key={user.user_id} value={user.user_id}>
                                    {titleCase(user.name)} ({user.username})
                                </option>
                            ))}
                        </Select>
                        <label htmlFor="store-logo">Logo</label>
                        <Input
                            id="store-logo"
                            type="file"
                            accept="image/*"
                            onChange={(event) =>
                                setLogo(event.target.files?.[0] || null)
                            }
                        />
                        <FormActions marginTop={6}>
                            <Button type="submit" loading={loading}>
                                {editingId ? "Simpan Perubahan" : "Simpan Toko"}
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setShowForm(false)}
                                disabled={loading}
                            >
                                Batal
                            </Button>
                        </FormActions>
                    </form>
                </Modal>
            ) : null}
            <section
                className="table-card"
                style={{ marginTop: 18, padding: 20 }}
            >
                <header>
                    <h2>Daftar Toko</h2>
                    <span>{data.stores.length} toko</span>
                </header>
                <Table
                    rows={data.stores}
                    rowKey="store_id"
                    showNumber
                    emptyMessage="Belum ada toko."
                    columns={[
                        { key: "name", title: "Nama", render: (store) => <strong>{store.name}</strong> },
                        { key: "branch", title: "Cabang" },
                        { key: "address", title: "Alamat" },
                        { key: "nomor", title: "Nomor" },
                        { key: "email", title: "Email" },
                        { key: "owner_name", title: "Manager", render: (store) => titleCase(store.owner_name) },
                        { key: "total_karyawan", title: "Karyawan", render: (store) => `${store.total_karyawan || 0} Orang` },
                    ]}
                    actions={(store) => (
                        <ActionGroup gap="normal" wrap={false}>
                            <Button variant="info" onClick={() => openEdit(store)}>Edit</Button>
                            <Button variant="danger" onClick={() => handleDesktopLogin(store.store_id)}>Kelola</Button>
                        </ActionGroup>
                    )}
                />
            </section>
        </div>
    );
}
