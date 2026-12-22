export function titleCase(value) {
    return String(value || "-")
        .toLocaleLowerCase("id-ID")
        .replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("id-ID"));
}
