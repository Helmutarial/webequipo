import { ProfilePicker } from "./profile-picker";
import { CheckCircle, ChevronDown, Trophy } from "lucide-react";
import { useState,useEffect } from "react";
import { useTeam } from "./team-context";
import { useAuth } from "./auth-context";
import { PollLink } from "./poll-link";
import Link from "next/link";
import type { Match } from "@/lib/matches";

type Results={candidate:string;votes:number}[];
type Ballot={nominees:string[];state:"waiting"|"idle"|"open"|"closed";eligible:string[];voter:string|null;voted:boolean;results:Results};

export function SeasonVotes({season}:{season:string}){
  const {players}=useTeam();
  const [results,setResults]=useState<Results>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    let pending=false;
    async function refresh(){
      if(pending || document.hidden)return;
      pending=true;
      try{
        const response=await fetch("/api/mvp?season="+encodeURIComponent(season),{
          cache:"no-store",signal:controller.signal
        });
        if(!response.ok)throw Error();
        const votes:Results=await response.json();
        if(!controller.signal.aborted){setResults(votes);setError(false);}
      }catch{if(!controller.signal.aborted)setError(true);}
      finally{pending=false;}
    }
    void refresh();
    const timer=window.setInterval(refresh,15000);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[season]);
  const voteBarMaximum=results?.[0]?.votes || 1;
  const roster=new Map(players.map(player=>[player.id,player]));
  return <section className="season-ballots">
    <h2>Votos de MVP · Liga</h2>
    <p>Votos de Liga y puntos asignados en los partidos sin encuesta.</p>
    {error && <p role="status">No se ha podido actualizar el recuento.</p>}
    {results?.length ? <ol>{results.map(({candidate,votes})=>{
      const player=roster.get(candidate);
      const name=player?.name || candidate;
      return <li key={candidate}>
        <span className="vote-avatar">{player?.photo?<img src={player.photo} alt=""/>:name[0]}</span>
        <div className="vote-player"><strong>{name}</strong>
          <span className="vote-track" aria-hidden="true"><i style={{width:Math.min(votes/voteBarMaximum,1)*100+"%"}}/></span>
        </div>
        <span className="vote-total"><b>{votes}</b> {votes===1?"punto":"puntos"}</span>
      </li>;
    })}</ol>:!error && <p role="status">{results?"Todavía no hay votos en votaciones de Liga cerradas.":"Cargando votos…"}</p>}
  </section>;
}

export function Poll({game,admin}:{game:Match;admin:boolean}){
  const {session}=useAuth();
  const {players}=useTeam();
  const [data,set]=useState<Ballot>();
  const [nominations,nominate]=useState<string[]>([]);
  const [candidate,pick]=useState("");
  const [message,tell]=useState("");
  const [version,refresh]=useState(0);
  const [busy,lock]=useState(false);
  useEffect(()=>{
    let live=true;
    const load=()=>fetch("/api/mvp?game="+encodeURIComponent(game.id),{cache:"no-store"})
      .then(r=>r.json()).then(value=>{if(live && value.state)set(value);}).catch(()=>tell("Error al cargar los votos"));
    void load();
    const timer=setInterval(()=>{if(!document.hidden)void load();},15000);
    return ()=>{live=false;clearInterval(timer);};
  },[game.id,version,game,session?.email]);
  async function send(action:string,player=""){
    lock(true);tell("");
    try {
      const r=await fetch("/api/mvp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({game:game.id,action,player,candidates:nominations})});
      if(!r.ok)throw Error();
      if(action==="open")tell("Votación abierta.");
    }catch{tell("No se pudo completar. Comprueba si la votación sigue abierta.");}
    finally{refresh(n=>n+1);lock(false);}
  }
  if(!data)return message?<p role="status">{message}</p>:null;
  if(data.state==="closed"||data.state==="waiting")return null;
  if(!admin && data.state==="idle")return location.search.includes("vista=mvp")?<p>La votación aún no está abierta.</p>:null;
  const sorted=players.slice().sort((a,b)=>(a.number||Infinity)-(b.number||Infinity)||a.name.localeCompare(b.name,"es"));
  const options=(ids:string[])=>sorted.filter(p=>ids.includes(p.id)).map(p=>({value:p.id,label:(p.number?"#"+p.number+" · ":"")+p.name}));
  return <details open className="fixture-report compact-ballot">
    <summary><Trophy/>Votación MVP<ChevronDown/></summary>
    <fieldset className="ballot-body" aria-label="Votación MVP" disabled={busy}>
    {data.state==="idle" && (data.nominees?.length ? <>
      <details className="mvp-nominations"><summary>Proponer candidatos · {nominations.length}/5 <ChevronDown size={16}/></summary>
        {options(data.nominees).map(p=><label key={p.value}><input type="checkbox" checked={nominations.includes(p.value)}
          disabled={!nominations.includes(p.value)&&nominations.length>=5} onChange={e=>nominate(e.target.checked?[...nominations,p.value]:nominations.filter(id=>id!==p.value))}/>{p.label}</label>)}
      </details>
      <button className="club-action" disabled={!nominations.length} onClick={()=>send("open")}>Abrir votación y avisar</button>
    </>:<p>Completa la convocatoria o el acta para proponer candidatos.</p>)}
    {data.state==="open"&&<>
      {data.voted ? <div className="ballot-receipt"><strong><CheckCircle size={16}/>Voto registrado</strong><small>El ganador se publica el martes.</small></div> : <>
      <p>Un voto por jugador convocado. El ganador se publica el martes.</p>
      {data.voter?<div className="club-switch">
        <ProfilePicker hideLabel label="Mi MVP" value={candidate} onChange={pick} options={[{value:"",label:"Elige MVP"},...options(data.eligible)]}/>
        <button disabled={!candidate} onClick={()=>send("vote",candidate)}>Votar</button>
      </div>:session?<p>Tu ficha no figura en la convocatoria de este partido.</p>:
        <Link className="club-action" href={"/iniciar-sesion?mvp="+encodeURIComponent(game.id)}>Inicia sesión para votar</Link>}
      </>}
      {admin&&<>
        <PollLink game={game} kind="mvp"/>
      </>}
    </>}
    {message&&<p role="status">{message}</p>}
    </fieldset>
  </details>;
}
