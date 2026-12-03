import { useMemo, useState } from "react";
import type { Equipo } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { diaLocal, fechaCorta, fechaLarga } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import { ESTILO_ESTADO, estadoDe } from "./estado";

export type CambioAvance = { id: string; avance: number; observacion: string };

type Props = {
  equipos: Equipo[];
  guardando: boolean;
  onGuardar: (cambios: CambioAvance[]) => Promise<void>;
};

type Borrador = Record<string, { avance: string; observacion: string }>;

/**
 * Vista del responsable de área: lista de sus equipos con el estado a la vista
 * y un campo para escribir el avance de cada uno. Un solo botón guarda todo.
 */
const AvanceArea = ({ equipos, guardando, onGuardar }: Props) => {
  const [borrador, setBorrador] = useState<Borrador>({});

  const ordenados = useMemo(
    () => [...equipos].sort((a, b) => a.entrega.localeCompare(b.entrega)),
    [equipos],
  );

  const cambios = useMemo(() => {
    const lista: CambioAvance[] = [];
    for (const e of equipos) {
      const b = borrador[e.id];
      if (!b || b.avance.trim() === "") continue;
      const n = Number(b.avance);
      if (
        Number.isFinite(n) &&
        n >= 0 &&
        n <= 100 &&
        (n !== e.avance || b.observacion.trim())
      ) {
        lista.push({ id: e.id, avance: n, observacion: b.observacion.trim() });
      }
    }
    return lista;
  }, [borrador, equipos]);

  const invalidos = Object.values(borrador).some((b) => {
    if (b.avance.trim() === "") return false;
    const n = Number(b.avance);
    return !Number.isFinite(n) || n < 0 || n > 100;
  });

  const set = (id: string, campo: "avance" | "observacion", valor: string) =>
    setBorrador((d) => ({
      ...d,
      [id]: { avance: "", observacion: "", ...d[id], [campo]: valor },
    }));

  const guardar = async () => {
    try {
      await onGuardar(cambios);
      setBorrador({});
    } catch {
      // El error ya se muestra en pantalla; se conservan los valores escritos para reintentar
    }
  };

  return (
    <div>
      <div className="overflow-hidden rounded-md border border-border bg-background">
        <div className="hidden grid-cols-[minmax(0,1fr)_120px_110px_150px_minmax(0,220px)] gap-4 border-b border-border bg-secondary px-4 py-2 text-xs font-semibold md:grid">
          <span>Equipo</span>
          <span>Entrega</span>
          <span>Avance actual</span>
          <span>Nuevo avance</span>
          <span>Observación</span>
        </div>

        {ordenados.map((e) => {
          const est = ESTILO_ESTADO[estadoDe(e)];
          const b = borrador[e.id];
          const valor = b?.avance ?? "";
          const n = Number(valor);
          const malo =
            valor.trim() !== "" && (!Number.isFinite(n) || n < 0 || n > 100);
          return (
            <div
              key={e.id}
              className="grid gap-3 border-b border-border px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_120px_110px_150px_minmax(0,220px)] md:items-center md:gap-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{e.nombre}</span>
                  <span
                    className={cn(
                      "rounded-full border px-2 text-xs font-medium leading-[20px]",
                      est.tag,
                    )}
                  >
                    {est.etiqueta}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <span className="font-mono">{e.serie || "s/serie"}</span> ·{" "}
                  {e.cantidad} und · inicio {fechaCorta(e.inicio)}
                </p>
              </div>

              {/* En celular, entrega y avance actual van lado a lado */}
              <div className="grid grid-cols-2 gap-3 md:contents">
                <div className="text-sm">
                  <span className="block text-xs text-muted-foreground md:hidden">
                    Entrega
                  </span>
                  {fechaLarga(e.entrega)}
                </div>

                <div>
                  <span className="block text-xs text-muted-foreground md:hidden">
                    Avance actual
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-14 overflow-hidden rounded-full bg-[#818b9833]">
                      <div
                        className="h-full bg-foreground"
                        style={{ width: `${e.avance}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold tabular-nums">
                      {e.avance}%
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {e.fechaAvance
                      ? fechaCorta(diaLocal(e.fechaAvance))
                      : "sin registro"}
                  </p>
                </div>
              </div>

              {/* En celular, el avance y la observación van en una sola fila */}
              <div className="flex gap-2 md:contents">
                <label className="flex shrink-0 items-center gap-1.5 text-sm">
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={valor}
                    onChange={(ev) => set(e.id, "avance", ev.target.value)}
                    placeholder={String(e.avance)}
                    aria-label={`Nuevo avance de ${e.nombre}`}
                    className={cn(
                      "h-8 w-20 tabular-nums md:w-24",
                      malo && "border-foreground border-2",
                    )}
                  />
                  %
                </label>

                <Input
                  value={b?.observacion ?? ""}
                  onChange={(ev) => set(e.id, "observacion", ev.target.value)}
                  placeholder="Observación (opcional)"
                  maxLength={500}
                  aria-label={`Observación de ${e.nombre}`}
                  className="h-8 min-w-0 flex-1"
                />
              </div>
            </div>
          );
        })}

        {ordenados.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No hay equipos planificados en su área.
          </p>
        )}
      </div>

      {ordenados.length > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 mt-3 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-background px-4 py-3 md:mx-0 md:border-t-0 md:bg-transparent md:px-0">
          <span className="text-sm text-muted-foreground">
            {invalidos
              ? "El avance debe estar entre 0 y 100"
              : cambios.length
                ? `${cambios.length} equipo(s) por guardar`
                : "Escriba el avance de hoy"}
          </span>
          {cambios.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBorrador({})}
              disabled={guardando}
            >
              Descartar
            </Button>
          )}
          <Button
            size="sm"
            onClick={guardar}
            disabled={!cambios.length || invalidos || guardando}
          >
            {guardando ? "Guardando…" : "Guardar avances"}
          </Button>
        </div>
      )}
    </div>
  );
};

export default AvanceArea;
