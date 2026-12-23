import { isAdminRequest } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { clubDirectory, teamKey } from "@/lib/team-crests";

async function teams(){
  const db=await getDatabase();
  const saved=await db.all("SELECT id,name,crest FROM club_teams");
  const directory=new Map(clubDirectory.map(t=>[t.id,t]));
  for(const team of saved) directory.set(team.id,team);
  return [...directory.values()];
}

export async function GET(){
  if(!await isAdminRequest()) return new Response(null,{status:403});
  return Response.json(await teams(),{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request){
  if(!await isAdminRequest()) return new Response(null,{status:403});
  if(!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null,{status:415});
  const body=await request.json().catch(()=>null);
  const name=typeof body?.name==="string"?body.name.trim():"";
  const lookup=teamKey(name);
  if(!lookup || name.length>80) return new Response(null,{status:400});
  const rows=await teams();
  const current=rows.find(t=>t.id===body.id);
  if(body.id && !current) return new Response(null,{status:404});
  if(rows.some(t=>t.id!==current?.id && teamKey(t.name)===lookup)) return new Response(null,{status:409});
  const crest=body.crest || "";
  if(typeof crest!=="string" || (crest && !clubDirectory.some(t=>t.crest===crest) &&
    (crest.length>1400000 || !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(crest)))) return new Response(null,{status:400});
  const db=await getDatabase();
  const saved=await db.run(`INSERT INTO club_teams(id,name,lookup,crest) VALUES(?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,lookup=excluded.lookup,crest=excluded.crest
    ON CONFLICT(lookup) DO NOTHING`,current?.id || crypto.randomUUID(),name,lookup,crest);
  if(!saved.changes) return new Response(null,{status:409});
  return Response.json(await teams());
}
