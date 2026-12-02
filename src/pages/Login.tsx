import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import GridBackground from "@/components/GridBackground";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSesion } from "@/lib/auth";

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
    <main className="relative flex min-h-screen items-center justify-center bg-background px-4">
      <GridBackground />
      <form onSubmit={enviar} className="relative z-10 grid w-full max-w-sm gap-4 rounded-[6px] border border-border bg-card p-6 shadow-sm">
        <div className="mb-2 flex items-center gap-2.5">
          <Logo size={30} />
          <div>
            <h1 className="text-lg font-semibold leading-tight">Producción</h1>
            <p className="text-xs text-muted-foreground">Ingrese con su usuario de área</p>
          </div>
        </div>
        <label className="grid gap-1.5 text-sm font-medium">
          Usuario
          <Input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" placeholder="nombre.apellido" required autoFocus />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Contraseña
          <Input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={enviando}>
          {enviando ? "Ingresando…" : "Ingresar"}
        </Button>
      </form>
    </main>
  );
};

export default Login;
