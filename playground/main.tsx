import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@vaneui/ui";
import "@vaneui/ui/css";
import "../src/charts.css";
import { App } from "./App";

// ?theme=dark opens the playground in the dark scheme.
if (new URLSearchParams(location.search).get("theme") === "dark") document.documentElement.dataset.theme = "dark";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
