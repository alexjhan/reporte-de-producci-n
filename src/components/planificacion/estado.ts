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

/** Colores de estado de GitHub (Primer): etiquetas, barras y puntos. */
export const ESTILO_ESTADO: Record<
  EstadoEquipo,
  { etiqueta: string; barra: string; relleno: string; punto: string; tag: string }
> = {
  completado: {
    etiqueta: "Completado",
    barra: "bg-[#dafbe1] border-[#1a7f37]/40",
    relleno: "bg-[#4ac26b]",
    punto: "bg-[#1a7f37]",
    tag: "border-[#1a7f37]/40 bg-[#dafbe1] text-[#1a7f37]",
  },
  "en-curso": {
    etiqueta: "En curso",
    barra: "bg-[#ddf4ff] border-[#0969da]/40",
    relleno: "bg-[#54aeff]",
    punto: "bg-[#0969da]",
    tag: "border-[#0969da]/40 bg-[#ddf4ff] text-[#0969da]",
  },
  "en-riesgo": {
    etiqueta: "En riesgo",
    barra: "bg-[#fff8c5] border-[#9a6700]/40",
    relleno: "bg-[#d4a72c]",
    punto: "bg-[#9a6700]",
    tag: "border-[#9a6700]/40 bg-[#fff8c5] text-[#9a6700]",
  },
  atrasado: {
    etiqueta: "Atrasado",
    barra: "bg-[#ffebe9] border-[#d1242f]/40",
    relleno: "bg-[#ff8182]",
    punto: "bg-[#d1242f]",
    tag: "border-[#d1242f]/40 bg-[#ffebe9] text-[#d1242f]",
  },
  pendiente: {
    etiqueta: "Por iniciar",
    barra: "bg-[#f6f8fa] border-[#d1d9e0]",
    relleno: "bg-[#d1d9e0]",
    punto: "bg-[#818b98]",
    tag: "border-[#d1d9e0] bg-[#f6f8fa] text-[#59636e]",
  },
};
