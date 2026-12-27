"use client";
import {Search} from "lucide-react";
import {RosterRow} from "./roster-row";
import {fold} from "./admin-feed";
import {ReturnLink} from "@/components/return-link";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Laurel } from "./laurel";

type Legend = {id:string; name:string; alias:string; number:string; position:string; bio:string; photo:string;profile?:Record<string,string>};

function useLegends(admin=false) {
  const [list,setList] = useState<Legend[]>([]);
  const [status,setStatus] = useState("Cargando leyendas…");
  useEffect(()=>{
    const controller = new AbortController();
    fetch(admin?"/api/legends?admin=1":"/api/legends",{signal:controller.signal,cache:"no-store"}).then(async response=>{
      if (!response.ok) throw Error();
      setList(await response.json());
      setStatus("");
    }).catch(()=>{if (!controller.signal.aborted) setStatus("No se pudieron cargar las leyendas. Vuelve a intentarlo.");});
    return ()=>controller.abort();
  },[admin]);
  return {list,setList,status};
}

function Portrait({player,profile=false}:{player:Legend;profile?:boolean}) {
  return <div className={profile ? "profile-photo legend-photo" : "team-card-photo legend-photo"}>
    {player.photo ? <img src={player.photo} alt={player.name}/> : <Laurel/>}
  </div>;
}

export function Legends({profile}:{profile:string|null}) {
  const {list,status} = useLegends();
  if (status) return <p role="status">{status}</p>;
  if (profile) {
    const player = list.find(item=>item.id===profile);
    return <>
      <ReturnLink fallback="/equipo?vista=leyendas" caption="Volver a las leyendas"/>
      {player ? <>
        <section className="player-profile legend-header"><Portrait player={player} profile/><div className="profile-copy">
          <span className="section-label">LEYENDA DEL CLUB</span>
          <h1>{player.name}<em>.</em></h1>
          {player.alias && <p className="profile-alias">“{player.alias}”</p>}
          <div>{[player.number && "#"+player.number,player.position].filter(Boolean).join(" · ")}</div>
        </div></section>
        <section className="legend-info"><h2>Información</h2>
          <p>{player.bio || "Próximamente compartiremos su historia."}</p>
        </section>
        {player.profile && <details className="player-report"><summary>Informe deportivo</summary>{["Análisis","Claves de aprovechamiento","Precauciones","Encaje táctico"].filter(k=>player.profile?.[k]).map(k=><article key={k}><h3>{k}</h3><p>{player.profile?.[k]}</p></article>)}</details>}
      </> : <p>Esta leyenda no está disponible.</p>}
    </>;
  }
  return <section className="team-grid" aria-label="Leyendas del club">
    {list.map(player=><Link className="team-card" key={player.id} href={{pathname:"/equipo",query:{vista:"leyendas",leyenda:player.id}}}>
      <Portrait player={player}/>
      <div className="team-card-info"><span>LEYENDA</span><h2>{player.name}</h2>
        <p>{player.alias ? "“"+player.alias+"”" : "—"}</p><strong>Ver perfil →</strong>
      </div>
    </Link>)}
  </section>;
}

