'use client';

// Modal de importación masiva (.csv / .xlsx) con selección explícita de modo y reporte por fila

import React, { useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { COLUMNAS_ESTANDAR } from '@/src/lib/planillas';
import type { ModoImportacion, ResultadoImportacion } from '@/src/types/producto';

interface ModalImportarPlanillaProps {
  alCerrar: () => void;
  alCompletar: () => Promise<void>;
}

export default function ModalImportarPlanilla({
  alCerrar,
  alCompletar,
}: ModalImportarPlanillaProps): React.JSX.Element {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [modo, setModo] = useState<ModoImportacion>('restock');
  const [procesando, setProcesando] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);

  const handleImportar = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!archivo || procesando) return;

    setProcesando(true);
    setError('');
    setResultado(null);

    try {
      const formData = new FormData();
      formData.append('archivo', archivo);
      formData.append('modo', modo);

      const res = await fetch('/api/productos/importar', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
        resultado?: ResultadoImportacion;
      };

      if (!res.ok || !data.exito || !data.resultado) {
        setError(data.mensaje || 'No se pudo procesar la planilla.');
        return;
      }

      setResultado(data.resultado);
      await alCompletar();
    } catch {
      setError('Error de red al subir la planilla.');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={alCerrar}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Importar planilla de inventario"
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl p-6 sm:p-7 z-10 max-h-[92vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-teal-700" />
            <h2 className="text-lg font-bold text-slate-950">
              Importar planilla (.csv o .xlsx)
            </h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar importador"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#f6f7f9] border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">
            Columnas estándar soportadas (empareja por <code>sku</code> o <code>id</code>):
          </p>
          <p className="font-mono text-[11px] text-slate-700 break-words bg-white p-2.5 rounded-lg border border-slate-200">
            {COLUMNAS_ESTANDAR.join(', ')}
          </p>
          <p className="text-[11px] text-slate-500">
            También acepta sinónimos como <code>rubro</code>, <code>cantidad</code> o <code>valor</code> y CSV con separador <code>,</code> o <code>;</code>.
          </p>
        </div>

        <form onSubmit={handleImportar} className="space-y-4 text-xs sm:text-sm">
          {/* Selector de modo */}
          <div className="space-y-2">
            <span className="block font-semibold text-slate-700">
              Comportamiento para productos existentes
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                  modo === 'restock'
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="modoImportacion"
                  value="restock"
                  checked={modo === 'restock'}
                  onChange={() => setModo('restock')}
                  className="mt-1"
                />
                <div>
                  <span className="block font-semibold text-slate-900">
                    Restock (sumar stock)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Suma las unidades de la planilla al stock actual y crea productos nuevos si no existen.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                  modo === 'reemplazar'
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="modoImportacion"
                  value="reemplazar"
                  checked={modo === 'reemplazar'}
                  onChange={() => setModo('reemplazar')}
                  className="mt-1"
                />
                <div>
                  <span className="block font-semibold text-slate-900">
                    Inventario completo (reemplazar)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Reemplaza el stock y los datos enviados por los valores exactos de la planilla.
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="archivo-planilla"
              className="block font-semibold text-slate-700 mb-1.5"
            >
              Archivo .csv o .xlsx
            </label>
            <input
              id="archivo-planilla"
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800 cursor-pointer border border-slate-200 rounded-xl p-1.5"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resultado && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-teal-900 text-sm">
                <CheckCircle2 className="w-4 h-4 text-teal-700" />
                <span>Importación finalizada</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white rounded-xl p-2.5 border border-teal-100">
                  <span className="block text-[11px] text-slate-500">Creados</span>
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    {resultado.creados}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-teal-100">
                  <span className="block text-[11px] text-slate-500">Actualizados</span>
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    {resultado.actualizados}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-teal-100">
                  <span className="block text-[11px] text-slate-500">Omitidos</span>
                  <span className="text-base font-bold text-rose-700 tabular-nums">
                    {resultado.omitidos}
                  </span>
                </div>
              </div>

              {resultado.errores.length > 0 && (
                <div className="bg-white rounded-xl border border-rose-200 p-3 max-h-40 overflow-y-auto space-y-1.5 text-xs">
                  <p className="font-semibold text-rose-800">
                    Detalle de filas omitidas:
                  </p>
                  <ul className="space-y-1 text-slate-700">
                    {resultado.errores.map((err, i) => (
                      <li key={`${err.fila}-${i}`}>
                        <span className="font-mono font-semibold text-rose-700">
                          Fila {err.fila}
                        </span>
                        {err.referencia ? ` (${err.referencia})` : ''}: {err.motivo}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={alCerrar}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium transition-colors cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={!archivo || procesando}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{procesando ? 'Procesando...' : 'Procesar planilla'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
