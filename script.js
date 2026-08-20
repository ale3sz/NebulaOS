/* ================= CONFIGURACIÓN DE APPS ================= */
// Se han restaurado las imágenes según tu petición
const APPS = {
  files:    { title: 'Archivos', sub: 'Gestor de archivos', icon: './imagenes/archivos.png', type: 'image' },
  terminal: { title: 'Terminal', sub: 'WezTerm Emulator', icon: './imagenes/terminal.png', type: 'image' },
  browser:  { title: 'Firefox', sub: 'Navegador Web', icon: './imagenes/firefox.png', type: 'image' },
  music:    { title: 'Spotify', sub: 'Reproductor de Música', icon: './imagenes/spotify.png', type: 'image' },
  games:    { title: 'Steam', sub: 'Librería de Juegos', icon: './imagenes/Steam.png', type: 'image' },
  vscode:   { title: 'VS Code', sub: 'Editor de Código', icon: './imagenes/VSC.png', type: 'image' },
  settings: { title: 'Ajustes', sub: 'Panel de Control', icon: './imagenes/Ajustes.png', type: 'image' },
  nova:     { title: 'Nova AI', sub: 'Asistente de Nebula OS', icon: './NOVA AI/logo nova.png', type: 'image' }
};

const DOCK_APPS = ['browser', 'terminal', 'nova', 'files', 'vscode', 'music', 'games', 'settings'];

const WALLPAPERS = [
  { file: 'fondo principal.jpg', name: 'Nebula', accent: '#b4befe', text: '#cdd6f4', sub: '#bac2de', green: '#a6e3a1', panel: 'rgba(24,24,37,0.58)' },
  { file: 'fondo 2.jpg', name: 'Aurora', accent: '#89dceb', text: '#d9f4ff', sub: '#a9c6d3', green: '#a6e3a1', panel: 'rgba(11,31,39,0.62)' },
  { file: 'fondo 3.jpg', name: 'Solar', accent: '#f9c784', text: '#fff1dc', sub: '#d7bfa4', green: '#b8e986', panel: 'rgba(43,25,20,0.62)' }
];

let openWindows = {};
let zIndexCounter = 100;
let activeAppId = null;
let currentWorkspace = 1;
let currentWallpaperIndex = 0;
let fullscreenWindowId = null;
const widgetStartedAt = Date.now();
const calendarState = { date: new Date(), selectedDate: null, notes: {} };
const systemMetrics = { ram: 38, cpu: 24, temp: 42 };
const SETTINGS_STORAGE_KEY = 'nebula-os:settings';
const WALLPAPER_STORAGE_KEY = 'nebula-os:wallpaper';
let settingsState = { animations: true, transparency: true };

function updateClock() {
  const clock = document.getElementById('clock');
  if (!clock) return;

  const now = new Date();
  const weekdays = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  clock.textContent = `${hours}:${minutes} · ${weekdays[now.getDay()]} ${now.getDate()}`;
}

/* ================= INICIALIZACIÓN ================= */
document.addEventListener('DOMContentLoaded', () => {
  const bootScreen = document.getElementById('boot-screen');
  setTimeout(() => bootScreen.classList.add('boot-complete'), 850);
  setTimeout(() => bootScreen.remove(), 1450);

  createStars();
  renderDock();
  setupSliders();
  updateClock();
  setInterval(updateClock, 30000);
  loadPersistedState();
  applyWallpaper(currentWallpaperIndex);
  applySettings();
  setupDeviceStatus();
  setupKeyboardAccessibility();
  setupAdvancedWidget();
  document.addEventListener('error', handleImageError, true);
  
  // Asignar el glassmorphism dinámicamente a elementos de UI
  document.querySelectorAll('.waybar-module, #dock, #control-center, #quick-center, #launcher').forEach(el => {
    el.classList.add('glass-panel');
  });
  
  // Toggle funcional del Control Center
  const sysTrayBtn = document.getElementById('sys-tray-btn');
  const clockCenter = document.getElementById('clock-center');
  const controlCenter = document.getElementById('control-center');
  const quickCenter = document.getElementById('quick-center');
  const toggleControlCenter = () => {
    quickCenter.classList.add('hidden');
    controlCenter.classList.toggle('hidden');
  };
  const toggleQuickCenter = () => {
    controlCenter.classList.add('hidden');
    quickCenter.classList.toggle('hidden');
  };
  sysTrayBtn.addEventListener('click', toggleQuickCenter);
  clockCenter.addEventListener('click', toggleControlCenter);
  clockCenter.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleControlCenter();
    }
  });

  // Cerrar panel al hacer clic fuera
  document.addEventListener('click', (e) => {
    if(!sysTrayBtn.contains(e.target) && !clockCenter.contains(e.target) && !controlCenter.contains(e.target) && !quickCenter.contains(e.target)) {
      controlCenter.classList.add('hidden');
      quickCenter.classList.add('hidden');
    }
    hideContextMenu();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      controlCenter.classList.add('hidden');
      quickCenter.classList.add('hidden');
    }
  });

  document.getElementById('screen').addEventListener('contextmenu', (e) => {
    if (e.target.closest('#context-menu')) return;
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY);
  });

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && fullscreenWindowId) {
      const id = fullscreenWindowId;
      fullscreenWindowId = null;
      restoreWindow(id);
    }
  });
});

/* ================= WORKSPACES ================= */
function switchWorkspace(num) {
  currentWorkspace = num;
  
  const buttons = document.querySelectorAll('#ws-switcher button');
  buttons.forEach((btn, index) => {
    btn.className = (index + 1 === num) ? 'active' : '';
  });

  let hasActiveInWorkspace = false;
  Object.values(openWindows).forEach(win => {
    if (parseInt(win.dataset.ws) === currentWorkspace) {
      if (!win.classList.contains('minimized')) {
        win.style.display = 'flex';
        hasActiveInWorkspace = true;
      }
    } else {
      win.style.display = 'none';
    }
  });

  if (!hasActiveInWorkspace) updateTopBar(null);
  renderDock();
}

