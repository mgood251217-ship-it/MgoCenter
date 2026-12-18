import DataTable from "../DataTable/DataTable";
import "./DataPreview.css";

function collectSections(value, prefix = "") {
    if (Array.isArray(value)) {
        return value.length ? [{ title: prefix || "Data", rows: value }] : [];
    }
    if (!value || typeof value !== "object") return [];

    return Object.entries(value).flatMap(([key, item]) => {
        const title = prefix ? `${prefix} / ${key}` : key;
        if (Array.isArray(item)) {
            return item.length ? [{ title, rows: item }] : [];
        }
        if (item && typeof item === "object")
            return collectSections(item, title);
        return [];
    });
}

function collectScalar(value, prefix = "") {
    if (!value || typeof value !== "object") return [];
    return Object.entries(value).flatMap(([key, item]) => {
        const label = prefix ? `${prefix} / ${key}` : key;
        if (Array.isArray(item)) return [];
        if (item && typeof item === "object") return collectScalar(item, label);
        return [{ label, value: item }];
    });
}

export default function DataPreview({ data }) {
    const sections = collectSections(data);
    const scalar = collectScalar(data);

    if (!sections.length && !scalar.length) {
        return (
            <p className="data-preview-empty">
                Tidak ada data untuk ditampilkan.
            </p>
        );
    }

    return (
        <div className="data-preview">
            {scalar.length ? (
                <section className="data-preview-summary">
                    {scalar.map((item) => (
                        <article key={item.label}>
                            <span>{item.label}</span>
                            <strong>{String(item.value ?? "-")}</strong>
                        </article>
                    ))}
                </section>
            ) : null}
            {sections.map((section) => (
                <DataTable
                    key={section.title}
                    title={section.title}
                    rows={section.rows}
                />
            ))}
        </div>
    );
}
