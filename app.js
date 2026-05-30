// --- Game and System Configuration ---
const CAR_NAMES = {
  1: { name: "Smart Pod", weight: "1.2 T", class: "MICRO-E" },
  2: { name: "Hatchback", weight: "1.8 T", class: "COMPACT" },
  3: { name: "Cyber-Sedan", weight: "2.3 T", class: "SEDAN" },
  4: { name: "Heavy SUV", weight: "3.2 T", class: "SUV-PRO" },
  5: { name: "Freight Truck", weight: "5.4 T", class: "CARGO" },
  6: { name: "Hyper-Limo", weight: "4.8 T", class: "VIP-LIMO" }
};

// --- Web Audio API Synthesizer ---
const AudioEngine = {
  ctx: null,
  humOsc: null,
  humGain: null,
  muted: false,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  },

  playBuzzer() {
    this.init();
    if (this.muted || !this.ctx) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(100, this.ctx.currentTime);
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(105, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(this.ctx.currentTime + 0.35);
    osc2.stop(this.ctx.currentTime + 0.35);
  },

  playHumStart() {
    this.init();
    if (this.muted || !this.ctx) return;
    if (this.humOsc) return;

    this.humOsc = this.ctx.createOscillator();
    this.humGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    this.humOsc.type = 'sawtooth';
    this.humOsc.frequency.setValueAtTime(60, this.ctx.currentTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, this.ctx.currentTime);

    this.humGain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.humGain.gain.linearRampToValueAtTime(0.05, this.ctx.currentTime + 0.25);

    this.humOsc.connect(filter);
    filter.connect(this.humGain);
    this.humGain.connect(this.ctx.destination);

    this.humOsc.start();
  },

  playHumStop() {
    if (!this.humGain || !this.humOsc) return;
    try {
      const currentGain = this.humGain;
      const currentOsc = this.humOsc;

      currentGain.gain.setValueAtTime(currentGain.gain.value, this.ctx.currentTime);
      currentGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2);
      setTimeout(() => {
        try { currentOsc.stop(); } catch (e) {}
      }, 250);
    } catch (e) {}
    this.humOsc = null;
    this.humGain = null;
  },

  playClawClick() {
    this.init();
    if (this.muted || !this.ctx) return;

    // Pneumatic high hiss
    this.playPneumaticHiss();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  },

  playPneumaticHiss() {
    try {
      const bufferSize = this.ctx.sampleRate * 0.18;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(800, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.18);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.18);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start();
    } catch (e) {}
  },

  playChime() {
    this.init();
    if (this.muted || !this.ctx) return;

    // Pleasant high-tech mechanical scale (C Pentatonic)
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
    const now = this.ctx.currentTime;

    notes.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.08);

      gain.gain.setValueAtTime(0, now + index * 0.08);
      gain.gain.linearRampToValueAtTime(0.06, now + index * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.6);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + index * 0.08);
      osc.stop(now + index * 0.08 + 0.6);
    });
  }
};

// --- Game Logic State & Variables ---
let numCars = 4;
let towers = [[], [], []]; // Array of 3 stacks (indices 0, 1, 2)
let selectedSourceIndex = null;
let isMoving = false; // block interactions during crane movement

// Statistics
let movesCount = 0;
let optimalMoves = 15;
let timerInterval = null;
let startTime = null;
let elapsedTime = 0; // ms
let isTimerRunning = false;

// Auto-Simulation Control state
let isSimulating = false;
let simulationQueue = [];
let simPointer = 0;
let isSimPaused = false;
let simSpeed = 1.0;

// Drag & Drop State
let draggedCarElement = null;
let draggedCarSize = null;
let draggedFromTowerIndex = null;

// UI Element references
const towerEls = [
  document.getElementById('tower-a'),
  document.getElementById('tower-b'),
  document.getElementById('tower-c')
];
const systemStateBadge = document.getElementById('system-state-badge');
const vipStatusBadge = document.getElementById('vip-status-badge');
const carCountSelect = document.getElementById('car-count');
const btnManual = document.getElementById('btn-manual');
const btnAuto = document.getElementById('btn-auto');
const btnPause = document.getElementById('btn-pause');
const btnStep = document.getElementById('btn-step');
const btnReset = document.getElementById('btn-reset');
const btnSound = document.getElementById('btn-sound');
const soundIcon = document.getElementById('sound-icon');
const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
const movesCountEl = document.getElementById('moves-count');
const optimalMovesEl = document.getElementById('optimal-moves');
const efficiencyDisplay = document.getElementById('efficiency-display');
const timerDisplay = document.getElementById('timer-display');
const terminalOutput = document.getElementById('terminal-output');

