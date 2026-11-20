import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./admin-login.css";
import "./admin-dashboard.css";

createRoot(document.getElementById("admin-root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
