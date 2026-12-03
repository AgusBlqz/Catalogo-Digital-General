'use client';

// Formulario de acceso administrativo protegido por clave de servidor

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowLeft, AlertCircle } from 'lucide-react';
import { siteConfig } from '@/src/config/site';

interface AdminLoginProps {
  alAutenticar: () => Promise<void>;
}

export default function AdminLogin({
  alAutenticar,
}: AdminLoginProps): React.JSX.Element {
  const [password, setPassword] = useState<string>('');
  const [cargando, setCargando] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!password || cargando) return;

    setCargando(true);
    setError('');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
      };

      if (!res.ok || !data.exito) {
        setError(data.mensaje || 'No se pudo iniciar sesión.');
        return;
      }

      setPassword('');
      await alAutenticar();
    } catch {
      setError('Error de conexión con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al catálogo
          </Link>

          <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
            <Lock className="w-5 h-5 text-teal-400" />
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-slate-950">
            Acceso de Administración
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Ingresá la clave de administrador de {siteConfig.nombreTienda} para gestionar productos, inventario y pedidos.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Clave de administrador
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresá tu clave"
              className="w-full px-3.5 py-2.5 text-sm bg-[#f6f7f9] border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={cargando || !password}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cargando ? 'Verificando...' : 'Ingresar al panel'}
          </button>
        </form>
      </div>
    </div>
  );
}
