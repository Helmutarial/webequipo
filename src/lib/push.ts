import type { Topic } from "./preferences";
import webpush from "web-push";
import { getDatabase } from "./db";

export async function keys() {
  const db = await getDatabase();
  const read = () => db.get<{value:string}>("SELECT value FROM app_meta WHERE key='push_vapid_v1'");
  let row = await read();
  if (!row) {
    await db.run("INSERT OR IGNORE INTO app_meta(key,value) VALUES('push_vapid_v1',?)",JSON.stringify(webpush.generateVAPIDKeys()));
    row = await read();
  }
  return JSON.parse(row!.value) as {publicKey:string; privateKey:string};
}

export function validSubscription(s: webpush.PushSubscription) {
  try {
    const url = new URL(s.endpoint);
    const providers = ["fcm.googleapis.com","web.push.apple.com","updates.push.services.mozilla.com","wns.windows.com","notify.windows.com"];
    return url.protocol==="https:" && !url.port && !url.username && !url.password && !url.hash &&
      providers.some(host=>url.hostname===host || url.hostname.endsWith("."+host)) &&
      s.endpoint.length < 4096 && /^[\w-]{87}$/.test(s.keys.p256dh) && /^[\w-]{22}$/.test(s.keys.auth);
  } catch { return false; }
}

type Alert = { title:string; body:string; path:string; tag:string };
export async function testDevice(subscription:webpush.PushSubscription) {
  const alert: Alert = { title:"Aldapan Gora", body:"Prueba recibida desde el servidor del club.", path:"/", tag:"device-test" };
  await webpush.sendNotification(subscription,JSON.stringify(alert),{
    vapidDetails:{subject:"https://aldapangora.es",...await keys()},timeout:7000,TTL:120
  });
}
type Device = {endpoint:string; subscription:string};

export async function notifyBoard(id:string,name:string) {
  const db=await getDatabase();
  const devices=await db.all<Device[]>(`
    SELECT d.endpoint,d.subscription FROM push_devices d
    JOIN push_calls c ON c.endpoint=d.endpoint AND c.match_id=''
    JOIN users u ON u.id=c.permission AND u.playerId=c.player
    WHERE u.role='ADMIN' AND u.status='APPROVED'`);
  return sendAlerts({
    title:"Nueva solicitud de registro",
    body:"Solicitud para la ficha de "+name+". Toca para revisarla.",
    path:"/admin?usuarios="+encodeURIComponent(id),tag:"registro-"+id
  },devices,86400);
}

export async function notifyApproval(subscription:string) {
  const {endpoint}=JSON.parse(subscription);
  return sendAlerts({
    title:"¡Bienvenido al Aldapan Gora!",
    body:"Tu cuenta ya está aprobada. Entra y activa los avisos del equipo.",
    path:"/iniciar-sesion?instalar",tag:"cuenta-aprobada"
  },[{endpoint,subscription}],86400);
}

export async function memberDevices(players:string[] | null, topic:Topic) {
  const db=await getDatabase();
  return db.all<(Device & {player:string})[]>(`
    SELECT d.endpoint,d.subscription,c.player FROM push_devices d
    JOIN push_calls c ON c.endpoint=d.endpoint AND c.match_id=''
    JOIN users u ON u.id=c.permission AND u.playerId=c.player AND u.status='APPROVED'
    JOIN players p ON p.id=c.player AND p.active=1
    WHERE (? IS NULL OR c.player IN (SELECT value FROM json_each(?)))
      AND COALESCE(json_extract(d.preferences,?),1)=1`,players ? 1 : null,JSON.stringify(players),"$."+topic);
}

export async function clubAlert(topic:Topic,body:string,path:string,tag:string,players:string[]|null=null) {
  const devices=await memberDevices(players,topic);
  await sendAlerts({title:"Aldapan Gora",body,path,tag},devices,86400);
}

export async function notify(alert: Alert, call?: {match:string;player:string}) {
  const db=await getDatabase();
  const rows=call ? await db.all<{endpoint:string; subscription:string}[]>(`
    SELECT DISTINCT d.endpoint,d.subscription FROM push_devices d JOIN push_calls c ON c.endpoint=d.endpoint
    WHERE c.player=? AND (
      (c.match_id=? AND EXISTS(SELECT 1 FROM response_links WHERE match_id=c.match_id AND player_id=c.player AND digest=c.permission))
      OR (c.match_id='' AND EXISTS(SELECT 1 FROM users WHERE id=c.permission AND playerId=c.player AND status='APPROVED'))
    )`,call.player,call.match) :
    await db.all<{endpoint:string; subscription:string}[]>("SELECT endpoint,subscription FROM push_devices WHERE news=1");
  return sendAlerts(alert,rows,call?14400:86400);
}

export async function sendAlerts(alert:Alert,rows:Device[],TTL:number) {
  if (!rows.length) return;
  const db=await getDatabase();
  const vapidDetails={subject:"https://aldapangora.es",...await keys()};
  for (let i=0;i<rows.length;i+=10) {
    await Promise.all(rows.slice(i,i+10).map(async row=>{
      try {
        const subscription=JSON.parse(row.subscription);
        if (!validSubscription(subscription)) return;
        await webpush.sendNotification(subscription,JSON.stringify(alert),{vapidDetails,timeout:7000,TTL});
      } catch(error) {
        const status=(error as {statusCode?:number}).statusCode;
        if(status===404 || status===410) {
          await db.run("DELETE FROM push_calls WHERE endpoint=?",row.endpoint);
          await db.run("DELETE FROM push_devices WHERE endpoint=?",row.endpoint);
        } else console.warn("Aviso no entregado",status);
      }
    }));
  }
}

export function publishedNews(id:string,slug:string,title:string) {
  return notify({title:"Noticias · Aldapan Gora",body:String(title).slice(0,140),path:"/noticias/"+encodeURIComponent(slug),tag:"news-"+id});
}
