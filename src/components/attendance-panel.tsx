"use client";

import { UserRoundCheck, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import { PollLink } from "./poll-link";
import { CallPoster } from "@/components/club-posters";

type Data = {
  state:"idle"|"open"|"closed"|"expired"|"defined"; admin:boolean; playerId:string;
  responses:{playerId:string; availability:string; called:number; confirmation:string}[];
  history:{id:number; playerId:string; kind:string; since:string; untilDate:string|null; note:string}[];
};
export const date = (value:string) => value.slice(0,10).split("-").reverse().join("/");

export default function Panel({match,history,setHistory,picker,onlyAbsences}:{onlyAbsences?:boolean;match:string;day:string;history:boolean;setHistory:(v:boolean)=>void;picker:React.ReactNode}) {
  const {players} = useTeam();
  const game=useMatches().matches.find(m=>m.id===match);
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
  const answer=(id:string)=>data.responses.find(r=>r.playerId===id)?.confirmation;
  const groups=["Confirmado","No asiste","Pendiente"].map(status=>roster.filter(p=>(answer(p.id)||"Pendiente")===status));
  const open=data.state==="open";
  const mine=answer(data.playerId);
  const entries=data.history.filter(h=>!filter || h.playerId===filter);
  return <section className="club-box room">
    {data.admin && !onlyAbsences && <div className="club-switch"><button aria-pressed={!history} onClick={()=>setHistory(false)}>Convocatoria</button>
      <button aria-pressed={history} onClick={()=>setHistory(true)}>Historial de bajas</button></div>}
    <div role="status">{notice}</div>
    {data.admin && history ? <>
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
    </> : <>
      {picker}
      {game && <div className="attendance-vote">
        {data.state==="defined"?<p>Convocatoria definida. <a className="text-link" href={"/vestuario?partido="+encodeURIComponent(match)}>Ver lista →</a></p>:data.state==="expired"?<p>El plazo para responder ha terminado.</p>:<>
          {!open && <p>{data.state==="idle"?"La convocatoria aún no está abierta.":"Convocatoria cerrada."}</p>}
          {data.admin && !open && <button className="club-action" disabled={busy} onClick={()=>save({action:"poll",value:true})}>
            {data.state==="idle"?"Abrir convocatoria y avisar":"Reabrir y avisar a pendientes"}
          </button>}
          {open && data.admin && <PollLink game={game} kind="convocatoria"/>}
          {open && roster.some(p=>p.id===data.playerId) && <>
            <h3>¿Vienes al partido?</h3>
            <div className="club-switch">{["Sí, voy","No puedo"].map((label,i)=>
              <button key={label} disabled={busy} aria-pressed={mine===(i?"No asiste":"Confirmado")} onClick={()=>save({action:"vote",value:i===0})}>{label}</button>)}</div>
            <small>Puedes cambiar tu respuesta hasta que se cierre la convocatoria.</small>
          </>}
        </>}
        {mine && mine!=="Pendiente" && <p>Tu respuesta · {mine==="Confirmado"?"Sí, voy":"No puedo"}</p>}
        {data.admin && data.state!=="idle" && <>
          {groups.map((list,i)=><div className="vote-group" key={i}><strong>{["Van","No pueden","Sin responder"][i]} · {list.length}</strong><p>{list.map(p=>p.name).join(" · ")||"—"}</p></div>)}
          {!open && !!groups[0].length && <CallPoster game={game} squad={groups[0]} expanded/>}
          <div className="club-switch"><button disabled={busy} onClick={()=>refresh(n=>n+1)}>Actualizar</button>
            {data.state==="closed" && !!groups[0].length && <button disabled={busy} onClick={()=>save({action:"define"})}>Confirmar a todos los disponibles</button>}
            {open && <button disabled={busy} onClick={()=>save({action:"poll",value:false})}>Cerrar convocatoria</button>}</div>
        </>}
      </div>}
    </>}
  </section>;
}

export function MatchAttendance({match,day,initialOpen}:{match:string;day:string;initialOpen:boolean}) {
  const [history,setHistory] = useState(false);
  const [opened,setOpened] = useState(initialOpen);
  return <details open={initialOpen} className="match-attendance" onToggle={event=>{if(event.currentTarget.open) setOpened(true)}}>
    <summary><UserRoundCheck/>Convocatoria<ChevronDown/></summary>
    {opened && <Panel match={match} day={day} history={history} setHistory={setHistory} picker={null}/>}
  </details>;
}
