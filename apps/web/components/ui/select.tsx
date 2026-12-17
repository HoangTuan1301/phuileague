"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  Children, Fragment, isValidElement, type KeyboardEvent, type ReactElement, type ReactNode, useEffect, useId, useMemo, useRef, useState,
} from "react";
import { cn } from "@/lib/utils";
import { Popover } from "./popover";

type Opt = { value: string; label: ReactNode; text: string; disabled?: boolean };
type OptionProps = { value?: string | number; children?: ReactNode; disabled?: boolean };

const textOf = (n: ReactNode): string =>
  n == null || typeof n === "boolean" ? "" : typeof n === "string" || typeof n === "number" ? String(n)
  : Array.isArray(n) ? n.map(textOf).join("") : isValidElement<{ children?: ReactNode }>(n) ? textOf(n.props.children) : "";

/** Đọc các thẻ <option> con (kể cả lồng trong mảng / Fragment). */
function readOptions(children: ReactNode, out: Opt[] = []): Opt[] {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    if (c.type === Fragment) return void readOptions((c as ReactElement<{ children?: ReactNode }>).props.children, out);
    if (c.type === "option") {
      const p = (c as ReactElement<OptionProps>).props;
      out.push({ value: String(p.value ?? textOf(p.children)), label: p.children, text: textOf(p.children).toLowerCase(), disabled: p.disabled });
    }
  });
  return out;
}

/**
 * Ô chọn thay cho <select> gốc của trình duyệt (danh sách xổ xuống của Windows không bo góc, không đổi màu được).
 * Dùng y như <select>: con là các <option>, onChange nhận e.target.value; có `name` thì gửi được trong <form>.
 */
export function Select({
  children, value, defaultValue, onChange, name, className, disabled, id, required, ...aria
}: {
  children: ReactNode; value?: string | number | null; defaultValue?: string | number | null;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  name?: string; className?: string; disabled?: boolean; id?: string; required?: boolean; "aria-label"?: string;
}) {
  const options = useMemo(() => readOptions(children), [children]);
  const controlled = value !== undefined;
  const [inner, setInner] = useState(String(defaultValue ?? options[0]?.value ?? ""));
  const current = controlled ? String(value ?? "") : inner;
  const selected = options.find((o) => o.value === current) ?? options[0];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ s: "", t: 0 });
  const uid = useId();

  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, options.findIndex((o) => o.value === selected?.value));
    setActive(i);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" }));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  function pick(o: Opt) {
    if (o.disabled) return;
    if (!controlled) setInner(o.value);
    if (o.value !== current) onChange?.({ target: { value: o.value, name } });
    setOpen(false);
    btn.current?.focus();
  }
  function move(to: number) {
    const n = options.length;
    if (!n) return;
    let i = (to + n) % n, guard = 0;
    while (options[i]?.disabled && guard++ < n) i = (i + (to >= active ? 1 : -1) + n) % n;
    setActive(i);
    list.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" });
  }
  function onKey(e: KeyboardEvent) {
    if (disabled) return;
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(active - 1); }
    else if (e.key === "Home") { e.preventDefault(); move(0); }
    else if (e.key === "End") { e.preventDefault(); move(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (options[active]) pick(options[active]); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      // gõ chữ để nhảy tới mục (giống <select>)
      const now = Date.now();
      typed.current = { s: (now - typed.current.t < 700 ? typed.current.s : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => o.text.startsWith(typed.current.s));
      if (i >= 0) move(i);
    }
  }

  return (
    <>
      <button
        ref={btn} id={id} type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} onKeyDown={onKey}
        role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={uid} aria-label={aria["aria-label"]}
        aria-activedescendant={open ? `${uid}-${active}` : undefined}
        className={cn(
          "relative inline-flex min-w-0 items-center text-left transition hover:border-ink-300 disabled:cursor-not-allowed disabled:opacity-50",
          className, "pr-9", open && "border-brand-500 ring-2 ring-brand-500/20",
        )}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown className={cn("pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-400 transition", open && "rotate-180 text-brand-600")} />
      </button>
      {name && <input type="hidden" name={name} value={current} required={required} />}
      <Popover anchor={btn} open={open} onClose={() => setOpen(false)}>
        <div ref={list} id={uid} role="listbox">
          {options.map((o, i) => {
            const isSel = o.value === selected?.value;
            return (
              <div
                key={`${o.value}-${i}`} id={`${uid}-${i}`} data-i={i} role="option" aria-selected={isSel} aria-disabled={o.disabled}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm",
                  i === active && "bg-ink-50", isSel && "font-semibold text-brand-700", o.disabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span className="flex-1">{o.label}</span>
                <Check className={cn("size-4 text-brand-600", !isSel && "invisible")} />
              </div>
            );
          })}
        </div>
      </Popover>
    </>
  );
}
