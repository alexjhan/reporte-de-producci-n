/** Utilidades de fecha para cadenas "YYYY-MM-DD" (sin problemas de zona horaria). */

export const DIA_MS = 86400000;

export const aDia = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DIA_MS;
};

export const deDia = (n: number) => new Date(n * DIA_MS).toISOString().slice(0, 10);

export const hoyIso = () => {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
};

const fmtCorta = new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", timeZone: "UTC" });
const fmtLarga = new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const fmtHora = new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const fechaCorta = (iso: string) => (iso ? fmtCorta.format(new Date(aDia(iso) * DIA_MS)).replace(/[-.]/g, " ").replace(/\s+/g, " ").trim() : "—");
export const fechaLarga = (iso: string) => (iso ? fmtLarga.format(new Date(aDia(iso) * DIA_MS)).replace(/[-.]/g, " ").replace(/\s+/g, " ").trim() : "—");
/** Para marcas de tiempo completas (ISO con hora), en hora local. */
export const fechaHora = (iso: string) => (iso ? fmtHora.format(new Date(iso)) : "—");
/** Día local (YYYY-MM-DD) de una marca de tiempo ISO. */
export const diaLocal = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
