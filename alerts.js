"use strict";
const alertURL = LibraryCore.service + "/subscribe";
const pushKey = LibraryCore.therapy ? "BO8Vzb6cr87MwhWKpNok2bh0Br0RDh-VdYYHBqyPfJVRwzU1JPnQXFYfHWa1L5PSELFd6a8Y9EfsHvv6AJC41L8" : "BHzjU8BZUV5rx158KHly0NiBHLDYq8JqLl-o8BQ_ZxHzIM5cgyk1MW96dPEx0V4IXz1173GPG5jMQSRNaY-GKJU";
function alertExamples() {
  return `<p>${L("Examples", "Exemple")}</p><ul class="points">
    <li>${L("12 new videos added. See what’s new!", "Am adăugat 12 videoclipuri. Vezi ce e nou!")}</li>
    <li>${L("You can now choose separate alerts for new videos and new features.", "Acum poți alege separat alertele pentru clipuri noi și pentru funcții noi.")}</li>
    <li>${L("🐼 Fun fact of the day: did you know babies have more bones than adults?", "🐼 Curiozitatea zilei: știai că bebelușii au mai multe oase decât adulții?")}</li>
    <li>${L("💛 Hey, just a reminder: the library is here whenever you need a hand.", "💛 Hei, nu uita că biblioteca e aici pentru tine, oricând ai nevoie de ajutor.")}</li></ul>`;
}
function alertGuide() {
  if (LibraryCore.therapy) return `<h2>${L("Notifications", "Notificări")}</h2><p>${L("Select what you want, save and allow notifications. On iPhone, first install from Safari → Share → Add to Home Screen.", "Alege ce dorești, salvează și permite notificările. Pe iPhone instalează întâi din Safari → Partajează → Adaugă pe ecranul principal.")}</p><p>${L("Example: A new idea is ready for you. Private entries never appear on the lock screen.", "Exemplu: Ai o idee nouă pentru azi. Notițele private nu apar pe ecranul blocat.")}</p>`;
  return `<h2>🔔 ${L("Notifications", "Notificări")}</h2>
    <video src="img/alerts-${LANG}.mp4" controls playsinline preload="metadata" style="width:100%;border-radius:12px" aria-label="${L("Notification tutorial", "Tutorial notificări")}"></video>
    <p>${L("On iPhone, first open the site in Safari → Share → Add to Home Screen and launch it from the new icon.", "Pe iPhone, deschide întâi site-ul în Safari → Partajează → Adaugă pe ecranul principal și pornește aplicația din pictograma nouă.")}</p>
    <p>${L("Go to More → Notifications. Pick new videos, new features, the daily fun fact or a reminder every 14 days. Tap Save notifications → Allow. Uncheck any option and save to stop it.", "Intră la Mai mult → Notificări. Alege clipurile noi, funcțiile noi, curiozitatea zilnică sau un memento la 14 zile. Apasă Salvează notificările → Permite. Pentru dezactivare, debifează opțiunea și salvează.")}</p>
    ${alertExamples()}
    <a href="#/settings" class="btn" data-modalclose>${L("Open settings", "Deschide setările")}</a>`;
}
function alertInvite() {
  if (store.get("devicePush", null) || store.get("pushDismissed", false) ||
      !("Notification" in window && "PushManager" in window && "serviceWorker" in navigator) ||
      Notification.permission === "denied") return "";
  return `<form id="alertInvite" class="box"><b>🔔 ${L("Stay in the loop", "Ținem legătura?")}</b>
    <p>${L("New videos, new features, a daily idea and a reminder every 14 days. Change any of them in More.", "Clipuri noi, funcții noi, ideea zilei și un memento la 14 zile. Le poți opri separat din Mai mult.")}</p>
    <button type="submit" class="btn sm">${L("Enable notifications", "Activează notificările")}</button>
    <button type="button" class="chip" data-later>${L("Not now", "Nu acum")}</button>
    <span role="status"></span></form>`;
}
document.addEventListener("click", e => {
  if (!e.target.closest("#alertInvite [data-later]")) return;
  store.set("pushDismissed", true);
  $("#alertInvite").remove();
});
function alertsPanel() {
  const saved = store.get("devicePush", null);
  const p = saved || {updates:true, daily:true, reminder:true};
  const supported = "Notification" in window && "PushManager" in window && "serviceWorker" in navigator;
  return `<div class="box" id="alertsBox"><h3>🔔 ${L("Notifications", "Notificări")}</h3>
    ${supported ? `<form id="alertForm">
      ${saved ? "" : `<p class="muted">${L("Not active yet. Save and allow notifications to start.", "Încă nu sunt active. Salvează și permite notificările pentru a începe.")}</p>`}
      <p><label><input type="checkbox" name="updates" ${p.updates ? "checked" : ""}> ${L("Library updates · new videos", "Actualizări ale bibliotecii · clipuri noi")}</label></p>
      <p><label><input type="checkbox" name="features" ${(p.features ?? p.updates) ? "checked" : ""}> ${L("Feature updates", "Funcții noi în aplicație")}</label></p>
      <p><label><input type="checkbox" name="daily" ${p.daily ? "checked" : ""}> ${LibraryCore.therapy ? L("Daily idea · 9 AM (Romania)", "Ideea zilei · 09:00 (ora României)") : L("Daily fun fact · 9 AM (Romania)", "Fun fact-ul zilei · 09:00 (ora României)")}</label></p>
      <p><label><input type="checkbox" name="reminder" ${p.reminder ? "checked" : ""}> ${L("A friendly reminder every 14 days", "Un memento prietenos la fiecare 14 zile")}</label></p>
      <p class="muted">${L("For this device only. Uncheck all and save to unsubscribe.", "Doar pe acest dispozitiv. Pentru dezabonare, debifează tot și salvează.")}</p>
      <button class="btn ghost" type="submit">${L("Save notifications", "Salvează notificările")}</button>
      <span role="status"></span></form>` : `<p>${L("Push unavailable here. On iPhone, use Safari → Share → Add to Home Screen, then open the app from its icon.", "Notificările nu sunt disponibile aici. Pe iPhone, din Safari alege Partajează → Adaugă pe ecranul principal, apoi deschide aplicația din pictogramă.")}</p>`}
    <button class="chip soft" type="button" data-alertguide>${L("How it works & examples", "Cum funcționează și exemple")}</button></div>`;
}
async function saveAlerts(sub, daily, updates, reminder = false, features = updates) {
  const result = await fetch(alertURL, {method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({sub, lang:LANG, daily, updates, reminder, features})});
  if (!result.ok) throw Error("Subscription failed");
  store.set("devicePush", {daily, updates, reminder, features, lang:LANG});
}
document.addEventListener("submit", async e => {
  const form = e.target;
  const all = form.id === "alertInvite";
  if (!all && form.id !== "alertForm") return;
  e.preventDefault();
  const daily = all || form.elements.daily.checked, updates = all || form.elements.updates.checked;
  const features = all || form.elements.features.checked;
  const reminder = all || form.elements.reminder.checked, enabled = daily || updates || reminder || features;
  const status = form.querySelector("[role=status]"), button = form.querySelector("button");
  button.disabled = true;
  status.textContent = "…";
  try {
    if (enabled && await Notification.requestPermission() !== "granted") {
      status.textContent = L("Allow notifications in browser settings.", "Permite notificările în setările browserului.");
      return;
    }
    await navigator.serviceWorker.register("./sw.js");
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (enabled) {
      sub ||= await Promise.race([reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:pushKey}),
        new Promise((_, reject) => setTimeout(reject, 20000))]);
      await saveAlerts(sub, daily, updates, reminder, features);
    } else {
      if (sub) { await saveAlerts(sub, false, false); await sub.unsubscribe(); }
      store.set("devicePush", {});
    }
    if (all) form.remove();
    else {
      form.querySelector("p.muted:first-child")?.remove();
      status.textContent = L("Saved", "Salvat");
    }
  } catch {
    status.textContent = L("Couldn’t save. Try again.", "Nu s-a putut salva. Reîncearcă.");
  } finally { button.disabled = false; }
});
addEventListener("load", async () => {
  const p = store.get("devicePush", {});
  if (!(p.daily || p.updates || p.reminder || p.features) || !navigator.serviceWorker) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    reg?.update().catch(() => {});
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) store.set("devicePush", {});
    else if (p.lang !== LANG) await saveAlerts(sub, p.daily, p.updates, p.reminder, p.features);
  } catch { /* Retry language sync on next visit. */ }
});
