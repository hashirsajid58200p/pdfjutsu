import { createRoot } from "react-dom/client";
import { BRAND_META } from "@pdfjutsu/shared";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<main>{BRAND_META.name} Desktop</main>);
}
