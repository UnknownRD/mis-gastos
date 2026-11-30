/* =====================================================
   app.js — Mis Gastos Quincenales PWA
   Google Sheets API + OAuth2 (sin backend)
   ===================================================== */

// ══════════════════════════════════════════════
// CONFIGURACIÓN
// ══════════════════════════════════════════════
const CONFIG = {
  CLIENT_ID: localStorage.getItem('gcp_client_id') || '',
  SHEET_ID: localStorage.getItem('sheet_id') || '',
  SHEET_NAME: localStorage.getItem('sheet_name') || 'Hoja 2',
  SCOPES: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
  DISCOVERY_DOCS: ['https://sheets.googleapis.com/$discovery/rest?version=v4'],
};

const SHEET_COLUMNS = [
  'Fecha', 'Mami', 'Tarjeta', 'Cuotas', 'Préstamo', 'Casa',
  'Dólares', 'Conversion a pesos', 'Conversion de dolares a pesos',
  'Internet', 'Transporte', 'SUPERMERCADO', 'Ahorros',
  'Crediclick', 'Columna 12', 'Cuotas 2', 'Tarjeta de credito',
  'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'
];

const EDITABLE_COLS = [
  'Mami', 'Tarjeta', 'Cuotas', 'Préstamo', 'Casa',
  'Dólares', 'Internet', 'Transporte', 'SUPERMERCADO',
  'Ahorros', 'Crediclick', 'Cuotas 2', 'Tarjeta de credito'
];

let lastAmounts = {
  "Mami":               1500,
  "Tarjeta":            850,
  "Cuotas":             1605,
  "Préstamo":           3243,
  "Internet":           1233.28,
  "Transporte":         3600,
  "SUPERMERCADO":       2500,
  "Casa":               4750,
  "Crediclick":         1643.43,
  "Ahorros":            27378,
  "Tarjeta de credito": 6002.3,
  "Dólares":            4.5,
  "Cuotas 2":           0,
};

// ══════════════════════════════════════════════
// ESTADO
// ══════════════════════════════════════════════
let state = {
  user: null,
  tokenClient: null,
  gapiReady: false,
  gisReady: false,
  rows: [],
  sueldo: 22595,
  notas: '',
  period: getCurrentPeriod(),
  saving: false,
};

// ══════════════════════════════════════════════
// PERIODO
// ══════════════════════════════════════════════
function getCurrentPeriod() {
  const now = new Date();
  const day = now.getDate();
  const y = now.getFullYear();
  const m = now.getMonth();
  if (day <= 15) {
    return {
      label: `${now.toLocaleString('es-DO',{month:'long'})} 1–15, ${y}`,
      date: `${y}-${String(m+1).padStart(2,'0')}-15`
    };
  } else {
    const lastDay = new Date(y, m+1, 0).getDate();
    return {
      label: `${now.toLocaleString('es-DO',{month:'long'})} 16–${lastDay}, ${y}`,
      date: `${y}-${String(m+1).padStart(2,'0')}-${lastDay}`
    };
  }
}

function shiftPeriod(dir) {
  const d = new Date(state.period.date);
  if (dir === -1) d.setDate(d.getDate() - 16);
  else d.setDate(d.getDate() + 16);
  const day = d.getDate() <= 15 ? 15 : new Date(d.getFullYear(), d.getMonth()+1, 0).getDate();
  d.setDate(day);
  const y = d.getFullYear(), m = d.getMonth();
  const monthName = d.toLocaleString('es-DO',{month:'long'});
  const label = day === 15
    ? `${monthName} 1–15, ${y}`
    : `${monthName} 16–${day}, ${y}`;
  state.period = { label, date: `${y}-${String(m+1).padStart(2,'0')}-${day}` };
  loadPeriodFromSheet();
}

// ══════════════════════════════════════════════
// GOOGLE API INIT
// ══════════════════════════════════════════════
function gapiLoaded() {
  gapi.load('client', async () => {
    try {
      await gapi.client.init({ discoveryDocs: CONFIG.DISCOVERY_DOCS });
      state.gapiReady = true;
      checkReady();
    } catch(e) {
      console.error('Error iniciando GAPI:', e);
      showToast('Error cargando Google API', 'error');
    }
  });
}

