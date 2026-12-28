"use strict";
window.LibraryCore = (() => {
  const library = document.currentScript.dataset.library;
  const therapy = library === "therapy";
  const service = `https://${library}-alerts.biancaandradabusiness.workers.dev`;
  let speed = 1, hold, visit;
  const enabled = () => store.get("usageConsent", false) === true;
  const active = () => !document.hidden && document.hasFocus();
  function tick() {
    if (!visit) return;
    const now = performance.now();
    if (visit.active) visit.ms += Math.max(0, Math.min(now, visit.lastInput + 60000) - visit.last);
    visit.last = now;
    visit.active = active();
  }
  function flush() {
    tick();
    if (!visit || !enabled() || !visit.ms) return;
    const {feature, ms, visits} = visit;
    visit.ms = 0;
    visit.visits = 0;
    fetch(service + "/usage", {
      method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
      body: JSON.stringify({feature, seconds: Math.min(3600, Math.round(ms / 1000)), visits})
    }).catch(() => {});
  }
  function measure(tab) {
    if (!enabled()) { visit = null; return; }
    const feature = ["res","resources"].includes(tab) ? "library" : tab;
    if (!["home","browse","item","library","people","saved","settings","help","calm","mood","couple","adhd","routines","cards"].includes(feature)) {
      flush(); visit = null; return;
    }
    if (visit?.feature === feature) return;
    flush();
    visit = {feature, ms:0, visits:1, last:performance.now(), lastInput:performance.now(), active:active()};
  }
  for (const type of ["pointerdown","keydown","scroll","focus"]) {
    addEventListener(type, () => { tick(); if (visit) visit.lastInput = performance.now(); }, {capture:true, passive:true});
  }
  addEventListener("blur", tick);
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => document.hidden ? flush() : tick());
  setInterval(flush, 300000);
  function settingsPanel() {
    return `<div class="box"><h3>${L("Privacy", "Confidențialitate")}</h3>
      <label><input id="coreUsage" type="checkbox" ${enabled() ? "checked" : ""}> ${L("Contribute anonymous usage statistics", "Contribuie cu statistici anonime de utilizare")}</label>
      <p class="muted small">${L("Only visit counts and active time by feature, including personal tools. No session recordings, text, searches or user IDs. Pause after one minute without interaction.", "Doar numărul de vizite și timpul activ pe funcție, inclusiv la instrumentele personale. Fără înregistrări, texte, căutări sau identificatori de utilizator. Pauză după un minut de inactivitate.")}</p></div>`;
  }
  document.addEventListener("change", e => {
    if (e.target.id === "coreUsage") { store.set("usageConsent", e.target.checked); measure("settings"); }
    if (e.target.id === "coreAuto") setPref("autoplay", e.target.checked);
  });
  async function share(text, hash) {
    const url = new URL(location.pathname, location.origin);
    url.hash = hash;
    try {
      if (navigator.share) await navigator.share({text, url:url.href});
      else { await navigator.clipboard.writeText(`${text}\n${url.href}`); return true; }
    } catch (err) {
      if (err.name !== "AbortError") prompt(L("Copy link", "Copiază linkul"), url.href);
    }
    return false;
  }
  function updateSpeed() {
    document.querySelectorAll(".pl video").forEach(v => { v.defaultPlaybackRate = v.playbackRate = speed; });
    document.querySelectorAll("[data-spd]").forEach(b => {
      b.textContent = `${speed}×`; b.classList.toggle("on", speed !== 1);
    });
  }
  function endHold() {
    if (!hold) return;
    const {video, timer, used} = hold;
    clearTimeout(timer);
    hold = null;
    if (!used) return;
    video.playbackRate = speed;
    video.closest(".pl")?.classList.remove("fast");
    const suppress = e => { e.preventDefault(); e.stopPropagation(); };
    video.addEventListener("click", suppress, {capture:true, once:true});
    setTimeout(() => video.removeEventListener("click", suppress, true), 400);
  }
  document.addEventListener("pointerdown", e => {
    const video = e.target.closest?.(".pl video");
    if (!video || TOUR || e.button > 0 || hold) return;
    const box = video.getBoundingClientRect();
    if (e.clientX < box.left + box.width * .6 || e.clientY > box.bottom - 56) return;
    hold = {video, timer:setTimeout(() => {
      hold.used = true;
      video.playbackRate = 2;
      video.closest(".pl")?.classList.add("fast");
      if (video.paused) video.play().catch(() => {});
    }, 300)};
  }, true);
  for (const type of ["pointerup","pointercancel"]) addEventListener(type, endHold, true);
  addEventListener("blur", endHold);
  document.addEventListener("contextmenu", e => { if (hold || e.target.closest?.(".pl video")) e.preventDefault(); }, true);
  document.addEventListener("play", e => {
    if (!e.target.closest?.(".pl video")) return;
    if (TOUR) e.target.pause();
    else if (!hold) e.target.playbackRate = speed;
  }, true);
  document.addEventListener("click", e => {
    if (e.target.closest("[data-spd]")) { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; updateSpeed(); }
    if (therapy && e.target.closest("[data-alertguide]")) modal(alertGuide());
  });
  function player() {
    const video = $(".pl video");
    if (therapy && video) {
      $(".pl").insertAdjacentHTML("beforeend", `<button class="lc-speed" data-spd aria-label="${L("Playback speed","Viteză de redare")}">1×</button>`);
      if (prefs().autoplay && !$("#cw") && !TOUR) video.play().catch(() => {
        if (!video.isConnected) return;
        video.muted = true; video.play().catch(() => {});
      });
    }
    if (therapy && $("#fav")) {
      const button = document.createElement("button");
      button.className = "btn ghost";
      button.textContent = L("Share", "Trimite");
      const hash = location.hash.split("?")[0];
      button.onclick = async () => {
        if (await share($(".info h1")?.textContent || L("A video", "Un videoclip"), hash))
          button.textContent = L("Link copied", "Link copiat");
      };
      $("#fav").after(button);
    }
    updateSpeed();
    const track = $(".car, .gtrack");
    if (!track || track.children.length < 2) return;
    const wrap = track.parentElement;
    if (!$(".gdots", wrap)) wrap.insertAdjacentHTML("beforeend",
      `<div class="gdots" aria-hidden="true">${"<i></i>".repeat(track.children.length)}</div><span class="gcount"></span>`);
    const sync = () => {
      const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
      wrap.querySelectorAll(".gdots i").forEach((dot,k) => dot.classList.toggle("on", i === k));
      $(".gcount", wrap).textContent = `${i + 1}/${track.children.length}`;
    };
    track.addEventListener("scroll", sync, {passive:true});
    sync();
  }
  function mount(tab) {
    endHold();
    measure(tab);
    document.querySelectorAll(".tabs a").forEach(a => {
      if (a.classList.contains("on")) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    if (tab === "item") player();
    if (tab === "settings") {
      const anchor = $("#learnBox") || $("h1",view);
      anchor?.insertAdjacentHTML("afterend", (therapy ? alertsPanel() + `<div class="box"><label>
        <input type="checkbox" id="coreAuto" ${prefs().autoplay ? "checked" : ""}> ${L("Autoplay directly hosted videos","Pornește automat clipurile redate direct")}</label></div>` : "") + settingsPanel());
    }
    if (therapy && tab === "home") $(".hello")?.insertAdjacentHTML("afterend", alertInvite());
    if (therapy && tab === "fact") {
      history.replaceState(null, "", location.pathname + "#/");
      $("#factBtn")?.click();
    }
  }
  function helpLines({lines, sos}) {
    return `<div class="helplist">${lines.map(([icon, number, description, hours]) =>
      `<div class="helpitem ${number === sos ? "sos" : ""}"><div><b>${icon} ${esc(description)}</b>${hours ? `<small>${esc(hours)}</small>` : ""}</div>
      <a class="btn ${number === sos ? "" : "ghost"}" href="tel:${number.replace(/[^\d+]/g, "")}">📞 ${esc(number)}</a></div>`).join("")}</div>`;
  }
  function peopleTabs(tab) {
    return `<nav class="lc-tools" aria-label="${L("Creators and experts","Creatori și experți")}">${[
      ["creators", L("🎥 Creators","🎥 Creatori")], ["people", L("👤 Experts cited","👤 Experți citați")]
    ].map(([key,label])=>`<a class="chip ${tab === key ? "on" : ""}" ${tab === key ? 'aria-current="page"' : ""} href="#/people?t=${key}">${label}</a>`).join("")}</nav>`;
  }
  return {mount, share, therapy, service, helpLines, peopleTabs};
})();
