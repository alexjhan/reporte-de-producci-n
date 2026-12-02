const pad = (n: number) => String(n).padStart(2, "0");

const valida = (y: number, m: number, d: number) => {
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
};

/**
 * Convierte cualquier valor de fecha que venga de Excel o Google Sheets
 * a "YYYY-MM-DD". Acepta Date, número de serie (Excel/Sheets),
 * "YYYY-MM-DD" y "DD/MM/YYYY" (o con guiones). Devuelve "" si no es válida.
 */
export const normalizarFecha = (valor: unknown): string => {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return `${valor.getUTCFullYear()}-${pad(valor.getUTCMonth() + 1)}-${pad(valor.getUTCDate())}`;
  }
  if (typeof valor === "number" && Number.isFinite(valor)) {
    // Serie de fecha: días desde 1899-12-30
    const f = new Date(Date.UTC(1899, 11, 30) + Math.round(valor) * 86400000);
    return normalizarFecha(f);
  }
  if (typeof valor !== "string") return "";
  const texto = valor.trim();
  let m = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m && valida(+m[1], +m[2], +m[3])) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = texto.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m && valida(+m[3], +m[2], +m[1])) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return "";
};