function gisLoaded() {
  // Mostrar el botón de login ahora que la API cargó
  const apiLoading = document.getElementById('api-loading');
  const btnSignin = document.getElementById('btn-signin');
  if (apiLoading) apiLoading.style.display = 'none';
  if (btnSignin) btnSignin.style.display = 'flex';

  if (!CONFIG.CLIENT_ID) { showSetup(); return; }

  state.tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CONFIG.CLIENT_ID,
    scope: CONFIG.SCOPES,
    callback: (tokenResponse) => {
      if (tokenResponse.error) { showToast('Error de autenticación', 'error'); return; }
      onSignedIn();
    },
  });
  state.gisReady = true;
  checkReady();
}

function checkReady() {
  if (state.gapiReady && state.gisReady) {
    const savedToken = sessionStorage.getItem('gapi_token');
    if (savedToken) {
      gapi.client.setToken(JSON.parse(savedToken));
      onSignedIn();
    }
    // Si no hay token guardado, el usuario ya ve la pantalla de auth (visible por defecto)
  }
}

function signIn() {
  if (!CONFIG.CLIENT_ID || !CONFIG.SHEET_ID) { showSetup(); return; }
  state.tokenClient.requestAccessToken({ prompt: '' });
}

function signOut() {
  const token = gapi.client.getToken();
  if (token) { google.accounts.oauth2.revoke(token.access_token); gapi.client.setToken(null); }
  sessionStorage.removeItem('gapi_token');
  state.user = null;
  state.rows = [];
  showAuth();
}

