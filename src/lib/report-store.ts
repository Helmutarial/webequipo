import { after } from "next/server";
import { clubAlert } from "./push";
import path from "node:path";
import { open, type Database } from "sqlite";
import sqlite3 from "sqlite3";
import { getDatabase } from "./db";
import { getDataDirectory } from "./data-directory";
import { getRequestSession } from "./auth";
import { sections, type Rating, type Report, type Snapshot } from "./report-format";

export async function readReport(db:Database,id:string):Promise<Snapshot>{
  const row=await db.get("SELECT overview,offensive,defensive,transitions,set_pieces AS setPieces,strengths,conclusions,needs FROM match_private_reports WHERE match_id=?",id);
  const report=Object.fromEntries(sections.map(([key])=>[key,row?.[key]??""])) as Report;
  const playerReports=await db.all<Rating[]>("SELECT player_id AS playerId,evaluation FROM match_player_reports WHERE match_id=? ORDER BY player_id",id);
  return {report,playerReports};
}

export async function reportHistory(db:Database,id:string){
  return db.all("SELECT id,created_at AS createdAt,author FROM match_report_versions WHERE match_id=? ORDER BY id DESC",id);
}

const error=(message:string,status=400)=>Response.json({error:message},{status});
export async function saveAnalysis(id:string,request:Request,singlePlayer?:string){
  const body=await request.json().catch(()=>null);
  if(!body || typeof body!=="object" || Array.isArray(body))return error("Formato incorrecto.");
  const author=(await getRequestSession())?.name||"Junta";
  await getDatabase();
  // Una conexión propia evita que otra petición escriba dentro de esta transacción.
  const db=await open({filename:path.join(getDataDirectory(),"team.db"),driver:sqlite3.Database});
  try{
    await db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
    if(!await db.get("SELECT 1 FROM matches WHERE id=?",id))return error("Partido no encontrado.",404);
    const history=await reportHistory(db,id);
    if(body.revision!==undefined && body.revision!==(history[0]?.id??0))
      return error("Otro administrador ha modificado el informe. Copia tus cambios y recarga la página.",409);
    const before=await readReport(db,id);
    let next:Snapshot;
    if(!singlePlayer && body.restore!==undefined){
      const version=await db.get("SELECT snapshot FROM match_report_versions WHERE match_id=? AND id=?",id,body.restore);
      if(!version)return error("Versión no encontrada.",404);
      next=JSON.parse(version.snapshot);
    }else{
      const data=singlePlayer?{}:body.report??body;
      const report={...before.report};
      for(const [key] of sections){
        if(data[key]===undefined)continue;
        if(typeof data[key]!=="string")return error("Revisa el texto del informe.");
        report[key]=data[key].trim();
      }
      const changes=singlePlayer?[{playerId:singlePlayer,evaluation:body.evaluation}]:body.playerReports??[];
      if(!Array.isArray(changes))return error("Revisa las valoraciones.");
      const ratings=new Map(before.playerReports.map(r=>[r.playerId,r]));
      const seen=new Set<string>();
      for(const r of changes){
        if(typeof r?.playerId!=="string"||!r.playerId||seen.has(r.playerId)||typeof r.evaluation!=="string")
          return error("Hay jugadores repetidos o sin identificar.");
        seen.add(r.playerId);
        ratings.set(r.playerId,{playerId:r.playerId,evaluation:r.evaluation.trim()});
      }
      next={report,playerReports:[...ratings.values()]};
    }
    const ids=new Set((await db.all("SELECT id FROM players")).map(p=>p.id));
    if(next.playerReports.some(r=>!ids.has(r.playerId)))return error("Hay una ficha que ya no existe. Revisa las valoraciones.");
    const now=new Date().toISOString();
    await db.run("INSERT INTO match_report_versions(match_id,snapshot,author,created_at) VALUES(?,?,?,?)",id,JSON.stringify(before),author,now);
    await db.run(`INSERT INTO match_private_reports(match_id,overview,offensive,defensive,transitions,set_pieces,strengths,conclusions,needs,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(match_id) DO UPDATE SET overview=excluded.overview,offensive=excluded.offensive,
      defensive=excluded.defensive,transitions=excluded.transitions,set_pieces=excluded.set_pieces,strengths=excluded.strengths,
      conclusions=excluded.conclusions,needs=excluded.needs,updated_at=excluded.updated_at`,id,...sections.map(([key])=>next.report[key]),now);
    if(!singlePlayer && body.restore!==undefined)await db.run("DELETE FROM match_player_reports WHERE match_id=?",id);
    for(const r of next.playerReports){
      await db.run(`INSERT INTO match_player_reports(match_id,player_id,evaluation,updated_at) VALUES(?,?,?,?)
        ON CONFLICT(match_id,player_id) DO UPDATE SET evaluation=excluded.evaluation,updated_at=excluded.updated_at
        WHERE evaluation<>excluded.evaluation`,id,r.playerId,r.evaluation,now);
    }
    const versions=await reportHistory(db,id);
    await db.exec("COMMIT");
    const path="/partidos/"+encodeURIComponent(id);
    if (sections.some(([key])=>next.report[key] && next.report[key]!==before.report[key]))
      after(()=>clubAlert("analysis","Hay novedades en el análisis del partido.",path,"analysis-"+id));
    const updated=next.playerReports.filter(r=>r.evaluation && !before.playerReports.some(old=>old.playerId===r.playerId && old.evaluation===r.evaluation));
    if (updated.length) after(()=>clubAlert("reports","Tu valoración del partido se ha actualizado.",path,"rating-"+id,updated.map(r=>r.playerId)));
    return Response.json({ok:true,...next,versions});
  }finally{
    // Cerrar la conexión también revierte cualquier transacción sin confirmar.
    await db.close();
  }
}
