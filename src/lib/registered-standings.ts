import type { Match } from "@/lib/matches";
import { getStandings } from "@/lib/season-utils";
import type { OfficialCompetition, OfficialMatch } from "@/lib/madrid-competition";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toUpperCase();

export function registeredFixtures(official: OfficialCompetition, matches: Match[], season: string) {
  return official.matches.filter(f => ![f.homeTeam, f.awayTeam].some(t => normalize(t).startsWith("DESCANS"))).map(f => {
    const home = normalize(f.homeTeam).includes("ALDAPAN");
    if (!home && !normalize(f.awayTeam).includes("ALDAPAN")) return f;
    const opponent = normalize(home ? f.awayTeam : f.homeTeam);
    const game = matches.find(m => m.season === season && m.competition.startsWith("Liga") && m.status === "finished" &&
      m.date.slice(0, 10) === f.date && normalize(m.opponent) === opponent);
    const sameOrder = (game?.isHome !== false) === home;
    return { ...f, homeScore: (sameOrder ? game?.homeScore : game?.awayScore) ?? null,
      awayScore: (sameOrder ? game?.awayScore : game?.homeScore) ?? null };
  });
}

export function standingsWithRegisteredResults(official: OfficialCompetition | null, matches: Match[], season: string) {
  if (!official?.standings.length) return getStandings(matches, season);
  return tableFromFixtures(official, registeredFixtures(official, matches, season));
}

export function tableFromFixtures(official: OfficialCompetition, fixtures: OfficialMatch[]) {
  const table = new Map(official.standings.map((team) => [team.team, { ...team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }]));
  const addResult = (homeTeam: string, awayTeam: string, homeScore: number, awayScore: number) => {
    const home = table.get(homeTeam); const away = table.get(awayTeam); if (!home || !away) return;
    home.played += 1; away.played += 1; home.goalsFor += homeScore; home.goalsAgainst += awayScore; away.goalsFor += awayScore; away.goalsAgainst += homeScore;
    if (homeScore === awayScore) { home.drawn += 1; away.drawn += 1; home.points += 1; away.points += 1; }
    else { const winner = homeScore > awayScore ? home : away; const loser = winner === home ? away : home; winner.won += 1; loser.lost += 1; winner.points += 3; }
  };
  for (const fixture of fixtures) {
    const { homeScore, awayScore } = fixture;
    if (homeScore !== null && awayScore !== null) addResult(fixture.homeTeam, fixture.awayTeam, homeScore, awayScore);
  }
  return [...table.values()].sort((a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor || a.team.localeCompare(b.team)).map((team, index) => ({ ...team, position: index + 1 }));
}
