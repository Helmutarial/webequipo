"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { useMatches } from "@/components/matches-context";
import Panel, { date } from "@/components/attendance-panel";

export default function Room() {
  const { session } = useAuth();
  const [token,setToken] = useState("");
  useEffect(()=>{
    const read=()=>setToken(location.hash.slice(1));
    read();
    window.addEventListener("hashchange",read);
    return ()=>window.removeEventListener("hashchange",read);
  },[]);
  return <main className="shell content-page rounds-page">
    <div className="page-intro"><div><span className="section-label">Área privada</span><h1>Vestuario<span>.</span></h1></div></div>
    {session || token ? <Suspense fallback={<p>Cargando…</p>}><Schedule token={token} key={token || session?.email}/></Suspense> :
      <Link className="squad-link" href="/iniciar-sesion">Inicia sesión para ver tu convocatoria →</Link>}
  </main>;
}

function Schedule({token}:{token:string}) {
  const {matches, loading} = useMatches();
  const games = matches.filter(m=>m.status==="upcoming").sort((a,b)=>a.date.localeCompare(b.date));
  const params=useSearchParams();
  const [picked,setPicked] = useState(params.get("partido") || "");
  const game = games.find(m=>m.id===picked) ?? games[0];
  const [history,setHistory] = useState(false);
  if (loading) return <p>Cargando partidos…</p>;
  if(token && (!game || game.id!==picked)) return <p>Este partido ya no admite respuestas.</p>;
  return <Panel token={token} key={game?.id} match={game?.id || ""} day={game?.date.slice(0,10) || ""} history={history} setHistory={setHistory}
    picker={game && token ? <h2>{game.opponent} · {date(game.date)} · {game.date.slice(11,16)}</h2> : game ? <select aria-label="Partido" value={game.id} onChange={e=>setPicked(e.target.value)}>
      {games.map(m=><option key={m.id} value={m.id}>{date(m.date)} · {m.opponent}</option>)}
    </select> : <p>No hay partidos pendientes.</p>}/>;
}
