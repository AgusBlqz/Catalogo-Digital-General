// Mapeo consistente de errores de dominio y autorización para Route Handlers

import { NextResponse } from "next/server";
import {
  ConfiguracionRepositorioError,
  NoEncontradoError,
  StockInsuficienteError,
  TransicionInvalidaError,
  ValidacionError,
} from "@/src/server/repositories/types";

export function respuestaNoAutorizado(): NextResponse {
  return NextResponse.json(
    {
      exito: false,
      mensaje: "No autorizado. Iniciá sesión como administrador para continuar.",
    },
    { status: 401 }
  );
}

export function manejarErrorApi(
  error: unknown,
  mensajeGenerico: string
): NextResponse {
  if (error instanceof ValidacionError) {
    return NextResponse.json(
      { exito: false, mensaje: error.message },
      { status: 400 }
    );
  }

  if (error instanceof NoEncontradoError) {
    return NextResponse.json(
      { exito: false, mensaje: error.message },
      { status: 404 }
    );
  }

  if (error instanceof StockInsuficienteError) {
    return NextResponse.json(
      {
        exito: false,
        mensaje: error.message,
        faltantes: error.faltantes,
      },
      { status: 409 }
    );
  }

  if (error instanceof TransicionInvalidaError) {
    return NextResponse.json(
      { exito: false, mensaje: error.message },
      { status: 409 }
    );
  }

  if (error instanceof ConfiguracionRepositorioError) {
    return NextResponse.json(
      { exito: false, mensaje: error.message },
      { status: 500 }
    );
  }

  console.error(`[API ERROR] ${mensajeGenerico}:`, error);
  return NextResponse.json(
    { exito: false, mensaje: mensajeGenerico },
    { status: 500 }
  );
}
