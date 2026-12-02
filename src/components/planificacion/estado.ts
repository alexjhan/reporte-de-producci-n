import type { Equipo } from "@shared/types";
import { aDia, hoyIso } from "@/lib/fechas";

export type EstadoEquipo = "completado" | "atrasado" | "en-riesgo" | "en-curso" | "pendiente";

/** Compara el avance real con el avance esperado según las fechas planificadas. */
export const estadoDe = (e: Equipo, hoy = hoyIso()): EstadoEquipo => {
  if (e.avance >= 100) return "completado";
  const h = aDia(hoy);
  const ini = aDia(e.inicio);
  const fin = aDia(e.entrega);
  if (h > fin) return "atrasado";
  if (h < ini) return "pendiente";
  const esperado = ((h - ini + 1) / (fin - ini + 1)) * 100;
  return e.avance + 15 < esperado ? "en-riesgo" : "en-curso";
};

export const ESTILO_ESTADO: Record<EstadoEquipo, { etiqueta: string; barra: string; relleno: string; punto: string }> = {
  completado: { etiqueta: "Completado", barra: "bg-emerald-100 border-emerald-300", relleno: "bg-emerald-500", punto: "bg-emerald-500" },
  "en-curso": { etiqueta: "En curso", barra: "bg-sky-100 border-sky-300", relleno: "bg-sky-500", punto: "bg-sky-500" },
  "en-riesgo": { etiqueta: "En riesgo", barra: "bg-amber-100 border-amber-300", relleno: "bg-amber-500", punto: "bg-amber-500" },
  atrasado: { etiqueta: "Atrasado", barra: "bg-red-100 border-red-300", relleno: "bg-red-500", punto: "bg-red-500" },
  pendiente: { etiqueta: "Por iniciar", barra: "bg-slate-100 border-slate-300", relleno: "bg-slate-400", punto: "bg-slate-400" },
};
