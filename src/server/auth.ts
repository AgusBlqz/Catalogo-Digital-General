// Autenticación administrativa mediante clave en .env.local y cookie firmada HMAC-SHA256

import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "admin_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

function obtenerSecretoSesion(): string {
  return (process.env.ADMIN_SESSION_SECRET || "").trim();
}

function obtenerPasswordConfigurada(): string {
  return process.env.ADMIN_PASSWORD || "";
}

export function configuracionAuthCompleta(): boolean {
  return obtenerPasswordConfigurada().length > 0 && obtenerSecretoSesion().length > 0;
}

function sha256Buffer(valor: string): Buffer {
  return crypto.createHash("sha256").update(valor, "utf8").digest();
}

export function verificarPasswordAdmin(passwordIngresada: string): boolean {
  const passwordReal = obtenerPasswordConfigurada();
  if (!passwordReal || !passwordIngresada) return false;
  return crypto.timingSafeEqual(
    sha256Buffer(passwordIngresada),
    sha256Buffer(passwordReal)
  );
}

function firmarPayload(expMs: number, secreto: string): string {
  const payload = String(expMs);
  const firma = crypto
    .createHmac("sha256", secreto)
    .update(payload)
    .digest("hex");
  return `${payload}.${firma}`;
}

export function verificarTokenSesion(token: string | undefined): boolean {
  if (!token) return false;
  const secreto = obtenerSecretoSesion();
  if (!secreto) return false;

  const partes = token.split(".");
  if (partes.length !== 2) return false;

  const [expStr, firmaRecibida] = partes;
  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    return false;
  }

  const firmaEsperada = crypto
    .createHmac("sha256", secreto)
    .update(expStr)
    .digest("hex");

  const bufRecibida = Buffer.from(firmaRecibida, "utf8");
  const bufEsperada = Buffer.from(firmaEsperada, "utf8");
  if (bufRecibida.length !== bufEsperada.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufRecibida, bufEsperada);
}

export async function estaAutenticadoAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verificarTokenSesion(token);
}

export async function establecerCookieAdmin(): Promise<void> {
  const secreto = obtenerSecretoSesion();
  if (!secreto) {
    throw new Error("ADMIN_SESSION_SECRET no está configurado en el servidor.");
  }

  const token = firmarPayload(Date.now() + SESSION_DURATION_MS, secreto);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });
}

export async function limpiarCookieAdmin(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}
