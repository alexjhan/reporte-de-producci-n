import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { google, type sheets_v4 } from "googleapis";
import type { Equipo, EquipoNuevo, RegistroAvance } from "../shared/types.ts";
import { DATA_DIR, config } from "./config.ts";
import { normalizarFecha } from "./fechas.ts";

export interface Almacen {
  listarEquipos(): Promise<Equipo[]>;
  crearEquipos(nuevos: EquipoNuevo[]): Promise<Equipo[]>;
  actualizarEquipo(id: string, cambios: EquipoNuevo): Promise<Equipo>;
  eliminarEquipo(id: string): Promise<void>;
  registrarAvance(registro: Omit<RegistroAvance, "area" | "equipo" | "serie">): Promise<Equipo>;
  historial(equipoId?: string): Promise<RegistroAvance[]>;
}

export class NoEncontrado extends Error {}

const nuevoId = () => `EQ-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

const crearDesde = (n: EquipoNuevo): Equipo => ({ ...n, id: nuevoId(), avance: 0, fechaAvance: "", actualizadoPor: "" });

/** Cola sencilla para que las escrituras no se pisen entre sí. */
const crearCola = () => {
  let cola: Promise<unknown> = Promise.resolve();
  return <T>(tarea: () => Promise<T>): Promise<T> => {
    const resultado = cola.then(tarea, tarea);
    cola = resultado.catch(() => undefined);
    return resultado;
  };
};

/* ------------------------------------------------------------------ */
/* Almacén local (archivo JSON). Se usa si Google Sheets no está       */
/* configurado, para poder probar la aplicación sin credenciales.      */
/* ------------------------------------------------------------------ */
class AlmacenLocal implements Almacen {
  private archivo = path.join(DATA_DIR, "datos-locales.json");
  private enCola = crearCola();

  private leer(): { equipos: Equipo[]; historial: RegistroAvance[] } {
    if (!fs.existsSync(this.archivo)) return { equipos: [], historial: [] };
    return JSON.parse(fs.readFileSync(this.archivo, "utf8"));
  }

  private guardar(datos: { equipos: Equipo[]; historial: RegistroAvance[] }) {
    fs.writeFileSync(this.archivo, JSON.stringify(datos, null, 2));
  }

  async listarEquipos() {
    return this.leer().equipos;
  }

  crearEquipos(nuevos: EquipoNuevo[]) {
    return this.enCola(async () => {
      const datos = this.leer();
      const creados = nuevos.map(crearDesde);
      datos.equipos.push(...creados);
      this.guardar(datos);
      return creados;
    });
  }

  actualizarEquipo(id: string, cambios: EquipoNuevo) {
    return this.enCola(async () => {
      const datos = this.leer();
      const equipo = datos.equipos.find((e) => e.id === id);
      if (!equipo) throw new NoEncontrado("Equipo no encontrado");
      Object.assign(equipo, cambios);
      this.guardar(datos);
      return equipo;
    });
  }

  eliminarEquipo(id: string) {
    return this.enCola(async () => {
      const datos = this.leer();
      const antes = datos.equipos.length;
      datos.equipos = datos.equipos.filter((e) => e.id !== id);
      if (datos.equipos.length === antes) throw new NoEncontrado("Equipo no encontrado");
      this.guardar(datos);
    });
  }

  registrarAvance(r: Omit<RegistroAvance, "area" | "equipo" | "serie">) {
    return this.enCola(async () => {
      const datos = this.leer();
      const equipo = datos.equipos.find((e) => e.id === r.equipoId);
      if (!equipo) throw new NoEncontrado("Equipo no encontrado");
      equipo.avance = r.avance;
      equipo.fechaAvance = r.fecha;
      equipo.actualizadoPor = r.usuario;
      datos.historial.push({ ...r, area: equipo.area, equipo: equipo.nombre, serie: equipo.serie });
      this.guardar(datos);
      return equipo;
    });
  }

  async historial(equipoId?: string) {
    const h = this.leer().historial;
    return equipoId ? h.filter((x) => x.equipoId === equipoId) : h;
  }
}

/* ------------------------------------------------------------------ */
/* Almacén Google Sheets                                               */
/* ------------------------------------------------------------------ */
const HOJA_PLAN = "Planificacion";
const HOJA_HIST = "Historial";
const CAB_PLAN = ["ID", "Área", "Equipo", "Serie", "Cantidad", "Fecha inicio", "Fecha entrega", "Avance %", "Fecha avance", "Actualizado por"];
const CAB_HIST = ["Fecha registro", "ID equipo", "Área", "Equipo", "Serie", "Avance %", "Usuario", "Observación"];

const aFila = (e: Equipo) => [e.id, e.area, e.nombre, e.serie, e.cantidad, e.inicio, e.entrega, e.avance, e.fechaAvance, e.actualizadoPor];

const texto = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
const numero = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(texto(v).replace("%", "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const deFila = (f: unknown[]): Equipo => ({
  id: texto(f[0]),
  area: texto(f[1]),
  nombre: texto(f[2]),
  serie: texto(f[3]),
  cantidad: numero(f[4]),
  inicio: normalizarFecha(f[5]),
  entrega: normalizarFecha(f[6]),
  avance: Math.min(100, Math.max(0, numero(f[7]))),
  fechaAvance: texto(f[8]),
  actualizadoPor: texto(f[9]),
});

class AlmacenSheets implements Almacen {
  private api: sheets_v4.Sheets;
  private id = config.sheetId;
  private enCola = crearCola();
  private listo: Promise<Record<string, number>> | null = null;
  private cache: { equipos: Equipo[]; hasta: number } | null = null;

  constructor() {
    const auth = new google.auth.GoogleAuth({
      keyFile: config.credenciales,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    this.api = google.sheets({ version: "v4", auth });
  }

  /** Crea las pestañas y encabezados si no existen. Devuelve los sheetId por nombre. */
  private preparar() {
    this.listo ??= (async () => {
      const info = await this.api.spreadsheets.get({ spreadsheetId: this.id });
      const existentes = new Map(
        (info.data.sheets ?? []).map((s) => [s.properties?.title ?? "", s.properties?.sheetId ?? 0]),
      );
      const faltantes = [HOJA_PLAN, HOJA_HIST].filter((h) => !existentes.has(h));
      if (faltantes.length) {
        const r = await this.api.spreadsheets.batchUpdate({
          spreadsheetId: this.id,
          requestBody: { requests: faltantes.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) },
        });
        for (const rep of r.data.replies ?? []) {
          const p = rep.addSheet?.properties;
          if (p?.title) existentes.set(p.title, p.sheetId ?? 0);
        }
      }
      await this.api.spreadsheets.values.batchUpdate({
        spreadsheetId: this.id,
        requestBody: {
          valueInputOption: "RAW",
          data: [
            { range: `${HOJA_PLAN}!A1:J1`, values: [CAB_PLAN] },
            { range: `${HOJA_HIST}!A1:H1`, values: [CAB_HIST] },
          ],
        },
      });
      return Object.fromEntries(existentes);
    })().catch((e) => {
      this.listo = null;
      throw e;
    });
    return this.listo;
  }

  /** Lee todas las filas de planificación junto con su número de fila real. */
  private async leerFilas() {
    await this.preparar();
    const r = await this.api.spreadsheets.values.get({
      spreadsheetId: this.id,
      range: `${HOJA_PLAN}!A2:J`,
      valueRenderOption: "UNFORMATTED_VALUE",
    });
    return (r.data.values ?? [])
      .map((f, i) => ({ fila: i + 2, equipo: deFila(f) }))
      .filter((x) => x.equipo.id);
  }

  async listarEquipos() {
    if (this.cache && this.cache.hasta > Date.now()) return this.cache.equipos;
    const equipos = (await this.leerFilas()).map((x) => x.equipo);
    this.cache = { equipos, hasta: Date.now() + 5000 };
    return equipos;
  }

  private async buscar(id: string) {
    const encontrado = (await this.leerFilas()).find((x) => x.equipo.id === id);
    if (!encontrado) throw new NoEncontrado("Equipo no encontrado");
    return encontrado;
  }

  private async escribirFila(fila: number, e: Equipo) {
    await this.api.spreadsheets.values.update({
      spreadsheetId: this.id,
      range: `${HOJA_PLAN}!A${fila}:J${fila}`,
      valueInputOption: "RAW",
      requestBody: { values: [aFila(e)] },
    });
  }

  private escribir<T>(tarea: () => Promise<T>) {
    return this.enCola(async () => {
      this.cache = null;
      try {
        return await tarea();
      } finally {
        this.cache = null;
      }
    });
  }

  crearEquipos(nuevos: EquipoNuevo[]) {
    return this.escribir(async () => {
      await this.preparar();
      const creados = nuevos.map(crearDesde);
      await this.api.spreadsheets.values.append({
        spreadsheetId: this.id,
        range: `${HOJA_PLAN}!A:J`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: creados.map(aFila) },
      });
      return creados;
    });
  }

  actualizarEquipo(id: string, cambios: EquipoNuevo) {
    return this.escribir(async () => {
      const { fila, equipo } = await this.buscar(id);
      const actualizado = { ...equipo, ...cambios };
      await this.escribirFila(fila, actualizado);
      return actualizado;
    });
  }

  eliminarEquipo(id: string) {
    return this.escribir(async () => {
      const ids = await this.preparar();
      const { fila } = await this.buscar(id);
      await this.api.spreadsheets.batchUpdate({
        spreadsheetId: this.id,
        requestBody: {
          requests: [{ deleteDimension: { range: { sheetId: ids[HOJA_PLAN], dimension: "ROWS", startIndex: fila - 1, endIndex: fila } } }],
        },
      });
    });
  }

  registrarAvance(r: Omit<RegistroAvance, "area" | "equipo" | "serie">) {
    return this.escribir(async () => {
      const { fila, equipo } = await this.buscar(r.equipoId);
      const actualizado: Equipo = { ...equipo, avance: r.avance, fechaAvance: r.fecha, actualizadoPor: r.usuario };
      await this.escribirFila(fila, actualizado);
      await this.api.spreadsheets.values.append({
        spreadsheetId: this.id,
        range: `${HOJA_HIST}!A:H`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [[r.fecha, equipo.id, equipo.area, equipo.nombre, equipo.serie, r.avance, r.usuario, r.observacion]] },
      });
      return actualizado;
    });
  }

  async historial(equipoId?: string) {
    await this.preparar();
    const r = await this.api.spreadsheets.values.get({
      spreadsheetId: this.id,
      range: `${HOJA_HIST}!A2:H`,
      valueRenderOption: "UNFORMATTED_VALUE",
    });
    const h: RegistroAvance[] = (r.data.values ?? []).map((f) => ({
      fecha: texto(f[0]),
      equipoId: texto(f[1]),
      area: texto(f[2]),
      equipo: texto(f[3]),
      serie: texto(f[4]),
      avance: numero(f[5]),
      usuario: texto(f[6]),
      observacion: texto(f[7]),
    }));
    return equipoId ? h.filter((x) => x.equipoId === equipoId) : h;
  }
}

export const almacen: Almacen = config.usarSheets ? new AlmacenSheets() : new AlmacenLocal();
