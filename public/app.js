import { assignmentKeys, defaultEventType, eventTypes } from "./event-types.js";
import { changeAssignment } from "./assignment-changes.js";
const $ = (selector) => document.querySelector(selector);
const detail = $("#detail");
const message = $("#message");
let matches = [];
let selectedId = null;
let editing = false;
let savingLive = false;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function formatDate(date) {
  return new Intl.DateTimeFormat("da-DK", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
async function api(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Svaret kunne ikke læses. Genindlæs siden og prøv igen.");
  }
  if (!response.ok) throw new Error(data.error || "Noget gik galt. Prøv igen.");
  return data;
}
function setMessage(text, isError = false) {
  message.textContent = text;
  message.className = `message${isError ? " error" : ""}`;
}
function renderList() {
  $("#match-count").textContent = matches.length;
  $("#match-list").innerHTML = matches.length ? matches.map((match) => `
    <button type="button" class="match-item ${match.id === selectedId ? "selected" : ""}" data-id="${escapeHtml(match.id)}" ${match.id === selectedId ? 'aria-current="true"' : ""}>
      <span class="calendar-icon" aria-hidden="true">▦</span><span class="match-item-copy"><strong>Mod ${escapeHtml(match.opponent)}</strong><small>${escapeHtml(formatDate(match.date))}${match.meetingTime ? ` · Mødetid ${escapeHtml(match.meetingTime)}` : ""}</small></span><span class="arrow" aria-hidden="true">›</span>
    </button>`).join("") : '<p class="empty">Ingen kampe endnu.<br>Opret en kamp for at komme i gang.</p>';
}
function renderDetail(match, edit = false) {
  editing = edit;
  const isNew = !match.id;
  const eventType = eventTypes[match.eventType];
  const groups = eventType.groups;
  const allKeys = assignmentKeys(match.eventType);
  const filled = allKeys.filter((key) => match.assignments[key]?.trim()).length;
  const roster = [...(match.roster || [])];
  const slotLabels = Object.fromEntries(groups.flatMap((group) => group.posts.flatMap((post) =>
    post.keys.map((key, index) => [key, `${group.title} · ${post.title}${post.subtitle ? ` · ${post.subtitle}` : ""}${post.keys.length > 1 ? ` · person ${index + 1}` : ""}`])
  )));
  let addPendingNames = () => true;
  detail.innerHTML = `
    <div class="detail-head">
      <div><p class="eyebrow muted">${isNew ? "NY KAMP" : edit ? "REDIGER KAMP" : "KAMPDAGSPLAN"}</p><h2>${isNew ? "Opret kamp" : `Mod ${escapeHtml(match.opponent)}`}</h2><p>${isNew ? "Udfyld kampoplysninger og bemanding." : `${escapeHtml(eventType.label)} · ${escapeHtml(formatDate(match.date))}`}</p></div>
      ${!edit ? '<button class="button outline" id="edit-match" type="button"><span aria-hidden="true">✎</span> Rediger kamp</button>' : ""}
    </div>
    ${!edit ? `<div class="meeting-time"><span class="meeting-time-icon" aria-hidden="true">◷</span><span><span class="overview-label">MØDETID</span><strong>${match.meetingTime ? `Kl. ${escapeHtml(match.meetingTime)}` : "Ikke angivet"}</strong></span></div>` : ""}
    <div class="overview" aria-label="Bemandingsoverblik">
      <div class="overview-main"><span class="overview-label">BEMANDING</span><strong><span id="filled-count">${filled}</span><span class="overview-total"> / ${allKeys.length}</span></strong><span class="overview-note">pladser besat</span><div class="progress-track" aria-hidden="true"><span id="progress-fill" style="width:${filled / allKeys.length * 100}%"></span></div></div>
      <div class="overview-stat"><span class="overview-label">MANGLER</span><strong id="vacant-count">${allKeys.length - filled}</strong><span class="overview-note">ledige pladser</span></div>
      <div class="overview-stat"><span class="overview-label">HOLDET</span><strong id="overview-roster-count">${roster.length}</strong><span class="overview-note">på navnelisten</span></div>
    </div>
    <form id="match-form">
      ${edit ? `<div class="match-fields"><label class="event-type-field">Arrangementstype<select name="eventType" aria-label="Arrangementstype"><option value="${escapeHtml(match.eventType)}">${escapeHtml(eventType.label)}</option></select></label><label>Modstander<input name="opponent" value="${escapeHtml(match.opponent)}" maxlength="100" required placeholder="F.eks. gæsteholdet"></label><label>Dato<input name="date" type="date" value="${escapeHtml(match.date)}" required></label><label>Mødetid (valgfri)<input name="meetingTime" type="time" value="${escapeHtml(match.meetingTime || "")}"></label></div>` : ""}
      <section class="roster-section" aria-labelledby="roster-heading">
        <div class="roster-heading"><div><p class="group-caption">HOLDET PÅ ARBEJDE</p><h3 id="roster-heading">Navneliste <span class="count" id="roster-count">${roster.length}</span></h3></div></div>
        ${edit ? `<p class="roster-help">Skriv ét navn pr. linje og tilføj dem til listen. Træk derefter et navn til en plads, eller vælg navnet i feltet. Samme person kan have flere poster.</p>
        <div class="roster-entry"><label for="roster-input" class="sr-only">Navne, ét pr. linje</label><textarea id="roster-input" rows="3" maxlength="5000" placeholder="Skriv ét navn pr. linje"></textarea><button type="button" class="button outline" id="add-names">Tilføj navne</button></div><p id="roster-feedback" class="roster-feedback" role="status" aria-live="polite"></p>` : ""}
        <div id="roster-list" class="roster-list"></div>
      </section>
      <nav class="phase-nav" aria-label="Gå til kampens faser"><span>GÅ TIL</span>${groups.map((group, index) => `<a href="#phase-${index}">${group.title} <span aria-hidden="true">↓</span></a>`).join("")}</nav>
      ${groups.map((group, groupIndex) => `<section class="post-group" id="phase-${groupIndex}"><div class="group-heading"><span class="group-icon" aria-hidden="true">${group.icon}</span><div><span class="group-caption">${group.caption}</span><h3>${group.title}</h3></div><span class="group-count" data-group-count="${groupIndex}"></span></div><div class="posts">
        ${group.posts.map((post) => {
          const heading = `<strong>${post.title}</strong>${post.subtitle ? `<span class="post-subtitle">${post.subtitle}</span>` : ""}<span class="post-capacity">${post.keys.length} ${post.keys.length === 1 ? "person" : "personer"}</span>`;
          return `<div class="post">${post.description
            ? `<details class="post-details"><summary class="post-heading">${heading}<span class="description-toggle">Opgavebeskrivelse <span aria-hidden="true">⌄</span></span></summary><p class="post-description">${escapeHtml(post.description)}</p></details>`
            : `<div class="post-heading">${heading}</div>`}<div class="names">${post.keys.map((key, index) => edit
          ? `<label class="name-field drop-target"><span class="sr-only">${post.title}${post.subtitle ? `, ${post.subtitle}` : ""}, person ${index + 1}</span><select name="${key}" data-assignment="${key}"></select></label>`
          : `<div class="assignment-row" data-slot="${key}"><div class="name ${match.assignments[key] ? "" : "vacant"}"><span class="person-icon" aria-hidden="true">${match.assignments[key] ? "✓" : "–"}</span><span class="assignment-name">${match.assignments[key] ? escapeHtml(match.assignments[key]) : "Ikke bemandet"}</span><button type="button" class="change-assignment" data-change-slot="${key}" aria-label="Skift ${escapeHtml(slotLabels[key])}">Skift</button></div><p class="live-status" role="status"></p></div>`).join("")}</div></div>`;
        }).join("")}
      </div></section>`).join("")}
      ${edit ? `<div class="form-actions"><button class="button outline" type="button" id="cancel-edit">Annuller</button><button class="button primary" type="submit">Gem kamp</button></div>` : ""}
    </form>`;
  const rosterList = $("#roster-list");
  function updateOverview() {
    const assigned = edit
      ? Object.fromEntries([...detail.querySelectorAll("select[data-assignment]")].map((select) => [select.name, select.value]))
      : match.assignments;
    const occupied = allKeys.filter((key) => assigned[key]?.trim()).length;
    $("#filled-count").textContent = occupied;
    $("#vacant-count").textContent = allKeys.length - occupied;
    $("#overview-roster-count").textContent = roster.length;
    $("#progress-fill").style.width = `${occupied / allKeys.length * 100}%`;
    groups.forEach((group, index) => {
      const keys = group.posts.flatMap((post) => post.keys);
      const groupFilled = keys.filter((key) => assigned[key]?.trim()).length;
      detail.querySelector(`[data-group-count="${index}"]`).textContent = `${groupFilled} / ${keys.length} besat`;
    });
  }
  function renderRoster() {
    $("#roster-count").textContent = roster.length;
    rosterList.innerHTML = roster.length ? roster.map((name, index) => `
      <span class="roster-chip" ${edit ? `draggable="true" data-roster-index="${index}"` : ""}>
        ${edit ? '<span class="drag-handle" aria-hidden="true">⠿</span>' : ""}<span>${escapeHtml(name)}</span>
        ${edit ? `<button type="button" class="remove-name" data-remove-index="${index}" aria-label="Fjern ${escapeHtml(name)} fra navnelisten">×</button>` : ""}
      </span>`).join("") : '<p class="roster-empty">Ingen navne tilføjet endnu.</p>';
  }
  function refreshChoices() {
    for (const select of detail.querySelectorAll("select[data-assignment]")) {
      const current = select.value;
      select.replaceChildren(new Option("Vælg navn / ikke bemandet", ""));
      for (const name of roster) select.add(new Option(name, name));
      select.value = roster.includes(current) ? current : "";
    }
  }
  renderRoster();
  if (edit) {
    refreshChoices();
    for (const select of detail.querySelectorAll("select[data-assignment]")) select.value = match.assignments[select.name] || "";
    $("#match-form").addEventListener("change", (event) => {
      if (event.target.matches("select[data-assignment]")) updateOverview();
    });
    const rosterInput = $("#roster-input");
    const feedback = $("#roster-feedback");
    function addNames(required) {
      const names = rosterInput.value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
      if (!names.length) {
        if (required) feedback.textContent = "Skriv mindst ét navn først.";
        return !required;
      }
      if (names.some((name) => name.length > 80)) {
        feedback.textContent = "Et navn må højst være 80 tegn.";
        return false;
      }
      if (roster.length + names.length > 50) {
        feedback.textContent = "Der kan højst være 50 navne på listen.";
        return false;
      }
      if (new Set([...roster, ...names]).size !== roster.length + names.length) {
        feedback.textContent = "Et navn findes allerede på listen. Gør navnene forskellige, f.eks. med et efternavn.";
        return false;
      }
      roster.push(...names);
      rosterInput.value = "";
      feedback.textContent = `${names.length} ${names.length === 1 ? "navn tilføjet" : "navne tilføjet"}.`;
      renderRoster();
      refreshChoices();
      updateOverview();
      return true;
    }
    addPendingNames = () => addNames(false);
    $("#add-names").addEventListener("click", () => addNames(true));
    rosterList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove-index]");
      if (!button) return;
      const index = Number(button.dataset.removeIndex);
      const name = roster[index];
      const assigned = [...detail.querySelectorAll("select[data-assignment]")].filter((select) => select.value === name);
      if (assigned.length && !confirm(`${name} er på ${assigned.length} ${assigned.length === 1 ? "post" : "poster"}. Fjern også personen fra ${assigned.length === 1 ? "posten" : "posterne"}?`)) return;
      for (const select of assigned) select.value = "";
      roster.splice(index, 1);
      feedback.textContent = `${name} er fjernet fra navnelisten.`;
      renderRoster();
      refreshChoices();
      updateOverview();
    });
    rosterList.addEventListener("dragstart", (event) => {
      const chip = event.target.closest("[data-roster-index]");
      if (!chip) return;
      event.dataTransfer.setData("application/x-kampoverblik-name", roster[Number(chip.dataset.rosterIndex)]);
      event.dataTransfer.effectAllowed = "copy";
    });
    for (const post of detail.querySelectorAll(".post")) {
      post.addEventListener("dragover", (event) => {
        if (!event.dataTransfer.types.includes("application/x-kampoverblik-name")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        post.classList.add("drag-over");
      });
      post.addEventListener("dragleave", (event) => {
        if (!post.contains(event.relatedTarget)) post.classList.remove("drag-over");
      });
      post.addEventListener("drop", (event) => {
        event.preventDefault();
        post.classList.remove("drag-over");
        const name = event.dataTransfer.getData("application/x-kampoverblik-name");
        if (!roster.includes(name)) return;
        const target = event.target.closest(".drop-target");
        const select = target?.querySelector("select") || [...post.querySelectorAll("select")].find((item) => !item.value);
        if (!select) {
          setMessage("Alle pladser på posten er besat. Træk navnet til et bestemt felt for at ændre det.", true);
          return;
        }
        select.value = name;
        updateOverview();
        setMessage("");
      });
    }
  }
  updateOverview();
  if (!edit) {
    $("#match-form").addEventListener("click", async (event) => {
      const toggle = event.target.closest("[data-change-slot]");
      if (!toggle) return;
      const slot = toggle.dataset.changeSlot;
      setMessage("");
      detail.querySelector(".live-change")?.remove();
      detail.querySelectorAll(".live-status").forEach((status) => { status.textContent = ""; });
      const panel = document.createElement("div");
      panel.className = "live-change";
      panel.innerHTML = `<label>Ny bemanding<select aria-label="Ny bemanding for ${escapeHtml(slotLabels[slot])}"></select></label><p class="live-help">Valg af en person ændrer kun denne plads. Vælg en plads under “Byt” for at bytte to personer. Der gemmes ingen historik.</p><p class="live-error" role="alert"></p><div class="live-actions"><button type="button" class="button outline">Annuller</button><button type="button" class="button primary" disabled>Gem ændring</button></div>`;
      toggle.closest(".assignment-row").append(panel);
      const select = panel.querySelector("select");
      select.add(new Option("Vælg ændring", ""));
      const replacements = document.createElement("optgroup");
      replacements.label = "Skift til person";
      roster.forEach((name, index) => {
        if (name !== match.assignments[slot]) replacements.append(new Option(name, `person:${index}`));
      });
      if (match.assignments[slot]) replacements.append(new Option("Ikke bemandet", "vacant"));
      if (replacements.children.length) select.append(replacements);
      const swaps = document.createElement("optgroup");
      swaps.label = "Byt med en anden plads";
      if (match.assignments[slot]) {
        for (const otherSlot of allKeys) {
          if (otherSlot !== slot && match.assignments[otherSlot] && match.assignments[otherSlot] !== match.assignments[slot]) {
            swaps.append(new Option(`${slotLabels[otherSlot]} · ${match.assignments[otherSlot]}`, `swap:${otherSlot}`));
          }
        }
      }
      if (swaps.children.length) select.append(swaps);
      const [cancel, save] = panel.querySelectorAll("button");
      const error = panel.querySelector(".live-error");
      select.addEventListener("change", () => { save.disabled = !select.value; error.textContent = ""; });
      cancel.addEventListener("click", () => { panel.remove(); toggle.focus(); });
      save.addEventListener("click", async () => {
        let assignments;
        try {
          const value = select.value;
          const change = value === "vacant" ? { type: "replace", name: "" }
            : value.startsWith("person:") ? { type: "replace", name: roster[Number(value.slice(7))] }
            : { type: "swap", otherSlot: value.slice(5) };
          assignments = changeAssignment(match.assignments, slot, change);
        } catch (failure) {
          error.textContent = failure.message;
          return;
        }
        savingLive = true;
        const controls = [$("#new-match"), $("#edit-match"), ...document.querySelectorAll("#match-list button"), ...detail.querySelectorAll("[data-change-slot]"), select, cancel, save];
        controls.forEach((control) => { control.disabled = true; });
        error.textContent = "";
        let success = false;
        try {
          const payload = { eventType: match.eventType, opponent: match.opponent, date: match.date, meetingTime: match.meetingTime, roster: match.roster, assignments, revision: match.revision };
          const saved = await api(`/api/matches/${match.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
          Object.assign(match, saved);
          for (const key of allKeys) {
            const row = detail.querySelector(`[data-slot="${key}"]`);
            const name = match.assignments[key];
            row.querySelector(".name").classList.toggle("vacant", !name);
            row.querySelector(".person-icon").textContent = name ? "✓" : "–";
            row.querySelector(".assignment-name").textContent = name || "Ikke bemandet";
          }
          updateOverview();
          panel.remove();
          toggle.closest(".assignment-row").querySelector(".live-status").textContent = "Bemandingen er gemt.";
          success = true;
          setMessage("Bemandingen er opdateret.");
        } catch (failure) {
          error.textContent = failure.message;
        } finally {
          savingLive = false;
          controls.forEach((control) => { control.disabled = false; });
          if (success) toggle.focus();
        }
      });
      select.focus();
    });
  }
  $("#edit-match")?.addEventListener("click", () => renderDetail(match, true));
  $("#cancel-edit")?.addEventListener("click", () => {
    if (isNew) {
      selectedId = matches[0]?.id || null;
      renderList();
      showSelected();
    } else renderDetail(match);
    setMessage("");
  });
  $("#match-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!edit) return;
    if (!addPendingNames()) {
      $("#roster-input").focus();
      return;
    }
    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = { eventType: values.get("eventType"), opponent: values.get("opponent"), date: values.get("date"), meetingTime: values.get("meetingTime"), roster, assignments: Object.fromEntries(allKeys.map((key) => [key, values.get(key)])) };
    if (!isNew) payload.revision = match.revision;
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    setMessage("");
    try {
      const saved = await api(isNew ? "/api/matches" : `/api/matches/${match.id}`, { method: isNew ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      matches = [saved, ...matches.filter((item) => item.id !== saved.id)].sort((a, b) => b.date.localeCompare(a.date));
      selectedId = saved.id;
      renderList();
      renderDetail(saved);
      setMessage("Kampen er gemt.");
    } catch (error) {
      setMessage(error.message, true);
      button.disabled = false;
    }
  });
}
function showSelected() {
  const match = matches.find((item) => item.id === selectedId);
  if (match) renderDetail(match);
  else {
    editing = false;
    detail.innerHTML = '<div class="empty-detail"><div class="empty-icon" aria-hidden="true">▦</div><h3>Ingen kamp valgt</h3><p>Opret en kamp for at samle bemandingen ét sted.</p></div>';
  }
}
function mayDiscard() {
  return !savingLive && (!editing || confirm("Du er ved at forlade redigeringen. Ikke-gemte ændringer går tabt. Fortsæt?"));
}
$("#match-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-id]");
  if (!button || !mayDiscard()) return;
  selectedId = button.dataset.id;
  setMessage("");
  renderList();
  showSelected();
});
$("#new-match").addEventListener("click", () => {
  if (!mayDiscard()) return;
  selectedId = null;
  setMessage("");
  renderList();
  renderDetail({ eventType: defaultEventType, opponent: "", date: "", roster: [], assignments: Object.fromEntries(assignmentKeys(defaultEventType).map((key) => [key, ""])) }, true);
});
window.addEventListener("beforeunload", (event) => {
  if (editing || savingLive) event.preventDefault();
});
try {
  matches = await api("/api/matches");
  selectedId = matches[0]?.id || null;
  $("#new-match").hidden = false;
  renderList();
  showSelected();
} catch (error) {
  $("#match-list").innerHTML = '<p class="empty">Kampe kunne ikke indlæses.</p>';
  setMessage(error.message, true);
}
