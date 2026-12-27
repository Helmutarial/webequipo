import { isStaffRequest,isAdminRequest } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { clubDirectory, teamKey } from "@/lib/team-crests";

async function teams(){
  const db=await getDatabase();
  const saved=await db.all("SELECT * FROM club_teams");
  const directory=new Map(clubDirectory.map(t=>[t.id,t]));
  const aliases=await db.all("SELECT team_id,lookup FROM club_team_aliases");
  for(const team of saved) directory.set(team.id,{...team,aliases:aliases.filter(a=>a.team_id===team.id).map(a=>a.lookup)});
  const knownNames=new Set([...directory.values()].map(team=>teamKey(team.name)));
  for(const alias of aliases) knownNames.add(alias.lookup);
  const opponents=await db.all<{opponent:string}[]>("SELECT DISTINCT opponent FROM matches WHERE status != 'bye' ORDER BY opponent");
  for (const {opponent} of opponents) {
    const id=teamKey(opponent);
    if (id && !id.includes("DESCANSA") && !directory.has(id) && !knownNames.has(id)) {
      directory.set(id,{id,name:opponent,crest:""});
    }
  }
  return [...directory.values()].filter(t=>!saved.some(row=>row.archived && row.id===t.id));
}

export async function GET(){
  if(!await isStaffRequest()) return new Response(null,{status:403});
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
  const id=current?.id || crypto.randomUUID();
  const fields=["short","website","description","analysis"].map(k=>String(body[k]??"").trim());
  if(fields[0].length>12 || (fields[1] && !/^https?:\/\//i.test(fields[1])) || fields.some(v=>v.length>20000))return new Response(null,{status:400});
  const saved=await db.run(`INSERT INTO club_teams(id,name,lookup,crest,short,website,description,analysis) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,lookup=excluded.lookup,crest=excluded.crest,short=excluded.short,website=excluded.website,description=excluded.description,analysis=excluded.analysis
    ON CONFLICT(lookup) DO NOTHING`,id,name,lookup,crest,...fields);
  if(!saved.changes) return new Response(null,{status:409});
  if(current)await db.run("INSERT OR IGNORE INTO club_team_aliases(team_id,lookup) VALUES(?,?)",id,teamKey(current.name));
  return Response.json(await teams());
}

export async function DELETE(request:Request){
  if(!await isAdminRequest())return new Response(null,{status:403});
  const id=new URL(request.url).searchParams.get("id"), row=(await teams()).find(t=>t.id===id);
  if(!row || row.id==="ALDAPANGORAFC")return new Response(null,{status:400});
  const db=await getDatabase();
  await db.run("INSERT INTO club_teams(id,name,lookup,crest,archived) VALUES(?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET archived=1",row.id,row.name,teamKey(row.name),row.crest);
  return Response.json(await teams());
}