import { useState } from "react";
import type { OfficialCompetition } from "@/lib/madrid-competition";
import type { Match } from "@/lib/matches";
import type { StandingRow } from "@/lib/season-utils";
import { registeredFixtures, tableFromFixtures } from "@/lib/registered-standings";

const club = (rows: StandingRow[]) => rows.find(row => /aldapan/i.test(row.team));

export function LeagueTools({ official, matches, season, rows }: {
  official: OfficialCompetition | null; matches: Match[]; season: string; rows: StandingRow[];
}) {
  const [scores, setScores] = useState<Record<number, string[]>>({});
  const [round, setRound] = useState(0);
  const [view, setView] = useState("");
  const team = club(rows);
  if (!team) return null;
  const fixtures = official ? registeredFixtures(official, matches, season) : [];
  const pending = fixtures.filter(f => f.homeScore == null || f.awayScore == null);
  const rounds = [...new Set(pending.map(f => f.jornada))].sort((a,b) => a-b);
  const upcoming = pending.find(f => /aldapan/i.test(f.homeTeam + f.awayTeam));
  const current = rounds.includes(round) ? round : upcoming?.jornada ?? rounds[0];
  const played = fixtures.filter(f => f.homeScore != null && f.awayScore != null);
  const history = [...new Set(played.map(f => f.jornada))].sort((a,b) => a-b);
  const around = [...new Set([rows[0], rows[team.position - 2], rows[team.position]])].filter(r => r && r !== team);
  const projected = pending.flatMap((f,i) => {
    const pair = scores[i];
    return pair?.length === 2 && pair.every(s => /^\d{1,2}$/.test(s)) ?
      [{ ...f, homeScore: Number(pair[0]), awayScore: Number(pair[1]) }] : [];
  });
  const forecast = official && projected.length ? tableFromFixtures(official, [...played, ...projected]) : rows;
  const projectedClub = club(forecast)!;
  const toggle = (name:string) => () => setView(view === name ? "" : name);
  return <section className="league-tools">
    <div className="points-gap">{around.map(r => <div key={r.team}>
      <span>{r.position}º · {r.team}</span><b>{r.points === team.points ? "Empate" : (r.points > team.points ? "A " : "+") + Math.abs(r.points-team.points) + " pts"}</b>
    </div>)}</div>
    {official && !!official.standings.length && !!fixtures.length && <>
      <div className="club-switch">
        {!!history.length && <button aria-pressed={view==="trend"} onClick={toggle("trend")}>Evolución</button>}
        {!!pending.length && <button aria-pressed={view==="sim"} onClick={toggle("sim")}>Simular resultados</button>}
      </div>
      {view === "trend" && <div className="club-box"><h2>Posición por jornada</h2>
        <div className="league-trend">{history.map(j => {
          const row = club(tableFromFixtures(official, played.filter(f => f.jornada <= j)))!;
          return <div key={j} title={row.points + " puntos"}><b>{row.position}º</b>
            <i style={{height: 8 + (rows.length - row.position) * 70 / rows.length}}/>J{j}</div>;
        })}</div>
        <p>Reconstruida con los resultados disponibles hasta cada jornada. Puede variar si faltan partidos.</p>
      </div>}
      {view === "sim" && <div className="club-box simulator">
        <h2>Simulación · {projectedClub.position}º · {projectedClub.points} pts</h2>
        <p>Introduce ambos goles. Puedes combinar jornadas. La tabla real se mantiene debajo.</p>
        <div className="club-switch"><select aria-label="Jornada simulada" value={current} onChange={e=>setRound(Number(e.target.value))}>
          {rounds.map(n=><option key={n} value={n}>Jornada {n}</option>)}</select>
          <button onClick={()=>setScores({})}>Borrar ({projected.length})</button></div>
        {pending.map((f,i) => f.jornada === current && <div className="sim-row" key={i}>
          <span>{f.homeTeam}</span>{[f.homeTeam,f.awayTeam].map((name,k)=><input key={name} aria-label={"Goles de " + name}
            inputMode="numeric" placeholder="–" maxLength={2} value={scores[i]?.[k] ?? ""} onChange={e=>{
              if (!/^\d{0,2}$/.test(e.target.value)) return;
              const pair = [...(scores[i] ?? ["",""])];
              pair[k] = e.target.value;
              setScores({...scores,[i]:pair});
            }}/>)}
          <span>{f.awayTeam}</span>
        </div>)}
        {!!projected.length && <ol className="sim-table">{forecast.map(r=><li key={r.team} className={r===projectedClub?"gold":""}>
          <span>{r.position}º · {r.team}</span><b>{r.points} pts</b></li>)}</ol>}
      </div>}
    </>}
  </section>;
}
