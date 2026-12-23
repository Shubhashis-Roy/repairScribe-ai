// Browser helpers shared by the landing, login and app pages. Everything here
// touches the DOM, so it is only ever called from inside a useEffect or an
// event handler, never during render.

export const THEME_KEY = "rs-theme";

// Runs before first paint (inlined in the layout) so a saved light theme never
// flashes dark: saved choice, then the system preference, then dark.
export const THEME_BOOT_SCRIPT =
  "(function(){var r=document.documentElement,t=null;try{t=localStorage.getItem('rs-theme')}catch(e){}" +
  "r.dataset.theme=t||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')})()";

export function prefersCalm(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function toggleTheme(): void {
  const root = document.documentElement;
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Private mode: the theme still changes, it just is not remembered.
  }
}

let toastEl: HTMLDivElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(message: string): void {
  if (!toastEl || !toastEl.isConnected) {
    toastEl = document.createElement("div");
    toastEl.className = "toast";
    toastEl.setAttribute("role", "status");
    document.body.append(toastEl);
  }
  const el = toastEl;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}

export function countUp(el: HTMLElement): void {
  const end = Number(el.dataset.count);
  if (!Number.isFinite(end) || prefersCalm()) return;
  const t0 = performance.now();
  const tick = (t: number) => {
    const p = Math.min(1, Math.max(0, (t - t0) / 900));
    el.textContent = String(Math.round(end * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function isEmail(v: string): string {
  if (!v) return "Enter your email address.";
  return /^\S+@\S+\.\S+$/.test(v) ? "" : "Enter a full email address, like name@company.com.";
}

export type Rule = [id: string, test: (value: string) => string];

// Shows a message under each invalid field (element `${id}-e`) and focuses the
// first one. Returns true when every field passes.
export function validate(rules: Rule[]): boolean {
  let first: HTMLInputElement | null = null;
  for (const [id, test] of rules) {
    const input = document.getElementById(id) as HTMLInputElement | null;
    if (!input) continue;
    const msg = test(input.value.trim());
    const err = document.getElementById(`${id}-e`);
    if (err) err.textContent = msg;
    input.setAttribute("aria-invalid", String(Boolean(msg)));
    if (msg && !first) first = input;
  }
  first?.focus();
  return !first;
}
