import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, ExternalLink, FileUp, HardDrive, List, Plus, RefreshCw, Search } from "lucide-react";
import type { Equipo, EquipoNuevo } from "@shared/types";
import GridBackground from "@/components/GridBackground";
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

  return (
    <main className="relative min-h-screen bg-background">
      <GridBackground />
      <Navbar />

      <section className="relative z-10 mx-auto max-w-[1600px] px-4 pb-10 pt-20 md:px-6">
        <div className="grid overflow-hidden rounded-[6px] border border-border bg-card lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="border-b border-border bg-secondary/30 p-3 lg:border-b-0 lg:border-r">
            <p className="px-3 pb-3 pt-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Áreas</p>
            <nav className="grid gap-1" aria-label="Áreas de producción">
              {(esAdmin ? [TODAS, ...areas] : areas).map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setArea(area)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-[6px] px-3 py-2.5 text-left text-sm transition-colors",
                    areaSeleccionada === area ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <span>{area}</span>
                  <span className="text-xs tabular-nums opacity-70">{area === TODAS ? equipos.length : conteo.get(area) ?? 0}</span>
                </button>
              ))}
            </nav>

            <div className="mt-6 rounded-[6px] border border-border bg-card p-3 text-xs">
              {estado.data?.modo === "sheets" ? (
                <a href={estado.data.hojaUrl!} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-medium text-emerald-700 hover:underline">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Google Sheets conectado
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="flex items-center gap-2 font-medium text-amber-700">
                  <HardDrive className="h-3.5 w-3.5" />
                  Modo local (sin Google Sheets)
                </p>
              )}
            </div>
          </aside>

          <div className="min-w-0 p-4 md:p-6">
            <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-lg font-semibold">{areaSeleccionada}</h2>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {(Object.keys(resumen) as EstadoEquipo[]).map((k) => (
                    <span key={k} className="flex items-center gap-1.5">
                      <span className={cn("h-2 w-2 rounded-full", ESTILO_ESTADO[k].punto)} />
                      {ESTILO_ESTADO[k].etiqueta}: <b className="tabular-nums text-foreground">{resumen[k]}</b>
                    </span>
                  ))}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar equipo o serie" className="h-9 pl-9" />
                </div>
                <div className="flex rounded-[6px] border border-border p-0.5">
                  <Button size="sm" variant={vista === "gantt" ? "default" : "ghost"} className="h-8" onClick={() => setVista("gantt")}>
                    <CalendarRange className="h-4 w-4" /> Gantt
                  </Button>
                  <Button size="sm" variant={vista === "tabla" ? "default" : "ghost"} className="h-8" onClick={() => setVista("tabla")}>
                    <List className="h-4 w-4" /> Tabla
                  </Button>
                </div>
                {vista === "gantt" && (
                  <div className="flex rounded-[6px] border border-border p-0.5">
                    {(["dia", "semana", "mes"] as Zoom[]).map((z) => (
                      <Button key={z} size="sm" variant={zoom === z ? "secondary" : "ghost"} className="h-8 capitalize" onClick={() => setZoom(z)}>
                        {z === "dia" ? "Día" : z}
                      </Button>
                    ))}
                  </div>
                )}
                <Button size="icon" variant="outline" className="h-9 w-9" onClick={refrescar} title="Actualizar">
                  <RefreshCw className={cn("h-4 w-4", equiposQ.isFetching && "animate-spin")} />
                </Button>
                {esAdmin && (
                  <>
                    <Button size="sm" variant="outline" className="h-9" onClick={() => setImportando(true)}>
                      <FileUp className="h-4 w-4" /> Importar Excel
                    </Button>
                    <Button size="sm" className="h-9" onClick={() => setEditando({ equipo: null })}>
                      <Plus className="h-4 w-4" /> Nuevo equipo
                    </Button>
                  </>
                )}
              </div>
            </div>

            {equiposQ.isError ? (
              <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-[6px] border border-border text-sm text-muted-foreground">
                <p>{(equiposQ.error as Error).message}</p>
                <Button size="sm" variant="outline" onClick={refrescar}>Reintentar</Button>
              </div>
            ) : equiposQ.isLoading ? (
              <div className="flex h-60 items-center justify-center rounded-[6px] border border-border text-sm text-muted-foreground">Cargando planificación…</div>
            ) : vista === "gantt" ? (
              <Gantt equipos={filtrados} zoom={zoom} agruparPorArea={areaSeleccionada === TODAS} onSeleccionar={setAvanceDe} />
            ) : (
              <div className="max-h-[calc(100vh-260px)] overflow-auto rounded-[6px] border border-border">
                <Table className="min-w-[1000px]">
                  <TableHeader className="sticky top-0 z-10 bg-card">
                    <TableRow className="hover:bg-transparent">
                      {areaSeleccionada === TODAS && <TableHead className="h-10 text-xs">Área</TableHead>}
                      <TableHead className="h-10 text-xs">Equipo</TableHead>
                      <TableHead className="h-10 text-xs">Serie</TableHead>
                      <TableHead className="h-10 text-center text-xs">Cantidad</TableHead>
                      <TableHead className="h-10 text-center text-xs">Inicio</TableHead>
                      <TableHead className="h-10 text-center text-xs">Entrega</TableHead>
                      <TableHead className="h-10 text-center text-xs">Avance</TableHead>
                      <TableHead className="h-10 text-xs">Último registro</TableHead>
                      <TableHead className="h-10 text-xs">Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...filtrados].sort((a, b) => a.inicio.localeCompare(b.inicio)).map((e) => {
                      const est = ESTILO_ESTADO[estadoDe(e)];
                      return (
                        <TableRow key={e.id} className="cursor-pointer border-border/70 hover:bg-secondary/45" onClick={() => setAvanceDe(e)}>
                          {areaSeleccionada === TODAS && <TableCell className="py-2.5 text-muted-foreground">{e.area}</TableCell>}
                          <TableCell className="py-2.5 font-medium">{e.nombre}</TableCell>
                          <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">{e.serie}</TableCell>
                          <TableCell className="py-2.5 text-center tabular-nums">{e.cantidad}</TableCell>
                          <TableCell className="py-2.5 text-center">{fechaLarga(e.inicio)}</TableCell>
                          <TableCell className="py-2.5 text-center">{fechaLarga(e.entrega)}</TableCell>
                          <TableCell className="py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                                <div className={cn("h-full", est.relleno)} style={{ width: `${e.avance}%` }} />
                              </div>
                              <span className="w-10 text-right text-xs font-semibold tabular-nums">{e.avance}%</span>
                            </div>
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-muted-foreground">
                            {e.fechaAvance ? `${fechaCorta(diaLocal(e.fechaAvance))} · ${e.actualizadoPor}` : "—"}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs">
                            <span className="flex items-center gap-1.5">
                              <span className={cn("h-2 w-2 rounded-full", est.punto)} />
                              {est.etiqueta}
                            </span>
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
        </div>
      </section>

      <AvanceDialog
        equipo={avanceDe}
        onCerrar={() => setAvanceDe(null)}
        guardando={registrarAvance.isPending}
        onGuardar={(avance, obs) => avanceDe && registrarAvance.mutate({ id: avanceDe.id, avance, obs })}
        onEditar={esAdmin ? () => { setEditando({ equipo: avanceDe }); setAvanceDe(null); } : undefined}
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
    </main>
  );
};

export default Registro;
