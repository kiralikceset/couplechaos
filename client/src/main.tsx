import { createRoot } from "react-dom/client";
import App, { prepareStartup } from "./App";
import { init as initAnalytics, track } from "./lib/analytics";
import "./index.css";
import { applyPalette } from "./theme";
import "./studio.css";
import "./mochi.css";
import "./surfaces.css";
import {bindFeedback} from "@/lib/motion";

applyPalette(document.documentElement);
const unbind = bindFeedback();
if(import.meta.hot) import.meta.hot.dispose(unbind);
const root = createRoot(document.getElementById("root")!);

// Dev-only screen preview (?preview=home): `import.meta.env.DEV` is false in production
// builds, so this branch and the whole dev/ folder are removed from the bundle.
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("preview")) {
  void import("./dev/boot").then(({ boot }) => boot(root));
} else {
  initAnalytics();
  track("app_opened");

  const prepared = prepareStartup();
  if (prepared) {
    // Errors are rendered by the application's existing ErrorBoundary.
    void prepared.catch(() => {}).then(() => root.render(<App />));
  } else {
    root.render(<App />);
  }
}