/* ================= SLIDERS FUNCIONALES ================= */
function setupSliders() {
  const initSlider = (id) => {
    const slider = document.getElementById(id);
    if(!slider) return;
    
    const updateBg = () => {
      const val = slider.value;
      slider.style.background = `linear-gradient(to right, var(--accent) ${val}%, rgba(255,255,255,0.1) ${val}%)`;
      const valueLabel = document.getElementById(id === 'volume-slider' ? 'quick-volume-value' : 'quick-brightness-value');
      if (valueLabel) valueLabel.textContent = `${val}%`;
    };
    
    slider.addEventListener('input', updateBg);
    updateBg(); 
  };
  
  initSlider('brightness-slider');
  initSlider('volume-slider');
}

function setupAdvancedWidget() {
  try {
    calendarState.notes = JSON.parse(localStorage.getItem('nebula-os:calendar-notes') || '{}');
  } catch (error) {
    calendarState.notes = {};
  }

  renderCalendar();
  updateWidgetTime();
  updateMetrics();
  setInterval(updateWidgetTime, 60000);
  setInterval(simulateMetrics, 3000);

  document.getElementById('calendar-prev').addEventListener('click', () => changeCalendarMonth(-1));
  document.getElementById('calendar-next').addEventListener('click', () => changeCalendarMonth(1));
  document.getElementById('save-note').addEventListener('click', saveCalendarNote);
  document.getElementById('note-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') saveCalendarNote();
  });
  setupQuickSwitch('dnd-toggle');
  setupQuickSwitch('battery-toggle');
  setupMediaPlayer();
}

function updateWidgetTime() {
  const now = new Date();
  const time = document.getElementById('widget-time');
  const uptime = document.getElementById('widget-uptime');
  if (time) time.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (uptime) {
    const elapsedMinutes = Math.floor((Date.now() - widgetStartedAt) / 60000);
    uptime.textContent = `uptime: ${elapsedMinutes < 60 ? `${elapsedMinutes}m` : `${Math.floor(elapsedMinutes / 60)}h ${elapsedMinutes % 60}m`}`;
  }
}

function calendarKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function renderCalendar() {
  const grid = document.getElementById('calendar-grid');
  if (!grid) return;
  const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const year = calendarState.date.getFullYear();
  const month = calendarState.date.getMonth();
  document.getElementById('calendar-month').textContent = monthNames[month];
  document.getElementById('calendar-year').textContent = year;
  grid.innerHTML = '';

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const previousDays = new Date(year, month, 0).getDate();
  const todayKey = calendarKey(new Date());

  for (let index = 0; index < 42; index += 1) {
    const dayNumber = index - startOffset + 1;
    const cellDate = new Date(year, month, dayNumber);
    const isOutside = dayNumber < 1 || dayNumber > daysInMonth;
    if (isOutside && index >= startOffset + daysInMonth && index >= 35) continue;
    const day = document.createElement('button');
    day.type = 'button';
    day.className = 'calendar-day';
    if (isOutside) day.classList.add('outside');
    const key = calendarKey(cellDate);
    if (key === todayKey) day.classList.add('today');
    if (key === calendarState.selectedDate) day.classList.add('selected');
    day.textContent = String(cellDate.getDate());
    if (calendarState.notes[key]) {
      const dot = document.createElement('span');
      dot.className = 'note-dot';
      day.appendChild(dot);
    }
    day.addEventListener('click', () => selectCalendarDate(cellDate));
    grid.appendChild(day);
  }
}

function changeCalendarMonth(offset) {
  calendarState.date.setMonth(calendarState.date.getMonth() + offset);
  renderCalendar();
}

