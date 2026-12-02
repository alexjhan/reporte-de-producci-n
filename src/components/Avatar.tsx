import { cn } from "@/lib/utils";

const COLORES = ["#0969da", "#1f883d", "#8250df", "#bf3989", "#bc4c00", "#1b7c83", "#9a6700", "#cf222e"];

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

const colorDe = (texto: string) => COLORES[[...texto].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORES.length];

/** Avatar circular con iniciales (al estilo de GitHub). */
const Avatar = ({ nombre, className }: { nombre: string; className?: string }) => (
  <span
    className={cn("inline-flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full text-[11px] font-semibold text-white ring-1 ring-black/10", className)}
    style={{ backgroundColor: colorDe(nombre) }}
    aria-hidden="true"
  >
    {iniciales(nombre)}
  </span>
);

export default Avatar;
