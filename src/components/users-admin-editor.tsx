"use client";

import { useEffect, useState } from "react";
import { FeedTools, fold } from "./admin-feed";
import { ShieldCheck } from "lucide-react";
import { useTeam } from "./team-context";
import { useUsers } from "@/components/users-context";
const entryDate=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",dateStyle:"short",timeStyle:"short"});
export default function UsersAdminEditor() {
  const { users, refreshUsers } = useUsers();
  const {players}=useTeam();
  const [query,search]=useState("");
  const [filter,select]=useState("Todos");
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
  const groups=["Pendientes","Junta","Jugadores"];
  const rows=users.filter(u=>fold(u.name+" "+u.email+" "+(u.playerName||"")).includes(fold(query)));
  return <section className="admin-feed">
    <FeedTools subject="usuario" filters={["Todos","Jugadores","Junta","Pendientes"]} {...{query,search,filter,select}}/>
    <p className="feed-tip"><ShieldCheck size={17}/>Verifica el correo antes de aprobar una cuenta.</p>
    {message && <p role="status">{message}</p>}
    <div className="feed-list accounts-feed">
      {groups.map(group=>{
        const members=rows.filter(u=>(u.status==="PENDING"?"Pendientes":u.role==="ADMIN"?"Junta":"Jugadores")===group);
        if (!members.length || (filter!=="Todos" && filter!==group)) return null;
        return <section key={group}><h2 className="feed-tag">{group}</h2>
          {members.map(u=>{
            const photo=players.find(p=>p.id===u.playerId)?.photo;
            const expanded=focus===u.id;
            return <article key={u.id}>
              <button className="feed-row" aria-expanded={expanded} onClick={()=>setFocus(expanded?"":u.id)}>
                <span className="feed-picture">{u.name[0]}{photo && <img alt="" src={photo} onError={e=>{e.currentTarget.hidden=true}}/>}</span>
                <span className="feed-copy">
                  <strong>{u.name}{u.role==="ADMIN" && <em>Administrador</em>}</strong>
                  <span>{u.email.replace(/^(.).*@/,"$1•••@")}</span>
                  <small><i data-active={u.status==="APPROVED"}/>{u.status==="PENDING"?"Pendiente":u.status==="APPROVED"?"Acceso activo":"Rechazado"}</small>
                  <small>Última entrada · {u.lastEntry?entryDate.format(new Date(u.lastEntry)):"Sin registro"}</small>
                </span>
                <b>{expanded?"Cerrar ↑":"Gestionar →"}</b>
              </button>
              {expanded && <div className="account-review">
                <div>{u.email}</div><div>Ficha · {u.playerName || "Sin vincular"}</div>
                {u.status==="PENDING" && <div className="user-request-actions">
                  <button disabled={busy} onClick={()=>review(u.id,"approve")}>{u.role==="ADMIN"?"Aprobar junta":"Aprobar"}</button>
                  <button disabled={busy} onClick={()=>review(u.id,"reject")}>Rechazar</button>
                </div>}
              </div>}
            </article>;
          })}
        </section>;
      })}
    </div>
  </section>;
}
