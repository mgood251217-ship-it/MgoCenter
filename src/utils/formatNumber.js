const formatters = new Map();

export function formatNumber(value, maximumFractionDigits = 3) {
    const fractionDigits = Math.max(0, Math.min(20, Number(maximumFractionDigits) || 0));
    let formatter = formatters.get(fractionDigits);
    if (!formatter) {
        formatter = new Intl.NumberFormat("id-ID", {
            maximumFractionDigits: fractionDigits,
        });
        formatters.set(fractionDigits, formatter);
    }
    return formatter.format(Number(value) || 0);
}
