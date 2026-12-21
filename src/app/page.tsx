"use client";

import Image from "next/image";
import Link from "next/link";
import { InstallApp } from "@/components/club-nav";
import { Alerts } from "@/components/alerts";
import NewsPreview from "@/components/news-preview";
import { useMatches } from "@/components/matches-context";
import { getTeamCrest } from "@/lib/team-crests";
import { useTeam } from "@/components/team-context";
import { calculatePlayerStats, createPlayerResolver } from "@/lib/player-stats";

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
  const recent = matches.filter(match => match.season === "2026/27" && match.competition.startsWith("Liga") && match.status === "finished" && match.homeScore !== null && match.awayScore !== null)
    .sort((a,b) => b.date.localeCompare(a.date)).slice(0, 5).reverse();
  const latest = recent.at(-1);
  const award = latest?.events.find(event => event.type === "mvp");
  const mvpId = createPlayerResolver(players)(award?.player);
  const mvp = players.find(player => player.id === mvpId);

  const stats = recent.map(game => calculatePlayerStats([game], players)).reverse();
  const scorers = players.flatMap(player => {
    const goals = stats[0]?.get(player.id)?.goals ?? 0;
    return goals ? [player.name + (goals > 1 ? " ×" + goals : "")] : [];
  });
  function streaks(metric: "goals" | "assists") {
    return players.map(({ id, name }) => {
      const stop = stats.findIndex(game => !game.get(id)?.[metric]);
      return { name, count: stop < 0 ? stats.length : stop };
    }).filter(row => row.count >= 2).sort((a,b) => b.count - a.count)
      .map(row => row.name + " · " + row.count + " partidos").join(", ");
  }

  return <main className="club-home">
    <section id="inicio" className="shell">
      <header className="club-heading">
        <div><span className="section-label">Liga · Temporada 2026/27</span><h1>Aldapan Gora</h1></div>
        <Alerts />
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
        {award && <Link className="pulse-mvp" href={`/partidos/${latest.id}`}>
          {mvp?.photo && <img src={mvp.photo} alt="" />}
          <span><small>Último MVP</small>{mvp?.name || award.player}</span>
        </Link>}
        <div><small>Goleadores · último partido</small>{scorers.join(", ") || "Sin goles registrados"}</div>
        <div className="pulse-streaks">
          <small>Últimos {recent.length} partidos · más reciente →</small>
          {(["goals", "assists"] as const).map(metric => {
            const label = metric === "goals" ? "Goles" : "Asistencias";
            const streak = streaks(metric);
            return <div key={metric}>
              <div className="pulse-history">
                <b>{label}</b>
                {recent.map((game, i) => {
                  const count = [...stats[recent.length - i - 1].values()].reduce((sum, row) => sum + row[metric], 0);
                  return <Link key={game.id} href={"/partidos/" + game.id} data-empty={!count}
                    aria-label={label + " ante " + game.opponent + ": " + count}>{count}</Link>;
                })}
              </div>
              {streak && <small>Racha de {label.toLowerCase()} · {streak}</small>}
            </div>;
          })}
        </div>
      </section>}
    </section>
    <section id="noticias" className="section shell"><div className="section-heading"><div><span className="section-label">DESDE EL VESTUARIO</span><h2>Últimas noticias</h2></div><Link className="text-link" href="/noticias">Ver todas →</Link></div><NewsPreview /></section>
    <footer className="footer shell"><div className="brand"><Crest small /><span>ALDAPAN<br /><i>GORA</i></span></div><InstallApp /><span>© 2026 Aldapan Gora</span></footer>
  </main>;
}
