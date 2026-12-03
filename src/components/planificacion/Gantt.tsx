import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPuntero } from "react";
import type { Equipo } from "@shared/types";
import { aDia, deDia, diaLocal, fechaCorta, fechaLarga, hoyIso } from "@/lib/fechas";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ESTILO_ESTADO, estadoDe } from "./estado";

export type Zoom = "dia" | "semana" | "mes";

const ANCHO_DIA: Record<Zoom, number> = { dia: 40, semana: 18, mes: 6 };
const ALTO_FILA = 58;
const LINEA = "border-border";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

type Props = {
  equipos: Equipo[];
  zoom: Zoom;
  agruparPorArea: boolean;
  onSeleccionar: (e: Equipo) => void;
  /** Si se indica, las barras se pueden arrastrar (mover) y estirar desde sus bordes. */
  onCambiarFechas?: (e: Equipo, inicio: string, entrega: string) => void;
};

type Arrastre = { id: string; modo: "mover" | "inicio" | "fin"; x0: number; delta: number; movido: boolean };

const Gantt = ({ equipos, zoom, agruparPorArea, onSeleccionar, onCambiarFechas }: Props) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const huboArrastre = useRef(false);
  const editable = Boolean(onCambiarFechas);
  const ANCHO_LATERAL = useIsMobile() ? 150 : 280;
  const w = ANCHO_DIA[zoom];
  const hoy = aDia(hoyIso());

  /** Fechas (en días) de un equipo, aplicando el arrastre en curso si corresponde. */
  const fechasDe = (e: Equipo) => {
    let ini = aDia(e.inicio);
    let fin = aDia(e.entrega);
    if (arrastre?.id === e.id) {
      const d = arrastre.delta;
      if (arrastre.modo === "mover") {
        ini += d;
        fin += d;
      } else if (arrastre.modo === "inicio") ini = Math.min(ini + d, fin);
      else fin = Math.max(fin + d, ini);
    }
    return { ini, fin };
  };

  const empezarArrastre = (ev: EventoPuntero, e: Equipo, modo: Arrastre["modo"]) => {
    if (!editable || ev.button !== 0) return;
    ev.stopPropagation();
    huboArrastre.current = false;
    setArrastre({ id: e.id, modo, x0: ev.clientX, delta: 0, movido: false });
  };

  useEffect(() => {
    if (!arrastre) return;
    const mover = (ev: PointerEvent) => {
      const dx = ev.clientX - arrastre.x0;
      setArrastre((a) => (a ? { ...a, delta: Math.round(dx / w), movido: a.movido || Math.abs(dx) > 4 } : a));
    };
    const soltar = (ev: PointerEvent) => {
      const dx = ev.clientX - arrastre.x0;
      const delta = Math.round(dx / w);
      setArrastre(null);
      if (Math.abs(dx) <= 4) return; // fue un clic, no un arrastre
      huboArrastre.current = true;
      const e = equipos.find((x) => x.id === arrastre.id);
      if (!e || delta === 0) return;
      let ini = aDia(e.inicio);
      let fin = aDia(e.entrega);
      if (arrastre.modo === "mover") {
        ini += delta;
        fin += delta;
      } else if (arrastre.modo === "inicio") ini = Math.min(ini + delta, fin);
      else fin = Math.max(fin + delta, ini);
      onCambiarFechas?.(e, deDia(ini), deDia(fin));
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar, { once: true });
    return () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
    };
    // Sólo se registra al iniciar un arrastre nuevo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrastre?.id, arrastre?.modo, arrastre?.x0]);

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
    <div ref={contenedor} className="scroll-fino relative max-h-[calc(100vh-290px)] min-h-[360px] overflow-auto rounded-md border border-border bg-background">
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
              <div key={m.x} style={{ left: m.x, width: m.ancho }} className="absolute top-0 h-7 px-2 pt-1.5 text-sm font-semibold">
                <span className="sticky truncate" style={{ left: ANCHO_LATERAL + 12 }}>{m.etiqueta}</span>
              </div>
            ))}
            {marcas.map((m) => (
              <div
                key={m.x}
                style={{ left: m.x, width: m.ancho }}
                className={cn(
                  "absolute top-7 flex h-7 items-center justify-center text-xs tabular-nums text-muted-foreground",
                  m.finde && "text-[#818b98]",
                )}
              >
                <span className={cn("rounded-full px-1.5 py-0.5 leading-none", m.hoy && "bg-foreground font-semibold text-white")}>{m.etiqueta}</span>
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
                return dow === 0 || dow === 6 ? <div key={i} className="absolute inset-y-0 bg-secondary" style={{ left: i * w, width: w }} /> : null;
              })}
            <div className="absolute inset-y-0 z-20 w-px bg-foreground" style={{ left: (hoy - desde) * w + w / 2 }} />
          </div>

          {grupos.map((g) => (
            <Fragment key={g.area || "todos"}>
              {g.area && (
                <div className={cn("relative z-10 flex h-9 items-center border-b bg-secondary", LINEA)} style={{ width: ANCHO_LATERAL + anchoTotal }}>
                  <span className="sticky left-4 flex items-center gap-2 text-sm">
                    <span className="font-semibold">{g.area}</span>
                    <span className="rounded-full bg-[#818b981f] px-1.5 text-xs font-medium leading-[18px]">{g.equipos.length}</span>
                  </span>
                </div>
              )}
              {g.equipos.map((e) => {
                const estado = estadoDe(e);
                const estilo = ESTILO_ESTADO[estado];
                const { ini, fin } = fechasDe(e);
                const x = (ini - desde) * w;
                const ancho = (fin - ini + 1) * w;
                const arrastrando = arrastre?.id === e.id && arrastre.movido;
                const fechaAv = e.fechaAvance ? fechaCorta(diaLocal(e.fechaAvance)) : "sin registro";
                return (
                  <div key={e.id} className={cn("group relative flex border-b", LINEA)} style={{ height: ALTO_FILA }}>
                    <button
                      type="button"
                      onClick={() => onSeleccionar(e)}
                      style={{ width: ANCHO_LATERAL }}
                      className={cn(
                        "sticky left-0 z-20 flex shrink-0 flex-col justify-center gap-0.5 border-r bg-background px-4 text-left transition-colors group-hover:bg-secondary",
                        LINEA,
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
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
                        onPointerDown={(ev) => empezarArrastre(ev, e, "mover")}
                        onClick={() => {
                          if (huboArrastre.current) huboArrastre.current = false;
                          else onSeleccionar(e);
                        }}
                        title={`${e.nombre} · ${e.serie} · ${e.cantidad} und\n${fechaLarga(e.inicio)} → ${fechaLarga(e.entrega)}\nAvance ${e.avance}% (${fechaAv})${e.actualizadoPor ? ` por ${e.actualizadoPor}` : ""}`}
                        className={cn(
                          "absolute z-10 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground",
                          editable && "cursor-grab touch-none select-none",
                          arrastrando && "z-30 cursor-grabbing",
                        )}
                        style={{ left: x, width: ancho, top: 4, height: ALTO_FILA - 8 }}
                      >
                        {/* Avance y fecha, en la esquina superior derecha de la barra */}
                        <span className="absolute right-0.5 top-0 whitespace-nowrap text-[11px] leading-4 tabular-nums">
                          {arrastrando ? (
                            <b className="font-semibold text-foreground">
                              {fechaCorta(deDia(ini))} → {fechaCorta(deDia(fin))}
                            </b>
                          ) : (
                            <>
                              <b className="font-semibold text-foreground">{e.avance}%</b>
                              <span className="text-muted-foreground"> · {fechaAv}</span>
                            </>
                          )}
                        </span>
                        <span
                          className={cn(
                            "absolute inset-x-0 bottom-1 flex h-8 items-center overflow-hidden rounded-md border transition-shadow hover:shadow-[0_3px_6px_rgba(140,149,159,0.25)]",
                            estilo.barra,
                          )}
                        >
                          <span className={cn("absolute inset-y-0 left-0", estilo.relleno)} style={{ width: `${e.avance}%` }} />
                          <span className="relative truncate px-2.5 text-xs font-medium text-foreground">
                            {e.nombre} <span className="font-normal text-muted-foreground">· {e.serie} · ×{e.cantidad}</span>
                          </span>
                          {editable && (
                            <>
                              <span onPointerDown={(ev) => empezarArrastre(ev, e, "inicio")} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize hover:bg-foreground/20" />
                              <span onPointerDown={(ev) => empezarArrastre(ev, e, "fin")} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize hover:bg-foreground/20" />
                            </>
                          )}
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
