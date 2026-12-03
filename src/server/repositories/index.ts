// Selector de repositorio activo según variable de entorno DATA_PROVIDER

import { LocalFileRepository } from "@/src/server/repositories/local-file";
import { GoogleSheetsRepository } from "@/src/server/repositories/google-sheets";
import {
  ConfiguracionRepositorioError,
  type RepositorioCatalogo,
} from "@/src/server/repositories/types";

const localRepo = new LocalFileRepository();
const googleSheetsRepo = new GoogleSheetsRepository();

export function obtenerRepositorio(): RepositorioCatalogo {
  const proveedor = (process.env.DATA_PROVIDER || "local").trim().toLowerCase();

  if (proveedor === "local" || proveedor === "") {
    return localRepo;
  }

  if (proveedor === "google-sheets") {
    return googleSheetsRepo;
  }

  throw new ConfiguracionRepositorioError(
    `DATA_PROVIDER '${proveedor}' no soportado. Valores válidos: 'local' o 'google-sheets'.`
  );
}
