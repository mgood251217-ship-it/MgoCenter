const formatters = new Map();

export function formatRupiah(value, maximumFractionDigits = 0) {
    const fractionDigits = Math.max(0, Math.min(2, Number(maximumFractionDigits) || 0));
    let formatter = formatters.get(fractionDigits);
    if (!formatter) {
        formatter = new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: fractionDigits,
        });
        formatters.set(fractionDigits, formatter);
    }
    return formatter.format(Number(value) || 0);
}
