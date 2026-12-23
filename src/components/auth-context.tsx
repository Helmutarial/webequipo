"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Role } from "@/lib/team";

type Session = { name: string; email: string; role: Role; playerId?: string; playerView?: boolean } | null;
const AuthContext = createContext<{ ready:boolean; session: Session; login: (email: string, password: string) => Promise<{ ok: boolean; message: string }>; logout: () => void }>({ ready:false, session: null, login: async () => ({ ok: false, message: "No disponible" }), logout: () => undefined });

function notifySessionChange() {
  try { localStorage.setItem("aldapan-view-change",String(Date.now())); } catch { /* Almacenamiento desactivado */ }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready,setReady]=useState(false);
  const [session, setSession] = useState<Session>(null);
  useEffect(() => { fetch("/api/auth/session").then((response) => response.json()).then((data) => setSession(data.session)).catch(() => setSession(null)).finally(()=>setReady(true)); }, []);
  useEffect(()=>{
    if(!session) return;
    function recordEntry(){
      if(document.visibilityState==="visible") void fetch("/api/auth/session",{method:"PATCH"}).catch(()=>{});
    }
    recordEntry();
    document.addEventListener("visibilitychange",recordEntry);
    return ()=>document.removeEventListener("visibilitychange",recordEntry);
  },[session]);
  useEffect(()=>{
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration("/").then(reg=>reg?.update()).catch(()=>{});
    }
    function refreshView(event: StorageEvent) {
      if(event.key==="aldapan-view-change") window.location.reload();
    }
    function checkBack(event: PageTransitionEvent) {
      if(event.persisted) window.location.reload();
    }
    window.addEventListener("storage",refreshView);
    window.addEventListener("pageshow",checkBack);
    return ()=>{
      window.removeEventListener("storage",refreshView);
      window.removeEventListener("pageshow",checkBack);
    };
  },[]);
  const login = async (email: string, password: string) => {
    if (password.length < 4) return { ok: false, message: "La contrasena debe tener al menos 4 caracteres." };
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    if (!response.ok) return { ok: false, message: response.status===403?"Tu cuenta aún no está aprobada. Consulta con la junta.":"Correo o contraseña incorrectos." };
    const data = await response.json();
    setSession(data.session);
    notifySessionChange();
    return { ok: true, message: "" };
  };
  const logout = () => { setSession(null); void fetch("/api/auth/logout", { method: "POST" }).then(response=>{if(response.ok) notifySessionChange();}); };
  return <AuthContext.Provider value={{ ready, session, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
