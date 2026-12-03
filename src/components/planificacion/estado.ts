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

/**
 * Estados en blanco y negro (sin colores): se distinguen por tono de gris,
 * tipo de borde (continuo, discontinuo, grueso) y relleno.
 */
export const ESTILO_ESTADO: Record<
  EstadoEquipo,
  { etiqueta: string; barra: string; relleno: string; punto: string; tag: string }
> = {
  completado: {
    etiqueta: "Completado",
    barra: "bg-white border-[#1f2328]",
    relleno: "bg-[#afb8c1]",
    punto: "bg-[#1f2328]",
    tag: "border-[#1f2328] bg-[#1f2328] text-white",
  },
  "en-curso": {
    etiqueta: "En curso",
    barra: "bg-white border-[#818b98]",
    relleno: "bg-[#d1d9e0]",
    punto: "bg-[#818b98]",
    tag: "border-[#d1d9e0] bg-white text-[#1f2328]",
  },
  "en-riesgo": {
    etiqueta: "En riesgo",
    barra: "bg-white border-dashed border-[#1f2328]",
    relleno: "bg-[#d1d9e0]",
    punto: "border border-[#1f2328] bg-white",
    tag: "border-dashed border-[#1f2328] bg-white text-[#1f2328]",
  },
  atrasado: {
    etiqueta: "Atrasado",
    barra: "bg-white border-2 border-[#1f2328]",
    relleno: "bg-[#d1d9e0]",
    punto: "border-2 border-[#1f2328] bg-white",
    tag: "border-[#1f2328] bg-white font-semibold text-[#1f2328]",
  },
  pendiente: {
    etiqueta: "Por iniciar",
    barra: "bg-[#f6f8fa] border-[#d1d9e0]",
    relleno: "bg-[#eaeef2]",
    punto: "bg-[#d1d9e0]",
    tag: "border-[#d1d9e0] bg-[#f6f8fa] text-[#59636e]",
  },
};
