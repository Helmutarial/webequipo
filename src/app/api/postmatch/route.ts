import { getRequestSession,isStaffRequest } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { fixtureWindow,madridClock } from "@/lib/club-clock";
import type { MatchEvent } from "@/lib/matches";

export async function POST(request:Request){
  if(!request.headers.get("content-type")?.startsWith("application/json")||!await isStaffRequest())
    return new Response(null,{status:403});
  const session=await getRequestSession();
  const body=await request.json().catch(()=>null);
  if(!session || !body)return new Response(null,{status:400});
  const db=await getDatabase(),now=Date.now();
  if(body.action==="claim"){
    const games=await db.all(`SELECT id,opponent,date,isHome FROM matches m WHERE status IN ('upcoming','finished')
      AND homeScore IS NULL AND awayScore IS NULL AND NOT EXISTS(SELECT 1 FROM mvp_history h WHERE h.game=m.id)
      AND NOT EXISTS(SELECT 1 FROM postmatch_forms f WHERE f.game=m.id AND f.done=1) ORDER BY date DESC`);
    for(const g of games){
      if(fixtureWindow(g.date).opens>madridClock().getTime())continue;
      const claim=await db.run(`INSERT INTO postmatch_forms(game,owner,expires) VALUES(?,?,?) ON CONFLICT(game)
        DO UPDATE SET owner=excluded.owner,expires=excluded.expires WHERE done=0 AND (owner=excluded.owner OR expires<=?)`,g.id,session.email,now+15*60000,now);
      if(claim.changes){
        const row=await db.get("SELECT events FROM matches WHERE id=?",g.id);
        const existing:MatchEvent[]=JSON.parse(row.events);
        return Response.json({...g,goals:existing.filter(e=>e.type==="goal" && e.player!==g.opponent && e.player!=="rival")});
      }
    }
    return Response.json(null);
  }
  if(body.action!=="save"||typeof body.game!=="string")return new Response(null,{status:400});
  const game=await db.get("SELECT * FROM matches WHERE id=?",body.game);
  const {homeScore,awayScore,goals}=body;
  if(!game || ![homeScore,awayScore].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=99)||
    !Array.isArray(goals)||goals.length!==(game.isHome?homeScore:awayScore))return new Response(null,{status:400});
  const roster=new Set((await db.all("SELECT id FROM players")).map(p=>p.id));
  const events:MatchEvent[]=JSON.parse(game.events);
  const recorded=events.filter(e=>e.type==="goal" && (roster.has(e.player)||e.player==="Gol en propia puerta"));
  if(recorded.length>goals.length)return new Response(null,{status:409});
  for(const [i,g] of goals.entries()){
    if(!g||!roster.has(g.player)&&g.player!=="Gol en propia puerta"||g.assist&&(!roster.has(g.assist)||g.assist===g.player)||
      !Number.isInteger(g.minute)||g.minute<0||g.minute>game.duration)return new Response(null,{status:400});
    if(recorded[i])Object.assign(recorded[i],{player:g.player,minute:g.minute,relatedPlayer:g.assist||""});
    else events.push({type:"goal",minute:g.minute,player:g.player,relatedPlayer:g.assist||""});
  }
  const saved=await db.run(`UPDATE matches SET homeScore=?,awayScore=?,status='finished',events=?,updated_at=?
    WHERE id=? AND homeScore IS NULL AND awayScore IS NULL AND updated_at=? AND EXISTS(
    SELECT 1 FROM postmatch_forms WHERE game=? AND owner=? AND done=0 AND expires>?)`,
    homeScore,awayScore,JSON.stringify(events.sort((a,b)=>a.minute-b.minute)),new Date().toISOString(),game.id,game.updated_at,game.id,session.email,now);
  if(!saved.changes)return new Response(null,{status:409});
  await db.run("UPDATE postmatch_forms SET done=1 WHERE game=?",game.id);
  return Response.json({ok:true});
}
