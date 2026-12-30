import { getDatabase } from "./db";
import { clubAlert } from "./push";
import { fixtureWindow,madridClock } from "./club-clock";

export async function runClubSchedule(now=new Date()){
  const db=await getDatabase();
  const local=madridClock(now), stamp=local.getTime();
  const day=local.toISOString().slice(0,10);
  async function once(id:string,work:()=>Promise<void>){
    if(!(await db.run("INSERT OR IGNORE INTO club_jobs VALUES(?)",id)).changes)return;
    try{await work();}catch(e){await db.run("DELETE FROM club_jobs WHERE id=?",id);throw e;}
  }
  if(local.getUTCDay()===2 && local.getUTCHours()>=10 && await db.get(
    "SELECT 1 FROM official_sync WHERE synced_at>=? AND synced_at<=?",new Date(now.getTime()-2*86400000).toISOString().slice(0,19).replace("T"," "),now.toISOString().slice(0,19).replace("T"," ")))
    await once("round-"+day,()=>clubAlert("round","Ya puedes consultar la jornada y la clasificación actualizadas.","/jornadas","round-"+day));
  const games=await db.all("SELECT id,date,status,opponent FROM matches WHERE status IN ('upcoming','finished') AND NOT EXISTS(SELECT 1 FROM mvp_history h WHERE h.game=matches.id)");
  for(const game of games){
    const w=fixtureWindow(game.date);
    if(game.status==="upcoming"){
      if(stamp>=w.attendanceStart && stamp<w.attendanceEnd){
        const result=await db.run(`INSERT INTO attendance_polls(match_id,opened) SELECT ?,1 WHERE NOT EXISTS(SELECT 1 FROM attendance_final WHERE match_id=?)
          ON CONFLICT(match_id) DO UPDATE SET opened=1 WHERE opened=0`,game.id,game.id);
        if(result.changes)await clubAlert("open","Ya puedes responder a la convocatoria contra "+game.opponent+".","/partidos/"+game.id+"?vista=convocatoria","convocatoria-"+game.id);
      }
      if(stamp<w.attendanceStart || stamp>=w.attendanceEnd)await db.run("UPDATE attendance_polls SET opened=0 WHERE match_id=? AND opened=1",game.id);
      if(stamp>=w.opens){
        // A null score means that the board still needs to enter the result.
        await db.run("UPDATE matches SET status='finished',updated_at=datetime('now') WHERE id=? AND status='upcoming'",game.id);
      }
    }
    if(stamp>=w.closes){
      await db.run("UPDATE mvp_polls SET closed=1 WHERE game=? AND closed=0",game.id);
      if(stamp>=w.publish && await db.get("SELECT 1 FROM mvp_polls WHERE game=? AND closed=1",game.id)){
        await once("mvp-publication-"+game.id,async()=>{
          const leaders=await db.all("SELECT candidate,count(*) n FROM mvp_votes WHERE game=? GROUP BY candidate ORDER BY n DESC,candidate LIMIT 2",game.id);
          const winner=leaders[0] && leaders[0].n!==leaders[1]?.n ? leaders[0].candidate : null;
          if(winner)await db.run(`UPDATE matches SET events=json_insert(events,'$[#]',json_object('minute',duration,'type','mvp','player',?)),updated_at=datetime('now')
            WHERE id=? AND NOT EXISTS (SELECT 1 FROM json_each(events) WHERE json_extract(value,'$.type')='mvp')`,winner,game.id);
          await db.run("INSERT OR REPLACE INTO mvp_publications VALUES(?,?)",game.id,winner);
          if(leaders.length)await clubAlert("mvp","Ya se ha publicado el recuento del MVP contra "+game.opponent+".","/rankings","result-"+game.id);
        });
      }
    }
  }
}
