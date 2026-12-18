import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./BranchCheck.css";

function checkKey(kind, id) {
    return `${kind}:${id}`;
}

function collectChecks(tables) {
    const values = {};
    for (const table of tables || [])
        for (const category of table.categories || [])
            for (const group of category.groups || []) {
                values[checkKey("group", group.id)] = {
                    status: group.status || "",
                    notes: group.notes || "",
                };
                for (const item of group.items || [])
                    values[checkKey("item", item.id)] = {
                        status: item.status || "",
                        notes: item.notes || "",
                    };
            }
    return values;
}

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function dayLabel(value) {
    if (!value) return "-";
    const [year, month, day] = String(value).slice(0, 10).split("-");
    return year ? `${day}/${month}/${year}` : value;
}

export default function BranchCheck() {
    const [data, setData] = useState({
        stores: [],
        tables: [],
        history: [],
        history_count: 0,
        photos: [],
        summary: {},
    });
    const [storeId, setStoreId] = useState("");
    const [checkDate, setCheckDate] = useState("");
    const [checks, setChecks] = useState({});
    const [summaryNote, setSummaryNote] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState("");
    const [includePhotos, setIncludePhotos] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const filterForm = useForm({
        defaultValues: { store_id: "", check_date: "" },
    });

    async function loadCheck(store = storeId, date = checkDate) {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            if (store) params.set("store_id", store);
            if (date) params.set("check_date", date);
            const result = await api.get(
                `/branch-checks${params.size ? `?${params}` : ""}`,
            );
            setData(result);
            setStoreId(String(result.current_store_id || ""));
            setCheckDate(result.check_date || "");
            filterForm.reset({
                store_id: String(result.current_store_id || ""),
                check_date: result.check_date || "",
            });
            setChecks(collectChecks(result.tables));
            setSummaryNote(result.branch_check?.summary || "");
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadCheck("", "");
        // Load the default store and current date once when opening the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const leafRows = useMemo(() => {
        const rows = [];
        let number = 1;
        for (const table of data.tables || [])
            for (const category of table.categories || [])
                for (const group of category.groups || []) {
                    const leaves = group.items?.length
                        ? group.items.map((item) => ({
                              kind: "item",
                              id: item.id,
                              name: item.name,
                          }))
                        : [{ kind: "group", id: group.id, name: group.name }];
                    for (const row of leaves)
                        rows.push({
                            ...row,
                            number: number++,
                            table: table.name,
                            group: group.name,
                            key: checkKey(row.kind, row.id),
                        });
                }
        return rows;
    }, [data.tables]);

    const summary = useMemo(() => {
        const total = leafRows.length;
        const ok = leafRows.filter(
            (row) => checks[row.key]?.status === "ok",
        ).length;
        const notOk = leafRows.filter(
            (row) => checks[row.key]?.status === "not_ok",
        ).length;
        const checked = ok + notOk;
        return {
            total,
            ok,
            not_ok: notOk,
            checked,
            percent: total ? Math.round((checked / total) * 100) : 0,
            label: notOk
                ? "Perlu Perhatian"
                : total && checked === total
                  ? "Baik"
                  : "Belum Lengkap",
        };
    }, [checks, leafRows]);

    const problemRows = leafRows.filter(
        (row) => checks[row.key]?.status === "not_ok",
    );
    const branchCheckId = data.branch_check?.id;

    function setEntry(kind, id, field, value) {
        const key = checkKey(kind, id);
        setChecks((current) => ({
            ...current,
            [key]: { status: "", notes: "", ...current[key], [field]: value },
        }));
    }

    function setGroupItems(group, status) {
        const updates = {};
        for (const item of group.items || [])
            updates[checkKey("item", item.id)] = {
                ...(checks[checkKey("item", item.id)] || {}),
                status: status ? "ok" : "",
            };
        setChecks((current) => ({ ...current, ...updates }));
    }

    function entriesPayload() {
        return leafRows.map((row) => ({
            kind: row.kind,
            id: row.id,
            status: checks[row.key]?.status || null,
            notes: checks[row.key]?.notes || "",
        }));
    }

    async function persistCheck(showNotice = true) {
        if (!storeId || !leafRows.length)
            throw new Error("Pilih cabang yang memiliki struktur checklist.");
        const result = await api.post(`/stores/${storeId}/branch-checks`, {
            check_date: checkDate,
            summary_note: summaryNote,
            items: entriesPayload(),
        });
        if (showNotice) setMessage("Pengecekan cabang berhasil disimpan.");
        return result.branch_check_id;
    }

    async function handleSave() {
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await persistCheck();
            await loadCheck(storeId, checkDate);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    async function uploadPhoto(kind, id, file, key) {
        if (!file) return;
        setUploading(key);
        setError("");
        try {
            const checkId = await persistCheck(false);
            const form = new FormData();
            form.append("branch_check_id", checkId);
            if (kind) form.append("kind", kind);
            if (id) form.append("id", id);
            form.append("photo", file);
            await api.postForm(`/stores/${storeId}/branch-checks/photos`, form);
            await loadCheck(storeId, checkDate);
            setMessage("Foto berhasil diunggah.");
        } catch (cause) {
            setError(cause.message);
        } finally {
            setUploading("");
        }
    }

    async function deletePhoto(photoId) {
        if (!window.confirm("Hapus foto ini?")) return;
        setError("");
        try {
            await api.post(
                `/stores/${storeId}/branch-checks/photos/${photoId}/delete`,
                {},
            );
            await loadCheck(storeId, checkDate);
            setMessage("Foto berhasil dihapus.");
        } catch (cause) {
            setError(cause.message);
        }
    }

    function renderPhotos(photos, kind = "", entityId = 0) {
        const key = kind ? checkKey(kind, entityId) : "summary";
        return (
            <div className="branch-photo-cell">
                <div className="branch-photo-grid">
                    {(photos || []).map((photo) => (
                        <div className="branch-photo-thumb" key={photo.id}>
                            <a
                                href={photo.url}
                                target="_blank"
                                rel="noreferrer"
                                title="Lihat foto"
                            >
                                <img src={photo.url} alt="Foto pengecekan" />
                            </a>
                            <a
                                className="branch-photo-download"
                                href={photo.url}
                                download
                                title="Unduh foto"
                            >
                                <Icon name="download" />
                            </a>
                            <button
                                className="branch-photo-remove"
                                type="button"
                                onClick={() => deletePhoto(photo.id)}
                                title="Hapus foto"
                            >
                                <Icon name="times" />
                            </button>
                        </div>
                    ))}
                </div>
                <label
                    className={`branch-photo-upload ${uploading === key ? "is-uploading" : ""}`}
                    title="Upload Foto"
                >
                    <Icon name={uploading === key ? "sync-alt" : "camera"} />
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={Boolean(uploading)}
                        onChange={(event) => {
                            uploadPhoto(
                                kind,
                                entityId,
                                event.target.files?.[0],
                                key,
                            );
                            event.target.value = "";
                        }}
                    />
                </label>
            </div>
        );
    }

    function renderRow(kind, node, number, groupId = null) {
        const key = checkKey(kind, node.id);
        const entry = checks[key] || { status: "", notes: "" };
        const photos = node.photos || [];
        return (
            <tr className="branch-check-row" key={key}>
                <td>{number}</td>
                <td>
                    <strong>{node.name}</strong>
                </td>
                <td className="branch-check-choice">
                    <label>
                        <input
                            type="checkbox"
                            checked={entry.status === "ok"}
                            onChange={(event) =>
                                setEntry(
                                    kind,
                                    node.id,
                                    "status",
                                    event.target.checked ? "ok" : "",
                                )
                            }
                            aria-label={`${node.name} sesuai`}
                        />
                    </label>
                </td>
                <td className="branch-check-choice">
                    <label>
                        <input
                            type="checkbox"
                            checked={entry.status === "not_ok"}
                            onChange={(event) =>
                                setEntry(
                                    kind,
                                    node.id,
                                    "status",
                                    event.target.checked ? "not_ok" : "",
                                )
                            }
                            aria-label={`${node.name} tidak sesuai`}
                        />
                    </label>
                </td>
                <td>
                    <input
                        className="branch-check-note"
                        value={entry.notes}
                        onChange={(event) =>
                            setEntry(kind, node.id, "notes", event.target.value)
                        }
                        placeholder="Keterangan..."
                    />
                </td>
                <td>{renderPhotos(photos, kind, node.id)}</td>
            </tr>
        );
    }

    return (
        <div
            className={`branch-check-page ${includePhotos ? "include-photos" : "omit-photos"}`}
        >
            <PageHeader
                title="Checklist Pengecekan Cabang"
                description="Catat kondisi cabang, tindak lanjut, dan dokumentasi foto."
                actions={
                    <>
                        <Button
                            variant="secondary"
                            onClick={() => window.print()}
                        >
                            <Icon name="file-pdf" />
                            Export PDF
                        </Button>
                        <Link
                            className="button button-secondary"
                            to="/checklist_master"
                        >
                            <Icon name="cog" />
                            Kelola Struktur Checklist
                        </Link>
                    </>
                }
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

            <form
                className="branch-check-filter"
                onSubmit={filterForm.handleSubmit(({ store_id, check_date }) =>
                    loadCheck(store_id, check_date),
                )}
            >
                <div className="branch-check-filter-field">
                    <label htmlFor="branch-check-store">Pilih Cabang</label>
                    <select
                        id="branch-check-store"
                        {...filterForm.register("store_id")}
                        onChange={(event) => {
                            filterForm.setValue("store_id", event.target.value);
                            setStoreId(event.target.value);
                            loadCheck(event.target.value, checkDate);
                        }}
                        disabled={!data.stores.length}
                    >
                        {data.stores.length ? (
                            data.stores.map((store) => (
                                <option
                                    value={store.store_id}
                                    key={store.store_id}
                                >
                                    {store.name}
                                </option>
                            ))
                        ) : (
                            <option value="">Tidak ada cabang tersedia</option>
                        )}
                    </select>
                </div>
                <div className="branch-check-filter-field">
                    <label htmlFor="branch-check-date">
                        Tanggal Pengecekan
                    </label>
                    <input
                        id="branch-check-date"
                        type="date"
                        {...filterForm.register("check_date")}
                        onChange={(event) => {
                            filterForm.setValue(
                                "check_date",
                                event.target.value,
                            );
                            setCheckDate(event.target.value);
                        }}
                    />
                </div>
                <Button type="submit" loading={loading}>
                    <Icon name="search" />
                    Tampilkan
                </Button>
            </form>

            {data.history_count > 0 ? (
                <section className="branch-check-card branch-history-card">
                    <header>
                        <h2>Riwayat Pengecekan Cabang Ini</h2>
                        <span>{data.history_count} pengecekan tercatat</span>
                    </header>
                    <div className="branch-check-scroll">
                        <table className="branch-check-table">
                            <thead>
                                <tr>
                                    <th>Tanggal</th>
                                    <th>Diperiksa Oleh</th>
                                    <th>Sesuai</th>
                                    <th>Tidak Sesuai</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.history.map((row) => (
                                    <tr
                                        className={
                                            row.check_date === checkDate
                                                ? "is-current"
                                                : ""
                                        }
                                        key={row.id}
                                    >
                                        <td>{dayLabel(row.check_date)}</td>
                                        <td>{row.checked_by_name || "-"}</td>
                                        <td>{row.total_ok}</td>
                                        <td>{row.total_not_ok}</td>
                                        <td>
                                            <Button
                                                variant="secondary"
                                                title="Buka riwayat"
                                                aria-label="Buka riwayat"
                                                onClick={() => {
                                                    setCheckDate(
                                                        row.check_date,
                                                    );
                                                    loadCheck(
                                                        storeId,
                                                        row.check_date,
                                                    );
                                                }}
                                            >
                                                <Icon name="folder-open" />
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            ) : null}

            {!data.tables.length ? (
                <div className="branch-check-card branch-check-empty">
                    {loading ? (
                        "Memuat checklist..."
                    ) : (
                        <span>
                            Belum ada tabel checklist. Buat dulu di{" "}
                            <Link to="/checklist_master">
                                Kelola Struktur Checklist
                            </Link>
                            .
                        </span>
                    )}
                </div>
            ) : null}

            {data.tables.map((table) => (
                <section
                    className="branch-check-card branch-check-table-card"
                    key={table.id}
                >
                    <h2>{table.name}</h2>
                    <div className="branch-check-scroll">
                        <table className="branch-check-table branch-checklist-table">
                            <colgroup>
                                <col className="branch-col-number" />
                                <col className="branch-col-name" />
                                <col className="branch-col-check" />
                                <col className="branch-col-check" />
                                <col className="branch-col-notes" />
                                <col className="branch-col-photos" />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th>No.</th>
                                    <th>Item Pemeriksaan</th>
                                    <th className="branch-check-choice">
                                        Sesuai<small>Baik / Berjalan</small>
                                    </th>
                                    <th className="branch-check-choice">
                                        Tidak Sesuai
                                        <small>Rusak / Terhenti</small>
                                    </th>
                                    <th>Keterangan</th>
                                    <th>Foto</th>
                                </tr>
                            </thead>
                            <tbody>
                                {table.categories?.length ? (
                                    table.categories.map((category) => (
                                        <Fragment key={category.id}>
                                            <tr className="branch-category-row">
                                                <td colSpan="6">
                                                    <strong>
                                                        {category.name}
                                                    </strong>
                                                </td>
                                            </tr>
                                            {!category.groups?.length ? (
                                                <tr>
                                                    <td
                                                        className="branch-check-empty-cell"
                                                        colSpan="6"
                                                    >
                                                        Belum ada grup pada
                                                        kategori ini.
                                                    </td>
                                                </tr>
                                            ) : null}
                                            {category.groups?.map((group) =>
                                                group.items?.length ? (
                                                    <Fragment key={group.id}>
                                                        <tr className="branch-group-row">
                                                            <td colSpan="2">
                                                                {group.name}
                                                            </td>
                                                            <td className="branch-check-choice">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={group.items.every(
                                                                        (
                                                                            item,
                                                                        ) =>
                                                                            checks[
                                                                                checkKey(
                                                                                    "item",
                                                                                    item.id,
                                                                                )
                                                                            ]
                                                                                ?.status ===
                                                                            "ok",
                                                                    )}
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        setGroupItems(
                                                                            group,
                                                                            event
                                                                                .target
                                                                                .checked,
                                                                        )
                                                                    }
                                                                    aria-label={`Centang semua ${group.name}`}
                                                                />
                                                            </td>
                                                            <td colSpan="3"></td>
                                                        </tr>
                                                        {group.items.map(
                                                            (item) =>
                                                                renderRow(
                                                                    "item",
                                                                    item,
                                                                    leafRows.find(
                                                                        (row) =>
                                                                            row.key ===
                                                                            checkKey(
                                                                                "item",
                                                                                item.id,
                                                                            ),
                                                                    )?.number ||
                                                                        "-",
                                                                    group.id,
                                                                ),
                                                        )}
                                                    </Fragment>
                                                ) : (
                                                    renderRow(
                                                        "group",
                                                        group,
                                                        leafRows.find(
                                                            (row) =>
                                                                row.key ===
                                                                checkKey(
                                                                    "group",
                                                                    group.id,
                                                                ),
                                                        )?.number || "-",
                                                    )
                                                ),
                                            )}
                                        </Fragment>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            className="branch-check-empty-cell"
                                            colSpan="6"
                                        >
                                            Belum ada kategori pada tabel ini.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            ))}

            <section className="branch-check-card branch-summary-card">
                <h2>
                    <Icon name="exclamation-triangle" />
                    Rincian Item Bermasalah
                </h2>
                {problemRows.length ? (
                    <div className="branch-check-scroll">
                        <table className="branch-check-table">
                            <thead>
                                <tr>
                                    <th>No.</th>
                                    <th>Tabel</th>
                                    <th>List Check</th>
                                    <th>Keterangan</th>
                                </tr>
                            </thead>
                            <tbody>
                                {problemRows.map((row) => (
                                    <tr key={row.key}>
                                        <td>{row.number}</td>
                                        <td>{row.table}</td>
                                        <td>{row.name}</td>
                                        <td>{checks[row.key]?.notes || "-"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="branch-check-empty-note">
                        Tidak ada item bermasalah.
                    </p>
                )}
            </section>

            <section className="branch-check-card branch-summary-card">
                <h2>Rangkuman Hasil Akhir</h2>
                <div className="branch-summary-stats">
                    <article>
                        <span>Total Item</span>
                        <strong>{summary.total}</strong>
                    </article>
                    <article>
                        <span>Sesuai</span>
                        <strong>{summary.ok}</strong>
                    </article>
                    <article>
                        <span>Tidak Sesuai</span>
                        <strong>{summary.not_ok}</strong>
                    </article>
                    <article>
                        <span>Status</span>
                        <strong
                            className={`branch-summary-status ${summary.not_ok ? "has-problems" : summary.label === "Baik" ? "is-good" : ""}`}
                        >
                            {summary.label}
                        </strong>
                    </article>
                </div>
                <div className="branch-progress">
                    <span style={{ width: `${summary.percent}%` }} />
                </div>
                <small className="branch-progress-label">
                    {summary.percent}% checklist selesai
                </small>
                <label
                    className="branch-summary-label"
                    htmlFor="branch-summary-note"
                >
                    Catatan Umum
                </label>
                <textarea
                    id="branch-summary-note"
                    rows="3"
                    value={summaryNote}
                    onChange={(event) => setSummaryNote(event.target.value)}
                    placeholder="Catatan tambahan untuk pengecekan ini..."
                />
                <Button
                    variant="success"
                    onClick={handleSave}
                    loading={saving}
                    disabled={!leafRows.length || !storeId}
                >
                    <Icon name="save" />
                    Simpan Pengecekan
                </Button>
            </section>

            <section className="branch-check-card branch-summary-card branch-global-photos">
                <h2>Foto Pengecekan (Opsional)</h2>
                {!branchCheckId ? (
                    <p className="branch-check-empty-note">
                        Simpan pengecekan terlebih dahulu untuk bisa menambahkan
                        foto.
                    </p>
                ) : (
                    <>
                        <div className="branch-photo-grid branch-global-photo-grid">
                            {data.photos.map((photo) => (
                                <div
                                    className="branch-photo-thumb branch-global-photo-thumb"
                                    key={photo.id}
                                >
                                    <a
                                        href={photo.url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <img
                                            src={photo.url}
                                            alt="Foto pengecekan"
                                        />
                                    </a>
                                    <a
                                        className="branch-photo-download"
                                        href={photo.url}
                                        download
                                        title="Unduh foto"
                                    >
                                        <Icon name="download" />
                                    </a>
                                    <button
                                        className="branch-photo-remove"
                                        type="button"
                                        onClick={() => deletePhoto(photo.id)}
                                        title="Hapus foto"
                                    >
                                        <Icon name="times" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <label
                            className={`branch-global-upload ${uploading === "summary" ? "is-uploading" : ""}`}
                        >
                            {" "}
                            <Icon name="upload" />
                            {uploading === "summary"
                                ? "Mengunggah..."
                                : "Upload Foto"}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                disabled={Boolean(uploading)}
                                onChange={(event) => {
                                    uploadPhoto(
                                        "",
                                        0,
                                        event.target.files?.[0],
                                        "summary",
                                    );
                                    event.target.value = "";
                                }}
                            />
                        </label>
                        <label className="branch-pdf-photo-option">
                            <input
                                type="checkbox"
                                checked={includePhotos}
                                onChange={(event) =>
                                    setIncludePhotos(event.target.checked)
                                }
                            />
                            Sertakan foto pengecekan ini saat Export PDF
                        </label>
                    </>
                )}
            </section>
        </div>
    );
}
