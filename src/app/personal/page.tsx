"use client";

import Link from "next/link";
import { SlidersHorizontal, Calendar, CalendarCheck, ChevronRight, ClipboardList, BriefcaseBusiness, Contact, LogIn, UserPlus, Smartphone, LogOut } from "lucide-react";
import { ViewSwitch } from "@/components/view-switch";
import { PendingBadge } from "@/components/users-context";
import {ParticipationPanel} from "@/components/participation-panel";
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
      <div className="page-intro"><span className="section-label">{player?.name || session?.name || "Área personal"}</span><h1>Mi perfil<span>.</span></h1></div>
      {session && <button type="button" onClick={logout}><LogOut size={16} aria-hidden />Salir</button>}
    </header>
    <nav aria-label="Mi cuenta">
      <ViewSwitch/>
      {session?.playerId?.startsWith("legend:") && <Link href={"/equipo?vista=leyendas&leyenda="+encodeURIComponent(session.playerId.slice(7))}><Contact/>Mi ficha</Link>}
      {player && <Link href={"/equipo/" + player.id}><Contact aria-hidden />Mi ficha</Link>}
      {!session && <>
        <Link href="/iniciar-sesion"><LogIn aria-hidden />Iniciar sesión</Link>
        <Link href="/crear-cuenta"><UserPlus aria-hidden />Crear cuenta</Link>
      </>}
    </nav>
    {session && <><h2>Club</h2>
    <nav aria-label="Club">
      {session.role==="ADMIN" && <Link href="/admin"><BriefcaseBusiness aria-hidden />Administración <PendingBadge /></Link>}
      {session.role==="FAN"?<Link href="/comunidad"><CalendarCheck aria-hidden/>Comunidad</Link>:["ADMIN","BOARD"].includes(session.role)?<Link href="/vestuario"><SlidersHorizontal aria-hidden/>Participación</Link>:null}
      <Link href="/personal/agenda"><Calendar aria-hidden/>Agenda del club</Link>
      <Link href="/personal/reclamaciones"><ClipboardList aria-hidden />Reclamaciones</Link>
    </nav></>}
    {session?.playerId && !session.playerId.startsWith("legend:") && <details><summary>Encuestas del club</summary><ParticipationPanel tab="surveys" manage={false}/></details>}
    <h2 id="avisos">Notificaciones</h2>
    <Alerts key={session?.email || "guest"} />
    <nav className="guide-nav" aria-label="Instalación">
      <Link className="guide-link" href="/instalar"><Smartphone aria-hidden />Guía de instalación<ChevronRight aria-hidden /></Link>
    </nav>
  </main>;
}
