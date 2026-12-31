import { matchMidfield } from "@/lib/recorded-formations";
import { Pencil, Volleyball, ArrowLeftRight, RectangleVertical, Trophy } from "lucide-react";
import { useState } from "react";
import { useMatches } from "./matches-context";
import { useTeam } from "./team-context";
import type { Match, MatchEvent } from "@/lib/matches";
import { createPlayerResolver } from "@/lib/player-stats";

const positions=[["DC"],["EI / MI","MP / MCO","ED / MD"],["MCD","MC"],["LI","DFC izq.","DFC der.","LD"],["POR"]];
const icons={goal:Volleyball,substitution:ArrowLeftRight,yellow:RectangleVertical,red:RectangleVertical,mvp:Trophy};
const labels={goal:"Gol",substitution:"Cambio",yellow:"Amarilla",red:"Expulsión",mvp:"MVP"};

export function MatchSheet({game,formation}:{game:Match;formation:string[][]}) {
  const [open,setOpen]=useState(false);
  const [saved,setSaved]=useState(false);
  return <section className="acta">
    {!open ? <button className="club-action" onClick={()=>setOpen(true)}><Pencil size={16}/>{saved?"Acta guardada · Editar":"Editar acta"}</button> :
      <Editor game={game} formation={formation} close={ok=>{setSaved(ok);setOpen(false);}}/>}
  </section>;
}

