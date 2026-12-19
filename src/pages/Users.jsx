import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Users.css";

const emptyForm = {
    name: "",
    username: "",
    password: "",
    initial: "",
    role: "",
    store_id: "",
    production_sections: "OUTDOOR",
};
const productionSections = ["OUTDOOR", "INDOOR", "DTF", "SUBLIM", "ENGRAVE"];

function errorMessage(cause) {
    return cause?.message || "Permintaan gagal. Coba lagi.";
}

function countLabel(value) {
    return new Intl.NumberFormat("id-ID").format(Number(value) || 0);
}

export default function Users() {
    const [data, setData] = useState({
        groupedUsers: {},
        deletedUsers: [],
        stores: [],
        productionSectionsAvailable: false,
    });
    const [permissions, setPermissions] = useState({
        all: false,
        permissions: {},
    });
    const [editingUser, setEditingUser] = useState(null);
    const [picture, setPicture] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [migration, setMigration] = useState(null);
    const [targetUserId, setTargetUserId] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const form = useForm({ defaultValues: emptyForm });
    const role = form.watch("role");

    const loadUsers = useCallback(async (showLoader = true) => {
        if (showLoader) setLoading(true);
        setError("");
        try {
            const [users, access] = await Promise.all([
                api.get("/users"),
                api.get("/permissions"),
            ]);
            setData(users);
            setPermissions(access);
        } catch (cause) {
            setError(errorMessage(cause));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    function openCreate() {
        setEditingUser(null);
        form.reset(emptyForm);
        setPicture(null);
        setShowForm(true);
    }

    function openEdit(user) {
        setEditingUser(user);
        form.reset({
            name: user.name || "",
            username: user.username || "",
            password: "",
            initial: user.initial || "",
            role: user.role || "",
            store_id: String(user.store_id || ""),
            production_sections: user.production_sections?.[0] || "OUTDOOR",
        });
        setPicture(null);
        setShowForm(true);
    }

    async function handleSubmit(values) {
        setBusy(true);
        setMessage("");
        setError("");
        try {
            const formData = new FormData();
            Object.entries(values).forEach(([key, value]) => {
                if (key !== "password" || value) formData.append(key, value);
            });
            if (
                values.role === "PRODUKSI" &&
                data.productionSectionsAvailable
            ) {
                formData.append("production_sections_present", "1");
            }
            if (picture) formData.append("picture", picture);
            await api.postForm(
                editingUser ? `/users/${editingUser.user_id}/update` : "/users",
                formData,
            );
            setMessage(
                editingUser
                    ? "User berhasil diperbarui."
                    : "User berhasil ditambahkan.",
            );
            setShowForm(false);
            await loadUsers(false);
        } catch (cause) {
            setError(errorMessage(cause));
        } finally {
            setBusy(false);
        }
    }

    async function handleStatus(user, restore) {
        if (
            !restore &&
            !window.confirm(
                `Hapus user ${user.name}? User akan masuk ke daftar terhapus.`,
            )
        )
            return;
        setError("");
        try {
            await api.post(
                `/users/${user.user_id}/${restore ? "restore" : "delete"}`,
                {},
            );
            setMessage(
                restore
                    ? "User berhasil dipulihkan."
                    : "User berhasil dihapus.",
            );
            await loadUsers(false);
        } catch (cause) {
            setError(errorMessage(cause));
        }
    }

    async function handleMove(user, storeId) {
        if (!storeId || String(user.store_id) === String(storeId)) return;
        const targetStore = data.stores.find(
            (store) => String(store.store_id) === String(storeId),
        );
        if (
            !window.confirm(
                `Pindahkan ${user.name} ke ${targetStore?.name || "toko pilihan"}?`,
            )
        )
            return;
        setError("");
        try {
            await api.post(`/users/${user.user_id}/move`, {
                store_id: storeId,
            });
            setMessage("User berhasil dipindahkan.");
            await loadUsers(false);
        } catch (cause) {
            setError(errorMessage(cause));
        }
    }

    async function handleMigrate() {
        if (!migration || !targetUserId) return;
        setBusy(true);
        setError("");
        try {
            const result = await api.post("/users/migrate", {
                source_user_id: migration.user_id,
                target_user_id: targetUserId,
                store_id: migration.store_id,
            });
            setMessage(
                result.count
                    ? `${countLabel(result.count)} order berhasil dipindahkan.`
                    : "Migrasi order selesai.",
            );
            setMigration(null);
            setTargetUserId("");
            await loadUsers(false);
        } catch (cause) {
            setError(errorMessage(cause));
        } finally {
            setBusy(false);
        }
    }

    async function handleDesktopLogin(user) {
        setError("");
        try {
            const result = await api.post(
                `/stores/${user.store_id}/users/${user.user_id}/desktop-login`,
                {},
            );
            window.location.href = result.url;
        } catch (cause) {
            setError(errorMessage(cause));
        }
    }

    const canMigrate =
        permissions.all || permissions.permissions?.migrate_user === 1;
    const canManage =
        permissions.all || permissions.permissions?.set_user_session === 1;
    const groups = Array.isArray(data.groupedUsers)
        ? []
        : Object.entries(data.groupedUsers || {});
    const eligibleTargets = migration
        ? groups
              .flatMap(([, users]) => users)
              .filter(
                  (user) =>
                      String(user.store_id) === String(migration.store_id) &&
                      String(user.user_id) !== String(migration.user_id),
              )
        : [];

    return (
        <div className="users-page">
            <PageHeader
                title="User & Karyawan"
                description="Kelola akun, peran, toko, dan order karyawan."
                actions={<Button onClick={openCreate}>Tambah User</Button>}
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

            {groups.length ? (
                groups.map(([storeName, users]) => (
                    <section className="users-group" key={storeName}>
                        <h2>
                            <span aria-hidden="true">▣</span> {storeName}
                        </h2>
                        <div className="user-table-card">
                            <div className="user-table-scroll">
                                <Table>
                                    <thead>
                                        <tr>
                                            <th>No.</th>
                                            <th>Foto</th>
                                            <th>Nama</th>
                                            <th>Username</th>
                                            <th>Peran</th>
                                            <th>Jumlah Order</th>
                                            <th>Aksi & Pindah Toko</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.map((user, index) => (
                                            <tr key={user.user_id}>
                                                <td>{index + 1}</td>
                                                <td>
                                                    {user.picture_link ? (
                                                        <img
                                                            className="user-avatar"
                                                            src={
                                                                user.picture_link
                                                            }
                                                            alt={`Foto ${user.name}`}
                                                            loading="lazy"
                                                        />
                                                    ) : (
                                                        <span className="user-avatar-placeholder">
                                                            {(
                                                                user.initial ||
                                                                user.name ||
                                                                "?"
                                                            ).slice(0, 1)}
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    <strong>{user.name}</strong>
                                                </td>
                                                <td>{user.username}</td>
                                                <td>
                                                    <span className="user-role-badge">
                                                        {user.role}
                                                    </span>
                                                    {user.role ===
                                                    "PRODUKSI" ? (
                                                        <small className="production-label">
                                                            {user.production_sections?.join(
                                                                ", ",
                                                            ) || "OUTDOOR"}
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {countLabel(
                                                        user.order_count,
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="user-row-actions">
                                                        {canMigrate &&
                                                        Number(
                                                            user.order_count,
                                                        ) > 0 ? (
                                                            <Button
                                                                variant="warning"
                                                                onClick={() => {
                                                                    setMigration(
                                                                        user,
                                                                    );
                                                                    setTargetUserId(
                                                                        "",
                                                                    );
                                                                }}
                                                            >
                                                                Migrasi Order
                                                            </Button>
                                                        ) : null}
                                                        <Button
                                                            variant="info"
                                                            onClick={() =>
                                                                openEdit(user)
                                                            }
                                                        >
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            onClick={() =>
                                                                handleStatus(
                                                                    user,
                                                                    false,
                                                                )
                                                            }
                                                        >
                                                            Hapus
                                                        </Button>
                                                        <select
                                                            aria-label={`Pindahkan ${user.name}`}
                                                            defaultValue=""
                                                            onChange={(event) =>
                                                                handleMove(
                                                                    user,
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                        >
                                                            <option value="">
                                                                Pindah
                                                            </option>
                                                            {data.stores.map(
                                                                (store) => (
                                                                    <option
                                                                        key={
                                                                            store.store_id
                                                                        }
                                                                        value={
                                                                            store.store_id
                                                                        }
                                                                        disabled={
                                                                            String(
                                                                                store.store_id,
                                                                            ) ===
                                                                            String(
                                                                                user.store_id,
                                                                            )
                                                                        }
                                                                    >
                                                                        {
                                                                            store.name
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                        {canManage ? (
                                                            <Button
                                                                variant="danger"
                                                                onClick={() =>
                                                                    handleDesktopLogin(
                                                                        user,
                                                                    )
                                                                }
                                                            >
                                                                Kelola
                                                            </Button>
                                                        ) : null}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            </div>
                        </div>
                    </section>
                ))
            ) : !loading ? (
                <div className="user-empty-state">
                    Tidak ada data user aktif ditemukan.
                </div>
            ) : (
                <div className="user-empty-state">Memuat data pengguna...</div>
            )}

            {data.deletedUsers?.length ? (
                <section className="users-group deleted-users-group">
                    <h2>
                        <span aria-hidden="true">▣</span> User Terhapus
                    </h2>
                    <div className="user-table-card">
                        <div className="user-table-scroll">
                            <Table>
                                <thead>
                                    <tr>
                                        <th>No.</th>
                                        <th>Nama</th>
                                        <th>Username</th>
                                        <th>Toko Terakhir</th>
                                        <th>Peran</th>
                                        <th>Jumlah Order</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.deletedUsers.map((user, index) => (
                                        <tr key={user.user_id}>
                                            <td>{index + 1}</td>
                                            <td>
                                                <strong>{user.name}</strong>
                                            </td>
                                            <td>{user.username}</td>
                                            <td>
                                                {user.store_name ||
                                                    "Tanpa Toko"}
                                            </td>
                                            <td>
                                                <span className="user-role-badge">
                                                    {user.role}
                                                </span>
                                            </td>
                                            <td>
                                                {countLabel(user.order_count)}
                                            </td>
                                            <td className="user-row-actions">
                                                {canMigrate &&
                                                Number(user.order_count) > 0 ? (
                                                    <Button
                                                        variant="warning"
                                                        onClick={() => {
                                                            setMigration(user);
                                                            setTargetUserId("");
                                                        }}
                                                    >
                                                        Migrasi Order
                                                    </Button>
                                                ) : null}
                                                <Button
                                                    variant="success"
                                                    onClick={() =>
                                                        handleStatus(user, true)
                                                    }
                                                >
                                                    Pulihkan
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    </div>
                </section>
            ) : null}

            {showForm ? (
                <Modal
                    title={editingUser ? "Edit User" : "Tambah User Baru"}
                    size="small"
                    onClose={() => setShowForm(false)}
                    closeDisabled={busy}
                >
                    <form
                        className="user-modal-form"
                        onSubmit={form.handleSubmit(handleSubmit)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <label htmlFor="user-name">Nama Lengkap</label>
                        <input
                            id="user-name"
                            {...form.register("name", { required: true })}
                        />
                        <label htmlFor="user-username">Username</label>
                        <input
                            id="user-username"
                            {...form.register("username", { required: true })}
                        />
                        <label htmlFor="user-password">
                            {editingUser
                                ? "Password (kosongkan jika tidak diubah)"
                                : "Password"}
                        </label>
                        <input
                            id="user-password"
                            type="password"
                            {...form.register("password", {
                                required: !editingUser,
                            })}
                        />
                        <label htmlFor="user-initial">
                            Initial (Singkatan Nama)
                        </label>
                        <input
                            id="user-initial"
                            {...form.register("initial", { required: true })}
                        />
                        <label htmlFor="user-role">Peran</label>
                        <select
                            id="user-role"
                            {...form.register("role", { required: true })}
                        >
                            <option value="">-- Pilih Peran --</option>
                            {["ADMIN", "SETTING", "ONLINE", "PRODUKSI"].map(
                                (role) => (
                                    <option key={role}>{role}</option>
                                ),
                            )}
                        </select>
                        {role === "PRODUKSI" &&
                        data.productionSectionsAvailable ? (
                            <>
                                <label htmlFor="user-production-section">
                                    Bagian Produksi
                                </label>
                                <select
                                    id="user-production-section"
                                    {...form.register("production_sections", {
                                        required: true,
                                    })}
                                >
                                    {productionSections.map((section) => (
                                        <option key={section}>{section}</option>
                                    ))}
                                </select>
                            </>
                        ) : null}
                        {role === "PRODUKSI" &&
                        !data.productionSectionsAvailable ? (
                            <small>
                                Pengaturan bagian produksi belum tersedia.
                            </small>
                        ) : null}
                        <label htmlFor="user-store">Toko</label>
                        <select
                            id="user-store"
                            {...form.register("store_id", { required: true })}
                        >
                            <option value="">-- Pilih Toko --</option>
                            {data.stores.map((store) => (
                                <option
                                    key={store.store_id}
                                    value={store.store_id}
                                >
                                    {store.name}
                                </option>
                            ))}
                        </select>
                        <label htmlFor="user-picture">
                            Foto{" "}
                            {editingUser
                                ? "(kosongkan jika tidak diubah)"
                                : "(otomatis dikompres)"}
                        </label>
                        <input
                            id="user-picture"
                            type="file"
                            accept="image/*"
                            onChange={(event) =>
                                setPicture(event.target.files?.[0] || null)
                            }
                        />
                        <div className="user-form-actions">
                            <Button type="submit" loading={busy}>
                                {editingUser
                                    ? "Simpan Perubahan"
                                    : "Simpan User"}
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setShowForm(false)}
                            >
                                Batal
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}

            {migration ? (
                <Modal
                    title="Migrasi Order User"
                    size="small"
                    onClose={() => {
                        setMigration(null);
                        setTargetUserId("");
                    }}
                    closeDisabled={busy}
                >
                    <div className="migration-modal-content">
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <p>
                            User asal:{" "}
                            <strong>
                                {migration.name} (#{migration.user_id})
                            </strong>
                        </p>
                        <p>
                            {countLabel(migration.order_count)} order pada toko
                            ini.
                        </p>
                        <label htmlFor="migration-target">
                            User tujuan (toko yang sama)
                        </label>
                        <select
                            id="migration-target"
                            value={targetUserId}
                            onChange={(event) =>
                                setTargetUserId(event.target.value)
                            }
                            required
                        >
                            <option value="">
                                {eligibleTargets.length
                                    ? "Pilih user tujuan"
                                    : "Tidak ada user tujuan aktif di toko ini"}
                            </option>
                            {eligibleTargets.map((user) => (
                                <option key={user.user_id} value={user.user_id}>
                                    {user.name} ({user.username}) #
                                    {user.user_id}
                                </option>
                            ))}
                        </select>
                        <p>
                            Semua order user asal pada toko ini akan dipindahkan
                            ke user tujuan. Akun user asal tetap tersimpan.
                        </p>
                        <div className="user-form-actions">
                            <Button
                                onClick={handleMigrate}
                                disabled={!targetUserId || busy}
                                loading={busy}
                            >
                                Migrasi Order
                            </Button>
                            <Button
                                variant="secondary"
                                disabled={busy}
                                onClick={() => {
                                    setMigration(null);
                                    setTargetUserId("");
                                }}
                            >
                                Batal
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
