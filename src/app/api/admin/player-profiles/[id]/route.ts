import { after } from "next/server";
import { clubAlert } from "@/lib/push";
import { birthdayKey } from "@/lib/club-date";
import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import * as XLSX from "xlsx";
import { isStaffRequest,isAdminRequest, reportReader } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { getDataDirectory } from "@/lib/data-directory";
import { privatePlayerProfileSeeds } from "@/lib/private-player-profiles";
import { sanitizeRichText } from "@/lib/rich-text";

const asNumberOrNull = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
};

type PlayerProfile = { birthday?:string; playerId: string; age: number | null; heightCm: number | null; weightKg: number | null; dominantFoot: string; naturalPosition: string; secondaryPositions: string; analysis: string; keysToUse: string; cautions: string; tacticalFit: string; updatedAt?: string };

const playerSheets: Record<string, string> = {
  "mauro-m": "MAURO #2", urko: "URKO #3", juanma: "JUANMA #4", rey: "REY #5", caspilla: "JARE #7", padri: "PADRINO #8", ortiz: "ORTIZ #9", corisco: "SERGIO #10", pedro: "PEDRO #11", javi: "JAVI #13", Jones: "DAN #14", dani: "DANI #15", krepox: "MARTÍN #17", "juan-baroffi": "BAROFFI #18", molinpower: "MOLINA #19", moreno: "MORENO #22", mario: "MARIO #25", ivan: "IVÁN #28", izan: "IZAN #38", anglada: "ANGLADA #79", juanjo: "JUANJO #80",
};

