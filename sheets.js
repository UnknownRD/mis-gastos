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

// ── Recordatorios de Tarjetas de Crédito ─────────────────────────
const CREDIT_CARDS_DEF = [
  {
    id: 'bhd-mc',
    name: 'BHD MC STANDARD',
    bank: 'Banco BHD',
    photo: 'assets/cards/bhd-mc-standard.jpg',
    accent: 'emerald',
    cutDay: 12,
    dueDay: 6,
    isLastDayOfMonth: false,
    matchCategories: ['Tarjeta de credito', 'BHD MC STANDARD', 'BHD MC'],
    defaultCategory: 'Tarjeta de credito',
  },
  {
    id: 'bhd-cuotas',
    name: 'Cuotas BHD',
    bank: 'Banco BHD',
    photo: 'assets/cards/cuotas-bhd.jpg',
    accent: 'teal',
    cutDay: null,
    dueDay: 6,
    isLastDayOfMonth: false,
    matchCategories: ['Cuotas', 'Cuotas BHD'],
    defaultCategory: 'Cuotas',
  },
  {
    id: 'qik',
    name: 'Tarjeta Qik',
    bank: 'Qik Banco Digital',
    photo: 'assets/cards/qik-card.jpg',
    accent: 'cobalt',
    cutDay: 5,
    dueDay: 31,
    isLastDayOfMonth: true,
    matchCategories: ['Qik', 'Tarjeta Qik', 'Tarjeta'],
    defaultCategory: 'Qik',
  },
];

function capMonthEs(dateObj) {
  const m = dateObj.toLocaleString('es-DO', { month: 'long' });
  return m.charAt(0).toUpperCase() + m.slice(1);
}

function fmtCardDateEs(dateObj) {
  return `${dateObj.getDate()} de ${capMonthEs(dateObj)}`;
}

function diffCalendarDays(fromDate, toDate) {
  const a = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((b - a) / 86400000);
}

