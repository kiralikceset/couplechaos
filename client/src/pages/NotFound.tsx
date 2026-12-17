import Muse from "@/components/game/Muse";
import { t } from "@/lib/i18n";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <main className="cc-surface studio-status">
      <Muse mood="wait" className="studio-empty" />
      <strong>404</strong>
      <h1>{t("status.missing")}</h1>
      <a className="studio-send" href="/">
        <Home size={18} />
        {t("status.home")}
      </a>
    </main>
  );
}
