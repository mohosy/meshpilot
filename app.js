const agentsEl = document.getElementById("agents");
const stiffnessEl = document.getElementById("stiffness");
const dampingEl = document.getElementById("damping");
const formationEl = document.getElementById("formation");
const obstacleEl = document.getElementById("obstacle");
const resetBtn = document.getElementById("reset");
const pauseBtn = document.getElementById("pause");
const statusEl = document.getElementById("status");
const metricsEl = document.getElementById("metrics");
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

let swarm = [];
let running = true;
let center = { x: canvas.width * 0.5, y: canvas.height * 0.55 };
let time = 0;
let collisionEvents = 0;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function buildSwarm() {
  swarm = [];
  const n = Number(agentsEl.value);
  collisionEvents = 0;

  for (let i = 0; i < n; i += 1) {
    swarm.push({
      x: center.x + rand(-120, 120),
      y: center.y + rand(-90, 90),
      vx: rand(-1.2, 1.2),
      vy: rand(-1.2, 1.2),
      hue: 180 + (i / Math.max(1, n - 1)) * 130,
    });
  }
}

function targetFor(i, n) {
  const mode = formationEl.value;
  if (mode === "circle") {
    const r = Math.min(canvas.width, canvas.height) * 0.28;
    const a = (i / n) * Math.PI * 2 + time * 0.002;
    return { x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r };
  }

  if (mode === "v") {
    const half = (n - 1) / 2;
    const idx = i - half;
    const wing = idx < 0 ? -1 : 1;
    const mag = Math.abs(idx);
    return {
      x: center.x + wing * mag * 18,
      y: center.y + mag * 11 - 140,
    };
  }

  if (mode === "lattice") {
    const cols = Math.ceil(Math.sqrt(n * 1.7));
    const gap = 34;
    const row = Math.floor(i / cols);
    const col = i % cols;
    const w = cols * gap;
    return {
      x: center.x - w / 2 + col * gap,
      y: center.y - 130 + row * gap,
    };
  }

  const angle = i * 0.5 + time * 0.003;
  const radius = 26 + i * 4.1;
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + Math.sin(angle) * radius,
  };
}

function update() {
  const n = swarm.length;
  const spring = Number(stiffnessEl.value) / 100;
  const damping = Number(dampingEl.value) / 100;
  const obstacleEnabled = obstacleEl.checked;
  const obstacle = { x: center.x, y: center.y - 40, r: 88 };

  let avgError = 0;
  let avgSpeed = 0;

  for (let i = 0; i < n; i += 1) {
    const agent = swarm[i];
    const target = targetFor(i, n);

    const axSpring = (target.x - agent.x) * (0.015 + spring * 0.055);
    const aySpring = (target.y - agent.y) * (0.015 + spring * 0.055);

    let axSep = 0;
    let aySep = 0;

    for (let j = 0; j < n; j += 1) {
      if (j === i) continue;
      const other = swarm[j];
      const dx = agent.x - other.x;
      const dy = agent.y - other.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < 28 * 28) {
        const d = Math.sqrt(d2);
        const push = (28 - d) / 28;
        axSep += (dx / d) * push * 0.22;
        aySep += (dy / d) * push * 0.22;
        if (d < 8) collisionEvents += 1;
      }
    }

    let axObs = 0;
    let ayObs = 0;
    if (obstacleEnabled) {
      const dx = agent.x - obstacle.x;
      const dy = agent.y - obstacle.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < obstacle.r + 50) {
        const push = (obstacle.r + 50 - d) / (obstacle.r + 50);
        axObs += (dx / d) * push * 0.42;
        ayObs += (dy / d) * push * 0.42;
      }
    }

    agent.vx = (agent.vx + axSpring + axSep + axObs) * damping;
    agent.vy = (agent.vy + aySpring + aySep + ayObs) * damping;

    agent.x += agent.vx;
    agent.y += agent.vy;

    if (agent.x < 0 || agent.x > canvas.width) agent.vx *= -0.8;
    if (agent.y < 0 || agent.y > canvas.height) agent.vy *= -0.8;
    agent.x = Math.max(0, Math.min(canvas.width, agent.x));
    agent.y = Math.max(0, Math.min(canvas.height, agent.y));

    avgError += Math.hypot(target.x - agent.x, target.y - agent.y);
    avgSpeed += Math.hypot(agent.vx, agent.vy);
  }

  avgError /= Math.max(1, n);
  avgSpeed /= Math.max(1, n);

  return { avgError, avgSpeed, obstacle };
}

function drawScene(state) {
  ctx.fillStyle = "rgba(5, 12, 22, 0.22)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const n = swarm.length;

  for (let i = 0; i < n; i += 1) {
    const t = targetFor(i, n);
    ctx.fillStyle = "rgba(120, 210, 255, 0.28)";
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (obstacleEl.checked) {
    ctx.fillStyle = "rgba(255, 110, 140, 0.16)";
    ctx.strokeStyle = "rgba(255, 140, 170, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(state.obstacle.x, state.obstacle.y, state.obstacle.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  for (const a of swarm) {
    ctx.fillStyle = `hsla(${a.hue}, 92%, 66%, 0.95)`;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  metricsEl.innerHTML = [
    `Agents: ${swarm.length}`,
    `Formation: ${formationEl.value}`,
    `Avg Error: ${state.avgError.toFixed(2)} px`,
    `Avg Speed: ${state.avgSpeed.toFixed(2)}`,
    `Collision Events: ${collisionEvents}`,
    `Obstacle: ${obstacleEl.checked ? "On" : "Off"}`,
  ]
    .map((m) => `<span class="pill">${m}</span>`)
    .join("");
}

function frame() {
  requestAnimationFrame(frame);
  if (!running) return;

  time += 1;
  const state = update();
  drawScene(state);
}

canvas.addEventListener("click", (event) => {
  const rect = canvas.getBoundingClientRect();
  const sx = canvas.width / rect.width;
  const sy = canvas.height / rect.height;
  center.x = (event.clientX - rect.left) * sx;
  center.y = (event.clientY - rect.top) * sy;
  statusEl.textContent = "Center Updated";
});

resetBtn.addEventListener("click", () => {
  buildSwarm();
  statusEl.textContent = "Swarm Reset";
});

pauseBtn.addEventListener("click", () => {
  running = !running;
  pauseBtn.textContent = running ? "Pause" : "Resume";
  statusEl.textContent = running ? "Running" : "Paused";
});

[agentsEl, formationEl].forEach((el) => {
  el.addEventListener("input", () => {
    if (el === agentsEl) buildSwarm();
  });
});

buildSwarm();
ctx.fillStyle = "#050d1a";
ctx.fillRect(0, 0, canvas.width, canvas.height);
frame();
