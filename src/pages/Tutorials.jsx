import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Tutorials.css";

const blankForm = { title: "", category: "", content: "" };

function dateLabel(value) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

function excerpt(value, max = 160) {
    const text = String(value || "")
        .replace(/\s+/g, " ")
        .trim();
    return text.length > max ? `${text.slice(0, max).trimEnd()}...` : text;
}

function readImage(file) {
    return new Promise((resolve, reject) => {
        if (
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size > 5 * 1024 * 1024
        ) {
            reject(
                new Error(
                    "Thumbnail harus JPG, PNG, atau WebP, maksimal 5 MB.",
                ),
            );
            return;
        }
        const image = new Image();
        const url = URL.createObjectURL(file);
        image.onload = () => {
            const scale = Math.min(
                1,
                1280 / image.naturalWidth,
                1280 / image.naturalHeight,
            );
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(
                1,
                Math.round(image.naturalHeight * scale),
            );
            const context = canvas.getContext("2d");
            context.fillStyle = "#fff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            canvas.toBlob(
                (blob) =>
                    blob
                        ? resolve(blob)
                        : reject(new Error("Thumbnail gagal diproses.")),
                "image/jpeg",
                0.85,
            );
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(
                new Error("File thumbnail tidak dapat dibaca sebagai gambar."),
            );
        };
        image.src = url;
    });
}

