import { ChartColumnIncreasing, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMatches } from "./matches-context";
import { useOfficialCompetition } from "./official-competition";
import { registeredFixtures, tableFromFixtures } from "@/lib/registered-standings";
import { getTeamCrest, teamKey, teamLabel } from "@/lib/team-crests";

import type { OfficialMatch } from "@/lib/madrid-competition";

const key=teamKey;

function compactVenue(venue:string) {
  return venue.replace(/^Fútbol 11 (C-\d+)\s*·?\s*CDM Luis Aragonés$/i,"Luis Aragonés $1");
}
function results(games:OfficialMatch[],team:string) {
  const scores=new Map<string,string>();
  for(const g of games){
    const home=key(g.homeTeam)===key(team);
    if(!home && key(g.awayTeam)!==key(team)) continue;
    const [gf,gc]=home?[g.homeScore,g.awayScore]:[g.awayScore,g.homeScore];
    if(gf===null || gc===null) continue;
    scores.set(key(home?g.awayTeam:g.homeTeam),(gf>gc?"V":gf<gc?"D":"E")+" "+gf+"–"+gc);
  }
  return scores;
}

export function Rival({opponent,season,before}:{opponent:string;season:string;before?:string}) {
  const {matches}=useMatches();
  const {data,loading}=useOfficialCompetition(season);
  const games=data?registeredFixtures(data,matches,season).filter(g=>(!before || g.date<before.slice(0,10))&&g.homeScore!==null&&g.awayScore!==null):[];
  const table=data?tableFromFixtures(data,games):[];
  const teams=["Aldapan Gora",opponent];
  const rows=teams.map(team=>table.find(r=>key(r.team)===key(team)));
  const rounds=table.length%2 ? table.length : table.length-1;
  const firstLeg=games.filter(g=>g.jornada<=rounds).sort((a,b)=>a.jornada-b.jornada);
  const [ours,theirs]=teams.map(t=>results(firstLeg,t));
  const teamNames=new Map([...firstLeg.flatMap(g=>[g.homeTeam,g.awayTeam]),...table.map(t=>t.team)].map(t=>[key(t),t]));
  const opponents=[...teamNames.keys()]
    .filter(id=>!teams.some(t=>key(t)===id))
    .sort((a,b)=>Number(ours.has(b))+Number(theirs.has(b))-Number(ours.has(a))-Number(theirs.has(a)));
  const previous=matches.filter(g=>g.season===season&&g.status==="finished"&&g.homeScore!=null&&g.awayScore!=null&&(!before || g.date<before)&&key(g.opponent)===key(opponent)).sort((a,b)=>b.date.localeCompare(a.date));
  const metrics=["Posición","Puntos","Goles a favor / partido","Goles en contra / partido"];
  const values=rows.map(r=>r && [r.played?r.position+".º":"—",r.points,...[r.goalsFor,r.goalsAgainst].map(n=>r.played?(n/r.played).toFixed(2).replace(".",","):"—")]);
  const badge=(score?:string)=><b data-score={score?.[0]}>{score??"—"}</b>;
  return <details className="club-box scout" open={before ? undefined : true}>
    <summary><ChartColumnIncreasing/><span>{before ? "Comparar con "+teamLabel(opponent) : "Información del rival"}<small>Estadísticas y rendimiento</small></span><ChevronDown/></summary>
    <div className="duel">
      <div className="duel-teams">{teams.map(t=><strong key={t}>{getTeamCrest(t)&&<img src={getTeamCrest(t)!} alt=""/>}{teamLabel(t)}</strong>)}</div>
      {loading?<p>Cargando resultados…</p>:!table.length?<p>Sin datos de liga disponibles.</p>:<>
        {metrics.map((label,i)=><div className="duel-row" key={label}><strong>{values[0]?.[i]??"—"}</strong>{label}<strong>{values[1]?.[i]??"—"}</strong></div>)}
        <h3>Enfrentamientos en la primera vuelta</h3>
        <div className="duel-row"><span>ALG</span>Rival<span>{key(opponent).slice(0,3).toUpperCase()}</span></div>
        {opponents.map(id=><div className="duel-row" key={id}>{badge(ours.get(id))}<span>{teamLabel(teamNames.get(id)!)}</span>{badge(theirs.get(id))}</div>)}
        <small>V Victoria · E Empate · D Derrota</small>
      </>}
      <h3 className="duel-history-title">Enfrentamientos anteriores</h3>
      {!previous.length && <p className="duel-empty">Sin cruces registrados</p>}
      {previous.map(g=><Link className="duel-history-row" key={g.id} href={"/partidos/"+g.id}>
        <span>{g.date.slice(2,10).split("-").reverse().join("/")} · {g.competition.replace(/^Liga · Jornada\s*0*(\d+)/i,"J$1")}{g.venue && g.venue!=="Campo por confirmar" && " · "+compactVenue(g.venue)} · {g.isHome===false?"Visitante":"Local"}</span>
        <b>{g.isHome===false?g.awayScore:g.homeScore}–{g.isHome===false?g.homeScore:g.awayScore}</b>
      </Link>)}
    </div>
  </details>;
}
