"use client";

import { PendingBadge } from "./users-context";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "./auth-context";
import { useTeam } from "./team-context";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, CircleUserRound, Menu, Newspaper, ShieldCheck, X, Users } from "lucide-react";

function AccountMenu({photo}:{photo?:string}) {
  const { session } = useAuth();
  const [open,setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  useEffect(()=>setOpen(false),[path]);
  useEffect(()=>{
    if (!open) return;
    function outside(event:Event) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event:KeyboardEvent) {
      if(event.key==="Escape") { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open]);
  return <div ref={menu} className="account-menu">
    <button ref={trigger} aria-expanded={open} aria-controls="account-links" onClick={()=>setOpen(!open)}>
      {open ? <X/> : <Menu/>}
      {photo ? <img className="nav-user-photo" src={photo} alt=""/> : <CircleUserRound/>}
      <span>{session ? "Hola, "+session.name : "Mi cuenta"}</span>
      {session?.role==="ADMIN" && !open && <PendingBadge/>}
    </button>
    <div hidden={!open} id="account-links" onClick={()=>setOpen(false)}>
      <Link href="/noticias"><Newspaper/>Noticias<ChevronRight/></Link>
      <Link href="/personal"><CircleUserRound/>{session ? "Mi perfil" : "Mi cuenta"}<ChevronRight/></Link>
      <Link href="/personal#avisos"><Bell/>Notificaciones<ChevronRight/></Link>
      {session && <Link href="/vestuario"><Users/>Vestuario<ChevronRight/></Link>}
      {session?.role==="ADMIN" && <Link className="board-link" href="/admin"><ShieldCheck/>Administración <PendingBadge/><ChevronRight/></Link>}
    </div>
  </div>;
}

export default function SiteNav() {
  const { session, logout } = useAuth(); const { players } = useTeam();
  const accountPlayer = players.find((player) => player.id === session?.playerId);
  return <nav className="topbar shell site-nav"><Link className="brand" href="/"><Image src="/aldapan-256.png" alt="Escudo Aldapan Gora" width={42} height={42} className="crest small" priority /><span>ALDAPAN<br /><i>GORA</i></span></Link><AccountMenu photo={accountPlayer?.photo}/><div className="navlinks"><Link href="/equipo">Plantilla</Link><div className="nav-season-group"><Link className="season-trigger" href="/jornadas">Temporada</Link><div className="season-dropdown"><Link href="/jornadas">Jornadas</Link><Link href="/amistosos">Amistosos</Link><Link href="/clasificacion">Clasificación</Link><Link href="/rankings">Rankings</Link><Link href="/modelo" prefetch={false}>Modelo</Link><Link href="/personal">Mi perfil</Link></div></div><Link href="/noticias">Noticias</Link><Link href="/alineaciones">Pizarra</Link>{session?.role==="ADMIN" && <Link href="/admin">Junta <PendingBadge/></Link>}{session && <Link href="/vestuario">Vestuario</Link>}</div>{session ? <div className="nav-session">{accountPlayer?.photo ? <img className="nav-user-photo" src={accountPlayer.photo} alt="" /> : <span className="nav-user-initial">{session.name.slice(0, 1)}</span>}<span>Hola, {session.name}</span><button onClick={logout}>Salir</button></div> : <Link className="menu-button" href="/iniciar-sesion">Iniciar sesión <span>↗</span></Link>}</nav>;
}
