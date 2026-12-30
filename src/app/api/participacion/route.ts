import {getRequestSession,isStaffRequest} from "@/lib/auth";
import {getDatabase} from "@/lib/db";
import {randomUUID} from "node:crypto";

const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
  const session=await getRequestSession();
  if(!session)return json(null,403);
  const tab=new URL(request.url).searchParams.get("tab");
  const staff=await isStaffRequest();
  if(!staff && (tab!=="surveys"||!session.playerId))return json(null,403);
  const db=await getDatabase();
  if(tab==="surveys"){
    const rows=await db.all("SELECT id,title,options,closed FROM club_surveys ORDER BY rowid DESC");
    const result=[];
    for(const row of rows){
      const own=await db.get("SELECT choice FROM club_survey_votes WHERE survey=? AND player=?",row.id,session.playerId||"");
      const counts=staff||row.closed?await db.all("SELECT choice,count(*) AS n FROM club_survey_votes WHERE survey=? GROUP BY choice",row.id):[];
      result.push({...row,options:JSON.parse(row.options),choice:own?.choice,counts});
    }
    return json(result);
  }
  if(tab==="community")return json(await db.all(`SELECT r.rowid AS id,kind,value,coalesce(m.opponent,'Club') AS fixture
    FROM fan_responses r LEFT JOIN matches m ON m.id=r.fixture WHERE kind IN ('photo','voice','prediction','mvp') ORDER BY r.rowid DESC`));
  if(tab==="ballots"){
    const games=await db.all(`SELECT m.id,m.opponent,m.date,m.season,p.closed,p.candidates,
      EXISTS(SELECT 1 FROM mvp_history h WHERE h.game=m.id) AS historical
      FROM matches m LEFT JOIN mvp_polls p ON p.game=m.id
      WHERE p.game IS NOT NULL OR EXISTS(SELECT 1 FROM mvp_history h WHERE h.game=m.id) ORDER BY m.date DESC`);
    for(const g of games){
      g.closed=!!(g.closed||g.historical);
      g.counts=g.historical?await db.all("SELECT candidate,real AS votes,assigned FROM mvp_history WHERE game=? ORDER BY real+assigned DESC",g.id):
        await db.all(`WITH candidates AS (SELECT value AS candidate FROM json_each(?) UNION SELECT candidate FROM mvp_votes WHERE game=?)
        SELECT c.candidate,count(v.voter) AS votes,0 AS assigned FROM candidates c LEFT JOIN mvp_votes v ON v.game=? AND v.candidate=c.candidate GROUP BY c.candidate ORDER BY votes DESC`,g.candidates||"[]",g.id,g.id);
    }
    return json(games);
  }
  return json(null,400);
}
export async function POST(request:Request){
  const session=await getRequestSession();
  if(!session||!request.headers.get("content-type")?.startsWith("application/json"))return json(null,403);
  const body=await request.json().catch(()=>null);
  if(!body)return json(null,400);
  const db=await getDatabase(),{action,id}=body;
  if(action==="answer"&&session.playerId && !session.playerId.startsWith("legend:") && Number.isInteger(body.choice)){
    const r=await db.run(`INSERT INTO club_survey_votes(survey,player,choice) SELECT id,?,? FROM club_surveys
      WHERE id=? AND closed=0 AND ? BETWEEN 0 AND json_array_length(options)-1
      ON CONFLICT(survey,player) DO UPDATE SET choice=excluded.choice`,session.playerId,body.choice,id,body.choice);
    return json({ok:!!r.changes},r.changes?200:409);
  }
  if(!await isStaffRequest())return json(null,403);
  if(action==="create"){
    const opts=Array.isArray(body.options)?body.options.map((s:unknown)=>typeof s==="string"?s.trim():""):[];
    if(typeof body.title!=="string"||!body.title.trim()||body.title.length>200||opts.length<2||opts.length>10||new Set(opts).size!==opts.length||opts.some((s:string)=>!s||s.length>100))return json(null,400);
    await db.run("INSERT INTO club_surveys(id,title,options) VALUES(?,?,?)",randomUUID(),body.title.trim(),JSON.stringify(opts));
  }else if(action==="close")await db.run("UPDATE club_surveys SET closed=1 WHERE id=?",id);
  else if(action==="remove"&&Number.isSafeInteger(id))await db.run("DELETE FROM fan_responses WHERE rowid=? AND kind=? AND value=? AND kind IN ('photo','prediction','mvp','voice')",id,body.kind,body.value);
  else return json(null,400);
  return json({ok:true});
}
