import "./SourceBadge.css";
import { setMusicSource, useMusicSource } from "../lib/musicSource";

const OPTIONS = [
  { id: "youtube", label: "YouTube" },
  { id: "saavn", label: "JioSaavn" },
];

const Dot = () => <span className="src-dot" aria-hidden="true" />;

/** Read-only pill: "Source · JioSaavn" (used in the full view). */
export function SourceTag({ className = "" }) {
  const source = useMusicSource();
  const label = source === "saavn" ? "JioSaavn" : "YouTube";
  return (
    <span className={`src-tag src-tag--${source} ${className}`} title={`Music source: ${label}`}>
      <Dot /> <span className="src-tag-k">Source</span> <span className="src-tag-v">{label}</span>
    </span>
  );
}

/** Premium two-way switch (sliding thumb) that shows and changes the active source. */
export default function SourceSwitch({ className = "", onChange }) {
  const source = useMusicSource();
  return (
    <div className={`src-switch src-switch--${source} ${className}`} role="radiogroup" aria-label="Music source">
      <span className="src-switch-thumb" aria-hidden="true" />
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={source === o.id}
          className={`src-switch-btn src-switch-btn--${o.id} ${source === o.id ? "is-active" : ""}`}
          onClick={() => { setMusicSource(o.id); onChange?.(o.id); }}
        >
          <Dot /> {o.label}
        </button>
      ))}
    </div>
  );
}
