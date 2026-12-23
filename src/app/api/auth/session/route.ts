import { NextResponse } from "next/server";
import { getRequestSession,viewCookie } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

export async function GET() {
  return NextResponse.json({ session: await getRequestSession() },{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request) {
  const session = await getRequestSession();
  if (!session || (session.role!=="ADMIN" && !session.playerView)) return new Response(null,{status:403});
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null,{status:415});
  const body = await request.json().catch(()=>null);
  if (typeof body?.playerView!=="boolean") return new Response(null,{status:400});
  const db = await getDatabase();
  const admin = await db.get("SELECT id FROM users WHERE email=? AND role='ADMIN' AND status='APPROVED'",session.email);
  if (!admin) return new Response(null,{status:403});
  const response = NextResponse.json({ok:true});
  // Solo reduce permisos. La sesión firmada y el jugador vinculado siguen siendo los mismos.
  if (body.playerView) response.cookies.set(viewCookie,"1",{
    httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:7*86400
  });
  else response.cookies.delete(viewCookie);
  return response;
}

export async function PATCH() {
  const session=await getRequestSession();
  if (!session) return new Response(null,{status:401});
  const db=await getDatabase();
  await db.run("UPDATE users SET last_entry=? WHERE email=? AND status='APPROVED'",new Date().toISOString(),session.email);
  return new Response(null,{status:204});
}
