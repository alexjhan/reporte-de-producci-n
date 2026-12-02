import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { Usuario } from "@shared/types";
import { api, guardarToken, tokenGuardado } from "./api";

type ContextoSesion = {
  usuario: Usuario | null;
  cargando: boolean;
  entrar: (usuario: string, password: string) => Promise<void>;
  salir: () => void;
};

const Contexto = createContext<ContextoSesion | null>(null);

export const ProveedorSesion = ({ children }: { children: ReactNode }) => {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(Boolean(tokenGuardado()));

  useEffect(() => {
    if (tokenGuardado()) {
      api
        .sesion()
        .then((r) => setUsuario(r.usuario))
        .catch(() => setUsuario(null))
        .finally(() => setCargando(false));
    }
    const expirada = () => setUsuario(null);
    window.addEventListener("sesion-expirada", expirada);
    return () => window.removeEventListener("sesion-expirada", expirada);
  }, []);

  const entrar = useCallback(async (u: string, p: string) => {
    const r = await api.login(u, p);
    guardarToken(r.token);
    setUsuario(r.usuario);
  }, []);

  const salir = useCallback(() => {
    guardarToken(null);
    setUsuario(null);
  }, []);

  return <Contexto.Provider value={{ usuario, cargando, entrar, salir }}>{children}</Contexto.Provider>;
};

export const useSesion = () => {
  const c = useContext(Contexto);
  if (!c) throw new Error("useSesion debe usarse dentro de ProveedorSesion");
  return c;
};

export const RutaProtegida = ({ children }: { children: ReactNode }) => {
  const { usuario, cargando } = useSesion();
  const location = useLocation();
  if (cargando) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Cargando…</div>;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  return <>{children}</>;
};
