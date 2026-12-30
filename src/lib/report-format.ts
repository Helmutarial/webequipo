import { matchMidfield } from "@/lib/recorded-formations";
import type { Match } from "./matches";
import type { Player } from "./team";
import { calculateMatchMinutes, createPlayerResolver } from "./player-stats";

export const sections = [
  ["overview","Contexto y resumen","context"],
  ["offensive","Organización ofensiva","team"],
  ["defensive","Organización defensiva","team"],
  ["transitions","Transición ofensiva","team"],
  ["setPieces","Transición defensiva y balón parado","team"],
  ["strengths","Fortalezas y debilidades","neutral"],
  ["conclusions","Conclusiones principales","conclusion"],
  ["needs","Necesidades del modelo","warning"],
] as const;
export type Field = typeof sections[number][0];
export type Report = Record<Field,string>;
export type Rating = {playerId:string; evaluation:string};
export type Snapshot = {report:Report;playerReports:Rating[]};
export type Entry = Rating & {source:string};
export type Version = {id:number;createdAt:string;author:string};
const individual = "Valoraciones individuales";
const positions = [["DC"],["EI","MP","ED"],["MCD","MC"],["LI","DFC izq.","DFC der.","LD"],["POR"]];

export function instructions(game:Match,formation:string[][],players:Player[]){
  const resolve=createPlayerResolver(players);
  const name=(ref?:string)=>players.find(p=>p.id===resolve(ref))?.name||ref||"sin registrar";
  const rows=matchMidfield(game.lineup??formation,resolve);
  const positioned=rows.length===5&&rows.every((row,i)=>row.length===positions[i].length);
  const starters=positioned?rows.map((row,i)=>row.map((id,j)=>id?positions[i][j]+" "+name(id):"").filter(Boolean).join(", ")).reverse().join("\n"):game.starters.map(name).join(", ");
  const minutes=calculateMatchMinutes(game,players).map(r=>name(r.playerId)+" "+r.minutes+" min").join(", ");
  const home=game.isHome===false?game.opponent:"Aldapan Gora";
  const away=game.isHome===false?"Aldapan Gora":game.opponent;
  const events=game.events.map(e=>{
    const time=e.type==="mvp"?"":e.minute?(e.detail?.includes("aproximado")?"≈":"")+e.minute+"′ ":"Sin minuto · ";
    const who=name(e.player);
    if(e.type==="substitution")return time+"entra "+who+" por "+name(e.relatedPlayer);
    if(e.type==="goal")return time+"gol de "+who+(e.relatedPlayer?", asistencia de "+name(e.relatedPlayer):"");
    return time+({yellow:"Amarilla",red:"Expulsión",mvp:"MVP"}[e.type])+" · "+who+(e.detail?" · "+e.detail:"");
  });
  return [
    "Redacta en español un informe táctico interno del Aldapan Gora con mis notas y los datos del acta. Si todavía no hay notas, pídemelas y espera.",
    "Distingue hechos y opiniones. No inventes jugadas, motivos, posiciones ni valoraciones. Omite los apartados y jugadores sin información.",
    "Devuelve solo texto plano, sin introducción, tablas ni despedida. Usa exactamente estos títulos, cada uno en su propia línea, con el contenido debajo.",
    ...sections.map(([,label])=>label),individual,
    "En el último apartado escribe una línea por jugador con su nombre exacto seguido de dos puntos y su valoración. No añadas dorsales.",
    "",game.competition+" · "+game.season+" · "+game.date.slice(0,10),
    home+" "+(game.homeScore??"?")+" – "+(game.awayScore??"?")+" "+away,
    "Titulares",starters||"Sin registrar","Minutos según el acta",minutes||"Sin registrar","Acciones registradas",...events,
    "","Mis notas personales",""
  ].join("\n");
}

const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const headings=new Map<string,Field|"players">();
for(const [key,label] of sections)headings.set(normalize(label),key);
for(const label of [individual,"Valoraciones por jugador","Rendimiento individual","Valoraciones"])headings.set(normalize(label),"players");
headings.set("conclusiones","conclusions");
headings.set("resumen","overview");
headings.set("transiciondefensiva","setPieces");
headings.set("balonparado","setPieces");

export function parseReport(raw:string,players:Player[]){
  const report:Partial<Report>={};
  const entries:Entry[]=[];
  const ignored:string[]=[];
  let field:Field|"players"|undefined;
  const resolve=createPlayerResolver(players);
  for(const original of raw.replace(/\r/g,"").split("\n")){
    if(/^\s*($|---+$|\x60\x60\x60)/.test(original))continue;
    const line=original.trim().replace(/\*\*|__/g,"");
    const plain=line.replace(/^(?:#{1,6}\s+|[-*•]\s+|\d+[.)-]\s*)+/,"").trim();
    const colon=plain.indexOf(":");
    const label=colon<0?plain:plain.slice(0,colon);
    const heading=headings.get(normalize(label));
    if(heading){
      field=heading;
      if(colon<0||!plain.slice(colon+1).trim())continue;
    }
    const text=heading?plain.slice(colon+1).trim():line;
    if(field==="players" || (!field && colon>0)){
      const pair=(heading?text:plain).match(/^(.{1,80}?)(?:\s*:\s*|\s+[–—-]\s+)(.*)$/);
      if(!pair){ignored.push(text);continue;}
      const source=pair[1].trim();
      const ref=source.replace(/^#\d+\s+/,"").replace(/\s*#\d+$/,"").trim();
      const exact=players.filter(p=>normalize(p.name)===normalize(ref));
      const matches=exact.length?exact:players.filter(p=>[p.id,p.alias].some(v=>normalize(v)===normalize(ref)));
      const playerId=matches.length===1?matches[0].id:matches.length?"":resolve(ref)||"";
      entries.push({source,playerId,evaluation:pair[2].trim()});
    }else if(field){
      report[field]=[report[field],text].filter(Boolean).join("\n");
    }else ignored.push(text);
  }
  return {report,entries,ignored};
}
