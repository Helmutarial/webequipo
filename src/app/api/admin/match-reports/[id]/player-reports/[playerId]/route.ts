import { saveAnalysis } from "@/lib/report-store";
import { NextRequest, NextResponse } from "next/server";
import { isStaffRequest,isAdminRequest } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string; playerId: string }> }) {
  if (!(await isStaffRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id: matchId, playerId } = await params;
  const database = await getDatabase();
  const report = await database.get("SELECT match_id as matchId, player_id as playerId, evaluation, updated_at as updatedAt FROM match_player_reports WHERE match_id=? AND player_id=?", matchId, playerId);
  const comments = await database.all("SELECT comments.id, comments.author_name as authorName, comments.body, comments.created_at as createdAt, comments.updated_at as updatedAt, players.photo as authorPhoto FROM match_player_report_comments comments LEFT JOIN users ON users.email=comments.user_email LEFT JOIN players ON players.id=users.playerId WHERE comments.match_id=? AND comments.player_id=? ORDER BY comments.created_at DESC", matchId, playerId);
  return NextResponse.json({ report: report || { matchId, playerId, evaluation: "" }, comments }, {headers:{"Cache-Control":"private, no-store"}});
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string; playerId: string }> }) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id: matchId, playerId } = await params;
  return saveAnalysis(matchId,request,playerId);
}
