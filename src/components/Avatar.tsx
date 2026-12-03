import { cn } from "@/lib/utils";

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** Avatar circular con iniciales (al estilo de GitHub). */
const Avatar = ({ nombre, className }: { nombre: string; className?: string }) => (
  <span
    className={cn("inline-flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full text-[11px] font-semibold text-foreground bg-[#eaeef2] ring-1 ring-[#1f2328]/15", className)}
    aria-hidden="true"
  >
    {iniciales(nombre)}
  </span>
);

export default Avatar;
