"use client";

import { useOfficialCompetition } from "@/components/official-competition";
import { standingsWithRegisteredResults } from "@/lib/registered-standings";
import Image from "next/image";
import Link from "next/link";
import { InstallApp } from "@/components/club-nav";
import { Reminders, PendingPoll, useHomePolls } from "@/components/reminders";
import NewsPreview from "@/components/news-preview";
import { useMatches } from "@/components/matches-context";
import { getTeamCrest } from "@/lib/team-crests";
import { useTeam } from "@/components/team-context";
import { calculatePlayerStats, createPlayerResolver } from "@/lib/player-stats";

function Crest({ small = false }: { small?: boolean }) { return <Image unoptimized src="/club-crest.png?v=3" alt="Escudo Aldapan Gora" width={small ? 42 : 88} height={small ? 42 : 88} className={small ? "crest small" : "crest"} priority />; }
function OpponentCrest({ team, short }: { team: string; short: string }) {
  const crest = getTeamCrest(team);
  return crest ? <img className="crest opponent-crest" src={crest} alt={`Escudo de ${team}`} /> : <div className="opponent-mark">{short}</div>;
}
const matchDate = (date: string) => new Date(date).toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "short" }).toUpperCase();
const matchTime = (date: string) => new Date(date).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

import { PostmatchForm } from "@/components/postmatch-form";
import { MvpCelebration } from "@/components/mvp-celebration";
import { Laurel } from "@/components/laurel";

export default function Home() {
  const { matches, loading } = useMatches();
  const {data:official, loading:officialLoading} = useOfficialCompetition("2026/27");
  const standing = loading || officialLoading ? undefined : standingsWithRegisteredResults(official,matches,"2026/27").find(row=>row.team.toUpperCase().includes("ALDAPAN GORA"));
  const nextMatch = [...matches].filter((match) => match.season === "2026/27" && match.competition.startsWith("Liga") && match.status === "upcoming" && new Date(match.date).getTime()+2*3600000 >= Date.now()).sort((a, b) => a.date.localeCompare(b.date))[0];

  const { players } = useTeam();
  const recent = matches.filter(match => match.season === "2026/27" && match.competition.startsWith("Liga") && match.status === "finished" && match.homeScore !== null && match.awayScore !== null)
    .sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3).reverse();
  const latest = matches.filter(m=>m.season==="2026/27" && m.competition.startsWith("Liga") && m.status==="finished").sort((a,b)=>b.date.localeCompare(a.date))[0];
  const award = latest?.events.find(event => event.type === "mvp");
  const reminders = useHomePolls(latest?.id);
  const {poll,items} = reminders;
  const [first,second] = poll?.results ?? [];
  const winner = poll?.state==="closed" && first && first.votes !== second?.votes ? first.candidate : award?.player;
  const mvpId = createPlayerResolver(players)(winner);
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
    {latest&&mvp&&poll&&poll.state!=="open"&&<MvpCelebration key={latest.id+mvp.id} game={latest.id} player={mvp}/>}
    <section id="inicio" className="shell">
      <header className="content-page squad-page home-intro">
        <div className="page-intro">
          <span className="section-label">NUESTRA CASA</span>
          <h1>Aldapan Gora<span>.</span></h1>
          <Reminders {...reminders} />
          <p>Bienvenido a la aplicación oficial del club.</p>
        </div>
      </header>
      <PostmatchForm/>
      <div id="partidos" className="club-fixtures">
        {[{ title: "Último resultado", match: latest }, { title: "Próximo partido", match: nextMatch }].map(({ title, match }) => {
          const home = match?.isHome !== false;
          const finished = match?.status === "finished";
          const result = finished ? form.find(row=>row.game.id===match?.id)?.result : undefined;
          const pending = finished && match ? items?.find(item=>item.href==="/partidos/"+encodeURIComponent(match.id)+"?vista=mvp") : undefined;
          return <div key={title} className="fixture-group">
          <article>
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
          </article>
          {finished && latest && winner && <Link className="match-star" href={`/partidos/${latest.id}`}>
          {mvp?.photo ? <img src={mvp.photo} alt="" /> : <i>{(mvp?.name || winner).slice(0,1)}</i>}
          <div><small>MVP de la jornada</small><strong>{mvp?.name || winner}</strong>
            {stats && <span>{contributions || stats.minutes + " min"}</span>}
          </div>
          <Laurel />
        </Link>
          }
          <PendingPoll item={pending}/>
          </div>;
        })}
      </div>
      {latest && <section className="home-form" aria-label="Estado del equipo">
        <div className="form-results">
          <header><strong>{recent.length === 1 ? "Último partido" : "Últimos " + recent.length + " partidos"}</strong>
            <Link href="/jornadas">Ver jornadas →</Link>
          </header>
          <div>{form.map(({game,result,scored,conceded}) => {
            const label = result + " ante " + game.opponent + " · " + scored + "–" + conceded;
            return <Link key={game.id} href={"/partidos/" + game.id} title={label} aria-label={label} data-result={result}>
              <b>{result[0]}</b>{scored}–{conceded}
            </Link>;
          })}</div>
        </div>
        <Link href="/clasificacion" className="form-table">
          <strong>Clasificación</strong>
          <span><b>{standing ? standing.position + ".º" : "—"}</b>Posición</span>
          <span><b>{standing?.points ?? "—"}</b>Puntos</span>
        </Link>
      </section>}
    </section>
    <section id="noticias" className="section shell"><div className="section-heading"><div><span className="section-label">DESDE EL VESTUARIO</span><h2>Últimas noticias<em>.</em></h2></div><Link className="text-link" href="/noticias">Ver todas →</Link></div><NewsPreview /></section>
    <footer className="footer shell"><div className="brand"><Crest small /><span>ALDAPAN<br /><i>GORA</i></span></div><InstallApp /><span>© 2026 Aldapan Gora</span></footer>
  </main>;
}
