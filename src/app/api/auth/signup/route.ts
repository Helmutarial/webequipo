import { after, NextRequest, NextResponse } from "next/server";
import { notifyBoard,validSubscription } from "@/lib/push";
import { getDatabase } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { registrationRole,boardAdminForEmail } from "@/lib/team";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function POST(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({}, {status:400});
  const body = await request.json().catch(()=>null);
  const email = normalizeEmail(String(body?.email || ""));
  const password = String(body?.password || "");
  const playerId = String(body?.playerId || "");
  const fail=(error:string)=>NextResponse.json({error},{status:400});
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 || password.length<8 || password.length>128)
    return fail("Revisa el correo y usa una contraseña de 8 a 128 caracteres.");
  const db = await getDatabase();
  const fan=playerId==="@fan";
  const legend=playerId.startsWith("legend:");
  const player = legend ? await db.get("SELECT ? AS id,name FROM club_legends WHERE id=?",playerId,playerId.slice(7)) : fan ? {id:"",name:email.split("@")[0]} : await db.get("SELECT id,name FROM players WHERE id=? AND active=1",playerId);
  if (!player) return fail("Elige tu nombre en la plantilla.");
  const board = boardAdminForEmail(email);
  if(board && board.playerId!==player.id) return fail("El correo y la ficha no coinciden. Consulta con la junta.");
  const id=crypto.randomUUID();
  const sub=body?.subscription;
  const push=validSubscription(sub)?JSON.stringify({endpoint:sub.endpoint,keys:{auth:sub.keys.auth,p256dh:sub.keys.p256dh}}):null;
  const result=await db.run(`INSERT OR IGNORE INTO users (id,email,passwordHash,name,playerId,role,status,created_at,updated_at,approval_push)
    SELECT ?,?,?,?,?,?,'PENDING',datetime('now'),datetime('now'),?
    WHERE ?='' OR NOT EXISTS (SELECT 1 FROM users WHERE playerId=? AND status='APPROVED')`,
    id,email,hashPassword(password),player.name,player.id,fan?"FAN":registrationRole(player.id,email),push,player.id,player.id);
  if(!result.changes)return fail("Ya existe una cuenta o solicitud. Prueba a iniciar sesión o consulta con la junta.");
  after(()=>notifyBoard(id,player.name));
  return NextResponse.json({ok:true,alert:!!push});
}

