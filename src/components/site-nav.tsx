"use client";

import { PendingBadge } from "./users-context";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "./auth-context";
import { useTeam } from "./team-context";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, CircleUserRound, Menu, Newspaper, Users, X } from "lucide-react";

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
      <span>{session?.playerView ? "Vista de jugador" : session ? "Hola, "+session.name : "Mi cuenta"}</span>
      {session?.role==="ADMIN" && !open && <PendingBadge/>}
    </button>
    <div hidden={!open} id="account-links" onClick={()=>setOpen(false)}>
      <Link href="/noticias"><Newspaper/>Noticias<ChevronRight/></Link>
      <Link href="/personal"><CircleUserRound/>Mi perfil<ChevronRight/></Link>
      <Link className="board-link" href="/comunidad"><Users/>Comunidad - Afición Gora</Link>
    </div>
  </div>;
}

export default function SiteNav() {
  const { session } = useAuth(); const { players } = useTeam();
  const accountPlayer = players.find((player) => player.id === session?.playerId);
  return <nav className="topbar shell site-nav"><Link className="brand" href="/"><Image unoptimized src="/club-crest.png?v=3" alt="Escudo Aldapan Gora" width={42} height={42} className="crest small" priority /><span>ALDAPAN<br /><i>GORA</i></span></Link><AccountMenu photo={accountPlayer?.photo}/></nav>;
}
