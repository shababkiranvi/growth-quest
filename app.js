
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const storeKey = "growthQuestData_v1";

const coachLines = [
  "Small wins daily = big growth over time.",
  "Protein + veggies + sleep = power!",
  "Homework first, then play — champions stay disciplined.",
  "Great job keeping screens under control.",
  "Jump rope builds strong bones and stamina.",
  "Consistency beats intensity — keep the streak!"
];

function getData() {
  const raw = localStorage.getItem(storeKey);
  if (!raw) {
    return {
      profile: {
        name: "Zabeer Ibrahim Kashem",
        dob: "2015-12-18",
        startHeightIn: 52.75
      },
      logs: {}, // date -> day log
      heights: [] // {date, inches}
    };
  }
  try { return JSON.parse(raw); } catch { return { profile:{}, logs:{}, heights:[] }; }
}

function saveData(data) {
  localStorage.setItem(storeKey, JSON.stringify(data));
}

function todayISO() {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(Date.now() - tzOffset).toISOString().slice(0,10);
}

function setCoachLine(msg) {
  $("#coach-line").textContent = msg;
}

function levelFromPoints(points) {
  // 1000 pts per level
  const level = Math.floor(points / 1000) + 1;
  return Math.min(level, 50);
}
function levelName(level) {
  const names = [
    "Academy Rookie","Academy Starter","Academy Captain",
    "Junior Playmaker","Junior Maestro","Junior Leader",
    "Youth Prospect","Youth Starter","Youth Captain",
    "Rising Talent","Matchday Squad","First XI Prospect",
    "Club Starter","Club Leader","Club Captain",
    "League Standout","League Star","League Captain",
    "National Hopeful","National Debut","National Starter"
  ];
  return names[(level-1) % names.length];
}

function calcScore(day) {
  let score = 0;
  let badges = new Set();

  // Sleep scoring
  const h = parseFloat(day.sleepHours || 0);
  if (h >= 9.5) { score += 120; badges.add("Sleep Champ"); }
  else if (h >= 8.5) score += 80;
  else if (h > 0) score += 40;

  if (day.sleepEarly) { score += 30; }

  // Homework
  switch(day.hwFinish) {
    case "20:00": score += 100; badges.add("Homework Hero"); break;
    case "21:00": score += 70; break;
    case "late": score += 40; break;
  }

  // Nutrition
  const foods = day.foods || [];
  if (foods.includes("dairy")) score += 40;
  if (foods.includes("protein")) score += 60;
  if (foods.includes("veg")) score += 40;
  if (foods.includes("fruit")) score += 40;
  if (foods.includes("whole-egg")) { score += 30; badges.add("Egg Explorer"); }
  if (foods.includes("water")) score += 20;
  if (foods.includes("fruit") && foods.includes("veg") && foods.includes("protein")) badges.add("Balanced Plate");

  // Training
  if (day.acts?.includes("football")) { score += 80; badges.add("Team Player"); }
  if (day.acts?.includes("karate")) { score += 70; badges.add("Discipline Ninja"); }

  const skips = parseInt(day.skips || 0, 10);
  if (skips >= 1) {
    score += Math.min(100, Math.floor(skips/50)*10); // 10 pts per 50 skips, cap 100
    if (skips >= 300) badges.add("Rope Master");
  }

  // Screen time control
  if (day.screenLimit) { score += 50; badges.add("Focus Pro"); }

  // Streak bonus (computed later when saving) — placeholder
  return { score, badges: Array.from(badges) };
}

function renderHistory(data) {
  const container = $("#history");
  const dates = Object.keys(data.logs).sort().reverse().slice(0, 30);
  container.innerHTML = dates.map(d => {
    const log = data.logs[d];
    return `<div class="row"><strong>${d}</strong> — ${log.totalScore || 0} pts</div>`;
  }).join("");
}

function renderLevelBadges(data) {
  const points = Object.values(data.logs).reduce((sum, l) => sum + (l.totalScore||0), 0);
  const level = levelFromPoints(points);
  $("#level-line").textContent = `Level ${level} — ${levelName(level)} — ${points} pts total`;
  const allBadges = new Set();
  Object.values(data.logs).forEach(l => (l.badges||[]).forEach(b => allBadges.add(b)));
  const badgesEl = $("#badges");
  badgesEl.innerHTML = Array.from(allBadges).map(b => `<span class="badge">${b}</span>`).join("");
}

function drawChart(data) {
  const canvas = $("#height-chart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);

  const hts = data.heights.slice().sort((a,b)=>a.date.localeCompare(b.date));
  if (hts.length === 0) {
    ctx.fillStyle = "#eef3ff";
    ctx.fillText("No height data yet — add your first record!", 10, 30);
    return;
  }
  const xs = hts.map((h, i) => i);
  const ys = hts.map(h => h.inches);

  const minY = Math.min(...ys) - 0.5;
  const maxY = Math.max(...ys) + 0.5;

  // axes
  ctx.strokeStyle = "#4ea1ff";
  ctx.beginPath();
  ctx.moveTo(30, 10);
  ctx.lineTo(30, 200);
  ctx.lineTo(350, 200);
  ctx.stroke();

  // y labels
  ctx.fillStyle = "#eef3ff";
  ctx.font = "12px system-ui";
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y+=1) {
    const py = 200 - ((y - minY) / (maxY - minY)) * 180;
    ctx.fillText(y.toFixed(0), 2, py+4);
    ctx.strokeStyle = "rgba(78,161,255,0.1)";
    ctx.beginPath();
    ctx.moveTo(30, py);
    ctx.lineTo(350, py);
    ctx.stroke();
  }

  // line
  ctx.strokeStyle = "#eef3ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i=0;i<xs.length;i++) {
    const x = 30 + (i/(xs.length-1||1)) * 320;
    const y = 200 - ((ys[i] - minY) / (maxY - minY)) * 180;
    if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.stroke();

  // points
  ctx.fillStyle = "#4ea1ff";
  for (let i=0;i<xs.length;i++) {
    const x = 30 + (i/(xs.length-1||1)) * 320;
    const y = 200 - ((ys[i] - minY) / (maxY - minY)) * 180;
    ctx.beginPath();
    ctx.arc(x,y,3,0,Math.PI*2);
    ctx.fill();
  }
}

