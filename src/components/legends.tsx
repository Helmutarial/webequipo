"use client";
import {ReturnLink} from "@/components/return-link";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Laurel } from "./laurel";

type Legend = {id:string; name:string; alias:string; number:string; position:string; bio:string; photo:string};

function useLegends() {
  const [list,setList] = useState<Legend[]>([]);
  const [status,setStatus] = useState("Cargando leyendas…");
  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/legends",{signal:controller.signal,cache:"no-store"}).then(async response=>{
      if (!response.ok) throw Error();
      setList(await response.json());
      setStatus("");
    }).catch(()=>{if (!controller.signal.aborted) setStatus("No se pudieron cargar las leyendas. Vuelve a intentarlo.");});
    return ()=>controller.abort();
  },[]);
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

export function LegendEditor() {
  const {list,setList,status} = useLegends();
  const [id,select] = useState("");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const player = list.find(item=>item.id===id);
  if (status) return <p role="status">{status}</p>;
  return <section className="edit-card legend-editor">
    <h2>Leyendas del club</h2>
    <label>Ficha<select value={id} disabled={busy} onChange={event=>{select(event.target.value);setNotice("");}}>
      <option value="">+ Nueva leyenda</option>
      {list.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <form className="edit-grid" key={id} onSubmit={async event=>{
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
      <label>Nombre<input name="name" required maxLength={80} defaultValue={player?.name}/></label>
      <label>Apodo<input name="alias" maxLength={100} defaultValue={player?.alias}/></label>
      <label>Dorsal<input name="number" inputMode="numeric" pattern="[0-9]{0,3}" maxLength={3} defaultValue={player?.number}/></label>
      <label>Posición<input name="position" maxLength={60} defaultValue={player?.position}/></label>
      <label className="full-field">Información pública<textarea name="bio" rows={8} maxLength={12000} defaultValue={player?.bio}/></label>
      {player?.photo && <div className="full-field"><Portrait player={player}/><label className="checkbox-field"><input type="checkbox" name="removePhoto"/> Quitar foto</label></div>}
      <label className="full-field">Foto (JPG, PNG o WebP, hasta 5 MB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"/></label>
      <button className="save-button" disabled={busy}>{busy?"Guardando…":"Guardar ficha"}</button>
      {player && <Link className="legend-back" href={{pathname:"/equipo",query:{vista:"leyendas",leyenda:id}}}>Ver perfil →</Link>}
    </form>
    <p role="status">{notice}</p>
  </section>;
}