async function excelNarrative(playerId: string) {
  const sheetName = playerSheets[playerId];
  if (!sheetName) return { analysis: "", keysToUse: "", cautions: "", tacticalFit: "" };
  try {
    const source = path.join(getDataDirectory(), "imports", "Aldapan Gora.xlsx");
    const workbook = XLSX.read(await fs.readFile(source), { type: "buffer", cellText: false, cellDates: false });
    const sheet = workbook.Sheets[sheetName];
    const value = (cell: string) => String(sheet?.[cell]?.v || "").trim();
    return { analysis: value("B17"), keysToUse: value("B36"), cautions: value("B55"), tacticalFit: value("B74") };
  } catch { return { analysis: "", keysToUse: "", cautions: "", tacticalFit: "" }; }
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const reader = await reportReader();
  const { id } = await params;
  if (!reader || (!reader.admin && reader.playerId !== id)) {
    return NextResponse.json({ error:"No autorizado" },{status:403});
  }
  const database = await getDatabase();
  const stored = await database.get<PlayerProfile>("SELECT player_id as playerId, age, height_cm as heightCm, weight_kg as weightKg, dominant_foot as dominantFoot, natural_position as naturalPosition, secondary_positions as secondaryPositions, analysis, keys_to_use as keysToUse, cautions, tactical_fit as tacticalFit, updated_at as updatedAt FROM player_private_profiles WHERE player_id=?", id);
  const seed = privatePlayerProfileSeeds[id];
  const source = await excelNarrative(id);
  const profile: PlayerProfile = {
    playerId: id, age: stored?.age ?? seed?.age ?? null, heightCm: stored?.heightCm ?? seed?.heightCm ?? null, weightKg: stored?.weightKg ?? seed?.weightKg ?? null,
    dominantFoot: stored?.dominantFoot || seed?.dominantFoot || "", naturalPosition: stored?.naturalPosition || seed?.naturalPosition || "", secondaryPositions: stored?.secondaryPositions || seed?.secondaryPositions || "",
    analysis: stored?.analysis || source.analysis, keysToUse: stored?.keysToUse || source.keysToUse, cautions: stored?.cautions || source.cautions, tacticalFit: stored?.tacticalFit || source.tacticalFit, updatedAt: stored?.updatedAt,
  };
  const comments = !reader.admin ? [] : await database.all("SELECT comments.id, comments.user_email as userEmail, comments.author_name as authorName, comments.body, comments.created_at as createdAt, comments.updated_at as updatedAt, players.photo as authorPhoto FROM player_profile_comments comments LEFT JOIN users ON users.email=comments.user_email LEFT JOIN players ON players.id=users.playerId WHERE comments.player_id=? ORDER BY comments.created_at DESC", id);
  const ratings=await database.all(`SELECT r.match_id AS matchId,r.evaluation FROM match_player_reports r
    JOIN matches m ON m.id=r.match_id WHERE r.player_id=? AND trim(r.evaluation)<>'' ORDER BY m.date DESC`,id);
  if (reader.admin) {
    const birthday=await database.get("SELECT month_day FROM roster_birthdays WHERE player_id=?",id);
    profile.birthday=(birthday?.month_day ?? "").split("-").reverse().join("/");
  }
  return NextResponse.json({ profile, comments, ratings }, {headers:{"Cache-Control":"private, no-store"}});
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isStaffRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id } = await params;
  const body = await request.json();
  const database = await getDatabase();
  const player = await database.get<{ id: string }>("SELECT id FROM players WHERE id=?", id);
  if (!player) return NextResponse.json({ error: "Jugador no encontrado" }, { status: 404 });
  if (body.birthday!==undefined) {
    const key=typeof body.birthday==="string" ? birthdayKey(body.birthday) : null;
    if (key===null) return new Response(null,{status:400});
    await database.run("INSERT OR REPLACE INTO roster_birthdays(player_id,month_day) VALUES(?,?)",id,key);
  }
  if(!await isAdminRequest()){
    await database.run("INSERT INTO player_private_profiles(player_id,age,height_cm,weight_kg,dominant_foot,natural_position,secondary_positions,updated_at) VALUES(?,?,?,?,?,?,?,datetime('now')) ON CONFLICT(player_id) DO UPDATE SET age=excluded.age,height_cm=excluded.height_cm,weight_kg=excluded.weight_kg,dominant_foot=excluded.dominant_foot,natural_position=excluded.natural_position,secondary_positions=excluded.secondary_positions,updated_at=excluded.updated_at",id,asNumberOrNull(body.age),asNumberOrNull(body.heightCm),asNumberOrNull(body.weightKg),String(body.dominantFoot||""),String(body.naturalPosition||""),String(body.secondaryPositions||""));
    return NextResponse.json({ok:true});
  }
  const previous=await database.get("SELECT analysis,keys_to_use AS keysToUse,cautions,tactical_fit AS tacticalFit FROM player_private_profiles WHERE player_id=?",id);
  const original=await excelNarrative(id);
  await database.run(
    "INSERT INTO player_private_profiles (player_id,age,height_cm,weight_kg,dominant_foot,natural_position,secondary_positions,analysis,keys_to_use,cautions,tactical_fit,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,datetime('now')) ON CONFLICT(player_id) DO UPDATE SET age=excluded.age,height_cm=excluded.height_cm,weight_kg=excluded.weight_kg,dominant_foot=excluded.dominant_foot,natural_position=excluded.natural_position,secondary_positions=excluded.secondary_positions,analysis=excluded.analysis,keys_to_use=excluded.keys_to_use,cautions=excluded.cautions,tactical_fit=excluded.tactical_fit,updated_at=datetime('now')",
    id, asNumberOrNull(body.age), asNumberOrNull(body.heightCm), asNumberOrNull(body.weightKg), String(body.dominantFoot || "").trim(), String(body.naturalPosition || "").trim(), String(body.secondaryPositions || "").trim(), sanitizeRichText(String(body.analysis || "").trim()), sanitizeRichText(String(body.keysToUse || "").trim()), sanitizeRichText(String(body.cautions || "").trim()), sanitizeRichText(String(body.tacticalFit || "").trim()),
  );
  if ((["analysis","keysToUse","cautions","tacticalFit"] as const).some(key=>{
    const value=sanitizeRichText(String(body[key] || "").trim());
    return value && value!==sanitizeRichText(previous?.[key] || original[key]);
  })) after(()=>clubAlert("reports","Tu informe deportivo se ha actualizado.","/equipo/"+encodeURIComponent(id),"report-"+id,[id]));
  return NextResponse.json({ ok: true });
}
