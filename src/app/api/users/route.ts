import { after, NextResponse } from "next/server";
import { notifyApproval } from "@/lib/push";
import { getDatabase } from "@/lib/db";
import { isAdminRequest } from "@/lib/auth";

export async function GET(request:Request) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const database = await getDatabase();
  if(new URL(request.url).searchParams.has("pending")){
    return NextResponse.json(await database.get("SELECT count(*) AS pending FROM users WHERE status='PENDING'"),{headers:{"Cache-Control":"no-store"}});
  }
  const users = await database.all(`
    SELECT users.last_entry as lastEntry, users.id, users.email, users.name, users.playerId, users.role, users.status, users.created_at as createdAt, users.updated_at as updatedAt, users.approved_at as approvedAt, players.name as playerName
    FROM users
    LEFT JOIN players ON players.id = users.playerId
    ORDER BY CASE users.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END, users.created_at DESC
  `);
  return NextResponse.json(users,{headers:{"Cache-Control":"private, no-store"}});
}

export async function PATCH(request:Request) {
  if(!await isAdminRequest()) return NextResponse.json({}, {status:403});
  if(!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({}, {status:400});
  const body=await request.json().catch(()=>null);
  if(typeof body?.id!=="string" || !["approve","reject"].includes(body.action)) return NextResponse.json({}, {status:400});
  const db=await getDatabase();
  const pending=await db.get("SELECT approval_push FROM users WHERE id=? AND status='PENDING'",body.id);
  const result=body.action==="reject"
    ? await db.run("DELETE FROM users WHERE id=? AND status='PENDING'",body.id)
    : await db.run(`UPDATE users SET status='APPROVED',approval_push=NULL,approved_at=datetime('now'),updated_at=datetime('now')
      WHERE id=? AND status='PENDING' AND EXISTS (SELECT 1 FROM players WHERE players.id=users.playerId AND active=1)
      AND NOT EXISTS (SELECT 1 FROM users other WHERE other.playerId=users.playerId AND other.status='APPROVED')`,body.id);
  if(!result.changes)return NextResponse.json({error:"Revisa si la ficha está activa y si ya tiene cuenta."},{status:409});
  if(body.action==="approve" && pending?.approval_push)after(()=>notifyApproval(pending.approval_push));
  return NextResponse.json({ok:true});
}

