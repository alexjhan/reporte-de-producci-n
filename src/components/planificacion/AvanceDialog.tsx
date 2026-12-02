import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import type { Equipo } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { fechaHora, fechaLarga } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import { ESTILO_ESTADO, estadoDe } from "./estado";

type Props = {
  equipo: Equipo | null;
  onCerrar: () => void;
  guardando: boolean;
  onGuardar: (avance: number, observacion: string) => void;
  onEditar?: () => void; // sólo administradores
};

const AvanceDialog = ({ equipo, onCerrar, guardando, onGuardar, onEditar }: Props) => {
  const [avance, setAvance] = useState(0);
  const [observacion, setObservacion] = useState("");

  useEffect(() => {
    if (equipo) {
      setAvance(equipo.avance);
      setObservacion("");
    }
  }, [equipo]);

  const historial = useQuery({
    queryKey: ["historial", equipo?.id, equipo?.fechaAvance],
    queryFn: () => api.historial(equipo!.id),
    enabled: Boolean(equipo),
  });

  const estado = equipo ? ESTILO_ESTADO[estadoDe(equipo)] : null;

  return (
    <Dialog open={Boolean(equipo)} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        {equipo && estado && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 pr-6">
                {equipo.nombre}
                {onEditar && (
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEditar} title="Editar planificación">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
              </DialogTitle>
              <DialogDescription>
                {equipo.area} · Serie {equipo.serie || "—"} · {equipo.cantidad} und
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-3 gap-2 rounded-[6px] border border-border bg-secondary/40 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">Inicio</p>
                <p className="font-medium">{fechaLarga(equipo.inicio)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Entrega</p>
                <p className="font-medium">{fechaLarga(equipo.entrega)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Estado</p>
                <p className="flex items-center gap-1.5 font-medium">
                  <span className={cn("h-2 w-2 rounded-full", estado.punto)} />
                  {estado.etiqueta}
                </p>
              </div>
            </div>

            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                onGuardar(avance, observacion);
              }}
            >
              <div className="grid gap-2">
                <div className="flex items-center justify-between text-sm font-medium">
                  <span>Avance a la fecha</span>
                  <span className="flex items-center gap-1">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={avance}
                      onChange={(e) => setAvance(Math.min(100, Math.max(0, Number(e.target.value))))}
                      className="h-8 w-20 text-right tabular-nums"
                      required
                    />
                    %
                  </span>
                </div>
                <Slider value={[avance]} min={0} max={100} step={5} onValueChange={([v]) => setAvance(v)} />
              </div>
              <label className="grid gap-1.5 text-sm font-medium">
                Observación (opcional)
                <Textarea value={observacion} onChange={(e) => setObservacion(e.target.value)} rows={2} maxLength={500} placeholder="Ej.: falta material, se completó corte…" />
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onCerrar}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={guardando}>
                  {guardando ? "Guardando…" : "Guardar avance"}
                </Button>
              </div>
            </form>

            <div className="border-t border-border pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">Historial</p>
              <div className="max-h-40 overflow-auto text-sm">
                {historial.isLoading && <p className="text-muted-foreground">Cargando…</p>}
                {historial.data?.length === 0 && <p className="text-muted-foreground">Aún no hay registros de avance.</p>}
                {historial.data?.map((h, i) => (
                  <div key={i} className="flex gap-3 border-b border-border/50 py-1.5 last:border-0">
                    <span className="w-12 shrink-0 font-semibold tabular-nums">{h.avance}%</span>
                    <span className="min-w-0 flex-1">
                      <span className="text-xs text-muted-foreground">
                        {fechaHora(h.fecha)} · {h.usuario}
                      </span>
                      {h.observacion && <span className="block truncate">{h.observacion}</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AvanceDialog;
