"use client";

import { CallSchedule } from "./call-schedule";
import { useAuth } from "./auth-context";
import { UserRoundCheck, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useTeam } from "@/components/team-context";

type Data = {
  state:"idle"|"open"|"closed"|"expired"|"defined"; admin:boolean; playerId:string;
  responses:{playerId:string; availability:string; called:number; confirmation:string}[];
  history:{id:number; playerId:string; kind:string; since:string; untilDate:string|null; note:string}[];
};
export const date = (value:string) => value.slice(0,10).split("-").reverse().join("/");

function Absences({match}:{match:string}) {
  const {players} = useTeam();
  const [data,setData] = useState<Data>();
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [filter,setFilter] = useState("");
  const [version,refresh] = useState(0);
  useEffect(()=>{
    let live=true;
    fetch("/api/vestuario?match="+encodeURIComponent(match),{cache:"no-store"})
      .then(async res=>{
        if (!res.ok) throw Error();
        const value=await res.json();
        if(live) { setData(value); setBusy(false); }
      }).catch(()=>{if(live){setData(undefined);setBusy(false);setNotice("No se pudo acceder. Comprueba que tu cuenta esté aprobada y vinculada a un jugador.");}});
    return ()=>{live=false;};
  },[match,version]);
  async function save(change:object, form?:HTMLFormElement) {
    setBusy(true);setNotice("");
    try {
      const result=await fetch("/api/vestuario",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({match,...change})});
      if(!result.ok) throw Error();
      form?.reset();
      setNotice("action" in change && change.action==="vote"?"Respuesta actualizada":"Guardado");
      refresh(n=>n+1);
    } catch {setNotice("No se pudo guardar. Revisa los datos y vuelve a intentarlo.");setBusy(false);}
  }
  if(!data) return <p role="status">{notice || "Cargando vestuario…"}</p>;
  const roster=players.filter(p=>(p.active || data.responses.some(r=>r.playerId===p.id)) && (data.admin || p.id===data.playerId)).sort((a,b)=>a.name.localeCompare(b.name,"es"));
  const entries=data.history.filter(h=>!filter || h.playerId===filter);
  return <section className="club-box room">
    <div role="status">{notice}</div>
    {data.admin && <>
      <form className="absence" onSubmit={e=>{ e.preventDefault(); void save({action:"absence",...Object.fromEntries(new FormData(e.currentTarget))},e.currentTarget); }}>
        <label>Jugador<select required name="player"><option value="">Selecciona jugador</option>{roster.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Motivo<select name="value"><option>Lesión</option><option>Sanción</option></select></label>
        <label>Desde<input required type="date" name="since"/></label><label>Último día (opcional)<input type="date" name="untilDate"/></label>
        <label>Nota interna<input name="note" maxLength={180} placeholder="Sin detalles médicos"/></label>
        <button className="club-action" disabled={busy}>Registrar baja</button>
      </form>
      <h2>Historial</h2>
      <select aria-label="Filtrar historial" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todos los jugadores</option>
        {players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
      {!entries.length && <p>Sin bajas registradas.</p>}
      {entries.map(h=><article key={h.id}><strong>{players.find(p=>p.id===h.playerId)?.name} · {h.kind}</strong>
        <p>{date(h.since)} – {h.untilDate ? date(h.untilDate) : "En curso"} {h.note}</p>
        <form onSubmit={e=>{e.preventDefault();void save({action:"close",id:h.id,player:h.playerId,untilDate:new FormData(e.currentTarget).get("untilDate")});}}>
          <input type="date" required aria-label="Último día de baja" min={h.since} defaultValue={h.untilDate || ""} name="untilDate"/>
          <button className="club-action" disabled={busy}>{h.untilDate?"Actualizar fin":"Cerrar baja"}</button></form></article>)}
    </>}
  </section>;
}

export function MatchAttendance({match,initialOpen}:{match:string;day:string;initialOpen:boolean}) {
  const [history,setHistory] = useState(false);
  const {session}=useAuth();
  const staff=session?.role==="BOARD"||session?.role==="ADMIN";
  const [opened,setOpened] = useState(initialOpen);
  return <details open={initialOpen} className="match-attendance" onToggle={event=>{if(event.currentTarget.open) setOpened(true)}}>
    <summary><UserRoundCheck/>Convocatoria<ChevronDown/></summary>
    {opened && <><CallSchedule matchId={match}/>{staff && <details className="cv-card" onToggle={e=>setHistory(e.currentTarget.open)}><summary>Historial de bajas</summary>{history && <Absences match={match}/>}</details>}</>}
  </details>;
}
