import React, { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import "./AppDownloads.css";
import { canPromptInstall, isIos, isStandalone, promptInstall, subscribeInstall } from "../lib/pwa";

const detectPlatform = () => {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  if (isIos()) return "iphone";
  if (/android/i.test(ua)) return "android";
  if (/windows/i.test(ua)) return "windows";
  return "other";
};

const STEPS = {
  windows: [
    "Website ko Chrome ya Edge me kholo.",
    "Upar \"Install as app\" button dabao, phir popup me Install.",
    "Popup na aaye to address bar me install icon dabao. Chrome: ⋮ menu > Cast, save and share > Install page as app. Edge: ⋯ menu > Apps > Install this site as an app.",
    "Ho gaya. Raunaknama apni alag window me khulega, Start menu me bhi milega.",
  ],
  android: [
    "Website ko Chrome me kholo.",
    "Upar \"Install as app\" button dabao, phir popup me Install.",
    "Popup na aaye to Chrome ke ⋮ menu me \"Add to Home screen\" ya \"Install app\" dabao.",
    "Ho gaya. Raunaknama ka icon Home screen / app list me aa jayega.",
  ],
  iphone: [
    "Website ko Safari me kholo.",
    "Share button dabao.",
    "\"Add to Home Screen\" chuno, phir Add dabao.",
    "Ho gaya. Home screen ke icon se app kholo.",
  ],
};

const TABS = [
  { id: "windows", label: "Windows", icon: "monitor" },
  { id: "android", label: "Android", icon: "phone" },
  { id: "iphone", label: "iPhone", icon: "phone" },
];

// Already running as an installed app (PWA, or the older .apk / .exe builds).
const isInsideApp = () =>
  isStandalone() ||
  (typeof window !== "undefined" && !!window.Capacitor?.isNativePlatform?.()) ||
  (typeof navigator !== "undefined" && /electron/i.test(navigator.userAgent || ""));

export default function AppDownloads() {
  const platform = useMemo(detectPlatform, []);
  const [tab, setTab] = useState(platform === "other" ? "windows" : platform);
  const [open, setOpen] = useState(false);
  // Install as app (PWA)
  const [installable, setInstallable] = useState(canPromptInstall());
  useEffect(() => subscribeInstall(() => setInstallable(canPromptInstall())), []);

  // No card inside the installed app: there is nothing left to install.
  if (isInsideApp()) return null;

  // Browser gave us a prompt: install directly. Otherwise show the manual steps.
  const onInstall = () => (installable ? promptInstall() : setOpen(true));

  return (
    <div className="drawer-section apd-card">
      <div className="apd-head">
        <span className="apd-badge" aria-hidden="true"><Icon name="download" /></span>
        <div>
          <p className="apd-title">Get the app</p>
          <p className="apd-lead">Laptop aur phone dono ke liye.</p>
        </div>
      </div>

      <button type="button" className="apd-btn apd-btn--primary apd-install" onClick={onInstall}>
        <Icon name="download" /> Install as app
      </button>

      <button
        type="button"
        className="apd-how"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>Kaise install karein?</span>
        <Icon name="arrowRight" style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .2s" }} />
      </button>

      {open && (
        <div className="apd-guide">
          <div className="apd-tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`apd-tab ${tab === t.id ? "is-active" : ""}`} onClick={() => setTab(t.id)}>
                <Icon name={t.icon} /> {t.label}
              </button>
            ))}
          </div>
          <ol className="apd-steps">
            {STEPS[tab].map((t, i) => (
              <li key={i}><span className="apd-step-n">{i + 1}</span><span>{t}</span></li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
