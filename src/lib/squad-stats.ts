import type { Match } from "./matches";
import type { Player } from "./team";
import { createPlayerResolver, calculateMatchMinutes, calculatePlayerStats } from "./player-stats";

export function squadStats(matches: Match[], players: Player[]) {
  const games = matches.filter(m => m.status === "finished" && m.competition.startsWith("Liga"))
    .sort((a,b) => a.date.localeCompare(b.date));
  const resolve = createPlayerResolver(players);
  const totals = calculatePlayerStats(games, players);
  const individuals = players.map(player => {
    const stats = totals.get(player.id)!;
    return { player, ...stats, contributions: stats.goals + stats.assists,
      keeperGames: 0, keeperMinutes: 0, conceded: 0, cleanSheets: 0,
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
    // Legacy sheets list the keeper first. The pitch editor stores POR in the fifth row.
    const keeperId = resolve(game.lineup ? game.lineup[4]?.[0] : game.starters[0]);
    const keeper = keeperId && byId.get(keeperId);
    const conceded = game.isHome === false ? game.homeScore : game.awayScore;
    const duration = game.duration || 90;
    if (keeper && margin !== null && conceded !== null &&
        rows.some(r => r.playerId === keeperId && r.minutes === duration && r.role === "Titular")) {
      keeper.keeperGames++;
      keeper.keeperMinutes += duration;
      keeper.conceded += conceded;
      if (conceded === 0) keeper.cleanSheets++;
    }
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
  // Reubicar al polivalente si un compañero solo puede ocupar su puesto.
  const roles = [["DC"],["EI|MI","MP|MCO","ED|MD"],["MC|MCD","MC|MCD"],["LI","DFC","DFC","LD"],["POR"]];
  const slots = roles.flat().map(role => new RegExp("\\b(?:"+role+")\\b","i"));
  const chosen = new Map<number,typeof available[number]>();
  function place(row: typeof available[number], visited: Set<number>): boolean {
    const position = row.player.id === "Jones" && row.player.position === "Jugador" ? "LD" : row.player.position;
    for (const [i, role] of slots.entries()) {
      if (visited.has(i) || !role.test(position)) continue;
      visited.add(i);
      const current = chosen.get(i);
      if (!current || place(current,visited)) {
        chosen.set(i,row);
        return true;
      }
    }
    return false;
  }
  for (const row of available) place(row,new Set());
  let index = 0;
  const lineup = roles.map(line => line.flatMap(() => chosen.get(index++) ?? []));
  return { individuals, pairs:[...pairs.values()].sort((a,b)=>b.minutes-a.minutes), lineup };
}
