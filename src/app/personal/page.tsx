"use client";

import Link from "next/link";
import { Alerts } from "@/components/alerts";
import { useAuth } from "@/components/auth-context";
import { useTeam } from "@/components/team-context";

export default function Personal() {
  const { session } = useAuth();
  const { players } = useTeam();
  const player = players.find(p => p.id === session?.playerId);
  return <main className="shell content-page personal-page">
    <header>
      {player?.photo && <img src={player.photo} alt="" />}
      <div><span className="section-label">PERSONAL</span><h1>{session?.name || "Mi cuenta"}</h1></div>
    </header>
    <nav className="club-box" aria-label="Mi cuenta">
      {session ? <>
        {player && <Link href={"/equipo/" + player.id}>Mi ficha</Link>}
        <Link href="/vestuario">Vestuario</Link>
        {session.role === "ADMIN" && <Link href="/admin">Junta</Link>}
      </> : <>
        <Link href="/iniciar-sesion">Iniciar sesión</Link>
        <Link href="/crear-cuenta">Crear cuenta</Link>
      </>}
      <Link href="/instalar">Guía de instalación</Link>
    </nav>
    <Alerts inline />
  </main>;
}