// Crane Elements
const craneCarrier = document.getElementById('crane-carrier');
const craneCable = document.getElementById('crane-cable');
const craneClaw = document.getElementById('crane-claw');
const cranePayload = document.getElementById('crane-payload');

// Modals
const manualModal = document.getElementById('manual-modal');
const btnManualModal = document.getElementById('btn-manual-modal');
const btnCloseManual = document.getElementById('btn-close-modal');
const btnCloseManualOk = document.getElementById('btn-close-manual-ok');
const victoryModal = document.getElementById('victory-modal');
const btnVictoryRestart = document.getElementById('btn-victory-restart');

// --- Initialization ---
function initGame() {
  numCars = parseInt(carCountSelect.value, 10);
  towers = [[], [], []];
  
  // Fill Tower Alpha (0) with cars descending in size (largest at bottom)
  for (let s = numCars; s >= 1; s--) {
    towers[0].push(s);
  }

  selectedSourceIndex = null;
  isMoving = false;
  movesCount = 0;
  optimalMoves = Math.pow(2, numCars) - 1;
  elapsedTime = 0;
  stopTimer();
  updateTimerDisplay();

  // Reset simulation state
  isSimulating = false;
  isSimPaused = false;
  simulationQueue = [];
  simPointer = 0;

  // Toggle UI visibility
  btnManual.classList.add('active-mode');
  btnAuto.classList.remove('active-mode');
  document.querySelector('.simulation-only').classList.add('hidden');
  btnPause.textContent = "PAUSE";
  btnPause.disabled = true;
  btnStep.disabled = true;
  systemStateBadge.textContent = "STANDBY";
  systemStateBadge.className = "value state-ready";
  vipStatusBadge.textContent = "LOCKED";
  vipStatusBadge.className = "value vip-locked";

  // Re-enable Select dropdown
  carCountSelect.disabled = false;

  // Clean elements
  resetCraneVisuals();
  renderTowers();
  updateStats();
  
  // Terminal greeting
  terminalOutput.innerHTML = "";
  logTerminal("Gantry active. Diagnostics nominal.", "system");
  logTerminal(`Stack deployed: ${numCars} cars on Tower Alpha.`, "system");
  logTerminal(`Structural formula configured: $2^n - 1$ = ${optimalMoves} optimal moves.`, "system");
}

// --- Visual Renderers ---
function renderTowers() {
  towerEls.forEach((towerEl, tIndex) => {
    const container = towerEl.querySelector('.car-slot-container');
    container.innerHTML = ""; // clear previous cars
    
    const stack = towers[tIndex];
    stack.forEach((carSize) => {
      const carEl = createCarElement(carSize, tIndex);
      container.appendChild(carEl);
    });

    // Reset indicator classes
    towerEl.className = "tower";
  });
}

function createCarElement(size, towerIndex) {
  const carEl = document.createElement('div');
  const specs = CAR_NAMES[size] || { name: `Vehicle Size ${size}`, weight: "?.? T", class: "CLASS-X" };
  const isVip = (size === numCars);

  carEl.className = `car car-size-${size} ${isVip ? 'vip-target-car' : ''}`;
  carEl.setAttribute('data-size', size);
  carEl.setAttribute('data-tower', towerIndex);
  
  // Custom vehicle details
  carEl.innerHTML = `
    <div class="car-headlights"></div>
    <div class="car-body-lines">
      <span class="car-name">${isVip ? '★ ' : ''}${specs.name}</span>
      <span class="car-specs">${specs.class} • ${specs.weight}</span>
    </div>
    <div class="car-taillights"></div>
  `;

  // Make only the top car of the tower draggable
  const stack = towers[towerIndex];
  const isTopCar = stack[stack.length - 1] === size;
  
  if (isTopCar && !isMoving && !isSimulating) {
    carEl.setAttribute('draggable', 'true');
  } else {
    carEl.setAttribute('draggable', 'false');
  }

  // Drag and drop event listeners
  carEl.addEventListener('dragstart', handleDragStart);
  carEl.addEventListener('dragend', handleDragEnd);

  return carEl;
}

