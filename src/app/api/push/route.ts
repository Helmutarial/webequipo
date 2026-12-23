import { defaults, topics } from "@/lib/preferences";
import { createHash } from "node:crypto";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { keys, validSubscription, testDevice } from "@/lib/push";

export async function GET() {
  return Response.json({publicKey:(await keys()).publicKey},{headers:{"Cache-Control":"no-store"}});
}

export async function POST(request:Request) {
  const fail=(status=400)=>Response.json({ok:false},{status});
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail();
  const input=await request.json().catch(()=>null);
  if (!input || !validSubscription(input.subscription)) return fail();
  const {subscription,action,match,token}=input;
  const {endpoint}=subscription;
  const db=await getDatabase();
  const existing=await db.get<{subscription:string;news:number;preferences:string|null}>("SELECT subscription,news,preferences FROM push_devices WHERE endpoint=?",endpoint);
  if (existing) {
    const saved=JSON.parse(existing.subscription);
    if(saved.keys.auth!==subscription.keys.auth || saved.keys.p256dh!==subscription.keys.p256dh) return fail(403);
  }
  if(action==="test") {
    if(!existing) return fail(403);
    try {
      await testDevice(JSON.parse(existing.subscription));
      return Response.json({ok:true});
    } catch (error) {
      console.warn("Prueba push fallida",(error as {statusCode?:number}).statusCode);
      return fail(502);
    }
  }
  if(action==="stop") {
    await db.run("UPDATE users SET approval_push=NULL WHERE json_extract(approval_push,'$.endpoint')=? AND json_extract(approval_push,'$.keys.auth')=?",endpoint,subscription.keys.auth);
    await db.run("DELETE FROM push_calls WHERE endpoint=?",endpoint);
    await db.run("DELETE FROM push_devices WHERE endpoint=?",endpoint);
    return Response.json({ok:true});
  }
  if(action==="save") {
    if(typeof input.news!=="boolean" || typeof input.calls!=="boolean") return fail();
    const prefs=input.preferences;
    if (prefs!==undefined && (!prefs || topics.some(key=>typeof prefs[key]!=="boolean") ||
        prefs.news!==input.news || topics.some(key=>key!=="news" && prefs[key])!==input.calls)) return fail();
    let grant;
    if(input.calls && token) {
      if(typeof token!=="string" || !/^[a-f0-9]{64}$/.test(token) || typeof match!=="string") return fail();
      const digest=createHash("sha256").update(token).digest("hex");
      grant=await db.get<{player:string;permission:string;game:string}>(`SELECT l.player_id AS player,l.digest AS permission,l.match_id AS game
        FROM response_links l JOIN matches m ON m.id=l.match_id WHERE l.digest=? AND l.match_id=? AND m.status='upcoming' AND m.date>?`,
        digest,match,new Date().toLocaleString("sv-SE",{timeZone:"Europe/Madrid"}).replace(" ","T"));
      if(!grant) return fail(403);
    } else if(input.calls) {
      const session=await getRequestSession();
      if(session) grant=await db.get<{player:string;permission:string;game:string}>("SELECT playerId AS player,id AS permission,'' AS game FROM users WHERE email=? AND status='APPROVED' AND playerId<>''",session.email);
      if(!grant && !await db.get("SELECT 1 FROM push_calls WHERE endpoint=? AND match_id<>''",endpoint)) return fail(403);
    }
    await db.run("INSERT INTO push_devices(endpoint,subscription,news) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET news=excluded.news",
      endpoint,JSON.stringify({endpoint,keys:subscription.keys}),Number(input.news));
    if(prefs) await db.run("UPDATE push_devices SET preferences=? WHERE endpoint=?",JSON.stringify(prefs),endpoint);
    if(!input.calls) await db.run("DELETE FROM push_calls WHERE endpoint=?",endpoint);
    if(grant) await db.run("INSERT OR REPLACE INTO push_calls(endpoint,match_id,player,permission) VALUES(?,?,?,?)",endpoint,grant.game,grant.player,grant.permission);
  } else if(action!=="status") return fail();
  const calls=await db.get(`SELECT 1 FROM push_calls c WHERE c.endpoint=? AND (
    EXISTS(SELECT 1 FROM response_links WHERE match_id=c.match_id AND player_id=c.player AND digest=c.permission)
    OR (c.match_id='' AND EXISTS(SELECT 1 FROM users WHERE id=c.permission AND playerId=c.player AND status='APPROVED')))`,endpoint);
  const session=calls && await getRequestSession();
  const personal=session && await db.get(`SELECT 1 FROM push_calls c JOIN users u ON u.id=c.permission AND u.playerId=c.player
    WHERE c.endpoint=? AND c.match_id='' AND u.email=? AND u.status='APPROVED'`,endpoint,session.email);
  const legacy=personal && await db.get("SELECT reminders FROM birthdays b JOIN push_calls c ON b.user_id=c.permission AND b.player_id=c.player WHERE c.endpoint=? AND c.match_id=''",endpoint);
  const preferences=action==="save" ? input.preferences : existing?.preferences ? JSON.parse(existing.preferences) : defaults(!!existing?.news,!!calls,!!legacy?.reminders);
  return Response.json({preferences,news:action==="save"?input.news:!!existing?.news,calls:!!calls,personal:!!personal});
}
