"use client";

import { useState } from "react";
import { Laurel } from "@/components/laurel";
import Link from "next/link";
import { useTeam } from "@/components/team-context";

export default function TeamPage() {
  const [legends,setLegends] = useState(false);
  const { players } = useTeam();
  const activePlayers = players.filter((player) => player.active);
  return <main className="content-page shell squad-page"><div className="page-intro"><span className="section-label">PLANTILLA 2026/27</span><h1>Jugadores<span>.</span></h1><p>Cada dorsal tiene su historia. Conoce a quienes defienden nuestros colores, sus números y lo que nos hace un equipo.</p></div>
    <nav className="club-switch squad-switch" aria-label="Plantilla">
      <button aria-pressed={!legends} onClick={()=>setLegends(false)}>Plantilla actual</button>
      <button aria-pressed={legends} onClick={()=>setLegends(true)}>Leyendas del club</button>
    </nav>
    {legends ? <section className="legends" aria-label="Leyendas del club">
      {["Zuha","Saúl","Beltranes"].map(name=><article key={name}>
        <Laurel/><h2>{name}</h2>
      </article>)}
    </section> : <div className="team-grid">{activePlayers.map((player) => <Link className="team-card" href={`/equipo/${player.id}`} key={player.id}><div className="team-card-photo">{player.photo ? <img src={player.photo} alt={player.name} /> : <span>{player.name.slice(0, 1)}</span>}<b>{player.number ? `#${player.number}` : "Sin dorsal"}</b></div><div className="team-card-info"><span>{player.position}</span><h2>{player.name}</h2><p>“{player.alias}”</p><strong>Ver perfil →</strong></div></Link>)}</div>}
  </main>;
}
