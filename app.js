/* =====================================================
   app.js — Pagos Recurrentes PWA
   Google Sheets API + OAuth2 (sin backend)
   ===================================================== */

const OWNER_EMAIL = 'joanmanuelromerorodriguez@gmail.com';

const DEFAULT_CONFIG = {
  CLIENT_ID: '714632235200-3skrmr14gku2bb7i18sc4ii4gtg847h4.apps.googleusercontent.com',
  SHEET_ID: '1KjtGgBPkZLvTqou4dchj0VLxOUr14XQy7U4a_FjCBYY',
  SHEET_NAME: 'Hoja 2',
};

const CONFIG = {
  CLIENT_ID: localStorage.getItem('gcp_client_id') || DEFAULT_CONFIG.CLIENT_ID,
  SHEET_ID: localStorage.getItem('sheet_id') || DEFAULT_CONFIG.SHEET_ID,
  SHEET_NAME: localStorage.getItem('sheet_name') || DEFAULT_CONFIG.SHEET_NAME,
  SCOPES: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
  DISCOVERY_DOCS: ['https://sheets.googleapis.com/$discovery/rest?version=v4'],
};

const SHEET_COLUMNS = [
  'Fecha', 'Mami', 'Tarjeta', 'Cuotas', 'Préstamo', 'Casa',
  'Dólares', 'Conversion a pesos', 'Conversion de dolares a pesos',
  'Internet', 'Transporte', 'SUPERMERCADO', 'Ahorros',
  'Crediclick', 'Columna 12', 'Tarjeta de credito',
  'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'
];

// Pagos FIJOS recurrentes (se muestran en la lista de pendientes)
const FIXED_CATEGORIES = [
  'Mami',
  'Cuotas',
  'Casa',
  'Internet',
  'Transporte',
  'SUPERMERCADO',
  'Ahorros',
];

// Pagos VARIABLES / no fijos
const VARIABLE_CATEGORIES = [
  'Tarjeta',
  'Préstamo',
  'Crediclick',
  'Tarjeta de credito',
  'Dólares',
];

const SYSTEM_COLUMNS = new Set([
  'fecha', 'conversion a pesos', 'conversion de dolares a pesos',
  'total gastos', 'sueldo quincenal', 'restante', 'notas', 'columna 12'
]);

let customCategories = [];

function isOwner() {
  return (state.user?.email || '').toLowerCase() === OWNER_EMAIL;
}

function userKey(base) {
  const email = (state.user?.email || '').toLowerCase();
  return `${base}_${email || 'guest'}`;
}

function loadUserCustomCategories() {
  const saved = localStorage.getItem(userKey('custom_categories'));
  if (saved !== null) {
    try { return JSON.parse(saved) || []; } catch { return []; }
  }
  if (isOwner()) {
    const legacy = localStorage.getItem('custom_categories');
    if (legacy) {
      try { return JSON.parse(legacy) || []; } catch { return []; }
    }
  }
  return [];
}

function saveUserCustomCategories() {
  localStorage.setItem(userKey('custom_categories'), JSON.stringify(customCategories));
}

async function findExistingAppSheetInDrive() {
  const token = getAccessToken();
  if (!token) return { id: null, driveApiDisabled: false };
  try {
    // Con scope drive.file, Google solo lista hojas creadas o abiertas por esta app (aunque le hayan cambiado el nombre)
    const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&orderBy=modifiedTime desc&pageSize=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 403) {
      return { id: null, driveApiDisabled: true };
    }
    if (!res.ok) return { id: null, driveApiDisabled: false };
    const data = await res.json();
    const files = data.files || [];
    const exact = files.find(f => f.name === 'Mis Pagos Recurrentes') || files[0];
    return { id: exact?.id || null, name: exact?.name || null, driveApiDisabled: false };
  } catch {
    return { id: null, driveApiDisabled: false };
  }
}

function getDefaultSueldo() {
  const saved = localStorage.getItem(userKey('default_sueldo'));
  if (saved !== null && !isNaN(parseFloat(saved))) return parseFloat(saved);
  return isOwner() ? DEFAULT_SUELDO : 0;
}

function fixDefaultSueldo() {
  const val = parseFloat(state.sueldo) || 0;
  localStorage.setItem(userKey('default_sueldo'), String(val));
  renderApp();
  showToast(`Sueldo quincenal fijado en RD$ ${fmt(val)} 📌`);
}

function dismissOnboarding() {
  localStorage.setItem(userKey('hide_onboarding'), '1');
  renderApp();
}

function getFixedCategories() {
  const saved = localStorage.getItem(userKey('fixed_cats'));
  if (saved !== null) {
    try { return JSON.parse(saved) || []; } catch { return []; }
  }
  return isOwner() ? [...FIXED_CATEGORIES] : [];
}

function saveFixedCategories(list) {
  localStorage.setItem(userKey('fixed_cats'), JSON.stringify(list));
}

function getVariableCategories() {
  const fixedList = getFixedCategories();
  const seen = new Set(fixedList.map(normCol));
  const list = [];
  const baseVars = isOwner() ? VARIABLE_CATEGORIES : [];
  [...baseVars, ...customCategories].forEach(c => {
    const n = normCol(c);
    if (n && !seen.has(n)) {
      seen.add(n);
      list.push(c);
    }
  });
  return list;
}

function getAllCategories() {
  return [...getFixedCategories(), ...getVariableCategories()];
}

// Etiquetas amigables para mostrar en UI
const DISPLAY_LABELS = {
  'SUPERMERCADO': 'Supermercado',
  'Tarjeta de credito': 'Tarjeta de crédito',
};
function labelOf(cat) {
  return DISPLAY_LABELS[cat] || cat;
}

// Últimos montos (caché local — se actualiza al leer el Sheet)
const OWNER_DEFAULT_LAST_AMOUNTS = {
  "Mami":               1500,
  "Cuotas":             1605,
  "Casa":               4750,
  "Internet":           1233.28,
  "Transporte":         3600,
  "SUPERMERCADO":       2500,
  "Ahorros":            27378,
  "Tarjeta":            850,
  "Préstamo":           3243,
  "Crediclick":         1643.43,
  "Tarjeta de credito": 6002.3,
  "Dólares":            4.5,
};
let lastAmounts = {};

// ══════════════════════════════════════════════
// ESTADO
// ══════════════════════════════════════════════
const DEFAULT_SUELDO = 25523;

let state = {
  user: null,
  tokenClient: null,
  gapiReady: false,
  gisReady: false,
  sheetRows: null,   // caché en memoria de todas las filas del Sheet (sin header)
  sheetHeaders: null,
  sheetGid: null,    // sheetId numérico de la pestaña para aplicar colores
  sheetColors: null, // mapa "rowIdx:colIdx" -> 'listo' | 'pendiente'
  sheetError: null,  // último error de sincronización para mostrarlo claro en pantalla
  colMap: null,      // mapa dinámico columna -> índice basado en fila 1
  rows: [],
  sueldo: DEFAULT_SUELDO,
  notas: '',
  period: getCurrentPeriod(),
  saving: false,
};

// ══════════════════════════════════════════════
// PERIODO (sin errores de zona horaria UTC)
// ══════════════════════════════════════════════
function formatPeriod(y, mZeroBased, day) {
  const localDate = new Date(y, mZeroBased, day);
  const rawMonth = localDate.toLocaleString('es-DO', { month: 'long' });
  const monthName = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
  const lastDay = new Date(y, mZeroBased + 1, 0).getDate();
  const targetDay = day <= 15 ? 15 : lastDay;
  const label = `${targetDay} de ${monthName}, ${y}`;
  return {
    label,
    date: `${y}-${String(mZeroBased + 1).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`
  };
}

function getCurrentPeriod() {
  const now = new Date();
  return formatPeriod(now.getFullYear(), now.getMonth(), now.getDate());
}

async function shiftPeriod(dir) {
  const [y, m, d] = state.period.date.split('-').map(Number);
  const mZero = m - 1;
  let nextY = y, nextM = mZero, nextDay = d;

  if (dir === 1) {
    if (d <= 15) {
      nextDay = new Date(y, mZero + 1, 0).getDate();
    } else {
      nextM = mZero + 1;
      if (nextM > 11) { nextM = 0; nextY++; }
      nextDay = 15;
    }
  } else {
    if (d <= 15) {
      nextM = mZero - 1;
      if (nextM < 0) { nextM = 11; nextY--; }
      nextDay = new Date(nextY, nextM + 1, 0).getDate();
    } else {
      nextDay = 15;
    }
  }

  state.period = formatPeriod(nextY, nextM, nextDay);
  await loadPeriodFromSheet();
  renderApp();
}

async function goToToday() {
  state.period = getCurrentPeriod();
  await loadPeriodFromSheet();
  renderApp();
}

async function jumpToDate(dateStr) {
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 3 || parts.some(isNaN)) return;
  state.period = formatPeriod(parts[0], parts[1] - 1, parts[2]);
  await loadPeriodFromSheet();
  renderApp();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ══════════════════════════════════════════════
