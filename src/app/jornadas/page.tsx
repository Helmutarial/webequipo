"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import SeasonNav from "@/components/season-nav";
import { ProfilePicker } from "@/components/profile-picker";
import { useMatches } from "@/components/matches-context";
import { getMatchSeason, getSeasons } from "@/lib/season-utils";
import { formatOfficialSync, useOfficialCompetition } from "@/components/official-competition";
import type { OfficialMatch } from "@/lib/madrid-competition";
import { getTeamCrest, teamLabel } from "@/lib/team-crests";

const formatDate = (value: string, time: string) => new Date(`${value}T${time || "00:00"}:00`).toLocaleDateString("es-ES", { weekday: "long", day: "2-digit", month: "short" }).toUpperCase();
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toUpperCase();

function withRegisteredResult(fixture: OfficialMatch, matches: ReturnType<typeof useMatches>["matches"], season: string) {
  const aldapanHome = normalize(fixture.homeTeam).includes("ALDAPAN");
  if (!aldapanHome && !normalize(fixture.awayTeam).includes("ALDAPAN")) return fixture;
  const opponent = aldapanHome ? fixture.awayTeam : fixture.homeTeam;
  const registered = matches.find((match) => getMatchSeason(match) === season && match.competition.startsWith("Liga") && match.status === "finished" && match.date.slice(0, 10) === fixture.date && normalize(match.opponent) === normalize(opponent));
  // Los marcadores del Aldapan solo proceden de los partidos registrados por el club.
  if (!registered || registered.homeScore === null || registered.awayScore === null) return aldapanHome || normalize(fixture.awayTeam).includes("ALDAPAN") ? { ...fixture, homeScore: null, awayScore: null } : fixture;
  return { ...fixture, homeScore: registered.homeScore, awayScore: registered.awayScore, status: "F" };
}

function registeredAldapanMatch(fixture: OfficialMatch, matches: ReturnType<typeof useMatches>["matches"], season: string) {
  const aldapanHome = normalize(fixture.homeTeam).includes("ALDAPAN");
  if (!aldapanHome && !normalize(fixture.awayTeam).includes("ALDAPAN")) return undefined;
  const opponent = aldapanHome ? fixture.awayTeam : fixture.homeTeam;
  return matches.find((match) => getMatchSeason(match) === season && match.competition.startsWith("Liga") && match.date.slice(0, 10) === fixture.date && normalize(match.opponent) === normalize(opponent));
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
  const dayMatches = [...(matchdays[day] ?? [])].sort((a, b) => Number(restingTeam(b)) - Number(restingTeam(a)) || Number(isClubFixture(b)) - Number(isClubFixture(a)));
  const venueParts = (venue:string) => {
    const parts = venue.match(/^Fútbol 11\s+(C-?\d+)\s*(.*)$/i);
    return {pitch:parts?.[1]??"", location:parts?.[2]??venue};
  };
  const games = dayMatches.filter(m=>!restingTeam(m));
  const dates = new Set(games.map(m=>m.date));
  const venues = new Set(games.map(m=>venueParts(m.venue).location));
  const commonDate = dates.size===1 ? games[0].date : "";
  const commonVenue = venues.size===1 ? venueParts(games[0].venue).location : "";
  function team(name:string){
    const crest=getTeamCrest(name);
    return <strong>{crest && <img src={crest} alt=""/>}{teamLabel(name)}</strong>;
  }
  return <main className="content-page shell rounds-page schedule">
    <div className="page-intro"><div><span className="section-label">COMPETICIÓN OFICIAL</span><h1>Jornadas<span>.</span></h1></div>
      <ProfilePicker filter label="Temporada" value={visibleSeason} onChange={selectRound}
        options={seasons.map(value => ({ value, label:value }))} />
    </div>
    <SeasonNav />
    {loading || matchesLoading ? <p className="muted">Cargando jornadas…</p> : days.length ? <>

        <nav className="round-picker" aria-label="Cambiar de jornada">
          <button type="button" disabled={index === 0} onClick={() => setPicked(days[index - 1])} aria-label="Jornada anterior">←</button>
          <select aria-label="Jornada" value={day} onChange={event => setPicked(Number(event.target.value))}>
            {days.map(number => <option key={number} value={number}>Jornada {number}</option>)}
          </select>
          <button type="button" disabled={index === days.length - 1} onClick={() => setPicked(days[index + 1])} aria-label="Jornada siguiente">→</button>
          {(latest || next) && <div className="round-shortcuts">
            {latest && <button type="button" aria-pressed={day === latest.jornada} onClick={() => setPicked(latest.jornada)}>Último resultado</button>}
            {next && <button type="button" aria-pressed={day === next.jornada} onClick={() => setPicked(next.jornada)}>Próximo partido</button>}
          </div>}
        </nav>
      <section className="round-board" aria-label={"Jornada "+day}>
        {commonDate && <time dateTime={commonDate}>{formatDate(commonDate,"")}</time>}
        {commonVenue && <small>{commonVenue}</small>}
        {dayMatches.map(match => {
          const detail = registeredAldapanMatch(match, matches, visibleSeason);
          if (restingTeam(match)) {
            const resting = normalize(match.homeTeam).startsWith("DESCANS") ? match.awayTeam : match.homeTeam;
            return <div key={resting} className="resting-club">
              {getTeamCrest(resting) && <img src={getTeamCrest(resting)!} alt=""/>}
              <div><small>Descansa</small><strong>{teamLabel(resting)}</strong></div>
            </div>;
          }
          const margin = match.homeScore == null || match.awayScore == null ? null :
            (match.homeScore - match.awayScore) * (normalize(match.homeTeam).includes("ALDAPAN") ? 1 : -1);
          const result = margin === null ? null : margin > 0 ? "Victoria" : margin < 0 ? "Derrota" : "Empate";
          const {pitch,location}=venueParts(match.venue);
          const info=[!commonDate && formatDate(match.date,""),match.time,pitch,!commonVenue && location].filter(Boolean).join(" · ");
          return <div className="round-game" data-club={isClubFixture(match)||undefined} key={match.homeTeam + match.awayTeam}>
            {team(match.homeTeam)}
            <div>
              <b>{margin===null?"— —":match.homeScore+" – "+match.awayScore}</b>
              <small>{info}</small>
              {isClubFixture(match) && result && <span data-result={result}>{result}</span>}
              {detail && <Link href={"/partidos/"+encodeURIComponent(detail.id)} aria-label={"Ver ficha de "+match.homeTeam+" contra "+match.awayTeam}>Ver ficha →</Link>}
            </div>
            {team(match.awayTeam)}
          </div>;
        })}
      </section>
      <p className="official-source">Ayuntamiento de Madrid · Última consulta: {formatOfficialSync(data?.syncedAt ?? null)} · Los resultados del Aldapan los registra el club.</p>
    </> : <p className="muted">Aún no se han descargado las jornadas oficiales.</p>}
  </main>;
}
