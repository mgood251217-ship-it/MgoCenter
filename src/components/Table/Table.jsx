import { useMemo, useState } from "react";
import "./Table.css";

function normalizeValue(value) {
    if (value === null || value === undefined || value === "") return "-";
    if (typeof value === "boolean") return value ? "Ya" : "Tidak";
    return value;
}

function sortValue(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "number") return value;
    const text = String(value).trim();
    if (/^(Rp\s*)?-?[\d.,]+$/i.test(text)) {
        return Number(
            text.replace(/\./g, "").replace(/,/g, ".").replace(/[^\d.-]/g, ""),
        );
    }
    return text.toLocaleLowerCase("id");
}

export default function Table({
    title,
    columns,
    rows = [],
    children,
    className = "",
    wrapperClassName = "",
    scrollable = true,
    rowKey = "id",
    showNumber = false,
    numberOffset = 0,
    sortable = true,
    actions,
    footerRows = [],
    footerPlacement = "body",
    emptyMessage = "Tidak ada data.",
    size = "md",
    ...props
}) {
    const [sort, setSort] = useState({ key: null, direction: "asc" });

    const visibleRows = useMemo(() => {
        if (!sortable || !sort.key) return rows;
        const activeColumn = columns?.find((column) => column.key === sort.key);
        return [...rows].sort((left, right) => {
            const a = sortValue(
                activeColumn?.sortValue
                    ? activeColumn.sortValue(left)
                    : left?.[activeColumn?.sortKey || sort.key],
            );
            const b = sortValue(
                activeColumn?.sortValue
                    ? activeColumn.sortValue(right)
                    : right?.[activeColumn?.sortKey || sort.key],
            );
            if (a < b) return sort.direction === "asc" ? -1 : 1;
            if (a > b) return sort.direction === "asc" ? 1 : -1;
            return 0;
        });
    }, [rows, columns, sortable, sort]);

    function toggleSort(key) {
        if (!sortable || !key) return;
        setSort((current) => ({
            key,
            direction:
                current.key === key && current.direction === "asc"
                    ? "desc"
                    : "asc",
        }));
    }

    if (children !== undefined) {
        return (
            <div
                className={`table-scroll ${scrollable ? "" : "table-scroll-contained"} ${wrapperClassName}`.trim()}
            >
                <table
                    className={`table-component table-${size} ${className}`.trim()}
                    {...props}
                >
                    {children}
                </table>
            </div>
        );
    }

    const resolvedColumns =
        columns ||
        Array.from(
            rows.reduce((keys, row) => {
                Object.keys(row || {}).forEach((key) => keys.add(key));
                return keys;
            }, new Set()),
        ).map((key) => ({ key, title: key }));

    return (
        <div
            className={`table-scroll ${scrollable ? "" : "table-scroll-contained"} ${wrapperClassName}`.trim()}
        >
            {title ? <h2 className="table-title">{title}</h2> : null}
            <table
                className={`table-component table-${size} ${className}`.trim()}
                {...props}
            >
                <thead>
                    <tr>
                        {showNumber ? <th className="table-number">No.</th> : null}
                        {resolvedColumns.map((column) => (
                            (() => {
                                const canSort = sortable && column.sortable !== false;
                                const isSorted = sort.key === column.key;
                                return (
                            <th
                                key={column.key}
                                className={`${column.headerClassName || ""} ${canSort ? "is-sortable" : ""}`.trim()}
                                style={column.width ? { width: column.width } : undefined}
                                onClick={() => canSort && toggleSort(column.key)}
                                aria-sort={
                                    isSorted
                                        ? sort.direction === "asc"
                                            ? "ascending"
                                            : "descending"
                                        : canSort
                                          ? "none"
                                          : undefined
                                }
                            >
                                {column.headerRender
                                    ? column.headerRender()
                                    : column.title ?? column.label ?? column.key}
                                {isSorted ? (
                                    <span className="table-sort-indicator">
                                        {sort.direction === "asc" ? " ▲" : " ▼"}
                                    </span>
                                ) : null}
                            </th>
                                );
                            })()
                        ))}
                        {actions ? <th className="table-actions-heading">Aksi</th> : null}
                    </tr>
                </thead>
                <tbody>
                    {!visibleRows.length ? (
                        <tr>
                            <td
                                colSpan={
                                    resolvedColumns.length +
                                    (showNumber ? 1 : 0) +
                                    (actions ? 1 : 0)
                                }
                                className="table-empty"
                            >
                                {emptyMessage}
                            </td>
                        </tr>
                    ) : (
                        visibleRows.map((row, index) => (
                            <tr
                                key={
                                    typeof rowKey === "function"
                                        ? rowKey(row, index)
                                        : row?.[rowKey] ?? index
                                }
                            >
                                {showNumber ? (
                                    <td className="table-number">{numberOffset + index + 1}</td>
                                ) : null}
                                {resolvedColumns.map((column) => (
                                    <td
                                        key={column.key}
                                        className={column.className || ""}
                                        data-label={column.title ?? column.label ?? column.key}
                                    >
                                        {column.render
                                            ? column.render(row, index)
                                            : normalizeValue(row?.[column.key])}
                                    </td>
                                ))}
                                {actions ? (
                                    <td className="table-actions-cell">
                                        {actions(row, index)}
                                    </td>
                                ) : null}
                            </tr>
                        ))
                    )}
                    {footerPlacement === "body"
                        ? footerRows.map((footer, index) => (
                              <tr key={footer.key ?? `footer-${index}`} className={footer.className || ""}>
                                  {footer.cells.map((cell, cellIndex) => (
                                      <td key={cellIndex} colSpan={cell.colSpan} className={cell.className || ""}>{cell.content}</td>
                                  ))}
                              </tr>
                          ))
                        : null}
                </tbody>
                {footerPlacement === "tfoot" && footerRows.length ? (
                    <tfoot>
                        {footerRows.map((footer, index) => (
                            <tr key={footer.key ?? `footer-${index}`} className={footer.className || ""}>
                                {footer.cells.map((cell, cellIndex) => (
                                    <th key={cellIndex} colSpan={cell.colSpan} className={cell.className || ""}>{cell.content}</th>
                                ))}
                            </tr>
                        ))}
                    </tfoot>
                ) : null}
            </table>
        </div>
    );
}
