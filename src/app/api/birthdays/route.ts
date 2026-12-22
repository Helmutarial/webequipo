import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { birthdaysToday } from "@/lib/birthdays";

async function member() {
  const session = await getRequestSession();
  if (!session?.playerId) return;
  const db = await getDatabase();
  return db.get<{id:string;playerId:string}>(`SELECT id,playerId FROM users
    WHERE status='APPROVED' AND email=? AND playerId=?`,session.email,session.playerId);
}

export async function GET() {
  const user = await member();
  if (!user) return new Response(null,{status:403});
  const db = await getDatabase();
  const data = await db.get("SELECT month_day,reminders FROM birthdays WHERE user_id=? AND player_id=?",user.id,user.playerId)
    ?? await db.get("SELECT month_day FROM roster_birthdays WHERE player_id=?",user.playerId);
  return Response.json({date:data?.month_day || "", reminders:!!data?.reminders, today:await birthdaysToday()},
    {headers:{"Cache-Control":"private, no-store"}});
}

export async function PUT(request:Request) {
  const user = await member();
  if (!user) return new Response(null,{status:403});
  const input = request.headers.get("content-type")?.startsWith("application/json") && await request.json().catch(()=>null);
  if (typeof input?.reminders !== "boolean" || typeof input.date !== "string") return new Response(null,{status:400});
  const {date,reminders} = input;
  if (date) {
    const parsed = new Date("2000-"+date+"T00:00:00Z");
    if (!/^\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(5,10)!==date)
      return new Response(null,{status:400});
  }
  const db = await getDatabase();
  await db.run("INSERT OR REPLACE INTO birthdays(user_id,player_id,month_day,reminders) VALUES(?,?,?,?)",
    user.id,user.playerId,date,Number(reminders));
  return new Response(null,{status:204});
}