function getCreditCardReminders(periodDateStr, todayInput = new Date(), rows = [], allCats = []) {
  const parts = String(periodDateStr || '').split('-').map(Number);
  const today = todayInput instanceof Date ? todayInput : new Date();
  const py = parts[0] || today.getFullYear();
  const pmZero = (parts[1] || (today.getMonth() + 1)) - 1;
  const pd = parts[2] || (today.getDate() <= 15 ? 15 : new Date(py, pmZero + 1, 0).getDate());

  const todayYMD = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const isCurrentPeriod = sameQuincena(periodDateStr, todayYMD);
  const isFirstQuincena = pd <= 15;
  const lastDayOfPeriodMonth = new Date(py, pmZero + 1, 0).getDate();

  return CREDIT_CARDS_DEF.map(card => {
    const matchedExisting = card.matchCategories
      .map(mc => allCats.find(ac => normCol(ac) === normCol(mc)))
      .find(Boolean);
    const categoryToUse = matchedExisting || card.defaultCategory;
    const matchedRow = (rows || []).find(r =>
      card.matchCategories.some(mc => normCol(r.categoria) === normCol(mc))
    );
    const rowState = matchedRow ? (matchedRow.estado === 'listo' ? 'listo' : 'pendiente') : null;
    const rowAmount = matchedRow ? parseNumeric(matchedRow.monto) : NaN;

    let cutDateObj = card.cutDay ? new Date(py, pmZero, card.cutDay) : null;
    let dueDateObj = null;
    let badge = '';
    let desc = '';
    let urgency = 'info'; // urgent | soon | advance | info
    let isAutoHighlight = false;
    let daysToDue = null;
    let daysToCut = null;

    if (card.id === 'bhd-mc') {
      const earlyDueWindow = isCurrentPeriod && today.getDate() <= 6;
      if (earlyDueWindow) {
        dueDateObj = new Date(py, pmZero, 6);
        daysToDue = diffCalendarDays(today, dueDateObj);
        daysToCut = diffCalendarDays(today, cutDateObj);
        badge = daysToDue === 0
          ? 'Límite de pago hoy · Día 6'
          : daysToDue === 1
            ? 'Vence mañana · Día 6'
            : `Vence en ${daysToDue} días · Día 6`;
        urgency = 'urgent';
        isAutoHighlight = true;
        desc = `Tu fecha límite de pago es el ${fmtCardDateEs(dueDateObj)}. El próximo corte de tu BHD MC STANDARD será el ${fmtCardDateEs(cutDateObj)}.`;
      } else if (isFirstQuincena) {
        dueDateObj = new Date(py, pmZero + 1, 6);
        const cutDiff = isCurrentPeriod ? diffCalendarDays(today, cutDateObj) : null;
        daysToCut = cutDiff;
        daysToDue = isCurrentPeriod ? diffCalendarDays(today, dueDateObj) : null;

        if (cutDiff !== null && cutDiff >= -2 && cutDiff <= 4) {
          badge = cutDiff === 0
            ? '¡Corte hoy! · Día 12'
            : cutDiff === 1
              ? 'Corte mañana · Día 12'
              : cutDiff > 1
                ? `Corte en ${cutDiff} días · Día 12`
                : `Cortó el ${fmtCardDateEs(cutDateObj)}`;
          urgency = 'soon';
          isAutoHighlight = true;
        } else {
          badge = 'Corte día 12 · Anticipo ciclo';
          urgency = 'advance';
          isAutoHighlight = false;
        }
        desc = `Corte cerca del día 12 (${fmtCardDateEs(cutDateObj)}). Los consumos de este ciclo tienen fecha límite el ${fmtCardDateEs(dueDateObj)} (recordatorio previo).`;
      } else {
        dueDateObj = new Date(py, pmZero + 1, 6);
        daysToDue = isCurrentPeriod ? diffCalendarDays(today, dueDateObj) : null;
        badge = 'Quincena previa al pago · Día 6';
        urgency = 'urgent';
        isAutoHighlight = isCurrentPeriod;
        desc = `Cortó el ${fmtCardDateEs(cutDateObj)}. Esta es la quincena anterior al vencimiento: paga antes del ${fmtCardDateEs(dueDateObj)}.`;
      }
    } else if (card.id === 'bhd-cuotas') {
      const earlyDueWindow = isCurrentPeriod && today.getDate() <= 6;
      if (earlyDueWindow) {
        dueDateObj = new Date(py, pmZero, 6);
        daysToDue = diffCalendarDays(today, dueDateObj);
        badge = daysToDue === 0
          ? 'Cuotas vencen hoy · Día 6'
          : daysToDue === 1
            ? 'Cuotas vencen mañana · Día 6'
            : `Cuotas vencen en ${daysToDue} días`;
        urgency = 'urgent';
        isAutoHighlight = true;
        desc = `Tus Cuotas BHD vencen el ${fmtCardDateEs(dueDateObj)}. Déjalas en Listo antes del día 6.`;
      } else if (!isFirstQuincena) {
        dueDateObj = new Date(py, pmZero + 1, 6);
        daysToDue = isCurrentPeriod ? diffCalendarDays(today, dueDateObj) : null;
        badge = 'Recordatorio quincena anterior · Día 6';
        urgency = 'urgent';
        isAutoHighlight = isCurrentPeriod;
        desc = `Tus Cuotas BHD vencen el ${fmtCardDateEs(dueDateObj)}. Esta es la quincena anterior directa para pagarlas sin atraso.`;
      } else {
        dueDateObj = new Date(py, pmZero + 1, 6);
        daysToDue = isCurrentPeriod ? diffCalendarDays(today, dueDateObj) : null;
        badge = 'Recordatorio anticipado · Quincena previa';
        urgency = 'advance';
        isAutoHighlight = isCurrentPeriod && today.getDate() >= 10;
        desc = `Recordatorio en quincenas anteriores: las Cuotas BHD vencen el ${fmtCardDateEs(dueDateObj)}. Ve apartando tu cuota quincenal.`;
      }
    } else if (card.id === 'qik') {
      dueDateObj = new Date(py, pmZero, lastDayOfPeriodMonth);
      daysToDue = isCurrentPeriod ? diffCalendarDays(today, dueDateObj) : null;
      daysToCut = isCurrentPeriod ? diffCalendarDays(today, cutDateObj) : null;

      if (isFirstQuincena) {
        if (daysToCut !== null && daysToCut >= -2 && daysToCut <= 4) {
          badge = daysToCut === 0
            ? '¡Corte Qik hoy! · Día 5'
            : daysToCut === 1
              ? 'Corte Qik mañana · Día 5'
              : daysToCut > 1
                ? `Corte Qik en ${daysToCut} días`
                : `Cortó el ${fmtCardDateEs(cutDateObj)}`;
          urgency = 'soon';
          isAutoHighlight = true;
        } else {
          badge = `Recordatorio previo · Vence el ${lastDayOfPeriodMonth}`;
          urgency = 'advance';
          isAutoHighlight = false;
        }
        desc = `Corte de Qik el ${fmtCardDateEs(cutDateObj)}. Recordatorio en quincena anterior: tu fecha límite de pago es el ${fmtCardDateEs(dueDateObj)}.`;
      } else {
        badge = isCurrentPeriod
          ? (daysToDue === 0
              ? `¡Vence hoy! · Día ${lastDayOfPeriodMonth}`
              : daysToDue <= 5
                ? `Vence en ${daysToDue} días · Día ${lastDayOfPeriodMonth}`
                : `Vence fin de mes · Día ${lastDayOfPeriodMonth}`)
          : `Vence el ${lastDayOfPeriodMonth} de este mes`;
        urgency = (isCurrentPeriod && daysToDue <= 5) ? 'urgent' : 'soon';
        isAutoHighlight = isCurrentPeriod;
        desc = `Cortó el ${fmtCardDateEs(cutDateObj)}. Fecha límite de pago este mes: ${fmtCardDateEs(dueDateObj)} (día 31 o 30 según el mes).`;
      }
    }

    return {
      ...card,
      cutDateText: cutDateObj ? fmtCardDateEs(cutDateObj) : 'Ciclo mensual BHD',
      dueDateText: dueDateObj ? fmtCardDateEs(dueDateObj) : '',
      dueRuleText: card.isLastDayOfMonth ? `Día ${lastDayOfPeriodMonth} (31 o 30)` : `Día ${card.dueDay} de cada mes`,
      cutRuleText: card.cutDay ? `Día ${card.cutDay} de cada mes` : 'Vence el día 6',
      badge,
      desc,
      urgency,
      isAutoHighlight,
      daysToDue,
      daysToCut,
      categoryToUse,
      categoryExists: Boolean(matchedExisting),
      rowState,
      rowAmount: isNaN(rowAmount) ? null : rowAmount,
    };
  });
}

window.SheetsCore = {
  OWNER_EMAIL, DEFAULT_SUELDO, DEFAULT_CONFIG, SHEET_COLUMNS,
  FIXED_CATEGORIES, VARIABLE_CATEGORIES, SYSTEM_COLUMNS, OWNER_DEFAULT_LAST_AMOUNTS,
  CREDIT_CARDS_DEF,
  labelOf, normCol, fmt, parseNumeric,
  formatPeriod, getCurrentPeriod, shiftPeriodObj, parseSheetDate, sameQuincena,
  buildColMap, getColIdx,
  getSavedToken, getAccessToken, saveTokenData, clearTokenData, captureHashToken, startRedirectSignIn,
  isOwnerEmail, userKeyFor, loadUserCustomCats, loadUserFixedCats, loadUserDefaultSueldo, computeCategories,
  sheetsFetch, findExistingAppSheetInDrive, createCleanSpreadsheet,
  getCreditCardReminders,
};
