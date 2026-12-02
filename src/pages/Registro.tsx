import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, ExternalLink, Factory, FileUp, HardDrive, LayoutGrid, Plus, RefreshCw, Search, Table2 } from "lucide-react";
import type { Equipo, EquipoNuevo } from "@shared/types";
import Navbar from "@/components/Navbar";
import AvanceDialog from "@/components/planificacion/AvanceDialog";
import EquipoDialog from "@/components/planificacion/EquipoDialog";
import Gantt, { type Zoom } from "@/components/planificacion/Gantt";
import ImportarDialog from "@/components/planificacion/ImportarDialog";
import { ESTILO_ESTADO, estadoDe, type EstadoEquipo } from "@/components/planificacion/estado";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useSesion } from "@/lib/auth";
import { diaLocal, fechaCorta, fechaLarga } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { toast } from "sonner";

const TODAS = "Todas las áreas";

const Registro = () => {
  const { usuario } = useSesion();
  const esAdmin = usuario?.rol === "admin";
  const qc = useQueryClient();

  const estado = useQuery({ queryKey: ["estado"], queryFn: api.estado });
  const equiposQ = useQuery({ queryKey: ["equipos"], queryFn: api.equipos, refetchInterval: 30000 });

  const areas = esAdmin ? estado.data?.areas ?? [] : [usuario!.area];
  const [areaSeleccionada, setArea] = useState(esAdmin ? TODAS : usuario!.area);
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState<"gantt" | "tabla">("gantt");
  const [zoom, setZoom] = useState<Zoom>("dia");

  const [avanceDe, setAvanceDe] = useState<Equipo | null>(null);
  const [editando, setEditando] = useState<{ equipo: Equipo | null } | null>(null);
  const [importando, setImportando] = useState(false);

  const equipos = useMemo(() => equiposQ.data ?? [], [equiposQ.data]);
  const conteo = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of equipos) m.set(e.area, (m.get(e.area) ?? 0) + 1);
    return m;
  }, [equipos]);

  const filtrados = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    return equipos.filter(
      (e) => (areaSeleccionada === TODAS || e.area === areaSeleccionada) && (!t || `${e.nombre} ${e.serie}`.toLowerCase().includes(t)),
    );
  }, [equipos, areaSeleccionada, busqueda]);

  const resumen = useMemo(() => {
    const r: Record<EstadoEquipo, number> = { completado: 0, "en-curso": 0, "en-riesgo": 0, atrasado: 0, pendiente: 0 };
    for (const e of filtrados) r[estadoDe(e)]++;
    return r;
  }, [filtrados]);

  const refrescar = () => qc.invalidateQueries({ queryKey: ["equipos"] });
  const alError = (e: Error) => toast.error(e.message);

  const guardarEquipo = useMutation({
    mutationFn: async ({ id, datos }: { id?: string; datos: EquipoNuevo }) => {
      if (id) await api.actualizarEquipo(id, datos);
      else await api.crearEquipos([datos]);
    },
    onSuccess: (_r, v) => {
      toast.success(v.id ? "Planificación actualizada" : "Equipo agregado al plan");
      setEditando(null);
      setAvanceDe(null);
      refrescar();
    },
    onError: alError,
  });

  const eliminar = useMutation({
    mutationFn: (id: string) => api.eliminarEquipo(id),
    onSuccess: () => {
      toast.success("Equipo eliminado");
      setEditando(null);
      refrescar();
    },
    onError: alError,
  });

  const importar = useMutation({
    mutationFn: api.crearEquipos,
    onSuccess: (r) => {
      toast.success(`${r.length} equipo(s) importados`);
      setImportando(false);
      refrescar();
    },
    onError: alError,
  });

  const registrarAvance = useMutation({
    mutationFn: ({ id, avance, obs }: { id: string; avance: number; obs: string }) => api.registrarAvance(id, avance, obs),
    onSuccess: () => {
      toast.success("Avance registrado");
      setAvanceDe(null);
      refrescar();
    },
    onError: alError,
  });

  const nombreVista = areaSeleccionada === TODAS ? "Plan general" : areaSeleccionada;

  return (
    <div className="flex min-h-screen flex-col bg-background lg:h-screen">
      <Navbar ruta={nombreVista} />

      <div className="flex min-h-0 flex-1">
        {/* Barra lateral al estilo Notion */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
          <div className="scroll-fino flex-1 overflow-y-auto px-2 py-3">
            <p className="px-2 pb-1 text-xs font-medium text-[#91918e]">Áreas</p>
            <nav className="grid gap-px" aria-label="Áreas de producción">
              {(esAdmin ? [TODAS, ...areas] : areas).map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setArea(area)}
                  className={cn(
                    "group flex h-[30px] w-full items-center gap-2 rounded-md px-2 text-left text-sm text-sidebar-foreground transition-colors duration-75 hover:bg-sidebar-accent",
                    areaSeleccionada === area && "bg-sidebar-accent font-medium text-[#37352f]",
                  )}
                >
                  {area === TODAS ? (
                    <LayoutGrid className="h-4 w-4 shrink-0 text-[#91918e]" />
                  ) : (
                    <Factory className="h-4 w-4 shrink-0 text-[#91918e]" />
                  )}
                  <span className="flex-1 truncate">{area === TODAS ? "Plan general" : area}</span>
                  <span className="text-xs tabular-nums text-[#91918e]">{area === TODAS ? equipos.length : conteo.get(area) ?? 0}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="border-t border-sidebar-border p-2">
            {estado.data?.modo === "sheets" ? (
              <a
                href={estado.data.hojaUrl!}
                target="_blank"
                rel="noreferrer"
                className="flex h-8 items-center gap-2 rounded-md px-2 text-[13px] text-sidebar-foreground hover:bg-sidebar-accent"
              >
                <span className="h-2 w-2 rounded-full bg-[#1f883d]" />
                <span className="flex-1">Google Sheets conectado</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#91918e]" />
              </a>
            ) : (
              <p className="flex h-8 items-center gap-2 px-2 text-[13px] text-[#9a6700]">
                <HardDrive className="h-3.5 w-3.5" />
                Modo local (sin Google Sheets)
              </p>
            )}
          </div>
        </aside>

        {/* Contenido */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="px-4 pt-6 md:px-10">
            {/* Selector de área en pantallas pequeñas */}
            {esAdmin && (
              <select
                value={areaSeleccionada}
                onChange={(e) => setArea(e.target.value)}
                className="mb-4 h-9 w-full rounded-md border border-border bg-secondary px-3 text-sm lg:hidden"
              >
                {[TODAS, ...areas].map((a) => (
                  <option key={a} value={a}>
                    {a === TODAS ? "Plan general" : a}
                  </option>
                ))}
              </select>
            )}

            <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] text-[#37352f]">{nombreVista}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(resumen) as EstadoEquipo[]).map((k) => (
                <span key={k} className={cn("inline-flex items-center gap-1.5 rounded-[4px] px-1.5 py-0.5 text-xs", ESTILO_ESTADO[k].tag)}>
                  {ESTILO_ESTADO[k].etiqueta}
                  <b className="tabular-nums">{resumen[k]}</b>
                </span>
              ))}
            </div>

            {/* Pestañas de vista (estilo GitHub) + herramientas */}
            <div className="mt-5 flex flex-col gap-2 border-b border-border md:flex-row md:items-end md:justify-between">
              <nav className="-mb-px flex gap-1" aria-label="Vistas">
                <Pestana activa={vista === "gantt"} onClick={() => setVista("gantt")} icono={<CalendarRange className="h-4 w-4" />}>
                  Línea de tiempo
                </Pestana>
                <Pestana activa={vista === "tabla"} onClick={() => setVista("tabla")} icono={<Table2 className="h-4 w-4" />}>
                  Tabla
                </Pestana>
              </nav>

              <div className="flex flex-wrap items-center gap-2 pb-2">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar equipo o serie" className="h-8 pl-8 text-sm" />
                </div>
                {vista === "gantt" && (
                  <div className="flex h-8 rounded-md bg-[#eff2f5] p-0.5" role="group" aria-label="Escala">
                    {(["dia", "semana", "mes"] as Zoom[]).map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setZoom(z)}
                        className={cn(
                          "rounded-[5px] px-3 text-[13px] capitalize transition-colors",
                          zoom === z ? "border border-border bg-background font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {z === "dia" ? "Día" : z}
                      </button>
                    ))}
                  </div>
                )}
                <Button size="icon" variant="outline" className="h-8 w-8" onClick={refrescar} title="Actualizar">
                  <RefreshCw className={cn("h-4 w-4", equiposQ.isFetching && "animate-spin")} />
                </Button>
                {esAdmin && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setImportando(true)}>
                      <FileUp className="h-4 w-4" /> Importar Excel
                    </Button>
                    <Button size="sm" onClick={() => setEditando({ equipo: null })}>
                      <Plus className="h-4 w-4" /> Nuevo equipo
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 px-4 py-4 md:px-10">
            {equiposQ.isError ? (
              <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-lg border border-border text-sm text-muted-foreground">
                <p>{(equiposQ.error as Error).message}</p>
                <Button size="sm" variant="outline" onClick={refrescar}>
                  Reintentar
                </Button>
              </div>
            ) : equiposQ.isLoading ? (
              <div className="flex h-60 items-center justify-center rounded-lg border border-border text-sm text-muted-foreground">Cargando planificación…</div>
            ) : vista === "gantt" ? (
              <Gantt equipos={filtrados} zoom={zoom} agruparPorArea={areaSeleccionada === TODAS} onSeleccionar={setAvanceDe} />
            ) : (
              <div className="scroll-fino max-h-[70vh] overflow-auto rounded-md border border-border lg:h-full lg:max-h-none">
                <Table className="min-w-[1100px] whitespace-nowrap">
                  <TableHeader className="sticky top-0 z-10 bg-secondary">
                    <TableRow className="border-border hover:bg-transparent">
                      {areaSeleccionada === TODAS && <TableHead className="h-10 text-xs font-semibold text-foreground">Área</TableHead>}
                      <TableHead className="h-10 text-xs font-semibold text-foreground">Equipo</TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-foreground">Serie</TableHead>
                      <TableHead className="h-10 text-center text-xs font-semibold text-foreground">Cantidad</TableHead>
                      <TableHead className="h-10 text-center text-xs font-semibold text-foreground">Inicio</TableHead>
                      <TableHead className="h-10 text-center text-xs font-semibold text-foreground">Entrega</TableHead>
                      <TableHead className="h-10 w-44 text-xs font-semibold text-foreground">Avance</TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-foreground">Último registro</TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-foreground">Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...filtrados]
                      .sort((a, b) => a.inicio.localeCompare(b.inicio))
                      .map((e) => {
                        const est = ESTILO_ESTADO[estadoDe(e)];
                        return (
                          <TableRow key={e.id} className="cursor-pointer border-border hover:bg-secondary" onClick={() => setAvanceDe(e)}>
                            {areaSeleccionada === TODAS && <TableCell className="py-2.5 text-muted-foreground">{e.area}</TableCell>}
                            <TableCell className="py-2.5 font-semibold text-enlace">{e.nombre}</TableCell>
                            <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">{e.serie}</TableCell>
                            <TableCell className="py-2.5 text-center tabular-nums">{e.cantidad}</TableCell>
                            <TableCell className="py-2.5 text-center">{fechaLarga(e.inicio)}</TableCell>
                            <TableCell className="py-2.5 text-center">{fechaLarga(e.entrega)}</TableCell>
                            <TableCell className="py-2.5">
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#eff2f5]">
                                  <div className={cn("h-full rounded-full", est.punto)} style={{ width: `${e.avance}%` }} />
                                </div>
                                <span className="w-10 text-right text-xs font-semibold tabular-nums">{e.avance}%</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-2.5 text-xs text-muted-foreground">
                              {e.fechaAvance ? `${fechaCorta(diaLocal(e.fechaAvance))} · ${e.actualizadoPor}` : "—"}
                            </TableCell>
                            <TableCell className="py-2.5">
                              <span className={cn("rounded-[4px] px-1.5 py-0.5 text-xs", est.tag)}>{est.etiqueta}</span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    {filtrados.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                          No hay equipos planificados en esta vista.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </main>
      </div>

      <AvanceDialog
        equipo={avanceDe}
        onCerrar={() => setAvanceDe(null)}
        guardando={registrarAvance.isPending}
        onGuardar={(avance, obs) => avanceDe && registrarAvance.mutate({ id: avanceDe.id, avance, obs })}
        onEditar={
          esAdmin
            ? () => {
                setEditando({ equipo: avanceDe });
                setAvanceDe(null);
              }
            : undefined
        }
      />

      {esAdmin && (
        <>
          <EquipoDialog
            abierto={Boolean(editando)}
            onCambiar={(a) => !a && setEditando(null)}
            areas={areas}
            areaInicial={areaSeleccionada === TODAS ? areas[0] ?? "" : areaSeleccionada}
            equipo={editando?.equipo ?? null}
            guardando={guardarEquipo.isPending || eliminar.isPending}
            onGuardar={(datos) => guardarEquipo.mutate({ id: editando?.equipo?.id, datos })}
            onEliminar={editando?.equipo ? () => eliminar.mutate(editando.equipo!.id) : undefined}
          />
          <ImportarDialog abierto={importando} onCambiar={setImportando} guardando={importar.isPending} onImportar={(e) => importar.mutate(e)} />
        </>
      )}
    </div>
  );
};

/** Pestaña con subrayado, al estilo de la navegación de GitHub. */
const Pestana = ({ activa, onClick, icono, children }: { activa: boolean; onClick: () => void; icono: ReactNode; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "flex items-center gap-2 border-b-2 px-2 pb-2.5 pt-1 text-sm transition-colors",
      activa ? "border-[#fd8c73] font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
    )}
  >
    <span className={cn("rounded-md p-0.5", !activa && "group-hover:bg-accent")}>{icono}</span>
    {children}
  </button>
);

export default Registro;
