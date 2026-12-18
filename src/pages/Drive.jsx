import { useEffect, useState } from "react";
import { api } from "../api/axios";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Drive.css";

export default function Drive() {
    const [status, setStatus] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [connecting, setConnecting] = useState(false);

    useEffect(() => {
        let active = true;

        api.get("/drive/status")
            .then((data) => {
                if (active) setStatus(data);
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

    async function connectDrive() {
        setConnecting(true);
        setError("");
        try {
            const result = await api.post("/drive/connect", {});
            if (!result?.url)
                throw new Error("Tautan Google Drive tidak tersedia.");
            window.location.assign(result.url);
        } catch (cause) {
            setError(cause.message);
            setConnecting(false);
        }
    }

    return (
        <div className="drive-page">
            <PageHeader
                title="Google Drive - File Maklun"
                description="Hubungkan Drive pusat untuk menyimpan lampiran order Maklun."
            />

            <section className="drive-card">
                <div className="drive-card-heading">
                    <div className="drive-icon-wrap">
                        <Icon name="cloud" size={23} />
                    </div>
                    <div>
                        <h2>Status Google Drive</h2>
                        <p>
                            Integrasi penyimpanan file Maklun masih dalam tahap
                            percobaan publik.
                        </p>
                    </div>
                </div>

                {error ? (
                    <p className="page-error" role="alert">
                        {error}
                    </p>
                ) : null}
                {loading ? (
                    <p className="drive-muted">Memuat status koneksi...</p>
                ) : null}
                {!loading && status ? (
                    <>
                        <div
                            className={`drive-status${status.connected ? " is-connected" : ""}`}
                        >
                            <span className="drive-status-dot" />
                            {status.connected
                                ? "Akun Drive pusat sudah dihubungkan."
                                : "Akun Drive pusat belum dihubungkan."}
                        </div>

                        <div className="drive-redirect">
                            <span>
                                Authorized redirect URI di Google Cloud Console
                            </span>
                            <code>{status.redirect_uri}</code>
                        </div>

                        {!status.configured ? (
                            <p className="drive-not-configured">
                                Isi GOOGLE_DRIVE_CLIENT_ID dan
                                GOOGLE_DRIVE_CLIENT_SECRET di environment
                                Express, lalu restart aplikasi API.
                            </p>
                        ) : (
                            <Button onClick={connectDrive} loading={connecting}>
                                <Icon name="cloud" size={16} />
                                {status.connected
                                    ? "Hubungkan Ulang"
                                    : "Hubungkan Google Drive"}
                            </Button>
                        )}
                    </>
                ) : null}
            </section>
        </div>
    );
}
