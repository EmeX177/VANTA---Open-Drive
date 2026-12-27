import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorFallbackProps {
  message: string;
  onRetry: () => void;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({ message, onRetry }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B] px-6 text-[#F5F2EB]"
      role="alert"
    >
      <div className="w-full max-w-md rounded-md border border-[#D4AF37]/30 bg-[#111115] p-8 text-center">
        <AlertTriangle className="mx-auto h-9 w-9 text-[#D4AF37]" aria-hidden="true" />
        <h2 className="mt-4 font-display text-3xl font-normal text-[#F5F2EB]">
          No se pudo iniciar la experiencia 3D
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#C2BAB0]">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#D4AF37] px-6 text-sm font-semibold text-[#0A0A0C] transition-colors hover:bg-[#E5C662]"
        >
          <RotateCcw className="h-4 w-4" />
          Reintentar
        </button>
      </div>
    </div>
  );
};
