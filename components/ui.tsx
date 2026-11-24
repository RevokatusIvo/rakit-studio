"use client";
import {
  useEffect,
  useRef,
  useId,
  isValidElement,
  cloneElement,
  type ReactElement,
} from "react";
import { X, LoaderCircle, Copy, Check } from "lucide-react";
import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export class ApiError extends Error {
  constructor(
    message: string,
    public data?: any,
  ) {
    super(message);
  }
}
export async function api<T = any>(
  path: string,
  method = "GET",
  value?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    headers:
      value !== undefined ? { "content-type": "application/json" } : undefined,
    body: value === undefined ? undefined : JSON.stringify(value),
    signal,
  });
  const data = await response.json();
  if (!response.ok) throw new ApiError(data.error || "Request gagal.", data);
  return data;
}
export function MarkdownView({ text }: { text: string }) {
  return (
    <div className="markdown">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: (props) => <a {...props} target="_blank" rel="noreferrer" />,
          img: ({ src, alt }) =>
            typeof src === "string" &&
            /^data:image\/(png|jpeg|webp);base64,/.test(src) ? (
              <img src={src} alt={alt || "Gambar dokumen"} />
            ) : (
              <span className="inline-image-note">
                [Gambar eksternal: {alt || "referensi"}]
              </span>
            ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const old = document.activeElement as HTMLElement | null;
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, textarea, [tabindex="0"]',
        ) || [],
      ).filter((x) => !x.hasAttribute("disabled"));
    focusable()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key === "Tab") {
        const items = focusable();
        const first = items[0];
        const last = items.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prior;
      document.removeEventListener("keydown", key);
      old?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        ref={ref}
      >
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button
            className="icon-button"
            aria-label="Tutup dialog"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  const hintId = useId();
  const control =
    isValidElement(children) &&
    typeof children.type === "string" &&
    ["input", "textarea", "select"].includes(children.type)
      ? cloneElement(children as ReactElement<any>, {
          "aria-label": label,
          "aria-describedby": hint ? hintId : undefined,
        })
      : children;
  return (
    <label className="field">
      <span>{label}</span>
      {control}
      {hint && <small id={hintId}>{hint}</small>}
    </label>
  );
}
export function Empty({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="empty-actions">{children}</div>
    </div>
  );
}
export function CopyButton({
  text,
  label = "Salin",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  return (
    <button
      className="button secondary small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setError(false);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          setError(true);
        }
      }}
    >
      {copied ? <Check size={15} /> : <Copy size={15} />}
      {error ? "Clipboard tidak tersedia" : copied ? "Tersalin" : label}
    </button>
  );
}
export function Spinner({ label }: { label?: string }) {
  return (
    <span className="spinner-label">
      <LoaderCircle className="spin" size={17} />
      {label}
    </span>
  );
}
export function allowNavigation() {
  return window.dispatchEvent(
    new Event("rakit:navigate", { cancelable: true }),
  );
}
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const navigate = (event: Event) => {
      if (
        !window.confirm(
          "Ada perubahan yang belum disimpan. Tinggalkan perubahan ini?",
        )
      )
        event.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    window.addEventListener("rakit:navigate", navigate);
    return () => {
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("rakit:navigate", navigate);
    };
  }, [dirty]);
}
export function localDate(value: string) {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function safePreview(html: string) {
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; script-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">`;
  // The iframe also has an empty sandbox: no script, form, popup, or same-origin privileges.
  return `<!doctype html><html><head>${csp}<meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${html}</body></html>`;
}
