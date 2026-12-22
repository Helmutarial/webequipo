"use client";

import { useMemo, useState } from "react";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import Link from "next/link";
import { squadStats } from "@/lib/squad-stats";
import { Records } from "@/components/records";
import { SeasonVotes } from "@/components/poll";
import { getMatchSeason, getSeasons } from "@/lib/season-utils";

import { ProfilePicker } from "@/components/profile-picker";
import { Laurel } from "@/components/laurel";
import { Volleyball, Footprints, Clock, Trophy, Users, Goal, ShieldCheck } from "lucide-react";

const minimumGames = 4;
const rankingConfig = [
  ["goals","Máximo goleador","Goles","gol","goles",Volleyball],
  ["assists","Máximo asistente","Asistencias","asist.","asist.",Footprints],
  ["contributions","Goles + asistencias","G+A","G+A","G+A",Goal],
  ["minutes","Minutos disputados","Minutos","min","min",Clock],
  ["starterAppearances","Partidos como titular","Titularidades","partido","partidos",Users],
  ["mvpCount","MVP de la jornada","MVP","MVP","MVP",Trophy],
  ["goals","Goles por 90 minutos","Goles/90","/90","/90",Volleyball,true],
  ["assists","Asistencias por 90 minutos","Asist./90","/90","/90",Footprints,true],
  ["contributions","Goles + asistencias por 90 minutos","G+A/90","/90","/90",Goal,true],
  ["cleanSheets","Porterías a cero","A cero","partido","partidos",ShieldCheck],
  ["conceded","Menos goles encajados por 90 minutos","GC/90","/90","/90",ShieldCheck,true],
] as const;

export default function RankingsPage() {
  const { matches } = useMatches();
  const { players } = useTeam();
  const seasons = useMemo(() => getSeasons(matches.filter(m=>m.competition.startsWith("Liga"))), [matches]);
  const [selectedSeason, setSelectedSeason] = useState("2026/27");
  const visibleSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const [view,setView] = useState("Líderes");
  const [metric,setMetric] = useState(0);
  const [more,setMore] = useState(false);
  const { individuals, pairs, lineup } = useMemo(() => squadStats(matches.filter(m=>getMatchSeason(m)===visibleSeason), players), [matches,players,visibleSeason]);
  const [key,,heading,singular,plural,Icon,per90] = rankingConfig[metric];
  const keepers = key==="cleanSheets" || key==="conceded";
  const rows = individuals.filter(r=>keepers ? r.keeperGames>0 : r[key]>0 && (!per90 || r.minutes>0))
    .map(r=>({...r, value:per90 ? Number((90*r[key]/(keepers?r.keeperMinutes:r.minutes)).toFixed(2)) : r[key]}))
    .sort((a,b)=>(key==="conceded"?a.value-b.value:b.value-a.value) || (keepers?b.keeperMinutes-a.keeperMinutes:b.minutes-a.minutes) || a.player.name.localeCompare(b.player.name,"es"));
  const rank = (value:number) => rows.findIndex(r=>r.value===value)+1;
  const format = (value:number) => per90 ? value.toFixed(2).replace(".",",") : String(value);
  const participating = individuals.filter(r => r.played || r.contributions).sort((a,b) => {
    const rateA = a.played >= minimumGames ? a.wins / a.played : -1;
    const rateB = b.played >= minimumGames ? b.wins / b.played : -1;
    return rateB - rateA || b.played - a.played || b.contributions - a.contributions;
  });
  return <main className="content-page shell rounds-page rankings">
    <div className="page-intro"><div><span className="section-label">COMPETICIÓN OFICIAL</span><h1>Rankings<span>.</span></h1></div>
      <ProfilePicker filter label="Temporada" value={visibleSeason} onChange={setSelectedSeason}
        options={seasons.map(value=>({value,label:value}))}/></div>
    <div className="club-switch rank-switch">{["Líderes","XI Ideal","MVP","Rachas","Sociedades","Récords"].map(label=>
      <button key={label} aria-pressed={view===label} onClick={()=>setView(label)}>{label}</button>)}</div>
    <section className="club-box">
      {view==="Récords" && <Records season={visibleSeason}/>}
      {view==="MVP" && <SeasonVotes season={visibleSeason}/>}
      {view==="Líderes" && <>
        <ProfilePicker label="Clasificación individual" icon={<Icon size={18}/>} value={String(metric)}
          options={rankingConfig.map(([,label],i)=>({label,value:String(i)}))} onChange={v=>setMetric(Number(v))}/>
        {keepers && <p>Solo cuentan los partidos completos en portería. Se excluyen los encuentros con relevo de portero.</p>}
        {!rows.length ? <p>Sin registros para esta categoría.</p> : <>
          <div className="leaders">{rows.filter(r=>key!=="cleanSheets" || r.value>0).slice(0,3).map(({player,value})=>
            <Link data-rank={rank(value)} key={player.id} href={"/equipo/"+player.id}>
              <span>{rank(value)===1 && <Laurel/>}{rank(value)}.º</span>
              {player.photo ? <img src={player.photo} alt=""/> : <i>{player.name[0]}</i>}
              <strong>{player.name}</strong><b>{format(value)} {value===1 ? singular : plural}</b>
            </Link>)}</div>
          <div className="leader-list">
            <h2>Clasificación</h2>
            <div><span>Pos.</span><span>Jugador</span><span>{heading}</span></div>
            {rows.map(({player,value,keeperGames,conceded})=><Link key={player.id} href={"/equipo/"+player.id} data-rank={rank(value)}>
              <b>{rank(value)}.º</b>
              <span>{player.photo ? <img src={player.photo} alt=""/> : <i>{player.name[0]}</i>}<span>{player.name}{keepers && <small>{conceded} GC · {keeperGames} PJ</small>}</span></span>
              <b>{format(value)}</b>
            </Link>)}
          </div>
        </>}
      </>}
      {view==="XI Ideal" && <>
        <h2>Once ideal · 4-2-3-1</h2>
        {lineup.flat().length===11 ? <div className="ideal-pitch">{lineup.map((line,i)=><div key={i}>
          {line.map(r=><Link href={"/equipo/"+r.player.id} key={r.player.id}>
            {r.player.photo ? <img src={r.player.photo} alt=""/> : <i>{r.player.name[0]}</i>}
            <strong>{r.player.name}</strong>
          </Link>)}</div>)}</div> : <p>Faltan jugadores con minutos en alguna posición para completar el once.</p>}
        <p>Selección orientativa por posición. Un punto por cada 90 minutos, gol o asistencia y dos por MVP. Los minutos desempatan.</p>
      </>}
      {view==="Sociedades" && <>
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

