import {useEffect,useMemo,useState} from "react";
import {useMatches} from "./matches-context";
import {useTeam} from "./team-context";
import {ProfilePicker} from "./profile-picker";
import {leagueRecords} from "@/lib/league-records";

export function Records({season}:{season:string}){
  const [kind,pick]=useState("personal");
  const {matches}=useMatches(),{players}=useTeam();
  const [votes,setVotes]=useState<{season:string;rows:{candidate:string;votes:number}[]}>();
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){try{const r=await fetch("/api/mvp?records=1&season="+encodeURIComponent(season),{signal:controller.signal,cache:"no-store"});
      if(r.ok){const rows=await r.json();if(!controller.signal.aborted)setVotes({season,rows});}}catch{}}
    void read();const t=setInterval(read,30000);return ()=>{clearInterval(t);controller.abort();};
  },[season]);
  const data=useMemo(()=>leagueRecords(matches,players,season,votes?.season===season?votes.rows:[]),[matches,players,season,votes]);
  const personal=kind==="personal",byId=new Map(players.map(p=>[p.id,p]));
  const name=(id:string)=>byId.get(id)?.name||id;
  return <><ProfilePicker filter label="Tipo de récord" value={kind} onChange={pick} options={[{value:"personal",label:"Récords individuales"},{value:"team",label:"Récords colectivos"}]}/>
    <div className="record-list">{(personal?data.personal:data.team).map(row=>{
      const holders=[...row.holders];
      if(personal) holders.sort((a,b)=>name(a).localeCompare(name(b),"es"));
      const captions=holders.map(id=>id.startsWith("[")?(JSON.parse(id) as string[]).map(name).join(row.label.startsWith("Conexión")?" → ":" y "):name(id));
      return <article key={row.label}><div className="record-faces" data-many={holders.length>4}>{personal?holders.map(id=>byId.get(id)?.photo?<img key={id} src={byId.get(id)!.photo} alt=""/>:<span key={id}>{name(id)[0]}</span>):<img src="/club-crest.png?v=3" alt=""/>}</div>
        <div><strong>{row.label}</strong><small>{captions.length ? captions.map((caption,index)=><span key={holders[index]}>{caption}{index<captions.length-1?", ":""}</span>) : "Sin registro"}</small></div>
        <b>{row.value??"—"}{row.value!==null&&(/Minutos|Gol más rápido/.test(row.label))?"′":""}</b></article>;
    })}</div></>;
}
