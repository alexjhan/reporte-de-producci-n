// Tipos compartidos entre el servidor (server/) y la aplicación web (src/).

export const AREAS = [
  "Laser",
  "Habilitado",
  "Pre ensamble",
  "Soldadura manual",
  "Soldadura con robot",
  "Pintura",
  "Ensamble de máquinas",
  "Mecanizado",
  "Fundición",
  "Montaje de hornos",
] as const;

export type Rol = "admin" | "area";

export type Usuario = {
  nombre: string;
  usuario: string;
  area: string; // "*" para administradores
  rol: Rol;
};

/** Un equipo planificado dentro de un área (una barra del Gantt). */
export type Equipo = {
  id: string;
  area: string;
  nombre: string;
  serie: string;
  cantidad: number;
  inicio: string; // YYYY-MM-DD
  entrega: string; // YYYY-MM-DD
  avance: number; // 0 - 100
  fechaAvance: string; // ISO del último registro de avance ("" si no hay)
  actualizadoPor: string;
};

export type EquipoNuevo = Pick<Equipo, "area" | "nombre" | "serie" | "cantidad" | "inicio" | "entrega">;

export type RegistroAvance = {
  fecha: string; // ISO
  equipoId: string;
  area: string;
  equipo: string;
  serie: string;
  avance: number;
  usuario: string;
  observacion: string;
};

export type FilaImportada = EquipoNuevo & { fila: number };

export type ResultadoImportacion = {
  filas: FilaImportada[];
  errores: { fila: number; mensaje: string }[];
};

export type EstadoServidor = {
  modo: "sheets" | "local";
  hojaUrl: string | null;
  areas: string[];
};