export function LegendEditor({board=false}:{board?:boolean}={}) {
  const {list,setList,status} = useLegends(true);
  const [tab,setTab]=useState("Datos");

  const [id,select] = useState<string|null>(null);
  const [query,setQuery] = useState("");
  const panel = useRef<HTMLElement>(null);
  function openEditor(next:string) {
    select(next);setTab("Datos");
    setNotice("");
    requestAnimationFrame(()=>panel.current?.scrollIntoView({block:"start"}));
  }
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const player = list.find(item=>item.id===id);
  if (status) return <p role="status">{status}</p>;
  const filtered = list.filter(p=>fold([p.name,p.alias,p.number,p.position].join(" ")).includes(fold(query)));
  return <div className="admin-layout roster-layout"><div className="roster-browser">
    <div className="roster-tools"><label><Search size={18}/><input aria-label="Buscar leyenda" type="search" placeholder="Buscar leyenda…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      {!board && <button className="save-button" disabled={busy} onClick={()=>openEditor("")}>+ Nueva leyenda</button>}</div>
    <div className="admin-player-list" inert={busy}>{filtered.map(p=><RosterRow key={p.id} name={p.name} photo={p.photo} detail={["Leyenda",p.number?"#"+p.number:"Sin dorsal",p.position].filter(Boolean).join(" · ")}
      selected={id===p.id} onSelect={()=>openEditor(p.id)}/>)}{!filtered.length && <p>Sin resultados.</p>}</div>
    </div>
    {id!==null && <section ref={panel} className="admin-dossier news-workspace legend-editor">
    <button className="text-link" onClick={()=>select(null)}>← Leyendas del club</button><h1>{id?"Editar leyenda":"Nueva leyenda"}</h1><header className="team-identity">{player?.photo && <img src={player.photo} alt=""/>}<div><h2>{player?.name}</h2><small>{player?.position} · #{player?.number}</small></div><label htmlFor="legend-new-photo">Cambiar foto</label></header><nav className="club-switch">{["Datos","Perfil deportivo","Comentarios"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
    <form className="news-workspace" key={id} onSubmit={async event=>{
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      setBusy(true);setNotice("");
      try {
        const response = await fetch("/api/legends",{method:"POST",body:data});
        const result = await response.json();
        if (!response.ok) {setNotice(result.error);return;}
        setList(items=>id ? items.map(item=>item.id===id?result:item) : [...items,result]);
        select(result.id);
        for (const input of form.querySelectorAll<HTMLInputElement>('input[type="file"],input[type="checkbox"]')) {input.value="";input.checked=false;}
        setNotice("Ficha guardada.");
      } catch {setNotice("No se pudo guardar la ficha. Inténtalo de nuevo.");}
      finally {setBusy(false);}
    }}>
      <input type="hidden" name="id" value={id}/>
      <section hidden={tab!=="Datos"} className="edit-card"><h2>Datos del jugador</h2><div className="edit-grid"><label>Nombre<input name="name" required maxLength={80} defaultValue={player?.name}/></label>
      <label>Apodo<input name="alias" maxLength={100} defaultValue={player?.alias}/></label>
      <label>Dorsal<input name="number" inputMode="numeric" pattern="[0-9]{0,3}" maxLength={3} defaultValue={player?.number}/></label>
      <label>Posición<input name="position" maxLength={60} defaultValue={player?.position}/></label>
      <label className="full-field">Información pública<textarea name="bio" rows={8} maxLength={12000} defaultValue={player?.bio}/></label>
      {player?.photo && <div className="full-field"><label className="checkbox-field"><input type="checkbox" name="removePhoto"/> Quitar foto</label></div>}
      <label className="full-field">Foto (JPG, PNG o WebP, hasta 5 MB)<input id="legend-new-photo" type="file" name="photo" accept="image/jpeg,image/png,image/webp"/></label>
      </div><h2>Estadísticas</h2><div className="edit-grid">{["Partidos","Minutos","Titularidades","Suplencias","Goles","Asistencias","MVP"].map(k=><label key={k}>{k}<input name={"profile."+k} type="number" min="0" defaultValue={player?.profile?.[k]}/></label>)}</div></section>
      <section hidden={tab!=="Perfil deportivo"} className="edit-card"><h2>Datos deportivos</h2><small>Ficha interna · Solo junta</small><div className="edit-grid">{["Edad","Cumpleaños","Altura (cm)","Peso (kg)","Pie dominante","Posición natural","Posiciones secundarias"].map(k=><label key={k}>{k}<input name={"profile."+k} defaultValue={player?.profile?.[k]}/></label>)}</div><h2>Análisis deportivo</h2>{["Análisis","Claves de aprovechamiento","Precauciones","Encaje táctico"].map(k=><details key={k}><summary>{k}</summary><textarea readOnly={board} aria-label={k} name={"profile."+k} defaultValue={player?.profile?.[k]}/></details>)}</section>
      <section hidden={tab!=="Comentarios"} className="edit-card"><label>Comentarios de la junta<textarea name="profile.comentarios" defaultValue={player?.profile?.comentarios}/></label></section>
      <button className="save-button" disabled={busy}>{busy?"Guardando…":"Guardar ficha"}</button>
      {player && <Link className="legend-back" href={{pathname:"/equipo",query:{vista:"leyendas",leyenda:id}}}>Ver perfil →</Link>}
    </form>
    <p role="status">{notice}</p>
  </section>}</div>;
}
