import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Une erreur inattendue s'est produite.",
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Erreur capturée par ErrorBoundary:', error);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendlyMessage =
        "L'application a rencontré un incident lors du traitement de vos données.";
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          "Accès refusé par les règles de sécurité Firestore. Vérifiez que vous êtes connecté avec un compte Google vérifié.";
      } else if (this.state.message.includes('Quota exceeded')) {
        friendlyMessage =
          "Le quota quotidien gratuit Firestore a été atteint. Veuillez réessayer après sa réinitialisation.";
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-700 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-900">
                Interruption inattendue
              </h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{friendlyMessage}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <RotateCcw className="w-4 h-4" />
              Actualiser l'application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
