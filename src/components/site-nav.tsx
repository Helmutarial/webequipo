"use client";

import { PendingBadge } from "./users-context";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "./auth-context";
import { useState } from "react";
import { useTeam } from "./team-context";

export default function SiteNav() {
  const { session, logout } = useAuth(); const { players } = useTeam(); const [open, setOpen] = useState(false); const closeMenu = () => setOpen(false);
  const accountPlayer = players.find((player) => player.id === session?.playerId);
  return <nav className="topbar shell site-nav"><Link className="brand" href="/" onClick={closeMenu}><Image src="/aldapan-256.png" alt="Escudo Aldapan Gora" width={42} height={42} className="crest small" priority /><span>ALDAPAN<br /><i>GORA</i></span></Link><button className="mobile-menu-button" aria-label="Abrir menú" aria-expanded={open} onClick={() => setOpen((current) => !current)}><span /><span /><span /></button><div className={open ? "navlinks mobile-open" : "navlinks"}><Link href="/equipo" onClick={closeMenu}>Jugadores</Link><div className="nav-season-group"><Link className="season-trigger" href="/jornadas" onClick={closeMenu}>Temporada</Link><div className="season-dropdown"><Link href="/jornadas" onClick={closeMenu}>Jornadas</Link><Link href="/amistosos" onClick={closeMenu}>Amistosos</Link><Link href="/clasificacion" onClick={closeMenu}>Clasificación</Link><Link href="/rankings" onClick={closeMenu}>Rankings</Link></div></div><Link href="/noticias" onClick={closeMenu}>Noticias</Link><Link href="/alineaciones" onClick={closeMenu}>Pizarra</Link>{session?.role==="ADMIN" && <Link href="/admin" onClick={closeMenu}>Junta <PendingBadge/></Link>}{session && <Link href="/vestuario" onClick={closeMenu}>Vestuario</Link>}</div>{session ? <div className="nav-session">{accountPlayer?.photo ? <img className="nav-user-photo" src={accountPlayer.photo} alt="" /> : <span className="nav-user-initial">{session.name.slice(0, 1)}</span>}<span>Hola, {session.name}</span><button onClick={logout}>Salir</button></div> : <Link className="menu-button" href="/iniciar-sesion">Iniciar sesión <span>↗</span></Link>}</nav>;
}
