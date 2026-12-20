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
      wins: 0, played: 0, goalsRun: 0, assistsRun: 0, bestGoals: 0, bestAssists: 0,
      score: stats.minutes / 90 + stats.goals + stats.assists + 2 * stats.mvpCount };
  });
  const byId = new Map(individuals.map(p => [p.player.id,p]));
  const pairs = new Map<string,{ names: string; minutes: number; games: number }>();
  for (const game of games) {
    const stats = calculatePlayerStats([game], players);
    const rows = calculateMatchMinutes(game, players).filter(row => row.minutes > 0);
    for (const [index,row] of rows.entries()) {
      const current = byId.get(row.playerId)!;
      const item = stats.get(row.playerId)!;
      if (game.homeScore !== null && game.awayScore !== null) {
        current.played++;
        if ((game.homeScore - game.awayScore) * (game.isHome === false ? -1 : 1) > 0) current.wins++;
      }
      current.goalsRun = item.goals ? current.goalsRun + 1 : 0;
      current.assistsRun = item.assists ? current.assistsRun + 1 : 0;
      current.bestGoals = Math.max(current.bestGoals,current.goalsRun);
      current.bestAssists = Math.max(current.bestAssists,current.assistsRun);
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
