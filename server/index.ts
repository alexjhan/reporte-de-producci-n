import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { AREAS, type EquipoNuevo, type EstadoServidor } from "../shared/types.ts";
import { iniciarSesion, puedeVerArea, requiereAdmin, requiereSesion } from "./auth.ts";
import { ROOT, config } from "./config.ts";
import { generarPlantilla, leerExcel } from "./excel.ts";
import { normalizarFecha } from "./fechas.ts";
import { NoEncontrado, almacen } from "./store.ts";

const app = express();
app.use(express.json({ limit: "2mb" }));
const subida = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

class ErrorDatos extends Error {}

/** Valida y limpia los datos de un equipo enviados por el cliente. */
const validarEquipo = (d: Record<string, unknown>): EquipoNuevo => {
  const area = String(d.area ?? "");
  if (!(AREAS as readonly string[]).includes(area)) throw new ErrorDatos("Área inválida");
  const nombre = String(d.nombre ?? "").trim();
  if (!nombre) throw new ErrorDatos("El nombre del equipo es obligatorio");
  const cantidad = Number(d.cantidad);
  if (!Number.isInteger(cantidad) || cantidad <= 0) throw new ErrorDatos("Cantidad inválida");
  const inicio = normalizarFecha(d.inicio);
  const entrega = normalizarFecha(d.entrega);
  if (!inicio || !entrega) throw new ErrorDatos("Fechas inválidas");
  if (entrega < inicio) throw new ErrorDatos("La fecha de entrega no puede ser anterior al inicio");
  return { area, nombre, serie: String(d.serie ?? "").trim(), cantidad, inicio, entrega };
};

const ruta =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

app.post("/api/login", (req, res) => {
  const sesion = iniciarSesion(String(req.body?.usuario ?? ""), String(req.body?.password ?? ""));
  if (!sesion) {
    res.status(401).json({ error: "Usuario o contraseña incorrectos" });
    return;
  }
  res.json(sesion);
});

app.use("/api", requiereSesion);

app.get("/api/sesion", (req, res) => {
  res.json({ usuario: req.usuario });
});

app.get("/api/estado", (_req, res) => {
  const estado: EstadoServidor = {
    modo: config.usarSheets ? "sheets" : "local",
    hojaUrl: config.usarSheets ? `https://docs.google.com/spreadsheets/d/${config.sheetId}/edit` : null,
    areas: [...AREAS],
  };
  res.json(estado);
});

app.get(
  "/api/equipos",
  ruta(async (req, res) => {
    const equipos = await almacen.listarEquipos();
    res.json(equipos.filter((e) => puedeVerArea(req.usuario!, e.area)));
  }),
);

app.post(
  "/api/equipos",
  requiereAdmin,
  ruta(async (req, res) => {
    const lista = Array.isArray(req.body) ? req.body : [req.body];
    if (!lista.length) throw new ErrorDatos("No hay equipos para guardar");
    const nuevos = lista.map((d, i) => {
      try {
        return validarEquipo(d ?? {});
      } catch (e) {
        throw new ErrorDatos(lista.length > 1 ? `Equipo ${i + 1}: ${(e as Error).message}` : (e as Error).message);
      }
    });
    res.status(201).json(await almacen.crearEquipos(nuevos));
  }),
);

app.put(
  "/api/equipos/:id",
  requiereAdmin,
  ruta(async (req, res) => {
    res.json(await almacen.actualizarEquipo(String(req.params.id), validarEquipo(req.body ?? {})));
  }),
);

app.delete(
  "/api/equipos/:id",
  requiereAdmin,
  ruta(async (req, res) => {
    await almacen.eliminarEquipo(String(req.params.id));
    res.status(204).end();
  }),
);

app.post(
  "/api/equipos/:id/avance",
  ruta(async (req, res) => {
    const id = String(req.params.id);
    const equipo = (await almacen.listarEquipos()).find((e) => e.id === id);
    if (!equipo) throw new NoEncontrado("Equipo no encontrado");
    if (!puedeVerArea(req.usuario!, equipo.area)) {
      res.status(403).json({ error: "Sólo puede registrar avance en su área" });
      return;
    }
    const avance = Number(req.body?.avance);
    if (!Number.isFinite(avance) || avance < 0 || avance > 100) throw new ErrorDatos("El avance debe estar entre 0 y 100");
    const actualizado = await almacen.registrarAvance({
      equipoId: id,
      avance: Math.round(avance * 10) / 10,
      fecha: new Date().toISOString(),
      usuario: req.usuario!.nombre,
      observacion: String(req.body?.observacion ?? "").trim().slice(0, 500),
    });
    res.json(actualizado);
  }),
);

app.get(
  "/api/equipos/:id/historial",
  ruta(async (req, res) => {
    const id = String(req.params.id);
    const equipo = (await almacen.listarEquipos()).find((e) => e.id === id);
    if (!equipo) throw new NoEncontrado("Equipo no encontrado");
    if (!puedeVerArea(req.usuario!, equipo.area)) {
      res.status(403).json({ error: "Sin acceso" });
      return;
    }
    const historial = await almacen.historial(id);
    res.json(historial.sort((a, b) => b.fecha.localeCompare(a.fecha)));
  }),
);

app.get(
  "/api/plantilla",
  requiereAdmin,
  ruta(async (_req, res) => {
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="plantilla-planificacion.xlsx"');
    res.send(await generarPlantilla());
  }),
);

app.post(
  "/api/importar",
  requiereAdmin,
  subida.single("archivo"),
  ruta(async (req, res) => {
    if (!req.file) throw new ErrorDatos("Adjunte un archivo Excel");
    res.json(await leerExcel(req.file.buffer));
  }),
);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

// En producción el mismo servidor entrega la aplicación web compilada (dist/)
const dist = path.join(ROOT, "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ErrorDatos) return void res.status(400).json({ error: err.message });
  if (err instanceof NoEncontrado) return void res.status(404).json({ error: err.message });
  if (err instanceof multer.MulterError) return void res.status(400).json({ error: "Archivo demasiado grande (máx. 10 MB)" });
  console.error(err);
  const mensaje = (err as { message?: string })?.message ?? "";
  res.status(500).json({
    error: config.usarSheets ? `Error al comunicarse con Google Sheets: ${mensaje}` : "Error interno del servidor",
  });
});

app.listen(config.port, "0.0.0.0", () => {
  console.log(`Servidor de producción escuchando en http://localhost:${config.port}`);
  console.log(
    config.usarSheets
      ? `Guardando datos en Google Sheets (${config.sheetId})`
      : "Google Sheets NO configurado: guardando en server/data/datos-locales.json (ver README)",
  );
});
