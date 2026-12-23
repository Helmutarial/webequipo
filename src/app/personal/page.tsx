"use client";

import Link from "next/link";
import { CalendarCheck, ChevronRight, ClipboardList, Newspaper, Shield, Contact, LogIn, UserPlus, Smartphone, LogOut } from "lucide-react";
import { ViewSwitch } from "@/components/view-switch";
import { PendingBadge } from "@/components/users-context";
import { Alerts } from "@/components/alerts";
import { useAuth } from "@/components/auth-context";
import { useTeam } from "@/components/team-context";

export default function Personal() {
  const { session, logout } = useAuth();
  const { players } = useTeam();
  const player = players.find(p => p.id === session?.playerId);
  return <main className="shell content-page personal-page">
    <header>
      {player?.photo && <img src={player.photo} alt="" />}
      <div><span className="section-label">PERSONAL</span><h1>{session?.name || "Mi cuenta"}</h1></div>
      {session && <button type="button" onClick={logout}><LogOut size={16} aria-hidden />Salir</button>}
    </header>
    <nav aria-label="Mi cuenta">
      <ViewSwitch/>
      {player && <Link href={"/equipo/" + player.id}><Contact aria-hidden />Mi ficha</Link>}
      {!session && <>
        <Link href="/iniciar-sesion"><LogIn aria-hidden />Iniciar sesión</Link>
        <Link href="/crear-cuenta"><UserPlus aria-hidden />Crear cuenta</Link>
      </>}
      <Link className="guide-link" href="/instalar"><Smartphone aria-hidden />Guía de instalación<ChevronRight aria-hidden /></Link>
    </nav>
    <h2>Club</h2>
    <nav aria-label="Club">
      <Link href="/noticias"><Newspaper aria-hidden />Noticias</Link>
      {session && <Link href="/vestuario"><CalendarCheck aria-hidden />Convocatorias</Link>}
      {session?.role === "ADMIN" && <Link href="/admin"><Shield aria-hidden />Administración <PendingBadge /></Link>}
      {session && <Link href="/personal/reclamaciones"><ClipboardList aria-hidden />Reclamaciones</Link>}
    </nav>
    <h2 id="avisos">Notificaciones</h2>
    <Alerts key={session?.email || "guest"} />
  </main>;
}
