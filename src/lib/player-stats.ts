export const MIN_PER_90_MATCHES = 3;
import { Match } from "@/lib/matches";
import { Player } from "@/lib/team";

type DefensiveStats = { conceded:number; defensiveMinutes:number; cleanSheets:number };
type PlayerTotals = DefensiveStats & Pick<Player, "goals" | "assists" | "appearances" | "minutes" | "starterAppearances" | "substituteAppearances" | "mvpCount">;
type PlayerReference = string | Pick<Player, "id" | "name" | "alias">;

const emptyTotals = (): PlayerTotals => ({
  conceded:0, defensiveMinutes:0, cleanSheets:0,
  goals: 0,
  assists: 0,
  appearances: 0,
  minutes: 0,
  starterAppearances: 0,
  substituteAppearances: 0,
  mvpCount: 0,
});

const simplifyPlayerReference = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
const canonicalPlayerReference = (value: string) => {
  const normalized = simplifyPlayerReference(value);
  if (["jones", "danieljones", "danjones"].includes(normalized)) return "dan";
  if (normalized === "juamna") return "juanma";
  return normalized;
};

export function createPlayerResolver(players: PlayerReference[]) {
  const playerIds = players.map((player) => typeof player === "string" ? player : player.id);
  const exactIds = new Set(playerIds);
  const normalized = new Map<string, string>();
  const suffixes = new Map<string, string[]>();
  const register = (reference: string, id: string) => {
    const key = canonicalPlayerReference(reference);
    if (!key) return;
    if (!normalized.has(key)) normalized.set(key, id);
    const suffix = canonicalPlayerReference(reference.split("-").at(-1) || reference);
    suffixes.set(suffix, [...new Set([...(suffixes.get(suffix) || []), id])]);
  };
  for (const player of players) {
    const id = typeof player === "string" ? player : player.id;
    register(id, id);
    if (typeof player !== "string") {
      register(player.name, id);
      register(player.alias, id);
    }
  }
  return (reference: string | undefined) => {
    if (!reference) return undefined;
    if (exactIds.has(reference)) return reference;
    const normalizedReference = canonicalPlayerReference(reference);
    if (normalized.has(normalizedReference)) return normalized.get(normalizedReference);
    const candidates = suffixes.get(normalizedReference) || [];
    return candidates.length === 1 ? candidates[0] : undefined;
  };
}

export function isOpponentGoal(match:Match,event:Match["events"][number]) {
  const scorer = simplifyPlayerReference(event.player);
  return event.type === "goal" && !!scorer && [match.opponent,match.opponentShort,"rival"].some(ref => simplifyPlayerReference(ref) === scorer);
}

export function calculatePlayerStats(matches: Match[], players: PlayerReference[], options: { season?: string; leagueOnly?: boolean } = {}) {
  const playerIds = players.map((player) => typeof player === "string" ? player : player.id);
  const resolvePlayer = createPlayerResolver(players);
  const totals = new Map<string, PlayerTotals>();
  for (const playerId of playerIds) totals.set(playerId, emptyTotals());

  const add = (playerId: string, field: keyof PlayerTotals, value = 1) => {
    const playerTotals = totals.get(playerId);
    if (!playerTotals) return;
    playerTotals[field] += value;
  };

  for (const match of matches.filter((item) => item.status === "finished" && (!options.season || item.season === options.season) && (!options.leagueOnly || item.competition.startsWith("Liga")))) {
    const rows = matchMinutes(match, resolvePlayer);
    const score = match.isHome === false ? match.homeScore : match.awayScore;
    const goals = match.events.filter(event => isOpponentGoal(match,event));
    const complete = goals.length === score && goals.every(g=>g.minute>0 && !/sin registrar/i.test(g.detail ?? ""));
    // Preserve acta order for a goal and substitution recorded in the same minute.
    const duration=match.duration || 90;
    const onField=new Map<string,number>();
    const stints=new Map<string,number>();
    const conceded=new Map<string,number>();
    const changed=new Set<string>();
    for (const ref of match.starters) {
      const id=resolvePlayer(ref);
      if(id) onField.set(id,0);
    }
    function leave(id:string|undefined,minute:number) {
      if(!id || !onField.has(id)) return;
      stints.set(id,(stints.get(id) ?? 0)+minute-onField.get(id)!);
      onField.delete(id);
    }
    for (const event of [...match.events].sort((a,b)=>a.minute-b.minute)) {
      const minute=Math.max(0,Math.min(event.minute,duration));
      const id=resolvePlayer(event.player);
      if(event.type==="substitution" || event.type==="red") {
        const out=event.type==="red"?id:resolvePlayer(event.relatedPlayer);
        if(out) changed.add(out);
        leave(out,minute);
        if(event.type==="substitution" && id && !onField.has(id)) {
          changed.add(id);
          onField.set(id,minute);
        }
      } else if(isOpponentGoal(match,event)) {
        for(const active of onField.keys()) conceded.set(active,(conceded.get(active) ?? 0)+1);
      }
    }
    for(const id of onField.keys()) leave(id,duration);
    for(const [id,minutes] of stints) {
      const full=minutes===duration && !changed.has(id);
      // The final score alone settles a shutout or an uninterrupted full appearance.
      if(score==null || minutes<=0 || !(complete || full || score===0)) continue;
      const against=full || score===0 ? score : conceded.get(id) ?? 0;
      add(id,"conceded",against);
      add(id,"defensiveMinutes",minutes);
      if(minutes>=60 && against===0) add(id,"cleanSheets");
    }
    for (const row of rows) {
      if (row.minutes <= 0) continue;
      add(row.playerId, "appearances");
      add(row.playerId, row.role === "Titular" ? "starterAppearances" : "substituteAppearances");
      add(row.playerId, "minutes", row.minutes);
    }

    for (const event of match.events) {
      const playerId = resolvePlayer(event.player);
      const relatedPlayer = resolvePlayer(event.relatedPlayer);
      // La asistencia pertenece al jugador relacionado, aunque el goleador no
      // sea el jugador cuya ficha estamos calculando.
      if (event.type === "goal" && relatedPlayer) add(relatedPlayer, "assists");
      if (!playerId) continue;
      if (event.type === "goal") add(playerId, "goals");
      if (event.type === "mvp") add(playerId, "mvpCount");
    }
  }

  return totals;
}

