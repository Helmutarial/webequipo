"use client";
import {useEffect,useState} from "react";
import {ChevronDown,Trophy} from "lucide-react";
import {getTeamCrest,teamLabel} from "@/lib/team-crests";
import Link from "next/link";
import {useTeam} from "./team-context";
import {createPlayerResolver} from "@/lib/player-stats";

type Entry={id:string;title:string;opponent:string;season:string;date:string;closed:boolean;kind:string;value:string;fixture:string;options:string[];choice?:number;
  counts:{candidate:string;votes:number;assigned:number;choice:number;n:number}[]};
export function ParticipationPanel({tab,manage=true}:{tab:"ballots"|"community"|"surveys";manage?:boolean}){
  const {players}=useTeam(),resolve=createPlayerResolver(players);
  const name=(id:string)=>players.find(p=>p.id===resolve(id))?.name||id;
  const [rows,set]=useState<Entry[]>(),[error,tell]=useState(""),[busy,lock]=useState(false),[version,refresh]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){try{const r=await fetch("/api/participacion?tab="+tab,{cache:"no-store",signal:controller.signal});
      if(!r.ok)throw Error();const v=await r.json();if(!controller.signal.aborted)set(v);}
      catch{if(!controller.signal.aborted)tell("No se pudieron cargar los datos.");}}
    void read();const t=setInterval(read,30000);return ()=>{clearInterval(t);controller.abort();};
  },[tab,version]);
  async function save(body:object){
    lock(true);tell("");try{const r=await fetch("/api/participacion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if(!r.ok)throw Error();refresh(n=>n+1);return true;}catch{tell("No se pudo guardar el cambio.");return false;}finally{lock(false);}
  }
  const labels:Record<string,string>={photo:"Fotografía",prediction:"Pronóstico",mvp:"MVP de la afición",voice:"Opinión"};
  return <section className="participation-panel">
    {tab==="surveys"&&manage&&<form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);
      if(await save({action:"create",title:d.get("title"),options:String(d.get("options")).split("\n").map(v=>v.trim()).filter(Boolean)}))f.reset();}}>
      <h2>Nueva encuesta</h2><label>Pregunta<input required maxLength={200} name="title"/></label>
      <label>Opciones · una por línea<textarea required name="options" rows={3}/></label><button disabled={busy}>Crear encuesta</button></form>}
    {error&&<p role="alert">{error}</p>}
    {!rows?<p>Cargando…</p>:!rows.length?<p>Todavía no hay registros.</p>:rows.map((row,index)=>tab==="ballots"?<BallotCard key={row.id} row={row} initialOpen={index===0} name={name}/>:tab==="community"?<article key={row.id}><strong>{labels[row.kind]} · {row.fixture}</strong>
      {row.kind==="photo"?<img src={row.value} alt="Foto enviada desde la grada"/>:<p>{row.kind==="mvp"?name(row.value):row.value}</p>}
      <button disabled={busy} onClick={()=>{if(confirm("¿Retirar esta aportación?"))void save({action:"remove",id:row.id,kind:row.kind,value:row.value});}}>Retirar</button></article>:
      <article key={row.id}><h3>{row.title}</h3><small>{row.closed?"Finalizada":"Abierta"}</small>
        {row.options.map((o,i)=><div key={i}>{manage||row.closed?<span>{o} · {row.counts.find(c=>c.choice===i)?.n||0} votos</span>:
          <button disabled={busy} aria-pressed={row.choice===i} onClick={()=>save({action:"answer",id:row.id,choice:i})}>{row.choice===i?"✓ ":""}{o}</button>}</div>)}
        {manage&&!row.closed&&<button disabled={busy} onClick={()=>save({action:"close",id:row.id})}>Cerrar encuesta</button>}</article>)}
  </section>;
}

function BallotCard({row,initialOpen,name}:{row:Entry;initialOpen:boolean;name:(id:string)=>string}){
  const [open,setOpen]=useState(initialOpen);
  const crest=getTeamCrest(row.opponent);
  const points=(c:Entry["counts"][number])=>c.assigned+c.votes;
  const max=Math.max(0,...row.counts.map(points));
  const total=row.counts.reduce((sum,c)=>sum+c.votes,0);
  const assigned=row.counts.reduce((sum,c)=>sum+c.assigned,0);
  return <details className="vote-result" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{open && crest?<img src={crest} alt=""/>:<Trophy/>}
      <span><strong>{teamLabel(row.opponent)}</strong>{open&&<small>{new Date(row.date.slice(0,10)+"T12:00:00").toLocaleDateString("es-ES",{day:"numeric",month:"short",year:"numeric"}).toUpperCase()} · {row.season}</small>}</span>
      <small>{row.closed?"Finalizada":"Abierta"}</small><ChevronDown/></summary>
    <ul>{row.counts.map(c=><li key={c.candidate}><div><strong>{row.closed && max>0 && points(c)===max && <Trophy/>}{name(c.candidate)}</strong>
      <span>{c.votes} {c.votes===1?"voto":"votos"}{c.assigned>0 && " · "+c.assigned+" pts."}</span></div>
      <div className="vote-track"><i style={{width:(max?100*points(c)/max:0)+"%"}}/></div></li>)}</ul>
    <footer><small>{total} votos en total{assigned>0 && " · "+assigned+" puntos asignados"}</small><Link href={"/partidos/"+row.id}>Ver partido →</Link></footer>
  </details>;
}
