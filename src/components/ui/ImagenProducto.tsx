'use client';

// Imagen segura con normalización de URL y respaldo automático al placeholder local

import React, { useState } from 'react';
import Image from 'next/image';
import { IMAGEN_PLACEHOLDER, normalizarImagenUrl } from '@/src/lib/validacion';

interface ImagenProductoProps {
  src: string | undefined;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}

export default function ImagenProducto({
  src,
  alt,
  sizes,
  className = 'object-cover',
  priority = false,
}: ImagenProductoProps): React.JSX.Element {
  const urlSegura = normalizarImagenUrl(src);
  const [urlFallida, setUrlFallida] = useState<string | null>(null);

  const srcFinal = urlFallida === urlSegura ? IMAGEN_PLACEHOLDER : urlSegura;
  const srcLower = srcFinal.toLowerCase();
  const desactivarOptimizacion =
    srcLower.endsWith('.svg') ||
    srcFinal.startsWith('/api/imagenes/') ||
    srcLower.includes('drive.google.com');

  return (
    <Image
      src={srcFinal}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={desactivarOptimizacion}
      className={className}
      onError={() => {
        if (srcFinal !== IMAGEN_PLACEHOLDER) {
          setUrlFallida(urlSegura);
        }
      }}
    />
  );
}