function resetCraneVisuals() {
  craneCarrier.style.left = "16.66%"; // over tower A
  craneCable.style.height = "0px";
  craneClaw.style.top = "0px";
  craneClaw.className = "crane-claw";
  cranePayload.innerHTML = "";
}

// --- Telemetry Log System ---
function logTerminal(message, type = "elevator") {
  const entry = document.createElement('div');
  entry.className = "log-entry";
  
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  
  let tag = "ELEVATOR";
  let tagClass = "log-tag-elevator";
  
  if (type === "system") {
    tag = "SYSTEM";
    tagClass = "log-tag-system";
  } else if (type === "success") {
    tag = "SUCCESS";
    tagClass = "log-tag-success";
  } else if (type === "warning") {
    tag = "WARN";
    tagClass = "log-tag-warning";
  }

  entry.innerHTML = `<span class="log-time">[${timeStr}]</span> <span class="${tagClass}">${tag}:</span> ${message}`;
  terminalOutput.appendChild(entry);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

// --- Timer & Statistics ---
function startTimer() {
  if (isTimerRunning) return;
  startTime = Date.now() - elapsedTime;
  timerInterval = setInterval(() => {
    elapsedTime = Date.now() - startTime;
    updateTimerDisplay();
  }, 10);
  isTimerRunning = true;
}

function stopTimer() {
  clearInterval(timerInterval);
  isTimerRunning = false;
}

function updateTimerDisplay() {
  const totalSecs = elapsedTime / 1000;
  const mins = Math.floor(totalSecs / 60);
  const secs = Math.floor(totalSecs % 60);
  const centis = Math.floor((elapsedTime % 1000) / 10);
  
  timerDisplay.textContent = 
    `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function updateStats() {
  movesCountEl.textContent = movesCount;
  optimalMovesEl.textContent = optimalMoves;
  
  // Calculate efficiency
  let efficiency = 100;
  if (movesCount > optimalMoves) {
    // subtract percentage points for excess moves
    const excess = movesCount - optimalMoves;
    efficiency = Math.max(0, Math.round((optimalMoves / movesCount) * 100));
  }
  efficiencyDisplay.textContent = `${efficiency}%`;

  // VIP target status
  // VIP target car is the size `numCars`
  const vipCurrentTower = getCarTower(numCars);
  if (vipCurrentTower === 2) {
    // Check if the whole game is solved (all elements on Tower C/index 2)
    if (towers[2].length === numCars) {
      vipStatusBadge.textContent = "SECURED";
      vipStatusBadge.className = "value vip-secured";
      triggerVictory(efficiency);
    } else {
      vipStatusBadge.textContent = "MOVING";
      vipStatusBadge.className = "value vip-moving";
    }
  } else if (vipCurrentTower === 0 && towers[0][0] === numCars && towers[0].length === numCars) {
    vipStatusBadge.textContent = "LOCKED";
    vipStatusBadge.className = "value vip-locked";
  } else {
    vipStatusBadge.textContent = "MOVING";
    vipStatusBadge.className = "value vip-moving";
  }
}

function getCarTower(size) {
  for (let t = 0; t < 3; t++) {
    if (towers[t].includes(size)) return t;
  }
  return -1;
}

// --- Victory / Success Handler ---
function triggerVictory(efficiency) {
  stopTimer();
  AudioEngine.playChime();
  
  logTerminal(`Mission Accomplished. VIP Car retrieved at Exit Bay in ${movesCount} moves.`, "success");
  
  // Show Victory Screen
  document.getElementById('victory-time').textContent = timerDisplay.textContent;
  document.getElementById('victory-moves').textContent = `${movesCount} / ${optimalMoves}`;
  
  const veff = document.getElementById('victory-efficiency');
  veff.textContent = `${efficiency}%`;
  veff.className = efficiency >= 90 ? "vm-value-highlight glow-green" : "vm-value-highlight glow-amber";

  // Display overlay
  victoryModal.classList.remove('hidden');
}

// --- Game Movement Rules Verification ---
function isValidMove(from, to) {
  const fromStack = towers[from];
  const toStack = towers[to];
  
  if (fromStack.length === 0) return false;
  if (toStack.length === 0) return true;
  
  const movingCar = fromStack[fromStack.length - 1];
  const topCarOnTarget = toStack[toStack.length - 1];
  
  // Tower of Hanoi law: only smaller/lighter cars on top of larger/heavier ones
  return movingCar < topCarOnTarget;
}

// Execute move logically and visually
function executeMove(from, to, callback = null) {
  if (isMoving) return;
  isMoving = true;
  startTimer();

  // Log move to terminal
  const movingCarSize = towers[from][towers[from].length - 1];
  const carSpecs = CAR_NAMES[movingCarSize];
  logTerminal(`Elevator deployed to retrieve ${carSpecs.name} from Tower ${getTowerLabel(from)}`, "elevator");

  // Animate the crane/elevator
  animateCraneMove(from, to, movingCarSize, () => {
    // Logic updates
    towers[from].pop();
    towers[to].push(movingCarSize);
    movesCount++;
    
    logTerminal(`${carSpecs.name} safely parked on Tower ${getTowerLabel(to)}`, "system");
    
    // Complete animation state
    renderTowers();
    updateStats();
    isMoving = false;

    if (callback) callback();
  });
}

function getTowerLabel(index) {
  if (index === 0) return "Alpha";
  if (index === 1) return "Beta";
  return "Gamma";
}

// --- High Fidelity Crane Animation Sequencer ---
function animateCraneMove(from, to, carSize, onComplete) {
  // Clear any existing active classes
  clearTowerHighlights();

  // Coordinates matching the HSL visual CSS layout
  const towerPositions = ["16.66%", "50.00%", "83.33%"];
  
  const styles = getComputedStyle(document.documentElement);
  const baseOffset = parseInt(styles.getPropertyValue('--base-offset'), 10) || 380;
  const carHeight = (parseInt(styles.getPropertyValue('--car-h'), 10) || 42) + 2; 
  
  const sourceIndex = towers[from].length - 1; // index of top car
  const targetIndex = towers[to].length; // index where it will land

  const sourceDescent = baseOffset - (sourceIndex * carHeight) - 25; // height offset for claw center
  const targetDescent = baseOffset - (targetIndex * carHeight) - 25;

  // Adapt speeds from simulator setting
  const factor = 1.0 / simSpeed;
  const horizDuration = 550 * factor;
  const vertDuration = 400 * factor;
  const gripDuration = 250 * factor;

  // Apply custom animation transitions
  craneCarrier.style.transition = `left ${horizDuration}ms cubic-bezier(0.25, 1, 0.5, 1)`;
  craneCable.style.transition = `height ${vertDuration}ms ease-out`;
  craneClaw.style.transition = `top ${vertDuration}ms ease-out`;

  // Start Gantry Hum
  AudioEngine.playHumStart();

  // Sequence:
  // Step 1: Slide to Source Tower
  craneCarrier.style.left = towerPositions[from];
  
  setTimeout(() => {
    // Step 2: Lower Claw to retrieve car
    craneCable.style.height = `${sourceDescent}px`;
    craneClaw.style.top = `${sourceDescent}px`;
    
    setTimeout(() => {
      // Step 3: Grasp car (pneumatic clamp)
      AudioEngine.playClawClick();
      craneClaw.classList.add('claw-gripping');
      
      // Visually place car in claw payload
      const carElCopy = createCarElement(carSize, from);
      carElCopy.className += " in-elevator";
      // Remove normal padding/borders for fit
      carElCopy.style.transform = "none";
      cranePayload.appendChild(carElCopy);

      // Hide original car temporarily
      const sourceTowerContainer = towerEls[from].querySelector('.car-slot-container');
      if (sourceTowerContainer.lastChild) {
        sourceTowerContainer.lastChild.style.opacity = "0";
      }

      setTimeout(() => {
        // Step 4: Vertical Ascent to transit level
        craneCable.style.height = "0px";
        craneClaw.style.top = "0px";
        
        setTimeout(() => {
          // Step 5: Horizontal Gantry slide to target tower
          craneCarrier.style.left = towerPositions[to];
          
          setTimeout(() => {
            // Step 6: Vertical Descent to target depth
            craneCable.style.height = `${targetDescent}px`;
            craneClaw.style.top = `${targetDescent}px`;
            
            setTimeout(() => {
              // Step 7: Release Claw (pneumatic sound)
              AudioEngine.playClawClick();
              craneClaw.classList.remove('claw-gripping');
              
              // Clear payload from crane claw
              cranePayload.innerHTML = "";
              
              // Lift claw back up (Step 8)
              craneCable.style.height = "0px";
              craneClaw.style.top = "0px";
              AudioEngine.playHumStop();

              setTimeout(() => {
                onComplete(); // resolve logical state and redraw towers
              }, vertDuration);

            }, gripDuration);
          }, vertDuration);
        }, horizDuration);
      }, gripDuration);
    }, vertDuration);
  }, horizDuration);
}

// --- Interactive Click-to-Move Engine ---
function handleTowerClick(event) {
  if (isMoving || isSimulating) return;

  const towerEl = event.currentTarget;
  const clickedIndex = parseInt(towerEl.getAttribute('data-index'), 10);
  AudioEngine.init(); // secure audio context

  if (selectedSourceIndex === null) {
    // Selecting Source
    if (towers[clickedIndex].length === 0) {
      // Empty tower selected
      AudioEngine.playBuzzer();
      showTowerWarning(towerEl);
      logTerminal(`Error: Tower ${getTowerLabel(clickedIndex)} contains no deployable vehicles.`, "warning");
      return;
    }
    
    // Select this tower
    selectedSourceIndex = clickedIndex;
    towerEl.classList.add('selected-source');
    
    // Highlight other towers that are valid targets
    highlightValidTargets(clickedIndex);
    logTerminal(`Tower ${getTowerLabel(clickedIndex)} selected as extraction source.`, "system");
  } else {
    // Selecting Target
    const sourceIndex = selectedSourceIndex;
    
    if (sourceIndex === clickedIndex) {
      // Deselect
      clearTowerHighlights();
      selectedSourceIndex = null;
      logTerminal(`Extraction canceled. Selected Tower standby.`, "system");
      return;
    }

    if (isValidMove(sourceIndex, clickedIndex)) {
      // Execute the move
      clearTowerHighlights();
      selectedSourceIndex = null;
      executeMove(sourceIndex, clickedIndex);
    } else {
      // Invalid Hanoi move
      AudioEngine.playBuzzer();
      showTowerWarning(towerEl);
      
      const movingCarSize = towers[sourceIndex][towers[sourceIndex].length - 1];
      const targetCarSize = towers[clickedIndex][towers[clickedIndex].length - 1];
      logTerminal(`CRITICAL VIOLATION: Cannot park Size-${movingCarSize} vehicle on top of Size-${targetCarSize} vehicle (Structural integrity collapse hazard).`, "warning");
      
      // Deselect
      clearTowerHighlights();
      selectedSourceIndex = null;
    }
  }
}

function highlightValidTargets(sourceIndex) {
  towerEls.forEach((el, index) => {
    if (index === sourceIndex) return;
    if (isValidMove(sourceIndex, index)) {
      el.classList.add('valid-target');
      el.querySelector('.tower-indicator').textContent = "SELECT TARGET";
    }
  });
  
  // update source indicator text
  towerEls[sourceIndex].querySelector('.tower-indicator').textContent = "DESELECT SOURCE";
}

function clearTowerHighlights() {
  towerEls.forEach(el => {
    el.classList.remove('selected-source', 'valid-target', 'drag-over');
    el.querySelector('.tower-indicator').textContent = "SELECT SOURCE";
  });
}

function showTowerWarning(towerEl) {
  // Shake animation on the tower base
  const base = towerEl.querySelector('.tower-base-label');
  base.classList.add('shake-invalid');
  setTimeout(() => {
    base.classList.remove('shake-invalid');
  }, 400);
}

// --- Drag & Drop Engine ---
function handleDragStart(e) {
  if (isMoving || isSimulating) {
    e.preventDefault();
    return;
  }
  
  AudioEngine.init();
  draggedCarElement = e.currentTarget;
  draggedCarSize = parseInt(draggedCarElement.getAttribute('data-size'), 10);
  draggedFromTowerIndex = parseInt(draggedCarElement.getAttribute('data-tower'), 10);

  // Mark dragging style
  draggedCarElement.classList.add('is-dragging');

  // Highlight valid drop zones
  highlightValidTargets(draggedFromTowerIndex);
}

function handleDragEnd(e) {
  if (draggedCarElement) {
    draggedCarElement.classList.remove('is-dragging');
  }
  clearTowerHighlights();
  
  draggedCarElement = null;
  draggedCarSize = null;
  draggedFromTowerIndex = null;
}

function setupDragDropListeners() {
  towerEls.forEach((towerEl, tIndex) => {
    towerEl.addEventListener('dragover', (e) => {
      e.preventDefault(); // necessary to allow drop
      if (draggedFromTowerIndex === null || draggedFromTowerIndex === tIndex) return;
      
      if (isValidMove(draggedFromTowerIndex, tIndex)) {
        towerEl.classList.add('drag-over');
      }
    });

    towerEl.addEventListener('dragleave', (e) => {
      towerEl.classList.remove('drag-over');
    });

    towerEl.addEventListener('drop', (e) => {
      e.preventDefault();
      towerEl.classList.remove('drag-over');

      if (draggedFromTowerIndex !== null && draggedFromTowerIndex !== tIndex) {
        if (isValidMove(draggedFromTowerIndex, tIndex)) {
          executeMove(draggedFromTowerIndex, tIndex);
        } else {
          AudioEngine.playBuzzer();
          showTowerWarning(towerEl);
          logTerminal(`CRITICAL VIOLATION: Heavy vehicle layout constraints violated.`, "warning");
        }
      }
    });
  });
}

// --- Tower of Hanoi Autonomous Solver Algorithm ---
function getHanoiSequence(n, from, to, aux) {
  const steps = [];
  function solve(disks, src, dst, spare) {
    if (disks === 1) {
      steps.push({ from: src, to: dst });
      return;
    }
    solve(disks - 1, src, spare, dst);
    steps.push({ from: src, to: dst });
    solve(disks - 1, spare, dst, src);
  }
  solve(n, from, to, aux);
  return steps;
}

function launchAutoSolver() {
  if (isMoving) return;
  AudioEngine.init();
  
  // Re-enable/disable appropriate UI
  isSimulating = true;
  isSimPaused = false;
  
  btnManual.classList.remove('active-mode');
  btnAuto.classList.add('active-mode');
  document.querySelector('.simulation-only').classList.remove('hidden');
  
  btnPause.disabled = false;
  btnStep.disabled = false;
  btnPause.textContent = "PAUSE";
  
  carCountSelect.disabled = true; // block adjustments during run
  systemStateBadge.textContent = "AUTONOMOUS";
  systemStateBadge.className = "value state-simulating";

  // Compile full set of movements from current layout
  // Note: if the puzzle is already partially solved, the simple recursive generator might duplicate moves.
  // To keep it clean and robust, we reset the stack to Tower 0 before running the full solver, or solver starts from fresh.
  if (movesCount > 0) {
    // If they were playing, reset to solve from beginning to prevent elevator collapse
    logTerminal("Resetting stack layout to storage deck for safe autonomous sequence initialization.", "system");
    resetToSolvableState();
  }

  simulationQueue = getHanoiSequence(numCars, 0, 2, 1);
  simPointer = 0;
  
  logTerminal(`Autonomous Solver active. ${simulationQueue.length} steps sequenced.`, "system");
  startTimer();
  processNextSimStep();
}

function resetToSolvableState() {
  towers = [[], [], []];
  for (let s = numCars; s >= 1; s--) {
    towers[0].push(s);
  }
  movesCount = 0;
  elapsedTime = 0;
  renderTowers();
  updateStats();
}

function processNextSimStep() {
  if (!isSimulating || isSimPaused) return;

  if (simPointer >= simulationQueue.length) {
    // Completed everything
    stopTimer();
    isSimulating = false;
    btnPause.disabled = true;
    btnStep.disabled = true;
    systemStateBadge.textContent = "COMPLETE";
    systemStateBadge.className = "value state-ready";
    logTerminal("Autonomous sequence completed successfully.", "success");
    return;
  }

  const step = simulationQueue[simPointer];
  
  // double check move safety
  if (isValidMove(step.from, step.to)) {
    executeMove(step.from, step.to, () => {
      simPointer++;
      // Wait dynamic speed interval before executing next step
      const factor = 1.0 / simSpeed;
      const cooldown = 350 * factor;
      
      setTimeout(() => {
        processNextSimStep();
      }, cooldown);
    });
  } else {
    // Critical error
    AudioEngine.playBuzzer();
    isSimulating = false;
    logTerminal(`AUTONOMOUS CRITICAL HALT: Illegal move sequenced from ${getTowerLabel(step.from)} to ${getTowerLabel(step.to)}.`, "warning");
    systemStateBadge.textContent = "CRITICAL FAIL";
    systemStateBadge.className = "value vip-locked";
  }
}

function togglePauseSimulation() {
  if (!isSimulating) return;

  if (isSimPaused) {
    // Resume
    isSimPaused = false;
    btnPause.textContent = "PAUSE";
    systemStateBadge.textContent = "AUTONOMOUS";
    systemStateBadge.className = "value state-simulating";
    logTerminal("Autonomous sequence resumed.", "system");
    startTimer();
    processNextSimStep();
  } else {
    // Pause
    isSimPaused = true;
    btnPause.textContent = "RESUME";
    systemStateBadge.textContent = "PAUSED";
    systemStateBadge.className = "value state-paused";
    logTerminal("Autonomous sequence suspended by operator.", "system");
    stopTimer();
  }
}

function stepSimulation() {
  if (!isSimulating || !isSimPaused) return;
  AudioEngine.init();

  if (simPointer >= simulationQueue.length) {
    logTerminal("Autonomous sequence at terminal boundary.", "system");
    return;
  }

  const step = simulationQueue[simPointer];
  if (isValidMove(step.from, step.to)) {
    executeMove(step.from, step.to, () => {
      simPointer++;
      logTerminal(`Manual Step ${simPointer}/${simulationQueue.length} complete.`, "system");
    });
  } else {
    AudioEngine.playBuzzer();
    logTerminal(`Step Error: Gantry blocked.`, "warning");
  }
}

// --- Event Handlers & Core Bindings ---
function bindEvents() {
  // Tower Clicks
  towerEls.forEach(el => el.addEventListener('click', handleTowerClick));

  // Select dropdown count changes
  carCountSelect.addEventListener('change', () => {
    initGame();
  });

  // Action Button Binds
  btnManual.addEventListener('click', () => {
    if (isSimulating) {
      isSimulating = false;
      stopTimer();
    }
    initGame();
  });

  btnAuto.addEventListener('click', () => {
    launchAutoSolver();
  });

  btnPause.addEventListener('click', togglePauseSimulation);
  btnStep.addEventListener('click', stepSimulation);
  btnReset.addEventListener('click', initGame);

  // Speed slider
  speedSlider.addEventListener('input', () => {
    simSpeed = parseFloat(speedSlider.value);
    speedValue.textContent = `${simSpeed.toFixed(1)}x`;
  });

  // Sound Toggle
  btnSound.addEventListener('click', () => {
    AudioEngine.muted = !AudioEngine.muted;
    if (AudioEngine.muted) {
      btnSound.classList.add('muted');
      btnSound.querySelector('span').textContent = "AUDIO OFF";
    } else {
      btnSound.classList.remove('muted');
      btnSound.querySelector('span').textContent = "AUDIO ON";
      AudioEngine.init();
      AudioEngine.playClawClick();
    }
  });

  // Modals operations
  btnManualModal.addEventListener('click', () => {
    manualModal.classList.remove('hidden');
  });

  btnCloseManual.addEventListener('click', () => {
    manualModal.classList.add('hidden');
  });

  btnCloseManualOk.addEventListener('click', () => {
    manualModal.classList.add('hidden');
  });

  btnVictoryRestart.addEventListener('click', () => {
    victoryModal.classList.add('hidden');
    initGame();
  });

  // Close modals on overlay clicks
  window.addEventListener('click', (e) => {
    if (e.target === manualModal) {
      manualModal.classList.add('hidden');
    }
    if (e.target === victoryModal) {
      victoryModal.classList.add('hidden');
      initGame();
    }
  });
}

// --- DOM Loaded Launcher ---
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  setupDragDropListeners();
  initGame();
});
