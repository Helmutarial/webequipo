"use client";
import {useParams} from "next/navigation";
import {Rival} from "@/components/rival";
import {ReturnLink} from "@/components/return-link";
import {useMatches} from "@/components/matches-context";
import {useOfficialCompetition} from "@/components/official-competition";
import {registeredFixtures} from "@/lib/registered-standings";
import {teamKey,teamLabel} from "@/lib/team-crests";

export default function History(){
  const {equipo}=useParams<{equipo:string}>();
  const team=decodeURIComponent(equipo);
  const {matches,loading}=useMatches();
  const season="2026/27";
  const {data,loading:syncing}=useOfficialCompetition(season);
  const games=data ? registeredFixtures(data,matches,season).filter(g=>[g.homeTeam,g.awayTeam].some(t=>teamKey(t)===teamKey(team)) && g.homeScore!=null && g.awayScore!=null) : [];
  const local=matches.filter(m=>m.season===season && teamKey(m.opponent)===teamKey(team) && m.status==="finished" && m.homeScore!=null && m.awayScore!=null);
  for(const m of local) {
    const date=m.date.slice(0,10);
    if(!games.some(g=>g.date===date && [g.homeTeam,g.awayTeam].some(t=>teamKey(t)==="ALDAPANGORAFC"))) {
      games.push({date,homeTeam:m.isHome===false?m.opponent:"Aldapan Gora",awayTeam:m.isHome===false?"Aldapan Gora":m.opponent,homeScore:m.homeScore,awayScore:m.awayScore} as typeof games[number]);
    }
  }
  return <main className="shell content-page squad-page"><ReturnLink fallback="/jornadas" caption="Competición"/>
    <header className="page-intro"><span className="section-label">Temporada {season}</span><h1>{teamLabel(team)}<span>.</span></h1></header>
    <div className="fixture-page"><Rival opponent={team} season={season}/></div>
    <section className="club-box"><h2>Partidos jugados</h2>{loading||syncing?<p>Cargando partidos…</p>:games.length?games.sort((a,b)=>b.date.localeCompare(a.date)).map(g=><div className="club-row" key={[g.date,g.homeTeam,g.awayTeam].join("/")}><span><small>{new Date(g.date+"T12:00:00").toLocaleDateString("es-ES")}</small><br/>{teamLabel(g.homeTeam)} · {teamLabel(g.awayTeam)}</span><b>{g.homeScore} – {g.awayScore}</b></div>):<p>Sin partidos registrados en esta temporada.</p>}</section></main>;
}
