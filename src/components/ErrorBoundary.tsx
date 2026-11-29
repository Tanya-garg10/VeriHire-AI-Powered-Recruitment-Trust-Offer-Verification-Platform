import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error && parsed.operationType) {
        readable = `Database access (${parsed.operationType}) on ${parsed.path || 'resource'}: ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('VeriHire ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] vh-swiss-grid flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#111A35] rounded-xl p-8 space-y-5 shadow-[6px_6px_0_#111A35]">
            <div className="flex items-center gap-3 text-[#D91E36]">
              <div className="w-10 h-10 rounded-lg bg-[#FFE4E8] border border-[#111A35] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h1 className="text-lg font-display font-bold tracking-tight text-[#111A35]">
                Application Boundary Alert
              </h1>
            </div>
            <p className="text-sm text-[#111A35]/80 leading-relaxed bg-[#F5F3EA] border border-[#111A35]/20 rounded-lg p-4 font-mono text-xs">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="vh-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
