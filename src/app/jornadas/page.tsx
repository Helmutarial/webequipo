"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, MapPin, ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { CompetitionHeader } from "@/components/season-nav";
import { useMatches } from "@/components/matches-context";
import { getMatchSeason, getSeasons } from "@/lib/season-utils";
import { formatOfficialSync, useOfficialCompetition } from "@/components/official-competition";
import type { OfficialMatch } from "@/lib/madrid-competition";
import { getTeamCrest, teamLabel, teamKey } from "@/lib/team-crests";

const formatDate = (value: string, time: string) => new Date(`${value}T${time || "00:00"}:00`).toLocaleDateString("es-ES", { weekday: "long", day: "2-digit", month: "short" }).replace(/^./, c=>c.toUpperCase());
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toUpperCase();

function withRegisteredResult(fixture: OfficialMatch, matches: ReturnType<typeof useMatches>["matches"], season: string) {
  const aldapanHome = normalize(fixture.homeTeam).includes("ALDAPAN");
  if (!aldapanHome && !normalize(fixture.awayTeam).includes("ALDAPAN")) return fixture;
  const opponent = aldapanHome ? fixture.awayTeam : fixture.homeTeam;
  const registered = matches.find((match) => getMatchSeason(match) === season && match.competition.startsWith("Liga") && match.status === "finished" && match.date.slice(0, 10) === fixture.date && teamKey(match.opponent) === teamKey(opponent));
  // Los marcadores del Aldapan solo proceden de los partidos registrados por el club.
  if (!registered || registered.homeScore === null || registered.awayScore === null) return aldapanHome || normalize(fixture.awayTeam).includes("ALDAPAN") ? { ...fixture, homeScore: null, awayScore: null } : fixture;
  return { ...fixture, homeScore: registered.homeScore, awayScore: registered.awayScore, status: "F" };
}

function registeredAldapanMatch(fixture: OfficialMatch, matches: ReturnType<typeof useMatches>["matches"], season: string) {
  const aldapanHome = normalize(fixture.homeTeam).includes("ALDAPAN");
  if (!aldapanHome && !normalize(fixture.awayTeam).includes("ALDAPAN")) return undefined;
  const opponent = aldapanHome ? fixture.awayTeam : fixture.homeTeam;
  return matches.find((match) => getMatchSeason(match) === season && match.competition.startsWith("Liga") && match.date.slice(0, 10) === fixture.date && teamKey(match.opponent) === teamKey(opponent));
}

export default function MatchdaysPage() {
  return <Suspense fallback={<p className="shell muted">Cargando jornadas…</p>}><Matchdays /></Suspense>;
}

