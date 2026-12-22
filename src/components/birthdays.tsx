"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cake } from "lucide-react";

type Birthday = {id:string;name:string};

export function Birthdays() {
  const [today,setToday] = useState<Birthday[]>([]);
  const [date,setDate] = useState("");
  const [reminders,setReminders] = useState(false);
  const [ready,setReady] = useState(false);
  const [message,setMessage] = useState("");

  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/birthdays",{signal:controller.signal,cache:"no-store"}).then(response=>response.json()).then(data=>{
      setDate(data.date);
      setReminders(data.reminders);
      setToday(data.today);
      setReady(true);
    }).catch(()=>{if(!controller.signal.aborted) setMessage("No se pudieron cargar los cumpleaños.")});
    return ()=>controller.abort();
  },[]);

  async function save() {
    setReady(false);
    setMessage("");
    try {
      const result = await fetch("/api/birthdays",{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({date,reminders})});
      if(!result.ok) throw Error();
      const data = await (await fetch("/api/birthdays",{cache:"no-store"})).json();
      setToday(data.today);
      setMessage("Preferencias guardadas.");
    } catch { setMessage("Comprueba la fecha y vuelve a intentarlo."); }
    finally { setReady(true); }
  }

  return <section id="cumpleanos" className="club-box birthdays">
    <h2><Cake size={19} aria-hidden /> Cumpleaños</h2>
    {today.length>0 && <div>¡Feliz cumpleaños, {today.map((p,i)=><span key={p.id}>
      {i>0 && ", "}<Link className="text-link" href={"/equipo/"+p.id}>{p.name}</Link>
    </span>)}!</div>}
    <details>
      <summary>Mi cumpleaños y recordatorios</summary>
      <p>Revisa el día y el mes de tu ficha. El equipo verá tu nombre el día de tu cumpleaños. Puedes cambiar o quitar la fecha y guardar cuando quieras.</p>
      <label>Día y mes
        <input aria-label="Día y mes" placeholder="DD/MM" inputMode="numeric" maxLength={5}
          value={date.split("-").reverse().join("/")}
          onChange={e=>{
            const digits=e.target.value.replace(/\D/g,"").slice(0,4);
            setDate(digits.length>2 ? digits.slice(2)+"-"+digits.slice(0,2) : digits);
            setMessage("");
          }}/>
      </label>
      {date && <button onClick={()=>{setDate("");setMessage("Pulsa Guardar para quitar la fecha.")}}>Quitar fecha</button>}
      <label><input type="checkbox" checked={reminders} onChange={e=>{setReminders(e.target.checked);setMessage("")}}/>Avisarme de los cumpleaños del equipo</label>
      <p>Activa también los avisos de convocatorias con tu cuenta en este móvil.</p>
      <button className="club-action" disabled={!ready} onClick={save}>Guardar</button>
    </details>
    <div role="status">{message}</div>
  </section>;
}
