import type { Match } from "./matches";
import type { Player } from "./team";
import { calculateMatchMinutes, calculatePlayerStats } from "./player-stats";

export function squadStats(matches: Match[], players: Player[]) {
  const games = matches.filter(m => m.status === "finished" && m.competition.startsWith("Liga"))
    .sort((a,b) => a.date.localeCompare(b.date));
  const totals = calculatePlayerStats(games, players);
  const individuals = players.map(player => {
    const stats = totals.get(player.id)!;
    return { player, ...stats, contributions: stats.goals + stats.assists,
      wins: 0, played: 0, goalsWithPoints: 0, assistsWithPoints: 0,
      score: stats.minutes / 90 + stats.goals + stats.assists + 2 * stats.mvpCount };
  });
  const byId = new Map(individuals.map(p => [p.player.id,p]));
  const pairs = new Map<string,{ names: string; minutes: number; games: number }>();
  for (const game of games) {
    const margin = game.homeScore == null || game.awayScore == null ? null :
      (game.homeScore - game.awayScore) * (game.isHome === false ? -1 : 1);
    if (margin !== null && margin >= 0) {
      for (const [id, stats] of calculatePlayerStats([game], players)) {
        const row = byId.get(id)!;
        row.goalsWithPoints += stats.goals;
        row.assistsWithPoints += stats.assists;
      }
    }
    const rows = calculateMatchMinutes(game, players).filter(row => row.minutes > 0);
    for (const [index,row] of rows.entries()) {
      const current = byId.get(row.playerId)!;
      if (margin !== null) {
        current.played++;
        if (margin > 0) current.wins++;
      }
      for (const partner of rows.slice(index+1)) {
        const overlap = Math.min(row.outMinute,partner.outMinute) - Math.max(row.inMinute,partner.inMinute);
        if (overlap <= 0) continue;
        const ids = [row.playerId, partner.playerId].sort();
        const key = JSON.stringify(ids);
        const pair = pairs.get(key) ?? { names: ids.map(id=>byId.get(id)!.player.name).join(" · "), minutes:0, games:0 };
        pair.minutes += overlap;
        pair.games++;
        pairs.set(key,pair);
      }
    }
  }
  const available = individuals.filter(row=>row.minutes>0).sort((a,b)=>b.score-a.score || b.minutes-a.minutes);
  const take = (regex: RegExp, count: number) => {
    const chosen = available.filter(r=>regex.test(r.player.id === "Jones" ? "LD" : r.player.position)).slice(0,count);
    for (const p of chosen) available.splice(available.indexOf(p),1);
    return chosen;
  };
  const keeper = take(/\bPOR\b/,1);
  const right = take(/\bLD\b/,1);
  const left = take(/\bLI\b/,1);
  const centre = take(/\bDFC\b/,2);
  const back = [...left,...centre,...right];
  const striker = take(/\bDC\b/,1);
  const wideLeft = take(/\bMI\b/,1);
  const wideRight = take(/\bMD\b/,1);
  const front = [...wideLeft,...take(/\bMP\b/,1),...wideRight];
  const midfield = take(/\bMC[D]?\b/,2);
  return { individuals, pairs:[...pairs.values()].sort((a,b)=>b.minutes-a.minutes),
    lineup:[striker,front,midfield,back,keeper] };
}
