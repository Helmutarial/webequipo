"use client";

import { useEffect, useState } from "react";
import { useTeam } from "./team-context";

import { NotebookPen } from "lucide-react";
import { TacticAction } from "./tactic-action";

type Note={body:string; updated:string; version:number; seen:number};

function NoteCard({player,name}:{player?:string;name?:string}){
  const [note,setNote]=useState<Note|null>();
  const [body,setBody]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    let active=true;
    fetch("/api/tactics"+(player?"?player="+encodeURIComponent(player):""),{cache:"no-store"})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(data=>{if(active){setNote(data);setBody(data?.body||"")}})
      .catch(()=>{if(active)setMessage("No se pudo consultar la nota.")});
    return ()=>{active=false};
  },[player]);
  async function save(){
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/tactics",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:player?"publish":"read",player,body,version:note?.version??0})});
      if(response.status===409){setMessage("La nota ha cambiado. Recarga para ver la última versión.");return;}
      if(!response.ok)throw Error();
      if(player){
        const data=await response.json();
        setNote(data);setBody(data.body);setMessage(data.body?"Nota publicada para "+name+".":"Nota retirada.");
      }else if(note)setNote({...note,seen:1});
    }catch{setMessage("No se pudo guardar. Inténtalo de nuevo.")}
    finally{setBusy(false)}
  }
  return <>
    {note===undefined ? !message && <p>Cargando…</p> : player ? <>
      <textarea aria-label={"Nota para "+name} maxLength={4000} value={body} placeholder="Escribe una indicación para este jugador…" disabled={busy} onChange={e=>{setBody(e.target.value);setMessage("")}}/>
      <button className="club-action" disabled={busy || body.trim()===(note?.body||"")} onClick={save}>
        {body.trim()?"Publicar para "+name:"Retirar nota"}
      </button>
    </> : !note?.body ? <div className="tactic-status"><NotebookPen aria-hidden/>Aún no tienes indicaciones personales.</div> : <>
      <small>{new Date(note.updated).toLocaleDateString("es-ES")} · {note.seen?"Leída":"Nueva"}</small>
      <p>{note.body}</p>
      {!note.seen && <button className="club-action" disabled={busy} onClick={save}>Marcar como leída</button>}
    </>}
    <div role="status">{message}</div>
  </>;
}

export function TacticalNotes({admin,linked}:{admin:boolean;linked:boolean}){
  const {players}=useTeam();
  const [target,setTarget]=useState("");
  const player=players.find(p=>p.id===target);
  return <section className="tactic-stack tactical-notes">
    {linked && <section className="club-box tactic-card"><p>La junta compartirá aquí consejos para tu posición y detalles de tu juego que puedes potenciar o mejorar.</p><NoteCard/></section>}
    {admin && <TacticAction title="Publicar indicaciones">
      <p>Solo la Junta y el jugador podrán leer la nota. Cada publicación sustituye la anterior y avisa al jugador si tiene activados los avisos de convocatorias. Para retirarla, borra el texto y pulsa Retirar nota.</p>
      <select aria-label="Destinatario" value={target} onChange={e=>setTarget(e.target.value)}>
        <option value="">Elige jugador</option>
        {players.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {player && <NoteCard key={target} player={target} name={player.name}/>}
    </TacticAction>}
  </section>;
}
