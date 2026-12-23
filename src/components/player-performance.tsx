import { ArrowRight, ChevronDown, FileText } from "lucide-react";
import { ProfilePicker } from "./profile-picker";
import Link from "next/link";
import { TradingCard } from "./club-posters";
import {useEntryState} from "./return-link";
import type { Player } from "@/lib/team";
import type { Match } from "@/lib/matches";
import { calculateMatchMinutes, calculatePlayerStats } from "@/lib/player-stats";

const tabs = ["Resumen", "Partidos", "Comparar"] as const;
export type PlayerTab = typeof tabs[number];
const decimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Totals = Pick<Player, "minutes" | "goals" | "assists" | "appearances" | "starterAppearances" | "substituteAppearances" | "mvpCount">;
const counts = {
  appearances: "Partidos", minutes: "Minutos", starterAppearances: "Titular", substituteAppearances: "Suplente",
  goals: "Goles", assists: "Asistencias", mvpCount: "MVP",
} as const;

function rates(stats: Totals) {
  const rate = (n: number) => stats.minutes > 0 ? decimal.format(n * 90 / stats.minutes) : "—";
  return { Goles: rate(stats.goals), Asistencias: rate(stats.assists), "Goles + asistencias": rate(stats.goals + stats.assists) };
}

type Props = { player: Player; players: Player[]; matches: Match[]; competition:string; ratings?: {matchId:string; evaluation:string}[]; tab: PlayerTab; setTab: (tab:PlayerTab)=>void };

export function PlayerPerformance({ player, players, matches, competition, ratings, tab, setTab }: Props) {
  const [otherId, setOtherId] = useEntryState("otherId","");
  const [expanded, setExpanded] = useEntryState("expanded",false);
  const games = matches.filter(m => m.status === "finished").sort((a,b) => a.date.localeCompare(b.date));
  const totals = calculatePlayerStats(games, players);
  const stats = totals.get(player.id)!;
  const peers = players.filter(p => p.active && p.id !== player.id).sort((a,b) => (a.number || Infinity) - (b.number || Infinity) || a.name.localeCompare(b.name, "es"));
  const peer = peers.find(p => p.id === otherId);
  const other = peer && totals.get(peer.id);
  const keys = Object.keys(counts) as (keyof typeof counts)[];
  const averages = rates(stats);

  return <section className="performance" aria-label="Rendimiento del jugador">
    <nav aria-label="Estadísticas del jugador">{tabs.map(label =>
      <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>)}
    </nav>
    {!games.length ? <p>No hay partidos finalizados con estos filtros.</p> : tab === "Resumen" ? <>
      <div className="player-totals">{(["appearances","mvpCount","starterAppearances","goals","minutes","assists"] as const).map(key => key === "minutes" ?
        <button type="button" key={key} aria-expanded={expanded} aria-controls="minutes-detail" onClick={() => setExpanded(!expanded)}>
          Minutos <b>{stats.minutes} <small>{expanded ? "▴" : "▾"}</small></b>
        </button> : <div key={key}>{counts[key]}<b>{stats[key]}</b></div>)}</div>
      <div id="minutes-detail" hidden={!expanded}>
        <p>Partidos como suplente · {stats.substituteAppearances}</p>
        {expanded && (stats.appearances ? [...games].reverse().map(match => {
          const row = calculateMatchMinutes(match, players).find(r => r.playerId === player.id);
          return row && <Link key={match.id} href={`/partidos/${encodeURIComponent(match.id)}`}>
            <span>{match.opponent}<small>{match.competition} · {row.role} · {row.inMinute}′–{row.outMinute}′{row.dismissed ? " · Expulsión" : ""}</small></span>
            <b>{row.minutes}′</b>
          </Link>;
        }) : <p>Sin minutos registrados.</p>)}
      </div>
      <h2>Por 90 minutos</h2>
      <div className="player-totals per-game">{Object.entries(averages).map(([label, value]) =>
        <div key={label}>{label}<b>{value}</b></div>)}</div>
      {!stats.minutes && <p>Sin minutos registrados para calcular las medias.</p>}
      <TradingCard player={player} stats={stats} season={games[0].season} competition={competition}/>
      {games[0].season==="2026/27" && player.christmas2026 && <TradingCard christmas player={player} stats={player.christmas2026} season="2026/27" competition="Liga"/>}
    </> : tab === "Partidos" ? <Evolution ratings={ratings} player={player} players={players} matches={games} /> : <>
      <div className="peer-picker">
        <ProfilePicker label={`Comparar a ${player.name} con`} value={otherId} onChange={setOtherId}
          options={[{ value: "", label: "Elige un compañero" }, ...peers.map(p => ({
            value: p.id, label: p.number ? `#${p.number} · ${p.name}` : p.name,
          }))]} />
      </div>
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
  const [selected, setSelected] = useEntryState("selected","");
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
        <i style={{ height: Math.max(2, 60 * row.stats.minutes / max) }} />
        {caption}
      </button>;
    })}</div>
    <p>Selecciona una barra para ver el partido. El guion indica que no consta participación.</p>
    <Link className="round-insight" href={`/partidos/${encodeURIComponent(match.id)}`}>
      <small>{match.competition} · {new Date(match.date).toLocaleDateString("es-ES", {day:"2-digit", month:"2-digit", year:"numeric"})}</small>
      <strong>{match.opponent}<ArrowRight size={20} aria-hidden /></strong>
      <span>{stats.appearances ? (stats.starterAppearances ? "Titular" : "Suplente") + " · " + stats.minutes + " min" : "Sin participación registrada"}</span>
      <span>{stats.goals} {stats.goals === 1 ? "gol" : "goles"} · {stats.assists} {stats.assists === 1 ? "asistencia" : "asistencias"}{stats.mvpCount ? " · MVP" : ""}</span>
    </Link>
    {ratings && <details className="game-review player-report" key={match.id}>
      <summary><FileText size={19}/>Valoración del partido<ChevronDown size={18}/></summary>
      <Link href={"/partidos/"+encodeURIComponent(match.id)+"#analisis"}>Ver análisis · {match.opponent} →</Link>
      <p>{evaluation || "Sin valoración para este partido."}</p>
    </details>}
  </div>;
}
