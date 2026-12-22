import Link from "next/link";
import GamePlan from "@/components/game-plan";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

export default async function ModelPage() {
  const session = await getRequestSession();
  const member = session && await (await getDatabase()).get(
    "SELECT 1 FROM users WHERE email=? AND status='APPROVED'", session.email
  );
  return <main className="shell content-page pizarra-page model-page">
    {member ? <GamePlan /> : <section className="club-box">
      <h1>Modelo de juego</h1>
      <p>Entra con tu cuenta aprobada para consultar el plan de juego del equipo.</p>
      <Link href="/iniciar-sesion" className="text-link">Iniciar sesión →</Link>
    </section>}
  </main>;
}
