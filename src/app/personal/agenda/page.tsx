"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMatches } from "@/components/matches-context";

const monthName = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" });
const keyOf = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");

export default function Agenda() {
  const { matches, loading } = useMatches();
  const [selected, select] = useState(() => new Date());
  const year = selected.getFullYear(), month = selected.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month+1, 0).getDate();
  const dayKey = keyOf(selected);
  const games = matches.filter(m => m.date.slice(0,10) === dayKey);
  return <main className="shell content-page agenda-page">
    <Link className="text-link" href="/personal">← Volver a Mi perfil</Link>
    <div className="page-intro"><div><span className="section-label">Mi perfil</span><h1>Agenda del club<span>.</span></h1></div></div>
    <section className="agenda-month" aria-label="Calendario mensual">
      <header><h2>{monthName.format(selected)}</h2><button onClick={()=>select(new Date())}>Hoy</button>
        <button aria-label="Mes anterior" onClick={()=>select(new Date(year,month-1,1))}><ChevronLeft/></button>
        <button aria-label="Mes siguiente" onClick={()=>select(new Date(year,month+1,1))}><ChevronRight/></button></header>
      <div className="agenda-grid">{["L","M","X","J","V","S","D"].map(d=><b key={d}>{d}</b>)}
        {Array.from({length:offset},(_,i)=><span key={"blank"+i}/>)}
        {Array.from({length:count},(_,i)=>{
          const day = new Date(year,month,i+1), key = keyOf(day);
          const events = matches.filter(m=>m.date.slice(0,10)===key);
          return <button key={key} aria-pressed={key===dayKey} aria-label={[day.toLocaleDateString("es-ES"),...events.map(m=>m.opponent || "Descanso")].join(", ")} onClick={()=>select(day)}>
            {i+1}{events.map(m=><small key={m.id}>{m.status==="bye"?"Descanso":m.opponent}</small>)}</button>;
        })}
      </div>
    </section>
    <section className="agenda-day" aria-live="polite"><h2>{selected.toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"})}</h2>
      {loading ? <p>Cargando partidos…</p> : !games.length ? <p>Sin partidos este día.</p> : games.map(m=><article key={m.id}><small>{m.competition}</small>
        <strong>{m.status==="bye"?"Descanso":m.isHome===false?m.opponent+" · Aldapan Gora":"Aldapan Gora · "+m.opponent}</strong>
        <span>{m.status==="finished" && m.homeScore!=null && m.awayScore!=null ? m.homeScore+" – "+m.awayScore : m.date.slice(11,16)} · {m.venue}</span>
      </article>)}
    </section>
  </main>;
}
