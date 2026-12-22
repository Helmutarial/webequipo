"use client";

import { Eye, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useAuth } from "./auth-context";

export function ViewSwitch() {
  const {session}=useAuth();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  if (!session || (session.role!=="ADMIN" && !session.playerView)) return null;
  const preview=!!session.playerView;

  async function changeView(){
    setBusy(true);
    setError(false);
    try {
      const response=await fetch("/api/auth/session",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({playerView:!preview})
      });
      if(!response.ok) throw new Error();
      try { localStorage.setItem("aldapan-view-change",String(Date.now())); } catch { /* Almacenamiento desactivado */ }
      if(!preview && location.pathname.startsWith("/admin")) location.replace("/");
      else location.reload();
    } catch {
      setBusy(false);
      setError(true);
    }
  }

  return <button type="button" className="view-switch" disabled={busy}
    onClick={event=>{event.stopPropagation();void changeView()}}>
    {preview?<ShieldCheck size={18}/>:<Eye size={18}/>}
    {busy?"Cambiando vista…":error?"Error · Reintentar":preview?"Volver a la junta":"Vista de jugador"}
  </button>;
}