function Editor({game,formation,close}:{game:Match;formation:string[][];close:(ok:boolean)=>void}) {
  const {players}=useTeam();
  const {saveMatch}=useMatches();
  const resolve=createPlayerResolver(players);
  const canonical=(s:string)=>resolve(s)||s;
  const [draft,setDraft]=useState(game);
  const [lineup,setLineup]=useState(()=>{
    const source=matchMidfield(game.lineup??formation,resolve);
    const rows=positions.map((line,i)=>line.map((_,j)=>canonical(source[i]?.[j]||"")));
    for(const id of game.starters.map(canonical)) {
      if(rows.flat().includes(id)) continue;
      const row=rows.find(r=>r.includes(""));
      if(row) row[row.indexOf("")]=id;
    }
    return rows;
  });
  const [section,show]=useState("Marcador");
  const [events,setEvents]=useState(game.events.map(e=>({...e,player:canonical(e.player),relatedPlayer:canonical(e.relatedPlayer||"")})));
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const starters=lineup.flat().filter(Boolean);
  const roster=players.filter(p=>p.active||game.starters.map(canonical).includes(p.id)||game.substitutes.map(canonical).includes(p.id)).sort((a,b)=>a.name.localeCompare(b.name,"es"));
  const options=roster.map(p=><option key={p.id} value={p.id}>{p.name}</option>);
  function pick(i:number,j:number,value:string) {
    const old=lineup[i][j];
    setLineup(lineup.map((row,y)=>row.map((id,x)=>y===i&&x===j?value:value&&id===value?old:id)));
  }
  function change(index:number,fields:Partial<MatchEvent>) {
    setEvents(events.map((e,i)=>index===i?{...e,...fields}:e));
  }
  const home=game.isHome!==false;
  const goals=events.filter(e=>e.type==="goal"&&e.player);
  const against=goals.filter(e=>e.player===game.opponent).length;
  const scored=goals.length-against;
  async function save(){
    const invalid=(msg:string)=>setError(msg);
    if(game.starters.length>11) return invalid("Hay más de once titulares en el acta original. Revisa el partido en Administración.");
    if(draft.status==="finished" && [draft.homeScore,draft.awayScore].some(n=>n===null||n<0||!Number.isInteger(n))) return invalid("Falta el resultado final.");
    if(scored>((home?draft.homeScore:draft.awayScore)??Infinity)||against>((home?draft.awayScore:draft.homeScore)??Infinity)) return invalid("Hay más goles anotados que en el marcador.");
    if(!Number.isInteger(draft.duration)||draft.duration<1) return invalid("Revisa la duración.");
    const on=new Set(starters), used=new Set(starters);
    for(const e of [...events].sort((a,b)=>a.minute-b.minute)) {
      if(!e.player || e.player===e.relatedPlayer || e.minute<0 || e.minute>draft.duration || !Number.isInteger(e.minute)) return invalid("Revisa jugadores y minutos de las acciones.");
      if(e.type==="substitution"){
        if(!e.relatedPlayer || !on.has(e.relatedPlayer)||used.has(e.player)) return invalid("Revisa el cambio del minuto "+e.minute+". Debe salir alguien en campo y entrar un suplente nuevo.");
        on.delete(e.relatedPlayer);on.add(e.player);used.add(e.player);
      }
      if(e.type==="red" && !on.delete(e.player)) return invalid("El expulsado debe estar en el campo.");
    }
    if(starters.length && events.some(e=>!used.has(e.player)&&e.player!==game.opponent&&!/propia/i.test(e.player)||e.relatedPlayer&&!used.has(e.relatedPlayer))) return invalid("Hay acciones de jugadores que no figuran en el once ni en los cambios.");
    const substitutes=[...new Set([...game.substitutes.map(canonical).filter(id=>!game.events.some(e=>e.type==="substitution"&&canonical(e.player)===id)),...events.filter(e=>e.type==="substitution").map(e=>e.player)])].filter(id=>!starters.includes(id));
    setBusy(true);
    try {await saveMatch({...draft,starters,substitutes,events,lineup});close(true);}
    catch(err){setError(err instanceof Error?err.message:"No se pudo guardar");setBusy(false);}
  }
  return <fieldset className="club-box" disabled={busy}>
    <h2 className="sheet-title">Acta del partido</h2>
    <div className="club-switch">{["Marcador","Once","Acciones"].map(name=><button key={name} onClick={()=>show(name)} aria-pressed={section===name}>{name}</button>)}</div>
    {section==="Marcador" && <>
      <div className="sheet-fields">{(["homeScore","awayScore"] as const).map((field,i)=><label key={field}>{(i===0)===home?"Aldapan Gora":game.opponent}
        <input type="number" min="0" placeholder="—" inputMode="numeric" value={draft[field]??""} onChange={e=>setDraft({...draft,[field]:e.target.value===""?null:Number(e.target.value)})}/></label>)}
        <label>Estado<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as Match["status"]})}>
          <option value="upcoming">Pendiente</option><option value="finished">Finalizado</option></select></label>
        <label>Duración (min)<input type="number" min="1" value={draft.duration||""} onChange={e=>setDraft({...draft,duration:Number(e.target.value)})}/></label>
      </div>
      <p className="sheet-note">Puedes completar los detalles después.</p>
    </>}
    {section==="Once" && <><div className="sheet-count"><strong>Once titular</strong><b>{starters.length}/11</b></div><p>Elige un jugador para cada posición.</p>
      <div className="ideal-pitch">{positions.map((line,i)=><div key={i}>{line.map((pos,j)=><label key={pos}>
        <span className="pitch-choice">
          <span aria-hidden="true">{roster.find(p=>p.id===lineup[i][j])?.name || lineup[i][j] || "+"}</span>
          <select aria-label={pos} value={lineup[i][j]} onChange={e=>pick(i,j,e.target.value)}><option value="">—</option>{options}</select>
        </span>{pos.split(" / ")[0]}
      </label>)}</div>)}</div></>}
    {section==="Acciones" && <>
      <div className="sheet-actions">{(Object.keys(labels) as MatchEvent["type"][]).map(type=>{const Icon=icons[type];return <button data-type={type} key={type} disabled={type==="mvp"&&events.some(e=>e.type==="mvp")} onClick={()=>setEvents([{type,minute:0,player:"",relatedPlayer:""},...events])}><Icon aria-hidden/>{labels[type]}</button>})}</div>
      <div className="sheet-note">{!events.length&&<strong>Sin acciones registradas</strong>}<p>Deja el minuto vacío si no lo conoces.</p></div>
      {events.map((e,i)=><div className="sheet-event" key={i}>
        <b>{labels[e.type]}</b>
        {e.type!=="mvp" && <input aria-label="Minuto" type="number" placeholder="Min" value={e.minute||""} onChange={ev=>change(i,{minute:Number(ev.target.value)})}/>}
        <button onClick={()=>setEvents(events.filter((_,k)=>k!==i))}>Quitar</button>
        <select aria-label={labels[e.type]} value={e.player} onChange={ev=>change(i,{player:ev.target.value})}>
          <option value="">{e.type==="substitution"?"Entra":"Jugador"}</option>
          {e.type==="goal"&&<><option value={game.opponent}>Gol rival</option><option value="Gol en propia puerta">Autogol a favor</option></>}{options}
          {e.player && !roster.some(p=>p.id===e.player) && e.player!==game.opponent && <option>{e.player}</option>}
        </select>
        {(e.type==="goal"||e.type==="substitution") && <select aria-label={e.type==="goal"?"Asistencia":"Sale"} value={e.relatedPlayer} onChange={ev=>change(i,{relatedPlayer:ev.target.value})}>
          <option value="">{e.type==="goal"?"Sin asistencia":"Sale"}</option>{options}</select>}
        {e.type==="red"&&<input aria-label="Motivo" placeholder="Motivo" value={e.detail||""} onChange={ev=>change(i,{detail:ev.target.value})}/>}
      </div>)}
    </>}
    {error&&<p role="alert">{error}</p>}
    <div className="club-switch"><button onClick={()=>close(false)}>Cancelar</button><button aria-pressed="true" onClick={save}>{busy?"Guardando…":"Guardar acta"}</button></div>
  </fieldset>;
}
