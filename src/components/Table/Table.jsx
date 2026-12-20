import Input from "../Input/Input";
import { useMemo, useState } from "react";
import "./Table.css";

function formatValue(value) {
    if (value === null || value === undefined || value === "") return "-";
    if (typeof value === "boolean") return value ? "Ya" : "Tidak";
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
}

export default function Table({
    title,
    rows = [],
    children,
    className = "",
    wrapperClassName = "",
    scrollable = true,
    ...props
}) {
    if (children !== undefined) {
        return (
            <div
                className={`table-scroll ${scrollable ? "" : "table-scroll-contained"} ${wrapperClassName}`.trim()}
            >
                <table
                    className={`table-component ${className}`.trim()}
                    {...props}
                >
                    {children}
                </table>
            </div>
        );
    }
    const [query, setQuery] = useState("");
    const columns = useMemo(() => {
        const names = new Set();
        rows.forEach((row) => {
            if (row && typeof row === "object") {
                Object.keys(row).forEach((key) => names.add(key));
            }
        });
        return Array.from(names);
    }, [rows]);

    const filteredRows = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) return rows;
        return rows.filter((row) =>
            JSON.stringify(row).toLowerCase().includes(term),
        );
    }, [query, rows]);

    return (
        <section className="data-table-card">
            <header className="data-table-header">
                <div>
                    <h2>{title}</h2>
                    <span>{filteredRows.length} data</span>
                </div>
                <Input
                    aria-label={`Cari ${title}`}
                    placeholder="Cari..."
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
            </header>
            <div className="data-table-scroll">
                <table className="data-table">
                    <thead>
                        <tr>
                            {columns.map((column) => (
                                <th key={column}>{column}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filteredRows.map((row, index) => (
                            <tr
                                key={
                                    row?.id ||
                                    row?.user_id ||
                                    row?.store_id ||
                                    index
                                }
                            >
                                {columns.map((column) => (
                                    <td key={column}>
                                        {formatValue(row?.[column])}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {!filteredRows.length ? (
                <p className="data-table-empty">Tidak ada data yang cocok.</p>
            ) : null}
        </section>
    );
}
