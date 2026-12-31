self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  const {title,body,path,tag}=event.data.json();
  event.waitUntil(self.registration.showNotification(title,{
    body,tag,icon:"/club-crest.png?v=3", data:{path}
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target=new URL(event.notification.data?.path || "/",self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(openAlert(target.href));
});

async function openAlert(url) {
  const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const client = windows.find(w=>w.url===url) || windows.find(w=>new URL(w.url).origin===self.location.origin);
  if (!client) return self.clients.openWindow(url);
  try {
    await client.focus();
    if (await client.navigate(url)) return;
  } catch {
    // The app may have closed while the notification was being handled.
  }
  return self.clients.openWindow(url);
}
