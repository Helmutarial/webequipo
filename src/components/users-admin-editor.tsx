"use client";

import { useEffect, useState } from "react";
import { useUsers } from "@/components/users-context";
export default function UsersAdminEditor() {
  const { users, refreshUsers } = useUsers();
  const [focus,setFocus]=useState("");
  useEffect(() => {
    setFocus(new URLSearchParams(window.location.search).get("usuarios")||"");
    const check=()=>{if(!document.hidden)void refreshUsers().catch(()=>setMessage("No se pudieron cargar las solicitudes."))};
    check();
    const timer=setInterval(check,60000);
    document.addEventListener("visibilitychange",check);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",check)};
  }, []);

  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function review(id:string,action:string){
    const user=users.find(u=>u.id===id);
    if(!user || !confirm((action==="reject"?"¿Descartar la solicitud de ":user.role==="ADMIN"?"¿Conceder acceso de JUNTA a ":"¿Vincular la ficha de ")+user.name+" ("+user.email+")?"))return;
    setBusy(true);setMessage("");
    try{
      const res=await fetch("/api/users",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,action})});
      if(!res.ok)setMessage((await res.json()).error||"No se pudo revisar la solicitud.");
      await refreshUsers();
    }catch{setMessage("Comprueba tu conexión e inténtalo otra vez.");}
    finally{setBusy(false);}
  }
  return <section className="edit-card users-admin-card">
    <span className="section-label">CUENTAS DEL EQUIPO</span>
    <h2>Usuarios</h2>
    <p className="muted">Confirma el correo con cada jugador antes de aprobar su ficha. Solo la junta puede editar el club.</p>
    <p role="status">{message}</p>
    <div className="users-admin-list">
      {[...users].sort((a,b)=>Number(b.id===focus&&b.status==="PENDING")-Number(a.id===focus&&a.status==="PENDING")).map((user) => <article className={`user-request ${user.status.toLowerCase()} ${user.id===focus&&user.status==="PENDING"?"focused":""}`} key={user.id}>
        <div>
          <span>{user.role==="ADMIN"?"JUNTA · ADMINISTRADOR":"JUGADOR"}</span>
          <h3>{user.name}</h3>
          <p>{user.email}</p>
          <small>Jugador: {user.playerName || user.playerId || "Sin jugador"}</small>
        </div>
        <div className="user-request-actions">{user.status==="PENDING"?<>
          <button disabled={busy} onClick={()=>review(user.id,"approve")}>{user.role==="ADMIN"?"Aprobar junta":"Aprobar"}</button>
          <button disabled={busy} onClick={()=>review(user.id,"reject")}>Rechazar</button>
        </>:<small>{user.status==="APPROVED"?"Acceso activo":"Rechazado"}</small>}</div>
      </article>)}
      {!users.length && <p className="muted">Todavía no hay solicitudes de cuenta.</p>}
    </div>
  </section>;
}

