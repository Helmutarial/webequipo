"use client";

import { useMemo, useState } from "react";
import SeasonNav from "@/components/season-nav";
import { ProfilePicker } from "@/components/profile-picker";
import { LeagueTools } from "@/components/league-tools";
import { useMatches } from "@/components/matches-context";
import { getSeasons } from "@/lib/season-utils";
import { formatOfficialSync, useOfficialCompetition } from "@/components/official-competition";
import { getTeamCrest } from "@/lib/team-crests";
import { standingsWithRegisteredResults } from "@/lib/registered-standings";

export default function StandingsPage() {
  const { matches } = useMatches();
  const seasons = useMemo(() => getSeasons(matches.filter(m => m.competition.startsWith("Liga"))), [matches]);
  const [selectedSeason, setSelectedSeason] = useState("2026/27");
  const visibleSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const { data: official, loading } = useOfficialCompetition(visibleSeason);
  const visibleStandings = useMemo(() => standingsWithRegisteredResults(official, matches, visibleSeason), [official, matches, visibleSeason]);
  const aldapanStanding = visibleStandings.find((team) => team.team.toUpperCase().includes("ALDAPAN GORA"));

  return <main className="content-page shell rounds-page league-page">
    <div className="page-intro">
      <div><span className="section-label">TEMPORADA {visibleSeason}</span><h1>Clasificación<span>.</span></h1><p>Tabla de la temporada, posición, puntos y balance del Aldapan Gora.</p></div>
      <ProfilePicker filter label="Temporada" value={visibleSeason} onChange={setSelectedSeason}
        options={seasons.map(value => ({ value, label:value }))} />
    </div>
    <SeasonNav />
    {aldapanStanding ? <section className="season-summary">
      <div><span>Posición</span><strong>{aldapanStanding.position}º</strong></div>
      <div><span>Puntos</span><strong>{aldapanStanding.points}</strong></div>
      <div><span>Balance</span><strong>{aldapanStanding.won}-{aldapanStanding.drawn}-{aldapanStanding.lost}</strong></div>
      <div><span>Goles</span><strong>{aldapanStanding.goalsFor}-{aldapanStanding.goalsAgainst}</strong></div>
    </section> : null}
    {!loading && <LeagueTools key={visibleSeason} official={official} matches={matches} season={visibleSeason} rows={visibleStandings} />}
    <section className="standings-card">
      <div className="detail-card-heading"><h2>Tabla</h2><span>{official?.standings.length ? `Oficial + resultados registrados · ${formatOfficialSync(official.syncedAt)}` : loading ? "Cargando clasificación oficial…" : visibleSeason === "2025/26" ? "Fuente: jdmmadrid.es" : "Pendiente de sincronización oficial"}</span></div>
      <div className="standings-table">
        <div className="standings-head"><span>Pos</span><span>Equipo</span><span>PJ</span><span>GF</span><span>GC</span><span>DG</span><span>Pts</span></div>
        {visibleStandings.map((team) => <div className={team.team.toUpperCase().includes("ALDAPAN GORA") ? "standings-row highlight" : "standings-row"} key={team.team}>
          <span>{team.position}</span><strong>{getTeamCrest(team.team) ? <img className="team-crest" src={getTeamCrest(team.team)!} alt="" /> : null}{team.team}</strong><span>{team.played}</span><span>{team.goalsFor}</span><span>{team.goalsAgainst}</span><span>{team.goalsFor - team.goalsAgainst}</span><b>{team.points}</b>
        </div>)}
      </div>
    </section>
  </main>;
}
