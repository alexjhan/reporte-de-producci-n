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

/** Colores al estilo de las etiquetas de Notion. */
export const ESTILO_ESTADO: Record<
  EstadoEquipo,
  { etiqueta: string; barra: string; relleno: string; punto: string; tag: string }
> = {
  completado: {
    etiqueta: "Completado",
    barra: "bg-[#eef6ef] border-[#cfe5d1]",
    relleno: "bg-[#b9dcbc]",
    punto: "bg-[#448361]",
    tag: "bg-[#dbeddb] text-[#1c3829]",
  },
  "en-curso": {
    etiqueta: "En curso",
    barra: "bg-[#eef5fa] border-[#cde2ee]",
    relleno: "bg-[#b4d4e8]",
    punto: "bg-[#337ea9]",
    tag: "bg-[#d3e5ef] text-[#183347]",
  },
  "en-riesgo": {
    etiqueta: "En riesgo",
    barra: "bg-[#fcf3ea] border-[#f3dcc5]",
    relleno: "bg-[#f3c9a2]",
    punto: "bg-[#d9730d]",
    tag: "bg-[#fadec9] text-[#49290e]",
  },
  atrasado: {
    etiqueta: "Atrasado",
    barra: "bg-[#fdf0ee] border-[#f6d4cf]",
    relleno: "bg-[#f5bcb3]",
    punto: "bg-[#d44c47]",
    tag: "bg-[#ffe2dd] text-[#5d1715]",
  },
  pendiente: {
    etiqueta: "Por iniciar",
    barra: "bg-[#f4f4f2] border-[#e3e2e0]",
    relleno: "bg-[#d9d8d5]",
    punto: "bg-[#9b9a97]",
    tag: "bg-[#e3e2e0] text-[#32302c]",
  },
};
