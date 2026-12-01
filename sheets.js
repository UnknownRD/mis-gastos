/* =====================================================
   sheets.js — Core de Google OAuth 2.0, Drive & Sheets API v4
   ===================================================== */

const OWNER_EMAIL = 'joanmanuelromerorodriguez@gmail.com';
const DEFAULT_SUELDO = 25523;

const DEFAULT_CONFIG = {
  CLIENT_ID: '714632235200-3skrmr14gku2bb7i18sc4ii4gtg847h4.apps.googleusercontent.com',
  SHEET_ID: '1KjtGgBPkZLvTqou4dchj0VLxOUr14XQy7U4a_FjCBYY',
  SHEET_NAME: 'Hoja 2',
};

const SHEET_COLUMNS = [
  'Fecha', 'Mami', 'Tarjeta', 'Cuotas', 'Préstamo', 'Casa',
  'Dólares', 'Conversion a pesos', 'Conversion de dolares a pesos',
  'Internet', 'Transporte', 'SUPERMERCADO', 'Ahorros',
  'Crediclick', 'Columna 12', 'Tarjeta de credito',
  'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'
];

const FIXED_CATEGORIES = [
  'Mami', 'Cuotas', 'Casa', 'Internet', 'Transporte', 'SUPERMERCADO', 'Ahorros',
];

const VARIABLE_CATEGORIES = [
  'Tarjeta', 'Préstamo', 'Crediclick', 'Tarjeta de credito', 'Dólares',
];

const SYSTEM_COLUMNS = new Set([
  'fecha', 'conversion a pesos', 'conversion de dolares a pesos',
  'total gastos', 'sueldo quincenal', 'restante', 'notas', 'columna 12'
]);

const DISPLAY_LABELS = {
  'SUPERMERCADO': 'Supermercado',
  'Tarjeta de credito': 'Tarjeta de crédito',
};

const OWNER_DEFAULT_LAST_AMOUNTS = {
  'Mami': 1500, 'Cuotas': 1605, 'Casa': 4750, 'Internet': 1233.28,
  'Transporte': 3600, 'SUPERMERCADO': 2500, 'Ahorros': 27378,
  'Tarjeta': 850, 'Préstamo': 3243, 'Crediclick': 1643.43,
  'Tarjeta de credito': 6002.3, 'Dólares': 4.5,
};

const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file';

function labelOf(cat) {
  return DISPLAY_LABELS[cat] || cat;
}

