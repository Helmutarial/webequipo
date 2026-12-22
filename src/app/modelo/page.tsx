import Board from "../alineaciones/board";
import Link from "next/link";
import GamePlan from "@/components/game-plan";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

export default async function ModelPage() {
  const session = await getRequestSession();
  const member = session && await (await getDatabase()).get(
    "SELECT role,playerId FROM users WHERE email=? AND status='APPROVED'", session.email
  );
  return <Board key={session?.email || "guest"} admin={member?.role==="ADMIN"} linked={!!member?.playerId}
    plan={member ? <GamePlan /> : <section className="club-box">
      <h2>Modelo de juego</h2>
      <p>Entra con tu cuenta aprobada para consultar el plan de juego del equipo.</p>
      <Link href="/iniciar-sesion" className="text-link">Iniciar sesión →</Link>
    </section>}/>;
}
