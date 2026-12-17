import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Ocurrió un error inesperado.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F7] px-6">
          <div className="max-w-md w-full bg-white border border-[#E8E1E0] rounded-2xl p-8 text-center">
            <h2 className="font-display text-3xl font-semibold text-[#1C191A]">
              Algo necesita atención
            </h2>
            <p className="mt-3 text-sm text-[#5C5456] leading-relaxed">
              No pudimos completar esta operación. Puedes recargar la aplicación para continuar.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-2.5 rounded-lg bg-[#9D2B53] text-white text-sm font-medium hover:bg-[#842244] transition-colors"
            >
              Recargar Step Jane
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
