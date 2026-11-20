import { ReactNode } from "react";

const PATHS: Record<string, string> = {
  dashboard: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  book: "M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Zm0 0A2 2 0 0 0 6 21h13",
  loan: "M7 7h12l-3-3M17 17H5l3 3",
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  plus: "M12 5v14M5 12h14",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5",
  search: "M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16ZM21 21l-4.3-4.3",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12Z",
  mail: "M3 5h18v14H3zM3 7l9 6 9-6",
  copy: "M9 9h11v11H9zM5 15V5a1 1 0 0 1 1-1h10",
  close: "M6 6l12 12M18 6 6 18",
  check: "m5 12 5 5 9-10",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function PageHead({
  eyebrow,
  title,
  accent,
  children,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  children?: ReactNode;
}) {
  return (
    <header className="dash-pagehead">
      <div>
        <p className="adm-eyebrow">{eyebrow}</p>
        <h1 className="dash-h1">
          {title} <em>{accent}</em>
        </h1>
      </div>
      {children}
    </header>
  );
}

export function Empty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="dash-empty">
      <strong>{title}</strong>
      <span>{hint}</span>
    </div>
  );
}
