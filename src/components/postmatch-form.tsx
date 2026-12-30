"use client";
import { useEffect,useState } from "react";
import { useAuth } from "./auth-context";
import { useTeam } from "./team-context";
import { useMatches } from "./matches-context";

type Fixture={id:string;opponent:string;isHome:number;goals:{player:string;relatedPlayer?:string;minute:number}[]};
function post(body:object){return fetch("/api/postmatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});}
export function PostmatchForm(){
  const {session}=useAuth();
  const {players}=useTeam();
  const {refreshMatches}=useMatches();
  const [game,setGame]=useState<Fixture|null>(null);
  const [scored,setScored]=useState("");
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  useEffect(()=>{
    if(!session||!["ADMIN","BOARD"].includes(session.role))return;
    let live=true;
    async function claim(){
      if(document.hidden)return;
      try{const r=await post({action:"claim"});if(r.ok){const value=await r.json();if(live){setGame(value);if(value?.goals?.length)setScored(current=>current||String(value.goals.length));}}}catch{}
    }
    void claim();const timer=setInterval(claim,60000);
    return ()=>{live=false;clearInterval(timer);};
  },[session?.email,session?.role]);
  if(!game)return null;
  const options=players.slice().sort((a,b)=>a.number-b.number).map(p=><option key={p.id} value={p.id}>{p.name}</option>);
  return <form className="club-box postmatch-form" onSubmit={async e=>{
    e.preventDefault();if(busy)return;
    const fields=new FormData(e.currentTarget),ours=Number(scored),theirs=Number(fields.get("against"));
    const goals=Array.from({length:ours},(_,i)=>({player:fields.get("goal"+i),assist:fields.get("assist"+i),minute:Number(fields.get("minute"+i))}));
    setBusy(true);setError("");
    try{const r=await post({action:"save",game:game.id,homeScore:game.isHome?ours:theirs,awayScore:game.isHome?theirs:ours,goals});
      if(!r.ok)throw Error();setGame(null);setScored("");await refreshMatches();}
    catch{setError("No se pudo guardar el acta. Comprueba los datos y vuelve a intentarlo.");}finally{setBusy(false);}
  }}>
    <h2>Acta del partido · {game.opponent}</h2>
    <div className="sheet-fields"><label>Goles del Aldapan<input required type="number" min="0" max="99" value={scored} onChange={e=>setScored(e.target.value)}/></label>
    <label>Goles del rival<input required name="against" type="number" min="0" max="99"/></label></div>
    {Array.from({length:Math.min(99,Math.max(0,Number(scored)||0))},(_,i)=><fieldset key={i}><legend>Gol {i+1}</legend>
      <label>Goleador<select required defaultValue={game.goals[i]?.player||""} name={"goal"+i}><option value="">Elegir jugador</option>{options}<option>Gol en propia puerta</option></select></label>
      <label>Asistencia<select defaultValue={game.goals[i]?.relatedPlayer||""} name={"assist"+i}><option value="">Sin asistencia registrada</option>{options}</select></label>
      <label>Minuto<input type="number" defaultValue={game.goals[i]?.minute||""} name={"minute"+i} min="0" max="120"/></label>
    </fieldset>)}
    {error&&<p role="alert">{error}</p>}
    <button className="club-action" disabled={busy}>Guardar acta</button>
  </form>;
}