// ✅ CORREGIDO: showApp() + manejo seguro del nombre
async function onSignedIn() {
  try {
    showLoading(true);
    sessionStorage.setItem('gapi_token', JSON.stringify(gapi.client.getToken()));

    // Obtener info del usuario
    const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${gapi.client.getToken().access_token}` }
    });
    const userInfo = await resp.json();
    state.user = userInfo;

    await loadLastAmountsFromSheet();
    await loadPeriodFromSheet();

    // ✅ Primero mostrar la pantalla, luego renderizar
    showApp();
    renderApp();

    const nombre = state.user.given_name || state.user.name || state.user.email || 'bienvenido';
    showToast(`¡Hola, ${nombre}! ✅`);
  } catch (e) {
    console.error(e);
    showToast('Error al conectar con Google Sheets', 'error');
    showAuth();
  } finally {
    showLoading(false);
  }
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — LEER ÚLTIMOS MONTOS
// ══════════════════════════════════════════════
async function loadLastAmountsFromSheet() {
  try {
    const range = `${CONFIG.SHEET_NAME}!A2:U`;
    const res = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SHEET_ID,
      range,
    });
    const rows = res.result.values || [];
    rows.forEach(row => {
      EDITABLE_COLS.forEach(col => {
        const colIdx = SHEET_COLUMNS.indexOf(col);
        if (colIdx < 0) return;
        const val = row[colIdx];
        if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
          lastAmounts[col] = parseFloat(val);
        }
      });
    });
    localStorage.setItem('last_amounts', JSON.stringify(lastAmounts));
  } catch (e) {
    const cached = localStorage.getItem('last_amounts');
    if (cached) lastAmounts = JSON.parse(cached);
    console.warn('Usando caché offline para últimos montos');
  }
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — LEER PERIODO ACTUAL
// ══════════════════════════════════════════════
async function loadPeriodFromSheet() {
  try {
    showLoading(true);
    const range = `${CONFIG.SHEET_NAME}!A2:U`;
    const res = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SHEET_ID,
      range,
    });
    const rows = res.result.values || [];
    const targetDate = state.period.date;
    state.rows = [];

    rows.forEach((row, ri) => {
      if (!row[0]) return;
      let rowDate = '';
      if (!isNaN(row[0])) {
        const d = excelSerialToDate(parseFloat(row[0]));
        rowDate = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      } else {
        rowDate = row[0].substring(0, 10);
      }

      if (rowDate === targetDate) {
        EDITABLE_COLS.forEach(col => {
          const colIdx = SHEET_COLUMNS.indexOf(col);
          const val = colIdx >= 0 ? parseFloat(row[colIdx]) : null;
          if (val && val > 0) {
            state.rows.push({ categoria: col, monto: val, estado: 'listo', sheetRow: ri + 2 });
          }
        });
        const notaIdx = SHEET_COLUMNS.indexOf('Notas');
        if (notaIdx >= 0 && row[notaIdx]) state.notas = row[notaIdx];
        const sueldoIdx = SHEET_COLUMNS.indexOf('Sueldo Quincenal');
        if (sueldoIdx >= 0 && row[sueldoIdx]) state.sueldo = parseFloat(row[sueldoIdx]);
      }
    });

    // ✅ No llamar renderApp() aquí — lo hace onSignedIn() después
  } catch (e) {
    console.error(e);
    showToast('Error al leer la hoja', 'error');
  } finally {
    showLoading(false);
  }
}

function excelSerialToDate(serial) {
  const utc_days = Math.floor(serial - 25569);
  return new Date(utc_days * 86400 * 1000);
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — GUARDAR
// ══════════════════════════════════════════════
async function saveToSheet() {
  if (state.saving) return;
  if (!CONFIG.SHEET_ID) { showToast('Configura el ID de tu hoja primero', 'error'); return; }

  state.saving = true;
  renderApp();
  showLoading(true);

  try {
    const rowData = new Array(SHEET_COLUMNS.length).fill('');
    rowData[0] = state.period.date;

    state.rows.forEach(r => {
      const colIdx = SHEET_COLUMNS.indexOf(r.categoria);
      if (colIdx >= 0) rowData[colIdx] = r.monto || '';
    });

    const total = state.rows.reduce((s, r) => s + (parseFloat(r.monto) || 0), 0);
    rowData[SHEET_COLUMNS.indexOf('Total Gastos')] = total;
    rowData[SHEET_COLUMNS.indexOf('Sueldo Quincenal')] = state.sueldo;
    rowData[SHEET_COLUMNS.indexOf('Restante')] = state.sueldo - total;
    rowData[SHEET_COLUMNS.indexOf('Notas')] = state.notas;

    const readRes = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SHEET_ID,
      range: `${CONFIG.SHEET_NAME}!A:A`,
    });
    const colA = (readRes.result.values || []).map(r => r[0] || '');
    let targetRow = -1;
    colA.forEach((val, i) => {
      if (i === 0) return;
      if (val === state.period.date) targetRow = i + 1;
      if (!isNaN(val)) {
        const d = excelSerialToDate(parseFloat(val));
        const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        if (ds === state.period.date) targetRow = i + 1;
      }
    });

    if (targetRow > 0) {
      await gapi.client.sheets.spreadsheets.values.update({
        spreadsheetId: CONFIG.SHEET_ID,
        range: `${CONFIG.SHEET_NAME}!A${targetRow}`,
        valueInputOption: 'USER_ENTERED',
        resource: { values: [rowData] },
      });
      showToast('✅ Guardado — fila actualizada');
    } else {
      await gapi.client.sheets.spreadsheets.values.append({
        spreadsheetId: CONFIG.SHEET_ID,
        range: `${CONFIG.SHEET_NAME}!A:A`,
        valueInputOption: 'USER_ENTERED',
        insertDataOption: 'INSERT_ROWS',
        resource: { values: [rowData] },
      });
      showToast('✅ Guardado — nueva quincena creada');
    }

    await loadLastAmountsFromSheet();

  } catch (e) {
    console.error(e);
    if (e.status === 401) {
      state.tokenClient.requestAccessToken({ prompt: '' });
    } else {
      showToast('Error al guardar. Verifica permisos.', 'error');
    }
  } finally {
    state.saving = false;
    showLoading(false);
    renderApp();
  }
}

// ══════════════════════════════════════════════
// MANEJO DE FILAS
// ══════════════════════════════════════════════
function addRow(cat) {
  const categoria = cat || EDITABLE_COLS[0];
  const monto = lastAmounts[categoria] || '';
  state.rows.push({ categoria, monto, estado: '' });
  renderApp();
  setTimeout(() => {
    document.getElementById('rows-list')?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 100);
}

function removeRow(i) {
  state.rows.splice(i, 1);
  renderApp();
}

function updateRowField(i, field, value) {
  if (field === 'categoria') {
    state.rows[i].categoria = value;
    if (!state.rows[i].monto) state.rows[i].monto = lastAmounts[value] || '';
  } else {
    state.rows[i][field] = value;
  }
  renderApp();
}

function applyLast(i) {
  const cat = state.rows[i].categoria;
  if (lastAmounts[cat]) { state.rows[i].monto = lastAmounts[cat]; renderApp(); }
}

function setStatus(i, status) {
  state.rows[i].estado = state.rows[i].estado === status ? '' : status;
  renderApp();
}

function applyAllLasts() {
  state.rows.forEach((r, i) => {
    if (!r.monto && lastAmounts[r.categoria]) state.rows[i].monto = lastAmounts[r.categoria];
  });
  renderApp();
  showToast('Últimos montos aplicados');
}

// ══════════════════════════════════════════════
// RENDER PRINCIPAL
// ══════════════════════════════════════════════
function renderApp() {
  const app = document.getElementById('app-screen');
  if (!app || app.classList.contains('hidden')) return;

  const total = state.rows.reduce((s, r) => s + (parseFloat(r.monto) || 0), 0);
  const rest = state.sueldo - total;
  const pct = Math.min(100, (total / state.sueldo) * 100);

  const rowsHTML = state.rows.map((r, i) => {
    const last = lastAmounts[r.categoria];
    return `
    <div class="expense-row">
      <div>
        <select onchange="updateRowField(${i},'categoria',this.value)">
          ${EDITABLE_COLS.map(c => `<option value="${c}" ${c === r.categoria ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div>
        <input type="number" step="0.01" value="${r.monto}" placeholder="${last ? fmt(last) : '0.00'}"
          oninput="state.rows[${i}].monto=this.value" />
        ${last != null ? `<div class="last-hint" onclick="applyLast(${i})">↩ Último: ${fmt(last)}</div>` : ''}
      </div>
      <button class="btn-delete" onclick="removeRow(${i})">×</button>
      <div class="row-status">
        <button class="status-pill ${r.estado==='listo' ? 'active-listo' : ''}" onclick="setStatus(${i},'listo')">✓ Listo</button>
        <button class="status-pill ${r.estado==='pendiente' ? 'active-pendiente' : ''}" onclick="setStatus(${i},'pendiente')">⏳ Pendiente</button>
      </div>
    </div>`;
  }).join('');

  const quickHTML = EDITABLE_COLS.filter(c => lastAmounts[c]).map(c => `
    <button class="quick-btn" onclick="addRow('${c}')">
      <span class="qcat">${c}</span>
      <span class="qamt">RD$ ${fmt(lastAmounts[c])}</span>
    </button>`).join('');

  app.innerHTML = `
    <div id="period-bar">
      <button class="btn-period" onclick="shiftPeriod(-1)">◀</button>
      <span id="period-label">${state.period.label}</span>
      <button class="btn-period" onclick="shiftPeriod(1)">▶</button>
    </div>

    <div id="summary-card">
      <div class="summary-row">
        <span class="summary-label">Sueldo quincenal</span>
        <input type="number" value="${state.sueldo}"
          style="background:transparent;border:none;text-align:right;font-size:14px;font-weight:700;font-family:monospace;color:var(--text);width:120px;"
          oninput="state.sueldo=parseFloat(this.value)||0;renderApp()" />
      </div>
      <div class="summary-row">
        <span class="summary-label">Total gastos</span>
        <span class="summary-val val-white">RD$ ${fmt(total)}</span>
      </div>
      <div class="summary-row">
        <span class="summary-label">Restante</span>
        <span class="summary-val ${rest >= 0 ? 'val-green' : 'val-red'}">RD$ ${fmt(rest)}</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill ${rest < 0 ? 'over' : ''}" style="width:${pct}%"></div>
      </div>
      <div class="progress-labels">
        <span>RD$ 0</span>
        <span>${Math.round(pct)}% usado</span>
        <span>RD$ ${fmt(state.sueldo)}</span>
      </div>
    </div>

    <div class="section-title">Gastos de esta quincena</div>
    <div id="rows-list">
      ${rowsHTML || '<div style="text-align:center;color:var(--muted);padding:24px 0;font-size:13px;">Sin gastos aún — agrega desde los accesos rápidos ↓</div>'}
    </div>

    <div id="actions">
      <button class="btn-primary" onclick="addRow()">+ Agregar gasto</button>
      <button class="btn-secondary" onclick="applyAllLasts()">↩ Autocompletar</button>
      <button class="btn-primary" onclick="saveToSheet()" ${state.saving ? 'disabled' : ''} style="background:var(--success)">
        ${state.saving ? '⏳ Guardando…' : '💾 Guardar en Sheet'}
      </button>
    </div>

    <div id="quick-add">
      <h3>⚡ Accesos rápidos — clic para agregar con el último monto</h3>
      <div id="quick-grid">${quickHTML}</div>
    </div>

    <div class="section-title" style="margin-top:4px">Notas</div>
    <textarea id="notes-area" rows="2" placeholder="Ej: Tarjeta incluye 15 USD…"
      oninput="state.notas=this.value">${state.notas}</textarea>
  `;
}

// ══════════════════════════════════════════════
// SCREENS
// ══════════════════════════════════════════════
function showAuth() {
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('user-info').classList.add('hidden');
}

function showSetup() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('setup-screen').classList.remove('hidden');
  document.getElementById('app-screen').classList.add('hidden');
}

function showApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  if (state.user) {
    document.getElementById('user-info').classList.remove('hidden');
    const avatar = document.getElementById('user-avatar');
    if (avatar && state.user.picture) avatar.src = state.user.picture;
    const nameEl = document.getElementById('user-name');
    if (nameEl) nameEl.textContent = state.user.given_name || state.user.name || '';
  }
}

function saveConfig() {
  const cid = document.getElementById('input-client-id').value.trim();
  const sid = document.getElementById('input-sheet-id').value.trim();
  const sname = document.getElementById('input-sheet-name').value.trim();
  if (!cid || !sid) { showToast('Completa Client ID y Sheet ID', 'error'); return; }
  localStorage.setItem('gcp_client_id', cid);
  localStorage.setItem('sheet_id', sid);
  localStorage.setItem('sheet_name', sname || 'Hoja 2');
  CONFIG.CLIENT_ID = cid;
  CONFIG.SHEET_ID = sid;
  CONFIG.SHEET_NAME = sname || 'Hoja 2';
  location.reload();
}

// ══════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════
function fmt(n) {
  if (n == null || n === '' || isNaN(n)) return '—';
  return Number(n).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

let toastTimer;
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.className = '', 3000);
}

function showLoading(show) {
  document.getElementById('loading').classList.toggle('show', show);
}

