import Board from "../alineaciones/board";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

export default async function ModelPage() {
  const session = await getRequestSession();
  const db = await getDatabase();
  const member = session && await db.get(
    "SELECT users.role,users.playerId,players.name FROM users LEFT JOIN players ON players.id=users.playerId WHERE users.email=? AND users.status='APPROVED'", session.email
  );
  const model=member && await db.get("SELECT value FROM app_meta WHERE key='club_game_model'");
  return <Board key={session?.email || "guest"} admin={member?.role==="ADMIN" && session?.role==="ADMIN"} linked={!!member?.playerId}
    member={!!member} playerName={member?.name||session?.name} model={model?.value??""}/>;
}
