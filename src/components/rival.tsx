import { ChartColumnIncreasing, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMatches } from "./matches-context";
import { useOfficialCompetition } from "./official-competition";
import { registeredFixtures,tableFromFixtures } from "@/lib/registered-standings";
import type { Match } from "@/lib/matches";

const key=(s:string)=>s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g,"").replace(/^aldapangorafc$/,"aldapangora");
export function Rival({match}:{match:Match}) {
  const {matches}=useMatches();
  const {data}=useOfficialCompetition(match.season);
  const games=data?registeredFixtures(data,matches,match.season).filter(g=>g.date<match.date.slice(0,10)&&g.homeScore!==null&&g.awayScore!==null).sort((a,b)=>a.date.localeCompare(b.date)):[];
  const table=data?tableFromFixtures(data,games):[];
  const previous=matches.filter(g=>g.status==="finished"&&g.date<match.date&&key(g.opponent)===key(match.opponent)).sort((a,b)=>b.date.localeCompare(a.date));
  return <details className="club-box scout">
    <summary><ChartColumnIncreasing/><span>Comparar con {match.opponent}<small>Estadísticas y rendimiento</small></span><ChevronDown/></summary>
    <div className="sheet-fields">{["Aldapan Gora",match.opponent].map(team=>{
      const row=table.find(r=>key(r.team)===key(team));
      const last=games.filter(g=>[g.homeTeam,g.awayTeam].some(t=>key(t)===key(team))).slice(-5).reverse();
      return <div key={team}><h3>{team}</h3>
        {row?.played?<><b>{row.position}º · {row.points} pts</b>
          <p>Por partido<br/>A favor {(row.goalsFor/row.played).toFixed(2)}<br/>En contra {(row.goalsAgainst/row.played).toFixed(2)}</p>
          {last.map(g=>{
            const home=key(g.homeTeam)===key(team);
            const delta=(g.homeScore!-g.awayScore!)*(home?1:-1);
            return <p key={g.jornada}><b>{delta>0?"V":delta<0?"D":"E"} · {home?g.homeScore:g.awayScore}–{home?g.awayScore:g.homeScore}</b><br/>{home?g.awayTeam:g.homeTeam}</p>;
          })}</>:<p>Sin resultados de liga disponibles.</p>}
      </div>;
    })}</div>
    <p>Últimos cinco resultados disponibles, del más reciente al más antiguo. Primero figura el marcador del equipo de cada columna.</p>
    <h3>Enfrentamientos anteriores</h3>
    {previous.length?previous.map(g=><Link className="club-row" key={g.id} href={"/partidos/"+g.id}>{g.season} · {g.competition} · {g.isHome===false?"Visitante":"Local"}<b>{g.isHome===false?g.awayScore:g.homeScore}–{g.isHome===false?g.homeScore:g.awayScore}</b></Link>):<p>Sin cruces registrados.</p>}
  </details>;
}