// ══════════════════════════════════════════════
// SERVICE WORKER
// ══════════════════════════════════════════════
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Ruta relativa para funcionar en subdirectorios (ej: /mis-gastos/)
    navigator.serviceWorker.register('./sw.js').then(reg => {
      console.log('SW registered:', reg.scope);
    }).catch(err => {
      console.warn('SW no registrado:', err);
    });
  });
}

// ══════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════
window.onload = () => {
  CONFIG.CLIENT_ID = localStorage.getItem('gcp_client_id') || '';
  CONFIG.SHEET_ID = localStorage.getItem('sheet_id') || '';
  CONFIG.SHEET_NAME = localStorage.getItem('sheet_name') || 'Hoja 2';

  if (!CONFIG.CLIENT_ID || !CONFIG.SHEET_ID) {
    showSetup();
    return;
  }

  // Respaldo por si gapi o gis ya habían terminado de cargar
  if (typeof gapi !== 'undefined' && !state.gapiReady) gapiLoaded();
  if (typeof google !== 'undefined' && google.accounts?.oauth2 && !state.gisReady) gisLoaded();

  // Si en 7 segundos las APIs de Google no cargan, mostrar aviso
  setTimeout(() => {
    if (!state.gisReady) {
      const apiLoading = document.getElementById('api-loading');
      if (apiLoading) {
        apiLoading.innerHTML = `
          ⚠️ Las APIs de Google no cargaron.<br>
          <strong>Si usas Brave:</strong> haz clic en el 🦁 y desactiva Shields para este sitio, luego recarga.<br>
          <strong>Recomendado:</strong> abre la app en <a href="#" onclick="location.reload()" style="color:var(--primary)">Chrome o Edge</a>.
        `;
        apiLoading.style.color = 'var(--warning)';
        apiLoading.style.lineHeight = '1.8';
        apiLoading.style.maxWidth = '340px';
        apiLoading.style.margin = '8px auto';

        // Mostrar botón de login de todas formas como fallback
        const btn = document.getElementById('btn-signin');
        if (btn) {
          btn.style.display = 'flex';
          btn.style.opacity = '0.5';
          btn.title = 'Puede fallar si las APIs están bloqueadas';
        }
      }
    }
  }, 7000);
};
