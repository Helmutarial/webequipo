import { NextRequest, NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { isAdminRequest,isStaffRequest } from "@/lib/auth";
import { Match, MatchEvent } from "@/lib/matches";

const cleanEvents = (events: MatchEvent[] = []) => events.map((event) => ({ minute: Number(event.minute) || 0, type: event.type, player: event.player || "", relatedPlayer: event.relatedPlayer || "", detail: event.detail || "" })).filter((event) => event.type && event.player).sort((a, b) => a.minute - b.minute);
const cleanMatch = (body: Partial<Match>, id: string): Match => ({
  id,
  isHome: body.isHome !== false,
  lineup: body.lineup,
  season: body.season || "2026/27",
  opponent: body.opponent?.trim() || "Rival",
  opponentShort: body.opponentShort?.trim().toUpperCase() || "RIV",
  date: body.date || new Date().toISOString().slice(0, 16),
  competition: body.competition?.trim() || "Amistoso",
  venue: body.venue?.trim() || "Campo Municipal - Gora",
  status: body.status === "finished" ? "finished" : "upcoming",
  duration: Math.max(1, Number(body.duration) || 90),
  homeScore: body.homeScore == null ? null : Number(body.homeScore),
  awayScore: body.awayScore == null ? null : Number(body.awayScore),
  starters: [...new Set(body.starters || [])].filter(Boolean),
  substitutes: [...new Set(body.substitutes || [])].filter(Boolean),
  events: cleanEvents(body.events),
});

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) { const { id } = await params; const database = await getDatabase(); const row = await database.get("SELECT * FROM matches WHERE id = ?", id); if (!row) return NextResponse.json({ error: "Partido no encontrado" }, { status: 404 }); return NextResponse.json({ ...row, lineup: row.lineup ? JSON.parse(row.lineup) : undefined, isHome: Number(row.isHome ?? 1) === 1, duration: Number(row.duration || 90), starters: JSON.parse(row.starters), substitutes: JSON.parse(row.substitutes), events: JSON.parse(row.events) }); }

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin=await isAdminRequest();
  if (!admin && !(await isStaffRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id } = await params;
  const input = await request.json();
  const database = await getDatabase();
  const before = await database.get("SELECT date,venue,status,homeScore,awayScore,isHome,updated_at,opponent,opponentShort,competition,season FROM matches WHERE id=?",id);
  if (!before) return NextResponse.json({error:"Partido no encontrado"},{status:404});
  if(!admin && before.status!=="upcoming") return NextResponse.json({error:"No autorizado"},{status:403});
  const match = cleanMatch({...input,...(!admin ? {date:before.date,venue:before.venue,opponent:before.opponent,opponentShort:before.opponentShort,competition:before.competition,season:before.season} : {}),isHome:admin ? input.isHome ?? Boolean(before.isHome) : Boolean(before.isHome)},id);
  if (match.lineup && (match.lineup.length!==5 || match.lineup.some((row,i)=>!Array.isArray(row)||row.length!==[1,3,2,4,1][i]) ||
    match.lineup.flat().filter(Boolean).join("|")!==match.starters.join("|"))) match.lineup=undefined;
  if (match.status==="finished" && [match.homeScore,match.awayScore].some(n=>n===null||!Number.isInteger(n)||n<0)) return NextResponse.json({error:"Revisa el marcador"},{status:400});
  if (match.events.some(e=>!Number.isInteger(e.minute)||e.minute<0||e.minute>match.duration)) return NextResponse.json({error:"Revisa los minutos"},{status:400});
  const updated_at = new Date().toISOString();
  const result=await database.run("UPDATE matches SET lineup=?, season=?, opponent=?, opponentShort=?, date=?, competition=?, venue=?, status=?, isHome=?, duration=?, homeScore=?, awayScore=?, starters=?, substitutes=?, events=?, updated_at=? WHERE id=? AND updated_at=?", match.lineup ? JSON.stringify(match.lineup) : null, match.season, match.opponent, match.opponentShort, match.date, match.competition, match.venue, match.status, match.isHome ? 1 : 0, match.duration, match.homeScore, match.awayScore, JSON.stringify(match.starters), JSON.stringify(match.substitutes), JSON.stringify(match.events), updated_at, id, input.updated_at ?? before.updated_at);
  if (!result.changes) return NextResponse.json({error:"El acta cambió. Recarga antes de editar."},{status:409});

  return NextResponse.json({...match, updated_at});
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id } = await params;
  const database = await getDatabase();
  await database.run("DELETE FROM matches WHERE id=?", id);
  return NextResponse.json({ ok: true });
}
