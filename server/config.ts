import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const DATA_DIR = path.join(ROOT, "server", "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

const leerSecreto = () => {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const archivo = path.join(DATA_DIR, ".secret");
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, crypto.randomBytes(32).toString("hex"));
  return fs.readFileSync(archivo, "utf8").trim();
};

const rutaCredenciales = process.env.GOOGLE_APPLICATION_CREDENTIALS
  ? path.resolve(ROOT, process.env.GOOGLE_APPLICATION_CREDENTIALS)
  : "";

export const config = {
  port: Number(process.env.PORT ?? 3001),
  sheetId: process.env.GOOGLE_SHEET_ID?.trim() ?? "",
  credenciales: rutaCredenciales,
  secreto: leerSecreto(),
  /** Se usa Google Sheets sólo si hay ID de hoja y archivo de credenciales. */
  get usarSheets() {
    return Boolean(this.sheetId && this.credenciales && fs.existsSync(this.credenciales));
  },
};
