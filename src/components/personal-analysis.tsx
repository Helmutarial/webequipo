import { useState } from "react";
import { ChevronDown, LockKeyhole, NotebookPen } from "lucide-react";

export function PersonalAnalysis({matchId}:{matchId:string}) {
  const [body,setBody]=useState("");
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const url="/api/partidos/"+encodeURIComponent(matchId)+"/analisis-personal";

  async function load() {
    if(ready || busy) return;
    setBusy(true);setMessage("");
    try {
      const response=await fetch(url,{cache:"no-store"});
      if(!response.ok) throw Error();
      setBody((await response.json()).body);setReady(true);
    } catch {setMessage("No se pudo cargar tu análisis.");}
    finally {setBusy(false);}
  }
  async function save() {
    setBusy(true);setMessage("");
    try {
      const response=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({body})});
      if(!response.ok) throw Error();
      setMessage("Análisis guardado.");
    } catch {setMessage("No se pudo guardar tu análisis. Vuelve a intentarlo.");}
    finally {setBusy(false);}
  }
  return <details className="fixture-report personal-analysis" onToggle={e=>{if(e.currentTarget.open)void load();}}>
    <summary><NotebookPen/>Análisis personal <small><LockKeyhole size={12}/> Privado</small><ChevronDown/></summary>
    <form onSubmit={e=>{e.preventDefault();void save();}}>
      <label>¿Cómo has visto tu partido?<textarea disabled={!ready||busy} maxLength={3000} value={body} onChange={e=>{setBody(e.target.value);setMessage("");}}/></label>
      {ready?<button className="club-action" disabled={busy}>Guardar análisis</button>:<button className="club-action" type="button" disabled={busy} onClick={load}>{busy?"Cargando…":"Volver a cargar"}</button>}
      {message && <small role="status">{message}</small>}
    </form>
  </details>;
}
