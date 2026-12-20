import { getRequestSession } from "@/lib/auth";
import { after } from "next/server";
import { notify } from "@/lib/push";
import { getDatabase } from "@/lib/db";
import { createHash, randomBytes } from "node:crypto";

const fail = (status = 400) => Response.json({ error: "Solicitud no válida o sin permiso" }, { status });
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;

const digest = (token:string) => createHash("sha256").update(token).digest("hex");
async function access(request:Request, match:unknown) {
  const token = request.headers.get("x-response-link");
  if (token) {
    if (typeof match !== "string" || !/^[a-f0-9]{64}$/.test(token)) return;
    const db = await getDatabase();
    const link = await db.get<{playerId:string}>(`SELECT l.player_id AS playerId FROM response_links l
      JOIN matches m ON m.id=l.match_id JOIN players p ON p.id=l.player_id
      WHERE l.match_id=? AND l.digest=? AND m.status='upcoming' AND p.active=1
      AND m.date > ?`,match,digest(token),madridNow());
    if (link) return { db,admin:false,playerId:link.playerId };
    return;
  }
  const session = await getRequestSession();
  if (!session) return;
  const db = await getDatabase();
  const user = await db.get<{role:string; playerId:string}>("SELECT role,playerId FROM users WHERE email=? AND status='APPROVED'", session.email);
  if (!user) return;
  const admin = user.role === "ADMIN" && session.role === "ADMIN";
  if (admin || user.playerId) return { db, admin, playerId:user.playerId };
}

function madridNow() {
  return new Date().toLocaleString("sv-SE",{timeZone:"Europe/Madrid"}).replace(" ","T");
}

export async function GET(request: Request) {
  const match = new URL(request.url).searchParams.get("match") || "";
  const account = await access(request,match);
  if (!account) return fail(403);
  const { db, admin, playerId } = account;
  const responses = await db.all(`SELECT player_id AS playerId, availability, called, confirmation
    FROM match_responses WHERE match_id=? AND (?=1 OR player_id=?)`, match, Number(admin), playerId);
  const history = admin ? await db.all(`SELECT id,player_id AS playerId,kind,since,until_date AS untilDate,note
    FROM squad_absences ORDER BY since DESC,id DESC`) : [];
  return Response.json({ admin, playerId, responses, history }, { headers: { "Cache-Control":"private, no-store" } });
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail();
  const body = await request.json().catch(()=>null);
  const account = await access(request,body?.match);
  if (!account) return fail(403);
  const { db, admin, playerId } = account;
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
  } else {
    if (typeof match !== "string" || !await db.get("SELECT id FROM matches WHERE id=? AND status='upcoming' AND date>?", match,madridNow())) return fail();
    if (admin && action === "link") {
      const token = randomBytes(32).toString("hex");
      await db.run("INSERT OR REPLACE INTO response_links(match_id,player_id,digest) VALUES(?,?,?)",match,player,digest(token));
      return Response.json({token},{headers:{"Cache-Control":"no-store"}});
    } else if (admin && action === "revoke") {
      await db.run("DELETE FROM response_links WHERE match_id=? AND player_id=?",match,player);
    } else if (action === "call" && admin && typeof value === "boolean") {
      const changed = await db.run(`INSERT INTO match_responses(match_id,player_id,called) VALUES(?,?,?)
        ON CONFLICT(match_id,player_id) DO UPDATE SET called=excluded.called, confirmation='Pendiente'
        WHERE called<>excluded.called`,match,player,Number(value));
      if (changed.changes && value) after(()=>notify({
        title:"Convocatoria · Aldapan Gora",body:"Estás convocado. Confirma tu asistencia desde Vestuario o tu enlace privado.",
        tag:"call-"+match,path:"/partidos/"+encodeURIComponent(match)
      },{match,player}));
    } else if (action === "availability" && ["Disponible","Duda","Baja","Pendiente"].includes(value)) {
      await db.run(`INSERT INTO match_responses(match_id,player_id,availability) VALUES(?,?,?)
        ON CONFLICT(match_id,player_id) DO UPDATE SET availability=excluded.availability,
        confirmation=CASE WHEN excluded.availability='Disponible' THEN confirmation ELSE 'Pendiente' END`,match,player,value);
    } else if (action === "confirm" && ["Confirmado","No asiste","Pendiente"].includes(value)) {
      const result = await db.run(`UPDATE match_responses SET confirmation=?,
        availability=CASE WHEN ?='Confirmado' THEN 'Disponible' ELSE availability END
        WHERE match_id=? AND player_id=? AND called=1`,value,value,match,player);
      if (!result.changes) return fail();
    } else return fail(403);
  }
  return Response.json({ok:true});
}
