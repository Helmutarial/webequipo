"use client";

import { defaults, groups, topics } from "@/lib/preferences";
import { Bell, ChevronDown } from "lucide-react";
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

export function Alerts() {
  const {session}=useAuth();
  const [expanded,setExpanded]=useState(true);
  const [prefs,setPrefs]=useState(()=>defaults(true,true,true));
  const member=!!session?.playerId;
  const news=prefs.news;
  const calls=member && topics.some(key=>key!=="news" && prefs[key]);
  const [active,setActive]=useState(false);
  const [linked,setLinked]=useState(false);
  const [link,setLink]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(true);
  const [blocked,setBlocked]=useState("");
  useEffect(()=>{
    const showPreferences=()=>{
      if(location.hash==="#avisos") setExpanded(true);
    };
    window.addEventListener("hashchange",showPreferences);
    return ()=>window.removeEventListener("hashchange",showPreferences);
  },[]);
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
        setPrefs(state.preferences);setLinked(state.calls);setActive(state.news||state.calls);
      }).catch(()=>setMessage("No se pudo consultar la configuración. Vuelve a abrir la app.")).finally(()=>setBusy(false));
  },[]);
  async function save(stop=false) {
    setBusy(true);setMessage("");
    try {
      let token="",match="";
      if (!stop && !member && link.trim()) {
        const url=new URL(link.trim());
        if (url.origin!==location.origin || url.pathname!=="/vestuario" || !url.hash || !url.searchParams.get("partido")) throw Error("Pega el enlace completo de Vestuario.");
        token=url.hash.slice(1);match=url.searchParams.get("partido")!;
      }
      if (!stop && !news && !calls && !token) { if(active) stop=true; else throw Error("Selecciona al menos un aviso."); }
      if(!stop && await Notification.requestPermission()!=="granted") throw Error("Permite las notificaciones de Aldapan en los ajustes del móvil.");
      if(stop) {
        const sub=await (await navigator.serviceWorker.ready).pushManager.getSubscription();
        if(sub) {await post(sub,"stop");await sub.unsubscribe();}
        setActive(false);setLinked(false);setPrefs(defaults(false,false));setMessage("Avisos desactivados en este dispositivo.");return;
      }
      const sub=await subscribeDevice();
      await post(sub,"save",{news,calls:calls||!!token,token,match,preferences:member ? prefs : undefined});
      setActive(true);setLinked(calls||!!token);setLink("");setMessage("Avisos guardados en este dispositivo.");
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
  return <details className="notice-prefs" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary><Bell size={21}/><span><strong>Preferencias de avisos</strong><small>Elige qué avisos quieres recibir.</small></span><ChevronDown size={16}/></summary>
    {blocked && <p>{blocked}</p>}
    {groups.map(([group,items])=>(member || group==="Club") && <fieldset key={group} disabled={busy || !!blocked}>
      <legend>{group}</legend>
      {items.map(([key,title,description])=>(member || key==="news") && <label key={key}>
        <span>{title}{description && <small>{description}</small>}</span>
        <input type="checkbox" role="switch" checked={prefs[key]} onChange={e=>setPrefs({...prefs,[key]:e.target.checked})}/>
      </label>)}
    </fieldset>)}
    {!member && <p>Inicia sesión con tu ficha de jugador para configurar los avisos del equipo.</p>}
    <button className="notice-save" disabled={busy || !!blocked} onClick={()=>save()}>Guardar cambios</button>
    <p role="status">{message}</p>
    <details className="notice-more">
      <summary>Opciones avanzadas<ChevronDown size={16}/></summary>
      {!member && <input type="password" autoComplete="off" aria-label="Enlace privado" placeholder={linked?"Añadir otro enlace privado":"Enlace privado de Vestuario"} value={link} onChange={e=>setLink(e.target.value)}/>}
      {active && <>
        <button disabled={busy} onClick={()=>test(true)}>Probar desde el servidor</button>
        <button disabled={busy} onClick={()=>test(false)}>Prueba local</button>
        <button disabled={busy} onClick={()=>save(true)}>Desactivar avisos en este dispositivo</button>
      </>}
      <Link className="text-link" href="/instalar">Guía de instalación y avisos →</Link>
    </details>
  </details>;
}
