import ExcelJS from "exceljs";
import { AREAS, type FilaImportada, type ResultadoImportacion } from "../shared/types.ts";
import { normalizarFecha } from "./fechas.ts";

const COLUMNAS = ["Área", "Equipo", "Serie", "Cantidad", "Fecha inicio", "Fecha entrega"] as const;

const clave = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

/** Sinónimos aceptados para cada encabezado del Excel. */
const SINONIMOS: Record<string, (typeof COLUMNAS)[number]> = {
  area: "Área",
  equipo: "Equipo",
  nombre: "Equipo",
  nombredelequipo: "Equipo",
  serie: "Serie",
  cantidad: "Cantidad",
  fechainicio: "Fecha inicio",
  fechadeinicio: "Fecha inicio",
  inicio: "Fecha inicio",
  fechaentrega: "Fecha entrega",
  fechadeentrega: "Fecha entrega",
  entrega: "Fecha entrega",
  fin: "Fecha entrega",
};

const areaPorClave = new Map(AREAS.map((a) => [clave(a), a as string]));

/** Extrae el valor "simple" de una celda de ExcelJS (resuelve fórmulas, texto enriquecido, etc.). */
const valorCelda = (v: ExcelJS.CellValue): unknown => {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) return valorCelda(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return v.text;
  }
  return v;
};

export const generarPlantilla = async () => {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Planificacion", { views: [{ state: "frozen", ySplit: 1 }] });
  hoja.columns = [
    { header: "Área", key: "area", width: 24 },
    { header: "Equipo", key: "equipo", width: 32 },
    { header: "Serie", key: "serie", width: 14 },
    { header: "Cantidad", key: "cantidad", width: 11 },
    { header: "Fecha inicio", key: "inicio", width: 14, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Fecha entrega", key: "entrega", width: 14, style: { numFmt: "dd/mm/yyyy" } },
  ];
  hoja.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  hoja.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A1D23" } };
  hoja.addRow({ area: "Laser", equipo: "Corte láser TRUMPF", serie: "LF-2401", cantidad: 12, inicio: new Date(Date.UTC(2026, 0, 8)), entrega: new Date(Date.UTC(2026, 0, 22)) });
  hoja.addRow({ area: "Habilitado", equipo: "Unidad hidráulica UH-40", serie: "UH-4018", cantidad: 8, inicio: new Date(Date.UTC(2026, 0, 10)), entrega: new Date(Date.UTC(2026, 0, 28)) });

  const listas = libro.addWorksheet("Areas");
  AREAS.forEach((a, i) => (listas.getCell(i + 1, 1).value = a));
  listas.state = "veryHidden";
  for (let r = 2; r <= 1000; r++) {
    hoja.getCell(`A${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`Areas!$A$1:$A$${AREAS.length}`],
      showErrorMessage: true,
      error: "Elija un área de la lista",
    };
  }
  return Buffer.from(await libro.xlsx.writeBuffer());
};

export const leerExcel = async (buffer: Buffer): Promise<ResultadoImportacion> => {
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    return { filas: [], errores: [{ fila: 0, mensaje: "El archivo no es un Excel (.xlsx) válido" }] };
  }
  const hoja = libro.worksheets.find((h) => h.state === "visible" && h.rowCount > 0);
  if (!hoja) return { filas: [], errores: [{ fila: 0, mensaje: "El archivo no tiene datos" }] };

  // Busca la fila de encabezados dentro de las primeras 10 filas
  let filaCab = 0;
  let mapa = new Map<(typeof COLUMNAS)[number], number>();
  for (let r = 1; r <= Math.min(10, hoja.rowCount) && !filaCab; r++) {
    const m = new Map<(typeof COLUMNAS)[number], number>();
    hoja.getRow(r).eachCell((celda, col) => {
      const c = SINONIMOS[clave(String(valorCelda(celda.value) ?? ""))];
      if (c && !m.has(c)) m.set(c, col);
    });
    if (m.size >= 4) {
      filaCab = r;
      mapa = m;
    }
  }
  const faltan = COLUMNAS.filter((c) => !mapa.has(c));
  if (!filaCab || faltan.length) {
    return { filas: [], errores: [{ fila: 0, mensaje: `Faltan columnas: ${faltan.join(", ")}. Use la plantilla.` }] };
  }

  const resultado: ResultadoImportacion = { filas: [], errores: [] };
  for (let r = filaCab + 1; r <= hoja.rowCount; r++) {
    const fila = hoja.getRow(r);
    const v = (c: (typeof COLUMNAS)[number]) => valorCelda(fila.getCell(mapa.get(c)!).value);
    const crudo = COLUMNAS.map(v);
    if (crudo.every((x) => x === null || x === undefined || String(x).trim() === "")) continue;

    const errores: string[] = [];
    const area = areaPorClave.get(clave(String(v("Área") ?? "")));
    if (!area) errores.push(`área "${v("Área") ?? ""}" no existe`);
    const nombre = String(v("Equipo") ?? "").trim();
    if (!nombre) errores.push("falta el equipo");
    const serie = String(v("Serie") ?? "").trim();
    const cantidad = Number(v("Cantidad"));
    if (!Number.isFinite(cantidad) || cantidad <= 0) errores.push("cantidad inválida");
    const inicio = normalizarFecha(v("Fecha inicio"));
    const entrega = normalizarFecha(v("Fecha entrega"));
    if (!inicio) errores.push("fecha de inicio inválida");
    if (!entrega) errores.push("fecha de entrega inválida");
    if (inicio && entrega && entrega < inicio) errores.push("la entrega es anterior al inicio");

    if (errores.length) resultado.errores.push({ fila: r, mensaje: errores.join("; ") });
    else resultado.filas.push({ fila: r, area: area!, nombre, serie, cantidad: Math.round(cantidad), inicio, entrega } satisfies FilaImportada);
  }
  return resultado;
};
