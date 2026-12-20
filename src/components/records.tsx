import { useState } from "react";
import Link from "next/link";
import { useMatches } from "./matches-context";
import { useTeam } from "./team-context";
import { calculatePlayerStats } from "@/lib/player-stats";

export function Records({season}:{season:string}){
  const [all,setAll]=useState(true);
  const {matches}=useMatches();
  const {players}=useTeam();
  const games=matches.filter(m=>m.competition.startsWith("Liga")&&m.status==="finished"&&m.homeScore!==null&&m.awayScore!==null&&(all||m.season===season)).sort((a,b)=>a.date.localeCompare(b.date));
  const stats=calculatePlayerStats(games,players);
  let streak=0,best=0,margin=0,win:typeof games[number]|undefined;
  for(const g of games){
    const diff=(g.homeScore!-g.awayScore!)*(g.isHome===false?-1:1);
    streak=diff>0?streak+1:0;
    best=Math.max(streak,best);
    if(diff>margin){win=g;margin=diff;}
  }
  return <>
    <div className="club-switch"><button aria-pressed={all} onClick={()=>setAll(true)}>Histórico</button>
      <button aria-pressed={!all} onClick={()=>setAll(false)}>{season}</button></div>
    <h2>Récords de liga</h2>
    <p>{games.length} partidos con resultado · {games.filter(g=>g.starters.length).length} con titulares registrados. Solo cuentan los datos disponibles.</p>
    {win&&<Link className="club-row" href={"/partidos/"+win.id}><span>Mayor goleada<br/>{win.opponent} · {win.season}</span>
      <b>{win.isHome===false?win.awayScore:win.homeScore}–{win.isHome===false?win.homeScore:win.awayScore}</b></Link>}
    <div className="club-row">Victorias seguidas<b>{best}</b></div>
    {([["goals","Goles"],["appearances","Partidos"],["assists","Asistencias"],["minutes","Minutos"],["mvpCount","MVP"]] as const).map(([field,label])=>{
      const sorted=players.filter(p=>stats.get(p.id)![field]>0).sort((a,b)=>stats.get(b.id)![field]-stats.get(a.id)![field]);
      return <details className="record" key={field}><summary>{label} · {sorted.length?sorted.filter(p=>stats.get(p.id)![field]===stats.get(sorted[0].id)![field]).map(p=>p.name).join(", ")+" ("+stats.get(sorted[0].id)![field]+")":"Sin datos"}</summary>
        {sorted.map(p=><Link key={p.id} className="club-row" href={"/equipo/"+p.id}>{p.name}<b>{stats.get(p.id)![field]}</b></Link>)}</details>;
    })}
  </>;
}
