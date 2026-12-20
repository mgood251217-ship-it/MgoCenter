import Button from "../Button/Button";
import Icon from "../Icon/Icon";
import "./Pagination.css";

export default function Pagination({
    page,
    totalPages,
    onPageChange,
    loading = false,
    ariaLabel = "Pagination",
    summary,
    showNumbers = false,
    showWhenSinglePage = false,
    className = "",
}) {
    const currentPage = Number(page) || 1;
    const pageCount = Number(totalPages) || 1;

    if (!showWhenSinglePage && pageCount <= 1) return null;

    const firstVisiblePage = Math.max(1, currentPage - 2);
    const lastVisiblePage = Math.min(pageCount, currentPage + 2);
    const visiblePages = Array.from(
        { length: Math.max(0, lastVisiblePage - firstVisiblePage + 1) },
        (_, index) => firstVisiblePage + index,
    );

    return (
        <nav
            className={`pagination ${className}`.trim()}
            aria-label={ariaLabel}
        >
            {summary ? <div className="pagination-summary">{summary}</div> : null}
            <div className="pagination-controls">
                <Button
                    variant="secondary"
                    aria-label="Halaman sebelumnya"
                    disabled={loading || currentPage <= 1}
                    onClick={() => onPageChange(currentPage - 1)}
                >
                    <Icon name="arrow-left" />
                    <span>Sebelumnya</span>
                </Button>
                {showNumbers ? (
                    visiblePages.map((value) => (
                        <Button
                            key={value}
                            variant={
                                value === currentPage ? "primary" : "secondary"
                            }
                            aria-label={`Halaman ${value}`}
                            aria-current={
                                value === currentPage ? "page" : undefined
                            }
                            disabled={loading}
                            onClick={() => onPageChange(value)}
                        >
                            {value}
                        </Button>
                    ))
                ) : (
                    <span aria-live="polite">
                        Halaman {currentPage} dari {pageCount}
                    </span>
                )}
                <Button
                    variant="secondary"
                    aria-label="Halaman berikutnya"
                    disabled={loading || currentPage >= pageCount}
                    onClick={() => onPageChange(currentPage + 1)}
                >
                    <span>Berikutnya</span>
                    <Icon name="arrow-right" />
                </Button>
            </div>
        </nav>
    );
}
