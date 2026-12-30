"use client";

import {useEffect,useState} from "react";
import {Shield} from "lucide-react";
import {clubDirectory,ClubTeam,teamKey} from "@/lib/team-crests";
import {RosterRow} from "./roster-row";
import {useOfficialCompetition} from "./official-competition";
import {standingsWithRegisteredResults} from "@/lib/registered-standings";
import {getSeasons} from "@/lib/season-utils";
import {Player} from "@/lib/team";
import {NewsCopy,NewsCopyEditor} from "./news-copy";
import {useMatches} from "./matches-context";
import MatchAdminEditor from "./match-admin-editor";
import {FeedTools,fold} from "./admin-feed";

export function TeamsAdminEditor({players,readOnly=false}:{players:Player[];readOnly?:boolean}){
  const {matches,loading:matchesLoading}=useMatches();
  const season=getSeasons(matches.filter(m=>m.competition.startsWith("Liga")))[0];
  const {data:official,loading:leagueLoading}=useOfficialCompetition(season);
  const league=new Set(standingsWithRegisteredResults(official,matches,season).map(row=>teamKey(row.team)));
  const inLeague=(t:ClubTeam)=>[t.id,teamKey(t.name),...(t.aliases||[])].some(key=>league.has(key));
  const [teams,setTeams]=useState<ClubTeam[]>(clubDirectory);
  const [tab,setTab]=useState("Información");
  const [query,search]=useState("");
  const [leagueOnly,setLeagueOnly]=useState(false);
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
  const rows=teams.filter(t=>(!leagueOnly || inLeague(t)) && fold(t.name).includes(fold(query)))
    .sort((a,b)=>a.name.localeCompare(b.name,"es",{ignorePunctuation:true}));
  function edit(t:ClubTeam){
    setTab("Información");setTeam({...t,short:t.short||matches.find(m=>teamKey(m.opponent)===t.id)?.opponentShort||""});setMessage("");window.scrollTo(0,0);

  }
  const [pickedSeason,pickSeason]=useState("");
  const seasons=[...new Set(matches.map(m=>m.season))].sort().reverse();
  if(team && readOnly)return <section className="admin-dossier news-workspace"><button onClick={()=>setTeam(undefined)}>← Equipos</button><header className="team-identity">{team.crest && <img alt="" src={team.crest}/>}<h1>{team.name}</h1><small>{team.short}</small></header><section className="edit-card"><h2>Información</h2><p>{team.website}</p><NewsCopy value={team.description||""}/><h3>Análisis del equipo</h3><p>{team.analysis||"Pendiente de análisis."}</p></section><section className="edit-card"><h2>Partidos</h2><label>Temporada<select value={pickedSeason||seasons[0]} onChange={e=>pickSeason(e.target.value)}>{seasons.map(v=><option key={v}>{v}</option>)}</select></label>{matches.filter(m=>m.season===(pickedSeason||seasons[0]) && m.status!=="bye" && (team.id===own || [team.id,teamKey(team.name),...(team.aliases||[])].includes(teamKey(m.opponent)))).map(m=><a key={m.id} href={"/partidos/"+encodeURIComponent(m.id)}>{m.competition} · {m.opponent} · {m.date.slice(0,10)} →</a>)}</section></section>;
  const form=team && (<form id="team-edit" className="team-edit-form" onSubmit={async e=>{
      e.preventDefault();setBusy(true);setMessage("");
      try {
        const res=await fetch("/api/admin/teams",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(team)});
        if (!res.ok){setMessage(res.status===409?"Ya existe un equipo con ese nombre.":"Revisa el nombre y el escudo.");return}
        setTeams(await res.json());setTeam(undefined);search("");setMessage("Equipo guardado.");
      } catch {setMessage("No se pudo guardar el equipo.")}
      finally{setBusy(false)}
    }}>
<section className="edit-card"><h2>Datos del equipo</h2><div className="edit-grid"><label>Nombre del equipo<input required maxLength={80} value={team.name} onChange={e=>setTeam({...team,name:e.target.value})}/></label>
<label>Siglas<input maxLength={12} value={team.short||""} onChange={e=>setTeam({...team,short:e.target.value})}/></label><label className="full-field">Web o redes sociales<input type="url" placeholder="https://…" value={team.website||""} onChange={e=>setTeam({...team,website:e.target.value})}/></label></div></section><section className="edit-card"><h2>Información del equipo</h2><NewsCopyEditor value={team.description||""} onChange={description=>setTeam({...team,description})}/></section><details className="edit-card"><summary>Análisis del equipo · Solo junta</summary><label>Observaciones<textarea value={team.analysis||""} onChange={e=>setTeam({...team,analysis:e.target.value})}/></label></details><button className="save-button" disabled={busy}>Guardar cambios</button>    </form>);
  if(team)return <section className="admin-dossier news-workspace team-dossier"><div className="team-heading"><button className="text-link" onClick={()=>setTeam(undefined)}>← Equipos</button><h1>{team.id?"Editar equipo":"Nuevo equipo"}</h1><header className="player-edit-identity"><div className="photo-upload-preview">{team.crest?<img src={team.crest} alt=""/>:<Shield/>}</div><div className="player-edit-name"><h2>{team.name}</h2><small>{team.short}</small></div><div className="player-photo-actions"><label className="file-upload-button">Cambiar escudo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
        const file=e.target.files?.[0];if(!file)return;
        if(file.size>1048576){setMessage("El escudo supera 1 MB.");e.target.value="";return}
        const reader=new FileReader();
        const id=team.id;reader.onload=()=>setTeam(t=>t?.id===id? {...t,crest:String(reader.result)}:t);
        reader.readAsDataURL(file);
      }}/></label></div>
</header><nav className="club-switch">{(team.id?["Información","Partidos"]:["Información"]).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav></div>{message && <p role="status">{message}</p>}{tab==="Información"?<>{form}{team.id && team.id!==own && <button className="delete-button" onClick={async()=>{if(!confirm("¿Retirar este equipo del directorio? Sus partidos se conservarán."))return;try{const r=await fetch("/api/admin/teams?id="+encodeURIComponent(team.id),{method:"DELETE"});if(!r.ok)throw Error();setTeams(await r.json());setTeam(undefined);setMessage("Equipo retirado.")}catch{setMessage("No se pudo retirar el equipo.")}}}>Eliminar equipo</button>}</>:<MatchAdminEditor players={players} team={teams.find(t=>t.id===team.id)||team} rivals={teams.filter(r=>r.id!==own)}/>}</section>;
  return <section className="roster-browser team-directory">
    <FeedTools subject="equipo" filters={["Liga actual"]} query={query} search={search}
      filter={leagueOnly?"Liga actual":""} select={()=>setLeagueOnly(value=>!value)}
      create={readOnly?undefined:()=>edit({id:"",name:"",crest:""})}/>
    {message && <p role="status">{message}</p>}
    <div className="admin-player-list">
      {leagueOnly&&(matchesLoading||leagueLoading)?<p>Cargando clasificación…</p>:<>
        {rows.map(t=><RosterRow key={t.id} name={t.name} photo={t.crest} selected={false}
          detail={t.id===own?"Nuestro equipo":inLeague(t)?"Liga actual":t.short||""} onSelect={()=>edit(t)}/>)}
        {!rows.length && <p>Sin equipos para esta selección.</p>}
      </>}
    </div>
  </section>;
}
