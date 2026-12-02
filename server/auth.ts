import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { Usuario } from "../shared/types.ts";
import { DATA_DIR, ROOT, config } from "./config.ts";

type UsuarioGuardado = Usuario & { password: string };

const ARCHIVO = path.join(DATA_DIR, "usuarios.json");
const EJEMPLO = path.join(ROOT, "server", "usuarios.ejemplo.json");
const DURACION_MS = 1000 * 60 * 60 * 12; // 12 horas

/** Lee server/data/usuarios.json (se crea desde el ejemplo la primera vez). */
const leerUsuarios = (): UsuarioGuardado[] => {
  if (!fs.existsSync(ARCHIVO)) fs.copyFileSync(EJEMPLO, ARCHIVO);
  return JSON.parse(fs.readFileSync(ARCHIVO, "utf8"));
};

const sinPassword = ({ password: _p, ...u }: UsuarioGuardado): Usuario => u;

const iguales = (a: string, b: string) => {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};

const firmar = (datos: string) => crypto.createHmac("sha256", config.secreto).update(datos).digest("base64url");

export const iniciarSesion = (usuario: string, password: string) => {
  const encontrado = leerUsuarios().find((u) => u.usuario === usuario.trim().toLowerCase());
  if (!encontrado || !iguales(encontrado.password, password)) return null;
  const datos = Buffer.from(JSON.stringify({ u: encontrado.usuario, exp: Date.now() + DURACION_MS })).toString("base64url");
  return { token: `${datos}.${firmar(datos)}`, usuario: sinPassword(encontrado) };
};

const verificarToken = (token: string): Usuario | null => {
  const [datos, firma] = token.split(".");
  if (!datos || !firma || !iguales(firma, firmar(datos))) return null;
  try {
    const { u, exp } = JSON.parse(Buffer.from(datos, "base64url").toString());
    if (typeof exp !== "number" || exp < Date.now()) return null;
    const encontrado = leerUsuarios().find((x) => x.usuario === u);
    return encontrado ? sinPassword(encontrado) : null;
  } catch {
    return null;
  }
};

declare module "express-serve-static-core" {
  interface Request {
    usuario?: Usuario;
  }
}

export const requiereSesion = (req: Request, res: Response, next: NextFunction) => {
  const cabecera = req.headers.authorization ?? "";
  const usuario = cabecera.startsWith("Bearer ") ? verificarToken(cabecera.slice(7)) : null;
  if (!usuario) {
    res.status(401).json({ error: "Sesión no válida o expirada" });
    return;
  }
  req.usuario = usuario;
  next();
};

export const requiereAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (req.usuario?.rol !== "admin") {
    res.status(403).json({ error: "Sólo el administrador de planificación puede hacer esto" });
    return;
  }
  next();
};

export const puedeVerArea = (usuario: Usuario, area: string) => usuario.rol === "admin" || usuario.area === area;
