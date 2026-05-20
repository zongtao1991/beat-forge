// 节拍网格渲染 + 播放引擎
class Sequencer {
  constructor() {
    this.instruments = [];
    this.cells = {};        // { "instName:step": { active, velocity } }
    this.steps = 16;
    this.currentStep = -1;
    this.isPlaying = false;
    this.playTimer = null;
    this.bpm = 120;
    this.swing = 0;
    this.instrumentVolumes = {}; // { instName: { volume, muted } }
    this.onCellToggle = null;    // callback(patternId, instName, step, active, velocity)
  }

  init(data) {
    this.instruments = data.instruments || [];
    this.steps = data.activePattern ? data.activePattern.steps : 16;
    this.bpm = data.room.bpm;
    this.swing = data.room.swing;
    this.cells = {};

    // 初始化音量
    this.instrumentVolumes = {};
    for (const inst of this.instruments) {
      this.instrumentVolumes[inst.name] = { volume: inst.volume, muted: inst.muted };
    }

    // 加载 cells
    if (data.cells) {
      for (const c of data.cells) {
        this.cells[`${c.instrument}:${c.step}`] = { active: !!c.active, velocity: c.velocity };
      }
    }

    this.renderGrid();
    this.renderStepNumbers();
    this.renderVolumeControls();
    this.updateBpmDisplay();
    this.updateSwingDisplay();
  }

  renderStepNumbers() {
    const el = document.getElementById('stepNumbers');
    el.innerHTML = '';
    for (let s = 0; s < this.steps; s++) {
      const num = document.createElement('div');
      num.className = 'step-num';
      num.textContent = s + 1;
      el.appendChild(num);
    }
  }

  renderGrid() {
    const grid = document.getElementById('grid');
    grid.innerHTML = '';

    for (const inst of this.instruments) {
      const row = document.createElement('div');
      row.className = 'grid-row';
      row.dataset.instrument = inst.name;

      const label = document.createElement('div');
      label.className = 'grid-label';
      label.textContent = inst.name;
      row.appendChild(label);

      for (let s = 0; s < this.steps; s++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.instrument = inst.name;
        cell.dataset.step = s;
        const key = `${inst.name}:${s}`;
        if (this.cells[key] && this.cells[key].active) {
          cell.classList.add('active');
        }

        cell.addEventListener('click', () => {
          this.toggleCell(inst.name, s);
        });

        row.appendChild(cell);
      }

      grid.appendChild(row);
    }
  }

  renderVolumeControls() {
    const el = document.getElementById('volumeControls');
    el.innerHTML = '';
    for (const inst of this.instruments) {
      const vol = this.instrumentVolumes[inst.name] || { volume: 0.8, muted: false };
      const row = document.createElement('div');
      row.className = 'volume-row';
      row.innerHTML = `
        <label title="${inst.name}">${inst.name}</label>
        <input type="range" min="0" max="100" value="${Math.round(vol.volume * 100)}" data-instrument="${inst.name}">
        <button class="mute-btn ${vol.muted ? 'muted' : ''}" data-instrument="${inst.name}" title="静音">M</button>
      `;
      const slider = row.querySelector('input');
      slider.addEventListener('input', () => {
        const v = parseInt(slider.value) / 100;
        this.instrumentVolumes[inst.name].volume = v;
      });
      const muteBtn = row.querySelector('.mute-btn');
      muteBtn.addEventListener('click', () => {
        const vol = this.instrumentVolumes[inst.name];
        vol.muted = !vol.muted;
        muteBtn.classList.toggle('muted', vol.muted);
      });
      el.appendChild(row);
    }
  }

  toggleCell(instrument, step) {
    const key = `${instrument}:${step}`;
    const current = this.cells[key] || { active: false, velocity: 0.8 };
    const newActive = !current.active;
    this.cells[key] = { active: newActive, velocity: current.velocity };
    this.updateCellUI(instrument, step, newActive);
    if (this.onCellToggle) {
      this.onCellToggle(instrument, step, newActive, current.velocity);
    }
  }

  applyCellChange(instrument, step, active, velocity) {
    this.cells[`${instrument}:${step}`] = { active, velocity };
    this.updateCellUI(instrument, step, active);
  }

