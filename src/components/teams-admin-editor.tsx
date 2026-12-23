"use client";

import {useEffect,useState} from "react";
import {Shield} from "lucide-react";
import {clubDirectory,ClubTeam} from "@/lib/team-crests";
import {Player} from "@/lib/team";
import MatchAdminEditor from "./match-admin-editor";
import {FeedTools,fold} from "./admin-feed";

export function TeamsAdminEditor({players}:{players:Player[]}){
  const [teams,setTeams]=useState(clubDirectory);
  const [query,search]=useState("");
  const [filter,select]=useState("Todos");
  const [ascending,setAscending]=useState(true);
  const [team,setTeam]=useState<ClubTeam>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const own="ALDAPANGORAFC";
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/admin/teams",{cache:"no-store",signal:controller.signal}).then(async res=>{
      if(!res.ok) throw Error();
      setTeams(await res.json());
    }).catch(()=>{if(!controller.signal.aborted)setMessage("No se pudo actualizar el directorio.")});
    return ()=>controller.abort();
  },[]);
  const rows=teams.filter(t=>(filter==="Todos" || t.id!==own) && fold(t.name).includes(fold(query)))
    .sort((a,b)=>a.name.localeCompare(b.name,"es",{ignorePunctuation:true})*(ascending?1:-1));
  function edit(t:ClubTeam){
    setTeam(t);setMessage("");
    requestAnimationFrame(()=>document.getElementById("team-edit")?.scrollIntoView({block:"start"}));
  }
  return <section className="admin-feed">
    <FeedTools subject="equipo" filters={["Todos","Rivales"]} {...{query,search,filter,select}} create={()=>edit({id:"",name:"",crest:""})}/>
    {team && <form id="team-edit" className="edit-card" onSubmit={async e=>{
      e.preventDefault();setBusy(true);setMessage("");
      try {
        const res=await fetch("/api/admin/teams",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(team)});
        if (!res.ok){setMessage(res.status===409?"Ya existe un equipo con ese nombre.":"Revisa el nombre y el escudo.");return}
        setTeams(await res.json());setTeam(undefined);search("");select("Todos");setMessage("Equipo guardado.");
      } catch {setMessage("No se pudo guardar el equipo.")}
      finally{setBusy(false)}
    }}>
      <label>Nombre del equipo<input required maxLength={80} value={team.name} onChange={e=>setTeam({...team,name:e.target.value})}/></label>
      {team.crest && <img width="42" src={team.crest} alt="Escudo"/>}
      <label>Escudo (PNG, JPG o WebP, hasta 1 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
        const file=e.target.files?.[0];if(!file)return;
        if(file.size>1048576){setMessage("El escudo supera 1 MB.");e.target.value="";return}
        const reader=new FileReader();
        reader.onload=()=>setTeam(t=>t && {...t,crest:String(reader.result)});
        reader.readAsDataURL(file);
      }}/></label>
      <button className="save-button" disabled={busy}>Guardar equipo</button>
      <button className="reset-button" type="button" onClick={()=>setTeam(undefined)}>Cancelar</button>
    </form>}
    {message && <p role="status">{message}</p>}
    <div className="feed-list teams-feed">
      <header><h2>Equipos registrados</h2><button onClick={()=>setAscending(!ascending)}>{ascending?"A–Z ↓":"Z–A ↑"}</button></header>
      {rows.map(t=><button key={t.id} className="feed-row" onClick={()=>edit(t)}>
        {t.crest?<img alt="" src={t.crest}/>:<Shield/>}
        <strong>{t.name}{t.id===own && <span>Nuestro equipo</span>}</strong>
        <b>Editar →</b>
      </button>)}
      {!rows.length && <p>Sin equipos para esta selección.</p>}
    </div>
    <details className="match-tools"><summary>Gestionar partidos y actas</summary>
      <MatchAdminEditor players={players} rivals={teams.filter(t=>t.id!==own)}/>
    </details>
  </section>;
}