function selectCalendarDate(date) {
  calendarState.selectedDate = calendarKey(date);
  const editor = document.getElementById('note-editor');
  const input = document.getElementById('note-input');
  document.getElementById('selected-date-label').textContent = `Nota para ${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
  input.value = calendarState.notes[calendarState.selectedDate] || '';
  editor.hidden = false;
  input.focus();
  renderCalendar();
}

function saveCalendarNote() {
  if (!calendarState.selectedDate) return;
  const value = document.getElementById('note-input').value.trim();
  if (value) calendarState.notes[calendarState.selectedDate] = value;
  else delete calendarState.notes[calendarState.selectedDate];
  localStorage.setItem('nebula-os:calendar-notes', JSON.stringify(calendarState.notes));
  renderCalendar();
}

function updateMetrics() {
  const definitions = {
    ram: `RAM: ${(systemMetrics.ram * 16 / 100).toFixed(1)}GB / 16GB (${systemMetrics.ram}%)`,
    cpu: `CPU: ${systemMetrics.cpu}% de carga`,
    temp: `Temperatura: ${Math.round(28 + systemMetrics.temp / 2)}°C`
  };
  Object.keys(systemMetrics).forEach(metric => {
    const value = systemMetrics[metric];
    const card = document.querySelector(`[data-metric="${metric}"]`);
    if (!card) return;
    card.querySelector('strong').textContent = `${value}%`;
    card.querySelector('.metric-progress').style.strokeDashoffset = String(100.53 - (100.53 * value / 100));
    document.getElementById(`${metric}-tooltip`).textContent = definitions[metric];
  });
}

function simulateMetrics() {
  systemMetrics.ram = Math.max(25, Math.min(55, systemMetrics.ram + Math.round((Math.random() - 0.5) * 6)));
  systemMetrics.cpu = Math.max(8, Math.min(78, systemMetrics.cpu + Math.round((Math.random() - 0.5) * 16)));
  systemMetrics.temp = Math.max(30, Math.min(68, systemMetrics.temp + Math.round((Math.random() - 0.5) * 8)));
  updateMetrics();
}

function setupQuickSwitch(id) {
  const button = document.getElementById(id);
  button.addEventListener('click', () => {
    const active = button.classList.toggle('active');
    button.setAttribute('aria-pressed', String(active));
  });
}

function setupMediaPlayer() {
  const button = document.getElementById('media-toggle');
  const fill = document.getElementById('media-progress-fill');
  let playing = false;
  let progress = 32;
  button.addEventListener('click', () => {
    playing = !playing;
    button.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
    button.querySelector('span').textContent = playing ? 'Ⅱ' : '▶';
  });
  setInterval(() => {
    if (!playing) return;
    progress = progress >= 100 ? 0 : progress + 1;
    fill.style.width = `${progress}%`;
  }, 1000);
}

/* ================= UTILIDADES VISUALES ================= */
function createStars() {
  const bg = document.getElementById('background-layer');
  for(let i = 0; i < 40; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    star.style.left = Math.random() * 100 + 'vw';
    star.style.top = Math.random() * 100 + 'vh';
    const size = Math.random() * 3 + 1;
    star.style.width = size + 'px';
    star.style.height = size + 'px';
    bg.appendChild(star);
  }
}

function applyWallpaper(index) {
  const wallpaper = WALLPAPERS[index];
  if (!wallpaper) return;
  currentWallpaperIndex = index;
  const root = document.documentElement;
  const screen = document.getElementById('screen');
  root.style.setProperty('--accent', wallpaper.accent);
  root.style.setProperty('--text-main', wallpaper.text);
  root.style.setProperty('--text-sub', wallpaper.sub);
  root.style.setProperty('--accent-green', wallpaper.green);
  root.style.setProperty('--panel-color', wallpaper.panel);
  screen.style.setProperty('--wallpaper-old', screen.style.backgroundImage);
  screen.style.backgroundImage = `linear-gradient(rgba(8, 9, 17, 0.42), rgba(8, 9, 17, 0.58)), url("./fondos/${wallpaper.file}")`;
  screen.classList.remove('wallpaper-transition');
  void screen.offsetWidth;
  screen.classList.add('wallpaper-transition');
  setTimeout(() => screen.classList.remove('wallpaper-transition'), 500);
  try {
    localStorage.setItem(WALLPAPER_STORAGE_KEY, String(index));
  } catch (error) {}
  document.querySelectorAll('.wallpaper-choice').forEach((choice, choiceIndex) => {
    choice.classList.toggle('selected', choiceIndex === index);
  });
  document.querySelectorAll('[data-nova-wallpaper]').forEach(label => {
    label.textContent = `${wallpaper.name} · paleta optimizada`;
  });
}

function loadPersistedState() {
  try {
    const wallpaperIndex = Number.parseInt(localStorage.getItem(WALLPAPER_STORAGE_KEY), 10);
    if (Number.isInteger(wallpaperIndex) && WALLPAPERS[wallpaperIndex]) {
      currentWallpaperIndex = wallpaperIndex;
    }

    const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY));
    if (savedSettings && typeof savedSettings === 'object') {
      settingsState = {
        animations: savedSettings.animations !== false,
        transparency: savedSettings.transparency !== false
      };
    }
  } catch (error) {
    settingsState = { animations: true, transparency: true };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settingsState));
  } catch (error) {}
}

function applySettings() {
  const screen = document.getElementById('screen');
  document.body.classList.toggle('no-blur', !settingsState.transparency);
  if (screen) screen.classList.toggle('reduce-motion', !settingsState.animations);
  document.querySelectorAll('[data-setting-toggle="animations"]').forEach(toggle => {
    toggle.classList.toggle('on', settingsState.animations);
  });
  document.querySelectorAll('[data-setting-toggle="transparency"]').forEach(toggle => {
    toggle.classList.toggle('on', settingsState.transparency);
  });
}

function toggleSetting(setting) {
  if (!Object.prototype.hasOwnProperty.call(settingsState, setting)) return;
  settingsState[setting] = !settingsState[setting];
  applySettings();
  saveSettings();
}

const contextMenu = document.getElementById('context-menu');
function showContextMenu(x, y) {
  contextMenu.classList.add('open');
  contextMenu.style.left = `${Math.min(x, window.innerWidth - contextMenu.offsetWidth - 12)}px`;
  contextMenu.style.top = `${Math.min(y, window.innerHeight - contextMenu.offsetHeight - 12)}px`;
}

function hideContextMenu() {
  contextMenu.classList.remove('open');
}

function openContextApp(id) {
  hideContextMenu();
  openApp(id);
}

function cycleWallpaper() {
  applyWallpaper((currentWallpaperIndex + 1) % WALLPAPERS.length);
  hideContextMenu();
}

function refreshDesktop() {
  const background = document.getElementById('background-layer');
  background.innerHTML = '';
  createStars();
  hideContextMenu();
  notifyContextMessage('Escritorio actualizado', 'La vista se actualizó correctamente');
}

function notifyContextMessage(title, message) {
  const label = document.getElementById('active-app-name');
  const previous = label.textContent;
  label.textContent = `${title} · ${message}`;
  setTimeout(() => {
    if (label.textContent === `${title} · ${message}`) updateTopBar(activeAppId);
    else label.textContent = previous;
  }, 1800);
  hideContextMenu();
}

function getIconHTML(appId) {
  const app = APPS[appId];
  if (app.type === 'image') return `<img src="${app.icon}" alt="${app.title}">`;
  return `<span style="font-size:24px">${app.icon}</span>`;
}

function renderDock() {
  const dock = document.getElementById('dock');
  dock.innerHTML = '';
  
  const lBtn = document.createElement('div');
  lBtn.className = 'dock-item';
  lBtn.tabIndex = 0;
  lBtn.setAttribute('role', 'button');
  lBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
      <circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/>
      <circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/>
      <circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>
    </svg>`;
  lBtn.onclick = toggleLauncher;
  dock.appendChild(lBtn);

  DOCK_APPS.forEach(id => {
    const div = document.createElement('div');
    const win = openWindows[id];
    const isCurrentWorkspace = win && parseInt(win.dataset.ws) === currentWorkspace;
    div.className = `dock-item ${win ? 'running' : ''} ${win && !isCurrentWorkspace ? 'other-workspace' : ''}`;
    div.tabIndex = 0;
    div.setAttribute('role', 'button');
    div.innerHTML = `${getIconHTML(id)}<div class="dot"></div>`;
    div.onclick = () => openApp(id);
    dock.appendChild(div);
  });
}

function updateTopBar(id) {
  const appNameSpan = document.getElementById('active-app-name');
  if (id && APPS[id]) {
    appNameSpan.textContent = APPS[id].title;
  } else {
    appNameSpan.textContent = 'Escritorio';
  }
}

