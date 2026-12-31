"use client";

import {ProfilePicker} from "./profile-picker";
import {useState} from "react";
import {ArrowLeft,ArrowRight} from "lucide-react";
import {useAuth} from "./auth-context";
import {useEntryState} from "./return-link";
import type {Player} from "@/lib/team";
import type {squadStats} from "@/lib/squad-stats";
import "./partnerships.css";

type Partner={player:Player; minutes:number; games:number};
const shortName=(p:Player)=>p.name.replace(/^Juan Baroffi$/i,"Baroffi");
function Portrait({player}:{player:Player}){
  const [failed,setFailed]=useState("");
  return <span className="pair-photo">
    {player.photo&&failed!==player.photo?<img alt="" src={player.photo} onError={()=>setFailed(player.photo)}/>:player.name[0]}
  </span>;
}

function Connections({center,rows,choose}:{center:Player;rows:Partner[];choose:(id:string)=>void}){
  const points = rows.map((_, i) => {
    const angle = 2 * Math.PI * i / rows.length;
    return [50 + 36 * Math.sin(angle), 50 - 36 * Math.cos(angle)];
  });
  const range=rows[0].minutes-rows[rows.length-1].minutes;
  return <div className="pair-wheel" data-dense={rows.length>6}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {[14,23,32,41].map(r=><circle key={r} cx="50" cy="50" r={r} stroke="#ffffff0b" fill="none" strokeWidth=".2"/>)}
      {points.map(([x,y],i)=>{
        const weight=range?(rows[i].minutes-rows[rows.length-1].minutes)/range:1;
        return <line key={i} x1={50} y1={50} x2={x} y2={y} stroke="#f5d28a" strokeOpacity={.45+.50*weight} strokeWidth={1+1.25*weight} vectorEffect="non-scaling-stroke" strokeLinecap="round"/>;
      })}
    </svg>
    <div className="pair-center"><Portrait player={center}/><strong>{shortName(center)}</strong></div>
    {rows.map(({player,minutes,games},i)=><button key={player.id} style={{left:points[i][0]+"%",top:points[i][1]+"%"}}
      onClick={()=>choose(player.id)} aria-label={"Ver conexiones de "+player.name+", "+minutes+" minutos en "+games+" partidos"}>
      <Portrait player={player}/>
      <span className="pair-caption" data-above={points[i][1]<49.9}>
        <strong>{shortName(player)}</strong><small><b>{minutes}′</b> · {games} PJ</small>
      </span>
    </button>)}
  </div>;
}

export function Partnerships({players,pairs,season}:{players:Player[];pairs:ReturnType<typeof squadStats>["pairs"];season:string}){
  const {session}=useAuth();
  const [selected,setSelected]=useEntryState("partner","");
  const [limit,setLimit]=useEntryState("partnerLimit",6);
  const [page,setPage]=useState(0);
  const participants=new Set(pairs.flatMap(p=>p.ids));
  const options=players.filter(p=>participants.has(p.id)).sort((a,b)=>(a.number || Infinity)-(b.number || Infinity) || a.name.localeCompare(b.name,"es"));
  const byId=new Map(options.map(p=>[p.id,p]));
  const center=byId.get(selected)||byId.get(session?.playerId||"")||byId.get(pairs[0]?.ids[0])||options[0];
  const connections:Partner[]=pairs.flatMap(({ids,minutes,games})=>{
    if(!center||!ids.includes(center.id))return [];
    const player=byId.get(ids[0]===center.id?ids[1]:ids[0]);
    return player?[{player,minutes,games}]:[];
  });
  const first=connections[0];
  const size=limit||6;
  const pages=limit?1:Math.ceil(connections.length/size);
  const current=Math.min(page,pages-1);
  function choose(id:string){setSelected(id);setPage(0)}
  return <div className="partners">
    <h2>Minutos compartidos</h2>
    <p>Descubre con quién coincide cada jugador sobre el campo.</p>
    {!first?<p>Sin minutos compartidos registrados en {season}.</p>:<>
      <ProfilePicker label="Seleccionar jugador" value={center.id} icon={<Portrait player={center}/>} onChange={choose}
        options={options.map(p=>({value:p.id,label:(p.number ? "#"+p.number+" · " : "")+p.name}))}/>
      <header><h3>Conexiones de {shortName(center)}</h3>
        <div className="pair-limit">
          <ProfilePicker hideLabel label="Número de compañeros" value={String(limit)}
            options={[{value:"6",label:"Top 6"},{value:"8",label:"Top 8"},{value:"0",label:"Todos"}]}
            onChange={value=>{setLimit(Number(value));setPage(0)}}/>
        </div>
      </header>
      <Connections center={center} rows={connections.slice(current*size,(current+1)*size)} choose={choose}/>
      {pages>1&&<nav aria-label="Grupos de compañeros">
        <button disabled={!current} aria-label="Grupo anterior" onClick={()=>setPage(current-1)}><ArrowLeft/></button>
        <span aria-live="polite">{current*size+1}–{Math.min((current+1)*size,connections.length)} de {connections.length}</span>
        <button disabled={current===pages-1} aria-label="Grupo siguiente" onClick={()=>setPage(current+1)}><ArrowRight/></button>
      </nav>}
      <div className="pair-key"><span>Menos minutos</span><span>Más minutos</span></div>
      <p className="pair-note">Solo se contabiliza el tiempo que coinciden en el campo.</p>
      <div className="pair-best">
        <div><Portrait player={center}/><Portrait player={first.player}/></div>
        <div><small>Mayor conexión</small><strong>{first.player.name}</strong>{first.minutes} min · {first.games} {first.games===1?"partido":"partidos"}</div>
      </div>
      <details key={center.id}>
        <summary>Ver todos los compañeros <ArrowRight/></summary>
        <p>Explora todas las sociedades y sus minutos compartidos.</p>
        {connections.map(({player,minutes,games})=><button key={player.id} onClick={e=>{
          const root=e.currentTarget.closest(".partners");
          choose(player.id);
          root?.scrollIntoView({block:"start"});
        }}><Portrait player={player}/><strong>{player.name}</strong><span>{minutes}′</span><small>{games} PJ</small></button>)}
      </details>
    </>}
  </div>;
}
