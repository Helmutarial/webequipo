"use client";

import { useMemo, useState } from "react";
import SeasonNav from "@/components/season-nav";
import { ProfilePicker } from "@/components/profile-picker";
import { useMatches } from "@/components/matches-context";
import { getSeasons } from "@/lib/season-utils";
import { formatOfficialSync, useOfficialCompetition } from "@/components/official-competition";
import { getTeamCrest, teamLabel } from "@/lib/team-crests";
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
      <div><span className="section-label">COMPETICIÓN OFICIAL</span><h1>Clasificación<span>.</span></h1></div>
      <ProfilePicker filter label="Temporada" value={visibleSeason} onChange={setSelectedSeason}
        options={seasons.map(value => ({ value, label:value }))} />
    </div>
    <SeasonNav />
    {aldapanStanding ? <section className="league-totals">
      <div><span>Posición</span><strong>{aldapanStanding.position}.º</strong></div>
      <div><span>Puntos</span><strong>{aldapanStanding.points}</strong></div>
      <div><span>Balance</span><strong>{aldapanStanding.won}-{aldapanStanding.drawn}-{aldapanStanding.lost}</strong></div>
      <div><span>Goles</span><strong>{aldapanStanding.goalsFor}-{aldapanStanding.goalsAgainst}</strong></div>
    </section> : null}
    <section className="league-table">
      <div className="table-caption"><h2>Tabla</h2><span>{official?.standings.length ? `Oficial + resultados registrados · ${formatOfficialSync(official.syncedAt)}` : loading ? "Cargando clasificación oficial…" : visibleSeason === "2025/26" ? "Fuente: jdmmadrid.es" : "Pendiente de sincronización oficial"}</span></div>
      <div className="league-scroll" tabIndex={0} role="region" aria-label="Clasificación completa. Desliza para ver más estadísticas">
        <table>
          <thead><tr>{["Pos.","Equipo","PJ","PG","PE","PP","GF","GC","DG","Pts"].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{visibleStandings.map(team=><tr key={team.team} className={team===aldapanStanding?"our-team":undefined}>
            <td>{team.position}</td>
            <th scope="row"><div>{getTeamCrest(team.team) && <img src={getTeamCrest(team.team)!} alt=""/>}{teamLabel(team.team)}</div></th>
            <td>{team.played}</td><td>{team.won}</td><td>{team.drawn}</td><td>{team.lost}</td>
            <td>{team.goalsFor}</td><td>{team.goalsAgainst}</td><td>{team.goalsFor-team.goalsAgainst}</td><td>{team.points}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  </main>;
}
