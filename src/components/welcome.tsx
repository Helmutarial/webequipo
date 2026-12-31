"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./auth-context";

export function Welcome() {
  const { session, ready } = useAuth();
  const path = usePathname();
  const [visible,setVisible] = useState(path === "/");
  const [installed,setInstalled] = useState(false);
  useEffect(()=>{
    if (!visible) return;
    if (!matchMedia("(display-mode: standalone)").matches && !(navigator as Navigator & {standalone?:boolean}).standalone) {
      setVisible(false);
      return;
    }
    setInstalled(true);
  },[visible]);
  if (!visible || path !== "/") return null;
  const name = session?.name.trim() || "Aldapan Gora";
  return <button className="club-welcome" data-installed={installed} data-running={ready && installed} aria-label="Continuar al inicio" onClick={()=>setVisible(false)}
    onAnimationEnd={event => { if (event.animationName === "welcome-out") setVisible(false); }}>
    <span className="welcome-field" aria-hidden>
      {[0, 1].map(end => <svg key={end} viewBox="0 0 852 250" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M0 32A32 32 0 0 0 32 0M820 0a32 32 0 0 0 32 32M178 0v190h496V0M293 0v72h266V0" />
        <path d="M329 190a115 115 0 0 0 194 0" opacity=".6" />
        <circle cx="426" cy="123" r="4" fill="currentColor" />
      </svg>)}
    </span>
    <Image priority unoptimized src="/club-crest.png?v=3" width={150} height={150} alt="Aldapan Gora" />
    <span className="welcome-copy">
      <span className="welcome-greeting">{session ? "Bienvenido de nuevo" : "Bienvenido a"}</span>
      <strong className={name.length > 14 ? "long-name" : undefined}>{name}</strong>
    </span>
  </button>;
}
