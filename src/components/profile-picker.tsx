"use client";

import { Check, ChevronDown, Funnel } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = {
  icon?: React.ReactNode;
  filter?: boolean;
  hideLabel?: boolean;
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
};

export function ProfilePicker({ icon, label, options, value, onChange, filter = false, hideLabel = false }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = options.find(option => option.value === value) ?? options[0];
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    root.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return <div ref={root} className={filter ? "profile-picker season-filter" : "profile-picker"} onKeyDown={event => {
    if (event.key === "Escape") close();
    if (open && ["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const buttons = Array.from(root.current!.querySelectorAll<HTMLButtonElement>("[aria-pressed]"));
      const index = buttons.indexOf(event.target as HTMLButtonElement);
      buttons[(index + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    }
  }}>
    {!filter && !icon && !hideLabel && label}
    <button ref={trigger} className={filter ? "news-filter" : undefined} type="button" aria-label={label + " · " + current.label}
      aria-expanded={open} onClick={() => setOpen(!open)}>
      {filter ? <><Funnel size={17} aria-hidden />{label}<strong>{current.label}</strong></> : <>{icon}{current.label}</>}
      <ChevronDown size={17} aria-hidden />
    </button>
    {open && <div className="profile-options" role="group" aria-label={label}>
      {options.map(option => <button key={option.value} type="button"
        aria-pressed={option.value === current.value}
        onClick={() => { onChange(option.value); close(); }}>
        {option.label}{option.value === current.value && <Check size={16} aria-hidden />}
      </button>)}
    </div>}
  </div>;
}
