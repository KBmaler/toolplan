import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
  // Initialize state in the constructor
  constructor(props: Props) {
    super(props);
    this.state = { 
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  // Update state so the next render will show the fallback UI.
  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error: error, errorInfo: null };
  }

  // You can also log the error to an error reporting service
  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      errorInfo: errorInfo
    });
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      // Safely access error properties
      const errorMessage = this.state.error?.message || 'Ein unbekannter Fehler ist aufgetreten.';
      const componentStack = this.state.errorInfo?.componentStack || 'Kein Stack Trace verfügbar.';
      
      return (
        <div style={{ padding: '2rem', margin: 'auto', maxWidth: '800px', fontFamily: 'sans-serif', color: '#ef4444', backgroundColor: 'rgb(254 242 242)', border: '1px solid #fecaca', borderRadius: '8px' }}>
          <h1 style={{fontSize: '1.5rem', fontWeight: 'bold', color: '#dc2626'}}>Anwendung konnte nicht geladen werden.</h1>
          <p style={{marginTop: '1rem', color: '#b91c1c'}}>Ein unerwarteter Fehler ist aufgetreten. Bitte versuchen Sie, die Seite neu zu laden oder kontaktieren Sie den Support, wenn das Problem weiterhin besteht.</p>
          <details style={{ whiteSpace: 'pre-wrap', background: '#fee2e2', padding: '1rem', borderRadius: '8px', marginTop: '1rem', border: '1px solid #fecaca', cursor: 'pointer' }}>
            <summary style={{fontWeight: 'bold'}}>Technische Fehlerdetails</summary>
            <div style={{marginTop: '0.5rem', fontFamily: 'monospace', fontSize: '0.875rem', color: '#991b1b', overflow: 'auto' }}>
                <p><b>Fehler:</b> {errorMessage}</p>
                <div style={{marginTop: '1rem'}}><b>Stack Trace:</b><br />{componentStack}</div>
            </div>
          </details>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;