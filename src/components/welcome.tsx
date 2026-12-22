"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./auth-context";

export function Welcome() {
  const { session } = useAuth();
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
    const timer = setTimeout(()=>setVisible(false),1800);
    return ()=>clearTimeout(timer);
  },[visible]);
  if (!visible || path !== "/") return null;
  return <button className="club-welcome" data-installed={installed} aria-label="Continuar al inicio" onClick={()=>setVisible(false)}>
    <Image priority src="/aldapan-256.png" width={132} height={132} alt="Aldapan Gora" />
    <span>{session ? "Bienvenido de nuevo, " + session.name : "Bienvenido al Aldapan"}</span>
  </button>;
}
