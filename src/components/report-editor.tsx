"use client";

import {useState} from "react";

import {instructions,parseReport,sections,type Entry,type Report,type Snapshot,type Version} from "@/lib/report-format";
import {createPlayerResolver} from "@/lib/player-stats";
import type {Match} from "@/lib/matches";
import {useTeam} from "./team-context";
import "./report-editor.css";

type Data=Snapshot & {versions:Version[]};
type Props={game:Match;formation:string[][];data:Data;onSaved:(data:Data)=>void;editPlayer?:string;onClose:()=>void};

export function ReportEditor({game,formation,data,onSaved,editPlayer,onClose}:Props){
  const {players}=useTeam();
  const resolve=createPlayerResolver(players);
  const squad=new Set([...game.starters,...game.substitutes].map(resolve));
  const options=players.filter(p=>squad.has(p.id)||data.playerReports.some(r=>r.playerId===p.id)||!game.starters.length)
    .sort((a,b)=>a.name.localeCompare(b.name,"es"));
  const [mode,show]=useState<"read"|"paste"|"edit"|"history">(editPlayer?"edit":"read");
  const [raw,setRaw]=useState("");
  const [draft,setDraft]=useState<Report>(data.report);
  const [entries,setEntries]=useState<Entry[]>(()=>data.playerReports.filter(r=>r.playerId===editPlayer).map(r=>({...r,source:""})));
  const [warnings,warn]=useState<string[]>([]);
  const [message,tell]=useState("");
  const [fallback,setFallback]=useState("");
  const [busy,lock]=useState(false);
  const [past,setPast]=useState<{id:number;value:Snapshot}>();
  const top=()=>document.getElementById("analisis")?.scrollIntoView();
  const endpoint="/api/admin/match-reports/"+encodeURIComponent(game.id);
  const label=(id:string)=>players.find(p=>p.id===id)?.name||id;
  const duplicate=(id:string)=>entries.filter(r=>r.playerId===id).length>1;
  const invalid=entries.some(r=>!r.playerId||!r.evaluation.trim()||duplicate(r.playerId));
  const changed=sections.some(([key])=>draft[key]!==data.report[key])||entries.some(r=>data.playerReports.find(p=>p.playerId===r.playerId)?.evaluation!==r.evaluation);
  function close(){
    show("read");setRaw("");warn([]);setEntries([]);setPast(undefined);tell("");setFallback("");onClose();top();
  }
  async function copy(){
    const prompt=instructions(game,formation,players);
    try{await navigator.clipboard.writeText(prompt);tell("Instrucciones copiadas. Pégalas en ChatGPT y añade tus notas al final.");}
    catch{setFallback(prompt);tell("Selecciona el texto y cópialo en ChatGPT.");}
  }
  function preview(){
    const parsed=parseReport(raw,players);
    if(!Object.keys(parsed.report).length&&!parsed.entries.length){tell("No se reconocen apartados ni valoraciones. Usa los títulos de las instrucciones.");return;}
    setDraft({...data.report,...parsed.report});
    setEntries(parsed.entries.map(r=>options.some(p=>p.id===r.playerId)?r:{...r,playerId:""}));
    warn(parsed.ignored);tell("");show("edit");top();
  }
  function update(i:number,values:Partial<Entry>){
    setEntries(entries.map((r,j)=>i===j?{...r,...values}:r));
  }
  async function history(id:number){
    lock(true);tell("");
    try{
      const res=await fetch(endpoint+"?version="+id,{cache:"no-store"});
      if(!res.ok)throw Error();
      setPast({id,value:await res.json()});
    }catch{tell("No se pudo abrir la versión.");}finally{lock(false);}
  }
  async function save(restore?:number){
    if(restore && !confirm("¿Recuperar el informe y las valoraciones de esta versión? El contenido actual quedará en el historial."))return;
    lock(true);tell("");
    try{
      const response=await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({revision:data.versions[0]?.id??0,...(restore?{restore}:{report:draft,playerReports:entries})})});
      const result=await response.json();
      if(!response.ok){tell(result.error||"No se pudo guardar.");return;}
      close();onSaved(result);
    }catch{tell("No se pudo confirmar el guardado. Conserva el texto y revisa la conexión.");}
    finally{lock(false);}
  }
  return <fieldset className="analysis-tools" data-open={mode!=="read"} disabled={busy}>
    {mode==="read"&&<>
      <select aria-label="Gestionar análisis" value="" onChange={event=>{
        tell("");setFallback("");
        switch(event.target.value){
          case "copy": void copy(); break;
          case "paste": show("paste"); break;
          case "edit": setDraft(data.report);show("edit"); break;
          case "history": show("history"); break;
        }
      }}>
        <option value="" disabled>Gestionar análisis</option>
        <option value="edit">Editar</option><option value="paste">Importar</option>
        <option value="copy">Copiar para ChatGPT</option><option value="history">Historial ({data.versions.length})</option>
      </select>
      {fallback&&<textarea readOnly aria-label="Instrucciones" value={fallback} onFocus={e=>e.target.select()}/>}
    </>}
    {mode==="paste"&&<>
      <p>Pega la respuesta completa de ChatGPT. Puedes incluir solo el análisis o solo las valoraciones.</p>
      <textarea aria-label="Respuesta de ChatGPT" value={raw} onChange={e=>setRaw(e.target.value)}
        placeholder={"Contexto y resumen\n…\n\nValoraciones individuales\nMolina: …"}/>
      <div className="analysis-actions"><button disabled={!raw.trim()} onClick={preview}>Vista previa</button><button onClick={close}>Cancelar</button></div>
    </>}
    {mode==="edit"&&<>
      <h3>{raw?"Vista previa":"Editar informe"} · {game.opponent}</h3>
      {raw?<p>{sections.filter(([key])=>draft[key]!==data.report[key]).length} apartados modificados · {entries.length} valoraciones. Se conserva lo que no hayas incluido.</p>:<p>Abre un apartado para editarlo o añade una valoración.</p>}
      {invalid&&<p role="alert">Revisa las valoraciones sin nombre, repetidas o vacías antes de guardar.</p>}
      {raw&&<button onClick={()=>{if(confirm("¿Volver al texto original y descartar los ajustes de la vista previa?")){show("paste");tell("")}}}>Volver al texto original</button>}
      {!!warnings.length&&<div role="alert">Estas líneas se han quedado fuera. Puedes corregir el original o añadirlas a mano.<pre>{warnings.join("\n")}</pre></div>}
      {!editPlayer&&sections.map(([key,title,tone])=><details key={key} className={tone} open={draft[key]!==data.report[key]||undefined}>
        <summary>{title} {draft[key]!==data.report[key]?"· Modificado":""}</summary>
        <textarea aria-label={title} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>
      </details>)}
      <h3>Valoraciones individuales · {entries.length}</h3>
      {entries.map((r,i)=><div className="analysis-entry" key={i}>
        {r.source&&<small>Texto de {r.source}</small>}
        <div className="analysis-actions"><select aria-label={"Jugador "+(i+1)} value={r.playerId} disabled={!!editPlayer}
          onChange={e=>{const playerId=e.target.value;update(i,{playerId,evaluation:r.evaluation||data.playerReports.find(p=>p.playerId===playerId)?.evaluation||""})}}>
          <option value="">Asignar jugador</option>{options.map(p=><option value={p.id} key={p.id}>{p.name}{p.number?" · #"+p.number:""}</option>)}
        </select>{!editPlayer&&<button onClick={()=>setEntries(entries.filter((_,j)=>j!==i))}>Omitir</button>}</div>
        {!r.playerId?<p role="alert">Nombre sin identificar. Elige la ficha correcta o pulsa Omitir.</p>:duplicate(r.playerId)?<p role="alert">Jugador repetido. Unifica las dos valoraciones.</p>:null}
        <textarea aria-label={"Valoración "+(i+1)} value={r.evaluation} placeholder="Escribe la valoración" onChange={e=>update(i,{evaluation:e.target.value})}/>
      </div>)}
      {!editPlayer&&<button onClick={()=>setEntries([...entries,{playerId:"",evaluation:"",source:""}])}>+ Añadir valoración</button>}
      <div className="analysis-actions analysis-footer">
        <button disabled={invalid||!changed} onClick={()=>save()}>Guardar informe</button>
        <button onClick={close}>Cancelar</button>
      </div>
    </>}
    {mode==="history"&&<>
      <div className="analysis-actions"><button onClick={close}>Volver al informe</button></div>
      <p>{data.versions.length?"Copias anteriores a cada cambio. Las notas de la junta se conservan.":"Todavía no hay versiones anteriores."}</p>
      <select aria-label="Versión anterior" value={past?.id??""} onChange={e=>e.target.value?history(Number(e.target.value)):setPast(undefined)}>
        <option value="">Elige una versión</option>
        {data.versions.map(v=><option key={v.id} value={v.id}>Antes del cambio de {v.author} · {new Date(v.createdAt).toLocaleString("es-ES")} · #{v.id}</option>)}
      </select>
      {past&&<>
        {sections.map(([key,title,tone])=>past.value.report[key]&&<article className={tone} key={key}><h3>{title}</h3><p>{past.value.report[key]}</p></article>)}
        <h3>Valoraciones · {past.value.playerReports.length}</h3>
        {past.value.playerReports.map(r=><article key={r.playerId}><h3>{label(r.playerId)}</h3><p>{r.evaluation}</p></article>)}
        <button onClick={()=>save(past.id)}>Restaurar esta versión</button>
      </>}
    </>}
    {message&&<p role="status">{message}</p>}
  </fieldset>;
}
