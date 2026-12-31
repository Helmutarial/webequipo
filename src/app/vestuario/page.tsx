"use client";
import {ProfilePicker} from "@/components/profile-picker";
import {ParticipationPanel} from "@/components/participation-panel";
import {ReturnLink} from "@/components/return-link";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChartNoAxesColumn, CircleCheck, CircleX } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useMatches } from "@/components/matches-context";
import { getTeamCrest } from "@/lib/team-crests";
import type { Match } from "@/lib/matches";
import { PollLink } from "@/components/poll-link";
import { CallPoster } from "@/components/club-posters";
import "./calls.css";

const states={idle:"Pendiente de apertura",open:"Abierta",closed:"Plazo cerrado",defined:"Definida"};
type State=keyof typeof states;
type Vote={game:string; id:string; name:string; number:number; position:string; confirmation:string};
type Feed={admin:boolean; playerId:string; now:string; polls:{id:string;state:State}[]; votes:Vote[]};
const groups=["Disponibles","Bajas","Sin responder"];
const shortDate=(game:Match,year=false)=>new Date(game.date).toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:year?"numeric":undefined}).replace(".","").toUpperCase();
function badge(state:State){
  return <span className={"cv-state "+state}>{states[state]}</span>;
}
function crest(team:string){
  const src=team==="Aldapan Gora"?"/club-crest.png?v=3":getTeamCrest(team);
  return src?<img alt="" src={src}/>:<strong>{team.slice(0,3)}</strong>;
}
function split(votes:Vote[]){
  return ["Confirmado","No asiste","Pendiente"].map(value=>votes.filter(v=>v.confirmation===value));
}

export default function Room(){
  const {session}=useAuth();

  const staff=session?.role==="ADMIN"||session?.role==="BOARD";
  const [section,choose]=useState("Convocatorias");
  return <main className="shell content-page mailbox calls management">
    <ReturnLink fallback="/personal" caption="Mi perfil"/>
    <div className="page-intro"><span className="section-label">Área privada</span>
      <h1>{staff?"Participación":"Convocatorias"}<span>.</span></h1>
      <p>{staff?"Consulta y gestiona las convocatorias, votaciones y actividad de nuestra comunidad":"Consulta las convocatorias y gestiona tu disponibilidad."}</p>
    </div>
    {staff&&<nav className="admin-tabs" aria-label="Participación">{["Convocatorias","Votaciones","Comunidad","Encuestas"].map(t=><button key={t} className={section===t?"active":""} aria-pressed={section===t} onClick={()=>choose(t)}>{t}</button>)}</nav>}
    {staff&&section!=="Convocatorias"?<ParticipationPanel key={section} tab={section==="Votaciones"?"ballots":section==="Comunidad"?"community":"surveys"}/>:session?<Suspense fallback={<p>Cargando…</p>}><Schedule key={session.email+":"+session.role}/></Suspense>:<Link className="text-link" href="/iniciar-sesion?next=/vestuario">Inicia sesión para ver las convocatorias →</Link>}

  </main>;
}

