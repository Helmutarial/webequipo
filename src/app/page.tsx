"use client";

import Image from "next/image";
import Link from "next/link";
import { InstallApp } from "@/components/club-nav";
import { Reminders } from "@/components/reminders";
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

function Laurel() {
  return <svg className="laurel" viewBox="0 0 64 58" fill="currentColor" aria-hidden>
    {[false,true].map(mirror=><g key={String(mirror)} transform={mirror ? "translate(64 0) scale(-1 1)" : undefined}>
      <path d="M40 55 Q-6 39 21 8" fill="none" stroke="currentColor" strokeWidth="1.4"/>
      {[[21,10,40],[16,16,7],[12,23,-22],[11,31,-43],[14,38,-62],[19,44,-81],[26,49,-98]].map(([x,y,a],i)=>
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d="M0 0 Q-5 -5 0 -11 Q4 -5 0 0"/>
          {i>0 && <path d="M0 0 Q1 -6 8 -8 Q6 -1 0 0"/>}
        </g>)}
    </g>)}
  </svg>;
}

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

  const stats = latest && mvpId ? calculatePlayerStats([latest], players).get(mvpId) : undefined;
  const contributions = [
    stats?.goals && stats.goals + (stats.goals === 1 ? " gol" : " goles"),
    stats?.assists && stats.assists + (stats.assists === 1 ? " asistencia" : " asistencias"),
  ].filter(Boolean).join(" · ");
  const form = recent.map(game => {
    const scored = (game.isHome === false ? game.awayScore : game.homeScore)!;
    const conceded = (game.isHome === false ? game.homeScore : game.awayScore)!;
    return { game, scored, conceded, result: scored > conceded ? "Victoria" : scored === conceded ? "Empate" : "Derrota" };
  });

  return <main className="club-home">
    <section id="inicio" className="shell">
      <header className="club-heading">
        <div><span className="section-label">Temporada 2026/27</span><h1>Aldapan Gora<em>.</em></h1></div>
        <Reminders />
      </header>
      <div id="partidos" className="club-fixtures">
        {[{ title: "Último resultado", match: latest }, { title: "Próximo partido", match: nextMatch }].map(({ title, match }) => {
          const home = match?.isHome !== false;
          const finished = match?.status === "finished";
          const result = finished ? form.at(-1)?.result : undefined;
          return <article key={title}>
            <header><h2>{title}</h2>{match && <time dateTime={match.date}>{matchDate(match.date)}</time>}</header>
            {match ? <>
              <div className="club-score">
                {(home ? [true, false] : [false, true]).map((club, index) => <div key={index} className={index ? "away-team" : "home-team"}>
                  {club ? <Crest small /> : <OpponentCrest team={match.opponent} short={match.opponentShort} />}
                  <strong>{club ? "Aldapan Gora" : match.opponent.replace(/^Asociación /i, "")}</strong>
                </div>)}
                <b>{finished ? `${match.homeScore ?? "–"} – ${match.awayScore ?? "–"}` : matchTime(match.date)}
                  {result && <small data-result={result}>
                    <span aria-hidden="true">{result === "Victoria" ? "✓" : result === "Derrota" ? "×" : "="}</span>
                    {result}
                  </small>}
                </b>
              </div>
              <footer><span>{match.venue}</span><Link href={`/partidos/${match.id}`}>Ver ficha →</Link></footer>
            </> : <p>{loading ? "Cargando partidos…" : finished || title === "Último resultado" ? "Aún no hay resultados." : "Pendiente de programación."}</p>}
          </article>;
        })}
      </div>
      {latest && <section className="recent-games" aria-label="Estado del equipo">
        {award && <Link className="match-star" href={`/partidos/${latest.id}`}>
          {mvp?.photo ? <img src={mvp.photo} alt="" /> : <i>{(mvp?.name || award.player).slice(0,1)}</i>}
          <div><small>MVP de la jornada</small><strong>{mvp?.name || award.player}</strong>
            {stats && <span>{contributions || stats.minutes + " min"}</span>}
          </div>
          <Laurel />
        </Link>}
        <div className="recent-scores">
          <header><strong>{recent.length === 1 ? "Último partido" : "Últimos " + recent.length + " partidos"}</strong>
            <span>· AG primero</span>{recent.length > 1 && <small>Más reciente →</small>}
          </header>
          <div>{form.map(({game,result,scored,conceded}) => {
            const label = result + " ante " + game.opponent + " · " + scored + "–" + conceded;
            return <Link key={game.id} href={"/partidos/" + game.id} title={label} aria-label={label} data-result={result}>
              <b>{result[0]}</b>{scored}–{conceded}
            </Link>;
          })}</div>
        </div>
      </section>}
    </section>
    <section id="noticias" className="section shell"><div className="section-heading"><div><span className="section-label">DESDE EL VESTUARIO</span><h2>Últimas noticias<em>.</em></h2></div><Link className="text-link" href="/noticias">Ver todas →</Link></div><NewsPreview /></section>
    <footer className="footer shell"><div className="brand"><Crest small /><span>ALDAPAN<br /><i>GORA</i></span></div><InstallApp /><span>© 2026 Aldapan Gora</span></footer>
  </main>;
}
