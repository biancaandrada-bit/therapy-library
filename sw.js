self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("push", event => event.waitUntil(notify(event.data.json())));
async function notify({daily, lang, reminder, count, since}) {
  const ro = lang === "ro";
  if (self.registration.scope.includes("/therapy-library/")) {
    const body = daily ? (ro ? "Ai o idee nouă pentru azi." : "A new idea is ready for you.")
      : reminder ? (ro ? "Un moment pentru tine, când ai timp." : "A moment for you, whenever you’re ready.")
      : (ro ? "Ai noutăți în bibliotecă." : "There’s something new in your library.");
    return self.registration.showNotification(ro ? "Bibliotecă" : "Library", {
      body, tag: daily ? "daily" : reminder ? "reminder" : "updates", data: {path: daily ? "./#/fact/" : "./#/"}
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
  } else if (count > 0) {
    body = ro ? `Am adăugat ${count === 1 ? "un videoclip" : `${count}${count % 100 >= 20 || count % 100 === 0 ? " de" : ""} videoclipuri`}. Vezi ce e nou!`
      : `${count} new video${count === 1 ? "" : "s"} added. See what’s new!`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(since)) path = "./#/browse?new=" + since;
  }
  return self.registration.showNotification(ro ? "Biblioteca Părinților" : "Parenting Library", {
    body, tag: daily ? "daily" : reminder ? "reminder" : "updates", icon: "./img/icon-192.png", data: {path}
  });
}
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data.path || (event.notification.data.daily ? "./#/fact/" : "./#/");
  event.waitUntil(clients.openWindow(new URL(path, self.registration.scope).href));
});