function videoScreenshot(file) {
    return new Promise((resolve, reject) => {
        const video = document.createElement("video");
        const url = URL.createObjectURL(file);
        video.muted = true;
        video.preload = "auto";
        const timer = setTimeout(() => finish(null), 20000);
        function finish(blob) {
            clearTimeout(timer);
            video.onloadeddata = video.onseeked = video.onerror = null;
            video.removeAttribute("src");
            video.load();
            URL.revokeObjectURL(url);
            if (blob) resolve(blob);
            else
                reject(
                    new Error(
                        "Tidak dapat mengambil screenshot video. Silakan pilih thumbnail secara manual.",
                    ),
                );
        }
        function capture() {
            const canvas = document.createElement("canvas");
            canvas.width = Math.min(1280, video.videoWidth);
            canvas.height = Math.round(
                (video.videoHeight * canvas.width) / video.videoWidth,
            );
            if (!canvas.width || !canvas.height) {
                finish(null);
                return;
            }
            try {
                canvas
                    .getContext("2d")
                    .drawImage(video, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(finish, "image/jpeg", 0.85);
            } catch {
                finish(null);
            }
        }
        video.onloadeddata = () => {
            if (Number.isFinite(video.duration) && video.duration > 0.1) {
                video.onseeked = capture;
                video.currentTime = Math.min(1, video.duration / 2);
            } else capture();
        };
        video.onerror = () => finish(null);
        video.src = url;
    });
}

export default function Tutorials() {
    const [tutorials, setTutorials] = useState([]);
    const [editor, setEditor] = useState(null);
    const [videoFile, setVideoFile] = useState(null);
    const [thumbnailFile, setThumbnailFile] = useState(null);
    const [progress, setProgress] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const { register, handleSubmit, reset } = useForm({
        defaultValues: blankForm,
    });
    const mountedRef = useRef(true);

    const loadTutorials = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setTutorials(await api.get("/tutorials"));
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        loadTutorials();
        return () => {
            mountedRef.current = false;
        };
    }, [loadTutorials]);

    function openCreate() {
        setError("");
        setEditor({ mode: "create", tutorial: null });
        reset(blankForm);
        setVideoFile(null);
        setThumbnailFile(null);
        setProgress(null);
    }

    function openEdit(tutorial) {
        setError("");
        setEditor({ mode: "edit", tutorial });
        reset({
            title: tutorial.title || "",
            category: tutorial.category || "",
            content: tutorial.content || "",
        });
        setVideoFile(null);
        setThumbnailFile(null);
        setProgress(null);
    }

    async function submit(values) {
        if (!editor || busy) return;
        setBusy(true);
        setError("");
        setMessage("");
        try {
            const payload = new FormData();
            payload.set("title", values.title);
            payload.set("category", values.category);
            payload.set("content", values.content);
            if (
                videoFile &&
                !["video/mp4", "video/webm", "video/ogg"].includes(
                    videoFile.type,
                )
            )
                throw new Error("Video harus MP4, WebM, atau OGV.");
            if (videoFile && videoFile.size > 100 * 1024 * 1024)
                throw new Error("Ukuran video maksimal 100 MB.");
            if (thumbnailFile) {
                setProgress({ percent: 0, label: "Menyiapkan thumbnail..." });
                payload.set(
                    "thumbnail",
                    await readImage(thumbnailFile),
                    "thumbnail.jpg",
                );
            } else if (videoFile) {
                setProgress({
                    percent: 0,
                    label: "Mengambil screenshot video untuk thumbnail...",
                });
                payload.set(
                    "thumbnail",
                    await videoScreenshot(videoFile),
                    "thumbnail.jpg",
                );
            }
            if (videoFile) payload.set("video", videoFile, videoFile.name);
            setProgress({
                percent: 0,
                label: videoFile
                    ? "Mengupload video: 0%"
                    : "Mengirim tutorial…",
            });
            const path =
                editor.mode === "edit"
                    ? `/tutorials/${editor.tutorial.id}/update`
                    : "/tutorials";
            await api.postFormWithProgress(path, payload, (percent) => {
                if (mountedRef.current)
                    setProgress({
                        percent,
                        label:
                            percent === 100
                                ? "Upload 100%. Menyimpan tutorial…"
                                : `Mengupload: ${percent}%`,
                    });
            });
            setEditor(null);
            setMessage(
                editor.mode === "edit"
                    ? "Tutorial berhasil diperbarui."
                    : "Tutorial berhasil ditambahkan.",
            );
            await loadTutorials();
        } catch (cause) {
            setError(cause.message || "Tutorial gagal disimpan.");
            setProgress((current) =>
                current
                    ? { ...current, label: "Penyimpanan belum berhasil." }
                    : null,
            );
        } finally {
            setBusy(false);
        }
    }

    async function removeTutorial(tutorial) {
        if (
            !window.confirm(
                `Hapus tutorial “${tutorial.title}” beserta videonya?`,
            )
        )
            return;
        setError("");
        setMessage("");
        try {
            await api.post(`/tutorials/${tutorial.id}/delete`, {});
            setMessage("Tutorial berhasil dihapus.");
            await loadTutorials();
        } catch (cause) {
            setError(cause.message);
        }
    }

    const closeEditor = () => {
        if (!busy) setEditor(null);
    };

    return (
        <div className="tutorials-page">
            <PageHeader
                title="Tutorial"
                description="Pustaka panduan tertulis dan video untuk pengguna."
                actions={
                    <Button onClick={openCreate}>
                        <Icon name="plus" />
                        Tambah Tutorial
                    </Button>
                }
            />
            {error && !editor ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            {message ? (
                <p className="page-success" role="status">
                    {message}
                </p>
            ) : null}

            <section className="tutorial-library">
                <header className="tutorial-library-header">
                    <div>
                        <h2>
                            Daftar Tutorial <span>{tutorials.length}</span>
                        </h2>
                        <p>
                            Panduan dan video tutorial yang telah ditambahkan.
                        </p>
                    </div>
                </header>
                {tutorials.length ? (
                    <div className="tutorial-grid">
                        {tutorials.map((tutorial) => {
                            const hasVideo = Boolean(tutorial.video_filename);
                            const videoUrl = hasVideo ? tutorial.video_url : "";
                            const imageUrl = tutorial.thumbnail_url || "";
                            return (
                                <article
                                    className="tutorial-card"
                                    key={tutorial.id}
                                >
                                    {hasVideo ? (
                                        <div className="tutorial-media">
                                            <video
                                                controls
                                                preload="none"
                                                poster={imageUrl || undefined}
                                                aria-label={`Video ${tutorial.title}`}
                                                src={videoUrl}
                                            >
                                                Browser Anda tidak mendukung
                                                pemutar video.
                                            </video>
                                        </div>
                                    ) : imageUrl ? (
                                        <div className="tutorial-media">
                                            <img
                                                src={imageUrl}
                                                alt={tutorial.title}
                                                loading="lazy"
                                            />
                                        </div>
                                    ) : (
                                        <div className="tutorial-media tutorial-text-cover">
                                            <Icon name="book-open" />
                                            <span>Panduan tertulis</span>
                                        </div>
                                    )}
                                    <div className="tutorial-card-body">
                                        <div className="tutorial-meta">
                                            <span className="tutorial-category">
                                                {tutorial.category ||
                                                    "Tanpa kategori"}
                                            </span>
                                            <span>
                                                <Icon
                                                    name={
                                                        hasVideo
                                                            ? "video"
                                                            : "file-alt"
                                                    }
                                                />
                                                {hasVideo ? "Video" : "Artikel"}
                                            </span>
                                        </div>
                                        <h3>{tutorial.title}</h3>
                                        <p className="tutorial-excerpt">
                                            {excerpt(tutorial.content)}
                                        </p>
                                        <details className="tutorial-details">
                                            <summary>Baca selengkapnya</summary>
                                            <div>{tutorial.content}</div>
                                        </details>
                                    </div>
                                    <footer className="tutorial-card-footer">
                                        <time>
                                            <Icon name="calendar" />
                                            {dateLabel(tutorial.created_at)}
                                        </time>
                                        <div className="tutorial-actions">
                                            <Button
                                                variant="info"
                                                onClick={() =>
                                                    openEdit(tutorial)
                                                }
                                            >
                                                <Icon name="pen" />
                                                Edit
                                            </Button>
                                            <Button
                                                variant="danger"
                                                onClick={() =>
                                                    removeTutorial(tutorial)
                                                }
                                            >
                                                <Icon name="trash" />
                                                Hapus
                                            </Button>
                                        </div>
                                    </footer>
                                </article>
                            );
                        })}
                    </div>
                ) : (
                    <div className="tutorial-empty">
                        <Icon name="book-open" />
                        <h3>
                            {loading
                                ? "Memuat tutorial..."
                                : "Belum ada tutorial"}
                        </h3>
                        <p>
                            {loading
                                ? "Daftar panduan sedang dimuat."
                                : "Tambahkan panduan pertama melalui tombol di atas."}
                        </p>
                        {!loading ? (
                            <Button variant="success" onClick={openCreate}>
                                <Icon name="plus" />
                                Tambah Tutorial
                            </Button>
                        ) : null}
                    </div>
                )}
            </section>

            {editor ? (
                <Modal
                    title={
                        editor.mode === "edit"
                            ? "Edit Tutorial"
                            : "Tambah Tutorial"
                    }
                    size="large"
                    onClose={closeEditor}
                    closeDisabled={busy}
                >
                    <form
                        className="tutorial-form"
                        onSubmit={handleSubmit(submit)}
                    >
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        {editor.mode === "edit" &&
                        editor.tutorial.video_filename ? (
                            <p className="tutorial-current-media">
                                Video saat ini:{" "}
                                <strong>
                                    {editor.tutorial.video_filename}
                                </strong>
                                . Kosongkan upload video untuk
                                mempertahankannya.
                            </p>
                        ) : null}
                        <div className="tutorial-field">
                            <label htmlFor="tutorial-title">Judul</label>
                            <input
                                id="tutorial-title"
                                maxLength="200"
                                {...register("title", {
                                    required: true,
                                    maxLength: 200,
                                })}
                            />
                        </div>
                        <div className="tutorial-field">
                            <label htmlFor="tutorial-category">
                                Kategori (opsional)
                            </label>
                            <input
                                id="tutorial-category"
                                maxLength="100"
                                {...register("category", { maxLength: 100 })}
                            />
                        </div>
                        <div className="tutorial-field tutorial-content-field">
                            <label htmlFor="tutorial-content">
                                Isi tutorial
                            </label>
                            <textarea
                                id="tutorial-content"
                                rows="7"
                                {...register("content", { required: true })}
                            />
                        </div>
                        <div className="tutorial-field">
                            <label htmlFor="tutorial-video">
                                Video (opsional)
                            </label>
                            <input
                                id="tutorial-video"
                                type="file"
                                accept=".mp4,.webm,.ogv,video/mp4,video/webm,video/ogg"
                                onChange={(event) =>
                                    setVideoFile(
                                        event.target.files?.[0] || null,
                                    )
                                }
                            />
                            <small>
                                MP4, WebM, OGV. Maksimal 100 MB. Jika diganti,
                                thumbnail otomatis diambil dari video kecuali
                                memilih thumbnail sendiri.
                            </small>
                        </div>
                        <div className="tutorial-field">
                            <label htmlFor="tutorial-thumbnail">
                                Thumbnail (opsional)
                            </label>
                            <input
                                id="tutorial-thumbnail"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) =>
                                    setThumbnailFile(
                                        event.target.files?.[0] || null,
                                    )
                                }
                            />
                            <small>
                                JPG, PNG, WebP, maksimal 5 MB. Saat edit tanpa
                                unggah media baru, thumbnail lama dipertahankan.
                            </small>
                        </div>
                        {progress ? (
                            <div
                                className="tutorial-progress"
                                role="status"
                                aria-live="polite"
                            >
                                <div className="tutorial-progress-track">
                                    <span
                                        style={{
                                            width: `${progress.percent}%`,
                                        }}
                                    />
                                </div>
                                <p>{progress.label}</p>
                            </div>
                        ) : null}
                        <div className="tutorial-form-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={closeEditor}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="success"
                                type="submit"
                                loading={busy}
                            >
                                <Icon name="save" />
                                Simpan Tutorial
                            </Button>
                        </div>
                    </form>
                </Modal>
            ) : null}
        </div>
    );
}
