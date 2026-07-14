export const removeAccents = (text: string | undefined) =>
    text?.normalize("NFD").replace(/[\u0300-\u036f]/g, "") ?? "";

export const textToCompare = (text: string | undefined | null) =>
    text ? removeAccents(text).toLowerCase().trim() : "";