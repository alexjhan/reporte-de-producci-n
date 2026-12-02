import { Fragment, useEffect, useMemo, useRef } from "react";
import type { Equipo } from "@shared/types";
import { aDia, diaLocal, fechaCorta, fechaLarga, hoyIso } from "@/lib/fechas";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ESTILO_ESTADO, estadoDe } from "./estado";

export type Zoom = "dia" | "semana" | "mes";

const ANCHO_DIA: Record<Zoom, number> = { dia: 40, semana: 18, mes: 6 };
const ALTO_FILA = 58;
const LINEA = "border-[#ededec]";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

type Props = {
  equipos: Equipo[];
  zoom: Zoom;
  agruparPorArea: boolean;
  onSeleccionar: (e: Equipo) => void;
};

const Gantt = ({ equipos, zoom, agruparPorArea, onSeleccionar }: Props) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const ANCHO_LATERAL = useIsMobile() ? 150 : 280;
  const w = ANCHO_DIA[zoom];
  const hoy = aDia(hoyIso());

  const { desde, dias, primerInicio } = useMemo(() => {
    const inicios = equipos.map((e) => aDia(e.inicio));
    const fines = equipos.map((e) => aDia(e.entrega));
    const min = Math.min(hoy, ...inicios) - 3;
    const max = Math.max(hoy + 14, ...fines) + 7;
    return { desde: min, dias: max - min + 1, primerInicio: Math.min(hoy, ...inicios) };
  }, [equipos, hoy]);

  const grupos = useMemo(() => {
    const orden = [...equipos].sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nombre.localeCompare(b.nombre));
    if (!agruparPorArea) return [{ area: "", equipos: orden }];
    const mapa = new Map<string, Equipo[]>();
    for (const e of orden) mapa.set(e.area, [...(mapa.get(e.area) ?? []), e]);
    return [...mapa].map(([area, lista]) => ({ area, equipos: lista }));
  }, [equipos, agruparPorArea]);

  // Al abrir o cambiar el zoom, llevar la vista hacia hoy sin recortar el inicio de la primera barra
  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    const haciaHoy = (hoy - desde) * w - (el.clientWidth - ANCHO_LATERAL) / 3;
    const haciaPrimera = (primerInicio - desde - 1) * w;
    el.scrollLeft = Math.max(0, Math.min(haciaHoy, haciaPrimera));
  }, [zoom, desde, hoy, w, primerInicio, ANCHO_LATERAL]);

  // Encabezados: meses y (según zoom) días o semanas
  const meses: { etiqueta: string; x: number; ancho: number }[] = [];
  const marcas: { etiqueta: string; x: number; ancho: number; finde: boolean; hoy: boolean }[] = [];
  for (let i = 0; i < dias; i++) {
    const f = new Date((desde + i) * 86400000);
    const d = f.getUTCDate();
    if (i === 0 || d === 1) meses.push({ etiqueta: `${MESES[f.getUTCMonth()]} ${f.getUTCFullYear()}`, x: i * w, ancho: 0 });
    const dow = f.getUTCDay();
    if (zoom === "dia") marcas.push({ etiqueta: String(d), x: i * w, ancho: w, finde: dow === 0 || dow === 6, hoy: desde + i === hoy });
    else if (zoom === "semana" && dow === 1) marcas.push({ etiqueta: String(d), x: i * w, ancho: 7 * w, finde: false, hoy: false });
  }
  meses.forEach((m, i) => (m.ancho = (meses[i + 1]?.x ?? dias * w) - m.x));

  const anchoTotal = dias * w;

  return (
    <div ref={contenedor} className="scroll-fino relative h-[70vh] min-h-[360px] overflow-auto lg:h-full rounded-lg border border-[#e9e9e7] bg-background">
      <div style={{ width: ANCHO_LATERAL + anchoTotal }} className="relative">
        {/* Encabezado */}
        <div className={cn("sticky top-0 z-30 flex border-b bg-background", LINEA)}>
          <div
            style={{ width: ANCHO_LATERAL }}
            className={cn("sticky left-0 z-40 flex shrink-0 items-end border-r bg-background px-4 pb-2 text-xs font-medium text-muted-foreground", LINEA)}
          >
            Equipo
          </div>
          <div className="relative" style={{ width: anchoTotal, height: 56 }}>
            {meses.map((m) => (
              <div key={m.x} style={{ left: m.x, width: m.ancho }} className="absolute top-0 h-7 px-2 pt-1.5 text-[13px] font-semibold">
                <span className="sticky truncate" style={{ left: ANCHO_LATERAL + 12 }}>{m.etiqueta}</span>
              </div>
            ))}
            {marcas.map((m) => (
              <div
                key={m.x}
                style={{ left: m.x, width: m.ancho }}
                className={cn(
                  "absolute top-7 flex h-7 items-center justify-center text-[11px] tabular-nums text-muted-foreground",
                  m.finde && "text-[#b4b4b0]",
                )}
              >
                <span className={cn("rounded-full px-1.5 py-0.5 leading-none", m.hoy && "bg-[#eb5757] font-semibold text-white")}>{m.etiqueta}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Cuerpo */}
        <div className="relative">
          {/* Fondo: fines de semana y línea de hoy */}
          <div className="pointer-events-none absolute inset-y-0 z-0" style={{ left: ANCHO_LATERAL, width: anchoTotal }}>
            {zoom !== "mes" &&
              Array.from({ length: dias }, (_, i) => {
                const dow = new Date((desde + i) * 86400000).getUTCDay();
                return dow === 0 || dow === 6 ? <div key={i} className="absolute inset-y-0 bg-[#f9f9f8]" style={{ left: i * w, width: w }} /> : null;
              })}
            <div className="absolute inset-y-0 z-20 w-px bg-[#eb5757]" style={{ left: (hoy - desde) * w + w / 2 }} />
          </div>

          {grupos.map((g) => (
            <Fragment key={g.area || "todos"}>
              {g.area && (
                <div className={cn("relative z-10 flex h-10 items-end border-b bg-background pb-1.5", LINEA)} style={{ width: ANCHO_LATERAL + anchoTotal }}>
                  <span className="sticky left-4 flex items-center gap-2 text-[13px]">
                    <span className="rounded-[4px] bg-[#f1f1ef] px-1.5 py-0.5 font-medium text-[#37352f]">{g.area}</span>
                    <span className="text-muted-foreground">{g.equipos.length}</span>
                  </span>
                </div>
              )}
              {g.equipos.map((e) => {
                const estado = estadoDe(e);
                const estilo = ESTILO_ESTADO[estado];
                const x = (aDia(e.inicio) - desde) * w;
                const ancho = (aDia(e.entrega) - aDia(e.inicio) + 1) * w;
                const fechaAv = e.fechaAvance ? fechaCorta(diaLocal(e.fechaAvance)) : "sin registro";
                return (
                  <div key={e.id} className={cn("group relative flex border-b", LINEA)} style={{ height: ALTO_FILA }}>
                    <button
                      type="button"
                      onClick={() => onSeleccionar(e)}
                      style={{ width: ANCHO_LATERAL }}
                      className={cn(
                        "sticky left-0 z-20 flex shrink-0 flex-col justify-center gap-0.5 border-r bg-background px-4 text-left transition-colors group-hover:bg-[#f7f7f5]",
                        LINEA,
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium text-[#37352f]">
                        <span className={cn("h-2 w-2 shrink-0 rounded-full", estilo.punto)} />
                        <span className="truncate">{e.nombre}</span>
                      </span>
                      <span className="truncate pl-4 text-xs text-muted-foreground">
                        {e.serie || "s/serie"} · {e.cantidad} und{agruparPorArea ? "" : ` · ${fechaCorta(e.inicio)} → ${fechaCorta(e.entrega)}`}
                      </span>
                    </button>

                    <div className="relative" style={{ width: anchoTotal }}>
                      <button
                        type="button"
                        onClick={() => onSeleccionar(e)}
                        title={`${e.nombre} · ${e.serie} · ${e.cantidad} und\n${fechaLarga(e.inicio)} → ${fechaLarga(e.entrega)}\nAvance ${e.avance}% (${fechaAv})${e.actualizadoPor ? ` por ${e.actualizadoPor}` : ""}`}
                        className="peer absolute z-10 rounded-[5px] focus:outline-none focus-visible:ring-2 focus-visible:ring-enlace"
                        style={{ left: x, width: ancho, top: 4, height: ALTO_FILA - 8 }}
                      >
                        {/* Avance y fecha, en la esquina superior derecha de la barra */}
                        <span className="absolute right-0.5 top-0 whitespace-nowrap text-[11px] leading-4 tabular-nums">
                          <b className="font-semibold text-[#37352f]">{e.avance}%</b>
                          <span className="text-muted-foreground"> · {fechaAv}</span>
                        </span>
                        <span
                          className={cn(
                            "absolute inset-x-0 bottom-1 flex h-8 items-center overflow-hidden rounded-[5px] border shadow-[0_1px_2px_rgba(15,15,15,0.06)] transition-shadow hover:shadow-[0_2px_6px_rgba(15,15,15,0.12)]",
                            estilo.barra,
                          )}
                        >
                          <span className={cn("absolute inset-y-0 left-0", estilo.relleno)} style={{ width: `${e.avance}%` }} />
                          <span className="relative truncate px-2.5 text-[13px] font-medium text-[#37352f]">
                            {e.nombre} <span className="font-normal text-[#787774]">· {e.serie} · ×{e.cantidad}</span>
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </Fragment>
          ))}

          {equipos.length === 0 && (
            <div className="sticky left-0 flex h-40 items-center justify-center text-sm text-muted-foreground" style={{ width: "min(100%, 100vw)" }}>
              No hay equipos planificados en esta vista.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Gantt;