function init() {
  const data = getData();

  // Tabs
  $$("#tabs .tab").forEach(btn => {
    btn.addEventListener("click", () => {
      $$("#tabs .tab").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      $$(".panel").forEach(p => p.classList.remove("active"));
      $("#panel-"+tab).classList.add("active");
      if (tab === "progress") {
        renderLevelBadges(getData());
        renderHistory(getData());
      }
      if (tab === "height") {
        drawChart(getData());
      }
    });
  });

  // Dates
  $("#today-btn").addEventListener("click", () => { $("#log-date").value = todayISO(); });
  $("#log-date").value = todayISO();

  // Save day
  $("#save-day").addEventListener("click", () => {
    const d = $("#log-date").value || todayISO();
    const day = {
      sleepHours: $("#sleep-hours").value,
      sleepEarly: $("#sleep-early").checked,
      hwFinish: $("#hw-finish").value,
      foods: $$(".food:checked").map(x=>x.value),
      acts: $$(".act:checked").map(x=>x.value),
      skips: $("#skips").value,
      screenLimit: $("#screen-limit").checked
    };
    const result = calcScore(day);

    // streak bonus: if yesterday exists and has any log, +20; if 7+ day streak, +50
    const logs = getData().logs;
    const dates = Object.keys(logs).sort();
    let streak = 1;
    if (dates.length > 0) {
      const last = dates[dates.length-1];
      const lastDate = new Date(last);
      const cur = new Date(d);
      const diff = (cur - lastDate)/(24*3600*1000);
      if (diff === 1) streak = (logs[last].streak || 1) + 1;
      else if (diff > 1) streak = 1;
      else streak = logs[last].streak || 1; // if saving retroactively, keep previous streak
    }
    let streakBonus = 0;
    if (streak >= 2) streakBonus += 20;
    if (streak >= 7) streakBonus += 50;

    const totalScore = result.score + streakBonus;
    day.totalScore = totalScore;
    day.badges = result.badges;
    day.streak = streak;

    const all = getData();
    all.logs[d] = day;
    saveData(all);

    $("#score-out").textContent = `+${totalScore} pts (Streak ${streak} days)`;
    setCoachLine(coachLines[Math.floor(Math.random()*coachLines.length)]);
  });

  // Height add
  $("#add-height").addEventListener("click", () => {
    const inches = parseFloat($("#height-in").value);
    const date = $("#height-date").value || todayISO();
    if (!inches || inches <= 0) { alert("Enter a valid height in inches."); return; }
    const all = getData();
    all.heights.push({ date, inches });
    saveData(all);
    $("#height-in").value = "";
    $("#height-date").value = "";
    drawChart(all);
    setCoachLine("Nice! Growth logged — keep fueling and sleeping well.");
  });

  // Profile
  $("#kid-name").value = data.profile.name || "";
  $("#kid-dob").value = data.profile.dob || "";
  $("#start-height").value = data.profile.startHeightIn || "";
  $("#save-profile").addEventListener("click", () => {
    const all = getData();
    all.profile.name = $("#kid-name").value || "Player One";
    all.profile.dob = $("#kid-dob").value || "2015-12-18";
    all.profile.startHeightIn = parseFloat($("#start-height").value || "0") || 0;
    saveData(all);
    setCoachLine(`Profile saved. Let's go, ${all.profile.name.split(' ')[0]}!`);
  });

  // Export/Import
  $("#export-btn").addEventListener("click", () => {
    const data = getData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "growth-quest-data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
  $("#import-btn").addEventListener("click", () => {
    const file = $("#import-file").files[0];
    if (!file) { alert("Choose a JSON file to import."); return; }
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const parsed = JSON.parse(fr.result);
        saveData(parsed);
        setCoachLine("Data imported! You're synced.");
        renderLevelBadges(parsed);
        renderHistory(parsed);
        drawChart(parsed);
      } catch {
        alert("Invalid JSON file.");
      }
    };
    fr.readAsText(file);
  });

  // Seed defaults
  if (data.heights.length === 0 && data.profile.startHeightIn > 0) {
    const seedDate = todayISO();
    const all = getData();
    all.heights.push({ date: seedDate, inches: data.profile.startHeightIn });
    saveData(all);
  }

  // Initialize visuals
  renderLevelBadges(getData());
  renderHistory(getData());
  drawChart(getData());
  setCoachLine(coachLines[0]);
}

window.addEventListener("load", () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./service-worker.js");
  init();
});
