import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n"; // init i18next (side effects: applyHtmlDir, languageChanged listener)

createRoot(document.getElementById("root")!).render(<App />);
