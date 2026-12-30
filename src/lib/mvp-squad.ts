import type {Database} from "sqlite";
import {createPlayerResolver} from "./player-stats";
export async function ballotSquad(db:Database,match:{id:string;starters:string;substitutes:string}){
  if(await db.get("SELECT 1 FROM attendance_final WHERE match_id=?",match.id)){
    const rows=await db.all("SELECT player_id FROM match_responses WHERE match_id=? AND confirmation='Confirmado'",match.id);
    return rows.map(r=>String(r.player_id));
  }
  // The recorded match sheet also identifies called-up players, including unused substitutes.
  const resolve=createPlayerResolver(await db.all("SELECT id,name,alias FROM players"));
  const names:string[]=[...JSON.parse(match.starters),...JSON.parse(match.substitutes)];
  return [...new Set(names.map(resolve).filter((id):id is string=>!!id))];
}
