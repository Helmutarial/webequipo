import { reportReader } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

type Context = { params:Promise<{id:string}> };

async function access(context:Context) {
  const reader = await reportReader();
  if (!reader?.playerId) return new Response(null,{status:403});
  const {id} = await context.params;
  const db = await getDatabase();
  if (!await db.get("SELECT 1 FROM matches WHERE id=? AND status='finished'",id)) return new Response(null,{status:404});
  return {db,id,playerId:reader.playerId};
}

export async function GET(_:Request,context:Context) {
  const scope=await access(context);
  if(scope instanceof Response) return scope;
  const {db,id,playerId}=scope;
  const row=await db.get("SELECT body FROM personal_match_analysis WHERE match_id=? AND player_id=?",id,playerId);
  return Response.json({body:row?.body ?? ""},{headers:{"Cache-Control":"private, no-store"}});
}

export async function PUT(request:Request,context:Context) {
  const scope=await access(context);
  if(scope instanceof Response) return scope;
  const body=(await request.json().catch(()=>null))?.body;
  if(typeof body!=="string" || body.length>3000) return new Response(null,{status:400});
  const {db,id,playerId}=scope;
  await db.run("INSERT INTO personal_match_analysis(match_id,player_id,body) VALUES(?,?,?) ON CONFLICT(match_id,player_id) DO UPDATE SET body=excluded.body",id,playerId,body);
  return new Response(null,{status:204});
}