import { CheckCircle, ChevronDown, Trophy } from "lucide-react";
import { useState,useEffect } from "react";
import { useTeam } from "./team-context";
import { useAuth } from "./auth-context";
import { PollLink } from "./poll-link";
import Link from "next/link";
import type { Match } from "@/lib/matches";

type Results={candidate:string;votes:number}[];
type Ballot={state:"idle"|"open"|"closed";eligible:string[];voter:string|null;voted:boolean;results:Results};

function Tally({results}:{results:Results}) {
  const {players}=useTeam();
  return results.length ? <>{results.map(r=><div key={r.candidate} className="club-row">
    <strong>{players.find(p=>p.id===r.candidate)?.name||r.candidate}</strong><b>{r.votes} {r.votes===1?"voto":"votos"}</b>
  </div>)}</> : <p>Aún no hay votos de encuestas cerradas.</p>;
}

export function SeasonVotes({season}:{season:string}){
  const [results,set]=useState<Results>([]);
  useEffect(()=>{
    let live=true;
    fetch("/api/mvp?season="+encodeURIComponent(season)).then(r=>r.json()).then(data=>{if(live&&Array.isArray(data))set(data);}).catch(()=>{});
    return ()=>{live=false;};
  },[season]);
  return <><h2>Votos de MVP · Liga</h2><Tally results={results}/></>;
}

export function Poll({game,admin}:{game:Match;admin:boolean}){
  const {session}=useAuth();
  const {players}=useTeam();
  const [data,set]=useState<Ballot>();
  const [candidate,pick]=useState("");
  const [message,tell]=useState("");
  const [version,refresh]=useState(0);
  const [busy,lock]=useState(false);
  useEffect(()=>{
    let live=true;
    fetch("/api/mvp?game="+encodeURIComponent(game.id),{cache:"no-store"})
      .then(r=>r.json()).then(value=>{if(live && value.state)set(value);}).catch(()=>tell("Error al cargar los votos"));
    return ()=>{live=false;};
  },[game.id,version,game,session?.email]);
  async function send(action:string,player=""){
    if(action==="close"&&!confirm("¿Cerrar definitivamente y publicar el recuento?"))return;
    lock(true);tell("");
    try {
      const r=await fetch("/api/mvp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({game:game.id,action,player})});
      if(!r.ok)throw Error();
      const reply=await r.json();
      if(action==="open")tell("Votación abierta. Jugadores con avisos programados: "+reply.recipients+" de "+data?.eligible.length+".");

    }catch{tell("No se pudo completar. Comprueba si la votación sigue abierta.");}
    finally{refresh(n=>n+1);lock(false);}
  }
  if(!data)return message?<p role="status">{message}</p>:null;
  if(!admin && data.state==="idle")return location.search.includes("vista=mvp")?<p>La votación aún no está abierta.</p>:null;
  if(data.state==="open" && data.voted) {
    return <details className="fixture-report compact-ballot">
      <summary><Trophy/>Votación MVP <small><CheckCircle size={13}/> Voto registrado</small><ChevronDown/></summary>
      <div><p>El recuento se publica al cerrar la votación.</p>
        {admin && <><PollLink game={game} kind="mvp"/><button className="club-action" disabled={busy} onClick={()=>send("close")}>Cerrar votación</button></>}
        {message && <p role="status">{message}</p>}
      </div>
    </details>;
  }
  const options=players.filter(p=>data.eligible.includes(p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>);
  return <fieldset className="club-box ballot" data-state={data.state} disabled={busy}>
    <legend>Votación MVP</legend>
    {data.state==="idle" && (data.eligible.length ? <>
      <p className="sr-only">Se avisará a quienes hayan jugado y tengan activados los avisos de convocatorias con su cuenta.</p>
      <button className="club-action" onClick={()=>send("open")}>Abrir votación y avisar</button>
    </>:<p>Registra primero la alineación.</p>)}
    {data.state==="closed" && <Tally results={data.results}/>}
    {data.state==="open"&&<>
      <p>Un voto por jugador con minutos. El recuento se publica al cerrar.</p>
      {data.voter?<div className="club-switch">
        <select aria-label="Mi MVP" value={candidate} onChange={e=>pick(e.target.value)}><option value="">Elige MVP</option>{options}</select>
        <button disabled={!candidate} onClick={()=>send("vote",candidate)}>Votar</button>
      </div>:session?<p>Tu cuenta no figura entre los jugadores con minutos en este partido.</p>:
        <Link className="club-action" href={"/iniciar-sesion?mvp="+encodeURIComponent(game.id)}>Inicia sesión para votar</Link>}
      {admin&&<>
        <PollLink game={game} kind="mvp"/>
        <button className="club-action" onClick={()=>send("close")}>Cerrar votación</button>
      </>}
    </>}
    {message&&<p role="status">{message}</p>}
  </fieldset>;
}
