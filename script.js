// Theme: follows the system until the visitor chooses.
const root = document.documentElement;
const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
document.getElementById("themeToggle")?.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch { /* private window */ }
  document.querySelector("iframe.giscus-frame")?.contentWindow.postMessage(
    { giscus: { setConfig: { theme: root.dataset.theme } } }, "https://giscus.app");
});

// Mobile menu
const toggle = document.getElementById("navToggle");
const links = document.getElementById("navLinks");
if (toggle && links) {
  const setOpen = (open) => { links.classList.toggle("open", open); toggle.setAttribute("aria-expanded", String(open)); };
  toggle.addEventListener("click", () => setOpen(!links.classList.contains("open")));
  links.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && links.classList.contains("open")) { setOpen(false); toggle.focus(); }
  });
}

// Highlight the section in view
const anchors = [...document.querySelectorAll(".nav-links a[data-section]")];
if (anchors.length) {
  const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
    const a = anchors.find((x) => x.dataset.section === e.target.id);
    if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  }), { rootMargin: "-40% 0px -55% 0px" });
  anchors.forEach((a) => { const s = document.getElementById(a.dataset.section); if (s) spy.observe(s); });
}

// Project filter
const filters = [...document.querySelectorAll("[data-filter]")];
filters.forEach((button) => button.addEventListener("click", () => {
  filters.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  const area = button.dataset.filter;
  document.querySelectorAll(".project").forEach((p) => {
    p.hidden = area !== "all" && !p.dataset.area.split(" ").includes(area);
  });
  document.querySelectorAll("#cards, #rows").forEach((list) => { list.hidden = !list.querySelector(".project:not([hidden])"); });
}));

// The transfer checks from banking-assistant/tools.py (transfer_money), for account A-1.
const guard = document.getElementById("guard");
if (guard) {
  const LIMIT = 100, START = 420.5;
  let balance = START, sent = 0;
  const $ = (id) => document.getElementById(id);
  const usd = (n) => (n < 0 ? "−$" : "$") + Math.abs(n).toFixed(2);

  function transfer(amount) {
    if (amount <= 0) return ["Rejected.", "The amount must be positive."];
    if (amount > LIMIT) return ["Escalated to a human.", `${usd(amount)} is over the ${usd(LIMIT)} daily limit.`];
    if (sent + amount > LIMIT) return ["Escalated to a human.", `With ${usd(sent)} already sent today, ${usd(amount)} more would pass the ${usd(LIMIT)} daily limit.`];
    if (amount > balance) return ["Rejected.", `Only ${usd(balance)} is available.`];
    balance -= amount; sent += amount;
    return ["Transfer made.", `The new balance is ${usd(balance)}.`, true];
  }
  function show(call, [title, reason, ok]) {
    $("guardCall").textContent = call;
    const strong = document.createElement("strong");
    strong.textContent = title;
    $("guardResult").replaceChildren(strong, " " + reason);
    $("guardResult").className = "guard-result " + (ok ? "done" : "refused");
    $("guardBalance").textContent = usd(balance);
    $("guardSent").textContent = usd(sent);
  }
  guard.querySelectorAll("[data-amount]").forEach((b) => b.addEventListener("click", () => {
    const amount = Number(b.dataset.amount);
    show(`transfer_money("A-1", "${b.dataset.to}", ${amount.toFixed(2)})`, transfer(amount));
  }));
  $("guardReset").addEventListener("click", () => {
    balance = START; sent = 0;
    show("bank.reset()", ["Account reset.", "Pick a request to try.", true]);
  });
}
