"use client";

import Image from "next/image";
import Link from "next/link";
import { InstallApp } from "@/components/club-nav";
import { Alerts } from "@/components/alerts";
import NewsPreview from "@/components/news-preview";
import { useMatches } from "@/components/matches-context";
import { getTeamCrest } from "@/lib/team-crests";
import { useOfficialCompetition } from "@/components/official-competition";
import { useTeam } from "@/components/team-context";
import { createPlayerResolver } from "@/lib/player-stats";
import { standingsWithRegisteredResults } from "@/lib/registered-standings";

function Crest({ small = false }: { small?: boolean }) { return <Image src="/aldapan-256.png" alt="Escudo Aldapan Gora" width={small ? 42 : 88} height={small ? 42 : 88} className={small ? "crest small" : "crest"} priority />; }
function OpponentCrest({ team, short }: { team: string; short: string }) {
  const crest = getTeamCrest(team);
  return crest ? <img className="crest opponent-crest" src={crest} alt={`Escudo de ${team}`} /> : <div className="opponent-mark">{short}</div>;
}
const matchDate = (date: string) => new Date(date).toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "short" }).toUpperCase();
const matchTime = (date: string) => new Date(date).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

export default function Home() {
  const { matches, loading } = useMatches();
  const nextMatch = [...matches].filter((match) => match.season === "2026/27" && match.competition.startsWith("Liga") && match.status === "upcoming" && new Date(match.date).getTime() >= Date.now()).sort((a, b) => a.date.localeCompare(b.date))[0];

  const { players } = useTeam();
  const { data: official, loading: syncing } = useOfficialCompetition("2026/27");
  const standing = standingsWithRegisteredResults(official, matches, "2026/27").find(row => row.team.toUpperCase().includes("ALDAPAN GORA"));
  const difference = standing ? standing.goalsFor - standing.goalsAgainst : 0;
  const recent = matches.filter(match => match.season === "2026/27" && match.competition.startsWith("Liga") && match.status === "finished" && match.homeScore !== null && match.awayScore !== null)
    .sort((a,b) => b.date.localeCompare(a.date)).slice(0, 5).reverse();
  const latest = recent.at(-1);
  const award = latest?.events.find(event => event.type === "mvp");
  const mvpId = createPlayerResolver(players)(award?.player);
  const mvp = players.find(player => player.id === mvpId);

  return <main className="club-home">
    <section id="inicio" className="shell">
      <header className="club-heading">
        <div><span className="section-label">Liga · Temporada 2026/27</span><h1>Aldapan Gora</h1></div>
        <Alerts />
        <nav aria-label="Accesos rápidos"><Link href="/jornadas">Jornadas</Link><Link href="/clasificacion">Clasificación</Link><Link href="/equipo">Plantilla</Link></nav>
      </header>
      <div id="partidos" className="club-fixtures">
        {[{ title: "Último resultado", match: latest }, { title: "Próximo partido", match: nextMatch }].map(({ title, match }) => {
          const home = match?.isHome !== false;
          const finished = match?.status === "finished";
          return <article key={title}>
            <header><h2>{title}</h2>{match && <time dateTime={match.date}>{matchDate(match.date)}</time>}</header>
            {match ? <>
              <div className="club-score">
                {(home ? [true, false] : [false, true]).map((club, index) => <div key={index} className={index ? "away-team" : "home-team"}>
                  {club ? <Crest small /> : <OpponentCrest team={match.opponent} short={match.opponentShort} />}
                  <strong>{club ? "Aldapan Gora" : match.opponent}</strong>
                </div>)}
                <b>{finished ? `${match.homeScore ?? "–"} – ${match.awayScore ?? "–"}` : matchTime(match.date)}</b>
              </div>
              <footer><span>{match.venue}</span><Link href={`/partidos/${match.id}`}>Ver ficha →</Link></footer>
            </> : <p>{loading ? "Cargando partidos…" : finished || title === "Último resultado" ? "Aún no hay resultados." : "Pendiente de programación."}</p>}
          </article>;
        })}
      </div>
      {latest && <section className="club-pulse" aria-label="Estado del equipo">
        <Link className="pulse-table" href="/clasificacion">
          <span><small>Posición</small>{standing && !syncing ? standing.position + "º" : "—"}</span>
          <span><small>Puntos</small>{standing?.points ?? "—"}</span>
          <span><small>Dif. goles</small>{standing ? (difference > 0 ? "+" : "") + difference : "—"}</span>
        </Link>
        <div><small>Racha · más reciente →</small><div className="pulse-form">
          {recent.map(game => {
            const margin = (game.homeScore! - game.awayScore!) * (game.isHome === false ? -1 : 1);
            const result = margin > 0 ? "Victoria" : margin < 0 ? "Derrota" : "Empate";
            const label = `${result} ante ${game.opponent} · ${game.homeScore}–${game.awayScore}`;
            return <Link key={game.id} href={`/partidos/${game.id}`} aria-label={label} title={label} data-result={result}>{result[0]}</Link>;
          })}
        </div></div>
        {award && <Link className="pulse-mvp" href={`/partidos/${latest.id}`}>
          {mvp?.photo && <img src={mvp.photo} alt="" />}
          <span><small>Último MVP</small>{mvp?.name || award.player}</span>
        </Link>}
      </section>}
    </section>
    <section id="noticias" className="section shell"><div className="section-heading"><div><span className="section-label">DESDE EL VESTUARIO</span><h2>Últimas noticias</h2></div><Link className="text-link" href="/noticias">Ver todas →</Link></div><NewsPreview /></section>
    <footer className="footer shell"><div className="brand"><Crest small /><span>ALDAPAN<br /><i>GORA</i></span></div><InstallApp /><span>© 2026 Aldapan Gora</span></footer>
  </main>;
}