/* ================= GESTIÓN DE VENTANAS ================= */
function openApp(id) {
  if (openWindows[id]) {
    if (parseInt(openWindows[id].dataset.ws) !== currentWorkspace) {
      switchWorkspace(parseInt(openWindows[id].dataset.ws));
    }
    focusWindow(id);
    return;
  }
  
  const app = APPS[id];
  const win = document.createElement('div');
  win.className = 'window focused';
  win.id = `win-${id}`;
  win.dataset.ws = currentWorkspace; 
  
  const top = 80 + Math.random() * 40;
  const left = 150 + Math.random() * 80;
  win.style.top = top + 'px';
  win.style.left = left + 'px';
  
  // Tamaño por defecto más ancho si es música
  win.style.width = id === 'music' ? '850px' : '650px';
  win.style.height = id === 'music' ? '550px' : '450px';
  win.style.zIndex = ++zIndexCounter;

  win.innerHTML = `
    <div class="titlebar">
      <div class="wbtns">
        <button class="min" onclick="minimizeApp('${id}')"></button>
        <button class="max" onclick="maximizeApp('${id}')"></button>
        <button class="close" onclick="closeApp('${id}')"></button>
      </div>
    </div>
    <div class="wcontent">
      ${getAppContent(id)}
    </div>
  `;

  win.addEventListener('mousedown', () => focusWindow(id));
  document.getElementById('windows-container').appendChild(win);
  if (id === 'terminal') setupTerminal(win);
  if (id === 'nova') setupNovaAI(win);
  if (id === 'files') setupFiles(win);
  if (id === 'settings') applySettings();
  
  openWindows[id] = win;
  focusWindow(id);
  renderDock();
  
  const titlebar = win.querySelector('.titlebar');
  function getPointerPosition(e) {
    const point = e.touches ? e.touches[0] : e;
    return { x: point.clientX, y: point.clientY };
  }

  function startDrag(e) {
    if(e.target.tagName === 'BUTTON' || e.target.closest('.wbtns')) return;
    if (e.type === 'touchstart') e.preventDefault();

    const start = getPointerPosition(e);
    const sx = start.x, sy = start.y;
    const ol = win.offsetLeft, ot = win.offsetTop;
    const moveEvent = e.type === 'touchstart' ? 'touchmove' : 'mousemove';
    const endEvent = e.type === 'touchstart' ? 'touchend' : 'mouseup';
    
    function move(ev) {
      if (moveEvent === 'touchmove') ev.preventDefault();
      const point = getPointerPosition(ev);
      win.style.left = (ol + point.x - sx) + 'px';
      win.style.top = Math.max(46, (ot + point.y - sy)) + 'px';
    }
    function up() {
      document.removeEventListener(moveEvent, move);
      document.removeEventListener(endEvent, up);
    }
    document.addEventListener(moveEvent, move, { passive: false });
    document.addEventListener(endEvent, up);
  }

  titlebar.addEventListener('mousedown', startDrag);
  titlebar.addEventListener('touchstart', startDrag, { passive: false });
}

function focusWindow(id) {
  activeAppId = id;
  Object.values(openWindows).forEach(w => w.classList.remove('focused'));
  if (openWindows[id]) {
    openWindows[id].classList.add('focused');
    openWindows[id].classList.remove('minimized');
    openWindows[id].style.zIndex = ++zIndexCounter;
    if (parseInt(openWindows[id].dataset.ws) === currentWorkspace) {
      openWindows[id].style.display = 'flex'; 
    }
  }
  updateTopBar(id);
}

function closeApp(id) {
  if (openWindows[id]) {
    openWindows[id].remove();
    delete openWindows[id];
    activeAppId = null;
    updateTopBar(null);
    renderDock();
  }
}

function maximizeApp(id) {
  const win = openWindows[id];
  if (!win) return;
  if (win.classList.contains('maximized')) {
    restoreWindow(id);
    if (document.fullscreenElement === document.getElementById('screen')) {
      fullscreenWindowId = null;
      document.exitFullscreen();
    }
  } else {
    win.dataset.oldW = win.style.width;
    win.dataset.oldH = win.style.height;
    win.dataset.oldT = win.style.top;
    win.dataset.oldL = win.style.left;
    
    win.classList.add('maximized');
    win.style.width = '100vw';
    win.style.height = 'calc(100vh - 46px)';
    win.style.top = '46px';
    win.style.left = '0';
    win.style.borderRadius = "0";

    fullscreenWindowId = id;
    document.getElementById('screen').requestFullscreen().catch(() => {
      fullscreenWindowId = null;
    });
  }
}

function restoreWindow(id) {
  const win = openWindows[id];
  if (!win) return;
  win.classList.remove('maximized');
  win.style.width = win.dataset.oldW;
  win.style.height = win.dataset.oldH;
  win.style.top = win.dataset.oldT;
  win.style.left = win.dataset.oldL;
  win.style.borderRadius = "14px";
}

function minimizeApp(id) {
  if (openWindows[id]) {
    openWindows[id].classList.add('minimized');
    openWindows[id].style.display = 'none';
    activeAppId = null;
    updateTopBar(null);
  }
}

