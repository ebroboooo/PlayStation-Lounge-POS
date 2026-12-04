import React from 'react';
import { ErrorScreen } from './ErrorScreen';
import { CapturedError, reportError } from '../utils/errorReport';

interface Props {
  scope: string; // shown in the report, e.g. "app" or "checkout"
  onClose?: () => void; // for scoped boundaries: close the broken window
  children: React.ReactNode;
}

interface State {
  captured: CapturedError | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { captured: null };

  static getDerivedStateFromError(error: unknown): State {
    return { captured: { error, source: 'screen error', time: Date.now() } };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    const source = `render error in ${this.props.scope}`;
    this.setState({ captured: { error, source, componentStack: info.componentStack ?? undefined, time: Date.now() } });
    console.error(`[${source}]`, error);
  }

  render() {
    const { captured } = this.state;
    if (!captured) return this.props.children;
    if (this.props.onClose) {
      return (
        <ErrorScreen
          captured={captured}
          compact
          continueLabel="إغلاق الشاشة"
          onContinue={() => {
            this.setState({ captured: null });
            this.props.onClose?.();
          }}
        />
      );
    }
    return <ErrorScreen captured={captured} />;
  }
}

