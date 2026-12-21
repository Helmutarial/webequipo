"use client";

import { useMemo, useState } from "react";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import Link from "next/link";
import { squadStats } from "@/lib/squad-stats";
import { Records } from "@/components/records";
import { SeasonVotes } from "@/components/poll";
import { getMatchSeason, getSeasons } from "@/lib/season-utils";

const minimumGames = 4;
const rankingConfig = [
  { key: "goals", label: "Máximo goleador", unit: "goles" },
  { key: "assists", label: "Asistencias", unit: "asis." },
  { key: "contributions", label: "Goles + asistencias", unit: "G+A" },
  { key: "minutes", label: "Más minutos", unit: "min" },
  { key: "appearances", label: "Partidos jugados", unit: "PJ" },
  { key: "starterAppearances", label: "Titularidades", unit: "tit." },
  { key: "mvpCount", label: "MVP", unit: "MVP" },
] as const;

export default function RankingsPage() {
  const { matches } = useMatches();
  const { players } = useTeam();
  const seasons = useMemo(() => getSeasons(matches), [matches]);
  const [selectedSeason, setSelectedSeason] = useState("2026/27");
  const visibleSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const [view,setView] = useState("Podio");
  const [metric,setMetric] = useState(0);
  const [more,setMore] = useState(false);
  const { individuals, pairs, lineup } = useMemo(() => squadStats(matches.filter(m=>getMatchSeason(m)===visibleSeason), players), [matches,players,visibleSeason]);
  const { key, unit } = rankingConfig[metric];
  const rows = individuals.filter(r=>r[key]>0).sort((a,b)=>b[key]-a[key] || b.minutes-a.minutes);
  const goals = Math.max(0,...individuals.map(r=>r.goals));
  const assists = Math.max(0,...individuals.map(r=>r.assists));
  const rank = (value:number) => rows.findIndex(r=>r[key]===value)+1;
  const participating = individuals.filter(r => r.played || r.contributions).sort((a,b) => {
    const rateA = a.played >= minimumGames ? a.wins / a.played : -1;
    const rateB = b.played >= minimumGames ? b.wins / b.played : -1;
    return rateB - rateA || b.played - a.played || b.contributions - a.contributions;
  });
  return <main className="content-page shell rounds-page rankings">
    <div className="page-intro"><div><span className="section-label">Liga · Aldapan Gora</span><h1>Rankings<span>.</span></h1></div>
      <label className="season-selector">Temporada<select value={visibleSeason} onChange={e=>setSelectedSeason(e.target.value)}>
        {seasons.map(season=><option key={season}>{season}</option>)}</select></label></div>
    <div className="club-switch rank-switch">{["Podio","Once ideal","Parejas","Rachas","Votos","Récords"].map(label=>
      <button key={label} aria-pressed={view===label} onClick={()=>setView(label)}>{label}</button>)}</div>
    <section className="club-box">
      {view==="Récords" && <Records season={visibleSeason}/>}
      {view==="Votos" && <SeasonVotes season={visibleSeason}/>}
      {view==="Podio" && <>
        <select aria-label="Clasificación individual" value={metric} onChange={e=>setMetric(Number(e.target.value))}>
          {rankingConfig.map((item,i)=><option value={i} key={item.key}>{item.label}</option>)}
        </select>
        <div className="podium">{rows.slice(0,3).map((r,i)=>
          <Link className={"place place-"+i} key={r.player.id} href={"/equipo/"+r.player.id}>
            <span>{rank(r[key])}º</span>
            {r.player.photo ? <img src={r.player.photo} alt=""/> : <i>{r.player.name[0]}</i>}
            <strong>{r.player.name}</strong><b>{r[key]} {unit}</b>
          </Link>)}</div>
        {!rows.length && <p>Sin registros para esta categoría.</p>}
        {rows.map(r=><Link className="club-row" key={r.player.id} href={"/equipo/"+r.player.id}>
          <span>{rank(r[key])}º · {r.player.name}
          {goals>0 && r.goals===goals && <small>Goleador</small>}
          {assists>0 && r.assists===assists && <small>Asistente</small>}</span><b>{r[key]}</b>
        </Link>)}
      </>}
      {view==="Once ideal" && <>
        <h2>Once ideal · 4-2-3-1</h2>
        {lineup.flat().length===11 ? <div className="ideal-pitch">{lineup.map((line,i)=><div key={i}>
          {line.map(r=><Link href={"/equipo/"+r.player.id} key={r.player.id}>
            {r.player.photo ? <img src={r.player.photo} alt=""/> : <i>{r.player.name[0]}</i>}
            <strong>{r.player.name}</strong>
          </Link>)}</div>)}</div> : <p>Faltan jugadores con minutos en alguna posición para completar el once.</p>}
        <p>Selección orientativa por posición. Un punto por cada 90 minutos, gol o asistencia y dos por MVP. Los minutos desempatan.</p>
      </>}
      {view==="Parejas" && <>
        <h2>Minutos juntos</h2><p>Solo cuenta el tiempo que coincidieron sobre el campo.</p>
        {!pairs.length && <p>Sin minutos compartidos registrados.</p>}
        {pairs.slice(0,more ? pairs.length : 10).map((pair,i)=><div className="club-row" key={i}>
          <span>{pair.names}<small>{pair.games} PJ</small></span><b>{pair.minutes}′</b></div>)}
        {pairs.length>10 && <button className="club-action" onClick={()=>setMore(!more)}>{more?"Ver menos":"Ver todas las parejas"}</button>}
      </>}
      {view==="Rachas" && <>
        <h2>Victorias y aportaciones</h2>
        <p>El porcentaje de victorias se muestra a partir de {minimumGames} partidos de Liga con minutos.</p>
        <p>Goles y asistencias en victorias o empates / total de la temporada en Liga.</p>
        <div className="run-line"><span>Jugador</span><span>Victorias</span><span>Goles</span><span>Asist.</span></div>
        {!participating.length && <p>Sin participaciones registradas.</p>}
        {participating.map(r=><Link className="run-line" href={"/equipo/"+r.player.id} key={r.player.id}>
          <strong>{r.player.name}</strong>
          <span>{r.played >= minimumGames ? `${Math.round(100*r.wins/r.played)}% · ${r.wins}/${r.played}` : `${r.played} PJ`}</span>
          <span>{r.goals ? `${r.goalsWithPoints}/${r.goals}` : "—"}</span>
          <span>{r.assists ? `${r.assistsWithPoints}/${r.assists}` : "—"}</span></Link>)}
      </>}
    </section>
  </main>;
}

