import { historicalFormations, matchMidfield, positions } from "./recorded-formations";
import type { Match } from "./matches";
import type { Player } from "./team";
import { isOpponentGoal, createPlayerResolver, calculateMatchMinutes, calculatePlayerStats } from "./player-stats";

export function squadStats(matches: Match[], players: Player[]) {
  const games = matches.filter(m => m.status === "finished" && m.competition.startsWith("Liga"))
    .sort((a,b) => a.date.localeCompare(b.date));
  const resolve = createPlayerResolver(players);
  const totals = calculatePlayerStats(games, players);
  const individuals = players.map(player => {
    const stats = totals.get(player.id)!;
    return { player, ...stats, contributions: stats.goals + stats.assists,
      wins: 0, played: 0, keyGoals: 0, keyAssists: 0,
      score: stats.minutes / 90 + stats.goals + stats.assists + 2 * stats.mvpCount };
  });
  const byId = new Map(individuals.map(p => [p.player.id,p]));
  const pairs = new Map<string,{ ids: string[]; minutes: number; games: number }>();
  type RecordByRole = { minutes:number; performance:number; awards:number };
  const positional = new Map<string, Map<string, RecordByRole>>();
  for (const game of games) {
    const margin = game.homeScore == null || game.awayScore == null ? null :
      (game.homeScore - game.awayScore) * (game.isHome === false ? -1 : 1);
    const goals = game.events.filter(event => event.type === "goal").sort((a,b) => a.minute-b.minute);
    const against = goals.filter(event => isOpponentGoal(game,event)).length;
    const complete = against === (game.isHome === false ? game.homeScore : game.awayScore)
      && goals.length - against === (game.isHome === false ? game.awayScore : game.homeScore)
      && goals.every(event => event.minute > 0 && !/sin registrar/i.test(event.detail ?? ""));
    if (complete) {
      let lead = 0;
      for (const goal of goals) {
        if (isOpponentGoal(game,goal)) { lead--; continue; }
        lead++; // Includes opponent own goals in favour of Aldapan.
        if (lead < 0 || lead > 2) continue;
        const scorer = byId.get(resolve(goal.player) ?? "");
        const assistant = byId.get(resolve(goal.relatedPlayer) ?? "");
        if (scorer) scorer.keyGoals++;
        if (assistant) assistant.keyAssists++;
      }
    }
    const rows = calculateMatchMinutes(game, players).filter(row => row.minutes > 0);
    const conceded = game.isHome === false ? game.homeScore : game.awayScore;
    const duration = game.duration || 90;
    const formation = matchMidfield(game.lineup ?? historicalFormations[game.id] ?? [], resolve);
    const roleByPlayer = new Map<string,string>();
    formation.forEach((line,i) => line.forEach((ref,j) => {
      const id = resolve(ref);
      if (id && positions[i]?.[j]) roleByPlayer.set(id,positions[i][j]);
    }));
    for (const row of rows) {
      const role = roleByPlayer.get(row.playerId);
      if (!role || row.role !== "Titular") continue;
      const records = positional.get(row.playerId) ?? new Map<string, RecordByRole>();
      positional.set(row.playerId, records);
      const record = records.get(role) ?? {minutes:0, performance:0, awards:0};
      records.set(role,record);
      record.minutes += row.minutes;
      const defensive = ["LI","DFC","LD","POR"].includes(role);
      const goalWeight = defensive ? 3 : ["MC","MCD"].includes(role) ? 2 : 1;
      if (defensive && conceded === 0 && row.minutes === duration) record.performance++;
      for (const event of game.events) {
        if (event.type === "mvp" && resolve(event.player) === row.playerId) record.awards++;
        if (event.type !== "goal" || event.minute > row.outMinute) continue;
        if (resolve(event.player) === row.playerId) record.performance += goalWeight;
        if (resolve(event.relatedPlayer) === row.playerId) record.performance++;
      }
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
        const pair = pairs.get(key) ?? { ids, minutes:0, games:0 };
        pair.minutes += overlap;
        pair.games++;
        pairs.set(key,pair);
      }
    }
  }
  const slots = positions.flat();
  const maxima = slots.map(role => {
    const records = [...positional.values()].flatMap(r => r.get(role) ?? []);
    return {
      minutes: Math.max(1,...records.map(r=>r.minutes)),
      performance: Math.max(1,...records.map(r=>r.performance)),
      awards: Math.max(1,...records.map(r=>r.awards))
    };
  });
  // Un estado por combinación de puestos ocupados. Recorrer en orden
  // descendente impide asignar al mismo jugador dos veces.
  type Team = { score:number; ids:(string|null)[]; filled:number };
  const teams: (Team|undefined)[] = Array(1 << slots.length);
  teams[0] = { score:0, ids:slots.map(()=>null), filled:0 };
  for (const [id,records] of positional) {
    for (let mask=teams.length-1; mask>=0; mask--) {
      const team = teams[mask];
      if (!team) continue;
      slots.forEach((role,i) => {
        const bit = 1 << i;
        const r = records.get(role);
        if (!r || (mask & bit)) return;
        const max = maxima[i];
        const score = team.score + .25*r.minutes/max.minutes + .60*r.performance/max.performance + .15*r.awards/max.awards;
        const next = mask | bit;
        if (teams[next] && teams[next]!.score >= score) return;
        const ids = [...team.ids];
        ids[i] = id;
        teams[next] = {score,ids,filled:team.filled+1};
      });
    }
  }
  const best = teams.reduce<Team>((best,t)=>t && (t.filled>best.filled || t.filled===best.filled && t.score>best.score) ? t : best,teams[0]!);
  let index = 0;
  const lineup = positions.map(line => line.map(()=>byId.get(best.ids[index++] ?? "") ?? null));
  return { individuals, pairs:[...pairs.values()].sort((a,b)=>b.minutes-a.minutes), lineup };
}
