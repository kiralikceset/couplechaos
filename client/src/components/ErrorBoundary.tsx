import Muse from "./game/Muse";
import { t } from "@/lib/i18n";
import { RotateCcw } from "lucide-react";
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    return this.state.hasError ? (
      <RetryScreen error={this.state.error} />
    ) : (
      this.props.children
    );
  }
}

export function RetryScreen({ error }: { error?: Error | null }) {
  return (
    <main className="cc-surface studio-status" role="alert">
      <Muse mood="judge" className="studio-empty" />
      <h1>{t("status.error")}</h1>
      {import.meta.env.DEV && error && <pre>{error.stack}</pre>}
      <button className="studio-send" onClick={() => window.location.reload()}>
        <RotateCcw size={18} />
        {t("status.retry")}
      </button>
    </main>
  );
}
export default ErrorBoundary;
