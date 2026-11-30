/** Persian number formatting helpers (ModamFaNum renders Persian digits). */

export const faNum = (n: number | string, digits = 0): string =>
  Number(n).toLocaleString("fa-IR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

/** Toman with thousand separators */
export const toman = (n: number): string => faNum(Math.round(n));

/** Compact billion/million Toman */
export const tomanShort = (n: number): string => {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${faNum(n / 1e9, 2)} میلیارد`;
  if (abs >= 1e6) return `${faNum(n / 1e6, 1)} میلیون`;
  return faNum(n);
};

export const pct = (n: number, digits = 1): string =>
  `${n >= 0 ? "+" : ""}${faNum(n, digits)}٪`;

export const faDate = (iso: string): string => {
  try {
    return new Date(iso).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
};
