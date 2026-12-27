import { after, NextResponse } from "next/server";
import { notifyApproval } from "@/lib/push";
import { getDatabase } from "@/lib/db";
import { getRequestSession,isAdminRequest,isStaffRequest } from "@/lib/auth";

export async function GET(request:Request) {
  if (!(await isStaffRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const database = await getDatabase();
  if(new URL(request.url).searchParams.has("pending")){
    return NextResponse.json(await database.get("SELECT count(*) AS pending FROM users WHERE status='PENDING'"),{headers:{"Cache-Control":"no-store"}});
  }
  const users = await database.all(`
    SELECT users.email_verified as emailVerified, users.last_entry as lastEntry, users.id, users.email, users.name, users.playerId, users.role, users.status, users.created_at as createdAt, users.updated_at as updatedAt, users.approved_at as approvedAt, players.name as playerName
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
  if(typeof body?.id!=="string" || !["approve","reject","manage"].includes(body.action)) return NextResponse.json({}, {status:400});
  const db=await getDatabase();
  if(body.action==="manage"){
    const current=await db.get("SELECT * FROM users WHERE id=?",body.id);
    const session=await getRequestSession();
    const fail=(error:string)=>NextResponse.json({error},{status:409});
    if(!current || !["ADMIN","BOARD","NEWS_EDITOR","USER","FAN"].includes(body.role) ||
       !["APPROVED","PENDING","SUSPENDED"].includes(body.status) || typeof body.playerId!=="string" || typeof body.verified!=="boolean") return fail("Datos de cuenta no válidos.");
    if(current.status==="PENDING" && body.status==="APPROVED" && ["BOARD","ADMIN"].includes(body.role) && !body.verified)return fail("Comprueba el correo y la identidad antes de aprobar el acceso de la junta.");
    if(body.role==="FAN" && body.playerId) return fail("La cuenta de aficionado debe quedar sin ficha.");
    if(current.email===session?.email && (body.status!=="APPROVED" || body.role!=="ADMIN")) return fail("Otro administrador debe realizar ese cambio en tu cuenta.");
    const linked=body.playerId.startsWith("legend:")?await db.get("SELECT 1 FROM club_legends WHERE id=?",body.playerId.slice(7)):await db.get("SELECT 1 FROM players WHERE id=?",body.playerId);
    if(body.playerId && !linked)return fail("La ficha ya no existe.");
    const revoke=current.role!==body.role || current.playerId!==body.playerId || current.status!==body.status;
    const updated=await db.run(`UPDATE users SET role=?,playerId=?,status=?,email_verified=?,session_epoch=?,updated_at=datetime('now'),
      approved_at=CASE WHEN ?='APPROVED' THEN coalesce(approved_at,datetime('now')) ELSE approved_at END
      WHERE id=? AND (?='' OR ?!='APPROVED' OR NOT EXISTS(SELECT 1 FROM users u WHERE u.id!=? AND u.playerId=? AND u.status='APPROVED'))`,
      body.role,body.playerId,body.status,Number(body.verified),revoke?Date.now():current.session_epoch,body.status,body.id,body.playerId,body.status,body.id,body.playerId);
    if(!updated.changes)return fail("Ya existe una cuenta activa para esta ficha.");
    if(current.status==="PENDING" && body.status==="APPROVED" && current.approval_push)after(()=>notifyApproval(current.approval_push));
    return NextResponse.json({ok:true});
  }
  const pending=await db.get("SELECT approval_push FROM users WHERE id=? AND status='PENDING'",body.id);
  const result=body.action==="reject"
    ? await db.run("DELETE FROM users WHERE id=? AND status='PENDING'",body.id)
    : await db.run(`UPDATE users SET status='APPROVED',approval_push=NULL,approved_at=datetime('now'),updated_at=datetime('now')
      WHERE id=? AND status='PENDING' AND (role NOT IN ('BOARD','ADMIN') OR email_verified=1) AND (EXISTS (SELECT 1 FROM players WHERE players.id=users.playerId AND active=1) OR EXISTS(SELECT 1 FROM club_legends WHERE 'legend:'||id=users.playerId))
      AND NOT EXISTS (SELECT 1 FROM users other WHERE other.playerId=users.playerId AND other.status='APPROVED')`,body.id);
  if(!result.changes)return NextResponse.json({error:"Revisa si la ficha está activa y si ya tiene cuenta."},{status:409});
  if(body.action==="approve" && pending?.approval_push)after(()=>notifyApproval(pending.approval_push));
  return NextResponse.json({ok:true});
}

