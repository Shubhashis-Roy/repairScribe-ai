"use client";

import { useEffect } from "react";
import { countUp, isEmail, prefersCalm, toast, toggleTheme, validate } from "./_lib/site.ts";

// Wires up the landing page's static markup. It renders nothing; the page is a
// server component, so React never re-renders the nodes this touches. Every
// listener is removed again on unmount.

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(sel),
];

type Off = () => void;
function on<K extends keyof HTMLElementEventMap>(
  el: EventTarget | null,
  type: K | string,
  fn: (e: Event) => void,
): Off {
  if (!el) return () => {};
  el.addEventListener(type, fn);
  return () => el.removeEventListener(type, fn);
}

export default function LandingEnhancer() {
  useEffect(() => {
    const offs: Off[] = [];
    const calm = prefersCalm();
    document.documentElement.classList.add("js");

    // Theme toggles and not-yet-connected controls
    $$("[data-theme-toggle]").forEach((b) => offs.push(on(b, "click", toggleTheme)));
    $$("[data-soon]").forEach((b) => offs.push(on(b, "click", () => toast(b.dataset.soon ?? ""))));

    // Scroll reveal and counters
    const seen = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          seen.unobserve(e.target);
          const el = e.target as HTMLElement;
          if (el.dataset.count) countUp(el);
          else el.classList.add("in");
        }),
      { threshold: 0.12 },
    );
    $$(".reveal,[data-count]").forEach((el) => seen.observe(el));
    offs.push(() => seen.disconnect());

    // Mobile menu
    const burger = $(".burger");
    const menu = $("#menu");
    const setMenu = (open: boolean) => {
      menu?.classList.toggle("open", open);
      burger?.setAttribute("aria-expanded", String(open));
    };
    offs.push(on(burger, "click", () => setMenu(!menu?.classList.contains("open"))));
    offs.push(
      on(menu, "click", (e) => {
        if ((e.target as HTMLElement).closest("a,button")) setMenu(false);
      }),
    );
    offs.push(
      on(document, "keydown", (e) => {
        if ((e as KeyboardEvent).key === "Escape" && menu?.classList.contains("open")) {
          setMenu(false);
          burger?.focus();
        }
      }),
    );

    // Tabs: click, arrow keys, Home and End
    const tabs = $$<HTMLButtonElement>("[role=tab]");
    const pick = (t: HTMLButtonElement) =>
      tabs.forEach((x) => {
        const sel = x === t;
        x.setAttribute("aria-selected", String(sel));
        x.tabIndex = sel ? 0 : -1;
        const panel = document.getElementById(x.getAttribute("aria-controls") ?? "");
        if (panel) panel.hidden = !sel;
      });
    tabs.forEach((t, i) => {
      offs.push(on(t, "click", () => pick(t)));
      offs.push(
        on(t, "keydown", (e) => {
          const key = (e as KeyboardEvent).key;
          const n = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 } as Record<string, number>)[key];
          if (n === undefined) return;
          e.preventDefault();
          const next = tabs[(n + tabs.length) % tabs.length];
          if (!next) return;
          pick(next);
          next.focus();
        }),
      );
    });

    // Hero demo: reveals each [data-at] item in turn, holds, then loops
    const stage = $("#stage");
    const pause = $<HTMLButtonElement>("#pause");
    if (stage && pause) {
      const parts = $$("[data-at]", stage);
      const LAST = 8;
      let step = LAST;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let playing = !calm;
      const show = (n: number) => parts.forEach((p) => p.classList.toggle("wait", Number(p.dataset.at) > n));
      const next = () => {
        step = step > LAST ? 0 : step + 1;
        show(step);
        timer = setTimeout(next, step > LAST ? 700 : step === LAST ? 6000 : step === 0 ? 500 : 850);
        if (step > LAST) show(0);
      };
      if (calm) pause.hidden = true;
      else {
        step = 0;
        show(0);
        timer = setTimeout(next, 500);
      }
      offs.push(
        on(pause, "click", () => {
          playing = !playing;
          clearTimeout(timer);
          if (playing) next();
          else {
            step = LAST;
            show(LAST);
          }
          $$(".link .flow,.core", stage).forEach((el) => {
            (el as HTMLElement).style.animationPlayState = playing ? "" : "paused";
          });
          const icon = $(".icon", pause);
          if (icon) icon.className = `icon i-${playing ? "pause" : "play"}`;
          const label = $("span", pause);
          if (label) label.textContent = playing ? "Pause animation" : "Play animation";
        }),
      );
      offs.push(() => clearTimeout(timer));
    }

    // Savings calculator. Inputs are remembered for the browser session only.
    const roi = $<HTMLFormElement>("#roi");
    if (roi) {
      const KEY = "rs-roi";
      const fields = $$<HTMLInputElement>("input[type=number]", roi);
      const num = (id: string) => {
        const e = document.getElementById(id) as HTMLInputElement;
        return Math.min(Number(e.max), Math.max(0, Number(e.value) || 0));
      };
      const aed = (v: number) => `AED ${Math.round(v).toLocaleString("en-US")}`;
      const calc = () => {
        const parts: [number, number, number] = [
          (((num("r-tickets") * num("r-min")) / 60) * num("r-share") / 100) * num("r-rate"),
          num("r-visits") * num("r-cost"),
          (num("r-under") * 30 * num("r-rec")) / 100,
        ];
        const top = Math.max(...parts, 1);
        parts.forEach((v, i) => {
          const bar = document.getElementById(`b${i + 1}`);
          const val = document.getElementById(`v${i + 1}`);
          if (bar) bar.style.width = `${(v / top) * 100}%`;
          if (val) val.textContent = aed(v);
        });
        const total = $("#r-total");
        if (total) total.textContent = aed(parts[0] + parts[1] + parts[2]);
      };
      const slider = (f: HTMLInputElement) => $<HTMLInputElement>(`[data-for="${f.id}"]`, roi);
      try {
        const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<string, string>;
        fields.forEach((f) => {
          const v = saved[f.id];
          if (v != null) f.value = v;
        });
      } catch {
        // Corrupt or blocked storage: start from the defaults.
      }
      fields.forEach((f) => {
        const s = slider(f);
        if (s) s.value = f.value;
      });
      offs.push(
        on(roi, "input", (e) => {
          const t = e.target as HTMLInputElement;
          if (t.dataset.for) (document.getElementById(t.dataset.for) as HTMLInputElement).value = t.value;
          else {
            const s = slider(t);
            if (s) s.value = t.value;
          }
          calc();
          try {
            sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(fields.map((f) => [f.id, f.value]))));
          } catch {
            // Not remembered; the calculator still works.
          }
        }),
      );
      fields.forEach((f) =>
        offs.push(
          on(f, "change", () => {
            f.value = String(num(f.id));
          }),
        ),
      );
      offs.push(on(roi, "submit", (e) => e.preventDefault()));
      calc();
    }

    // Demo dialog
    const dlg = $<HTMLDialogElement>("#demo");
    if (dlg) {
      const form = $<HTMLFormElement>("form", dlg);
      $$("[data-demo]").forEach((b) => offs.push(on(b, "click", () => dlg.showModal())));
      offs.push(on($("[data-close]", dlg), "click", () => dlg.close()));
      offs.push(
        on(dlg, "click", (e) => {
          if (e.target === dlg) dlg.close();
        }),
      );
      offs.push(
        on(form, "submit", (e) => {
          e.preventDefault();
          const ok = validate([
            ["d-name", (v) => (v ? "" : "Enter your name.")],
            ["d-co", (v) => (v ? "" : "Enter your company name.")],
            ["d-mail", isEmail],
          ]);
          if (!ok) return;
          // TODO: send the values to an inbox, CRM or booking tool.
          dlg.close();
          toast("Preview only: this form isn’t connected, so nothing was sent.");
        }),
      );
    }

    return () => offs.forEach((off) => off());
  }, []);

  return null;
}