  updateCellUI(instrument, step, active) {
    const cell = document.querySelector(`.cell[data-instrument="${instrument}"][data-step="${step}"]`);
    if (cell) {
      cell.classList.toggle('active', active);
    }
  }

  // 播放控制
  startPlayback(startTime) {
    if (this.isPlaying) this.stopPlayback();
    this.isPlaying = true;
    this.currentStep = -1;
    document.getElementById('btnPlay').classList.add('active');

    // 计算延迟：从 startTime 到现在
    const delay = Math.max(0, startTime - Date.now());
    setTimeout(() => {
      this.tick();
    }, delay);
  }

  tick() {
    if (!this.isPlaying) return;
    this.currentStep = (this.currentStep + 1) % this.steps;
    this.highlightStep(this.currentStep);
    this.playStepSounds(this.currentStep);

    // 计算下一步的间隔
    const baseInterval = (60 / this.bpm / 4) * 1000; // 16分音符
    let nextInterval = baseInterval;

    // Swing: 奇数步延迟
    if (this.swing > 0 && this.currentStep % 2 === 0) {
      nextInterval += baseInterval * this.swing;
    } else if (this.swing > 0 && this.currentStep % 2 === 1) {
      nextInterval -= baseInterval * this.swing;
    }

    this.playTimer = setTimeout(() => this.tick(), nextInterval);
  }

  stopPlayback() {
    this.isPlaying = false;
    clearTimeout(this.playTimer);
    this.currentStep = -1;
    document.getElementById('btnPlay').classList.remove('active');
    this.clearHighlights();
    const playhead = document.getElementById('playhead');
    playhead.style.display = 'none';
  }

  highlightStep(step) {
    // 清除旧高亮
    document.querySelectorAll('.cell.playing').forEach(c => c.classList.remove('playing'));
    // 高亮当前列
    document.querySelectorAll(`.cell[data-step="${step}"]`).forEach(c => c.classList.add('playing'));

    // 移动 playhead
    const gridWrapper = document.querySelector('.grid-wrapper');
    const firstCell = document.querySelector(`.cell[data-step="${step}"]`);
    if (firstCell && gridWrapper) {
      const wrapperRect = gridWrapper.getBoundingClientRect();
      const cellRect = firstCell.getBoundingClientRect();
      const playhead = document.getElementById('playhead');
      playhead.style.display = 'block';
      playhead.style.left = (cellRect.left - wrapperRect.left + gridWrapper.scrollLeft + cellRect.width / 2) + 'px';
    }
  }

  clearHighlights() {
    document.querySelectorAll('.cell.playing').forEach(c => c.classList.remove('playing'));
  }

  playStepSounds(step) {
    for (const inst of this.instruments) {
      const key = `${inst.name}:${step}`;
      const cell = this.cells[key];
      if (cell && cell.active) {
        const vol = this.instrumentVolumes[inst.name];
        if (vol && !vol.muted) {
          window.audioEngine.play(inst.type, cell.velocity * vol.volume);
        }
      }
    }
  }

  setBpm(bpm) {
    this.bpm = Math.max(40, Math.min(300, Math.round(bpm)));
    this.updateBpmDisplay();
    if (this.isPlaying) {
      clearTimeout(this.playTimer);
      this.tick();
    }
  }

  setSwing(swing) {
    this.swing = Math.max(0, Math.min(1, swing));
    this.updateSwingDisplay();
  }

  updateBpmDisplay() {
    document.getElementById('bpmSlider').value = this.bpm;
    document.getElementById('bpmValue').textContent = this.bpm;
  }

  updateSwingDisplay() {
    document.getElementById('swingSlider').value = Math.round(this.swing * 100);
    document.getElementById('swingValue').textContent = Math.round(this.swing * 100) + '%';
  }

  // 加载新 pattern 的 cells
  loadCells(cells) {
    this.cells = {};
    for (const c of cells) {
      this.cells[`${c.instrument}:${c.step}`] = { active: !!c.active, velocity: c.velocity };
    }
    this.renderGrid();
  }
}

window.Sequencer = Sequencer;
