import { useEffect, useState } from "react";
import { api } from "../api/axios";
import ApiAction from "../components/ApiAction/ApiAction";
import Button from "../components/Button/Button";
import DataPreview from "../components/DataPreview/DataPreview";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Module.css";

export default function Module({ title, description, endpoint, actions = [] }) {
    const [result, setResult] = useState({
        endpoint: "",
        data: null,
        error: "",
    });
    const [reloadKey, setReloadKey] = useState(0);
    const current = result.endpoint === endpoint;
    const data = current ? result.data : null;
    const error = current ? result.error : "";

    useEffect(() => {
        let active = true;

        if (!endpoint)
            return () => {
                active = false;
            };

        api.get(endpoint)
            .then((response) => {
                if (active) setResult({ endpoint, data: response, error: "" });
            })
            .catch((cause) => {
                if (active)
                    setResult({ endpoint, data: null, error: cause.message });
            });

        return () => {
            active = false;
        };
    }, [endpoint, reloadKey]);

    return (
        <div>
            <PageHeader
                title={title}
                description={description}
                actions={
                    endpoint ? (
                        <Button
                            variant="secondary"
                            onClick={() => setReloadKey((key) => key + 1)}
                        >
                            Muat ulang
                        </Button>
                    ) : null
                }
            />
            {!endpoint ? (
                <section className="module-card">
                    <h2>Modul siap dipindahkan</h2>
                    <p>
                        Tampilan dan aksi modul ini mengikuti Center lama.
                        Endpoint API spesifiknya akan ditambahkan pada migrasi
                        modul berikutnya.
                    </p>
                </section>
            ) : (
                <section className="module-card">
                    {error ? (
                        <p className="page-error" role="alert">
                            {error}
                        </p>
                    ) : null}
                    {!data && !error ? (
                        <p className="page-loading">Memuat data...</p>
                    ) : null}
                    {data ? <DataPreview data={data} /> : null}
                </section>
            )}
            {actions.length ? (
                <section className="module-actions">
                    <h2>Aksi API</h2>
                    <div>
                        {actions.map((action) => (
                            <ApiAction
                                key={`${action.method || "POST"}-${action.path}-${action.label}`}
                                {...action}
                                onSuccess={() => setReloadKey((key) => key + 1)}
                            />
                        ))}
                    </div>
                </section>
            ) : null}
        </div>
    );
}
