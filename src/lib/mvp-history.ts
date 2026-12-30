import type { Database } from "sqlite";

// Published counts by candidate. A zero records a nominated player with no votes.
const games: Record<string, Record<string, number>> = {
  tato: { Juanma:2, Mauro:1, Izan:10, Juanjo:3 },
  aula: { Krepox:2, Juanma:14, Ortiz:0, Moreno:2 },
  "atletico-jabalis": { Mauro:7, Dan:2, Javi:5, Juanjo:1, "Juan Baroffi":1, Dani:0 },
  "boston-turradores": { Mauro:5, Molina:2, Dan:6, Javi:1, Padri:2 },
  "ef-tejar": { Juanma:0, Mauro:0, Molina:4, Ortiz:8, Padri:0, Dani:1 },
  alacran: { Krepox:14, Molina:4, "Juan Baroffi":0, Rey:0, Plaza:0 }
};
export async function initializeBallots(db:Database) {
  await db.exec(`CREATE TABLE IF NOT EXISTS mvp_history(game TEXT,candidate TEXT,real INTEGER,assigned INTEGER,PRIMARY KEY(game,candidate));
    CREATE TABLE IF NOT EXISTS club_jobs(id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS postmatch_forms(game TEXT PRIMARY KEY,owner TEXT,expires INTEGER,done INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS mvp_publications(game TEXT PRIMARY KEY,winner TEXT);`);
  if(!(await db.all("PRAGMA table_info(mvp_polls)")).some(column=>column.name==="candidates"))
    await db.exec("ALTER TABLE mvp_polls ADD COLUMN candidates TEXT NOT NULL DEFAULT '[]'");
  if(await db.get("SELECT 1 FROM club_jobs WHERE id='history-2026-v1'"))return;
  await db.exec("SAVEPOINT mvp_history_import");
  try {
    async function record(key:string,name:string,real:number,assigned:number){
      const game="liga-2026-27-"+key;
      const player=await db.get("SELECT id FROM players WHERE name=? COLLATE NOCASE",name);
      // Historical IDs can differ between a fresh installation and the registered roster.
      const aliases:Record<string,string>={Mauro:"mauro-m","Juan Baroffi":"juan-baroffi"};
      const candidate=player?.id ?? aliases[name] ?? name;
      await db.run("INSERT OR REPLACE INTO mvp_history VALUES(?,?,?,?)",game,candidate,real,assigned);
    }
    for(const [key,counts] of Object.entries(games))
      for(const [name,count] of Object.entries(counts))await record(key,name,count,0);
    await record("acdm-cam","Moreno",0,9);
    await record("estrella-coja","Juan Baroffi",0,9);
    await db.run(`UPDATE matches SET events=json_insert(events,'$[#]',json_object('minute',duration,'type','mvp','player','juan-baroffi')), updated_at=datetime('now')
      WHERE id='liga-2026-27-estrella-coja' AND NOT EXISTS(SELECT 1 FROM json_each(events) WHERE json_extract(value,'$.type')='mvp')`);
    await db.run("INSERT INTO club_jobs VALUES('history-2026-v1')");
    await db.exec("RELEASE mvp_history_import");
  }catch(error){await db.exec("ROLLBACK TO mvp_history_import; RELEASE mvp_history_import");throw error;}
}
export const seasonTally = `WITH points AS (
  SELECT game,candidate,real,assigned FROM mvp_history
  UNION ALL SELECT v.game,v.candidate,count(*),0 FROM mvp_votes v JOIN mvp_polls p ON p.game=v.game
  WHERE p.closed=1 AND NOT EXISTS(SELECT 1 FROM mvp_history h WHERE h.game=v.game) GROUP BY v.game,v.candidate
) SELECT candidate,sum(real) AS realVotes,sum(assigned) AS assigned,sum(real+assigned) AS votes
FROM points JOIN matches m ON m.id=points.game WHERE m.season=? AND m.competition LIKE 'Liga%'
GROUP BY candidate ORDER BY votes DESC,candidate`;
