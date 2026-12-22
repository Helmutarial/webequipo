"use client";

import { Suspense, useState } from "react";
import { LegendEditor } from "@/components/legends";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { useMatches } from "@/components/matches-context";
import Panel, { date } from "@/components/attendance-panel";

export default function Room() {
  const { session } = useAuth();
  const [legends,showLegends] = useState(false);
  const admin = session?.role==="ADMIN";
  return <main className="shell content-page rounds-page">
    <div className="page-intro"><div><span className="section-label">Área privada</span><h1>Vestuario<span>.</span></h1></div></div>
    {admin && <nav className="club-switch squad-switch" aria-label="Vestuario">
      <button aria-pressed={!legends} onClick={()=>showLegends(false)}>Partidos y bajas</button>
      <button aria-pressed={legends} onClick={()=>showLegends(true)}>Leyendas del club</button>
    </nav>}
    {admin && legends ? <LegendEditor/> : session ? <Suspense fallback={<p>Cargando…</p>}><Schedule key={session?.email}/></Suspense> :
      <Link className="squad-link" href="/iniciar-sesion">Inicia sesión para ver tu convocatoria →</Link>}
  </main>;
}

function Schedule() {
  const {matches, loading} = useMatches();
  const games = matches.filter(m=>m.status==="upcoming").sort((a,b)=>a.date.localeCompare(b.date));
  const params=useSearchParams();
  const [picked,setPicked] = useState(params.get("partido") || "");
  const game = games.find(m=>m.id===picked) ?? games[0];
  const [history,setHistory] = useState(false);
  if (loading) return <p>Cargando partidos…</p>;
  return <Panel key={game?.id} match={game?.id || ""} day={game?.date.slice(0,10) || ""} history={history} setHistory={setHistory}
    picker={game ? <select aria-label="Partido" value={game.id} onChange={e=>setPicked(e.target.value)}>
      {games.map(m=><option key={m.id} value={m.id}>{date(m.date)} · {m.opponent}</option>)}
    </select> : <p>No hay partidos pendientes.</p>}/>;
}
