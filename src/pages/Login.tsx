import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSesion } from "@/lib/auth";

/** Pantalla de ingreso, al estilo del login de GitHub. */
const Login = () => {
  const { usuario, entrar } = useSesion();
  const navigate = useNavigate();
  const location = useLocation();
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const destino = (location.state as { desde?: string } | null)?.desde ?? "/registro";
  if (usuario) return <Navigate to={destino} replace />;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      await entrar(u, p);
      navigate(destino, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center bg-background px-4 pt-14">
      <Logo size={30} />
      <h1 className="mt-6 text-2xl font-light tracking-[-0.01em]">Ingresar a Producción</h1>

      <div className="mt-4 w-full max-w-[340px]">
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-md border border-[#ff818266] bg-[#ffebe9] px-4 py-3 text-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#d1242f]" />
            {error}
          </div>
        )}
        <form onSubmit={enviar} className="grid gap-4 rounded-md border border-border bg-secondary p-4">
          <label className="grid gap-1.5 text-sm">
            Usuario
            <Input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" placeholder="nombre.apellido" required autoFocus />
          </label>
          <label className="grid gap-1.5 text-sm">
            Contraseña
            <Input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
          </label>
          <Button type="submit" disabled={enviando} className="w-full">
            {enviando ? "Ingresando…" : "Ingresar"}
          </Button>
        </form>
        <p className="mt-4 rounded-md border border-border px-4 py-3 text-center text-sm text-muted-foreground">
          ¿No tiene usuario? Pídalo al área de planificación.
        </p>
      </div>
    </main>
  );
};

export default Login;
