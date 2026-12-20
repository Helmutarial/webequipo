self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  const {title,body,path,tag}=event.data.json();
  event.waitUntil(self.registration.showNotification(title,{
    body,tag,icon:"/aldapan-192.png", data:{path}
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target=new URL(event.notification.data?.path || "/",self.location.origin);
  if(target.origin===self.location.origin) event.waitUntil(self.clients.openWindow(target.href));
});
