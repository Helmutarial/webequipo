"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "./auth-context";

async function post(subscription: PushSubscription, action:string, options = {}) {
  const response=await fetch("/api/push",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({subscription,action,...options})});
  if (!response.ok) throw Error(response.status===403 ? "Comprueba tu cuenta o el enlace privado del partido." : "No se pudieron guardar los avisos.");
  return response.json();
}

export async function subscribeDevice(){
  await navigator.serviceWorker.register("/club-sw.js");
  const reg=await navigator.serviceWorker.ready;
  const existing=await reg.pushManager.getSubscription();
  if(existing)return existing;
  const {publicKey}=await (await fetch("/api/push")).json();
  const key=Uint8Array.from(atob(publicKey.replace(/-/g,"+").replace(/_/g,"/")+"="),c=>c.charCodeAt(0));
  return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
}

export function Alerts({inline=false}:{inline?:boolean}) {
  const {session}=useAuth();
  const [news,setNews]=useState(true);
  const [calls,setCalls]=useState(false);
  const [active,setActive]=useState(false);
  const [saved,setSaved]=useState({news:false,personal:false});
  const [linked,setLinked]=useState(false);
  const [link,setLink]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(true);
  const [blocked,setBlocked]=useState("");
  useEffect(()=>{
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
    if(ios && !matchMedia("(display-mode: standalone)").matches) {
      setBlocked("Abre Aldapan desde el icono de la pantalla de inicio. En Safari usa Share → Add to Home Screen y activa Open as Web App.");return;
    }
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      setBlocked("Este navegador no admite avisos. En iPhone necesitas iOS 16.4 o posterior y abrir la app desde el inicio.");return;
    }
    navigator.serviceWorker.register("/club-sw.js").then(()=>navigator.serviceWorker.ready)
      .then(reg=>reg.pushManager.getSubscription()).then(async sub=>{
        if(!sub || Notification.permission!=="granted") return;
        const state=await post(sub,"status");
        setSaved(state);
        setNews(state.news);setCalls(state.calls);setLinked(state.calls);setActive(state.news||state.calls);
      }).catch(()=>setMessage("No se pudo consultar la configuración. Vuelve a abrir la app.")).finally(()=>setBusy(false));
  },[]);
  async function save(stop=false) {
    setBusy(true);setMessage("");
    try {
      let token="",match="";
      if (!stop && calls && link.trim()) {
        const url=new URL(link.trim());
        if (url.origin!==location.origin || url.pathname!=="/vestuario" || !url.hash || !url.searchParams.get("partido")) throw Error("Pega el enlace completo de Vestuario.");
        token=url.hash.slice(1);match=url.searchParams.get("partido")!;
      }
      if (!stop && !news && !calls) throw Error("Selecciona al menos un aviso.");
      if (!stop && calls && !token && !session?.playerId && !linked) throw Error("Pega tu enlace privado para recibir avisos de ese partido.");
      if(!stop && await Notification.requestPermission()!=="granted") throw Error("Permite las notificaciones de Aldapan en los ajustes del móvil.");
      if(stop) {
        const sub=await (await navigator.serviceWorker.ready).pushManager.getSubscription();
        if(sub) {await post(sub,"stop");await sub.unsubscribe();}
        setSaved({news:false,personal:false});setActive(false);setLinked(false);setCalls(false);setNews(true);setMessage("Avisos desactivados en este dispositivo.");return;
      }
      const sub=await subscribeDevice();
      setSaved(await post(sub,"save",{news,calls,token,match}));
      setActive(true);setLinked(calls);setLink("");setMessage("Avisos guardados en este dispositivo.");
    } catch(error) {
      setMessage(error instanceof Error && !(error instanceof TypeError || error instanceof DOMException) ? error.message : "No se pudo activar. Revisa el permiso de notificaciones y el enlace.");
    } finally {setBusy(false);}
  }
  async function test(remote:boolean) {
    setBusy(true);
    setMessage("");
    try {
      const reg=await navigator.serviceWorker.ready;
      if(remote) {
        const sub=await reg.pushManager.getSubscription();
        if(!sub) {setMessage("Activa de nuevo los avisos.");return;}
        await post(sub,"test");
        setMessage("Prueba enviada. Comprueba las notificaciones del móvil.");
        return;
      }
      await reg.showNotification("Aldapan Gora",{body:"Prueba de avisos en este dispositivo",icon:"/aldapan-192.png"});
    } catch {setMessage(remote?"El servidor no pudo enviar la prueba. Vuelve a activar los avisos.":"Revisa el permiso de notificaciones del móvil.");}
    finally {setBusy(false);}
  }
  const panel=<div>{blocked ? <p>{blocked}</p> : <>
      {inline ? <p role="status">{busy?"Comprobando avisos…":active?
        [saved.news && "Noticias",saved.personal && "Convocatorias y MVP", linked && !saved.personal && "Convocatorias por enlace u otra cuenta"].filter(Boolean).join(" · ")+" ✓":
        "Elige los avisos y acepta el permiso del móvil."}</p> : <strong>Notificaciones en este móvil</strong>}
      <label><input type="checkbox" checked={news} onChange={e=>setNews(e.target.checked)}/> Noticias del club</label>
      <label><input type="checkbox" checked={calls} onChange={e=>setCalls(e.target.checked)}/> {session?.role==="ADMIN"?"Convocatorias, MVP y solicitudes de alta":"Convocatorias y MVP"}</label>
      {calls && <p>Para recibir avisos de MVP, guarda los cambios con tu cuenta de jugador. Solo te avisaremos si has jugado.</p>}
      {calls && (!session?.playerId || linked) && <>
        <p>{session?.playerId ? "Tu cuenta cubre tus convocatorias." : "Cada enlace solo cubre su partido. Pégalo antes de que te convoquen."}</p>
        <input type="password" autoComplete="off" aria-label="Enlace privado" placeholder={linked?"Añadir otro enlace privado":"Enlace privado de Vestuario"} value={link} onChange={e=>setLink(e.target.value)}/>
      </>}
      <button disabled={busy} onClick={()=>save()}>{active?"Guardar cambios":"Activar avisos"}</button>
      {active && <>
        <button style={{width:"100%"}} disabled={busy} onClick={()=>test(true)}>Probar desde el servidor</button>
        <button disabled={busy} onClick={()=>test(false)}>Prueba local</button><button disabled={busy} onClick={()=>save(true)}>Desactivar</button>
      </>}
      <p role="status">{message}</p>
    </>}{!inline && <Link className="text-link" href="/instalar">Guía de instalación y avisos →</Link>}</div>;
  if(inline)return <section className="alert-settings setup-alerts">{panel}</section>;
  return <details className="alert-settings">
    <summary><Bell size={16}/> Avisos {active && "✓"}</summary>
    {panel}
  </details>;
}
