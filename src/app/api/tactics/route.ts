import { after } from "next/server";
import { memberDevices, sendAlerts } from "@/lib/push";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

async function account(){
  const session=await getRequestSession();
  if(!session) return;
  const db=await getDatabase();
  const user=await db.get("SELECT playerId,role FROM users WHERE email=? AND status='APPROVED'",session.email);
  if(user) return {db, player:user.playerId, admin:user.role==="ADMIN" && session.role==="ADMIN",staff:["ADMIN","BOARD"].includes(user.role) && user.role===session.role};
}
const denied=()=>new Response(null,{status:403});

export async function GET(request:Request){
  const user=await account();
  if(!user) return denied();
  const target=new URL(request.url).searchParams.get("player") || user.player;
  if(!target || (!user.staff && target!==user.player)) return denied();
  const note=await user.db.get("SELECT body,version,seen,updated FROM tactical_notes WHERE player_id=?",target);
  return Response.json(note || null,{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request){
  const user=await account();
  if(!user || !request.headers.get("content-type")?.startsWith("application/json")) return denied();
  const input=await request.json().catch(()=>null);
  if(input?.action==="model"){
    if(!user.admin) return denied();
    if(typeof input.body!=="string" || input.body.length>20000 || typeof input.previous!=="string") return new Response(null,{status:400});
    const body=input.body.trim();
    if(body===input.previous) return Response.json({body});
    await user.db.run("INSERT OR IGNORE INTO app_meta(key,value) VALUES('club_game_model','')");
    const saved=await user.db.run("UPDATE app_meta SET value=? WHERE key='club_game_model' AND value=?",body,input.previous);
    if(!saved.changes) return new Response(null,{status:409});
    if(body) after(async()=>{
      const players=await user.db.all<{playerId:string}[]>("SELECT DISTINCT playerId FROM users WHERE status='APPROVED' AND playerId IS NOT NULL");
      await sendAlerts({title:"Pizarra · Aldapan Gora",body:"Hay novedades en el modelo de juego.",path:"/modelo?vista=modelo",tag:"club-model"},await memberDevices(players.map(p=>p.playerId),"model"),86400);
    });
    return Response.json({body});
  }
  if(!Number.isSafeInteger(input?.version)) return new Response(null,{status:400});
  const {db}=user;
  if(input.action==="read" && user.player){
    const row=await db.run("UPDATE tactical_notes SET seen=1 WHERE player_id=? AND version=?",user.player,input.version);
    return new Response(null,{status:row.changes?204:409});
  }
  if(!user.staff || input.action!=="publish") return denied();
  if(typeof input.player!=="string" || typeof input.body!=="string" || input.body.length>4000 ||
    !await db.get("SELECT 1 FROM players WHERE id=? AND active=1",input.player)) return new Response(null,{status:400});
  const body=input.body.trim();
  const updated=new Date().toISOString();
  const result=input.version===0 ?
    await db.run("INSERT OR IGNORE INTO tactical_notes(player_id,body,updated) VALUES(?,?,?)",input.player,body,updated) :
    await db.run("UPDATE tactical_notes SET body=?,updated=?,seen=0,version=version+1 WHERE player_id=? AND version=?",body,updated,input.player,input.version);
  if(!result.changes) return new Response(null,{status:409});
  if(body) after(async()=>sendAlerts({
    title:"Mi táctica · Aldapan Gora",body:"La Junta ha actualizado tu nota táctica.",
    path:"/modelo?vista=personal",tag:"personal-tactics"
  },await memberDevices([input.player],"tactics"),86400));
  return Response.json({body,updated,seen:0,version:input.version+1});
}