function Matchdays() {
  const params = useSearchParams();
  const { matches, loading: matchesLoading } = useMatches();
  const seasons = useMemo(() => getSeasons(matches.filter(m => m.competition.startsWith("Liga"))), [matches]);
  const selectedSeason = params.get("temporada") ?? "2026/27";
  const visibleSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const { data, loading } = useOfficialCompetition(visibleSeason);
  const fixtures = (data?.matches || []).map((match) => withRegisteredResult(match, matches, visibleSeason));
  const matchdays = fixtures.reduce<Record<number, OfficialMatch[]>>((groups, match) => { groups[match.jornada] = [...(groups[match.jornada] || []), match]; return groups; }, {});
  const picked = Number(params.get("jornada"));
  function selectRound(season: string, round?: number) {
    const query = new URLSearchParams({ temporada: season });
    if (round !== undefined) query.set("jornada", String(round));
    window.history.replaceState(null, "", "/jornadas?" + query);
  }
  const setPicked = (round: number) => selectRound(visibleSeason, round);
  const days = Object.keys(matchdays).map(Number).sort((a, b) => a - b);
  const isClubFixture = (fixture: OfficialMatch) => [fixture.homeTeam, fixture.awayTeam].some(team => normalize(team).includes("ALDAPAN"));
  const latest = fixtures.filter(fixture => isClubFixture(fixture) && fixture.homeScore != null && fixture.awayScore != null)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const next = fixtures.filter(fixture => isClubFixture(fixture) && fixture.homeScore == null && fixture.time &&
    new Date(fixture.date + "T" + fixture.time).getTime() >= Date.now() &&
    registeredAldapanMatch(fixture, matches, visibleSeason)?.status === "upcoming")
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const day = picked !== null && days.includes(picked) ? picked : latest?.jornada ?? days[0];
  const index = days.indexOf(day);
  const restingTeam = (match: OfficialMatch) => [match.homeTeam, match.awayTeam].some(team => normalize(team).startsWith("DESCANS")) ||
    registeredAldapanMatch(match, matches, visibleSeason)?.status === "bye";
  const dayMatches = [...(matchdays[day] ?? [])].sort((a, b) => Number(isClubFixture(b)) - Number(isClubFixture(a)) || Number(restingTeam(b)) - Number(restingTeam(a)));
  const venueParts = (venue:string) => {
    const parts = venue.match(/^Fútbol 11\s+(C-?\d+)\s*(.*)$/i);
    return {pitch:parts?.[1]??"", location:parts?.[2]?.replace(/^·\s*/,"")??venue};
  };
  const games = dayMatches.filter(m=>!restingTeam(m));
  const referenceGame=games.find(isClubFixture) ?? games[0];
  const venues = new Set(games.map(m=>venueParts(m.venue).location));
  const commonDate = referenceGame?.date ?? "";
  const commonVenue = venues.size===1 ? venueParts(games[0].venue).location : "";
  const start=Math.max(0,Math.min(index-2,days.length-5));
  const others=games.filter(m=>!isClubFixture(m));
  function team(name:string){
    const crest=normalize(name).includes("ALDAPAN")?"/club-crest.png?v=3":getTeamCrest(name);
    return <strong>{crest ? <img src={crest} alt=""/> : <i aria-hidden="true"/>}<span className="day-team-name">{teamLabel(name)}</span></strong>;
  }
  return <main className="content-page shell rounds-page league-page schedule">
    <CompetitionHeader title="Jornadas" season={visibleSeason} seasons={seasons} onChange={selectRound} />
    {loading || matchesLoading ? <p className="muted">Cargando jornadas…</p> : days.length ? <>

      <nav className="day-selector" aria-label="Cambiar de jornada">
        <h2><CalendarDays size={17}/> Jornada {day}</h2>
        <div className="day-numbers">
          <button disabled={index===0} onClick={()=>setPicked(days[index-1])} aria-label="Jornada anterior"><ArrowLeft size={17}/></button>
          {days.slice(start,start+5).map(n=><button key={n} aria-label={"Jornada "+n} aria-pressed={day===n} onClick={()=>setPicked(n)}>{n}</button>)}
          <button disabled={index===days.length-1} onClick={()=>setPicked(days[index+1])} aria-label="Jornada siguiente"><ArrowRight size={17}/></button>
        </div>
        <div className="day-jump">
          <button disabled={!latest} aria-pressed={day===latest?.jornada} onClick={()=>setPicked(latest.jornada)}>Último resultado</button>
          <button disabled={!next} aria-pressed={day===next?.jornada} onClick={()=>setPicked(next.jornada)}>Próximo partido</button>
        </div>
      </nav>
      <section className="day-board" aria-label={"Jornada "+day}>
        {(commonDate||commonVenue)&&<div className="day-meta">
          {commonDate && <time dateTime={commonDate}><CalendarDays/>{formatDate(commonDate,"")}</time>}
          {commonVenue && <span><MapPin/>{commonVenue}</span>}
        </div>}
        {dayMatches.map(match => {
          const detail = registeredAldapanMatch(match, matches, visibleSeason);
          if (restingTeam(match)) {
            const resting = normalize(match.homeTeam).startsWith("DESCANS") ? match.awayTeam : match.homeTeam;
            return <div key={resting} className="day-rest">
              <div><strong>Descansa:</strong> {teamLabel(resting)}</div>
              {getTeamCrest(resting) && <img src={getTeamCrest(resting)!} alt=""/>}
            </div>;
          }
          const margin = match.homeScore == null || match.awayScore == null ? null :
            (match.homeScore - match.awayScore) * (normalize(match.homeTeam).includes("ALDAPAN") ? 1 : -1);
          const result = margin === null ? null : margin > 0 ? "Victoria" : margin < 0 ? "Derrota" : "Empate";
          const {pitch,location}=venueParts(match.venue);
          const info=[match.date!==commonDate && new Date(match.date+"T12:00:00").toLocaleDateString("es-ES",{day:"numeric",month:"short"}),match.time,pitch,!commonVenue && location].filter(Boolean).join(" · ");
          return <div key={match.homeTeam + match.awayTeam}>
            {match===others[0]&&<h2>Resto de la jornada</h2>}
            <article className="day-game" data-club={isClubFixture(match)||undefined}>
            {team(match.homeTeam)}
            <div>
              {detail && <em><Link aria-label={"Ver ficha: "+teamLabel(match.homeTeam)+" – "+teamLabel(match.awayTeam)} href={"/partidos/"+encodeURIComponent(detail.id)}>Ver ficha</Link></em>}
              <b>{margin===null?"— —":match.homeScore+" – "+match.awayScore}</b>
              <small>{info}</small>
              {isClubFixture(match) && result && <span data-result={result}>{result}</span>}
            </div>
            {team(match.awayTeam)}
          </article></div>;
        })}
      </section>
      <p className="official-source">Ayuntamiento de Madrid · Última consulta: {formatOfficialSync(data?.syncedAt ?? null)} · Los resultados del Aldapan los registra el club.</p>
    </> : <p className="muted">Aún no se han descargado las jornadas oficiales.</p>}
  </main>;
}
