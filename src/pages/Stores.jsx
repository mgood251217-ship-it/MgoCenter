import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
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
            const path = editingId ? `/stores/${editingId}/update` : "/stores";
            await api.postForm(path, formData);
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
            {message ? <p className="page-success">{message}</p> : null}
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            {showForm ? (
                <Modal
                    title={editingId ? "Edit Cabang" : "Tambah Toko Baru"}
                    size="small"
                    onClose={() => setShowForm(false)}
                    closeDisabled={loading}
                >
                    <form
                        className="store-modal-form"
                        onSubmit={form.handleSubmit(handleSubmit)}
                    >
                        <label htmlFor="store-name">Nama Toko</label>
                        <input
                            id="store-name"
                            {...form.register("name", { required: true })}
                            required
                        />
                        <label htmlFor="store-branch">Cabang</label>
                        <input
                            id="store-branch"
                            {...form.register("branch", { required: true })}
                            required
                        />
                        <label htmlFor="store-address">Alamat</label>
                        <textarea
                            id="store-address"
                            rows="4"
                            {...form.register("address")}
                        />
                        <label htmlFor="store-number">Nomor</label>
                        <input id="store-number" {...form.register("nomor")} />
                        <label htmlFor="store-email">Email</label>
                        <input
                            id="store-email"
                            type="email"
                            {...form.register("email")}
                        />
                        <label htmlFor="store-owner">Manager</label>
                        <select id="store-owner" {...form.register("owner_id")}>
                            <option value="">-- Pilih Manager --</option>
                            {data.all_users.map((user) => (
                                <option key={user.user_id} value={user.user_id}>
                                    {user.name} ({user.username})
                                </option>
                            ))}
                        </select>
                        <label htmlFor="store-logo">Logo</label>
                        <input
                            id="store-logo"
                            type="file"
                            accept="image/*"
                            onChange={(event) =>
                                setLogo(event.target.files?.[0] || null)
                            }
                        />
                        <div className="store-form-actions">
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
                        </div>
                    </form>
                </Modal>
            ) : null}
            <section className="store-table-card">
                <header>
                    <h2>Daftar Toko</h2>
                    <span>{data.stores.length} toko</span>
                </header>
                <div className="store-table-scroll">
                    <Table>
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Nama</th>
                                <th>Cabang</th>
                                <th>Alamat</th>
                                <th>Nomor</th>
                                <th>Email</th>
                                <th>Manager</th>
                                <th>Karyawan</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.stores.map((store, index) => (
                                <tr key={store.store_id}>
                                    <td>{index + 1}</td>
                                    <td>
                                        <strong>{store.name}</strong>
                                    </td>
                                    <td>{store.branch}</td>
                                    <td>{store.address}</td>
                                    <td>{store.nomor}</td>
                                    <td>{store.email}</td>
                                    <td>{store.owner_name || "-"}</td>
                                    <td>{store.total_karyawan || 0} Orang</td>
                                    <td>
                                        <div className="store-row-actions">
                                            <Button
                                                variant="info"
                                                onClick={() => openEdit(store)}
                                            >
                                                Edit
                                            </Button>
                                            <Button
                                                variant="danger"
                                                onClick={() =>
                                                    handleDesktopLogin(
                                                        store.store_id,
                                                    )
                                                }
                                            >
                                                Kelola
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                </div>
            </section>
        </div>
    );
}
