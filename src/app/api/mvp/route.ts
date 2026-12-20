import { getDatabase } from "@/lib/db";
import { getRequestSession, isAdminRequest } from "@/lib/auth";
import { createHash, randomBytes } from "node:crypto";
import { calculateMatchMinutes } from "@/lib/player-stats";
import { after } from "next/server";
import { mvpDevices, sendAlerts } from "@/lib/push";

const fail=(status=400)=>Response.json({error:"Operación no disponible"},{status});
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
async function context(game:string, token:string) {
  const db=await getDatabase();
  const match=await db.get("SELECT * FROM matches WHERE id=? AND status='finished'",game);
  if(!match) return;
  const players=await db.all("SELECT id,name,alias FROM players");
  const eligible=calculateMatchMinutes({...match,starters:JSON.parse(match.starters),substitutes:JSON.parse(match.substitutes),events:JSON.parse(match.events)},players)
    .filter(r=>r.minutes>0).map(r=>r.playerId);
  const session=await getRequestSession();
  const user=token ? await db.get("SELECT voter FROM mvp_links WHERE game=? AND digest=?",game,digest(token)) :
    session && await db.get("SELECT playerId AS voter FROM users WHERE email=? AND status='APPROVED'",session.email);
  const voter=eligible.includes(user?.voter)?user.voter:null;
  return {db,voter,eligible,opponent:match.opponent};
}

export async function GET(req:Request) {
  const params=new URL(req.url).searchParams;
  const game=params.get("game");
  if(!game) {
    const db=await getDatabase();
    const results=await db.all(`SELECT candidate,count(*) AS votes FROM mvp_votes v JOIN mvp_polls p ON p.game=v.game
      JOIN matches m ON m.id=v.game WHERE p.closed=1 AND m.status='finished' AND m.season=? AND m.competition LIKE 'Liga%'
      GROUP BY candidate ORDER BY votes DESC`,params.get("season")||"");
    return Response.json(results);
  }
  const info=await context(game,req.headers.get("x-vote")||"");
  if(!info) return fail(404);
  const {db,voter,eligible}=info;
  const poll=await db.get("SELECT closed FROM mvp_polls WHERE game=?",game);
  const voted=voter && await db.get("SELECT 1 FROM mvp_votes WHERE game=? AND voter=?",game,voter);
  const results=poll?.closed?await db.all("SELECT candidate,count(*) AS votes FROM mvp_votes WHERE game=? GROUP BY candidate ORDER BY votes DESC",game):[];
  return Response.json({state:!poll?"idle":poll.closed?"closed":"open",eligible,voter,voted:!!voted,results},{headers:{"Cache-Control":"no-store"}});
}

export async function POST(req:Request) {
  if(!req.headers.get("content-type")?.startsWith("application/json")) return fail();
  const input=await req.json().catch(()=>null);
  if(typeof input?.game!=="string") return fail();
  const {game,action,player}=input;
  const info=await context(game,req.headers.get("x-vote")||"");
  if(!info) return fail(404);
  const {db,voter,eligible}=info;
  if(action==="vote"){
    if(!voter||!eligible.includes(player)) return fail(403);
    const result=await db.run("INSERT OR IGNORE INTO mvp_votes(game,voter,candidate) SELECT game,?,? FROM mvp_polls WHERE game=? AND closed=0",voter,player,game);
    if(!result.changes) return fail(409);
  } else {
    if(!await isAdminRequest()) return fail(403);
    if(action==="open" && eligible.length) {
      const devices=await mvpDevices(eligible);
      const opened=await db.run("INSERT OR IGNORE INTO mvp_polls(game) VALUES(?)",game);
      if(!opened.changes) return fail(409);
      after(()=>sendAlerts({
        title:"Vota al MVP · Aldapan Gora",
        body:"¿Quién fue el mejor contra "+info.opponent+"? Toca para votar.",
        tag:"mvp-"+game,path:"/partidos/"+encodeURIComponent(game)+"?vista=mvp"
      },devices,14400));
      return Response.json({ok:true,recipients:new Set(devices.map(d=>d.player)).size});
    }
    else if(action==="close") await db.run("UPDATE mvp_polls SET closed=1 WHERE game=?",game);
    else if(action==="link" && eligible.includes(player)){
      const token=randomBytes(32).toString("hex");
      const result=await db.run("INSERT OR REPLACE INTO mvp_links(game,voter,digest) SELECT game,?,? FROM mvp_polls WHERE game=? AND closed=0",player,digest(token),game);
      return result.changes?Response.json({token}):fail(409);
    } else return fail();
  }
  return Response.json({ok:true});
}
