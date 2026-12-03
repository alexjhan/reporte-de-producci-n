import { useEffect, useState, type FormEvent } from "react";
import type { Equipo, EquipoNuevo } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { hoyIso } from "@/lib/fechas";

type Props = {
  abierto: boolean;
  onCambiar: (abierto: boolean) => void;
  areas: string[];
  areaInicial: string;
  equipo: Equipo | null; // null = nuevo
  guardando: boolean;
  onGuardar: (datos: EquipoNuevo) => void;
  onEliminar?: () => void;
};

const vacio = (area: string): EquipoNuevo => ({ area, nombre: "", serie: "", cantidad: 1, inicio: hoyIso(), entrega: hoyIso() });

const EquipoDialog = ({ abierto, onCambiar, areas, areaInicial, equipo, guardando, onGuardar, onEliminar }: Props) => {
  const [datos, setDatos] = useState<EquipoNuevo>(vacio(areaInicial));
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  useEffect(() => {
    if (abierto) {
      setDatos(equipo ? { ...equipo } : vacio(areaInicial));
      setConfirmarBorrado(false);
    }
  }, [abierto, equipo, areaInicial]);

  const set = <K extends keyof EquipoNuevo>(k: K, v: EquipoNuevo[K]) => setDatos((d) => ({ ...d, [k]: v }));
  const fechasMal = datos.entrega < datos.inicio;

  const enviar = (ev: FormEvent) => {
    ev.preventDefault();
    if (!fechasMal) onGuardar({ ...datos, cantidad: Number(datos.cantidad) });
  };

  return (
    <Dialog open={abierto} onOpenChange={onCambiar}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{equipo ? "Editar planificación" : "Nuevo equipo"}</DialogTitle>
          <DialogDescription>{equipo ? `${equipo.id}` : "Agregue un equipo al plan de producción de un área."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-semibold">
            Área
            <select
              value={datos.area}
              onChange={(e) => set("area", e.target.value)}
              className="h-9 rounded-md border border-input bg-secondary px-3 text-sm font-normal"
              required
            >
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            Nombre del equipo
            <Input value={datos.nombre} onChange={(e) => set("nombre", e.target.value)} required autoFocus />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-sm font-semibold">
              Serie
              <Input value={datos.serie} onChange={(e) => set("serie", e.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Cantidad
              <Input type="number" min={1} step={1} value={datos.cantidad} onChange={(e) => set("cantidad", Number(e.target.value))} required />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-sm font-semibold">
              Fecha de inicio
              <Input type="date" value={datos.inicio} onChange={(e) => set("inicio", e.target.value)} required />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Fecha de entrega
              <Input type="date" value={datos.entrega} min={datos.inicio} onChange={(e) => set("entrega", e.target.value)} required />
            </label>
          </div>
          {fechasMal && <p className="text-sm text-destructive">La entrega no puede ser anterior al inicio.</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            {equipo && onEliminar ? (
              confirmarBorrado ? (
                <Button type="button" variant="destructive" onClick={onEliminar} disabled={guardando}>
                  Confirmar eliminación
                </Button>
              ) : (
                <Button type="button" variant="outline" className="text-destructive" onClick={() => setConfirmarBorrado(true)}>
                  Eliminar
                </Button>
              )
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onCambiar(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={guardando || fechasMal}>
                {guardando ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EquipoDialog;
