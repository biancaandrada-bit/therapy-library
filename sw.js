self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("push", event => event.waitUntil(notify(event.data.json())));
async function notify({daily, lang, reminder, count, since, features, featureText}) {
  const ro = lang === "ro";
  const icon = new URL("brand-192.png", self.registration.scope).href;
  const tag = daily ? "daily" : reminder ? "reminder" : features ? "features" : "updates";
  if (features && !featureText) {
    const release = await fetch("./release.json", {cache:"no-store"}).then(r => r.json()).catch(() => null);
    featureText = release?.featureNotes?.[lang] || (ro ? "Poți alege separat alertele pentru clipuri și funcții noi." : "You can choose separate alerts for new videos and new features.");
  }
  if (self.registration.scope.includes("/therapy-library/")) {
    const body = daily ? (ro ? "Ai o idee nouă pentru azi." : "A new idea is ready for you.")
      : reminder ? (ro ? "Un moment pentru tine, când ai timp." : "A moment for you, whenever you’re ready.")
      : features ? featureText : (ro ? "Ai clipuri noi în bibliotecă." : "New videos are in your library.");
    return self.registration.showNotification(ro ? "Bibliotecă" : "Library", {
      body, tag, icon, data: {path: daily ? "./#/fact/" : "./#/"}
    });
  }
  let body = ro ? "Biblioteca a fost actualizată. Vezi ce e nou!" : "The library has been updated. See what’s new!";
  let path = "./#/";
  if (daily) {
    path = "./#/fact/";
    body = ro ? "🐼 Descoperă curiozitatea zilei!" : "🐼 Discover today’s fun fact!";
    try {
      const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
      const facts = await (await fetch(`./data/facts.json?v=${day}`, {signal:AbortSignal.timeout(3000)})).json();
      const fact = facts[(day * 7919) % facts.length][lang];
      if (fact) body = (ro ? "🐼 Știai că… " : "🐼 Fun fact of the day: ") + fact;
    } catch { /* Show the invitation even when offline. */ }
  } else if (reminder) {
    body = ro ? "💛 Hei, nu uita că biblioteca e aici pentru tine, oricând ai nevoie de ajutor."
      : "💛 Hey, just a reminder: the library is here whenever you need a hand.";
  } else if (features) {
    body = featureText;
  } else if (count > 0) {
    body = ro ? `Am adăugat ${count === 1 ? "un videoclip" : `${count}${count % 100 >= 20 || count % 100 === 0 ? " de" : ""} videoclipuri`}. Vezi ce e nou!`
      : `${count} new video${count === 1 ? "" : "s"} added. See what’s new!`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(since)) path = "./#/browse?new=" + since;
  }
  return self.registration.showNotification(ro ? "Biblioteca Părinților" : "Parenting Library", {
    body, tag, icon,
    badge: new URL("img/badge-96.png", self.registration.scope).href,
    data: {path}
  });
}
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data.path || (event.notification.data.daily ? "./#/fact/" : "./#/");
  event.waitUntil(clients.openWindow(new URL(path, self.registration.scope).href));
});
