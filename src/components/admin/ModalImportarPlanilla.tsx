'use client';

// Modal de importación masiva (.csv / .xlsx multi-hoja) con extracción de imágenes y reporte por hoja/fila

import React, { useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Download,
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
  const [descargandoPlantilla, setDescargandoPlantilla] =
    useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);

  const handleDescargarPlantilla = async (): Promise<void> => {
    if (descargandoPlantilla) return;
    setDescargandoPlantilla(true);
    try {
      const res = await fetch('/api/productos/exportar?formato=plantilla');
      if (!res.ok) {
        setError('No se pudo descargar la plantilla de ejemplo.');
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantilla-catalogo-multicategoria.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Error de conexión al descargar la plantilla.');
    } finally {
      setDescargandoPlantilla(false);
    }
  };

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
        className="fixed inset-0 bg-[#141619]/50 backdrop-blur-xs"
        onClick={alCerrar}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Importar planilla de inventario"
        className="relative w-full max-w-2xl bg-white border border-[#E6E2D8] rounded-3xl shadow-2xl p-6 sm:p-7 z-10 max-h-[92vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#16424B]" />
            <h2 className="font-display text-lg font-semibold text-[#141619]">
              Importar planilla (.csv o .xlsx)
            </h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar importador"
            className="p-1.5 text-[#5B6168] hover:text-[#141619] rounded-full hover:bg-[#F8F7F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F8F7F4] border border-[#E6E2D8] p-4 space-y-2.5 text-xs text-[#5B6168]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-[#141619]">
              Formato multi-categoría e imágenes automáticas
            </p>
            <button
              type="button"
              disabled={descargandoPlantilla}
              onClick={handleDescargarPlantilla}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E6E2D8] hover:border-[#16424B]/50 text-[#16424B] font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {descargandoPlantilla ? 'Descargando...' : 'Descargar plantilla .xlsx'}
              </span>
            </button>
          </div>

          <ul className="space-y-1 list-disc list-inside leading-relaxed">
            <li>
              <strong>Pestañas por categoría:</strong> cada hoja del <code>.xlsx</code> se importa como categoría (se ignoran <code>Pedidos</code>, <code>Config</code>, <code>Instrucciones</code> y <code>Ayuda</code>). Si subís una sola hoja genérica o <code>.csv</code>, usa la columna <code>categoria</code>.
            </li>
            <li>
              <strong>Imágenes embebidas y Drive:</strong> extraemos automáticamente fotos pegadas en las filas del Excel, enlaces compartidos de Google Drive y fórmulas <code>=IMAGE(&quot;url&quot;)</code>.
            </li>
            <li>
              <strong>ID automático y campos flexibles:</strong> no hace falta poner <code>id</code> (se genera <code>prod-XXXX</code>); empareja por <code>id</code>, <code>sku</code> o <code>nombre + categoría</code>. Precio vacío/<code>0</code> = &ldquo;A consultar&rdquo;; stock vacío = &ldquo;A pedido&rdquo;.
            </li>
          </ul>

          <p className="font-mono text-[11px] text-[#141619] break-words bg-white p-2.5 rounded-xl border border-[#E6E2D8]">
            {COLUMNAS_ESTANDAR.join(', ')}
          </p>
        </div>

        <form onSubmit={handleImportar} className="space-y-4 text-xs sm:text-sm">
          {/* Selector de modo */}
          <div className="space-y-2">
            <span className="block font-medium text-[#141619]">
              Comportamiento para productos existentes
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-start gap-2.5 p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                  modo === 'restock'
                    ? 'border-[#16424B] bg-[#F8F7F4]'
                    : 'border-[#E6E2D8] hover:bg-[#F8F7F4]/60'
                }`}
              >
                <input
                  type="radio"
                  name="modoImportacion"
                  value="restock"
                  checked={modo === 'restock'}
                  onChange={() => setModo('restock')}
                  className="mt-1 accent-[#16424B]"
                />
                <div>
                  <span className="block font-semibold text-[#141619]">
                    Restock (sumar stock)
                  </span>
                  <span className="text-[11px] text-[#5B6168]">
                    Suma las unidades de la planilla al stock actual y crea productos nuevos si no existen.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                  modo === 'reemplazar'
                    ? 'border-[#16424B] bg-[#F8F7F4]'
                    : 'border-[#E6E2D8] hover:bg-[#F8F7F4]/60'
                }`}
              >
                <input
                  type="radio"
                  name="modoImportacion"
                  value="reemplazar"
                  checked={modo === 'reemplazar'}
                  onChange={() => setModo('reemplazar')}
                  className="mt-1 accent-[#16424B]"
                />
                <div>
                  <span className="block font-semibold text-[#141619]">
                    Inventario completo (reemplazar)
                  </span>
                  <span className="text-[11px] text-[#5B6168]">
                    Reemplaza stock, precios y datos existentes por los valores exactos de la planilla.
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="archivo-planilla"
              className="block font-medium text-[#141619] mb-1.5"
            >
              Archivo .csv o .xlsx
            </label>
            <input
              id="archivo-planilla"
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[#5B6168] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-medium file:bg-[#16424B] file:text-white hover:file:bg-[#0F3138] cursor-pointer border border-[#E6E2D8] rounded-xl p-1.5 bg-[#F8F7F4]"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resultado && (
            <div className="rounded-2xl border border-[#16424B]/30 bg-[#F8F7F4] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[#16424B] text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Importación finalizada</span>
                </div>
                {(resultado.imagenesExtraidas ?? 0) > 0 && (
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white border border-[#E6E2D8] text-[#141619]">
                    {resultado.imagenesExtraidas} imágenes extraídas
                  </span>
                )}
              </div>

              {resultado.hojasProcesadas && resultado.hojasProcesadas.length > 0 && (
                <p className="text-[11px] text-[#5B6168]">
                  Pestañas leídas: {resultado.hojasProcesadas.join(', ')}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white rounded-xl p-2.5 border border-[#E6E2D8]">
                  <span className="block text-[11px] text-[#5B6168]">Creados</span>
                  <span className="font-display text-lg font-semibold text-[#141619] tabular-nums">
                    {resultado.creados}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-[#E6E2D8]">
                  <span className="block text-[11px] text-[#5B6168]">Actualizados</span>
                  <span className="font-display text-lg font-semibold text-[#141619] tabular-nums">
                    {resultado.actualizados}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-[#E6E2D8]">
                  <span className="block text-[11px] text-[#5B6168]">Omitidos</span>
                  <span className="font-display text-lg font-semibold text-rose-700 tabular-nums">
                    {resultado.omitidos}
                  </span>
                </div>
              </div>

              {resultado.errores.length > 0 && (
                <div className="bg-white rounded-xl border border-rose-200 p-3 max-h-40 overflow-y-auto space-y-1.5 text-xs">
                  <p className="font-semibold text-rose-800">
                    Detalle de filas omitidas:
                  </p>
                  <ul className="space-y-1 text-[#141619]">
                    {resultado.errores.map((err, i) => (
                      <li key={`${err.hoja ?? 'hoja'}-${err.fila}-${i}`}>
                        <span className="font-mono font-semibold text-rose-700">
                          {err.hoja ? `${err.hoja} · ` : ''}Fila {err.fila}
                        </span>
                        {err.referencia ? ` (${err.referencia})` : ''}: {err.motivo}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6E2D8]">
            <button
              type="button"
              onClick={alCerrar}
              className="px-4 py-2 rounded-full text-[#5B6168] hover:bg-[#EFECE4] font-medium transition-colors cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={!archivo || procesando}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#16424B] hover:bg-[#0F3138] text-white font-medium transition-colors disabled:opacity-50 cursor-pointer"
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