function setupTerminal(win) {
  const history = win.querySelector('.term-history');
  const input = win.querySelector('.term-input');
  if (!history || !input) return;

  // El logo se mantiene en un archivo independiente para poder actualizarlo sin tocar el código.
  let logoPromise;
  const getAsciiLogo = () => {
    if (!logoPromise) {
      logoPromise = fetch('./message.txt')
        .then(response => {
          if (!response.ok) throw new Error('No se pudo cargar el logo');
          return response.text();
        })
        .catch(() => 'Nebula OS');
    }
    return logoPromise;
  };

  const appendLine = (text, className = '') => {
    const line = document.createElement('div');
    line.className = `term-line ${className}`;
    line.textContent = text;
    history.appendChild(line);
  };

  const showFetch = async commandName => {
    const logo = await getAsciiLogo();
    const uptime = document.querySelector('.cc-uptime')?.textContent.trim() || '1:03';
    const cpu = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} hilos lógicos` : 'No disponible';
    const memory = navigator.deviceMemory ? `${navigator.deviceMemory} GB` : 'No disponible';

    appendLine(logo.trimEnd(), 'term-art');
    appendLine(`${commandName} — Nebula OS`);
    appendLine('OS: Nebula OS');
    appendLine('Kernel: nebula-core 6.4.0');
    appendLine(`Host: ${screen.width}x${screen.height} px`);
    appendLine(`CPU: ${cpu}`);
    appendLine(`Memoria: ${memory}`);
    appendLine('Shell: Nebula Shell');
    appendLine(`Uptime: ${uptime.replace(/^uptime:\s*/i, '')}`);
  };

  const executeCommand = async rawCommand => {
    const command = rawCommand.trim();
    if (!command) return;

    if (command === 'clear') {
      history.innerHTML = '';
      return;
    }

    appendLine(`❯ ${command}`, 'term-command');

    if (command === 'help') {
      appendLine('Comandos disponibles: help, ls, screenfetch, neofetch, clear');
    } else if (command === 'ls') {
      appendLine('Fondos  imagenes  spotify  steam');
    } else if (command === 'screenfetch' || command === 'neofetch') {
      await showFetch(command);
    } else {
      appendLine(`comando no encontrado: ${command}`, 'term-error');
    }
  };

  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    executeCommand(input.value);
    input.value = '';
    input.focus();
  });

  input.focus();
}

function setupNovaAI(win) {
  const history = win.querySelector('.nova-history');
  const form = win.querySelector('.nova-form');
  const input = win.querySelector('.nova-input');
  if (!history || !form || !input) return;

  const appendMessage = (text, sender) => {
    const message = document.createElement('div');
    message.className = `nova-message ${sender}`;
    message.textContent = text;
    history.appendChild(message);
    history.scrollTop = history.scrollHeight;
  };

  const getResponse = message => {
    const query = message.toLowerCase().trim();
    const wallpaper = WALLPAPERS[currentWallpaperIndex];
    if (/^(hola|buenas|hey|buen d[ií]a)/.test(query)) return 'Hola, soy Nova AI. Puedo informarte sobre Nebula OS, el fondo activo y la adaptación visual.';
    if (/(fondo|pantalla|wallpaper)/.test(query)) return `El fondo activo es ${wallpaper.name}. Ajusté la paleta de acento, el contraste y la transparencia para esta escena.`;
    if (/(adapt|interfaz|tema|color|paleta|apariencia)/.test(query)) return `La interfaz está sincronizada con la paleta ${wallpaper.name}. Los paneles, acentos y texto se optimizan para conservar legibilidad.`;
    if (/(nebula|sistema|os|estado)/.test(query)) return 'Nebula OS funciona con normalidad. Los módulos del escritorio y la adaptación visual están sincronizados.';
    if (/(ayuda|pod[eé]s|puedes|comandos)/.test(query)) return 'Podés preguntarme por Nebula OS, el fondo de pantalla, la interfaz, los colores o la adaptación visual.';
    return 'Todavía estoy aprendiendo sobre ese tema. Probá preguntarme por Nebula OS, el fondo o la interfaz.';
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    appendMessage(message, 'user');
    input.value = '';
    const typing = document.createElement('div');
    typing.className = 'nova-typing';
    typing.textContent = 'Nova está procesando';
    history.appendChild(typing);
    history.scrollTop = history.scrollHeight;
    window.setTimeout(() => {
      typing.remove();
      appendMessage(getResponse(message), 'nova');
    }, 350);
  });

  win.querySelectorAll('[data-nova-prompt]').forEach(button => {
    button.addEventListener('click', () => {
      input.value = button.dataset.novaPrompt;
      form.requestSubmit();
    });
  });

  input.focus();
}

const FILE_SYSTEM = {
  name: 'Inicio', type: 'folder', children: [
    { name: 'fondos', label: 'Fondos', type: 'folder', children: WALLPAPERS.map(wallpaper => ({ name: wallpaper.file, type: 'image', path: `./fondos/${wallpaper.file}`, size: 'JPG · imagen de fondo' })) },
    { name: 'imagenes', label: 'Imágenes', type: 'folder', children: ['archivos.png', 'Ajustes.png', 'Home.png', 'Lupa.png', 'Play.png', 'Senial.png', 'Steam.png', 'VSC.png'].map(name => ({ name, type: 'image', path: `./imagenes/${name}`, size: 'PNG · recurso de interfaz' })) },
    { name: 'spotify', label: 'Spotify', type: 'folder', children: ['tapa album 1.jpg', 'top 50.jpg', 'tapa album 2.jpg', 'album 3.jpg'].map(name => ({ name, type: 'image', path: `./spotify/${name}`, size: 'JPG · portada musical' })) },
    { name: 'steam', label: 'Steam', type: 'folder', children: [{ name: 'image.png', type: 'image', path: './steam/image.png', size: 'PNG · captura de biblioteca' }] },
    { name: 'vsc', label: 'VS Code', type: 'folder', children: [{ name: 'vscimg.png', type: 'image', path: './vsc/vscimg.png', size: 'PNG · captura del editor' }] },
    { name: 'NOVA AI', type: 'folder', children: [{ name: 'logo nova.png', type: 'image', path: './NOVA AI/logo nova.png', size: 'PNG · identidad visual' }] },
    { name: 'index.html', type: 'text', path: './index.html', size: 'HTML · documento de interfaz' },
    { name: 'script.js', type: 'text', path: './script.js', size: 'JavaScript · lógica del sistema' },
    { name: 'styles.css', type: 'text', path: './styles.css', size: 'CSS · estilos del sistema' },
    { name: 'message.txt', type: 'text', path: './message.txt', size: 'TXT · texto plano' }
  ]
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
}

function findFolder(name, folder = FILE_SYSTEM) {
  if (folder.name === name) return folder;
  for (const child of folder.children || []) {
    if (child.type === 'folder') {
      const result = findFolder(name, child);
      if (result) return result;
    }
  }
  return null;
}

async function showFilePreview(item, target) {
  if (!item || item.type === 'folder') return;
  if (item.type === 'image') {
    target.innerHTML = `<div class="file-detail"><img class="detail-image" src="${item.path}" alt="${escapeHtml(item.name)}"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.size)} · solo lectura</small></div>`;
    return;
  }
  target.innerHTML = '<div class="files-empty-preview">Cargando contenido...</div>';
  try {
    const response = await fetch(item.path);
    if (!response.ok) throw new Error('Archivo no disponible');
    const text = (await response.text()).slice(0, 12000);
    const type = item.name.endsWith('.js') ? 'JS' : item.name.endsWith('.css') ? 'CSS' : item.name.endsWith('.html') ? 'HTML' : 'TXT';
    target.innerHTML = `<div class="file-detail text-detail"><div class="preview-heading"><span class="preview-icon">${type}</span><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.size)} · solo lectura</small></div></div><pre>${escapeHtml(text)}</pre></div>`;
  } catch (error) {
    target.innerHTML = `<div class="files-empty-preview">No se pudo cargar la previsualización de ${escapeHtml(item.name)}.</div>`;
  }
}

function setupFiles(win) {
  const explorer = win.querySelector('.files-preview');
  if (!explorer) return;
  const state = { current: FILE_SYSTEM, trail: [FILE_SYSTEM], history: [], future: [], query: '', view: 'grid' };
  const grid = explorer.querySelector('.files-grid');
  const title = explorer.querySelector('[data-files-title]');
  const path = explorer.querySelector('[data-files-path]');
  const preview = explorer.querySelector('[data-files-preview]');
  const search = explorer.querySelector('[data-files-search]');
  const back = explorer.querySelector('[data-files-back]');
  const forward = explorer.querySelector('[data-files-forward]');
  const iconFor = item => item.type === 'folder' ? 'DIR' : item.type === 'image' ? 'IMG' : item.name.endsWith('.css') ? 'CSS' : item.name.endsWith('.js') ? 'JS' : item.name.endsWith('.html') ? 'HTML' : 'TXT';
  const visibleItems = () => (state.current.children || []).filter(item => item.name.toLowerCase().includes(state.query));
  const setPreview = item => {
    if (!item) { preview.innerHTML = '<div class="files-empty-preview">Seleccioná un elemento para consultar sus detalles.</div>'; return; }
    const kind = item.type === 'folder' ? 'Carpeta' : item.size.split(' · ')[0];
    preview.innerHTML = `<div class="preview-heading"><span class="preview-icon">${iconFor(item)}</span><div><strong>${escapeHtml(item.label || item.name)}</strong><small>${kind} · solo lectura</small></div></div><div class="preview-meta"><span>Ubicación</span><strong>${escapeHtml(state.trail.slice(1).map(folder => folder.name).concat(item.name).join(' / ') || 'Inicio')}</strong><span>Información</span><strong>${escapeHtml(item.size || `${item.children?.length || 0} elementos`)}</strong></div><button class="preview-open" type="button">Abrir previsualización</button>`;
    const openButton = preview.querySelector('.preview-open');
    openButton.hidden = item.type === 'folder';
    openButton.onclick = () => showFilePreview(item, preview);
  };
  const render = () => {
    const items = visibleItems();
    title.textContent = state.current.label || state.current.name;
    path.textContent = `Inicio / ${state.trail.slice(1).map(folder => folder.label || folder.name).join(' / ') || 'aleja'}`;
    grid.classList.toggle('list-view', state.view === 'list');
    grid.innerHTML = items.length ? items.map(item => `<button class="explorer-item ${item.type === 'folder' ? 'folder-card' : 'file-card'}" type="button" data-file-name="${escapeHtml(item.name)}"><span class="file-visual">${item.type === 'image' ? `<img src="${item.path}" alt="">` : `<span class="file-type-icon">${iconFor(item)}</span>`}</span><strong>${escapeHtml(item.label || item.name)}</strong><small>${item.type === 'folder' ? `${item.children.length} elementos` : escapeHtml(item.size)}</small></button>`).join('') : '<div class="files-no-results">No hay elementos que coincidan con la búsqueda.</div>';
    back.disabled = state.history.length === 0;
    forward.disabled = state.future.length === 0;
  };
  const goTo = (folder, record = true) => {
    if (record) { state.history.push(state.current); state.future = []; }
    state.current = folder;
    const index = state.trail.indexOf(folder);
    state.trail = index >= 0 ? state.trail.slice(0, index + 1) : [...state.trail, folder];
    state.query = '';
    search.value = '';
    setPreview(null);
    render();
  };
  grid.addEventListener('click', event => {
    const itemElement = event.target.closest('[data-file-name]');
    if (itemElement) setPreview((state.current.children || []).find(item => item.name === itemElement.dataset.fileName));
  });
  grid.addEventListener('dblclick', event => {
    const itemElement = event.target.closest('[data-file-name]');
    if (!itemElement) return;
    const item = (state.current.children || []).find(entry => entry.name === itemElement.dataset.fileName);
    if (item?.type === 'folder') goTo(item); else showFilePreview(item, preview);
  });
  search.addEventListener('input', () => { state.query = search.value.trim().toLowerCase(); render(); });
  back.onclick = () => { const previous = state.history.pop(); state.future.unshift(state.current); goTo(previous, false); };
  forward.onclick = () => { const next = state.future.shift(); state.history.push(state.current); goTo(next, false); };
  explorer.querySelectorAll('[data-files-view]').forEach(button => button.onclick = () => { state.view = button.dataset.filesView; explorer.querySelectorAll('[data-files-view]').forEach(control => control.classList.toggle('active', control === button)); render(); });
  explorer.querySelectorAll('[data-files-location]').forEach(button => button.onclick = () => { const folder = findFolder(button.dataset.filesLocation); if (folder) goTo(folder); });
  render();
}

function setupKeyboardAccessibility() {
  document.addEventListener('keydown', e => {
    if (!['Enter', ' '].includes(e.key)) return;
    const target = e.target.closest('[role="button"][tabindex="0"]');
    if (!target) return;
    e.preventDefault();
    target.click();
  });
}

function handleImageError(e) {
  if (!(e.target instanceof HTMLImageElement)) return;
  e.target.classList.add('img-broken');
  e.target.removeAttribute('src');
}

function setupDeviceStatus() {
  const batteryLabel = document.querySelector('#sys-tray-btn .battery span');
  const batteryIcon = document.querySelector('#sys-tray-btn .battery');
  if (batteryLabel && batteryIcon && typeof navigator.getBattery === 'function') {
    navigator.getBattery().then(battery => {
      const updateBattery = () => {
        const level = Math.round(battery.level * 100);
        batteryLabel.textContent = `${level}%`;
        batteryIcon.title = `Batería: ${level}%`;
      };
      updateBattery();
      battery.addEventListener('levelchange', updateBattery);
    }).catch(() => {});
  }

  const networkItem = document.querySelector('#sys-tray-btn .sys-tray .item');
  if (networkItem && typeof navigator.onLine === 'boolean') {
    const updateNetwork = () => {
      const online = navigator.onLine;
      networkItem.title = online ? 'Red: Conectada' : 'Red: Sin conexión';
      networkItem.classList.toggle('offline', !online);
    };
    updateNetwork();
    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);
  }
}

/* ================= CONTENIDO DE APPS (Spotify y Terminal) ================= */
function getAppContent(id) {
  if (id === 'nova') {
    return `
      <div class="nova-app">
        <header class="nova-header"><div class="nova-mark"><img src="./NOVA AI/logo nova.png" alt="Logo de Nova AI"></div><div><strong>Nova AI</strong><span>Asistente de Nebula OS · En línea</span></div></header>
        <div class="nova-context"><span class="nova-context-dot"></span><span data-nova-context>Analizando ${WALLPAPERS[currentWallpaperIndex].name}</span><small>Contraste y acentos optimizados</small></div>
        <div class="nova-history" aria-live="polite"><div class="nova-message nova">Hola, soy Nova AI. ¿Querés saber cómo se adapta Nebula OS al fondo actual?</div><div class="nova-suggestions"><button type="button" data-nova-prompt="¿Qué fondo está activo?">Fondo activo</button><button type="button" data-nova-prompt="¿Cómo adaptás la interfaz?">Adaptación visual</button><button type="button" data-nova-prompt="Estado de Nebula OS">Estado del sistema</button></div></div>
        <form class="nova-form"><input class="nova-input" type="text" autocomplete="off" maxlength="240" placeholder="Escribile a Nova AI..."><button type="submit" aria-label="Enviar mensaje">Enviar</button></form>
      </div>
    `;
  }

  if (id === 'files') {
    return `
      <div class="files-preview">
        <div class="files-toolbar"><button type="button" class="files-nav-btn" data-files-back aria-label="Atrás">‹</button><button type="button" class="files-nav-btn" data-files-forward aria-label="Adelante">›</button><img src="./imagenes/archivos.png" alt="Archivos"><strong>Archivos</strong><span class="files-path" data-files-path>Inicio / aleja</span><label class="files-search"><span>⌕</span><input type="search" data-files-search placeholder="Buscar en esta carpeta" aria-label="Buscar en esta carpeta"></label></div>
        <div class="files-layout">
          <aside class="files-sidebar"><small>UBICACIONES</small><button class="files-side-item active" type="button" data-files-location="Inicio">⌂ Inicio</button><button class="files-side-item" type="button" data-files-location="fondos">▧ Fondos</button><button class="files-side-item" type="button" data-files-location="imagenes">▦ Imágenes</button><button class="files-side-item" type="button" data-files-location="spotify">♫ Spotify</button><button class="files-side-item" type="button" data-files-location="vsc">▣ Proyectos</button><small>DISPOSITIVOS</small><button class="files-side-item" type="button" data-files-location="Inicio">◉ Nebula Drive</button></aside>
          <section class="files-content"><div class="files-content-bar"><strong data-files-title>Inicio</strong><span>Exploración · solo lectura</span><button type="button" data-files-view="grid" class="active" aria-label="Vista de cuadrícula">▦</button><button type="button" data-files-view="list" aria-label="Vista de lista">☷</button></div><div class="files-grid"></div><aside class="files-preview-pane" data-files-preview><div class="files-empty-preview">Seleccioná un elemento para consultar sus detalles.</div></aside></section>
        </div>
      </div>
    `;
  }

  if (id === 'browser') {
    return `
      <div class="firefox-preview">
        <img src="./capturafirefox.jpg" alt="Vista de Firefox">
      </div>
    `;
  }

  if (id === 'vscode') {
    return `<div class="vscode-preview"><img src="./vsc/vscimg.png" alt="Captura de Visual Studio Code"></div>`;
  }

  if (id === 'music') {
    return `
      <div class="spot-app">
        <div class="spot-sidebar">
          <div class="spot-nav-item active"><img class="ui-icon" src="./imagenes/Home.png" alt="Inicio"> Inicio</div>
          <div class="spot-nav-item"><img class="ui-icon" src="./imagenes/Lupa.png" alt="Buscar"> Buscar</div>
          <div class="spot-nav-item"><img class="ui-icon" src="./imagenes/archivos.png" alt="Biblioteca"> Tu Biblioteca</div>
          <hr style="border-color: rgba(255,255,255,0.1); margin: 10px 0;">
          <div class="spot-nav-item" style="font-size: 12px;">Descubrimiento Semanal</div>
          <div class="spot-nav-item" style="font-size: 12px;">Mix de Rock</div>
          <div class="spot-nav-item" style="font-size: 12px;">Lofi Beats</div>
        </div>
        <div style="flex: 1; display: flex; flex-direction: column;">
          <div class="spot-main">
            <h2>Buenos días</h2>
            <div class="spot-grid">
              <div class="spot-card">
                <img class="spot-card-img" src="./spotify/tapa album 1.jpg" alt="Portada de Nirvana" style="object-fit:cover;">
                <div class="spot-card-title">Nirvana</div>
                <div class="spot-card-sub">Nevermind</div>
              </div>
              <div class="spot-card">
                <img class="spot-card-img" src="./spotify/top 50.jpg" alt="Top 50 Global" style="object-fit:cover;">
                <div class="spot-card-title">Top 50 Global</div>
                <div class="spot-card-sub">Las más escuchadas</div>
              </div>
              <div class="spot-card">
                <img class="spot-card-img" src="./spotify/tapa album 2.jpg" alt="Bocanada" style="object-fit:cover;">
                <div class="spot-card-title">Bocanada</div>
                <div class="spot-card-sub">Gustavo Cerati</div>
              </div>
              <div class="spot-card">
                <img class="spot-card-img" src="./spotify/album 3.jpg" alt="Portada de Callejeros" style="object-fit:cover;">
                <div class="spot-card-title">Callejeros</div>
                <div class="spot-card-sub">Rock nacional</div>
              </div>
            </div>
          </div>
          <div class="spot-player">
            <div class="sp-left">
              <img src="./spotify/tapa album 2.jpg" alt="Bocanada">
              <div>
                <div style="font-size:14px; font-weight:600;">Bocanada</div>
                <div style="font-size:12px; color:#b3b3b3;">Gustavo Cerati</div>
              </div>
            </div>
            <div class="sp-center">
              <div class="sp-controls"><img class="ui-icon" src="./imagenes/retrocederRepro.png" alt="Anterior"> <img class="ui-icon" src="./imagenes/Play.png" alt="Reproducir"> <img class="ui-icon" src="./imagenes/adelantarRepro.png" alt="Siguiente"></div>
              <div class="sp-bar"><div class="sp-bar-fill"></div></div>
            </div>
            <div class="sp-left" style="justify-content: flex-end;">
              <img class="ui-icon" src="./imagenes/reproduccion.png" alt="Volumen">
              <div class="sp-bar" style="width:80px;"><div class="sp-bar-fill" style="width: 70%;"></div></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (id === 'games') {
    return `
      <div class="steam-preview">
        <img src="./steam/image.png" alt="Vista de Steam">
      </div>
    `;
  }

  if (id === 'settings') {
    return `
      <div class="settings-preview">
        <aside class="settings-nav">
          <div class="settings-nav-title"><img src="./imagenes/Ajustes.png" alt="Ajustes"> Ajustes</div>
          <div class="settings-nav-item active"><img src="./imagenes/Home.png" alt="Apariencia"> Apariencia</div>
          <div class="settings-nav-item"><img src="./imagenes/Senial.png" alt="Red"> Red</div>
          <div class="settings-nav-item"><img src="./imagenes/reproduccion.png" alt="Sonido"> Sonido</div>
          <div class="settings-nav-item"><img src="./imagenes/Bluetooth.png" alt="Dispositivos"> Dispositivos</div>
          <div class="settings-nav-item"><img src="./imagenes/archivos.png" alt="Sistema"> Sistema</div>
        </aside>
        <section class="settings-main">
          <div class="settings-heading">
            <div>
              <div class="settings-kicker">PERSONALIZACIÓN</div>
              <h2>Aspecto del sistema</h2>
              <p>Vista previa de la configuración actual de Nebula OS</p>
            </div>
            <div class="settings-status"><span></span> Activo</div>
          </div>
          <div class="settings-section-label">Fondo de pantalla · adaptación automática</div>
          <div class="theme-options">
            <div class="theme-card wallpaper-choice" tabindex="0" role="button" onclick="applyWallpaper(0)"><div class="theme-swatch wallpaper-main"></div><strong>Fondo principal</strong><small>Paleta Nebula · Violeta</small></div>
            <div class="theme-card wallpaper-choice" tabindex="0" role="button" onclick="applyWallpaper(1)"><div class="theme-swatch wallpaper-two"></div><strong>Fondo 2</strong><small>Paleta Aurora · Azul</small></div>
            <div class="theme-card wallpaper-choice" tabindex="0" role="button" onclick="applyWallpaper(2)"><div class="theme-swatch wallpaper-three"></div><strong>Fondo 3</strong><small>Paleta Solar · Dorado</small></div>
          </div>
          <div class="settings-section-label">Nova AI · adaptación visual</div>
          <div class="nova-settings-card"><div class="nova-settings-mark"><img src="./NOVA AI/logo nova.png" alt="Logo de Nova AI"></div><div><strong>Adaptación inteligente activa</strong><small>Fondo detectado: <span data-nova-wallpaper>${WALLPAPERS[currentWallpaperIndex].name} · paleta optimizada</span></small></div><span class="nova-settings-status">Sincronizado</span></div>
          <div class="settings-section-label">Preferencias del escritorio</div>
          <div class="settings-preferences">
            <div class="settings-option"><div class="option-icon"><img src="./imagenes/Ajustes.png" alt="Animaciones"></div><div><strong>Animaciones de ventana</strong><small>Transiciones suaves al abrir y mover ventanas</small></div><div class="preview-toggle on" data-setting-toggle="animations" tabindex="0" role="button" onclick="toggleSetting('animations')"><span></span></div></div>
            <div class="settings-option"><div class="option-icon"><img src="./imagenes/Senial.png" alt="Paneles"></div><div><strong>Paneles translúcidos</strong><small>Desenfoque y profundidad en la interfaz</small></div><div class="preview-toggle on" data-setting-toggle="transparency" tabindex="0" role="button" onclick="toggleSetting('transparency')"><span></span></div></div>
            <div class="settings-option"><div class="option-icon"><img src="./imagenes/reproduccion.png" alt="Sonido"></div><div><strong>Sonido del sistema</strong><small>Volumen general · 80%</small></div><div class="preview-meter"><span></span></div></div>
          </div>
        </section>
      </div>
    `;
  }

  if (id === 'terminal') {
    return `
    <div class="term-body">
      <div class="prompt">
        <span class="dir">~/_/dotfiles/ags</span>
        <span class="branch"> main [!?↑]</span>
      </div>
      <div class="term-history"></div>
      <div class="prompt" style="margin-top:4px;">
        <span class="time">❯</span>
        <input class="term-input" autocomplete="off" autofocus>
      </div>
    </div>`;
  }
  
  return `
    <div class="app-pad">
      <h2>${APPS[id].title}</h2>
      <p>${APPS[id].sub}</p>
    </div>
  `;
}

