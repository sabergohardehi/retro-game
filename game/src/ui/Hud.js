// @ts-nocheck

const HINT_FINE = "WASD or arrows move · mouse aims · click fires · P pauses";
const HINT_COARSE = "Left stick moves · right stick aims and fires";

export function createHud(root) {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  root.replaceChildren();
  root.classList.add("lt-root");
  root.tabIndex = 0;
  root.setAttribute("role", "application");
  root.setAttribute("aria-label", "Lowtown district");

  root.innerHTML = `
    <canvas aria-label="Lowtown streets"></canvas>
    <header class="lt-hud">
      <div class="lt-brand">
        <p class="lt-kicker">District sandbox</p>
        <p class="lt-name">Lowtown</p>
      </div>
      <div class="lt-stats">
        <p class="lt-stat">
          <span class="lt-label">Scrap</span>
          <span class="lt-value" data-scrap>0</span>
        </p>
        <p class="lt-stat">
          <span class="lt-label">Condition</span>
          <span class="lt-meter" role="meter" aria-label="Condition" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
            <span data-health></span>
          </span>
        </p>
      </div>
      <div class="lt-actions">
        <button type="button" data-pause>Pause</button>
        <button type="button" data-restart>Restart</button>
      </div>
    </header>
    <p class="lt-hint" data-hint>${coarse ? HINT_COARSE : HINT_FINE}</p>
    <div class="lt-overlay" data-ready>
      <section class="lt-panel">
        <p class="lt-kicker">Top-down block district · v0.1</p>
        <h1>Lowtown</h1>
        <p class="lt-lead">Walk the streets, aim with the pointer, and bring the blocks down. Scrap falls where a building fails.</p>
        <button type="button" class="lt-primary" data-play>Play</button>
        <ul class="lt-help">
          <li><span>Move</span><span>WASD or arrows</span></li>
          <li><span>Aim</span><span>Mouse or right stick</span></li>
          <li><span>Fire</span><span>Click or hold the aim stick</span></li>
          <li><span>Pause</span><span>P or Esc</span></li>
        </ul>
      </section>
    </div>
    <div class="lt-overlay" data-paused hidden>
      <section class="lt-panel lt-panel-pause">
        <p class="lt-kicker">Holding</p>
        <h2>Paused</h2>
        <button type="button" class="lt-primary" data-resume>Resume</button>
        <button type="button" class="lt-secondary" data-restart-paused>Restart</button>
      </section>
    </div>
    <div class="lt-sticks" aria-hidden="true">
      <div class="lt-stick" data-move-stick>
        <span class="lt-stick-label">Move</span>
        <span class="lt-knob"></span>
      </div>
      <div class="lt-stick" data-aim-stick>
        <span class="lt-stick-label">Aim</span>
        <span class="lt-knob"></span>
      </div>
    </div>
  `;

  const canvas = root.querySelector("canvas");
  const scrapEl = root.querySelector("[data-scrap]");
  const healthEl = root.querySelector("[data-health]");
  const meterEl = root.querySelector(".lt-meter");
  const pauseBtn = root.querySelector("[data-pause]");
  const restartBtn = root.querySelector("[data-restart]");
  const readyOverlay = root.querySelector("[data-ready]");
  const pauseOverlay = root.querySelector("[data-paused]");
  let scrapShown = "0";
  let healthShown = -1;

  const api = {
    canvas,
    root,
    setPhase(phase) {
      root.dataset.phase = phase;
      readyOverlay.hidden = phase !== "ready";
      pauseOverlay.hidden = phase !== "paused";
      pauseBtn.disabled = phase === "ready";
      restartBtn.disabled = phase === "ready";
      pauseBtn.textContent = phase === "paused" ? "Resume" : "Pause";
    },
    sync(player) {
      const nextScrap = String(player.scrap);
      if (nextScrap !== scrapShown) {
        scrapShown = nextScrap;
        scrapEl.textContent = nextScrap;
      }
      const ratio = player.maxHealth > 0 ? player.health / player.maxHealth : 0;
      const pct = Math.round(ratio * 100);
      if (pct !== healthShown) {
        healthShown = pct;
        healthEl.style.width = `${pct}%`;
        meterEl.setAttribute("aria-valuenow", String(pct));
      }
    },
    onPlay(fn) {
      root.querySelector("[data-play]").addEventListener("click", (event) => {
        event.preventDefault();
        fn();
      });
    },
    onTogglePause(fn) {
      pauseBtn.addEventListener("click", (event) => {
        event.preventDefault();
        fn();
      });
    },
    onResume(fn) {
      root.querySelector("[data-resume]").addEventListener("click", (event) => {
        event.preventDefault();
        fn();
      });
    },
    onRestart(fn) {
      const go = (event) => {
        event.preventDefault();
        fn();
      };
      restartBtn.addEventListener("click", go);
      root.querySelector("[data-restart-paused]").addEventListener("click", go);
    },
    destroy() {
      root.replaceChildren();
      root.removeAttribute("data-phase");
    },
  };

  api.setPhase("ready");
  return api;
}
