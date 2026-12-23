import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, reportReader } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

import { reportHistory,saveAnalysis } from "@/lib/report-store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const reader = await reportReader();
  const { id } = await params;
  if (!reader || (!reader.admin && request.nextUrl.searchParams.has("version"))) {
    return NextResponse.json({ error:"No autorizado" },{status:403});
  }
  const database = await getDatabase();
  const version=request.nextUrl.searchParams.get("version");
  if(version){
    const row=await database.get("SELECT snapshot FROM match_report_versions WHERE match_id=? AND id=?",id,version);
    return row?NextResponse.json(JSON.parse(row.snapshot)):NextResponse.json({error:"Versión no encontrada."},{status:404});
  }
  const report = await database.get("SELECT match_id as matchId, overview, offensive, defensive, transitions, set_pieces as setPieces, strengths, conclusions, needs, updated_at as updatedAt FROM match_private_reports WHERE match_id=?", id);
  const playerReports = await database.all(
    "SELECT player_id AS playerId,evaluation,updated_at AS updatedAt FROM match_player_reports WHERE match_id=? AND (?=1 OR player_id=?) ORDER BY player_id",
    id,Number(reader.admin),reader.playerId);

  const headers = { "Cache-Control":"private, no-store" };
  const payload = { report: report || { matchId:id, overview:"", offensive:"", defensive:"", transitions:"", setPieces:"", strengths:"", conclusions:"", needs:"" }, playerReports };
  if (!reader.admin) return NextResponse.json(payload, {headers});
  const versions = await reportHistory(database,id);
  const comments = await database.all("SELECT comments.id, comments.author_name as authorName, comments.body, comments.created_at as createdAt, comments.updated_at as updatedAt, players.photo as authorPhoto FROM match_report_comments comments LEFT JOIN users ON users.email=comments.user_email LEFT JOIN players ON players.id=users.playerId WHERE comments.match_id=? ORDER BY comments.created_at DESC", id);
  return NextResponse.json({ ...payload, versions, comments }, {headers});
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id } = await params;
  return saveAnalysis(id,request);
}
