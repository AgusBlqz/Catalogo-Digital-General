// Almacenamiento seguro de imágenes locales en data/uploads/ y lectura controlada (RF-18, RNF-03)

import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { ValidacionError } from "@/src/server/repositories/types";

export const MAX_BYTES_IMAGEN = 5 * 1024 * 1024; // 5 MB

const REGEX_NOMBRE_IMAGEN_SEGURA = /^img-[a-f0-9]+\.(png|jpe?g|webp|svg)$/;

const MAPA_FORMATOS: Record<string, { ext: string; contentType: string }> = {
  png: { ext: "png", contentType: "image/png" },
  "image/png": { ext: "png", contentType: "image/png" },
  jpg: { ext: "jpg", contentType: "image/jpeg" },
  jpeg: { ext: "jpg", contentType: "image/jpeg" },
  "image/jpeg": { ext: "jpg", contentType: "image/jpeg" },
  "image/jpg": { ext: "jpg", contentType: "image/jpeg" },
  webp: { ext: "webp", contentType: "image/webp" },
  "image/webp": { ext: "webp", contentType: "image/webp" },
  svg: { ext: "svg", contentType: "image/svg+xml" },
  "image/svg+xml": { ext: "svg", contentType: "image/svg+xml" },
};

function obtenerUploadsDir(): string {
  return path.join(process.cwd(), "data", "uploads");
}

function resolverFormato(
  mimeOExtension: string
): { ext: string; contentType: string } | null {
  const limpio = (mimeOExtension || "").trim().toLowerCase();
  if (!limpio) return null;

  const sinPunto = limpio.startsWith(".") ? limpio.slice(1) : limpio;
  if (MAPA_FORMATOS[sinPunto]) {
    return MAPA_FORMATOS[sinPunto];
  }

  // Si pasaron nombre de archivo completo (ej. "producto.jpeg")
  if (sinPunto.includes(".") && !sinPunto.includes("/")) {
    const ext = sinPunto.split(".").pop() ?? "";
    if (MAPA_FORMATOS[ext]) {
      return MAPA_FORMATOS[ext];
    }
  }

  return null;
}

/**
 * Valida formato y tamaño (<= 5 MB), guarda atómicamente en `data/uploads/`
 * con nombre `img-<sha256_corto>.<ext>` y devuelve `/api/imagenes/<nombre>`.
 */
export async function guardarImagenBuffer(
  buffer: Buffer,
  mimeOExtension: string
): Promise<string> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ValidacionError("El archivo de imagen está vacío.");
  }

  if (buffer.length > MAX_BYTES_IMAGEN) {
    throw new ValidacionError(
      "La imagen supera el tamaño máximo permitido de 5 MB."
    );
  }

  const formato = resolverFormato(mimeOExtension);
  if (!formato) {
    throw new ValidacionError(
      "Formato de imagen no compatible. Usá .png, .jpg, .jpeg, .webp o .svg."
    );
  }

  if (formato.ext === "svg") {
    const textoSvg = buffer.toString("utf8");
    if (/<script[\s>]/i.test(textoSvg) || /javascript:/i.test(textoSvg)) {
      throw new ValidacionError(
        "El archivo SVG contiene contenido potencialmente inseguro."
      );
    }
  }

  const hash = crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex")
    .slice(0, 16);
  const nombreArchivo = `img-${hash}.${formato.ext}`;
  const uploadsDir = obtenerUploadsDir();
  const destino = path.join(uploadsDir, nombreArchivo);
  const temporal = `${destino}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2)}.tmp`;

  await fs.mkdir(uploadsDir, { recursive: true });

  try {
    await fs.writeFile(temporal, buffer);
    await fs.rename(temporal, destino);
  } catch (error) {
    try {
      await fs.unlink(temporal);
    } catch {
      // Ignora fallo al limpiar archivo temporal
    }
    throw error;
  }

  return `/api/imagenes/${nombreArchivo}`;
}

/**
 * Lee una imagen de `data/uploads/` validando estrictamente el nombre contra path traversal.
 */
export async function leerImagenLocal(
  nombre: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const limpio = (nombre || "").trim();
  if (!REGEX_NOMBRE_IMAGEN_SEGURA.test(limpio)) {
    return null;
  }

  const uploadsDir = path.resolve(obtenerUploadsDir());
  const rutaFinal = path.resolve(uploadsDir, limpio);
  if (!rutaFinal.startsWith(uploadsDir + path.sep)) {
    return null;
  }

  const ext = limpio.split(".").pop()?.toLowerCase() ?? "";
  const formato = MAPA_FORMATOS[ext];
  if (!formato) return null;

  try {
    const buffer = await fs.readFile(rutaFinal);
    return { buffer, contentType: formato.contentType };
  } catch {
    return null;
  }
}
