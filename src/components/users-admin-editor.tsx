"use client";

import { useEffect, useState } from "react";
import { FeedTools, fold } from "./admin-feed";
import { ShieldCheck } from "lucide-react";
import { useTeam } from "./team-context";
import { useUsers } from "@/components/users-context";
const entryDate=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",dateStyle:"short",timeStyle:"short"});
export default function UsersAdminEditor({readOnly=false}:{readOnly?:boolean}={}) {
  const { users, refreshUsers } = useUsers();
  const [legends,setLegends]=useState<{id:string;name:string}[]>([]);
  const {players}=useTeam();
  const [query,search]=useState("");
  const [filter,select]=useState("Todos");
  const [focus,setFocus]=useState("");
  useEffect(() => {
    fetch("/api/legends").then(r=>r.ok?r.json():[]).then(setLegends).catch(()=>{});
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
  const groups=["Pendientes","Junta","Jugadores","Aficionados","Suspendidas"];
  const roles={ADMIN:"Administrador",BOARD:"Junta directiva",NEWS_EDITOR:"Editor de noticias",USER:"Jugador",FAN:"Aficionado"};
  const stale=(u:typeof users[number])=>!u.lastEntry || Date.now()-Date.parse(u.lastEntry)>90*86400000;
  const duplicate=(u:typeof users[number])=>users.some(v=>v.id!==u.id && ((u.playerId && v.playerId===u.playerId) || fold(v.name)===fold(u.name)));
  const missing=players.filter(p=>p.active && !users.some(u=>u.playerId===p.id) && fold(p.name).includes(fold(query)));
  const [invite,setInvite]=useState("");
  async function manage(e:React.FormEvent<HTMLFormElement>,id:string){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    setBusy(true);setMessage("");
    try {
      const r=await fetch("/api/users",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,action:"manage",role:f.get("role"),status:f.get("status"),playerId:f.get("role")==="FAN"?"":f.get("playerId"),verified:f.has("verified")})});
      if(!r.ok)throw Error((await r.json()).error || "No se pudo guardar.");
      await refreshUsers();setMessage("Cuenta actualizada.");
    }catch(error){setMessage(error instanceof Error?error.message:"Error de conexión.");}finally{setBusy(false);}
  }
  const rows=users.filter(u=>fold(u.name+" "+u.email+" "+(u.playerName||"")).includes(fold(query)));
  return <section className="admin-feed">
    <FeedTools subject="usuario" filters={["Todos","Jugadores","Junta","Aficionados","Pendientes","Suspendidas","Sin ficha","Sin acceso reciente","Posibles duplicadas","Sin cuenta"]} {...{query,search,filter,select}}/>
    <p className="feed-tip"><ShieldCheck size={17}/>Verifica el correo antes de aprobar una cuenta.</p>
    {message && <p role="status">{message}</p>}
    <div className="feed-list accounts-feed">
      {groups.map(group=>{
        const members=rows.filter(u=>(u.status==="PENDING"?"Pendientes":u.status==="SUSPENDED"?"Suspendidas":u.role==="FAN"?"Aficionados":u.role!=="USER"?"Junta":"Jugadores")===group && (filter==="Todos" || filter===group || (filter==="Sin ficha" && !u.playerId && u.role!=="FAN") || (filter==="Sin acceso reciente" && stale(u)) || (filter==="Posibles duplicadas" && duplicate(u))));
        if (!members.length) return null;
        return <section key={group}><h2 className="feed-tag">{group}</h2>
          {members.map(u=>{
            const photo=players.find(p=>p.id===u.playerId)?.photo;
            const expanded=focus===u.id;
            return <article key={u.id}>
              <button className="feed-row" aria-expanded={expanded} onClick={()=>setFocus(expanded?"":u.id)}>
                <span className="feed-picture">{u.name[0]}{photo && <img alt="" src={photo} onError={e=>{e.currentTarget.hidden=true}}/>}</span>
                <span className="feed-copy">
                  <strong>{u.name}<em>{roles[u.role]}</em></strong>
                  <span>{u.email.replace(/^(.).*@/,"$1•••@")}</span>
                  <small><i data-active={u.status==="APPROVED"}/>{u.status==="PENDING"?"Pendiente":u.status==="APPROVED"?"Acceso activo":u.status==="SUSPENDED"?"Suspendida":"Rechazada"}</small>
                  <small>Última entrada · {u.lastEntry?entryDate.format(new Date(u.lastEntry)):"Sin registro"}</small>
                </span>
                <b>{expanded?"Cerrar ↑":"Gestionar →"}</b>
              </button>
              {expanded && <div className="account-review">
                <form className="account-form" key={u.updatedAt+u.id} onSubmit={e=>manage(e,u.id)}>
                  <p>{u.email}</p><small>Registro · {u.createdAt?.slice(0,10)} · {u.emailVerified?"Correo verificado":"Verificación pendiente"}</small>
                  {duplicate(u) && <small>Posible duplicado por nombre o ficha.</small>}
                  {stale(u) && <small>Sin acceso registrado en los últimos 90 días.</small>}
                  <fieldset disabled={readOnly} className="account-fields"><label><input type="checkbox" name="verified" defaultChecked={!!u.emailVerified}/> Correo comprobado por administración</label>
                  {!u.playerId && u.role!=="FAN" && <small>Sin vincular a un jugador</small>}<label>Ficha vinculada<select name="playerId" defaultValue={u.playerId}><option value="">Sin vincular</option>{players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}<optgroup label="Leyendas">{legends.map(p=><option key={p.id} value={"legend:"+p.id}>{p.name}</option>)}</optgroup></select></label>
                  <label>Rol<select name="role" defaultValue={u.role}>{Object.entries(roles).filter(([key])=>key!=="NEWS_EDITOR" || u.role===key).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label>
                  <label>Estado<select name="status" defaultValue={u.status}><option value="PENDING">Pendiente de aprobación</option><option value="APPROVED">Activa</option><option value="SUSPENDED">Suspendida</option></select></label>
                  </fieldset>{!readOnly && <button disabled={busy} className="save-button">Guardar permisos y acceso</button>}</form>
                {!readOnly && u.status==="PENDING" && <div className="user-request-actions">
                  <button disabled={busy} onClick={()=>review(u.id,"reject")}>Rechazar</button>
                </div>}
              </div>}
            </article>;
          })}
        </section>;
      })}
    </div>
    {filter==="Sin cuenta" && <div className="feed-list"><h2>Jugadores sin cuenta</h2>{missing.map(p=><button className="feed-row" key={p.id} disabled={readOnly} onClick={async()=>{const url=new URL("/crear-cuenta",location.origin);url.searchParams.set("jugador",p.id);setInvite(url.href);try{await navigator.clipboard.writeText(url.href);setMessage("Enlace de invitación copiado.")}catch{setMessage("Copia el enlace para invitar al jugador.")}}}>{p.name}<b>{readOnly?"Sin cuenta":"Invitar →"}</b></button>)}{!missing.length && <p>Sin jugadores pendientes.</p>}{invite && <input aria-label="Enlace de invitación" readOnly value={invite} onFocus={e=>e.target.select()}/>}</div>}
  </section>;
}
