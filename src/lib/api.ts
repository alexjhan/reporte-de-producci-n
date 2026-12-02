import type { Equipo, EquipoNuevo, EstadoServidor, RegistroAvance, ResultadoImportacion, Usuario } from "@shared/types";

const TOKEN_KEY = "reporte_produccion.token";

export const tokenGuardado = () => localStorage.getItem(TOKEN_KEY);
export const guardarToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string) {
    super(mensaje);
  }
}

const solicitar = async <T,>(ruta: string, opciones: RequestInit = {}): Promise<T> => {
  const token = tokenGuardado();
  const headers = new Headers(opciones.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (opciones.body && !(opciones.body instanceof FormData)) headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, { ...opciones, headers });
  } catch {
    throw new ErrorApi(0, "No se pudo conectar con el servidor. ¿Está encendida la PC servidor?");
  }
  if (res.status === 401 && ruta !== "/login") {
    guardarToken(null);
    window.dispatchEvent(new Event("sesion-expirada"));
  }
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => ({}));
    throw new ErrorApi(res.status, cuerpo.error ?? `Error ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  const tipo = res.headers.get("Content-Type") ?? "";
  return (tipo.includes("json") ? res.json() : res.blob()) as Promise<T>;
};

export const api = {
  login: (usuario: string, password: string) =>
    solicitar<{ token: string; usuario: Usuario }>("/login", { method: "POST", body: JSON.stringify({ usuario, password }) }),
  sesion: () => solicitar<{ usuario: Usuario }>("/sesion"),
  estado: () => solicitar<EstadoServidor>("/estado"),
  equipos: () => solicitar<Equipo[]>("/equipos"),
  crearEquipos: (equipos: EquipoNuevo[]) => solicitar<Equipo[]>("/equipos", { method: "POST", body: JSON.stringify(equipos) }),
  actualizarEquipo: (id: string, datos: EquipoNuevo) =>
    solicitar<Equipo>(`/equipos/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(datos) }),
  eliminarEquipo: (id: string) => solicitar<void>(`/equipos/${encodeURIComponent(id)}`, { method: "DELETE" }),
  registrarAvance: (id: string, avance: number, observacion: string) =>
    solicitar<Equipo>(`/equipos/${encodeURIComponent(id)}/avance`, { method: "POST", body: JSON.stringify({ avance, observacion }) }),
  historial: (id: string) => solicitar<RegistroAvance[]>(`/equipos/${encodeURIComponent(id)}/historial`),
  importar: (archivo: File) => {
    const datos = new FormData();
    datos.append("archivo", archivo);
    return solicitar<ResultadoImportacion>("/importar", { method: "POST", body: datos });
  },
  descargarPlantilla: async () => {
    const blob = await solicitar<Blob>("/plantilla");
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: "plantilla-planificacion.xlsx" });
    a.click();
    URL.revokeObjectURL(url);
  },
};
