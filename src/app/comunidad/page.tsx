"use client";

import { useEffect, useState } from "react";
import { Camera, Check, ChevronRight, Flag, Goal, MessageCircle, Trophy } from "lucide-react";
import { ProfilePicker } from "@/components/profile-picker";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import { createPlayerResolver } from "@/lib/player-stats";
import { getTeamCrest } from "@/lib/team-crests";
import "./community.css";

const options = [
  ["mvp","MVP de la afición","Ayúdanos a elegir",Trophy],
  ["prediction","La porra","Haz tus pronósticos",Goal],
  ["photo","Desde la grada","Comparte tus fotos",Camera],
  ["voice","La voz de la afición","¿Te gusta el delantero?",MessageCircle],
] as const;
type ResponseRow = { fixture:string; kind:string; value:string };

export default function Community() {
  const {matches,loading} = useMatches();
  const {players} = useTeam();
  const next = matches.filter(m=>m.competition.startsWith("Liga") && m.status==="upcoming" && new Date(m.date).getTime()>Date.now()).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const last = matches.filter(m=>m.competition.startsWith("Liga") && m.status==="finished").sort((a,b)=>b.date.localeCompare(a.date))[0];
  const [responses,setResponses] = useState<ResponseRow[]>([]);
  const [ready,setReady] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [panel,setPanel] = useState("");
  const [mvpDraft,setMvpDraft] = useState<{fixture:string;value:string}>();
  const [photoId,setPhotoId]=useState("");
  const [photo,setPhoto] = useState<File>();
  useEffect(()=>{
    let active=true;
    fetch("/api/comunidad",{cache:"no-store"}).then(async r=>{
      if(!r.ok) throw Error();
      const rows = await r.json();
      if(active){setResponses(rows);setReady(true);}
    }).catch(()=>{if(active)setMessage("No se pudieron cargar tus respuestas. Recarga la página para volver a intentarlo.");});
    return ()=>{active=false;};
  },[]);
  const saved = (fixture:string,kind:string)=>responses.find(r=>r.fixture===fixture && r.kind===kind)?.value ?? "";
  async function save(fixture:string,kind:string,value:string) {
    setBusy(true);setMessage("");
    try {
      const r=await fetch("/api/comunidad",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({fixture,kind,value})});
      if(!r.ok) throw Error();
      const savedFixture=(await r.json()).fixture||fixture;
      setResponses(rows=>[...rows.filter(row=>row.fixture!==savedFixture || row.kind!==kind),{fixture:savedFixture,kind,value}]);
      if(kind==="photo")setPhoto(undefined);
      if(kind!=="attendance") setMessage("Respuesta guardada.");
    } catch {setMessage("No se pudo guardar. Vuelve a intentarlo.");}
    finally {setBusy(false);}
  }
  async function submitPhoto(){
    if(!photo)return;
    let url="";
    try{
      const img=new Image();url=URL.createObjectURL(photo);img.src=url;await img.decode();
      const scale=Math.min(1,1000/Math.max(img.width,img.height)),canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
      const context=canvas.getContext("2d");if(!context)throw Error();
      context.drawImage(img,0,0,canvas.width,canvas.height);
      await save(photoId,"photo",canvas.toDataURL("image/jpeg",.74));
    }catch{setMessage("No se pudo leer la foto. Elige otra imagen.");}finally{if(url)URL.revokeObjectURL(url);}
  }
  const attending = next && saved(next.id,"attendance")==="yes";
  const opponent = next && getTeamCrest(next.opponent);
  const resolve = createPlayerResolver(players);
  const candidates = new Map<string,{value:string;name:string;number:number}>();
  for (const raw of [...last?.starters ?? [], ...(last?.events ?? []).flatMap(e=>e.type==="substitution"?[e.player,e.relatedPlayer]:[e.player])]) {
    const player = raw && players.find(p=>p.id===resolve(raw));
    if(player && raw) candidates.set(player.id,{value:raw,name:player.name,number:player.number});
  }
  const ballot = [...candidates.values()].sort((a,b)=>(a.number || Infinity)-(b.number || Infinity) || a.name.localeCompare(b.name,"es"));
  const previous = last && saved(last.id,"mvp");
  const choice = last && mvpDraft?.fixture===last.id ? mvpDraft.value : previous ? candidates.get(resolve(previous) || "")?.value || "" : "";
  const panelTitle=options.find(([key])=>key===panel)?.[1];
  return <main className="shell content-page squad-page fan-page">
    <header className="page-intro"><span className="section-label">COMUNIDAD ALDAPAN GORA</span><h1>Área del Aficionado<span>.</span></h1>
      <p>El fútbol no termina en el césped. Vive cada jornada y forma parte de nuestra historia desde el otro lado de la línea.</p></header>
    <article className="fan-match"><header><h2>Próximo partido</h2>{next && <time dateTime={next.date}>{new Date(next.date).toLocaleDateString("es-ES",{day:"numeric",month:"short"})} · {new Date(next.date).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})}</time>}</header>
      {next ? <><div className="fan-teams">{(next.isHome===false?[false,true]:[true,false]).map((club,i)=><div key={i}>
        {club || opponent ? <img alt="" src={club?"/club-crest.png?v=3":opponent!}/> : <span>{next.opponentShort}</span>}
        <strong>{club?"Aldapan Gora":next.opponent}</strong></div>)}<b>VS</b></div>
        <p>{next.venue.split(" · ").at(-1)}</p>
        <button className="fan-attend" aria-pressed={!!attending} disabled={!ready || busy} onClick={()=>save(next.id,"attendance",attending?"":"yes")}>{attending?<><Check/>Contamos contigo</>:<><Flag/>Voy a animar al equipo<ChevronRight/></>}</button>
      </>:<p>{loading?"Cargando calendario…":"Todavía no hay un próximo partido programado."}</p>}</article>
    <div className="fan-options">{options.map(([key,title,desc,Icon])=><button key={key} aria-expanded={panel===key} onClick={()=>{setPanel(key===panel?"":key);setMessage("");}}><Icon/><strong>{title}</strong><span>{desc}</span></button>)}</div>
    {panel && <section className="fan-panel" key={panel}><h2>{panelTitle}</h2>
      {panel==="mvp" && (last && candidates.size ? <form onSubmit={e=>{e.preventDefault();void save(last.id,"mvp",choice);}}>
        <ProfilePicker label={"Partido contra "+last.opponent} value={choice} onChange={value=>setMvpDraft({fixture:last.id,value})} options={[{value:"",label:"Elige jugador"},...ballot.map(p=>({value:p.value,label:(p.number?"#"+p.number+" · ":"")+p.name}))]}/><button disabled={!ready||busy||!choice}>Guardar voto</button></form>:<p>No hay participantes registrados para la votación.</p>)}
      {panel==="prediction" && (next ? <form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);void save(next.id,panel,data.get("home")+"-"+data.get("away"));}}><div className="fan-scores">{(next.isHome===false?[next.opponent,"Aldapan Gora"]:["Aldapan Gora",next.opponent]).map((name,i)=><label key={name}>{name}<input required type="number" min="0" max="99" name={i?"away":"home"} defaultValue={saved(next.id,panel).split("-")[i]} /></label>)}</div><button disabled={!ready||busy}>Guardar pronóstico</button></form>:<p>La porra abrirá con el próximo partido.</p>)}
      {panel==="voice" && <form onSubmit={e=>{e.preventDefault();void save("club",panel,String(new FormData(e.currentTarget).get("opinion")));}}><label>Tu opinión<textarea required maxLength={500} defaultValue={saved("club",panel)} name="opinion"/></label><button disabled={!ready||busy}>Guardar opinión</button></form>}
      {panel==="photo" && <><label>Elige una foto de la grada<input type="file" accept="image/*" onChange={e=>{setPhoto(e.target.files?.[0]);setPhotoId("photo:"+crypto.randomUUID());}}/></label>
        <button disabled={!photo||busy||!ready} onClick={submitPhoto}>Enviar foto al club</button>
        {responses.filter(row=>row.kind==="photo").map(row=><img key={row.fixture} alt="Tu foto de la grada" src={row.value} style={{maxWidth:"100%"}}/>)}
        <button disabled={!photo} onClick={async()=>{if(!photo)return;try{if(!navigator.canShare?.({files:[photo]})){setMessage("Este navegador no permite compartir archivos. Usa la opción Compartir de tu galería.");return;}await navigator.share({files:[photo],title:"Desde la grada · Aldapan Gora"});}catch(err){if(!(err instanceof DOMException && err.name==="AbortError"))setMessage("No se pudo compartir la foto.");}}}>Compartir foto</button></>}
    </section>}
    <div role="status">{message}</div>
  </main>;
}
