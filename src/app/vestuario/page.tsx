"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { useTeam } from "@/components/team-context";
import { useMatches } from "@/components/matches-context";
import { CallPoster } from "@/components/club-posters";

type Data = {
  admin:boolean; playerId:string;
  responses:{playerId:string; availability:string; called:number; confirmation:string}[];
  history:{id:number; playerId:string; kind:string; since:string; untilDate:string|null; note:string}[];
};
const date = (value:string) => value.slice(0,10).split("-").reverse().join("/");

export default function Room() {
  const { session } = useAuth();
  const [token,setToken] = useState("");
  useEffect(()=>{
    const read=()=>setToken(location.hash.slice(1));
    read();
    window.addEventListener("hashchange",read);
    return ()=>window.removeEventListener("hashchange",read);
  },[]);
  return <main className="shell content-page rounds-page">
    <div className="page-intro"><div><span className="section-label">Área privada</span><h1>Vestuario<span>.</span></h1></div></div>
    {session || token ? <Suspense fallback={<p>Cargando…</p>}><Schedule token={token} key={token || session?.email}/></Suspense> :
      <Link className="squad-link" href="/iniciar-sesion">Inicia sesión para ver tu convocatoria →</Link>}
  </main>;
}

function Schedule({token}:{token:string}) {
  const {matches, loading} = useMatches();
  const games = matches.filter(m=>m.status==="upcoming").sort((a,b)=>a.date.localeCompare(b.date));
  const params=useSearchParams();
  const [picked,setPicked] = useState(params.get("partido") || "");
  const game = games.find(m=>m.id===picked) ?? games[0];
  const [history,setHistory] = useState(false);
  if (loading) return <p>Cargando partidos…</p>;
  if(token && (!game || game.id!==picked)) return <p>Este partido ya no admite respuestas.</p>;
  return <Panel token={token} key={game?.id} match={game?.id || ""} day={game?.date.slice(0,10) || ""} history={history} setHistory={setHistory}
    picker={game && token ? <h2>{game.opponent} · {date(game.date)} · {game.date.slice(11,16)}</h2> : game ? <select aria-label="Partido" value={game.id} onChange={e=>setPicked(e.target.value)}>
      {games.map(m=><option key={m.id} value={m.id}>{date(m.date)} · {m.opponent}</option>)}
    </select> : <p>No hay partidos pendientes.</p>}/>;
}

function Panel({token,match,day,history,setHistory,picker}:{token:string;match:string;day:string;history:boolean;setHistory:(v:boolean)=>void;picker:React.ReactNode}) {
  const {players} = useTeam();
  const game=useMatches().matches.find(m=>m.id===match);
  const [data,setData] = useState<Data>();
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [filter,setFilter] = useState("");
  const [query,setQuery] = useState("");
  const [url,setUrl] = useState("");
  const [version,refresh] = useState(0);
  useEffect(()=>{
    let live=true;
    fetch("/api/vestuario?match="+encodeURIComponent(match),{cache:"no-store",headers:{"x-response-link":token}})
      .then(async res=>{
        if (!res.ok) throw Error();
        const value=await res.json();
        if(live) { setData(value); setBusy(false); }
      }).catch(()=>{if(live){setData(undefined);setBusy(false);setNotice(token?"El enlace ha caducado o no es válido.":"No se pudo acceder. Comprueba que tu cuenta esté aprobada y vinculada a un jugador.");}});
    return ()=>{live=false;};
  },[match,version,token]);
  async function save(change:object, form?:HTMLFormElement) {
    setBusy(true);setNotice("");setUrl("");
    try {
      const result=await fetch("/api/vestuario",{method:"POST",headers:{"Content-Type":"application/json","x-response-link":token},body:JSON.stringify({match,...change})});
      if(!result.ok) throw Error();
      const reply=await result.json();
      if(reply.token) {
        const link=location.origin+"/vestuario?partido="+encodeURIComponent(match)+"#"+reply.token;
        try {await navigator.clipboard.writeText(link);setNotice("Enlace copiado. Envíalo solo al jugador.");}
        catch {setUrl(link);setNotice("Copia este enlace privado");}
        setBusy(false);return;
      }
      form?.reset();
      setNotice("Guardado");
      refresh(n=>n+1);
    } catch {setNotice("No se pudo guardar. Revisa los datos y vuelve a intentarlo.");setBusy(false);}
  }
  if(!data) return <p role="status">{notice || "Cargando vestuario…"}</p>;
  const roster=players.filter(p=>p.active && (data.admin || p.id===data.playerId)).sort((a,b)=>a.name.localeCompare(b.name,"es"));
  const called=data.responses.filter(r=>r.called);
  const entries=data.history.filter(h=>!filter || h.playerId===filter);
  return <section className="club-box room">
    {data.admin && <div className="club-switch"><button aria-pressed={!history} onClick={()=>setHistory(false)}>Convocatoria</button>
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
      {data.admin && game && <CallPoster game={game} names={roster.filter(p=>called.some(r=>r.playerId===p.id)).map(p=>p.name)}/>}
      {match && <>
        {data.admin && <p>{data.responses.filter(r=>r.availability==="Disponible").length} disponibles · {called.length} convocados · {called.filter(r=>r.confirmation==="Confirmado").length} confirmados</p>}
        {!data.admin && <p>Indica tu disponibilidad. Cuando te convoquen podrás confirmar si asistes.</p>}
        {data.admin && <>
          <input type="search" aria-label="Buscar jugador" placeholder="Buscar jugador" value={query} onChange={e=>setQuery(e.target.value)}/>
          <p>Comparte cada enlace solo con su jugador. Permite responder hasta el inicio del partido. Generar otro invalida el anterior.</p>
          {url && <input readOnly aria-label="Enlace privado" value={url} onFocus={e=>e.target.select()}/>}
        </>}
        {roster.filter(p=>p.name.toLowerCase().includes(query.trim().toLowerCase())).map(p=>{
          const row=data.responses.find(r=>r.playerId===p.id);
          const absence=data.history.find(h=>h.playerId===p.id && h.since<=day && (!h.untilDate || h.untilDate>=day));
          return <article className="attendance" key={p.id}>
            <strong>{p.name}{absence && <small> · {absence.kind}</small>}</strong>
            <label>Disponibilidad<select disabled={busy} value={row?.availability || "Pendiente"} onChange={e=>save({action:"availability",player:p.id,value:e.target.value})}>
              {["Pendiente","Disponible","Duda","Baja"].map(s=><option key={s}>{s}</option>)}</select></label>
            {data.admin ? <label className="call"><input type="checkbox" disabled={busy} checked={!!row?.called} onChange={e=>save({action:"call",player:p.id,value:e.target.checked})}/>Convocado</label>
              : <b>{row?.called?"Estás convocado":"Sin convocatoria"}</b>}
            {!!row?.called && <label>Asistencia<select disabled={busy} value={row.confirmation} onChange={e=>save({action:"confirm",player:p.id,value:e.target.value})}>
              {["Pendiente","Confirmado","No asiste"].map(s=><option key={s}>{s}</option>)}</select></label>}
            {data.admin && <div className="response-links">
              <button disabled={busy} onClick={()=>save({action:"link",player:p.id})}>Crear y copiar enlace</button>
              <button disabled={busy} onClick={()=>save({action:"revoke",player:p.id})}>Revocar enlace</button>
            </div>}
          </article>;
        })}
      </>}
    </>}
  </section>;
}
