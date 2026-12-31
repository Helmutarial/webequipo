import { fixtureWindow,madridClock } from "@/lib/club-clock";
import { after } from "next/server";
import { clubAlert } from "@/lib/push";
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
    const polls=await db.all(`SELECT m.id,m.date, CASE WHEN f.match_id IS NOT NULL THEN 'defined'
      WHEN a.opened=1 AND m.date>? AND m.status='upcoming' THEN 'open' ELSE 'closed' END AS state
      FROM attendance_polls a JOIN matches m ON m.id=a.match_id
      LEFT JOIN attendance_final f ON f.match_id=a.match_id`,now);
    const votes=await db.all(`SELECT r.match_id AS game,r.player_id AS id,p.name,p.number,p.position,r.confirmation
      FROM match_responses r JOIN players p ON p.id=r.player_id
      JOIN attendance_polls a ON a.match_id=r.match_id WHERE (?=1 OR p.id=?) ORDER BY p.number,p.name`,Number(admin),playerId);
    const stamp=madridClock().getTime();
    return Response.json({admin,playerId,now,polls:polls.map(p=>({id:p.id,state:p.state!=="defined" && stamp<fixtureWindow(p.date).attendanceStart?"idle":p.state})),votes},{headers:{"Cache-Control":"private, no-store"}});
  }
  const poll=await db.get("SELECT opened,f.match_id AS finalized FROM attendance_polls LEFT JOIN attendance_final f USING(match_id) WHERE match_id=?",match);
  const upcoming=await db.get("SELECT id,date FROM matches WHERE id=? AND status='upcoming' AND date>?",match,madridNow());
  const state=poll?.finalized?"defined":!upcoming?"expired":(!poll||madridClock().getTime()<fixtureWindow(upcoming.date).attendanceStart)?"idle":poll.opened?"open":"closed";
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
    const game=await db.get("SELECT date FROM matches WHERE id=?",body.match);
    if(!game || madridClock().getTime()<fixtureWindow(game.date).attendanceEnd)return fail(409);
    const result=await db.run(`INSERT OR IGNORE INTO attendance_final(match_id)
      SELECT a.match_id FROM attendance_polls a JOIN matches m ON m.id=a.match_id
      WHERE a.match_id=? AND a.opened=0 AND m.status='upcoming' AND m.date>?
      AND EXISTS(SELECT 1 FROM match_responses WHERE match_id=a.match_id AND confirmation='Confirmado')`,body.match,madridNow());
    if(!result.changes)return fail(409);
    after(()=>clubAlert("closed","La junta ha confirmado la lista definitiva.","/vestuario?partido="+encodeURIComponent(body.match),"defined-"+body.match));
    return Response.json({ok:true});
  }
  if (body?.action==="vote") {
    const {match,value}=body;
    if(typeof match!=="string") return fail();
    const fixture=await db.get("SELECT date FROM matches WHERE id=?",match);
    if(!fixture)return fail(404);
    const window=fixtureWindow(fixture.date),now=madridClock().getTime();
    if(now<window.attendanceStart||now>=window.attendanceEnd)return fail(409);
    {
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
