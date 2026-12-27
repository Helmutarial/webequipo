import { RivalLink } from "@/components/rival-link";
import { ChartColumnIncreasing, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMatches } from "./matches-context";
import { useOfficialCompetition } from "./official-competition";
import { registeredFixtures, tableFromFixtures } from "@/lib/registered-standings";
import { getTeamCrest } from "@/lib/team-crests";
import type { Match } from "@/lib/matches";
import type { OfficialMatch } from "@/lib/madrid-competition";

const key=(s:string)=>s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g,"").replace(/^aldapangorafc$/,"aldapangora");
const names:Record<string,string> = {
  acdmcam:"A.C.D.M. C.A.M.", atleticojabalis:"Atlético Jabalís", aulacf:"Aula C.F.",
  asociacionalacran1997:"Alacrán 1997", avilafc:"Ávila FC", bostonturradores:"Boston Turradores",
  eftejar:"E. F. Tejar", escueladehortaleza:"Escuela de Hortaleza", estrellacojafc:"Estrella Coja FC",
  makakosfc:"Makakos FC", tatofc:"Tato F.C."
};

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

export function Rival({match}:{match:Match}) {
  const {matches}=useMatches();
  const {data,loading}=useOfficialCompetition(match.season);
  const games=data?registeredFixtures(data,matches,match.season).filter(g=>g.date<match.date.slice(0,10)&&g.homeScore!==null&&g.awayScore!==null):[];
  const table=data?tableFromFixtures(data,games):[];
  const teams=["Aldapan Gora",match.opponent];
  const rows=teams.map(team=>table.find(r=>key(r.team)===key(team)));
  const rounds=table.length%2 ? table.length : table.length-1;
  const firstLeg=games.filter(g=>g.jornada<=rounds).sort((a,b)=>a.jornada-b.jornada);
  const [ours,theirs]=teams.map(t=>results(firstLeg,t));
  const teamNames=new Map([...firstLeg.flatMap(g=>[g.homeTeam,g.awayTeam]),...table.map(t=>t.team)].map(t=>[key(t),t]));
  const opponents=[...teamNames.keys()]
    .filter(id=>!teams.some(t=>key(t)===id))
    .sort((a,b)=>Number(ours.has(b))+Number(theirs.has(b))-Number(ours.has(a))-Number(theirs.has(a)));
  const previous=matches.filter(g=>g.status==="finished"&&g.date<match.date&&key(g.opponent)===key(match.opponent)).sort((a,b)=>b.date.localeCompare(a.date));
  const metrics=["Posición","Puntos","Goles a favor / partido","Goles en contra / partido"];
  const values=rows.map(r=>r && [r.played?r.position+".º":"—",r.points,...[r.goalsFor,r.goalsAgainst].map(n=>r.played?(n/r.played).toFixed(2).replace(".",","):"—")]);
  const badge=(score?:string)=><b data-score={score?.[0]}>{score??"—"}</b>;
  return <details className="club-box scout">
    <summary><ChartColumnIncreasing/><span>Comparar con {match.opponent}<small>Estadísticas y rendimiento</small></span><ChevronDown/></summary>
    <div className="duel">
      <div className="duel-teams">{teams.map(t=><strong key={t}><RivalLink team={t}>{getTeamCrest(t)&&<img src={getTeamCrest(t)!} alt=""/>}{names[key(t)]??t}</RivalLink></strong>)}</div>
      {loading?<p>Cargando resultados…</p>:!table.length?<p>Sin datos de liga disponibles.</p>:<>
        {metrics.map((label,i)=><div className="duel-row" key={label}><strong>{values[0]?.[i]??"—"}</strong>{label}<strong>{values[1]?.[i]??"—"}</strong></div>)}
        <h3>Enfrentamientos en la primera vuelta</h3>
        <div className="duel-row"><span>ALG</span>Rival<span>{key(match.opponent).slice(0,3).toUpperCase()}</span></div>
        {opponents.map(id=><div className="duel-row" key={id}>{badge(ours.get(id))}<span>{names[id]??teamNames.get(id)}</span>{badge(theirs.get(id))}</div>)}
        <small>V Victoria · E Empate · D Derrota</small>
      </>}
      <footer><strong>Enfrentamientos anteriores</strong>{!previous.length&&<span>Sin cruces registrados</span>}</footer>
      {previous.map(g=><Link className="club-row" key={g.id} href={"/partidos/"+g.id}>{g.season} · {g.competition} · {g.isHome===false?"Visitante":"Local"}<b>{g.isHome===false?g.awayScore:g.homeScore}–{g.isHome===false?g.homeScore:g.awayScore}</b></Link>)}
    </div>
  </details>;
}