function Schedule(){
  const {matches,loading}=useMatches();
  const params=useSearchParams();
  const [picked,pick]=useState(params.get("partido")||"");
  const [tab,select]=useState("Actual");
  const [data,setData]=useState<Feed>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [version,refresh]=useState(0);
  useEffect(()=>{
    let live=true;
    async function read(){
      try{
        const res=await fetch("/api/vestuario?feed=1",{cache:"no-store"});
        if(!res.ok) throw Error();
        const feed=await res.json();
        if(live){setData(feed);setError("");}
      }catch{if(live)setError("No se pudieron cargar las convocatorias. Comprueba tu acceso al equipo.")}
    }
    void read();
    window.addEventListener("focus",read);
    return ()=>{live=false;window.removeEventListener("focus",read)};
  },[version]);
  const retry=()=>refresh(n=>n+1);
  const warning=error && <p role="alert">{error} <button className="text-link" onClick={retry}>Actualizar</button></p>;
  if(!data||loading)return warning||<p>Cargando convocatorias…</p>;
  const {votes,polls,now,admin,playerId}=data;
  const upcoming=matches.filter(m=>m.status==="upcoming"&&m.date>now).sort((a,b)=>a.date.localeCompare(b.date));
  const game=upcoming.find(m=>m.id===picked)||upcoming[0];
  const stateOf=(m:Match)=>polls.find(p=>p.id===m.id)?.state||"idle";
  const past=matches.filter(m=>!upcoming.includes(m)&&stateOf(m)!=="idle").sort((a,b)=>b.date.localeCompare(a.date));
  const state=game?stateOf(game):"idle";
  const current=votes.filter(v=>v.game===game?.id);
  const lists=split(current);
  const mine=current.find(v=>v.id===playerId)?.confirmation;
  const canVote=state==="open"&&!!playerId;
  async function save(action:string,value?:boolean){
    setBusy(true);
    try{
      const res=await fetch("/api/vestuario",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({match:game.id,action,value})});
      if(!res.ok)throw Error();
      const response=await fetch("/api/vestuario?feed=1",{cache:"no-store"});
      if(!response.ok)throw Error();
      setData(await response.json());
      setError("");
    }catch{setError("No se pudo confirmar el cambio. Actualiza el registro.")}
    finally{setBusy(false)}
  }
  function record(m:Match){
    const rows=split(votes.filter(v=>v.game===m.id));
    return <details className="cv-row" key={m.id}>
      <summary>{crest(m.opponent)}<span><strong>{m.opponent}</strong><small>{shortDate(m,true)} · {states[stateOf(m)]}</small></span><i>Ver registro →</i></summary>
      <div><Breakdown lists={rows} defined={stateOf(m)==="defined"}/>{admin&&!!rows[0].length&&<CallPoster game={m} squad={rows[0]}/>}</div>
    </details>;
  }
  const missed=votes.filter(v=>v.confirmation==="No asiste"&&past.some(m=>m.id===v.game));
  const absentees=Array.from(new Map(missed.map(v=>[v.id,v.name]))).sort((a,b)=>a[1].localeCompare(b[1],"es"));
  const home=game?.isHome===false?game.opponent:"Aldapan Gora";
  const away=game?.isHome===false?"Aldapan Gora":game?.opponent||"";
  return <>
    <ProfilePicker filter label="Convocatorias" value={tab} onChange={value=>{select(value);retry();}} options={["Actual","Historial","Bajas"].map(value=>({value,label:value}))}/>
    {warning}
    {tab==="Actual" && (game?<>
      <section className="cv-card">
        <header><h2>{game===upcoming[0]?"Próximo partido":"Partido seleccionado"}</h2>{badge(state)}</header>
        <div className="cv-match">
          <div>{crest(home)}{home}</div>
          <time dateTime={game.date}>{shortDate(game)} · {game.date.slice(11,16)}</time>
          <div>{crest(away)}{away}</div>
        </div>
        <div className="cv-venue">{game.venue.split(" · ").reverse().map((s,i)=><div key={i}>{s}</div>)}</div>
        {playerId && <><h3>Mi disponibilidad</h3>
        <p aria-live="polite">{state==="idle"?"Cuando se abra la convocatoria podrás responder.":mine==="Confirmado"?"Has indicado que puedes ir.":mine==="No asiste"?"Has indicado que no puedes ir.":canVote?"Puedes cambiar tu respuesta mientras esté abierta.":state==="open"?"Necesitas una ficha vinculada para responder.":"El plazo para responder ha terminado."}</p>
        <div className="cv-buttons">{["Puedo ir","No puedo ir"].map((label,i)=>
          <button key={label} disabled={!canVote||busy} aria-pressed={mine===(i?"No asiste":"Confirmado")} onClick={()=>save("vote",!i)}>
            {i?<CircleX/>:<CircleCheck/>}{label}</button>)}</div></>}
        {admin&&state!=="defined"&&<div className="cv-tools">
          {state==="open"&&<PollLink game={game} kind="convocatoria"/>}
          {state==="closed"&&lists[0].length>0&&<button disabled={busy} className="club-action" onClick={()=>save("define")}>Confirmar a todos los disponibles ({lists[0].length})</button>}
        </div>}
      </section>
      <section className="cv-card">
        <header><h3><ChartNoAxesColumn/>Registro de respuestas</h3>{state!=="idle"&&<button onClick={retry}>Actualizar</button>}</header>
        <div className="cv-totals">{groups.map((label,i)=><div key={label}><strong>{state==="idle"?"—":lists[i].length}</strong>{label}</div>)}</div>
        {state!=="idle"&&<details open={state==="defined"}><summary>Ver registro →</summary><Breakdown lists={lists} defined={state==="defined"}/>
        </details>}
        {admin&&!!lists[0].length&&(state==="closed"||state==="defined")&&<CallPoster game={game} squad={lists[0]} expanded/>}
      </section>
    </>:<section className="cv-card">No hay partidos pendientes.</section>)}
    {tab!=="Bajas"?<section className="cv-card">
      <header><h3>{tab==="Actual"?"Últimas convocatorias":"Historial de convocatorias"}</h3>
        {tab==="Actual"&&<button onClick={()=>{select("Historial");window.scrollTo(0,0)}}>Ver historial →</button>}</header>
      {past.length?<div className="cv-list">{(tab==="Actual"?past.slice(0,2):past).map(record)}</div>:<p>Todavía no hay convocatorias anteriores.</p>}
    </section>:<>
      <section className="cv-card"><h3>Bajas por jugador</h3><p>Partidos anteriores en los que se indicó «No puedo ir».</p>
        {absentees.map(([id,name])=>{
          const games=past.filter(m=>missed.some(v=>v.id===id&&v.game===m.id));
          return <details key={id}><summary>{name} · {games.length}</summary>{games.map(m=><p key={m.id}>{shortDate(m,true)} · {m.opponent}</p>)}</details>;
        })}
        {!absentees.length&&<p>Sin bajas registradas.</p>}
      </section>
    </>}
    {tab==="Actual"&&upcoming.length>1&&<details className="cv-card"><summary>Otros partidos</summary>
      {upcoming.map(m=><button key={m.id} className="cv-option" onClick={()=>{pick(m.id);retry();window.scrollTo(0,0)}}>{shortDate(m)} · {m.opponent} {badge(stateOf(m))}</button>)}</details>}
  </>;
}

function Breakdown({lists,defined}:{lists:Vote[][];defined:boolean}){
  function names(votes:Vote[]) {
    if (!votes.length) return <small>—</small>;
    return <ul className="cv-names">{[...votes].sort((a,b)=>(a.number||Infinity)-(b.number||Infinity) || a.name.localeCompare(b.name,"es")).map(v=>
      <li key={v.id}>{v.number>0 && <small>#{v.number}</small>}{v.name}</li>
    )}</ul>;
  }
  return <div className="cv-detail">{groups.map((label,i)=><section key={label}><strong>{label} · {lists[i].length}</strong>{names(lists[i])}</section>)}
    <section><strong>Convocatoria definitiva de la junta</strong>{defined?names(lists[0]):<small>Sin publicar</small>}</section></div>;
}
