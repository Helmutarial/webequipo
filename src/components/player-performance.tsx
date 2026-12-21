import Link from "next/link";
import { TradingCard } from "./club-posters";
import { useState } from "react";
import type { Player } from "@/lib/team";
import type { Match } from "@/lib/matches";
import { calculateMatchMinutes, calculatePlayerStats } from "@/lib/player-stats";

const tabs = ["Resumen", "Evolución", "Comparar"] as const;
export type PlayerTab = typeof tabs[number];
const decimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Totals = Pick<Player, "minutes" | "goals" | "assists" | "appearances" | "starterAppearances" | "substituteAppearances" | "mvpCount">;
const counts = {
  appearances: "Partidos", minutes: "Minutos", starterAppearances: "Titular", substituteAppearances: "Suplente",
  goals: "Goles", assists: "Asistencias", mvpCount: "MVP",
} as const;

function rates(stats: Totals) {
  const rate = (n: number) => stats.minutes > 0 ? decimal.format(n * 90 / stats.minutes) : "—";
  return { Goles: rate(stats.goals), Asistencias: rate(stats.assists), "Goles + asist.": rate(stats.goals + stats.assists) };
}

type Props = { player: Player; players: Player[]; matches: Match[]; competition:string; ratings?: {matchId:string; evaluation:string}[]; tab: PlayerTab; setTab: (tab:PlayerTab)=>void };

export function PlayerPerformance({ player, players, matches, competition, ratings, tab, setTab }: Props) {
  const [otherId, setOtherId] = useState("");
  const [expanded, setExpanded] = useState(false);
  const games = matches.filter(m => m.status === "finished").sort((a,b) => a.date.localeCompare(b.date));
  const totals = calculatePlayerStats(games, players);
  const stats = totals.get(player.id)!;
  const peers = players.filter(p => p.active && p.id !== player.id).sort((a,b) => a.name.localeCompare(b.name, "es"));
  const peer = peers.find(p => p.id === otherId);
  const other = peer && totals.get(peer.id);
  const keys = Object.keys(counts) as (keyof typeof counts)[];
  const averages = rates(stats);

  return <section className="performance" aria-label="Rendimiento del jugador">
    <nav aria-label="Estadísticas del jugador">{tabs.map(label =>
      <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>)}
    </nav>
    {!games.length ? <p>No hay partidos finalizados con estos filtros.</p> : tab === "Resumen" ? <>
      <div className="stat-grid">{keys.map(key => key === "minutes" ?
        <button type="button" key={key} aria-expanded={expanded} aria-controls="minutes-detail" onClick={() => setExpanded(!expanded)}>
          <b>{stats.minutes}</b>Minutos {expanded ? "▴" : "▾"}
        </button> : <div key={key}><b>{stats[key]}</b>{counts[key]}</div>)}</div>
      <div id="minutes-detail" hidden={!expanded}>
        {expanded && (stats.appearances ? [...games].reverse().map(match => {
          const row = calculateMatchMinutes(match, players).find(r => r.playerId === player.id);
          return row && <Link key={match.id} href={`/partidos/${encodeURIComponent(match.id)}`}>
            <span>{match.opponent}<small>{match.competition} · {row.role} · {row.inMinute}′–{row.outMinute}′{row.dismissed ? " · Expulsión" : ""}</small></span>
            <b>{row.minutes}′</b>
          </Link>;
        }) : <p>Sin minutos registrados.</p>)}
      </div>
      <h2>Por 90 minutos</h2>
      <div className="stat-grid rates">{Object.entries(averages).map(([label, value]) =>
        <div key={label}><b>{value}</b>{label}</div>)}</div>
      {!stats.minutes && <p>Sin minutos registrados para calcular las medias.</p>}
      <TradingCard player={player} stats={stats} season={games[0].season} competition={competition}/>
    </> : tab === "Evolución" ? <Evolution ratings={ratings} player={player} players={players} matches={games} /> : <>
      <label className="peer-picker">Comparar a {player.name} con
        <select value={otherId} onChange={e => setOtherId(e.target.value)}>
          <option value="">Elige un compañero</option>
          {peers.map(p => <option key={p.id} value={p.id}>{p.name}{p.number ? " · #" + p.number : ""}</option>)}
        </select>
      </label>
      {peer && other && <table className="peer-table">
        <thead><tr><th scope="col">{player.name}</th><th scope="col">Totales</th><th scope="col">{peer.name}</th></tr></thead>
        <tbody>{keys.map(key => <tr key={key}>
          <td>{stats[key]}</td><th scope="row">{counts[key]}</th><td>{other[key]}</td>
        </tr>)}
        <tr><th colSpan={3}>Por 90 minutos</th></tr>
        {(Object.keys(averages) as (keyof typeof averages)[]).map(label =>
          <tr key={label}><td>{averages[label]}</td><th scope="row">{label}</th><td>{rates(other)[label]}</td></tr>)}
        </tbody>
      </table>}
    </>}
  </section>;
}

function Evolution({ player, players, matches, ratings }: Omit<Props,"competition" | "tab" | "setTab">) {
  const rounds = matches.map(match => ({
    match, stats: calculatePlayerStats([match], players).get(player.id)!,
    label: match.competition.match(/jornada\s+0*(\d+)/i)?.[1],
  }));
  const [selected, setSelected] = useState("");
  const active = rounds.find(row => row.match.id === selected) ?? rounds[rounds.length - 1];
  const { match, stats } = active;
  const evaluation = ratings?.find(r => r.matchId === match.id)?.evaluation;
  const max = Math.max(90, ...rounds.map(row => row.stats.minutes));
  return <div className="evolution">
    <h2>Minutos por partido</h2>
    <div className="round-bars">{rounds.map(row => {
      const caption = row.label ? "J" + row.label : row.match.date.slice(5, 10).split("-").reverse().join("/");
      const title = caption + " · " + row.match.opponent + " · " + row.stats.minutes + " min";
      return <button key={row.match.id} type="button" aria-label={title} title={title}
        aria-pressed={row === active} onClick={() => setSelected(row.match.id)}>
        <span>{row.stats.appearances ? row.stats.minutes : "—"}</span>
        <i style={{ height: Math.max(2, 70 * row.stats.minutes / max) }} />
        {caption}
      </button>;
    })}</div>
    <p>Selecciona una barra para ver el partido. El guion indica que no consta participación.</p>
    <Link className="round-insight" href={`/partidos/${encodeURIComponent(match.id)}`}>
      <small>{match.competition} · {new Date(match.date).toLocaleDateString("es-ES")}</small>
      <strong>{match.opponent} ↗</strong>
      <span>{stats.appearances ? (stats.starterAppearances ? "Titular" : "Suplente") + " · " + stats.minutes + " min" : "Sin participación registrada"}</span>
      <span>Goles {stats.goals} · Asistencias {stats.assists}{stats.mvpCount ? " · MVP" : ""}</span>
    </Link>
    {ratings && <article className="game-review" aria-live="polite">
      <Link href={"/partidos/"+encodeURIComponent(match.id)+"#analisis"}>Valoración · {match.opponent} ↗</Link>
      <p>{evaluation || "Sin valoración para este partido."}</p>
    </article>}
  </div>;
}
