import { after } from "next/server";
import { clubAlert, memberDevices, sendAlerts } from "@/lib/push";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

const fail = (status = 400) => Response.json({ error: "Solicitud no válida o sin permiso" }, { status });
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;

async function access() {
  const session = await getRequestSession();
  if (!session) return;
  const db = await getDatabase();
  const user = await db.get<{role:string; playerId:string}>("SELECT role,playerId FROM users WHERE email=? AND status='APPROVED'", session.email);
  if (!user) return;
  const admin = ["BOARD","ADMIN"].includes(user.role) && session.role===user.role;
  if (admin || user.playerId) return { db, admin, playerId:user.playerId?.startsWith("legend:") ? null : user.playerId };
}

function madridNow() {
  return new Date().toLocaleString("sv-SE",{timeZone:"Europe/Madrid"}).replace(" ","T");
}

export async function GET(request: Request) {
  const match = new URL(request.url).searchParams.get("match") || "";
  const account = await access();
  if (!account) return fail(403);
  const { db, admin, playerId } = account;
  if(new URL(request.url).searchParams.has("feed")){
    const now=madridNow();
    const polls=await db.all(`SELECT m.id, CASE WHEN f.match_id IS NOT NULL THEN 'defined'
      WHEN a.opened=1 AND m.date>? AND m.status='upcoming' THEN 'open' ELSE 'closed' END AS state
      FROM attendance_polls a JOIN matches m ON m.id=a.match_id
      LEFT JOIN attendance_final f ON f.match_id=a.match_id`,now);
    const votes=await db.all(`SELECT r.match_id AS game,r.player_id AS id,p.name,p.number,p.position,r.confirmation
      FROM match_responses r JOIN players p ON p.id=r.player_id
      JOIN attendance_polls a ON a.match_id=r.match_id ORDER BY p.number,p.name`);
    return Response.json({admin,playerId,now,polls,votes},{headers:{"Cache-Control":"private, no-store"}});
  }
  const poll=await db.get("SELECT opened,f.match_id AS finalized FROM attendance_polls LEFT JOIN attendance_final f USING(match_id) WHERE match_id=?",match);
  const upcoming=await db.get("SELECT id FROM matches WHERE id=? AND status='upcoming' AND date>?",match,madridNow());
  const state=poll?.finalized?"defined":!upcoming?"expired":!poll?"idle":poll.opened?"open":"closed";
  const responses = await db.all(`SELECT player_id AS playerId, availability, called, confirmation
    FROM match_responses WHERE match_id=? AND (?=1 OR player_id=?)`, match, Number(admin), playerId);
  const history = admin ? await db.all(`SELECT id,player_id AS playerId,kind,since,until_date AS untilDate,note
    FROM squad_absences ORDER BY since DESC,id DESC`) : [];
  return Response.json({ admin, playerId, state, responses, history }, { headers: { "Cache-Control":"private, no-store" } });
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail();
  const body = await request.json().catch(()=>null);
  const account = await access();
  if (!account) return fail(403);
  const { db, admin, playerId } = account;
  if(body?.action==="define"){
    if(!admin || typeof body.match!=="string")return fail(403);
    const result=await db.run(`INSERT OR IGNORE INTO attendance_final(match_id)
      SELECT a.match_id FROM attendance_polls a JOIN matches m ON m.id=a.match_id
      WHERE a.match_id=? AND a.opened=0 AND m.status='upcoming' AND m.date>?
      AND EXISTS(SELECT 1 FROM match_responses WHERE match_id=a.match_id AND confirmation='Confirmado')`,body.match,madridNow());
    if(!result.changes)return fail(409);
    after(()=>clubAlert("closed","La junta ha confirmado la lista definitiva.","/vestuario?partido="+encodeURIComponent(body.match),"defined-"+body.match));
    return Response.json({ok:true});
  }
  if (body?.action==="poll" || body?.action==="vote") {
    const {match,action,value}=body;
    if(typeof match!=="string") return fail();
    if(action==="poll"){
      if(!admin || typeof value!=="boolean")return fail(403);
      const result=await db.run(`INSERT INTO attendance_polls(match_id,opened)
        SELECT id,? FROM matches WHERE id=? AND status='upcoming' AND date>?
        AND NOT EXISTS (SELECT 1 FROM attendance_final WHERE match_id=matches.id)
        ON CONFLICT(match_id) DO UPDATE SET opened=excluded.opened WHERE attendance_polls.opened<>excluded.opened`,Number(value),match,madridNow());
      if(!result.changes)return fail(409);
      if(value) after(async()=>{
        const game=await db.get("SELECT opponent FROM matches JOIN attendance_polls ON match_id=matches.id WHERE matches.id=? AND opened=1",match);
        if(!game)return;
        const pending=await db.all<{id:string}[]>(`SELECT id FROM players WHERE active=1 AND NOT EXISTS
          (SELECT 1 FROM match_responses WHERE player_id=players.id AND match_id=? AND confirmation<>'Pendiente')`,match);
        await sendAlerts({
          title:"Convocatoria · Aldapan Gora",
          body:"¿Vienes contra "+game.opponent+"? Toca para responder.",
          tag:"convocatoria-"+match,
          path:"/partidos/"+encodeURIComponent(match)+"?vista=convocatoria"
        },await memberDevices(pending.map(p=>p.id),"open"),14400);
      });
    }else{
      if(!playerId || typeof value!=="boolean")return fail(403);
      const result=await db.run(`INSERT INTO match_responses(match_id,player_id,availability,called,confirmation)
        SELECT m.id,p.id,?,0,? FROM matches m JOIN attendance_polls a ON a.match_id=m.id
        JOIN players p ON p.id=? AND p.active=1
        WHERE m.id=? AND a.opened=1 AND m.status='upcoming' AND m.date>?
        ON CONFLICT(match_id,player_id) DO UPDATE SET availability=excluded.availability,called=0,confirmation=excluded.confirmation`,
        value?"Disponible":"Baja",value?"Confirmado":"No asiste",playerId,match,madridNow());
      if(!result.changes)return fail(409);
    }
    return Response.json({ok:true});
  }
  if (!body || typeof body.player !== "string" || (!admin && body.player !== playerId)) return fail(403);
  const { action, player, match, value, since, untilDate, note, id } = body;
  if (!await db.get("SELECT id FROM players WHERE id=?", player)) return fail();
  if (action === "absence" || action === "close") {
    if (!admin) return fail(403);
    if (action === "absence") {
      if (!["Lesión","Sanción"].includes(value) || typeof since !== "string" || !validDate(since) ||
        typeof note !== "string" || note.length > 180 || typeof untilDate !== "string" ||
        (untilDate && (!validDate(untilDate) || untilDate < since))) return fail();
      await db.run("INSERT INTO squad_absences(player_id,kind,since,until_date,note) VALUES(?,?,?,?,?)",
        player,value,since,untilDate || null,note.trim());
    } else {
      if (!Number.isInteger(id) || typeof untilDate !== "string" || !validDate(untilDate)) return fail();
      const result = await db.run("UPDATE squad_absences SET until_date=? WHERE id=? AND player_id=? AND since<=?",untilDate,id,player,untilDate);
      if (!result.changes) return fail();
    }
  } else return fail(403);
  return Response.json({ok:true});
}
