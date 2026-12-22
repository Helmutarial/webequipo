import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

async function account(){
  const session=await getRequestSession();
  if(!session) return;
  const db=await getDatabase();
  const user=await db.get("SELECT playerId,role FROM users WHERE email=? AND status='APPROVED'",session.email);
  if(user) return {db, player:user.playerId, admin:user.role==="ADMIN" && session.role==="ADMIN"};
}
const denied=()=>new Response(null,{status:403});

export async function GET(request:Request){
  const user=await account();
  if(!user) return denied();
  const target=new URL(request.url).searchParams.get("player") || user.player;
  if(!target || (!user.admin && target!==user.player)) return denied();
  const note=await user.db.get("SELECT body,version,seen,updated FROM tactical_notes WHERE player_id=?",target);
  return Response.json(note || null,{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request){
  const user=await account();
  if(!user || !request.headers.get("content-type")?.startsWith("application/json")) return denied();
  const input=await request.json().catch(()=>null);
  if(!Number.isSafeInteger(input?.version)) return new Response(null,{status:400});
  const {db}=user;
  if(input.action==="read" && user.player){
    const row=await db.run("UPDATE tactical_notes SET seen=1 WHERE player_id=? AND version=?",user.player,input.version);
    return new Response(null,{status:row.changes?204:409});
  }
  if(!user.admin || input.action!=="publish") return denied();
  if(typeof input.player!=="string" || typeof input.body!=="string" || input.body.length>4000 ||
    !await db.get("SELECT 1 FROM players WHERE id=? AND active=1",input.player)) return new Response(null,{status:400});
  const body=input.body.trim();
  const updated=new Date().toISOString();
  const result=input.version===0 ?
    await db.run("INSERT OR IGNORE INTO tactical_notes(player_id,body,updated) VALUES(?,?,?)",input.player,body,updated) :
    await db.run("UPDATE tactical_notes SET body=?,updated=?,seen=0,version=version+1 WHERE player_id=? AND version=?",body,updated,input.player,input.version);
  if(!result.changes) return new Response(null,{status:409});
  return Response.json({body,updated,seen:0,version:input.version+1});
}