// GOOGLE API INIT & AUTH (sin depender de gapi.js)
// ══════════════════════════════════════════════
function gisLoaded() {
  const apiLoading = document.getElementById('api-loading');
  const btnSignin = document.getElementById('btn-signin');
  if (apiLoading) apiLoading.style.display = 'none';
  if (btnSignin) btnSignin.style.display = 'flex';

  if (!CONFIG.CLIENT_ID) { showSetup(); return; }

  try {
    state.tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.CLIENT_ID,
      scope: CONFIG.SCOPES,
      callback: (tokenResponse) => {
        if (tokenResponse.error) {
          showToast(`Error OAuth: ${tokenResponse.error}`, 'error');
          return;
        }
        saveTokenData(tokenResponse);
        onSignedIn();
      },
    });
    state.gisReady = true;
  } catch (e) {
    console.warn('GIS init fallback:', e);
  }
}

function getSavedToken() {
  const raw = localStorage.getItem('gapi_token') || sessionStorage.getItem('gapi_token');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.expires_at && Date.now() > parsed.expires_at) {
      localStorage.removeItem('gapi_token');
      sessionStorage.removeItem('gapi_token');
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getAccessToken() {
  return getSavedToken()?.access_token || '';
}

function saveTokenData(tokenObj) {
  if (!tokenObj || !tokenObj.access_token) return;
  const expiresIn = parseInt(tokenObj.expires_in, 10) || 3500;
  const data = {
    ...tokenObj,
    expires_at: tokenObj.expires_at || (Date.now() + (expiresIn - 60) * 1000),
  };
  const str = JSON.stringify(data);
  localStorage.setItem('gapi_token', str);
  sessionStorage.setItem('gapi_token', str);
}

// Captura el token si regresamos de OAuth redirect en el mismo navegador
function captureHashToken() {
  if (!window.location.hash) return;
  const params = new URLSearchParams(window.location.hash.substring(1));
  const err = params.get('error');
  if (err) {
    setTimeout(() => showToast(`Error Google: ${err}`, 'error'), 300);
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return;
  }
  const accessToken = params.get('access_token');
  if (accessToken) {
    saveTokenData({
      access_token: accessToken,
      token_type: params.get('token_type') || 'Bearer',
      expires_in: params.get('expires_in') || '3600',
    });
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}
captureHashToken();

function isMobileOrStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function startRedirectSignIn() {
  const redirectUri = window.location.origin + window.location.pathname.replace(/\/$/, '');
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', CONFIG.CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'token');
  authUrl.searchParams.set('scope', CONFIG.SCOPES + ' openid email profile');
  authUrl.searchParams.set('include_granted_scopes', 'true');
  authUrl.searchParams.set('prompt', 'select_account');
  window.location.href = authUrl.toString();
}

function reauth() {
  localStorage.removeItem('gapi_token');
  sessionStorage.removeItem('gapi_token');
  startRedirectSignIn();
}

function signIn() {
  if (!CONFIG.CLIENT_ID || !CONFIG.SHEET_ID) { showSetup(); return; }
  // Usar siempre redirección en la misma ventana (cero popups bloqueados en Brave o Android)
  startRedirectSignIn();
}

function signOut() {
  const token = getAccessToken();
  if (token && window.google?.accounts?.oauth2) {
    try { google.accounts.oauth2.revoke(token); } catch {}
  }
  localStorage.removeItem('gapi_token');
  sessionStorage.removeItem('gapi_token');
  state.user = null;
  state.rows = [];
  state.sheetRows = null;
  state.sheetHeaders = null;
  state.sheetGid = null;
  state.sheetColors = null;
  state.sheetError = null;
  state.colMap = null;
  customCategories = [];
  lastAmounts = {};
  showAuth();
}

async function onSignedIn() {
  const token = getAccessToken();
  if (!token) {
    showAuth();
    return;
  }

  try {
    showLoading(true);
    try {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resp.status === 401) {
        localStorage.removeItem('gapi_token');
        sessionStorage.removeItem('gapi_token');
        showAuth();
        return;
      }
      if (resp.ok) {
        state.user = await resp.json();
        localStorage.setItem('last_user_profile', JSON.stringify(state.user));
      }
    } catch {
      const savedProf = localStorage.getItem('last_user_profile');
      state.user = state.user || (savedProf ? JSON.parse(savedProf) : { given_name: 'Usuario' });
    }

    // Asignar Sheet y datos aislados según el usuario que inició sesión
    const sheetKey = userKey('sheet_id');
    const sheetNameKey = userKey('sheet_name');
    state.sheetRows = null;
    state.sheetHeaders = null;
    state.sheetGid = null;
    state.sheetColors = null;
    state.sheetError = null;
    state.colMap = null;
    customCategories = loadUserCustomCategories();
    const cachedLast = localStorage.getItem(userKey('last_amounts'));
    lastAmounts = cachedLast ? JSON.parse(cachedLast) : (isOwner() ? { ...OWNER_DEFAULT_LAST_AMOUNTS } : {});
    state.sueldo = getDefaultSueldo();

    if (!isOwner()) {
      let friendSheetId = localStorage.getItem(sheetKey);
      const friendSheetName = localStorage.getItem(sheetNameKey);
      if (!friendSheetId) {
        // Buscar automáticamente en su Google Drive si ya había creado su hoja antes
        const found = await findExistingAppSheetInDrive();
        if (found.id) {
          friendSheetId = found.id;
          localStorage.setItem(sheetKey, friendSheetId);
          localStorage.setItem(sheetNameKey, 'Hoja 2');
        } else {
          showChooseSheet(found.driveApiDisabled);
          return;
        }
      }
      CONFIG.SHEET_ID = friendSheetId;
      CONFIG.SHEET_NAME = friendSheetName || 'Hoja 2';
    } else {
      CONFIG.SHEET_ID = localStorage.getItem('sheet_id') || DEFAULT_CONFIG.SHEET_ID;
      CONFIG.SHEET_NAME = localStorage.getItem('sheet_name') || DEFAULT_CONFIG.SHEET_NAME;
    }

    await loadLastAmountsFromSheet();
    await loadPeriodFromSheet();

    showApp();
    renderApp();

    if (!state.sheetError) {
      const nombre = state.user?.given_name || state.user?.name || state.user?.email || 'bienvenido';
      showToast(`¡Hola, ${nombre}! ✅`);
    }
  } catch (e) {
    console.error(e);
    showToast('Error al conectar con Google Sheets', 'error');
    showAuth();
  } finally {
    showLoading(false);
  }
}

async function sheetsFetch(path, options = {}) {
  const token = getAccessToken();
  if (!token) {
    const err = new Error('No token');
    err.status = 401;
    throw err;
  }
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SHEET_ID}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.result = data;
    throw err;
  }
  return { result: data };
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — HELPERS DE COLUMNAS Y FECHAS
// ══════════════════════════════════════════════
function parseSheetDate(raw) {
  if (raw == null || raw === '') return '';
  if (!isNaN(raw)) {
    const utcDays = Math.floor(parseFloat(raw) - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  const s = String(raw).trim();
  // Soporta YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  // Soporta DD/MM/YYYY
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return s.substring(0, 10);
}

// Compara si dos fechas (YYYY-MM-DD) pertenecen a la misma quincena (ej: 2026-11-13 y 2026-11-15)
function sameQuincena(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const a = dateA.split('-').map(Number);
  const b = dateB.split('-').map(Number);
  if (a.length < 3 || b.length < 3 || a.some(isNaN) || b.some(isNaN)) return false;
  if (a[0] !== b[0] || a[1] !== b[1]) return false;
  return (a[2] <= 15) === (b[2] <= 15);
}

function normCol(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function buildColMap(headerRow) {
  const map = {};
  if (Array.isArray(headerRow) && headerRow.some(h => normCol(h) === 'fecha' || normCol(h) === 'mami')) {
    headerRow.forEach((h, idx) => {
      const n = normCol(h);
      if (n) map[n] = idx;
    });
  } else {
    SHEET_COLUMNS.forEach((h, idx) => {
      map[normCol(h)] = idx;
    });
  }
  return map;
}

function getColIdx(colName) {
  const map = state.colMap || buildColMap(null);
  const n = normCol(colName);
  if (n in map) return map[n];
  return SHEET_COLUMNS.indexOf(colName);
}

function parseNumeric(raw) {
  if (raw == null || raw === '') return NaN;
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw).replace(/[^0-9.-]/g, '');
  return cleaned ? parseFloat(cleaned) : NaN;
}

async function fetchAllSheetRows(force = false) {
  if (!force && Array.isArray(state.sheetRows)) return state.sheetRows;

  const tryRead = async (sheetName) => {
    const range = `'${sheetName.replace(/'/g, "''")}'!A1:Z`;
    return await sheetsFetch(`/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE`);
  };

  let res;
  try {
    res = await tryRead(CONFIG.SHEET_NAME);
  } catch (err) {
    // Si falla por nombre de pestaña inválido (400), buscar las pestañas reales del documento
    if (err.status === 400) {
      const meta = await sheetsFetch('?fields=sheets.properties.title');
      const titles = (meta.result.sheets || []).map(s => s.properties.title);
      if (titles.length === 0) throw err;

      // Probar cada pestaña hasta encontrar la que tiene 'Fecha' o 'Mami', o usar la última/primera
      let chosen = titles.find(t => normCol(t) === normCol(CONFIG.SHEET_NAME)) || titles[titles.length - 1];
      for (const t of titles) {
        const testRes = await tryRead(t);
        const firstRow = (testRes.result.values || [])[0] || [];
        if (firstRow.some(c => normCol(c) === 'fecha' || normCol(c) === 'mami')) {
          chosen = t;
          res = testRes;
          break;
        }
      }
      if (!res) res = await tryRead(chosen);
      CONFIG.SHEET_NAME = chosen;
      localStorage.setItem(userKey('sheet_name'), chosen);
      showToast(`Conectado a pestaña "${chosen}"`);
    } else {
      throw err;
    }
  }

  state.sheetError = null;
  const allValues = res.result.values || [];
  if (allValues.length > 0 && allValues[0].some(c => normCol(c) === 'fecha' || normCol(c) === 'mami')) {
    state.sheetHeaders = allValues[0];
    state.colMap = buildColMap(allValues[0]);
    state.sheetRows = allValues.slice(1);
    // Registrar columnas personalizadas que ya existan en la fila 1 del Sheet
    allValues[0].forEach(h => {
      const clean = String(h || '').trim();
      const n = normCol(clean);
      if (clean && !SYSTEM_COLUMNS.has(n) && !getAllCategories().some(c => normCol(c) === n)) {
        customCategories.push(clean);
      }
    });
    saveUserCustomCategories();
  } else {
    state.sheetHeaders = isOwner() ? SHEET_COLUMNS : ['Fecha', 'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'];
    state.colMap = buildColMap(null);
    state.sheetRows = allValues;
  }

  // Obtener sheetId numérico y colores de celdas para restaurar listo/pendiente
  try {
    const meta = await sheetsFetch('?fields=sheets.properties(sheetId,title)');
    const match = (meta.result.sheets || []).find(s => normCol(s.properties.title) === normCol(CONFIG.SHEET_NAME));
    if (match) state.sheetGid = match.properties.sheetId;

    const sheetEscaped = CONFIG.SHEET_NAME.replace(/'/g, "''");
    const colorRange = `'${sheetEscaped}'!A2:Z`;
    const fmtRes = await sheetsFetch(`?ranges=${encodeURIComponent(colorRange)}&fields=sheets.data.rowData.values.effectiveFormat.backgroundColor`);
    const rowData = fmtRes.result?.sheets?.[0]?.data?.[0]?.rowData || [];
    const colorsMap = {};
    rowData.forEach((r, rIdx) => {
      (r.values || []).forEach((cell, cIdx) => {
        const bg = cell?.effectiveFormat?.backgroundColor;
        if (!bg) return;
        const red = bg.red || 0, green = bg.green || 0, blue = bg.blue || 0;
        // Amarillo/ámbar = pendiente; verde = listo
        if (red > 0.88 && green > 0.8 && blue < 0.82) {
          colorsMap[`${rIdx}:${cIdx}`] = 'pendiente';
        } else if (green > 0.85 && red < 0.88 && blue < 0.92) {
          colorsMap[`${rIdx}:${cIdx}`] = 'listo';
        }
      });
    });
    state.sheetColors = colorsMap;
  } catch (colorErr) {
    console.warn('No se pudieron leer colores de celdas:', colorErr);
  }

  return state.sheetRows;
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — LEER ÚLTIMOS MONTOS
// ══════════════════════════════════════════════
async function loadLastAmountsFromSheet() {
  try {
    const rows = await fetchAllSheetRows(true);
    const cols = getAllCategories();
    rows.forEach(row => {
      cols.forEach(col => {
        const colIdx = getColIdx(col);
        if (colIdx < 0) return;
        const num = parseNumeric(row[colIdx]);
        if (!isNaN(num) && num > 0) {
          lastAmounts[col] = num;
        }
      });
    });
    localStorage.setItem(userKey('last_amounts'), JSON.stringify(lastAmounts));
  } catch (e) {
    const cached = localStorage.getItem(userKey('last_amounts'));
    if (cached) lastAmounts = JSON.parse(cached);
    console.warn('Error leyendo últimos montos:', e);
    if (e.status === 401) {
      reauth();
    } else {
      const msg = e?.result?.error?.message || e.message || 'No se pudo leer el Google Sheet';
      state.sheetError = `(${e.status || 'Error'}) ${msg}`;
      showToast(state.sheetError, 'error');
    }
  }
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — LEER PERIODO ACTUAL
// ══════════════════════════════════════════════
async function loadPeriodFromSheet(forceRefresh = false) {
  try {
    if (forceRefresh) showLoading(true);
    const rows = await fetchAllSheetRows(forceRefresh);
    const targetDate = state.period.date;

    state.rows = [];
    state.notas = '';
    state.sueldo = getDefaultSueldo();

    rows.forEach((row, ri) => {
      const rowDate = parseSheetDate(row[0]);
      if (sameQuincena(rowDate, targetDate)) {
        getAllCategories().forEach(col => {
          const colIdx = getColIdx(col);
          const val = colIdx >= 0 ? parseNumeric(row[colIdx]) : NaN;
          if (!isNaN(val) && val > 0) {
            const colorStatus = state.sheetColors?.[`${ri}:${colIdx}`] || 'listo';
            state.rows.push({ categoria: col, monto: val, estado: colorStatus, sheetRow: ri + 2 });
          }
        });
        const notaIdx = getColIdx('Notas');
        if (notaIdx >= 0 && row[notaIdx]) state.notas = row[notaIdx];
        const sueldoIdx = getColIdx('Sueldo Quincenal');
        const sueldoVal = sueldoIdx >= 0 ? parseNumeric(row[sueldoIdx]) : NaN;
        if (!isNaN(sueldoVal) && sueldoVal > 0) state.sueldo = sueldoVal;
      }
    });
  } catch (e) {
    console.error('Error en loadPeriodFromSheet:', e);
    if (e.status === 401) {
      showToast('Sesión expirada — reconectando…', 'error');
      reauth();
    } else {
      const msg = e?.result?.error?.message || 'Error al leer la hoja';
      showToast(msg, 'error');
    }
  } finally {
    showLoading(false);
  }
}

// ══════════════════════════════════════════════
// GOOGLE SHEETS — GUARDAR
// ══════════════════════════════════════════════
async function saveToSheet() {
  if (state.saving) return;
  if (!CONFIG.SHEET_ID) { showToast('Configura el ID de tu hoja primero', 'error'); return; }

  // Validar que todas las filas tengan estado obligatorio ('listo' o 'pendiente')
  const missingStatus = state.rows.some(r => r.estado !== 'listo' && r.estado !== 'pendiente');
  if (missingStatus) {
    showToast('Selecciona Listo o Pendiente en todos los pagos', 'error');
    return;
  }

  state.saving = true;
  renderApp();
  showLoading(true);

  try {
    const sheetEscaped = CONFIG.SHEET_NAME.replace(/'/g, "''");

    // 1. Verificar si hay categorías nuevas que aún no tienen columna en la fila 1 del Sheet
    if (!state.colMap) await fetchAllSheetRows(true);
    for (const r of state.rows) {
      if (r.categoria) await ensureColumnInSheet(r.categoria);
    }

    const headers = [...(state.sheetHeaders || SHEET_COLUMNS)];
    const colCount = Math.max(headers.length, Object.keys(state.colMap || {}).length);
    // Usar null por defecto para no sobrescribir fórmulas en columnas de sistema (ej: Conversion a pesos)
    const rowData = new Array(colCount).fill(null);
    rowData[0] = state.period.date;

    // Inicializar columnas editables en '' para limpiar las que se eliminaron de esta quincena
    const allCats = getAllCategories();
    allCats.forEach(cat => {
      const idx = getColIdx(cat);
      if (idx >= 0) rowData[idx] = '';
    });

    const cellStatuses = {}; // colIdx -> 'listo' | 'pendiente'
    state.rows.forEach(r => {
      const colIdx = getColIdx(r.categoria);
      const val = parseFloat(r.monto);
      if (colIdx >= 0 && !isNaN(val) && val > 0) {
        rowData[colIdx] = (parseFloat(rowData[colIdx]) || 0) + val;
        cellStatuses[colIdx] = r.estado === 'pendiente' ? 'pendiente' : 'listo';
      }
    });

    const total = calcTotal();
    const totalIdx = getColIdx('Total Gastos');
    const sueldoIdx = getColIdx('Sueldo Quincenal');
    const restIdx = getColIdx('Restante');
    const notasIdx = getColIdx('Notas');
    if (totalIdx >= 0) rowData[totalIdx] = total;
    if (sueldoIdx >= 0) rowData[sueldoIdx] = state.sueldo;
    if (restIdx >= 0) rowData[restIdx] = state.sueldo - total;
    if (notasIdx >= 0) rowData[notasIdx] = state.notas;

    const colARange = `'${sheetEscaped}'!A:A`;
    const readRes = await sheetsFetch(`/values/${encodeURIComponent(colARange)}?valueRenderOption=UNFORMATTED_VALUE`);
    const colA = (readRes.result.values || []).map(r => r[0] || '');
    let targetRow = -1;
    colA.forEach((val, i) => {
      if (i === 0) return;
      if (sameQuincena(parseSheetDate(val), state.period.date)) targetRow = i + 1;
    });

    if (targetRow > 0) {
      const updateRange = `'${sheetEscaped}'!A${targetRow}`;
      await sheetsFetch(`/values/${encodeURIComponent(updateRange)}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        body: JSON.stringify({ values: [rowData] }),
      });
    } else {
      const appendRes = await sheetsFetch(`/values/${encodeURIComponent(colARange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
        method: 'POST',
        body: JSON.stringify({ values: [rowData.map(v => v === null ? '' : v)] }),
      });
      const updatedRange = appendRes.result?.updates?.updatedRange || '';
      const rowMatch = updatedRange.match(/![A-Z]+(\d+)/);
      if (rowMatch) targetRow = parseInt(rowMatch[1], 10);
    }

    // 2. Copiar formato de la fila anterior si es nueva, aplicar verde/amarillo y limpiar color de celdas borradas
    if (targetRow > 0 && state.sheetGid != null) {
      const requests = [];
      if (targetRow > 2) {
        requests.push({
          copyPaste: {
            source: {
              sheetId: state.sheetGid,
              startRowIndex: targetRow - 2,
              endRowIndex: targetRow - 1,
              startColumnIndex: 0,
              endColumnIndex: colCount,
            },
            destination: {
              sheetId: state.sheetGid,
              startRowIndex: targetRow - 1,
              endRowIndex: targetRow,
              startColumnIndex: 0,
              endColumnIndex: colCount,
            },
            pasteType: 'PASTE_FORMAT',
          },
        });
      }
      allCats.forEach(cat => {
        const cIdx = getColIdx(cat);
        if (cIdx < 0) return;
        const status = cellStatuses[cIdx];
        const cellFmt = status
          ? { backgroundColor: status === 'listo' ? { red: 0.82, green: 0.96, blue: 0.87 } : { red: 1.0, green: 0.94, blue: 0.76 } }
          : {};
        requests.push({
          repeatCell: {
            range: {
              sheetId: state.sheetGid,
              startRowIndex: targetRow - 1,
              endRowIndex: targetRow,
              startColumnIndex: cIdx,
              endColumnIndex: cIdx + 1,
            },
            cell: { userEnteredFormat: cellFmt },
            fields: 'userEnteredFormat.backgroundColor',
          },
        });
      });
      if (requests.length > 0) {
        await sheetsFetch(':batchUpdate', {
          method: 'POST',
          body: JSON.stringify({ requests }),
        });
      }
    }

    showToast('✅ Guardado con colores en Sheet');
    await loadLastAmountsFromSheet();
  } catch (e) {
    console.error(e);
    if (e.status === 401) {
      reauth();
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
// MANEJO DE FILAS Y PAGOS FIJOS
// ══════════════════════════════════════════════
function addRow(cat, defaultStatus = 'pendiente') {
  const allCats = getAllCategories();
  if (!cat && allCats.length === 0) {
    addCustomCategory();
    return;
  }
  const categoria = cat || allCats[0];
  const monto = lastAmounts[categoria] != null ? lastAmounts[categoria] : '';
  const estado = defaultStatus === 'listo' ? 'listo' : 'pendiente';
  state.rows.push({ categoria, monto, estado });
  renderApp();
  setTimeout(() => {
    document.getElementById('rows-list')?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 80);
}

async function ensureColumnInSheet(colName) {
  if (!getAccessToken()) return;
  if (!state.colMap) await fetchAllSheetRows(true);
  const n = normCol(colName);
  if (!n || (n in state.colMap)) return;

  const sheetEscaped = CONFIG.SHEET_NAME.replace(/'/g, "''");
  const headers = [...(state.sheetHeaders || SHEET_COLUMNS)];

  // Insertar antes de "Total Gastos" para mantener Total/Sueldo/Restante/Notas al final
  const totalIdx = headers.findIndex(h => normCol(h) === 'total gastos');
  const insertIdx = totalIdx >= 0 ? totalIdx : headers.length;

  if (totalIdx >= 0 && state.sheetGid != null) {
    await sheetsFetch(':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        requests: [{
          insertDimension: {
            range: {
              sheetId: state.sheetGid,
              dimension: 'COLUMNS',
              startIndex: insertIdx,
              endIndex: insertIdx + 1,
            },
            inheritFromBefore: true,
          },
        }],
      }),
    });
  }

  headers.splice(insertIdx, 0, colName);
  state.sheetHeaders = headers;
  state.colMap = buildColMap(headers);

  // Mantener alineadas las filas y colores en memoria con la nueva columna insertada
  if (Array.isArray(state.sheetRows)) {
    state.sheetRows.forEach(row => {
      if (row.length > insertIdx) row.splice(insertIdx, 0, '');
    });
  }
  if (state.sheetColors) {
    const shifted = {};
    Object.entries(state.sheetColors).forEach(([k, v]) => {
      const [rStr, cStr] = k.split(':');
      const cIdx = parseInt(cStr, 10);
      shifted[`${rStr}:${cIdx >= insertIdx ? cIdx + 1 : cIdx}`] = v;
    });
    state.sheetColors = shifted;
  }

  const headerRange = `'${sheetEscaped}'!A1`;
  await sheetsFetch(`/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`, {
    method: 'PUT',
    body: JSON.stringify({ values: [headers] }),
  });
}

async function addCustomCategory(targetRowIdx = null) {
  const raw = prompt('Nombre del nuevo campo / persona (se creará una columna en tu Sheet):');
  if (!raw || !raw.trim()) {
    if (targetRowIdx !== null) renderApp();
    return;
  }
  const name = raw.trim();
  if (!getAllCategories().some(c => normCol(c) === normCol(name))) {
    customCategories.push(name);
    saveUserCustomCategories();
  }
  if (targetRowIdx !== null && state.rows[targetRowIdx]) {
    state.rows[targetRowIdx].categoria = name;
    state.rows[targetRowIdx].monto = lastAmounts[name] != null ? lastAmounts[name] : '';
    renderApp();
  } else {
    addRow(name, 'pendiente');
  }

  try {
    await ensureColumnInSheet(name);
    showToast(`Columna "${name}" creada en Google Sheet ✅`);
  } catch (e) {
    console.warn('No se pudo crear columna aún:', e);
    showToast(`Campo "${name}" agregado (se creará al guardar)`);
  }
}

function payFixed(cat) {
  const existingIdx = state.rows.findIndex(r => r.categoria === cat);
  if (existingIdx >= 0) {
    state.rows[existingIdx].estado = 'listo';
    if (!state.rows[existingIdx].monto && lastAmounts[cat]) {
      state.rows[existingIdx].monto = lastAmounts[cat];
    }
    renderApp();
  } else {
    addRow(cat, 'listo');
  }
  showToast(`${labelOf(cat)} agregado como listo ✓`);
}

function removeRow(i) {
  state.rows.splice(i, 1);
  renderApp();
}

function updateRowField(i, field, value) {
  if (field === 'categoria') {
    if (value === '__nueva__') {
      addCustomCategory(i);
      return;
    }
    const oldCat = state.rows[i].categoria;
    const oldLast = lastAmounts[oldCat];
    const curVal = parseFloat(state.rows[i].monto);
    state.rows[i].categoria = value;
    // Si estaba vacío o tenía el último monto de la categoría anterior, actualizar al de la nueva
    if (!state.rows[i].monto || curVal === 0 || (oldLast != null && curVal === oldLast)) {
      state.rows[i].monto = lastAmounts[value] != null ? lastAmounts[value] : '';
    }
  } else {
    state.rows[i][field] = value;
  }
  renderApp();
}

function onMontoInput(i, value) {
  state.rows[i].monto = value;
  updateSummaryUI();
}

function onSueldoInput(value) {
  state.sueldo = parseFloat(value) || 0;
  updateSummaryUI();
}

function applyLast(i) {
  const cat = state.rows[i].categoria;
  if (lastAmounts[cat]) { state.rows[i].monto = lastAmounts[cat]; renderApp(); }
}

function setStatus(i, status) {
  // Obligatorio: solo alterna entre 'listo' y 'pendiente' (nunca vacío)
  state.rows[i].estado = status === 'listo' ? 'listo' : 'pendiente';
  renderApp();
}

function applyAllLasts() {
  if (state.rows.length === 0) {
    const fixedCats = getFixedCategories();
    if (fixedCats.length === 0) {
      showToast('Primero configura tus pagos fijos 📌');
      openFixedModal();
      return;
    }
    // Si la quincena está vacía, cargar los pagos fijos con su último monto
    fixedCats.forEach(cat => {
      state.rows.push({
        categoria: cat,
        monto: lastAmounts[cat] != null ? lastAmounts[cat] : '',
        estado: 'pendiente',
      });
    });
    renderApp();
    showToast('Pagos fijos cargados con su último monto ↩');
    return;
  }

  let updated = 0;
  state.rows.forEach((r, i) => {
    if (lastAmounts[r.categoria] != null) {
      state.rows[i].monto = lastAmounts[r.categoria];
      updated++;
    }
  });
  renderApp();
  showToast(updated > 0 ? `Últimos montos aplicados (${updated}) ↩` : 'No hay últimos montos para estas categorías');
}

function calcTotal() {
  return state.rows.reduce((s, r) => {
    if (r.categoria === 'Dólares') return s;
    return s + (parseFloat(r.monto) || 0);
  }, 0);
}

function updateSummaryUI() {
  const total = calcTotal();
  const rest = state.sueldo - total;
  const pct = state.sueldo > 0 ? Math.min(100, (total / state.sueldo) * 100) : 0;

  const restEl = document.getElementById('summary-restante');
  const totalEl = document.getElementById('summary-total');
  const fillEl = document.getElementById('summary-fill');
  const pctEl = document.getElementById('summary-pct');

  if (restEl) {
    restEl.textContent = `RD$ ${fmt(rest)}`;
    restEl.className = `hero-val ${rest >= 0 ? 'val-green' : 'val-red'}`;
  }
  if (totalEl) totalEl.textContent = `RD$ ${fmt(total)}`;
  if (fillEl) {
    fillEl.style.width = `${pct}%`;
    fillEl.className = `progress-fill ${rest < 0 ? 'over' : ''}`;
  }
  if (pctEl) pctEl.textContent = `${Math.round(pct)}% usado`;
}

// ══════════════════════════════════════════════
// RENDER PRINCIPAL
// ══════════════════════════════════════════════
function renderApp() {
  const app = document.getElementById('app-screen');
  if (!app || app.classList.contains('hidden')) return;

  const total = calcTotal();
  const rest = state.sueldo - total;
  const pct = state.sueldo > 0 ? Math.min(100, (total / state.sueldo) * 100) : 0;
  const isCurrentPeriod = state.period.date === getCurrentPeriod().date;

  const fixedCats = getFixedCategories();
  // Calcular estado de los pagos fijos
  const fixedStatus = fixedCats.map(cat => {
    const row = state.rows.find(r => r.categoria === cat);
    const isDone = Boolean(row && row.estado === 'listo' && parseFloat(row.monto) > 0);
    return { cat, row, isDone, last: lastAmounts[cat] };
  });
  const pendingCount = fixedStatus.filter(f => !f.isDone).length;
  const doneCount = fixedStatus.length - pendingCount;

  const fixedHTML = fixedStatus.map(f => `
    <div class="fixed-card ${f.isDone ? 'is-done' : 'is-pending'}">
      <div class="fixed-info">
        <div class="fixed-name">${escapeHTML(labelOf(f.cat))}</div>
        <div class="fixed-last">Último: ${f.last != null ? `RD$ ${fmt(f.last)}` : '—'}</div>
      </div>
      ${f.isDone
        ? `<span class="fixed-done-tag">✓ Listo</span>`
        : `<button class="btn-pay-fixed" onclick="payFixed('${jsArg(f.cat)}')">+ Pagar</button>`
      }
    </div>
  `).join('');

  const varCats = getVariableCategories();
  const rowsHTML = state.rows.map((r, i) => {
    const last = lastAmounts[r.categoria];
    const isFixed = fixedCats.includes(r.categoria);
    const curEstado = r.estado === 'listo' ? 'listo' : 'pendiente';
    return `
    <div class="expense-row ${curEstado === 'listo' ? 'is-listo' : ''}">
      <div class="row-main">
        <div>
          <select onchange="updateRowField(${i},'categoria',this.value)">
            ${fixedCats.length > 0 ? `<optgroup label="Pagos fijos">
              ${fixedCats.map(c => `<option value="${escapeHTML(c)}" ${c === r.categoria ? 'selected' : ''}>${escapeHTML(labelOf(c))}</option>`).join('')}
            </optgroup>` : ''}
            <optgroup label="Variables / Personalizados">
              ${varCats.map(c => `<option value="${escapeHTML(c)}" ${c === r.categoria ? 'selected' : ''}>${escapeHTML(labelOf(c))}</option>`).join('')}
            </optgroup>
            <option value="__nueva__">+ Nuevo campo / columna…</option>
          </select>
        </div>
        <div>
          <input type="number" step="0.01" value="${r.monto}" placeholder="${last ? fmt(last) : '0.00'}"
            oninput="onMontoInput(${i}, this.value)" />
          ${last != null ? `<div class="last-hint" onclick="applyLast(${i})">↩ Último: ${fmt(last)}</div>` : ''}
        </div>
        <button class="btn-delete" title="Eliminar" onclick="removeRow(${i})">×</button>
      </div>
      <div class="row-footer">
        <span class="row-tag">${isFixed ? '📌 Fijo' : '🔀 Variable'}</span>
        <div class="row-status">
          <button class="status-pill ${curEstado === 'listo' ? 'active-listo' : ''}" onclick="setStatus(${i},'listo')">✓ Listo</button>
          <button class="status-pill ${curEstado === 'pendiente' ? 'active-pendiente' : ''}" onclick="setStatus(${i},'pendiente')">⏳ Pendiente</button>
        </div>
      </div>
    </div>`;
  }).join('');

  const quickVarHTML = varCats.map(c => `
    <button class="quick-btn" onclick="addRow('${jsArg(c)}')">
      <span class="qcat">${escapeHTML(labelOf(c))}</span>
      <span class="qamt">${lastAmounts[c] != null ? `${c === 'Dólares' ? 'USD' : 'RD$'} ${fmt(lastAmounts[c])}` : 'Sin monto previo'}</span>
    </button>`).join('') + `
    <button class="quick-btn" style="border-style:dashed;border-color:var(--primary)" onclick="addCustomCategory()">
      <span class="qcat" style="color:#a5b4fc">+ Nuevo campo</span>
      <span class="qamt">Crea columna en Sheet</span>
    </button>`;

  // Tabla 1: Detalle de lo agregado en la quincena actual
  const detailTableRows = state.rows.map(r => {
    const amt = parseFloat(r.monto) || 0;
    const last = lastAmounts[r.categoria];
    let diffHTML = '<span class="diff-eq">—</span>';
    if (last != null && amt > 0) {
      const diff = amt - last;
      if (Math.abs(diff) < 0.01) diffHTML = '<span class="diff-eq">= igual</span>';
      else if (diff > 0) diffHTML = `<span class="diff-up">+${fmt(diff)}</span>`;
      else diffHTML = `<span class="diff-down">${fmt(diff)}</span>`;
    }
    return `
      <tr>
        <td><strong>${labelOf(r.categoria)}</strong></td>
        <td class="text-right">${r.categoria === 'Dólares' ? 'USD' : 'RD$'} ${fmt(amt)}</td>
        <td class="text-right">${diffHTML}</td>
      </tr>
    `;
  }).join('');

  // Tabla 2: Histórico de quincenas guardadas en el Sheet (últimas 10, más reciente arriba)
  const historyEntries = [];
  if (Array.isArray(state.sheetRows)) {
    state.sheetRows.forEach(row => {
      const dStr = parseSheetDate(row[0]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return;
      const items = [];
      let rowSum = 0;
      getAllCategories().forEach(col => {
        const idx = getColIdx(col);
        const val = idx >= 0 ? parseNumeric(row[idx]) : NaN;
        if (!isNaN(val) && val > 0) {
          items.push({ cat: col, val });
          if (col !== 'Dólares') rowSum += val;
        }
      });
      if (items.length > 0) {
        historyEntries.push({ date: dStr, items, total: rowSum });
      }
    });
  }
  const recentHistory = historyEntries.slice(-10);
  const historyRowsHTML = recentHistory.map(h => {
    const isActive = sameQuincena(h.date, state.period.date);
    const chips = h.items.map(it =>
      `<span class="chip-mini">${labelOf(it.cat)}: ${fmt(it.val)}</span>`
    ).join('');
    return `
      <tr class="clickable ${isActive ? 'active-period' : ''}" onclick="jumpToDate('${h.date}')">
        <td style="white-space:nowrap"><strong>${h.date}</strong></td>
        <td>${chips}</td>
        <td class="text-right" style="white-space:nowrap"><strong>RD$ ${fmt(h.total)}</strong></td>
      </tr>
    `;
  }).join('');

  const hasFixedSueldo = localStorage.getItem(userKey('default_sueldo')) !== null || (isOwner() && state.sueldo > 0);
  const hasFixedCats = fixedStatus.length > 0;
  const hasAnySavedRow = Array.isArray(state.sheetRows) && state.sheetRows.length > 0;
  const hideOnboarding = localStorage.getItem(userKey('hide_onboarding')) === '1';
  const showOnboarding = !hideOnboarding && (!hasFixedSueldo || !hasFixedCats) && !hasAnySavedRow;

  app.innerHTML = `
    ${state.sheetError ? `
      <div style="background:var(--danger-soft);border:1px solid rgba(239,68,68,0.4);color:#fca5a5;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px">
        <span>⚠️ <strong>Error de sincronización:</strong> ${escapeHTML(state.sheetError)}</span>
        <button class="btn-secondary" style="padding:4px 10px;font-size:11px" onclick="onSignedIn()">🔄 Reintentar</button>
      </div>
    ` : ''}
    ${showOnboarding ? `
      <div class="onboarding-card">
        <div class="onboarding-head">
          <h3>👋 Primeros pasos</h3>
          <button type="button" onclick="dismissOnboarding()" style="background:none;border:none;color:var(--muted);font-size:11px;cursor:pointer">Ocultar ✕</button>
        </div>
        <div class="onboarding-steps">
          <div class="onboarding-step ${hasFixedSueldo ? 'done' : ''}">
            <span>${hasFixedSueldo ? '✅' : '1.'} Escribe tu sueldo abajo y toca <strong>📌 Fijar</strong></span>
          </div>
          <div class="onboarding-step ${hasFixedCats ? 'done' : ''}">
            <span>${hasFixedCats ? '✅' : '2.'} Configura tus pagos fijos</span>
            ${!hasFixedCats ? `<button type="button" class="btn-pay-fixed" onclick="openFixedModal()">+ Configurar</button>` : ''}
          </div>
          <div class="onboarding-step">
            <span>3. Agrega tus pagos, marca <strong>Listo/Pendiente</strong> y toca <strong>💾 Guardar</strong></span>
          </div>
        </div>
      </div>
    ` : ''}
    <!-- Selector de quincena -->
    <div id="period-bar">
      <button class="btn-period" onclick="shiftPeriod(-1)" title="Quincena anterior">◀</button>
      <div class="period-center">
        <span id="period-label">${state.period.label}</span>
        ${!isCurrentPeriod ? `<button class="btn-today" onclick="goToToday()">Hoy</button>` : ''}
      </div>
      <button class="btn-period" onclick="shiftPeriod(1)" title="Quincena siguiente">▶</button>
    </div>

    <!-- Resumen financiero -->
    <div id="summary-card">
      <div class="summary-hero">
        <div>
          <div class="hero-label">Restante disponible</div>
          <div id="summary-restante" class="hero-val ${rest >= 0 ? 'val-green' : 'val-red'}">RD$ ${fmt(rest)}</div>
        </div>
        <div style="text-align:right">
          <span class="badge-count ${pendingCount === 0 ? 'done' : 'pending'}">
            ${pendingCount === 0 ? '✓ Fijos completos' : `${pendingCount} fijos pendientes`}
          </span>
        </div>
      </div>

      <div class="summary-grid">
        <div class="summary-stat">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
            <span class="stat-label">Sueldo quincenal</span>
            <button type="button" onclick="fixDefaultSueldo()" title="Fijar este monto como sueldo por defecto" style="background:var(--primary-soft);border:1px solid rgba(99,102,241,0.3);color:#a5b4fc;font-size:10px;font-weight:600;padding:2px 6px;border-radius:6px;cursor:pointer;white-space:nowrap;flex-shrink:0">📌 Fijar</button>
          </div>
          <input class="sueldo-input" type="number" value="${state.sueldo}" oninput="onSueldoInput(this.value)" />
        </div>
        <div class="summary-stat">
          <span class="stat-label">Total pagos</span>
          <span id="summary-total" class="stat-val val-white">RD$ ${fmt(total)}</span>
        </div>
      </div>

      <div class="progress-bar">
        <div id="summary-fill" class="progress-fill ${rest < 0 ? 'over' : ''}" style="width:${pct}%"></div>
      </div>
      <div class="progress-labels">
        <span>RD$ 0</span>
        <span id="summary-pct">${Math.round(pct)}% usado</span>
        <span>RD$ ${fmt(state.sueldo)}</span>
      </div>
    </div>

    <!-- Listado de Pagos Fijos Pendientes -->
    <div class="section-header">
      <div class="section-title">📌 Pagos fijos pendientes</div>
      <div style="display:flex;align-items:center;gap:6px">
        ${fixedStatus.length > 0 ? `<span class="badge-count ${pendingCount === 0 ? 'done' : 'pending'}">${doneCount}/${fixedStatus.length} listos</span>` : ''}
        <button type="button" onclick="openFixedModal()" style="background:var(--primary-soft);border:1px solid rgba(99,102,241,0.35);color:#a5b4fc;font-size:11px;font-weight:600;padding:3px 9px;border-radius:99px;cursor:pointer">
          ${fixedStatus.length > 0 ? '⚙️ Editar fijos' : '+ Poner pagos fijos'}
        </button>
      </div>
    </div>
    ${fixedStatus.length > 0
      ? `<div id="fixed-list">${fixedHTML}</div>`
      : `<div style="text-align:center;color:var(--muted);padding:16px 12px;font-size:12px;background:var(--surface);border:1px dashed var(--border);border-radius:14px;margin-bottom:14px;">
           No tienes pagos fijos configurados todavía.
           <div style="margin-top:8px">
             <button class="btn-primary" style="display:inline-flex;width:auto;padding:7px 14px;font-size:12px" onclick="openFixedModal()">📌 Poner pagos fijos</button>
           </div>
         </div>`
    }

    <!-- Pagos recurrentes de la quincena -->
    <div class="section-header">
      <div class="section-title">💳 Pagos recurrentes</div>
      <span class="badge-count">${state.rows.length} ítems</span>
    </div>
    <div id="rows-list">
      ${rowsHTML || '<div style="text-align:center;color:var(--muted);padding:24px 12px;font-size:13px;background:var(--surface);border:1px dashed var(--border);border-radius:14px;">No hay pagos agregados en esta quincena.<br>Toca <strong>+ Pagar</strong> arriba en tus pagos fijos o <strong>+ Agregar</strong> abajo.</div>'}
    </div>

    <!-- Otros pagos variables -->
    <div id="quick-add">
      <div class="section-title" style="margin:0">🔀 Otros pagos (Variables)</div>
      <div id="quick-grid">${quickVarHTML}</div>
    </div>

    <!-- Notas -->
    <div class="section-header">
      <div class="section-title">📝 Notas</div>
    </div>
    <textarea id="notes-area" rows="2" placeholder="Ej: Tarjeta incluye 15 USD…"
      oninput="state.notas=this.value">${state.notas}</textarea>

    <!-- Tablita de lo agregado en esta quincena -->
    <div class="section-header">
      <div class="section-title">📋 Resumen de esta quincena</div>
      <span class="badge-count">${state.period.label}</span>
    </div>
    <div class="history-card">
      <div class="history-scroll">
        <table class="history-table">
          <thead>
            <tr>
              <th>Concepto</th>
              <th class="text-right">Monto</th>
              <th class="text-right">vs Último</th>
            </tr>
          </thead>
          <tbody>
            ${detailTableRows || '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:16px">No hay pagos registrados en esta quincena.</td></tr>'}
          </tbody>
          ${state.rows.length > 0 ? `
          <tfoot>
            <tr>
              <td>Total</td>
              <td class="text-right">RD$ ${fmt(total)}</td>
              <td class="text-right ${rest >= 0 ? 'val-green' : 'val-red'}">Rest: ${fmt(rest)}</td>
            </tr>
          </tfoot>` : ''}
        </table>
      </div>
    </div>

    <!-- Tablita histórica de quincenas anteriores -->
    <div class="section-header">
      <div class="section-title">📅 Histórico de quincenas</div>
      <span class="badge-count">${recentHistory.length} recientes</span>
    </div>
    <div class="history-card">
      <div class="history-scroll">
        <table class="history-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Qué se agregó</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            ${historyRowsHTML || '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:16px">Sin histórico disponible aún.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Barra inferior fija -->
    <div id="bottom-bar">
      <div class="bottom-inner">
        <button class="btn-primary" onclick="addRow()">+ Agregar</button>
        <button class="btn-secondary" onclick="applyAllLasts()" title="Rellenar con los últimos montos">↩ Últimos</button>
        <button class="btn-primary btn-save" onclick="saveToSheet()" ${state.saving ? 'disabled' : ''}>
          ${state.saving ? '⏳ Guardando…' : '💾 Guardar'}
        </button>
      </div>
    </div>
  `;
}

// ══════════════════════════════════════════════
// SCREENS
// ══════════════════════════════════════════════
function showAuth() {
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('choose-sheet-screen')?.classList.add('hidden');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('user-info').classList.add('hidden');
  document.getElementById('creator-footer')?.classList.remove('with-bottom-bar');
}

function showSetup() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('setup-screen').classList.remove('hidden');
  document.getElementById('choose-sheet-screen')?.classList.add('hidden');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('creator-footer')?.classList.remove('with-bottom-bar');
  const sidEl = document.getElementById('input-sheet-id');
  const snameEl = document.getElementById('input-sheet-name');
  const cidEl = document.getElementById('input-client-id');
  if (sidEl && !sidEl.value) sidEl.value = CONFIG.SHEET_ID || '';
  if (snameEl && !snameEl.value) snameEl.value = CONFIG.SHEET_NAME || 'Hoja 2';
  if (cidEl && !cidEl.value) cidEl.value = CONFIG.CLIENT_ID || '';
}

function showChooseSheet(driveApiDisabled = false) {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('choose-sheet-screen')?.classList.remove('hidden');
  document.getElementById('creator-footer')?.classList.remove('with-bottom-bar');
  const label = document.getElementById('choose-sheet-user');
  if (label) {
    const emailTxt = state.user?.email ? `Sesión iniciada como ${state.user.email}` : 'Sesión iniciada';
    label.innerHTML = driveApiDisabled
      ? `${escapeHTML(emailTxt)}<br><span style="color:var(--warning)">💡 Tip: para detectar tu hoja automáticamente en otros dispositivos, activa "Google Drive API" en Google Cloud Console.</span>`
      : escapeHTML(emailTxt);
  }
}

function showApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('choose-sheet-screen')?.classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('creator-footer')?.classList.add('with-bottom-bar');
  if (state.user) {
    document.getElementById('user-info').classList.remove('hidden');
    const avatar = document.getElementById('user-avatar');
    if (avatar && state.user.picture) {
      avatar.src = state.user.picture;
      avatar.style.display = 'block';
    }
    const nameEl = document.getElementById('user-name');
    if (nameEl) nameEl.textContent = state.user.given_name || state.user.name || '';
  }
}

// ══════════════════════════════════════════════
// VISOR EN PÁGINA DE LA HOJA DE CÁLCULO
// ══════════════════════════════════════════════
async function openSheetModal() {
  const modal = document.getElementById('sheet-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  const badge = document.getElementById('sheet-tab-badge');
  if (badge) badge.textContent = CONFIG.SHEET_NAME;
  if (!Array.isArray(state.sheetRows)) {
    await refreshSheetModal();
  } else {
    renderSheetModalTable();
  }
}

function closeSheetModal() {
  document.getElementById('sheet-modal')?.classList.add('hidden');
}

async function refreshSheetModal() {
  try {
    showLoading(true);
    await fetchAllSheetRows(true);
    renderSheetModalTable();
    showToast('Hoja actualizada ✅');
  } catch (e) {
    showToast(e?.result?.error?.message || 'Error al actualizar la hoja', 'error');
  } finally {
    showLoading(false);
  }
}

function renderSheetModalTable() {
  const body = document.getElementById('sheet-modal-body');
  if (!body) return;

  const headers = state.sheetHeaders || SHEET_COLUMNS;
  const rows = state.sheetRows || [];
  const q = (document.getElementById('sheet-search')?.value || '').trim().toLowerCase();

  // Mostrar de más reciente a más antigua para revisar fácil
  // Mantener el mismo orden cronológico que tiene la hoja de cálculo
  const indexed = rows.map((r, i) => ({ row: r, rIdx: i }));
  const filtered = q
    ? indexed.filter(({ row }) => {
        const dStr = parseSheetDate(row[0]);
        return dStr.includes(q) || row.some(c => String(c ?? '').toLowerCase().includes(q));
      })
    : indexed;

  if (filtered.length === 0) {
    body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:32px;font-size:13px">No hay filas que coincidan con el filtro.</div>';
    return;
  }

  const ths = `<th class="sticky-col">Fecha</th>` + headers.slice(1).map((h, idx) => {
    const cIdx = idx + 1;
    const label = escapeHTML(h || `Col ${cIdx + 1}`);
    return `<th><div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><span>${label}</span><button onclick="event.stopPropagation();deleteSheetColumn(${cIdx})" title="Eliminar columna" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:13px;line-height:1;padding:0 2px">×</button></div></th>`;
  }).join('');

  const trs = filtered.map(({ row, rIdx }) => {
    const dStr = parseSheetDate(row[0]);
    const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(dStr);
    const isActive = hasDate && sameQuincena(dStr, state.period.date);

    const firstCell = `<td class="sticky-col">${escapeHTML(hasDate ? dStr : (row[0] ?? ''))}</td>`;
    const otherCells = headers.slice(1).map((_, idx) => {
      const cIdx = idx + 1;
      const val = row[cIdx];
      const st = state.sheetColors?.[`${rIdx}:${cIdx}`];
      const bgStyle = st === 'listo'
        ? 'background:rgba(16,185,129,0.16);'
        : st === 'pendiente'
          ? 'background:rgba(245,158,11,0.18);'
          : '';
      if (val == null || val === '') return `<td style="color:var(--muted);${bgStyle}">—</td>`;
      if (typeof val === 'number') return `<td class="text-right" style="${bgStyle}">${fmt(val)}</td>`;
      return `<td style="${bgStyle}">${escapeHTML(String(val))}</td>`;
    }).join('');

    const onclick = hasDate ? `onclick="jumpToDate('${dStr}');closeSheetModal()"` : '';
    return `<tr class="${hasDate ? 'clickable' : ''} ${isActive ? 'active-period' : ''}" ${onclick}>${firstCell}${otherCells}</tr>`;
  }).join('');

  body.innerHTML = `
    <table class="sheet-grid-table">
      <thead><tr>${ths}</tr></thead>
      <tbody>${trs}</tbody>
    </table>
  `;
}

// ══════════════════════════════════════════════
// MENÚ GESTIONAR COLUMNAS (AGREGAR / RENOMBRAR / ELIMINAR)
// ══════════════════════════════════════════════
async function syncAll() {
  if (!getAccessToken()) { signIn(); return; }
  try {
    showLoading(true);
    state.sheetRows = null;
    await loadLastAmountsFromSheet();
    await loadPeriodFromSheet();
    renderApp();
    if (!document.getElementById('sheet-modal')?.classList.contains('hidden')) {
      renderSheetModalTable();
    }
    if (!document.getElementById('cols-modal')?.classList.contains('hidden')) {
      renderColumnsModal();
    }
    if (!state.sheetError) {
      showToast('Todo sincronizado con Google Sheets ✅');
    }
  } catch (e) {
    console.error(e);
    showToast('Error al sincronizar', 'error');
  } finally {
    showLoading(false);
  }
}

async function openColumnsModal() {
  const modal = document.getElementById('cols-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  if (!state.sheetHeaders) {
    try {
      showLoading(true);
      await fetchAllSheetRows(true);
    } finally {
      showLoading(false);
    }
  }
  renderColumnsModal();
}

function closeColumnsModal() {
  document.getElementById('cols-modal')?.classList.add('hidden');
}

function renderColumnsModal() {
  const body = document.getElementById('cols-modal-body');
  if (!body) return;
  const headers = state.sheetHeaders || SHEET_COLUMNS;

  const editableItems = headers
    .map((h, idx) => ({ name: String(h || '').trim(), idx }))
    .filter(item => item.idx > 0 && item.name && !SYSTEM_COLUMNS.has(normCol(item.name)));

  if (editableItems.length === 0) {
    body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:20px;font-size:13px">No hay columnas editables cargadas.</div>';
    return;
  }

  body.innerHTML = editableItems.map(item => `
    <div class="col-mgr-row">
      <input id="col-edit-${item.idx}" type="text" value="${escapeHTML(item.name)}" />
      <button class="btn-secondary" style="padding:6px 10px;font-size:12px" onclick="renameSheetColumn(${item.idx})">💾 Guardar</button>
      <button class="btn-delete" title="Eliminar columna" onclick="deleteSheetColumn(${item.idx}, true)">🗑</button>
    </div>
  `).join('');
}

async function addColumnFromMenu() {
  const input = document.getElementById('new-col-name');
  const name = (input?.value || '').trim();
  if (!name) { showToast('Escribe un nombre para la columna', 'error'); return; }

  try {
    showLoading(true);
    if (!getAllCategories().some(c => normCol(c) === normCol(name))) {
      customCategories.push(name);
      saveUserCustomCategories();
    }
    await ensureColumnInSheet(name);
    if (input) input.value = '';
    renderColumnsModal();
    renderApp();
    showToast(`Columna "${name}" agregada ✅`);
  } catch (e) {
    console.error(e);
    showToast(e?.result?.error?.message || 'Error al agregar columna', 'error');
  } finally {
    showLoading(false);
  }
}

async function renameSheetColumn(colIdx) {
  const input = document.getElementById(`col-edit-${colIdx}`);
  const newName = (input?.value || '').trim();
  if (!newName) { showToast('El nombre no puede estar vacío', 'error'); return; }

  const headers = [...(state.sheetHeaders || SHEET_COLUMNS)];
  const oldName = String(headers[colIdx] || '').trim();
  if (oldName === newName) { showToast('Sin cambios'); return; }

  try {
    showLoading(true);
    headers[colIdx] = newName;
    const sheetEscaped = CONFIG.SHEET_NAME.replace(/'/g, "''");
    const headerRange = `'${sheetEscaped}'!A1`;
    await sheetsFetch(`/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      body: JSON.stringify({ values: [headers] }),
    });

    state.sheetHeaders = headers;
    state.colMap = buildColMap(headers);

    // Actualizar referencias locales (customCategories, fixedCats, filas actuales, últimos montos)
    const oldNorm = normCol(oldName);
    customCategories = customCategories.map(c => normCol(c) === oldNorm ? newName : c);
    if (!getFixedCategories().some(c => normCol(c) === oldNorm) &&
        !customCategories.some(c => normCol(c) === normCol(newName))) {
      customCategories.push(newName);
    }
    saveUserCustomCategories();

    const fixedList = getFixedCategories();
    if (fixedList.some(c => normCol(c) === oldNorm)) {
      saveFixedCategories(fixedList.map(c => normCol(c) === oldNorm ? newName : c));
    }

    state.rows.forEach(r => {
      if (normCol(r.categoria) === oldNorm) r.categoria = newName;
    });
    if (lastAmounts[oldName] != null) {
      lastAmounts[newName] = lastAmounts[oldName];
      delete lastAmounts[oldName];
      localStorage.setItem(userKey('last_amounts'), JSON.stringify(lastAmounts));
    }

    renderColumnsModal();
    renderApp();
    showToast(`Renombrado a "${newName}" ✅`);
  } catch (e) {
    console.error(e);
    showToast(e?.result?.error?.message || 'Error al renombrar columna', 'error');
  } finally {
    showLoading(false);
  }
}

async function deleteSheetColumn(colIdx, fromColsModal = false) {
  const headers = state.sheetHeaders || SHEET_COLUMNS;
  const colName = headers[colIdx] || `Columna ${colIdx + 1}`;
  if (!confirm(`¿Eliminar la columna "${colName}" de tu Google Sheet? Esta acción borra toda esa columna.`)) return;

  try {
    showLoading(true);
    if (state.sheetGid == null) await fetchAllSheetRows(true);
    if (state.sheetGid == null) throw new Error('No se encontró el ID de la pestaña');

    await sheetsFetch(':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        requests: [{
          deleteDimension: {
            range: {
              sheetId: state.sheetGid,
              dimension: 'COLUMNS',
              startIndex: colIdx,
              endIndex: colIdx + 1,
            },
          },
        }],
      }),
    });

    // Limpiar de categorías personalizadas, fijas, filas actuales y últimos montos
    const n = normCol(colName);
    customCategories = customCategories.filter(c => normCol(c) !== n);
    saveUserCustomCategories();
    const fixedFiltered = getFixedCategories().filter(c => normCol(c) !== n);
    saveFixedCategories(fixedFiltered);
    state.rows = state.rows.filter(r => normCol(r.categoria) !== n);
    delete lastAmounts[colName];
    localStorage.setItem(userKey('last_amounts'), JSON.stringify(lastAmounts));

    await fetchAllSheetRows(true);
    if (fromColsModal) renderColumnsModal();
    renderSheetModalTable();
    renderApp();
    showToast(`Columna "${colName}" eliminada ✅`);
  } catch (e) {
    console.error(e);
    showToast(e?.result?.error?.message || 'Error al eliminar columna', 'error');
  } finally {
    showLoading(false);
  }
}

async function createTemplateSheet() {
  const token = getAccessToken();
  if (!token) { signIn(); return; }

  try {
    showLoading(true);
    const cleanTemplateCols = ['Fecha', 'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'];
    const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title: 'Mis Pagos Recurrentes' },
        sheets: [{
          properties: { title: 'Hoja 2' },
          data: [{
            startRow: 0,
            startColumn: 0,
            rowData: [{
              values: cleanTemplateCols.map(col => ({
                userEnteredValue: { stringValue: col },
                userEnteredFormat: { textFormat: { bold: true } },
              })),
            }],
          }],
        }],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'No se pudo crear la hoja');

    const newId = data.spreadsheetId;
    if (isOwner()) {
      localStorage.setItem('sheet_id', newId);
      localStorage.setItem('sheet_name', 'Hoja 2');
    } else {
      localStorage.setItem(userKey('sheet_id'), newId);
      localStorage.setItem(userKey('sheet_name'), 'Hoja 2');
    }
    CONFIG.SHEET_ID = newId;
    CONFIG.SHEET_NAME = 'Hoja 2';
    state.sheetRows = null;

    await loadLastAmountsFromSheet();
    await loadPeriodFromSheet();
    showApp();
    renderApp();
    showToast('¡Hoja creada en tu Google Drive! ✅');
  } catch (e) {
    console.error(e);
    showToast(e.message || 'Error al crear la hoja', 'error');
  } finally {
    showLoading(false);
  }
}

async function connectExistingSheet() {
  let sid = (document.getElementById('choose-sheet-id')?.value || '').trim();
  const urlMatch = sid.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) sid = urlMatch[1];
  const sname = (document.getElementById('choose-sheet-name')?.value || '').trim() || 'Hoja 2';
  if (!sid) { showToast('Pega el enlace o ID de tu hoja', 'error'); return; }

  if (isOwner()) {
    localStorage.setItem('sheet_id', sid);
    localStorage.setItem('sheet_name', sname);
  } else {
    localStorage.setItem(userKey('sheet_id'), sid);
    localStorage.setItem(userKey('sheet_name'), sname);
  }
  CONFIG.SHEET_ID = sid;
  CONFIG.SHEET_NAME = sname;
  state.sheetRows = null;

  await onSignedIn();
}

function saveConfig() {
  const cid = document.getElementById('input-client-id').value.trim();
  let sid = document.getElementById('input-sheet-id').value.trim();
  // Si el usuario pegó la URL completa de Google Sheets, extraer solo el ID
  const urlMatch = sid.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) sid = urlMatch[1];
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
// ══════════════════════════════════════════════
// MODAL CONFIGURAR PAGOS FIJOS
// ══════════════════════════════════════════════
async function openFixedModal() {
  const modal = document.getElementById('fixed-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  if (!state.sheetHeaders) {
    try {
      showLoading(true);
      await fetchAllSheetRows(true);
    } finally {
      showLoading(false);
    }
  }
  renderFixedModal();
}

function closeFixedModal() {
  document.getElementById('fixed-modal')?.classList.add('hidden');
}

function renderFixedModal() {
  const body = document.getElementById('fixed-modal-body');
  if (!body) return;

  const fixedSet = new Set(getFixedCategories().map(normCol));
  const allCats = getAllCategories();

  if (allCats.length === 0) {
    body.innerHTML = '<div style="text-align:center;color:var(--muted);padding:20px;font-size:13px">Escribe arriba el nombre de tu primer pago fijo (ej: Casa, Internet, Luz) y toca <strong>+ Agregar</strong>.</div>';
    return;
  }

  body.innerHTML = allCats.map(cat => {
    const isFixed = fixedSet.has(normCol(cat));
    return `
      <div class="col-mgr-row" style="justify-content:space-between">
        <div>
          <div style="font-size:13px;font-weight:600">${escapeHTML(labelOf(cat))}</div>
          <div style="font-size:11px;color:var(--muted)">${lastAmounts[cat] != null ? `Último: RD$ ${fmt(lastAmounts[cat])}` : 'Sin monto previo'}</div>
        </div>
        <button type="button" onclick="toggleFixedCategory('${jsArg(cat)}')"
          class="status-pill ${isFixed ? 'active-listo' : ''}" style="padding:6px 12px">
          ${isFixed ? '📌 Fijo ✓' : 'Marcar fijo'}
        </button>
      </div>
    `;
  }).join('');
}

function toggleFixedCategory(cat) {
  const list = getFixedCategories();
  const n = normCol(cat);
  const exists = list.some(c => normCol(c) === n);
  const next = exists ? list.filter(c => normCol(c) !== n) : [...list, cat];
  saveFixedCategories(next);
  renderFixedModal();
  renderApp();
}

async function addFixedFromModal() {
  const input = document.getElementById('new-fixed-name');
  const name = (input?.value || '').trim();
  if (!name) { showToast('Escribe un nombre para el pago fijo', 'error'); return; }

  try {
    showLoading(true);
    if (!getAllCategories().some(c => normCol(c) === normCol(name))) {
      customCategories.push(name);
      saveUserCustomCategories();
    }
    const list = getFixedCategories();
    if (!list.some(c => normCol(c) === normCol(name))) {
      list.push(name);
      saveFixedCategories(list);
    }
    await ensureColumnInSheet(name);
    if (input) input.value = '';
    renderFixedModal();
    renderApp();
    showToast(`Pago fijo "${name}" agregado 📌`);
  } catch (e) {
    console.error(e);
    showToast(e?.result?.error?.message || 'Error al agregar pago fijo', 'error');
  } finally {
    showLoading(false);
  }
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsArg(str) {
  return escapeHTML(String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

function openHelpModal() {
  document.getElementById('help-modal')?.classList.remove('hidden');
}

function closeHelpModal() {
  document.getElementById('help-modal')?.classList.add('hidden');
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeSheetModal();
    closeColumnsModal();
    closeFixedModal();
    closeHelpModal();
  }
});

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
  CONFIG.CLIENT_ID = localStorage.getItem('gcp_client_id') || DEFAULT_CONFIG.CLIENT_ID;
  CONFIG.SHEET_ID = localStorage.getItem('sheet_id') || DEFAULT_CONFIG.SHEET_ID;
  CONFIG.SHEET_NAME = localStorage.getItem('sheet_name') || DEFAULT_CONFIG.SHEET_NAME;

  if (!CONFIG.CLIENT_ID || !CONFIG.SHEET_ID) {
    showSetup();
    return;
  }

  // Si ya tenemos token válido (ej: regreso de OAuth redirect), entrar directo
  if (getAccessToken()) {
    const apiLoading = document.getElementById('api-loading');
    const btnSignin = document.getElementById('btn-signin');
    if (apiLoading) apiLoading.style.display = 'none';
    if (btnSignin) btnSignin.style.display = 'flex';
    onSignedIn();
    return;
  }

  // En móvil / si GIS tarda o está bloqueado, mostrar el botón igual (usa redirect directo)
  setTimeout(() => {
    const apiLoading = document.getElementById('api-loading');
    const btnSignin = document.getElementById('btn-signin');
    if (apiLoading) apiLoading.style.display = 'none';
    if (btnSignin) btnSignin.style.display = 'flex';
  }, 1500);
};