function normCol(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function fmt(n) {
  if (n == null || n === '' || isNaN(n)) return '—';
  return Number(n).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseNumeric(raw) {
  if (raw == null || raw === '') return NaN;
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw).replace(/[^0-9.-]/g, '');
  return cleaned ? parseFloat(cleaned) : NaN;
}

// ── Fechas y Quincenas ───────────────────────────────────────────
function formatPeriod(y, mZeroBased, day) {
  const localDate = new Date(y, mZeroBased, day);
  const rawMonth = localDate.toLocaleString('es-DO', { month: 'long' });
  const monthName = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
  const lastDay = new Date(y, mZeroBased + 1, 0).getDate();
  const targetDay = day <= 15 ? 15 : lastDay;
  return {
    label: `${targetDay} de ${monthName}, ${y}`,
    date: `${y}-${String(mZeroBased + 1).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`
  };
}

function getCurrentPeriod() {
  const now = new Date();
  return formatPeriod(now.getFullYear(), now.getMonth(), now.getDate());
}

function shiftPeriodObj(currentDateStr, dir) {
  const [y, m, d] = currentDateStr.split('-').map(Number);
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
  return formatPeriod(nextY, nextM, nextDay);
}

function parseSheetDate(raw) {
  if (raw == null || raw === '') return '';
  if (!isNaN(raw)) {
    const utcDays = Math.floor(parseFloat(raw) - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return s.substring(0, 10);
}

function sameQuincena(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const a = dateA.split('-').map(Number);
  const b = dateB.split('-').map(Number);
  if (a.length < 3 || b.length < 3 || a.some(isNaN) || b.some(isNaN)) return false;
  if (a[0] !== b[0] || a[1] !== b[1]) return false;
  return (a[2] <= 15) === (b[2] <= 15);
}

// ── Columnas ─────────────────────────────────────────────────────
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

function getColIdx(colName, colMap) {
  const map = colMap || buildColMap(null);
  const n = normCol(colName);
  if (n in map) return map[n];
  return SHEET_COLUMNS.indexOf(colName);
}

// ── Tokens & OAuth ───────────────────────────────────────────────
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

function clearTokenData() {
  localStorage.removeItem('gapi_token');
  sessionStorage.removeItem('gapi_token');
}

function captureHashToken() {
  if (!window.location.hash) return null;
  const params = new URLSearchParams(window.location.hash.substring(1));
  const err = params.get('error');
  if (err) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return { error: err };
  }
  const accessToken = params.get('access_token');
  if (accessToken) {
    saveTokenData({
      access_token: accessToken,
      token_type: params.get('token_type') || 'Bearer',
      expires_in: params.get('expires_in') || '3600',
    });
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return { ok: true };
  }
  return null;
}

function startRedirectSignIn(clientId) {
  const redirectUri = window.location.origin + window.location.pathname.replace(/\/$/, '');
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'token');
  authUrl.searchParams.set('scope', SCOPES + ' openid email profile');
  authUrl.searchParams.set('include_granted_scopes', 'true');
  authUrl.searchParams.set('prompt', 'select_account');
  window.location.href = authUrl.toString();
}

// ── Storage por Usuario ──────────────────────────────────────────
function isOwnerEmail(email) {
  return String(email || '').toLowerCase() === OWNER_EMAIL;
}

function userKeyFor(email, base) {
  const clean = String(email || '').toLowerCase();
  return `${base}_${clean || 'guest'}`;
}

function loadUserCustomCats(email) {
  const saved = localStorage.getItem(userKeyFor(email, 'custom_categories'));
  if (saved !== null) {
    try { return JSON.parse(saved) || []; } catch { return []; }
  }
  if (isOwnerEmail(email)) {
    const legacy = localStorage.getItem('custom_categories');
    if (legacy) {
      try { return JSON.parse(legacy) || []; } catch { return []; }
    }
  }
  return [];
}

function loadUserFixedCats(email) {
  const saved = localStorage.getItem(userKeyFor(email, 'fixed_cats'));
  if (saved !== null) {
    try { return JSON.parse(saved) || []; } catch { return []; }
  }
  return isOwnerEmail(email) ? [...FIXED_CATEGORIES] : [];
}

function loadUserDefaultSueldo(email) {
  const saved = localStorage.getItem(userKeyFor(email, 'default_sueldo'));
  if (saved !== null && !isNaN(parseFloat(saved))) return parseFloat(saved);
  return isOwnerEmail(email) ? DEFAULT_SUELDO : 0;
}

function computeCategories(email, fixedCats, customCats) {
  const fixedSet = new Set(fixedCats.map(normCol));
  const vars = [];
  const baseVars = isOwnerEmail(email) ? VARIABLE_CATEGORIES : [];
  [...baseVars, ...customCats].forEach(c => {
    const n = normCol(c);
    if (n && !fixedSet.has(n) && !vars.some(v => normCol(v) === n)) {
      vars.push(c);
    }
  });
  return {
    fixedCats,
    varCats: vars,
    allCats: [...fixedCats, ...vars],
  };
}

// ── Google Drive & Sheets API ────────────────────────────────────
async function sheetsFetch(sheetId, path, options = {}) {
  const token = getAccessToken();
  if (!token) {
    const err = new Error('No token');
    err.status = 401;
    throw err;
  }
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}${path}`, {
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

async function findExistingAppSheetInDrive() {
  const token = getAccessToken();
  if (!token) return { id: null, driveApiDisabled: false };
  try {
    const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&orderBy=modifiedTime desc&pageSize=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 403) return { id: null, driveApiDisabled: true };
    if (!res.ok) return { id: null, driveApiDisabled: false };
    const data = await res.json();
    const files = data.files || [];
    const exact = files.find(f => f.name === 'Mis Pagos Recurrentes') || files[0];
    return { id: exact?.id || null, name: exact?.name || null, driveApiDisabled: false };
  } catch {
    return { id: null, driveApiDisabled: false };
  }
}

async function createCleanSpreadsheet() {
  const token = getAccessToken();
  if (!token) throw new Error('Sesión expirada');
  const cleanCols = ['Fecha', 'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'];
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
            values: cleanCols.map(col => ({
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
  return data.spreadsheetId;
}

window.SheetsCore = {
  OWNER_EMAIL, DEFAULT_SUELDO, DEFAULT_CONFIG, SHEET_COLUMNS,
  FIXED_CATEGORIES, VARIABLE_CATEGORIES, SYSTEM_COLUMNS, OWNER_DEFAULT_LAST_AMOUNTS,
  labelOf, normCol, fmt, parseNumeric,
  formatPeriod, getCurrentPeriod, shiftPeriodObj, parseSheetDate, sameQuincena,
  buildColMap, getColIdx,
  getSavedToken, getAccessToken, saveTokenData, clearTokenData, captureHashToken, startRedirectSignIn,
  isOwnerEmail, userKeyFor, loadUserCustomCats, loadUserFixedCats, loadUserDefaultSueldo, computeCategories,
  sheetsFetch, findExistingAppSheetInDrive, createCleanSpreadsheet,
};