/* ================= LAUNCHER ================= */
const launcherOverlay = document.getElementById('launcher-overlay');
const launcherInput = document.getElementById('launcher-input');
const launcherResults = document.getElementById('launcher-results');

function toggleLauncher() {
  if (launcherOverlay.classList.contains('open')) {
    launcherOverlay.classList.remove('open');
  } else {
    launcherOverlay.classList.add('open');
    launcherInput.value = '';
    renderLauncherResults('');
    setTimeout(() => launcherInput.focus(), 50);
  }
}

launcherOverlay.addEventListener('mousedown', e => {
  if (e.target === launcherOverlay) toggleLauncher();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && launcherOverlay.classList.contains('open')) toggleLauncher();
});
launcherInput.addEventListener('input', e => {
  renderLauncherResults(e.target.value.toLowerCase());
});

function renderLauncherResults(query) {
  launcherResults.innerHTML = '';
  Object.keys(APPS).forEach(id => {
    const app = APPS[id];
    if (app.title.toLowerCase().includes(query) || app.sub.toLowerCase().includes(query)) {
      const res = document.createElement('div');
      res.className = 'result';
      res.innerHTML = `${getIconHTML(id)}<div class="meta"><div class="title">${app.title}</div><div class="sub">${app.sub}</div></div>`;
      res.onclick = () => {
        openApp(id);
        toggleLauncher();
      };
      launcherResults.appendChild(res);
    }
  });
}
