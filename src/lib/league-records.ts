import type { Match } from "./matches";
import type { Player } from "./team";
import { historicalFormations } from "./recorded-formations";
import { calculateMatchMinutes, createPlayerResolver, isOpponentGoal } from "./player-stats";

const individual=["Partidos consecutivos disputados","Titularidades consecutivas","Partidos completos seguidos","Partidos consecutivos sin perder","Racha goleadora","Racha de asistencias","Racha participando en goles","Más goles en un partido","Más asistencias en un partido","Más goles y asistencias en un partido","Gol más rápido","Porterías a cero consecutivas · portero","Minutos consecutivos sin encajar · portero","MVP consecutivos","Más votos MVP en un partido"];
const collective=["Victorias consecutivas","Partidos consecutivos sin perder","Mayor goleada a favor","Mayor remontada en una victoria","Más goles en un partido","Partidos consecutivos marcando","Porterías a cero consecutivas","Minutos consecutivos sin encajar","Puntos en la temporada","Goles en la temporada","Partidos consecutivos compartiendo campo","Conexión de gol consecutiva"];
export function leagueRecords(matches:Match[],players:Player[],season:string,ballots:{candidate:string;votes:number}[]){
  const games=matches.filter(g=>g.season===season&&g.competition.startsWith("Liga")&&g.status==="finished"&&g.homeScore!=null&&g.awayScore!=null).sort((a,b)=>a.date.localeCompare(b.date));
  const resolve=createPlayerResolver(players);
  const rows=(labels:string[])=>labels.map(label=>({label,value:null as number|null,holders:new Set<string>()}));
  const personal=rows(individual),team=rows(collective);
  type Row=typeof team[number];
  function record(row:Row,n:number,holder:string,min=false){
    if(n<=0)return;
    if(row.value===null||(min?n<row.value:n>row.value)){row.value=n;row.holders.clear();}
    if(row.value===n)row.holders.add(holder);
  }
  let previous=new Map<string,number>(),current=new Map<string,number>();
  function streak(row:Row,holder:string,yes:boolean){
    if(!yes)return;
    const key=row.label+"|"+holder;
    if(current.has(key))return;
    const n=(previous.get(key)||0)+1;current.set(key,n);record(row,n,holder);
  }
  let points=0,totalGoals=0;
  let tails=new Map<string,number>();
  for(const g of games){
    current=new Map();
    const ours=(g.isHome===false?g.awayScore:g.homeScore)!,against=(g.isHome===false?g.homeScore:g.awayScore)!;
    const diff=ours-against,duration=g.duration||90;
    points+=diff>0?3:diff===0?1:0;totalGoals+=ours;
    const club="Aldapan Gora",match=g.opponent;
    streak(team[0],club,diff>0);streak(team[1],club,diff>=0);record(team[2],diff,match);
    record(team[4],ours,match);streak(team[5],club,ours>0);streak(team[6],club,against===0);
    const goals=g.events.filter(e=>e.type==="goal").sort((a,b)=>a.minute-b.minute);
    const conceded=goals.filter(e=>isOpponentGoal(g,e));
    const timed=(e:typeof goals[number])=>e.minute>0&&e.minute<=duration&&!/sin registrar/i.test(e.detail||"");
    const reliable=conceded.length===against&&conceded.every(timed);
    if(diff>0 && reliable && goals.length===ours+against && goals.every(timed)){
      let score=0,deficit=0;for(const e of goals){score+=isOpponentGoal(g,e)?-1:1;deficit=Math.max(deficit,-score);}
      record(team[3],deficit,match);
    }
    const nextTails=new Map<string,number>();
    function shutout(row:Row,id:string,start:number,end:number){
      if(!reliable)return;
      let run=start===0?(tails.get(id)||0):0,last=start;
      for(const e of conceded.filter(e=>e.minute>start&&e.minute<=end)){
        record(row,run+e.minute-last,id);last=e.minute;run=0;
      }
      run+=end-last;record(row,run,id);if(end===duration)nextTails.set(id,run);
    }
    shutout(team[7],club,0,duration);
    const on=calculateMatchMinutes(g,players).filter(p=>p.minutes>0);
    const keeper=resolve((g.lineup||historicalFormations[g.id])?.at(-1)?.[0]);
    const goalies=new Set<string>();
    const initial=keeper||on.find(r=>r.role==="Titular"&&/^POR\b/i.test(players.find(p=>p.id===r.playerId)?.position||""))?.playerId;
    if(initial)goalies.add(initial);
    for(const e of [...g.events].sort((a,b)=>a.minute-b.minute)){
      if(e.type==="substitution"&&goalies.has(resolve(e.relatedPlayer)||"")&&resolve(e.player))goalies.add(resolve(e.player)!);
    }
    for(const p of players){
      const id=p.id,r=on.find(r=>r.playerId===id);
      const scored=goals.filter(e=>!isOpponentGoal(g,e)&&resolve(e.player)===id);
      const assists=goals.filter(e=>!isOpponentGoal(g,e)&&resolve(e.relatedPlayer)===id).length;
      streak(personal[0],id,!!r);streak(personal[1],id,r?.role==="Titular");streak(personal[2],id,r?.minutes===duration);
      streak(personal[3],id,!!r&&diff>=0);streak(personal[4],id,!!scored.length);streak(personal[5],id,!!assists);
      streak(personal[6],id,!!(scored.length+assists));record(personal[7],scored.length,id);record(personal[8],assists,id);
      record(personal[9],scored.length+assists,id);
      for(const e of scored)if(timed(e))record(personal[10],e.minute,id,true);
      if(r&&goalies.has(id)){streak(personal[11],id,r.minutes===duration&&against===0);shutout(personal[12],id,r.inMinute,r.outMinute);}
      streak(personal[13],id,g.events.some(e=>e.type==="mvp"&&resolve(e.player)===id));
    }
    for(const [i,a] of on.entries())for(const b of on.slice(i+1)){
      if(Math.min(a.outMinute,b.outMinute)>Math.max(a.inMinute,b.inMinute))streak(team[10],JSON.stringify([a.playerId,b.playerId].sort()),true);
    }
    for(const e of goals){const a=resolve(e.relatedPlayer),b=resolve(e.player);if(a&&b&&!isOpponentGoal(g,e))streak(team[11],JSON.stringify([a,b]),true);}
    previous=current;tails=nextTails;
  }
  if(games.length){team[8].value=points;team[9].value=totalGoals;team[8].holders.add(season);team[9].holders.add(season);}
  for(const r of ballots)record(personal[14],r.votes,resolve(r.candidate)||r.candidate);
  return {personal,team};
}
