const isAllowedHost = (hostname: string) => {
  const normalizedHostname = hostname.toLowerCase();

  return (
    normalizedHostname === "onedrive.live.com" ||
    normalizedHostname === "1drv.ms" ||
    normalizedHostname === "sharepoint.com" ||
    normalizedHostname.endsWith(".sharepoint.com")
  );
};

export const getEvidenceUrlError = (value?: string | null): string | null => {
  if (!value?.trim()) return null;

  try {
    const url = new URL(value.trim());

    if (!["http:", "https:"].includes(url.protocol)) {
      return "La evidencia debe usar una URL http:// o https://.";
    }

    if (!isAllowedHost(url.hostname)) {
      return "La evidencia debe ser un enlace de OneDrive o SharePoint.";
    }

    return null;
  } catch {
    return "Ingresa una URL válida de OneDrive o SharePoint.";
  }
};

export const isAllowedEvidenceUrl = (value?: string | null) =>
  !getEvidenceUrlError(value);

export const normalizeEvidenceUrl = (value?: string | null): string | undefined => {
  const trimmedValue = value?.trim();

  if (!trimmedValue) return undefined;

  return `${trimmedValue.split("?")[0]}?download=1`;
};
