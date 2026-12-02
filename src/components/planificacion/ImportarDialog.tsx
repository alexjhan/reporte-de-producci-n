import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, FileSpreadsheet, Upload } from "lucide-react";
import type { EquipoNuevo, ResultadoImportacion } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fechaLarga } from "@/lib/fechas";
import { toast } from "sonner";

type Props = {
  abierto: boolean;
  onCambiar: (abierto: boolean) => void;
  guardando: boolean;
  onImportar: (equipos: EquipoNuevo[]) => void;
};

const ImportarDialog = ({ abierto, onCambiar, guardando, onImportar }: Props) => {
  const entrada = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);

  useEffect(() => {
    if (!abierto) {
      setResultado(null);
      setArchivo("");
    }
  }, [abierto]);

  const leer = async (f: File) => {
    setArchivo(f.name);
    setLeyendo(true);
    try {
      setResultado(await api.importar(f));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLeyendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  };

  const filas = resultado?.filas ?? [];

  return (
    <Dialog open={abierto} onOpenChange={onCambiar}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar planificación desde Excel</DialogTitle>
          <DialogDescription>
            Columnas: Área, Equipo, Serie, Cantidad, Fecha inicio, Fecha entrega. Revise la vista previa antes de confirmar.
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) leer(f);
          }}
          className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border bg-secondary p-6 text-center"
        >
          <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{archivo || "Arrastre aquí su archivo .xlsx o selecciónelo"}</p>
          <div className="flex gap-2">
            <Button type="button" onClick={() => entrada.current?.click()} disabled={leyendo}>
              <Upload className="h-4 w-4" />
              {leyendo ? "Leyendo…" : "Seleccionar archivo"}
            </Button>
            <Button type="button" variant="outline" onClick={() => api.descargarPlantilla().catch((e) => toast.error(e.message))}>
              <Download className="h-4 w-4" />
              Descargar plantilla
            </Button>
          </div>
          <input
            ref={entrada}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && leer(e.target.files[0])}
          />
        </div>

        {resultado && resultado.errores.length > 0 && (
          <div className="max-h-32 overflow-auto rounded-md border border-[#d4a72c66] bg-[#fff8c5] p-3 text-sm text-[#1f2328]">
            <p className="mb-1 flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 text-[#9a6700]" /> {resultado.errores.length} fila(s) con errores no se importarán:
            </p>
            {resultado.errores.map((e) => (
              <p key={e.fila}>{e.fila > 0 ? `Fila ${e.fila}: ` : ""}{e.mensaje}</p>
            ))}
          </div>
        )}

        {filas.length > 0 && (
          <div className="scroll-fino max-h-64 overflow-auto rounded-md border border-border">
            <Table>
              <TableHeader className="sticky top-0 bg-secondary">
                <TableRow>
                  <TableHead className="h-9 text-xs">Fila</TableHead>
                  <TableHead className="h-9 text-xs">Área</TableHead>
                  <TableHead className="h-9 text-xs">Equipo</TableHead>
                  <TableHead className="h-9 text-xs">Serie</TableHead>
                  <TableHead className="h-9 text-right text-xs">Cant.</TableHead>
                  <TableHead className="h-9 text-xs">Inicio</TableHead>
                  <TableHead className="h-9 text-xs">Entrega</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filas.map((f) => (
                  <TableRow key={f.fila}>
                    <TableCell className="py-1.5 text-xs text-muted-foreground">{f.fila}</TableCell>
                    <TableCell className="py-1.5">{f.area}</TableCell>
                    <TableCell className="py-1.5 font-medium">{f.nombre}</TableCell>
                    <TableCell className="py-1.5 font-mono text-xs">{f.serie}</TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">{f.cantidad}</TableCell>
                    <TableCell className="py-1.5">{fechaLarga(f.inicio)}</TableCell>
                    <TableCell className="py-1.5">{fechaLarga(f.entrega)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onCambiar(false)}>
            Cancelar
          </Button>
          <Button disabled={!filas.length || guardando} onClick={() => onImportar(filas.map(({ fila: _f, ...e }) => e))}>
            {guardando ? "Importando…" : `Importar ${filas.length} equipo(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportarDialog;