export function calculateMatchMinutes(match: Match, players: PlayerReference[]) {
  return matchMinutes(match, createPlayerResolver(players));
}

function matchMinutes(match: Match, resolvePlayer: ReturnType<typeof createPlayerResolver>) {
  const duration = match.duration || 90;
  const substitutions = match.events.filter((event) => event.type === "substitution");
  const enteringMinutes = new Map(substitutions.map((event) => [resolvePlayer(event.player), event.minute]).filter(([playerId]) => Boolean(playerId)) as [string, number][]);
  const leavingMinutes = new Map<string, number>();
  const redCards = new Map<string, number>();
  for (const event of match.events) {
    if (event.type !== "red" && event.type !== "substitution") continue;
    const playerId = resolvePlayer(event.type === "red" ? event.player : event.relatedPlayer);
    if (playerId && event.type === "red") redCards.set(playerId, event.minute);
    if (playerId) leavingMinutes.set(playerId, Math.max(0, Math.min(event.minute, leavingMinutes.get(playerId) ?? duration)));
  }
  const rows = new Map<string, { playerId: string; role: "Titular" | "Suplente"; inMinute: number; outMinute: number; minutes: number }>();

  for (const reference of match.starters) {
    const playerId = resolvePlayer(reference); if (!playerId) continue;
    const outMinute = leavingMinutes.get(playerId) ?? duration;
    rows.set(playerId, { playerId, role: "Titular", inMinute: 0, outMinute, minutes: Math.max(0, outMinute) });
  }

  for (const reference of match.substitutes) {
    const playerId = resolvePlayer(reference); if (!playerId || !enteringMinutes.has(playerId)) continue;
    const inMinute = enteringMinutes.get(playerId) ?? duration;
    const outMinute = leavingMinutes.get(playerId) ?? duration;
    rows.set(playerId, { playerId, role: "Suplente", inMinute, outMinute, minutes: Math.max(0, outMinute - inMinute) });
  }

  return [...rows.values()]
    .map(row => ({ ...row, dismissed: redCards.get(row.playerId) === row.outMinute }))
    .sort((a, b) => (a.role === "Titular" ? 0 : 1) - (b.role === "Titular" ? 0 : 1) || b.minutes - a.minutes);
}

export function cleanSheetWeight(position:string) {
  const role=position.trim().toUpperCase().split(/[\s/,–-]+/)[0];
  if (/^(POR|PT|GK|DF|LI|LD|CAR|DEF|LAT)/.test(role)) return 3;
  if (/^(M|CENTRO|VOL)/.test(role)) return 2;
  if (/^(DC|DEL|EI|ED|EXT|SD|ATA)/.test(role)) return 1;
  return 0;
}
