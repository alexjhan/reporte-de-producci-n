import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Equipo } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
              <DialogTitle className="flex items-center justify-between gap-2 pr-8 text-2xl font-normal">
                {equipo.nombre}
                {onEditar && (
                  <Button variant="outline" size="sm" className="h-7 px-2.5 font-sans text-xs" onClick={onEditar}>
                    Editar
                  </Button>
                )}
              </DialogTitle>
              <DialogDescription>
                {equipo.area} · Serie {equipo.serie || "—"} · {equipo.cantidad} und
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-secondary p-3 text-xs">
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
                <p className="pt-0.5">
                  <span className={cn("rounded-full border px-2 font-medium leading-[20px]", estado.tag)}>{estado.etiqueta}</span>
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
              <label className="grid gap-1.5 text-sm font-semibold">
                Avance a la fecha (%)
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={avance}
                  onChange={(e) => setAvance(Math.min(100, Math.max(0, Number(e.target.value))))}
                  className="w-32 tabular-nums"
                  required
                />
              </label>
              <label className="grid gap-1.5 text-sm font-semibold">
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
              <p className="mb-2 text-sm font-semibold">Historial</p>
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
