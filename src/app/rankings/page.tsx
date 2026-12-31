"use client";
import {useEntryState} from "@/components/return-link";

import { useMemo, useRef } from "react";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import Link from "next/link";
import { MIN_PER_90_MATCHES } from "@/lib/player-stats";
import { squadStats } from "@/lib/squad-stats";
import { Records } from "@/components/records";
import { SeasonVotes } from "@/components/poll";
import { getMatchSeason, getSeasons } from "@/lib/season-utils";

import { SeasonIntro } from "@/components/season-nav";
import { Partnerships } from "@/components/partnerships";
import { StartingEleven } from "@/components/starting-eleven";
import { Laurel } from "@/components/laurel";
import { Check, ChevronDown, ListFilter, Volleyball, Footprints, Clock, Trophy, Users, Goal, ShieldCheck } from "lucide-react";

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
  ["conceded","Goles en contra por cada 90 minutos","GC/90","/90","/90",ShieldCheck,true],
] as const;

const metricGroups = [
  {title:"Ataque", indices:[0,1,2]},
  {title:"Participación", indices:[3,4,5]},
  {title:"Rendimiento por cada 90 min", indices:[6,7,8,10]},
  {title:"Portería", indices:[9]},
];

function MetricPicker({metric,select}:{metric:number;select:(index:number)=>void}) {
  const panel = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (!panel.current) return;
    panel.current.open = false;
    panel.current.querySelector("summary")?.focus();
  };
  const choice = rankingConfig[metric];
  const Icon = choice?.[5] ?? ListFilter;
  return <details ref={panel} className="metric-picker" onKeyDown={e=>{if(e.key==="Escape") close()}}>
    <summary><Icon/>{choice?.[1].replace(/ por (cada )?90 minutos$/, " / 90 min") ?? "Elegir estadística"}<ChevronDown/></summary>
    <div className="metric-options">
      {metricGroups.map(group=><fieldset key={group.title}><legend>{group.title}</legend>
        <div>{group.indices.map(index=><button type="button" key={index} aria-pressed={metric===index}
          onClick={()=>{select(index);close()}}>
          {rankingConfig[index][1].replace(/ por (cada )?90 minutos$/,"")}{metric===index && <Check aria-hidden/>}
        </button>)}</div>
      </fieldset>)}
    </div>
  </details>;
}

