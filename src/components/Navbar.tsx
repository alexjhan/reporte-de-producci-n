import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import Avatar from "@/components/Avatar";
import Logo from "@/components/Logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSesion } from "@/lib/auth";

const Reloj = () => {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const fecha = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "2-digit", month: "short" }).format(ahora);
  const hora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false }).format(ahora);
  return (
    <time dateTime={ahora.toISOString()} className="hidden text-[13px] tabular-nums text-muted-foreground md:block">
      {fecha.replace(".", "")} · {hora}
    </time>
  );
};

/** Barra superior al estilo de GitHub: logo, ruta de navegación, reloj y menú de usuario. */
const Navbar = ({ ruta }: { ruta?: ReactNode }) => {
  const { usuario, salir } = useSesion();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-secondary">
      <div className="flex h-14 items-center gap-3 px-4">
        <Link to="/" className="flex shrink-0 items-center rounded-md p-1 hover:bg-accent" aria-label="Inicio">
          <Logo size={22} />
        </Link>
        <nav className="flex min-w-0 items-center gap-1.5 text-sm" aria-label="Ruta">
          <Link to="/registro" className="truncate rounded-md px-1.5 py-1 font-semibold hover:bg-accent">
            Producción
          </Link>
          {ruta && (
            <>
              <span className="text-muted-foreground">/</span>
              <span className="truncate px-1.5 font-semibold">{ruta}</span>
            </>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <Reloj />
          {usuario ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-foreground">
                <Avatar nombre={usuario.nombre} />
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-sm font-semibold">{usuario.nombre}</span>
                  <span className="block text-xs text-muted-foreground">
                    {usuario.rol === "admin" ? "Administrador · todas las áreas" : `Responsable · ${usuario.area}`}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={salir} className="cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link to="/login" className="rounded-md border border-border bg-background px-3 py-1 text-sm font-medium hover:bg-accent">
              Ingresar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
