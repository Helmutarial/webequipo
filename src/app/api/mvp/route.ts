import { getDatabase } from "@/lib/db";
import { getRequestSession,isStaffRequest } from "@/lib/auth";
import { fixtureWindow,madridClock } from "@/lib/club-clock";
import { seasonTally } from "@/lib/mvp-history";
import { ballotSquad } from "@/lib/mvp-squad";
import { after } from "next/server";
import { memberDevices,sendAlerts } from "@/lib/push";

const fail=(status=400)=>Response.json({error:"Operación no disponible"},{status});
const json=(value:unknown)=>Response.json(value,{headers:{"Cache-Control":"private, no-store"}});
async function context(game:string){
  const db=await getDatabase();
  const match=await db.get("SELECT * FROM matches WHERE id=?",game);
  if(!match)return;
  const squad=await ballotSquad(db,match);
  const session=await getRequestSession();
  const user=session && await db.get("SELECT playerId FROM users WHERE email=? AND status='APPROVED'",session.email);
  const voter=squad.includes(user?.playerId)?user.playerId:null;
  const historical=await db.get("SELECT 1 FROM mvp_history WHERE game=?",game);
  const poll=await db.get("SELECT closed,candidates FROM mvp_polls WHERE game=?",game);
  const candidates:string[]=JSON.parse(poll?.candidates||"[]");
  const w=fixtureWindow(match.date),now=madridClock().getTime();
  if(poll && !poll.closed && now>=w.closes)await db.run("UPDATE mvp_polls SET closed=1 WHERE game=?",game);
  const state=historical || poll?.closed || now>=w.closes?"closed":now<w.opens || match.status!=="finished"?"waiting":candidates.length?"open":"idle";
  return {db,squad,voter,candidates,state,historical,published:historical || !!await db.get("SELECT 1 FROM mvp_publications WHERE game=?",game),match};
}
export async function GET(req:Request){
  const params=new URL(req.url).searchParams;
  const game=params.get("game");
  if(!game && params.has("records")){
    const db=await getDatabase();
    return json(await db.all(`WITH counts AS (
      SELECT game,candidate,real AS votes FROM mvp_history UNION ALL
      SELECT v.game,candidate,count(*) FROM mvp_votes v JOIN mvp_polls p ON p.game=v.game
      WHERE p.closed=1 AND NOT EXISTS(SELECT 1 FROM mvp_history h WHERE h.game=v.game) GROUP BY v.game,candidate)
      SELECT candidate,max(votes) AS votes FROM counts JOIN matches m ON m.id=game
      WHERE season=? AND competition LIKE 'Liga%' GROUP BY candidate`,params.get("season")||""));
  }
  if(!game)return json(await (await getDatabase()).all(seasonTally,params.get("season")||""));
  const c=await context(game);
  if(!c)return fail(404);
  const {db,squad,voter,candidates,state,published}=c;
  const voted=voter && await db.get("SELECT 1 FROM mvp_votes WHERE game=? AND voter=?",game,voter);
  const results=state==="closed" && published ? c.historical?
    await db.all("SELECT candidate,real+assigned AS votes FROM mvp_history WHERE game=? ORDER BY votes DESC,candidate",game):
    await db.all("SELECT candidate,count(*) AS votes FROM mvp_votes WHERE game=? GROUP BY candidate ORDER BY votes DESC,candidate",game):[];
  return json({state,eligible:candidates,nominees:state==="idle" && await isStaffRequest()?squad:[],voter,voted:!!voted,results});
}
export async function POST(req:Request){
  if(!req.headers.get("content-type")?.startsWith("application/json"))return fail();
  const body=await req.json().catch(()=>null);
  if(typeof body?.game!=="string")return fail();
  const {game,action,player}=body;
  const c=await context(game);
  if(!c)return fail(404);
  const {db,squad,voter,state}=c;
  if(action==="seen"){
    const session=await getRequestSession();
    if(!session||!c.published||typeof player!=="string"||!await db.get("SELECT id FROM players WHERE id=?",player))return fail(403);
    const result=await db.run("INSERT OR IGNORE INTO mvp_views(user_id,game,winner) SELECT id,?,? FROM users WHERE email=? AND status='APPROVED'",game,player,session.email);
    return json({first:!!result.changes});
  }
  if(action==="vote"){
    if(!voter||state!=="open"||!c.candidates.includes(player))return fail(403);
    const result=await db.run(`INSERT OR IGNORE INTO mvp_votes(game,voter,candidate) SELECT game,?,? FROM mvp_polls
      WHERE game=? AND closed=0 AND EXISTS(SELECT 1 FROM json_each(candidates) WHERE value=?)`,voter,player,game,player);
    return result.changes?json({ok:true}):fail(409);
  }
  if(!await isStaffRequest())return fail(403);
  if(action==="open" && state==="idle"){
    const ids=body.candidates;
    if(!Array.isArray(ids)||ids.length<1||ids.length>5||new Set(ids).size!==ids.length||ids.some(id=>!squad.includes(id)))return fail();
    const result=await db.run(`INSERT INTO mvp_polls(game,candidates) VALUES(?,?) ON CONFLICT(game) DO UPDATE SET candidates=excluded.candidates
      WHERE mvp_polls.closed=0 AND mvp_polls.candidates='[]'`,game,JSON.stringify(ids));
    if(!result.changes)return fail(409);
    after(async()=>sendAlerts({title:"Vota al MVP · Aldapan Gora",body:"Elige al MVP contra "+c.match.opponent+".",tag:"mvp-"+game,path:"/partidos/"+encodeURIComponent(game)+"?vista=mvp"},await memberDevices(squad,"mvp"),14400));
    return json({ok:true});
  }
  return fail(409);
}
