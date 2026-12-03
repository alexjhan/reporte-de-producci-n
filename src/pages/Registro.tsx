import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import type { Equipo, EquipoNuevo } from "@shared/types";
import GridBackground from "@/components/GridBackground";
import Navbar from "@/components/Navbar";
import AvanceArea, { type CambioAvance } from "@/components/planificacion/AvanceArea";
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

  // Responsable de área: guarda todos los avances escritos de una vez
  const registrarAvances = useMutation({
    mutationFn: async (cambios: CambioAvance[]) => {
      for (const c of cambios) await api.registrarAvance(c.id, c.avance, c.observacion);
      return cambios.length;
    },
    onSuccess: (n) => toast.success(n === 1 ? "Avance guardado" : `${n} avances guardados`),
    onError: alError,
    onSettled: refrescar,
  });

  // Administrador: mover o estirar una barra del Gantt cambia sus fechas
  const cambiarFechas = useMutation({
    mutationFn: ({ e, inicio, entrega }: { e: Equipo; inicio: string; entrega: string }) =>
      api.actualizarEquipo(e.id, { area: e.area, nombre: e.nombre, serie: e.serie, cantidad: e.cantidad, inicio, entrega }),
    onMutate: ({ e, inicio, entrega }) => {
      qc.setQueryData<Equipo[]>(["equipos"], (lista) => lista?.map((x) => (x.id === e.id ? { ...x, inicio, entrega } : x)));
    },
    onError: alError,
    onSettled: refrescar,
  });

  const nombreVista = areaSeleccionada === TODAS ? "Plan general" : areaSeleccionada;

  return (
    <div className="relative min-h-screen">
      <GridBackground />
      <Navbar ruta={nombreVista} />

      <div className={cn("relative z-10 mx-auto grid max-w-[1440px] gap-6 px-4 py-6 md:px-6 lg:px-8", esAdmin && "lg:grid-cols-[232px_minmax(0,1fr)]")}>
        {/* Navegación de áreas (estilo NavList de GitHub) */}
        {esAdmin && (
          <aside className="hidden lg:block">
            <h2 className="px-2 pb-1 font-sans text-xs font-semibold text-muted-foreground">Áreas</h2>
            <nav className="grid gap-0.5" aria-label="Áreas de producción">
              {[TODAS, ...areas].map((area) => {
                const activa = areaSeleccionada === area;
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setArea(area)}
                    aria-current={activa ? "page" : undefined}
                    className={cn(
                      "relative flex h-8 w-full items-center justify-between rounded-md px-2 text-left text-sm transition-colors duration-75 hover:bg-[#818b981a]",
                      activa && "bg-[#818b981a] font-semibold",
                    )}
                  >
                    {activa && <span className="absolute -left-2 top-1 h-6 w-1 rounded-md bg-enlace" />}
                    <span className="truncate">{area === TODAS ? "Plan general" : area}</span>
                    <Contador>{area === TODAS ? equipos.length : conteo.get(area) ?? 0}</Contador>
                  </button>
                );
              })}
            </nav>
            <p className="mt-4 border-t border-border px-2 pt-3 text-xs text-muted-foreground">
              {estado.data?.modo === "sheets" ? (
                <a href={estado.data.hojaUrl!} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  Abrir hoja de Google Sheets
                </a>
              ) : (
                "Modo local: Google Sheets no configurado"
              )}
            </p>
          </aside>
        )}

        <main className="min-w-0">
          {esAdmin && (
            <select
              value={areaSeleccionada}
              onChange={(e) => setArea(e.target.value)}
              className="mb-4 h-8 w-full rounded-md border border-border bg-secondary px-2 text-sm lg:hidden"
            >
              {[TODAS, ...areas].map((a) => (
                <option key={a} value={a}>
                  {a === TODAS ? "Plan general" : a}
                </option>
              ))}
            </select>
          )}

          {/* Encabezado (Subhead de GitHub) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
            <h1 className="text-[28px] font-normal leading-tight">{nombreVista}</h1>
            {esAdmin && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setImportando(true)}>
                  Importar Excel
                </Button>
                <Button size="sm" onClick={() => setEditando({ equipo: null })}>
                  Nuevo equipo
                </Button>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(Object.keys(resumen) as EstadoEquipo[]).map((k) => (
              <span key={k} className={cn("inline-flex items-center gap-1 rounded-full border px-2 text-xs font-medium leading-[22px]", ESTILO_ESTADO[k].tag)}>
                {ESTILO_ESTADO[k].etiqueta} <span className="tabular-nums">{resumen[k]}</span>
              </span>
            ))}
          </div>

          {!esAdmin ? (
            <div className="mt-4">
              {equiposQ.isError ? (
                <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-md border border-border bg-background text-sm text-muted-foreground">
                  <p>{(equiposQ.error as Error).message}</p>
                  <Button size="sm" variant="outline" onClick={refrescar}>
                    Reintentar
                  </Button>
                </div>
              ) : equiposQ.isLoading ? (
                <div className="flex h-60 items-center justify-center rounded-md border border-border bg-background text-sm text-muted-foreground">Cargando…</div>
              ) : (
                <AvanceArea equipos={filtrados} guardando={registrarAvances.isPending} onGuardar={(c) => registrarAvances.mutateAsync(c).then(() => undefined)} />
              )}
            </div>
          ) : (
            <>
          {/* Pestañas (UnderlineNav de GitHub) */}
          <nav className="mt-4 flex gap-2 border-b border-border" aria-label="Vistas">
            <Pestana activa={vista === "gantt"} onClick={() => setVista("gantt")}>
              Línea de tiempo
            </Pestana>
            <Pestana activa={vista === "tabla"} onClick={() => setVista("tabla")}>
              Tabla
            </Pestana>
          </nav>

          {/* Filtro y escala */}
          <div className="my-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar equipo o serie" className="h-8 bg-secondary pl-8 text-sm focus-visible:bg-background" />
            </div>
            {vista === "gantt" && (
              <div className="flex h-8 rounded-md border border-border bg-[#eff2f5] p-px" role="group" aria-label="Escala">
                {(["dia", "semana", "mes"] as Zoom[]).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoom(z)}
                    className={cn(
                      "rounded-[5px] px-3 text-sm capitalize",
                      zoom === z ? "border border-border bg-background font-semibold" : "text-foreground hover:bg-[#818b981a]",
                    )}
                  >
                    {z === "dia" ? "Día" : z}
                  </button>
                ))}
              </div>
            )}
          </div>

          {equiposQ.isError ? (
            <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-md border border-border bg-background text-sm text-muted-foreground">
              <p>{(equiposQ.error as Error).message}</p>
              <Button size="sm" variant="outline" onClick={refrescar}>
                Reintentar
              </Button>
            </div>
          ) : equiposQ.isLoading ? (
            <div className="flex h-60 items-center justify-center rounded-md border border-border bg-background text-sm text-muted-foreground">Cargando…</div>
          ) : vista === "gantt" ? (
            <Gantt
              equipos={filtrados}
              zoom={zoom}
              agruparPorArea={areaSeleccionada === TODAS}
              onSeleccionar={(e) => setEditando({ equipo: e })}
              onCambiarFechas={(e, inicio, entrega) => cambiarFechas.mutate({ e, inicio, entrega })}
            />
          ) : (
            <div className="scroll-fino max-h-[70vh] overflow-auto rounded-md border border-border bg-background">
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
                        <TableRow key={e.id} className="cursor-pointer border-border hover:bg-secondary" onClick={() => setEditando({ equipo: e })}>
                          {areaSeleccionada === TODAS && <TableCell className="py-2 text-muted-foreground">{e.area}</TableCell>}
                          <TableCell className="py-2 font-semibold hover:underline">{e.nombre}</TableCell>
                          <TableCell className="py-2 font-mono text-xs text-muted-foreground">{e.serie}</TableCell>
                          <TableCell className="py-2 text-center tabular-nums">{e.cantidad}</TableCell>
                          <TableCell className="py-2 text-center">{fechaLarga(e.inicio)}</TableCell>
                          <TableCell className="py-2 text-center">{fechaLarga(e.entrega)}</TableCell>
                          <TableCell className="py-2">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-[#818b9833]">
                                <div className="h-full bg-foreground" style={{ width: `${e.avance}%` }} />
                              </div>
                              <span className="w-10 text-right text-xs font-semibold tabular-nums">{e.avance}%</span>
                            </div>
                          </TableCell>
                          <TableCell className="py-2 text-xs text-muted-foreground">
                            {e.fechaAvance ? `${fechaCorta(diaLocal(e.fechaAvance))} · ${e.actualizadoPor}` : "—"}
                          </TableCell>
                          <TableCell className="py-2">
                            <span className={cn("rounded-full border px-2 text-xs font-medium leading-[20px]", est.tag)}>{est.etiqueta}</span>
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
            </>
          )}
        </main>
      </div>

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

/** Pestaña con subrayado (UnderlineNav de GitHub). */
const Pestana = ({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={activa ? "page" : undefined}
    className={cn("-mb-px border-b-2 px-2 pb-2 pt-1 text-sm", activa ? "border-foreground font-semibold" : "border-transparent hover:border-border")}
  >
    <span className="block rounded-md px-1 py-0.5 hover:bg-[#818b981a]">{children}</span>
  </button>
);

/** Contador gris redondeado (Counter de GitHub). */
const Contador = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full bg-[#818b981f] px-1.5 text-xs font-medium leading-[18px] tabular-nums">{children}</span>
);

export default Registro;
