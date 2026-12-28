self.addEventListener("push", event => {
  const pl = event.data?.json().language !== "en";
  event.waitUntil(self.registration.showNotification(pl ? "Gazeta Leilon" : "The Leilon Gazette", {
    body: pl ? "W Gazecie czekają nowe wieści z miasta." : "Read the latest news from Leilon.",
    tag:"leilon-gazette"
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    const city = windows.find(client => new URL(client.url).pathname === "/");
    if (!city) return self.clients.openWindow("/#gazette");
    city.postMessage("open-gazette");
    return city.focus();
  })());
});
