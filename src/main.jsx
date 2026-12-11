import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import PasswordGate from "./components/PasswordGate.jsx";
import "./index.css";
import DedicationPage from "./components/DedicationPage.jsx";
import { isDedicationUrl } from "./lib/dedication";
import { registerPwa } from "./lib/pwa";

registerPwa();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isDedicationUrl() ? (
      <DedicationPage />
    ) : (
      <PasswordGate>
        <App />
      </PasswordGate>
    )}
  </React.StrictMode>
);
