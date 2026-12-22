export function dateToday() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
}

export function monthToday() {
    return dateToday().slice(0, 7);
}

export function dateLabel(value, options = {}) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return String(value);

    const { time = true, dateStyle, timeStyle = "short", month = "short" } = options;
    const formatOptions = dateStyle
        ? { dateStyle, ...(time ? { timeStyle } : {}) }
        : {
              day: "2-digit",
              month,
              year: "numeric",
              ...(time ? { hour: "2-digit", minute: "2-digit" } : {}),
          };
    return new Intl.DateTimeFormat("id-ID", formatOptions).format(date);
}

export function dateOnly(value, options = {}) {
    return dateLabel(value, { ...options, time: false });
}

export function dateSlash(value) {
    return dateOnly(value, { month: "2-digit" });
}
