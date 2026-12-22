import { getDatabase } from "./db";
import { sendAlerts } from "./push";

const madrid = new Intl.DateTimeFormat("sv-SE", {
  timeZone:"Europe/Madrid", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", hourCycle:"h23"
});

export async function birthdaysToday(now = new Date()) {
  const day = madrid.format(now).slice(5,10);
  const db = await getDatabase();
  return db.all<{id:string; name:string}[]>(`
    SELECT DISTINCT p.id,p.name FROM players p
    JOIN users u ON u.playerId=p.id AND u.status='APPROVED'
    LEFT JOIN birthdays b ON b.user_id=u.id AND b.player_id=p.id
    LEFT JOIN roster_birthdays r ON r.player_id=p.id
    WHERE COALESCE(b.month_day,r.month_day)=? AND p.active=1 ORDER BY p.name`, day);
}

export async function dispatchBirthdays(now = new Date()) {
  const local = madrid.format(now);
  const hour = Number(madrid.formatToParts(now).find(p=>p.type==="hour")?.value);
  if (hour < 10 || hour >= 21) return;
  const day = local.slice(0,10);
  const db = await getDatabase();
  if (await db.get("SELECT 1 FROM birthday_dispatch WHERE day=?",day)) return;
  if (!(await birthdaysToday(now)).length) return;
  const devices = await db.all<{endpoint:string;subscription:string}[]>(`
    SELECT DISTINCT d.endpoint,d.subscription FROM push_devices d
    JOIN push_calls c ON c.endpoint=d.endpoint AND c.match_id=''
    JOIN users u ON u.id=c.permission AND u.playerId=c.player AND u.status='APPROVED'
    JOIN birthdays b ON b.user_id=u.id AND b.player_id=u.playerId
    WHERE b.reminders=1`);
  if (!devices.length) return;
  const claimed = await db.run("INSERT OR IGNORE INTO birthday_dispatch(day) VALUES(?)",day);
  if (!claimed.changes) return;
  await sendAlerts({
    title:"Aldapan Gora 🎂", body:"Hoy hay cumpleaños en el equipo. Entra para ver a quién felicitar.",
    path:"/personal#cumpleanos", tag:"cumple-"+day
  }, devices, 3600);
}