export default function RankingsPage() {
  const { matches } = useMatches();
  const { players } = useTeam();
  const seasons = useMemo(() => getSeasons(matches.filter(m=>m.competition.startsWith("Liga"))), [matches]);
  const [selectedSeason, setSelectedSeason] = useEntryState("selectedSeason","2026/27");
  const visibleSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const [savedView,setView] = useEntryState("view","Líderes");
  const view = savedView==="Rachas" ? "Impacto" : savedView;
  const [metric,setMetric] = useEntryState("leaderMetric",-1);
  const { individuals, pairs, lineup } = useMemo(() => squadStats(matches.filter(m=>getMatchSeason(m)===visibleSeason), players), [matches,players,visibleSeason]);
  const [key,,heading,singular,plural,,per90] = rankingConfig[metric] ?? rankingConfig[0];
  const defensive = key==="cleanSheets" || key==="conceded";
  const rows = individuals.filter(r=>(!per90 || r.appearances >= MIN_PER_90_MATCHES) && (defensive ? r.defensiveMinutes>0 : r[key]>0 && (!per90 || r.minutes>0)))
    .map(r=>({...r, value:per90 ? Number((90*r[key]/(defensive?r.defensiveMinutes:r.minutes)).toFixed(2)) : r[key]}))
    .sort((a,b)=>(key==="conceded"?a.value-b.value:b.value-a.value) || (defensive?b.defensiveMinutes-a.defensiveMinutes:b.minutes-a.minutes) || a.player.name.localeCompare(b.player.name,"es"));
  const rank = (value:number) => rows.findIndex(r=>r.value===value)+1;
  const format = (value:number) => per90 ? value.toFixed(2).replace(".",",") : String(value);
  const leagueGames = matches.filter(m => getMatchSeason(m) === visibleSeason && m.status === "finished" && m.competition.startsWith("Liga"));
  const minimumGames = Math.max(1, Math.ceil(leagueGames.length / 2));
  const participating = individuals.filter(r => r.played || r.contributions).sort((a,b) => {
    const rateA = a.played >= minimumGames ? a.wins / a.played : -1;
    const rateB = b.played >= minimumGames ? b.wins / b.played : -1;
    return rateB - rateA || b.played - a.played || b.contributions - a.contributions;
  });
  return <main className="content-page shell rounds-page league-page rankings">
    <SeasonIntro title="Rankings" season={visibleSeason} seasons={seasons} onChange={setSelectedSeason}
      description="Detrás de cada número hay esfuerzo, talento y compromiso. Descubre quiénes marcan la diferencia y las actuaciones destacadas." />
    <div className="club-switch rank-switch">{["Líderes","XI Ideal","MVP","Impacto","Sociedades","Récords"].map(label=>
      <button key={label} aria-pressed={view===label} onClick={()=>setView(label)}>{label}</button>)}</div>
    <section className={view==="XI Ideal"?"club-box xi-card":view==="Récords"?"club-box records-card":"club-box"}>
      {view==="Récords" && <Records season={visibleSeason}/>}
      {view==="MVP" && <SeasonVotes key={visibleSeason} season={visibleSeason}/>}
      {view==="Líderes" && <>
        <MetricPicker metric={metric} select={setMetric}/>
        {rankingConfig[metric] && <>
        {key==="cleanSheets" && <p>Al menos 60 minutos en el campo sin recibir goles.</p>}
        {!rows.length ? <p>Sin registros para esta categoría.</p> : <>
          <div className="leaders">{rows.filter(r=>key!=="cleanSheets" || r.value>0).slice(0,3).map(({player,value})=>
            <Link data-rank={rank(value)} key={player.id} href={"/equipo/"+player.id}>
              <span>{rank(value)===1 && <Laurel/>}{rank(value)}.º</span>
              {player.photo ? <img src={player.photo} alt=""/> : <i>{player.name[0]}</i>}
              <strong>{player.name}</strong><b>{format(value)}{per90 ? "" : " " + (value === 1 ? singular : plural)}</b>
            </Link>)}</div>
          <div className="leader-list">
            <h2>Clasificación</h2>
            <div><span>Pos.</span><span>Jugador</span><span>{heading}</span></div>
            {rows.map(({player,value,defensiveMinutes,conceded})=><Link key={player.id} href={"/equipo/"+player.id} data-rank={rank(value)}>
              <b>{rank(value)}.º</b>
              <span>{player.photo ? <img src={player.photo} alt=""/> : <i>{player.name[0]}</i>}<span>{player.name}{defensive && <small>{conceded} GC · {defensiveMinutes} min</small>}</span></span>
              <b>{format(value)}</b>
            </Link>)}
          </div>
        </>}
        </>}
      </>}
      {view==="XI Ideal" && (lineup.flat().some(Boolean)
        ? <StartingEleven rows={lineup.map(row=>row.map(r=>r?.player ?? null))} season={visibleSeason}/>
        : <p>Faltan jugadores con minutos en alguna posición para completar el once.</p>)}
      {view==="Sociedades" && <Partnerships players={players} pairs={pairs} season={visibleSeason}/> }
      {view==="Impacto" && <>
        <h2>Victorias y aportaciones</h2>
        <p>El porcentaje de victorias se muestra a quienes han disputado al menos el 50 % de los partidos de Liga jugados por el equipo esta temporada.</p>
        <p>Goles que empatan o dan ventaja de 1 o 2, y sus asistencias. Clave / total de Liga.</p>
        <div className="run-line"><span>Jugador</span><span>Victorias</span><span>Goles</span><span>Asist.</span></div>
        {!participating.length && <p>Sin participaciones registradas.</p>}
        {participating.map(r=><Link className="run-line" href={"/equipo/"+r.player.id} key={r.player.id}>
          <strong className="run-player">{r.player.photo?<img alt="" src={r.player.photo}/>:<i aria-hidden>{r.player.name[0]}</i>}{r.player.name}</strong>
          <span>{r.played >= minimumGames ? `${Math.round(100*r.wins/r.played)}% · ${r.wins}/${r.played}` : `${r.played} PJ`}</span>
          <span>{r.goals ? `${r.keyGoals}/${r.goals}` : "—"}</span>
          <span>{r.assists ? `${r.keyAssists}/${r.assists}` : "—"}</span></Link>)}
      </>}
    </section>
  </main>;
}

