/* =====================================================
   app.js — Pagos Recurrentes PWA (React 18 + htm)
   ===================================================== */

const { useState, useEffect, useMemo, useRef, useCallback } = React;
const html = htm.bind(React.createElement);
const SC = window.SheetsCore;

// ── Servicio Worker ──────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW:', err));
  });
}

// ── Iconos SVG modernos (estilo Lucide, trazo limpio) ────────────
const Svg = ({ d, size = 15, extra = null }) => html`
  <svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style=${{ flexShrink: 0 }}>
    ${Array.isArray(d) ? d.map((p, i) => html`<path key=${i} d=${p} />`) : (d ? html`<path d=${d} />` : null)}
    ${extra}
  </svg>
`;

const Ico = {
  Sun: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M12 2v2', 'M12 20v2', 'm4.93 4.93 1.41 1.41', 'm17.66 17.66 1.41 1.41', 'M2 12h2', 'M20 12h2', 'm6.34 17.66-1.41 1.41', 'm19.07 4.93-1.41 1.41']} extra=${html`<circle cx="12" cy="12" r="4"/>`} />`,
  Moon: ({ size = 14 }) => html`<${Svg} size=${size} d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />`,
  Help: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01']} extra=${html`<circle cx="12" cy="12" r="10"/>`} />`,
  Sync: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16', 'M16 16h5v5']} />`,
  Sliders: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M2 14h4', 'M10 8h4', 'M18 16h4']} />`,
  Table: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M12 3v18', 'M3 9h18', 'M3 15h18']} extra=${html`<rect width="18" height="18" x="3" y="3" rx="2"/>`} />`,
  Card: ({ size = 14 }) => html`<${Svg} size=${size} d="M2 10h20" extra=${html`<rect width="20" height="14" x="2" y="5" rx="2"/>`} />`,
  Chart: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M3 3v18h18', 'M18 17V9', 'M13 17V5', 'M8 17v-3']} />`,
  Calendar: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M8 2v4', 'M16 2v4', 'M3 10h18']} extra=${html`<rect width="18" height="18" x="3" y="4" rx="2"/>`} />`,
  Pin: ({ size = 12 }) => html`<${Svg} size=${size} d=${['M12 17v5', 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z']} />`,
  Plus: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M5 12h14', 'M12 5v14']} />`,
  Check: ({ size = 12 }) => html`<${Svg} size=${size} d="M20 6 9 17l-5-5" />`,
  Clock: ({ size = 12 }) => html`<${Svg} size=${size} d="M12 6v6l4 2" extra=${html`<circle cx="12" cy="12" r="10"/>`} />`,
  Undo: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M3 7v6h6', 'M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13']} />`,
  Save: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7', 'M7 3v4a1 1 0 0 0 1 1h7']} />`,
  Trash: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M3 6h18', 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6', 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2']} />`,
  Copy: ({ size = 14 }) => html`<${Svg} size=${size} d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" extra=${html`<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>`} />`,
  Download: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3']} />`,
  Search: ({ size = 14 }) => html`<${Svg} size=${size} d="m21 21-4.3-4.3" extra=${html`<circle cx="11" cy="11" r="8"/>`} />`,
  Note: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z', 'M14 2v4a2 2 0 0 0 2 2h4', 'M10 9H8', 'M16 13H8', 'M16 17H8']} />`,
  List: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01']} />`,
  Shuffle: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M16 3h5v5', 'M4 20 21 3', 'M21 16v5h-5', 'M15 15l6 6', 'M4 4l5 5']} />`,
  Link: ({ size = 14 }) => html`<${Svg} size=${size} d=${['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71']} />`,
  Alert: ({ size = 14 }) => html`<${Svg} size=${size} d=${['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01']} />`,
  ChevL: ({ size = 14 }) => html`<${Svg} size=${size} d="m15 18-6-6 6-6" />`,
  ChevR: ({ size = 14 }) => html`<${Svg} size=${size} d="m9 18 6-6-6-6" />`,
  Close: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M18 6 6 18', 'm6 6 12 12']} />`,
  Bell: ({ size = 13 }) => html`<${Svg} size=${size} d=${['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0']} />`,
};

function GoogleIcon() {
  return html`
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
    </svg>
  `;
}

function GitHubIcon() {
  return html`
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
    </svg>
  `;
}

// ── Componente Principal App ─────────────────────────────────────
function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('app_theme') || 'dark');
  const [screen, setScreen] = useState('auth');
  const [activeTab, setActiveTab] = useState('pagos');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, msg: '', type: 'success' });
  const toastTimerRef = useRef(null);

  const [config, setConfig] = useState({
    CLIENT_ID: localStorage.getItem('gcp_client_id') || SC.DEFAULT_CONFIG.CLIENT_ID,
    SHEET_ID: localStorage.getItem('sheet_id') || SC.DEFAULT_CONFIG.SHEET_ID,
    SHEET_NAME: localStorage.getItem('sheet_name') || SC.DEFAULT_CONFIG.SHEET_NAME,
  });
  const [user, setUser] = useState(null);
  const [driveApiDisabled, setDriveApiDisabled] = useState(false);

  const [sheetRows, setSheetRows] = useState(null);
  const [sheetHeaders, setSheetHeaders] = useState(null);
  const [sheetGid, setSheetGid] = useState(null);
  const [sheetColors, setSheetColors] = useState(null);
  const [colMap, setColMap] = useState(null);
  const [sheetError, setSheetError] = useState(null);

  const [fixedCats, setFixedCats] = useState([]);
  const [customCats, setCustomCats] = useState([]);
  const [lastAmounts, setLastAmounts] = useState({});
  const [sueldo, setSueldo] = useState(SC.DEFAULT_SUELDO);
  const [period, setPeriod] = useState(() => SC.getCurrentPeriod());
  const [rows, setRows] = useState([]);
  const [notas, setNotas] = useState('');
  const [onboardingHidden, setOnboardingHidden] = useState(false);
  const [sueldoFixedFlag, setSueldoFixedFlag] = useState(false);
  const [autoCardsEnabled, setAutoCardsEnabled] = useState(true);
  const [skippedCards, setSkippedCards] = useState([]);
  const cardsAutoCheckedRef = useRef(false);
  const [modal, setModal] = useState(null);

  const showToast = useCallback((msg, type = 'success') => {
    clearTimeout(toastTimerRef.current);
    setToast({ show: true, msg, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3000);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('app_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'light' ? '#f1f5f9' : '#090d16');
  }, [theme]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') setModal(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const userEmail = (user?.email || '').toLowerCase();

  const { fixedCats: activeFixedCats, varCats, allCats } = useMemo(
    () => SC.computeCategories(userEmail, fixedCats, customCats),
    [userEmail, fixedCats, customCats]
  );

  const applyPeriodData = useCallback((targetDate, rowsData, headersMap, colorsMap, allCategories, email) => {
    const nextRows = [];
    let nextNotas = '';
    let nextSueldo = SC.loadUserDefaultSueldo(email);

    (rowsData || []).forEach((row, ri) => {
      const rowDate = SC.parseSheetDate(row[0]);
      if (SC.sameQuincena(rowDate, targetDate)) {
        allCategories.forEach(col => {
          const colIdx = SC.getColIdx(col, headersMap);
          const val = colIdx >= 0 ? SC.parseNumeric(row[colIdx]) : NaN;
          if (!isNaN(val) && val > 0) {
            const colorStatus = colorsMap?.[`${ri}:${colIdx}`] || 'listo';
            nextRows.push({ id: `${col}-${ri}-${Math.random()}`, categoria: col, monto: String(val), estado: colorStatus });
          }
        });
        const notaIdx = SC.getColIdx('Notas', headersMap);
        if (notaIdx >= 0 && row[notaIdx]) nextNotas = String(row[notaIdx]);
        const sueldoIdx = SC.getColIdx('Sueldo Quincenal', headersMap);
        const sueldoVal = sueldoIdx >= 0 ? SC.parseNumeric(row[sueldoIdx]) : NaN;
        if (!isNaN(sueldoVal) && sueldoVal > 0) nextSueldo = sueldoVal;
      }
    });

    setRows(nextRows);
    setNotas(nextNotas);
    setSueldo(nextSueldo);
  }, []);

  const fetchSheetData = useCallback(async (sheetId, sheetName, email, curFixed, curCustom) => {
    const tryRead = async name => {
      const range = `'${name.replace(/'/g, "''")}'!A1:Z`;
      return await SC.sheetsFetch(sheetId, `/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE`);
    };

    let activeName = sheetName;
    let res;
    try {
      res = await tryRead(activeName);
    } catch (err) {
      if (err.status === 400) {
        const meta = await SC.sheetsFetch(sheetId, '?fields=sheets.properties.title');
        const titles = (meta.result.sheets || []).map(s => s.properties.title);
        if (titles.length === 0) throw err;
        let chosen = titles.find(t => SC.normCol(t) === SC.normCol(activeName)) || titles[titles.length - 1];
        for (const t of titles) {
          const testRes = await tryRead(t);
          const firstRow = (testRes.result.values || [])[0] || [];
          if (firstRow.some(c => SC.normCol(c) === 'fecha' || SC.normCol(c) === 'mami')) {
            chosen = t;
            res = testRes;
            break;
          }
        }
        if (!res) res = await tryRead(chosen);
        activeName = chosen;
        localStorage.setItem(SC.userKeyFor(email, 'sheet_name'), chosen);
        setConfig(prev => ({ ...prev, SHEET_NAME: chosen }));
        showToast(`Conectado a pestaña "${chosen}"`);
      } else {
        throw err;
      }
    }

    const allValues = res.result.values || [];
    let headers = SC.isOwnerEmail(email) ? SC.SHEET_COLUMNS : ['Fecha', 'Total Gastos', 'Sueldo Quincenal', 'Restante', 'Notas'];
    let parsedMap = SC.buildColMap(null);
    let dataRows = allValues;
    let nextCustom = [...curCustom];

    if (allValues.length > 0 && allValues[0].some(c => SC.normCol(c) === 'fecha' || SC.normCol(c) === 'mami')) {
      headers = allValues[0];
      parsedMap = SC.buildColMap(headers);
      dataRows = allValues.slice(1);
      const known = SC.computeCategories(email, curFixed, nextCustom).allCats;
      allValues[0].forEach(h => {
        const clean = String(h || '').trim();
        const n = SC.normCol(clean);
        if (clean && !SC.SYSTEM_COLUMNS.has(n) && !known.some(c => SC.normCol(c) === n)) {
          nextCustom.push(clean);
        }
      });
      localStorage.setItem(SC.userKeyFor(email, 'custom_categories'), JSON.stringify(nextCustom));
    }

    let nextGid = null;
    let nextColors = {};
    try {
      const meta = await SC.sheetsFetch(sheetId, '?fields=sheets.properties(sheetId,title)');
      const match = (meta.result.sheets || []).find(s => SC.normCol(s.properties.title) === SC.normCol(activeName));
      if (match) nextGid = match.properties.sheetId;

      const sheetEscaped = activeName.replace(/'/g, "''");
      const colorRange = `'${sheetEscaped}'!A2:Z`;
      const fmtRes = await SC.sheetsFetch(sheetId, `?ranges=${encodeURIComponent(colorRange)}&fields=sheets.data.rowData.values.effectiveFormat.backgroundColor`);
      const rowData = fmtRes.result?.sheets?.[0]?.data?.[0]?.rowData || [];
      rowData.forEach((r, rIdx) => {
        (r.values || []).forEach((cell, cIdx) => {
          const bg = cell?.effectiveFormat?.backgroundColor;
          if (!bg) return;
          const red = bg.red || 0, green = bg.green || 0, blue = bg.blue || 0;
          if (red > 0.88 && green > 0.8 && blue < 0.82) nextColors[`${rIdx}:${cIdx}`] = 'pendiente';
          else if (green > 0.85 && red < 0.88 && blue < 0.92) nextColors[`${rIdx}:${cIdx}`] = 'listo';
        });
      });
    } catch (e) {
      console.warn('Colores de celda:', e);
    }

    const allCatsList = SC.computeCategories(email, curFixed, nextCustom).allCats;
    const cachedLast = localStorage.getItem(SC.userKeyFor(email, 'last_amounts'));
    const nextLast = cachedLast
      ? JSON.parse(cachedLast)
      : (SC.isOwnerEmail(email) ? { ...SC.OWNER_DEFAULT_LAST_AMOUNTS } : {});

    dataRows.forEach(row => {
      allCatsList.forEach(col => {
        const idx = SC.getColIdx(col, parsedMap);
        if (idx < 0) return;
        const num = SC.parseNumeric(row[idx]);
        if (!isNaN(num) && num > 0) nextLast[col] = num;
      });
    });
    localStorage.setItem(SC.userKeyFor(email, 'last_amounts'), JSON.stringify(nextLast));

    return {
      activeName, headers, parsedMap, dataRows, nextGid, nextColors, nextCustom, nextLast, allCatsList,
    };
  }, [showToast]);

  const completeSignIn = useCallback(async (overrideSheetId = null, overrideSheetName = null) => {
    const token = SC.getAccessToken();
    if (!token) { setScreen('auth'); return; }

    setLoading(true);
    try {
      let profile = user;
      try {
        const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.status === 401) {
          SC.clearTokenData();
          setScreen('auth');
          return;
        }
        if (resp.ok) {
          profile = await resp.json();
          localStorage.setItem('last_user_profile', JSON.stringify(profile));
        }
      } catch {
        const savedProf = localStorage.getItem('last_user_profile');
        profile = profile || (savedProf ? JSON.parse(savedProf) : { given_name: 'Usuario' });
      }
      setUser(profile);

      const email = (profile?.email || '').toLowerCase();
      const isOwn = SC.isOwnerEmail(email);
      const uCustom = SC.loadUserCustomCats(email);
      const uFixed = SC.loadUserFixedCats(email);
      setCustomCats(uCustom);
      setFixedCats(uFixed);
      setOnboardingHidden(localStorage.getItem(SC.userKeyFor(email, 'hide_onboarding')) === '1');
      setSueldoFixedFlag(localStorage.getItem(SC.userKeyFor(email, 'default_sueldo')) !== null);
      setAutoCardsEnabled(localStorage.getItem(SC.userKeyFor(email, 'cards_auto')) !== '0');

      let targetSheetId = overrideSheetId;
      let targetSheetName = overrideSheetName;

      if (!targetSheetId) {
        if (isOwn) {
          targetSheetId = localStorage.getItem('sheet_id') || SC.DEFAULT_CONFIG.SHEET_ID;
          targetSheetName = localStorage.getItem('sheet_name') || SC.DEFAULT_CONFIG.SHEET_NAME;
        } else {
          targetSheetId = localStorage.getItem(SC.userKeyFor(email, 'sheet_id'));
          targetSheetName = localStorage.getItem(SC.userKeyFor(email, 'sheet_name')) || 'Hoja 2';
          if (!targetSheetId) {
            const found = await SC.findExistingAppSheetInDrive();
            if (found.id) {
              targetSheetId = found.id;
              localStorage.setItem(SC.userKeyFor(email, 'sheet_id'), found.id);
              localStorage.setItem(SC.userKeyFor(email, 'sheet_name'), 'Hoja 2');
            } else {
              setDriveApiDisabled(found.driveApiDisabled);
              setScreen('choose');
              return;
            }
          }
        }
      }

      setConfig(prev => ({ ...prev, SHEET_ID: targetSheetId, SHEET_NAME: targetSheetName || 'Hoja 2' }));
      setSheetError(null);

      try {
        const fetched = await fetchSheetData(targetSheetId, targetSheetName || 'Hoja 2', email, uFixed, uCustom);
        setSheetHeaders(fetched.headers);
        setColMap(fetched.parsedMap);
        setSheetRows(fetched.dataRows);
        setSheetGid(fetched.nextGid);
        setSheetColors(fetched.nextColors);
        setCustomCats(fetched.nextCustom);
        setLastAmounts(fetched.nextLast);
        applyPeriodData(period.date, fetched.dataRows, fetched.parsedMap, fetched.nextColors, fetched.allCatsList, email);
        setScreen('app');
        showToast(`Bienvenido, ${profile?.given_name || profile?.name || 'usuario'}`);
      } catch (e) {
        if (e.status === 401) {
          SC.clearTokenData();
          SC.startRedirectSignIn(config.CLIENT_ID);
          return;
        }
        const msg = `(${e.status || 'Error'}) ${e?.result?.error?.message || e.message || 'No se pudo leer Google Sheets'}`;
        setSheetError(msg);
        setScreen('app');
        showToast(msg, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [user, period.date, config.CLIENT_ID, fetchSheetData, applyPeriodData, showToast]);

  useEffect(() => {
    if (!config.CLIENT_ID || !config.SHEET_ID) {
      setScreen('setup');
      return;
    }
    const hashRes = SC.captureHashToken();
    if (hashRes?.error) {
      setTimeout(() => showToast(`Error Google: ${hashRes.error}`, 'error'), 250);
    }
    if (SC.getAccessToken()) {
      completeSignIn();
    }
  }, []);

  const handleSignIn = () => {
    if (!config.CLIENT_ID || !config.SHEET_ID) { setScreen('setup'); return; }
    SC.startRedirectSignIn(config.CLIENT_ID);
  };

  const handleSignOut = () => {
    const token = SC.getAccessToken();
    if (token && window.google?.accounts?.oauth2) {
      try { window.google.accounts.oauth2.revoke(token); } catch {}
    }
    SC.clearTokenData();
    setUser(null);
    setRows([]);
    setSheetRows(null);
    setSheetHeaders(null);
    setSheetGid(null);
    setSheetColors(null);
    setSheetError(null);
    setColMap(null);
    setModal(null);
    cardsAutoCheckedRef.current = false;
    setScreen('auth');
  };

  const handleSyncAll = async () => {
    if (!SC.getAccessToken()) { handleSignIn(); return; }
    setLoading(true);
    try {
      const fetched = await fetchSheetData(config.SHEET_ID, config.SHEET_NAME, userEmail, fixedCats, customCats);
      setSheetHeaders(fetched.headers);
      setColMap(fetched.parsedMap);
      setSheetRows(fetched.dataRows);
      setSheetGid(fetched.nextGid);
      setSheetColors(fetched.nextColors);
      setCustomCats(fetched.nextCustom);
      setLastAmounts(fetched.nextLast);
      applyPeriodData(period.date, fetched.dataRows, fetched.parsedMap, fetched.nextColors, fetched.allCatsList, userEmail);
      setSheetError(null);
      showToast('Sincronizado con Google Sheets');
    } catch (e) {
      if (e.status === 401) { SC.clearTokenData(); SC.startRedirectSignIn(config.CLIENT_ID); return; }
      const msg = e?.result?.error?.message || e.message || 'Error al sincronizar';
      setSheetError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleShiftPeriod = dir => {
    const next = SC.shiftPeriodObj(period.date, dir);
    setPeriod(next);
    applyPeriodData(next.date, sheetRows, colMap, sheetColors, allCats, userEmail);
  };

  const handleGoToToday = () => {
    const today = SC.getCurrentPeriod();
    setPeriod(today);
    applyPeriodData(today.date, sheetRows, colMap, sheetColors, allCats, userEmail);
  };

  const handleJumpToDate = dateStr => {
    const parts = dateStr.split('-').map(Number);
    if (parts.length < 3 || parts.some(isNaN)) return;
    const next = SC.formatPeriod(parts[0], parts[1] - 1, parts[2]);
    setPeriod(next);
    applyPeriodData(next.date, sheetRows, colMap, sheetColors, allCats, userEmail);
    setModal(null);
    setActiveTab('pagos');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFixSueldo = () => {
    const val = parseFloat(sueldo) || 0;
    localStorage.setItem(SC.userKeyFor(userEmail, 'default_sueldo'), String(val));
    setSueldoFixedFlag(true);
    showToast(`Sueldo quincenal fijado en RD$ ${SC.fmt(val)}`);
  };

  const ensureColumnInSheet = async (colName, curHeaders, curMap, curRows, curColors, curGid) => {
    const n = SC.normCol(colName);
    if (!n || (curMap && (n in curMap))) {
      return { headers: curHeaders, map: curMap, rows: curRows, colors: curColors };
    }
    const headers = [...(curHeaders || SC.SHEET_COLUMNS)];
    const totalIdx = headers.findIndex(h => SC.normCol(h) === 'total gastos');
    const insertIdx = totalIdx >= 0 ? totalIdx : headers.length;

    if (totalIdx >= 0 && curGid != null) {
      await SC.sheetsFetch(config.SHEET_ID, ':batchUpdate', {
        method: 'POST',
        body: JSON.stringify({
          requests: [{
            insertDimension: {
              range: { sheetId: curGid, dimension: 'COLUMNS', startIndex: insertIdx, endIndex: insertIdx + 1 },
              inheritFromBefore: true,
            },
          }],
        }),
      });
    }

    headers.splice(insertIdx, 0, colName);
    const nextMap = SC.buildColMap(headers);
    const nextRows = Array.isArray(curRows)
      ? curRows.map(r => { const copy = [...r]; if (copy.length > insertIdx) copy.splice(insertIdx, 0, ''); return copy; })
      : curRows;
    let nextColors = curColors;
    if (curColors) {
      nextColors = {};
      Object.entries(curColors).forEach(([k, v]) => {
        const [rStr, cStr] = k.split(':');
        const cIdx = parseInt(cStr, 10);
        nextColors[`${rStr}:${cIdx >= insertIdx ? cIdx + 1 : cIdx}`] = v;
      });
    }

    const sheetEscaped = config.SHEET_NAME.replace(/'/g, "''");
    await SC.sheetsFetch(config.SHEET_ID, `/values/${encodeURIComponent(`'${sheetEscaped}'!A1`)}?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      body: JSON.stringify({ values: [headers] }),
    });

    setSheetHeaders(headers);
    setColMap(nextMap);
    setSheetRows(nextRows);
    setSheetColors(nextColors);
    return { headers, map: nextMap, rows: nextRows, colors: nextColors };
  };

  const handleAddCustomCategory = async (targetRowIdx = null, markFixed = false, explicitName = null) => {
    const raw = explicitName !== null ? explicitName : prompt('Nombre del nuevo campo / persona (se creará una columna en tu Sheet):');
    if (!raw || !raw.trim()) return;
    const name = raw.trim();

    let nextCustom = [...customCats];
    if (!allCats.some(c => SC.normCol(c) === SC.normCol(name))) {
      nextCustom.push(name);
      setCustomCats(nextCustom);
      localStorage.setItem(SC.userKeyFor(userEmail, 'custom_categories'), JSON.stringify(nextCustom));
    }

    if (markFixed) {
      const nextFixed = fixedCats.some(c => SC.normCol(c) === SC.normCol(name)) ? fixedCats : [...fixedCats, name];
      setFixedCats(nextFixed);
      localStorage.setItem(SC.userKeyFor(userEmail, 'fixed_cats'), JSON.stringify(nextFixed));
    }

    if (targetRowIdx !== null) {
      setRows(prev => prev.map((r, idx) => idx === targetRowIdx
        ? { ...r, categoria: name, monto: lastAmounts[name] != null ? String(lastAmounts[name]) : '' }
        : r));
    } else if (!markFixed) {
      setRows(prev => [...prev, {
        id: `${name}-${Date.now()}`,
        categoria: name,
        monto: lastAmounts[name] != null ? String(lastAmounts[name]) : '',
        estado: 'pendiente',
      }]);
    }

    try {
      setLoading(true);
      await ensureColumnInSheet(name, sheetHeaders, colMap, sheetRows, sheetColors, sheetGid);
      showToast(markFixed ? `Pago fijo "${name}" agregado` : `Columna "${name}" creada en Google Sheet`);
    } catch (e) {
      console.warn(e);
      showToast(`Campo "${name}" agregado (se sincronizará al guardar)`);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRow = (cat = null, defaultStatus = 'pendiente') => {
    if (!cat && allCats.length === 0) {
      handleAddCustomCategory(null, false);
      return;
    }
    const categoria = cat || allCats[0];
    const monto = lastAmounts[categoria] != null ? String(lastAmounts[categoria]) : '';
    const estado = defaultStatus === 'listo' ? 'listo' : 'pendiente';
    setRows(prev => [...prev, { id: `${categoria}-${Date.now()}-${Math.random()}`, categoria, monto, estado }]);
  };

  const handlePayFixed = cat => {
    const idx = rows.findIndex(r => r.categoria === cat);
    if (idx >= 0) {
      setRows(prev => prev.map((r, i) => i === idx
        ? { ...r, estado: 'listo', monto: (!r.monto && lastAmounts[cat] != null) ? String(lastAmounts[cat]) : r.monto }
        : r));
    } else {
      handleAddRow(cat, 'listo');
    }
    showToast(`${SC.labelOf(cat)} agregado como listo`);
  };

  const handleApplyAllLasts = () => {
    if (rows.length === 0) {
      if (activeFixedCats.length === 0) {
        showToast('Primero configura tus pagos fijos');
        setModal('fixed');
        return;
      }
      setRows(activeFixedCats.map(cat => ({
        id: `${cat}-${Date.now()}-${Math.random()}`,
        categoria: cat,
        monto: lastAmounts[cat] != null ? String(lastAmounts[cat]) : '',
        estado: 'pendiente',
      })));
      showToast('Pagos fijos cargados con su último monto');
      return;
    }
    let updated = 0;
    setRows(prev => prev.map(r => {
      if (lastAmounts[r.categoria] != null) {
        updated++;
        return { ...r, monto: String(lastAmounts[r.categoria]) };
      }
      return r;
    }));
    showToast(updated > 0 ? `Últimos montos aplicados (${updated})` : 'No hay últimos montos para estas categorías');
  };

  const handleSaveToSheet = async () => {
    if (saving) return;
    if (rows.some(r => r.estado !== 'listo' && r.estado !== 'pendiente')) {
      showToast('Selecciona Listo o Pendiente en todos los pagos', 'error');
      return;
    }
    setSaving(true);
    setLoading(true);
    try {
      let curHeaders = sheetHeaders;
      let curMap = colMap;
      let curRows = sheetRows;
      let curColors = sheetColors;
      for (const r of rows) {
        if (r.categoria) {
          const updated = await ensureColumnInSheet(r.categoria, curHeaders, curMap, curRows, curColors, sheetGid);
          curHeaders = updated.headers;
          curMap = updated.map;
          curRows = updated.rows;
          curColors = updated.colors;
        }
      }

      const colCount = Math.max((curHeaders || SC.SHEET_COLUMNS).length, Object.keys(curMap || {}).length);
      const rowData = new Array(colCount).fill(null);
      rowData[0] = period.date;

      allCats.forEach(cat => {
        const idx = SC.getColIdx(cat, curMap);
        if (idx >= 0) rowData[idx] = '';
      });

      const cellStatuses = {};
      rows.forEach(r => {
        const colIdx = SC.getColIdx(r.categoria, curMap);
        const val = parseFloat(r.monto);
        if (colIdx >= 0 && !isNaN(val) && val > 0) {
          rowData[colIdx] = (parseFloat(rowData[colIdx]) || 0) + val;
          cellStatuses[colIdx] = r.estado === 'pendiente' ? 'pendiente' : 'listo';
        }
      });

      const totalVal = rows.reduce((s, r) => r.categoria === 'Dólares' ? s : s + (parseFloat(r.monto) || 0), 0);
      const totalIdx = SC.getColIdx('Total Gastos', curMap);
      const sueldoIdx = SC.getColIdx('Sueldo Quincenal', curMap);
      const restIdx = SC.getColIdx('Restante', curMap);
      const notasIdx = SC.getColIdx('Notas', curMap);
      if (totalIdx >= 0) rowData[totalIdx] = totalVal;
      if (sueldoIdx >= 0) rowData[sueldoIdx] = parseFloat(sueldo) || 0;
      if (restIdx >= 0) rowData[restIdx] = (parseFloat(sueldo) || 0) - totalVal;
      if (notasIdx >= 0) rowData[notasIdx] = notas;

      const sheetEscaped = config.SHEET_NAME.replace(/'/g, "''");
      const colARange = `'${sheetEscaped}'!A:A`;
      const readRes = await SC.sheetsFetch(config.SHEET_ID, `/values/${encodeURIComponent(colARange)}?valueRenderOption=UNFORMATTED_VALUE`);
      const colA = (readRes.result.values || []).map(r => r[0] || '');
      let targetRow = -1;
      colA.forEach((val, i) => {
        if (i > 0 && SC.sameQuincena(SC.parseSheetDate(val), period.date)) targetRow = i + 1;
      });

      if (targetRow > 0) {
        await SC.sheetsFetch(config.SHEET_ID, `/values/${encodeURIComponent(`'${sheetEscaped}'!A${targetRow}`)}?valueInputOption=USER_ENTERED`, {
          method: 'PUT',
          body: JSON.stringify({ values: [rowData] }),
        });
      } else {
        const appendRes = await SC.sheetsFetch(config.SHEET_ID, `/values/${encodeURIComponent(colARange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
          method: 'POST',
          body: JSON.stringify({ values: [rowData.map(v => v === null ? '' : v)] }),
        });
        const m = (appendRes.result?.updates?.updatedRange || '').match(/![A-Z]+(\d+)/);
        if (m) targetRow = parseInt(m[1], 10);
      }

      if (targetRow > 0 && sheetGid != null) {
        const requests = [];
        if (targetRow > 2) {
          requests.push({
            copyPaste: {
              source: { sheetId: sheetGid, startRowIndex: targetRow - 2, endRowIndex: targetRow - 1, startColumnIndex: 0, endColumnIndex: colCount },
              destination: { sheetId: sheetGid, startRowIndex: targetRow - 1, endRowIndex: targetRow, startColumnIndex: 0, endColumnIndex: colCount },
              pasteType: 'PASTE_FORMAT',
            },
          });
        }
        allCats.forEach(cat => {
          const cIdx = SC.getColIdx(cat, curMap);
          if (cIdx < 0) return;
          const st = cellStatuses[cIdx];
          const cellFmt = st
            ? { backgroundColor: st === 'listo' ? { red: 0.82, green: 0.96, blue: 0.87 } : { red: 1.0, green: 0.94, blue: 0.76 } }
            : {};
          requests.push({
            repeatCell: {
              range: { sheetId: sheetGid, startRowIndex: targetRow - 1, endRowIndex: targetRow, startColumnIndex: cIdx, endColumnIndex: cIdx + 1 },
              cell: { userEnteredFormat: cellFmt },
              fields: 'userEnteredFormat.backgroundColor',
            },
          });
        });
        if (requests.length > 0) {
          await SC.sheetsFetch(config.SHEET_ID, ':batchUpdate', {
            method: 'POST',
            body: JSON.stringify({ requests }),
          });
        }
      }

      const refreshed = await fetchSheetData(config.SHEET_ID, config.SHEET_NAME, userEmail, fixedCats, customCats);
      setSheetHeaders(refreshed.headers);
      setColMap(refreshed.parsedMap);
      setSheetRows(refreshed.dataRows);
      setSheetGid(refreshed.nextGid);
      setSheetColors(refreshed.nextColors);
      setCustomCats(refreshed.nextCustom);
      setLastAmounts(refreshed.nextLast);
      showToast('Guardado correctamente en Google Sheets');
    } catch (e) {
      if (e.status === 401) { SC.clearTokenData(); SC.startRedirectSignIn(config.CLIENT_ID); return; }
      console.error(e);
      showToast('Error al guardar. Verifica permisos.', 'error');
    } finally {
      setSaving(false);
      setLoading(false);
    }
  };

  const handleRenameColumn = async (colIdx, newName) => {
    const cleanNew = (newName || '').trim();
    if (!cleanNew) { showToast('El nombre no puede estar vacío', 'error'); return; }
    const headers = [...(sheetHeaders || SC.SHEET_COLUMNS)];
    const oldName = String(headers[colIdx] || '').trim();
    if (oldName === cleanNew) { showToast('Sin cambios'); return; }

    setLoading(true);
    try {
      headers[colIdx] = cleanNew;
      const sheetEscaped = config.SHEET_NAME.replace(/'/g, "''");
      await SC.sheetsFetch(config.SHEET_ID, `/values/${encodeURIComponent(`'${sheetEscaped}'!A1`)}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        body: JSON.stringify({ values: [headers] }),
      });

      const oldNorm = SC.normCol(oldName);
      let nextCustom = customCats.map(c => SC.normCol(c) === oldNorm ? cleanNew : c);
      if (!fixedCats.some(c => SC.normCol(c) === oldNorm) && !nextCustom.some(c => SC.normCol(c) === SC.normCol(cleanNew))) {
        nextCustom.push(cleanNew);
      }
      setCustomCats(nextCustom);
      localStorage.setItem(SC.userKeyFor(userEmail, 'custom_categories'), JSON.stringify(nextCustom));

      if (fixedCats.some(c => SC.normCol(c) === oldNorm)) {
        const nextFixed = fixedCats.map(c => SC.normCol(c) === oldNorm ? cleanNew : c);
        setFixedCats(nextFixed);
        localStorage.setItem(SC.userKeyFor(userEmail, 'fixed_cats'), JSON.stringify(nextFixed));
      }

      setRows(prev => prev.map(r => SC.normCol(r.categoria) === oldNorm ? { ...r, categoria: cleanNew } : r));
      if (lastAmounts[oldName] != null) {
        const nextLast = { ...lastAmounts, [cleanNew]: lastAmounts[oldName] };
        delete nextLast[oldName];
        setLastAmounts(nextLast);
        localStorage.setItem(SC.userKeyFor(userEmail, 'last_amounts'), JSON.stringify(nextLast));
      }

      setSheetHeaders(headers);
      setColMap(SC.buildColMap(headers));
      showToast(`Renombrado a "${cleanNew}"`);
    } catch (e) {
      showToast(e?.result?.error?.message || 'Error al renombrar columna', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteColumn = async colIdx => {
    const headers = sheetHeaders || SC.SHEET_COLUMNS;
    const colName = headers[colIdx] || `Columna ${colIdx + 1}`;
    if (!confirm(`¿Eliminar la columna "${colName}" de tu Google Sheet? Esta acción borra toda esa columna.`)) return;
    if (sheetGid == null) { showToast('No se encontró el ID de la pestaña', 'error'); return; }

    setLoading(true);
    try {
      await SC.sheetsFetch(config.SHEET_ID, ':batchUpdate', {
        method: 'POST',
        body: JSON.stringify({
          requests: [{
            deleteDimension: { range: { sheetId: sheetGid, dimension: 'COLUMNS', startIndex: colIdx, endIndex: colIdx + 1 } },
          }],
        }),
      });
      const n = SC.normCol(colName);
      const nextCustom = customCats.filter(c => SC.normCol(c) !== n);
      const nextFixed = fixedCats.filter(c => SC.normCol(c) !== n);
      setCustomCats(nextCustom);
      setFixedCats(nextFixed);
      localStorage.setItem(SC.userKeyFor(userEmail, 'custom_categories'), JSON.stringify(nextCustom));
      localStorage.setItem(SC.userKeyFor(userEmail, 'fixed_cats'), JSON.stringify(nextFixed));
      setRows(prev => prev.filter(r => SC.normCol(r.categoria) !== n));
      const nextLast = { ...lastAmounts };
      delete nextLast[colName];
      setLastAmounts(nextLast);
      localStorage.setItem(SC.userKeyFor(userEmail, 'last_amounts'), JSON.stringify(nextLast));

      const refreshed = await fetchSheetData(config.SHEET_ID, config.SHEET_NAME, userEmail, nextFixed, nextCustom);
      setSheetHeaders(refreshed.headers);
      setColMap(refreshed.parsedMap);
      setSheetRows(refreshed.dataRows);
      setSheetColors(refreshed.nextColors);
      showToast(`Columna "${colName}" eliminada`);
    } catch (e) {
      showToast(e?.result?.error?.message || 'Error al eliminar columna', 'error');
    } finally {
      setLoading(false);
    }
  };

  const total = useMemo(
    () => rows.reduce((s, r) => r.categoria === 'Dólares' ? s : s + (parseFloat(r.monto) || 0), 0),
    [rows]
  );
  const sueldoNum = parseFloat(sueldo) || 0;
  const restante = sueldoNum - total;
  const pct = sueldoNum > 0 ? Math.min(100, (total / sueldoNum) * 100) : 0;

  const fixedStatus = useMemo(() => activeFixedCats.map(cat => {
    const row = rows.find(r => r.categoria === cat);
    const isDone = Boolean(row && row.estado === 'listo' && parseFloat(row.monto) > 0);
    return { cat, row, isDone, last: lastAmounts[cat] };
  }), [activeFixedCats, rows, lastAmounts]);

  const historyEntries = useMemo(() => {
    const list = [];
    if (!Array.isArray(sheetRows)) return list;
    sheetRows.forEach(row => {
      const dStr = SC.parseSheetDate(row[0]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return;
      const items = [];
      let rowSum = 0;
      allCats.forEach(col => {
        const idx = SC.getColIdx(col, colMap);
        const val = idx >= 0 ? SC.parseNumeric(row[idx]) : NaN;
        if (!isNaN(val) && val > 0) {
          items.push({ cat: col, val });
          if (col !== 'Dólares') rowSum += val;
        }
      });
      if (items.length > 0) list.push({ date: dStr, items, total: rowSum });
    });
    return list;
  }, [sheetRows, allCats, colMap]);

  const cardReminders = useMemo(
    () => SC.getCreditCardReminders(period.date, new Date(), rows, allCats),
    [period.date, rows, allCats]
  );

  useEffect(() => {
    if (!userEmail) { setSkippedCards([]); return; }
    try {
      const raw = localStorage.getItem(SC.userKeyFor(userEmail, `cards_skipped_${period.date}`));
      const parsed = raw ? JSON.parse(raw) : [];
      setSkippedCards(Array.isArray(parsed) ? parsed : []);
    } catch {
      setSkippedCards([]);
    }
  }, [userEmail, period.date]);

  const skippedSet = useMemo(() => new Set(skippedCards), [skippedCards]);

  const handleToggleSkipCard = cardId => {
    setSkippedCards(prev => {
      const exists = prev.includes(cardId);
      const next = exists ? prev.filter(id => id !== cardId) : [...prev, cardId];
      if (userEmail) {
        localStorage.setItem(SC.userKeyFor(userEmail, `cards_skipped_${period.date}`), JSON.stringify(next));
      }
      showToast(exists ? 'Recordatorio reactivado' : 'Marcada sin deuda en esta quincena');
      return next;
    });
  };

  const pendingCardAlerts = useMemo(
    () => cardReminders.filter(c => !skippedSet.has(c.id) && (c.urgency === 'urgent' || c.urgency === 'soon') && c.rowState !== 'listo'),
    [cardReminders, skippedSet]
  );

  useEffect(() => {
    if (screen !== 'app' || cardsAutoCheckedRef.current || !sheetRows) return;
    if (!autoCardsEnabled) { cardsAutoCheckedRef.current = true; return; }
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (localStorage.getItem(SC.userKeyFor(userEmail, 'cards_dismissed_date')) === todayKey) {
      cardsAutoCheckedRef.current = true;
      return;
    }
    let curSkipped = [];
    try {
      curSkipped = JSON.parse(localStorage.getItem(SC.userKeyFor(userEmail, `cards_skipped_${period.date}`)) || '[]') || [];
    } catch {}
    const hasHighlight = cardReminders.some(c => !curSkipped.includes(c.id) && c.isAutoHighlight && c.rowState !== 'listo');
    if (!hasHighlight) {
      cardsAutoCheckedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      cardsAutoCheckedRef.current = true;
      setModal(cur => cur || 'cards');
    }, 450);
    return () => clearTimeout(timer);
  }, [screen, sheetRows, autoCardsEnabled, userEmail, cardReminders]);

  const handleRegisterCardReminder = async card => {
    setModal(null);
    setActiveTab('pagos');
    const existing = rows.find(r => card.matchCategories.some(mc => SC.normCol(r.categoria) === SC.normCol(mc)));
    if (existing) {
      showToast(`${SC.labelOf(existing.categoria)} ya está en esta quincena`);
      setTimeout(() => document.getElementById('rows-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 140);
      return;
    }
    if (card.categoryExists) {
      handleAddRow(card.categoryToUse, 'pendiente');
      showToast(`${SC.labelOf(card.categoryToUse)} agregado como pendiente`);
    } else {
      await handleAddCustomCategory(null, false, card.categoryToUse);
    }
    setTimeout(() => document.getElementById('rows-list')?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 180);
  };

  const handleDismissCardsToday = () => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    localStorage.setItem(SC.userKeyFor(userEmail, 'cards_dismissed_date'), todayKey);
    setModal(null);
    showToast('Recordatorio pausado por hoy');
  };

  const handleCopySummary = () => {
    const lines = [
      `Pagos — ${period.label}`,
      ...rows.map(r => `• ${SC.labelOf(r.categoria)}: ${r.categoria === 'Dólares' ? 'USD' : 'RD$'} ${SC.fmt(parseFloat(r.monto) || 0)} (${r.estado === 'listo' ? 'Listo' : 'Pendiente'})`),
      `─────────────`,
      `Total: RD$ ${SC.fmt(total)}`,
      `Restante: RD$ ${SC.fmt(restante)}`,
    ];
    navigator.clipboard?.writeText(lines.join('\n')).then(
      () => showToast('Resumen copiado al portapapeles'),
      () => showToast('No se pudo copiar al portapapeles', 'error')
    );
  };

  const handleDownloadCSV = () => {
    const csvRows = [
      ['Quincena', 'Concepto', 'Monto', 'Estado'],
      ...rows.map(r => [period.date, SC.labelOf(r.categoria), r.monto || 0, r.estado]),
      [period.date, 'TOTAL', total, ''],
      [period.date, 'RESTANTE', restante, ''],
    ];
    const csvContent = csvRows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pagos-${period.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Archivo CSV descargado');
  };

  return html`
    <div id="topbar">
      <div class="brand">
        <img src="icons/icon-192.png" alt="Logo" class="brand-icon" style=${{ objectFit: 'cover' }} />
        <h1>Pagos <span>Recurrentes</span></h1>
      </div>
      <div id="user-info" style=${{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button type="button" class="btn-theme" onClick=${() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title="Cambiar tema">
          ${theme === 'dark' ? html`<${Ico.Sun} />` : html`<${Ico.Moon} />`}
        </button>
        ${screen === 'app' && html`
          <button id="btn-help" type="button" onClick=${() => setModal('help')} class="btn-top-sync" title="Cómo funciona la app">
            <${Ico.Help} /> <span>Ayuda</span>
          </button>
          <button id="btn-cards" type="button" onClick=${() => setModal('cards')} class="btn-top-cards" title="Cortes y límites de pago de tarjetas">
            <${Ico.Card} size=${13} /> <span>Tarjetas</span>
            ${pendingCardAlerts.length > 0 && html`<span class="alert-dot" aria-label="Recordatorios activos"></span>`}
          </button>
          <button id="btn-sync-all" type="button" onClick=${handleSyncAll} class="btn-top-sync" title="Sincronizar todo">
            <${Ico.Sync} /> <span>Sincronizar</span>
          </button>
          <button id="btn-cols-menu" type="button" onClick=${() => setModal('cols')} class="btn-top-cols" title="Gestionar columnas">
            <${Ico.Sliders} /> <span>Columnas</span>
          </button>
          <button id="btn-open-sheet" type="button" onClick=${() => setModal('sheet')} class="btn-top-sheet" title="Ver hoja aquí">
            <${Ico.Table} /> <span>Sheet</span>
          </button>
          ${user?.picture && html`<img id="user-avatar" src=${user.picture} alt="" onError=${e => { e.currentTarget.style.display = 'none'; }} />`}
          <span id="user-name" style=${{ fontSize: '12px', color: 'var(--muted)', fontWeight: 500 }}>${user?.given_name || user?.name || ''}</span>
          <button id="btn-signout" onClick=${handleSignOut}>Salir</button>
        `}
      </div>
    </div>

    ${loading && html`
      <div id="loading" class="show">
        <div class="spinner"></div>
        <span style=${{ fontSize: '13px', color: 'var(--muted)' }}>Sincronizando con Google Sheets…</span>
      </div>
    `}

    <div id="toast" class=${toast.show ? `show ${toast.type}` : ''}>${toast.msg}</div>

    ${screen === 'setup' && html`
      <${SetupScreen}
        config=${config}
        onBack=${() => setScreen('auth')}
        onSave=${nextCfg => {
          localStorage.setItem('gcp_client_id', nextCfg.CLIENT_ID);
          localStorage.setItem('sheet_id', nextCfg.SHEET_ID);
          localStorage.setItem('sheet_name', nextCfg.SHEET_NAME);
          setConfig(nextCfg);
          setScreen('auth');
          showToast('Configuración guardada');
        }}
        onError=${msg => showToast(msg, 'error')}
      />
    `}

    ${screen === 'auth' && html`
      <div id="auth-screen">
        <div class="auth-card">
          <img src="icons/icon-192.png" alt="Logo" class="auth-logo" style=${{ objectFit: 'cover' }} />
          <h2>Pagos Recurrentes</h2>
          <p>Control de pagos fijos y variables por quincena, sincronizado directamente con Google Sheets.</p>
          <div style=${{ textAlign: 'left', width: '100%', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '12px', padding: '10px 12px', fontSize: '12px', color: 'var(--muted)', lineHeight: 1.65 }}>
            <div>1. Inicia sesión con tu cuenta de Google</div>
            <div>2. Crea tu hoja en Drive o conecta una existente</div>
            <div>3. Autocompletado automático de últimos montos</div>
          </div>
          <button id="btn-signin" onClick=${handleSignIn}>
            <${GoogleIcon} /> Continuar con Google
          </button>
          <button onClick=${() => setScreen('setup')} class="icon-inline" style=${{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: '12px', cursor: 'pointer', textDecoration: 'underline' }}>
            <${Ico.Sliders} size=${12} /> Configurar Sheet / Client ID
          </button>
          <div style=${{ fontSize: '10px', color: 'var(--muted)', opacity: 0.6 }}>v47 · React 18</div>
        </div>
      </div>
    `}

    ${screen === 'choose' && html`
      <${ChooseSheetScreen}
        user=${user}
        driveApiDisabled=${driveApiDisabled}
        onCreateNew=${async () => {
          setLoading(true);
          try {
            const newId = await SC.createCleanSpreadsheet();
            localStorage.setItem(SC.userKeyFor(userEmail, 'sheet_id'), newId);
            localStorage.setItem(SC.userKeyFor(userEmail, 'sheet_name'), 'Hoja 2');
            await completeSignIn(newId, 'Hoja 2');
            showToast('Hoja creada en tu Google Drive');
          } catch (e) {
            showToast(e.message || 'Error al crear la hoja', 'error');
          } finally {
            setLoading(false);
          }
        }}
        onConnectExisting=${async (sid, sname) => {
          if (!sid) { showToast('Pega el enlace o ID de tu hoja', 'error'); return; }
          localStorage.setItem(SC.userKeyFor(userEmail, 'sheet_id'), sid);
          localStorage.setItem(SC.userKeyFor(userEmail, 'sheet_name'), sname);
          await completeSignIn(sid, sname);
        }}
        onSignOut=${handleSignOut}
      />
    `}

    ${screen === 'app' && html`
      <div id="app-screen">
        ${sheetError && html`
          <div style=${{ background: 'var(--danger-soft)', border: '1px solid rgba(239,68,68,0.4)', color: 'var(--danger)', borderRadius: '12px', padding: '10px 12px', marginBottom: '12px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span class="icon-inline"><${Ico.Alert} /> <strong>Error:</strong> ${sheetError}</span>
            <button class="btn-secondary icon-inline" style=${{ padding: '4px 10px', fontSize: '11px' }} onClick=${handleSyncAll}><${Ico.Sync} size=${12} /> Reintentar</button>
          </div>
        `}

        <div class="seg-tabs">
          <button type="button" class=${`seg-tab ${activeTab === 'pagos' ? 'active' : ''}`} onClick=${() => setActiveTab('pagos')}>
            <${Ico.Card} /> <span>Pagos</span>
          </button>
          <button type="button" class=${`seg-tab ${activeTab === 'analisis' ? 'active' : ''}`} onClick=${() => setActiveTab('analisis')}>
            <${Ico.Chart} /> <span>Análisis</span>
          </button>
          <button type="button" class=${`seg-tab ${activeTab === 'historico' ? 'active' : ''}`} onClick=${() => setActiveTab('historico')}>
            <${Ico.Calendar} /> <span>Histórico</span>
          </button>
        </div>

        <div id="period-bar">
          <button class="btn-period" onClick=${() => handleShiftPeriod(-1)} title="Quincena anterior"><${Ico.ChevL} /></button>
          <div class="period-center">
            <span id="period-label">${period.label}</span>
            ${period.date !== SC.getCurrentPeriod().date && html`
              <button class="btn-today" onClick=${handleGoToToday}>Hoy</button>
            `}
          </div>
          <button class="btn-period" onClick=${() => handleShiftPeriod(1)} title="Quincena siguiente"><${Ico.ChevR} /></button>
        </div>

        ${activeTab === 'pagos' && html`
          <div class="tab-panel" key="tab-pagos">
            ${!onboardingHidden && (!sueldoFixedFlag || fixedStatus.length === 0) && (!sheetRows || sheetRows.length === 0) && html`
              <div class="onboarding-card">
                <div class="onboarding-head">
                  <h3>Primeros pasos</h3>
                  <button type="button" onClick=${() => { localStorage.setItem(SC.userKeyFor(userEmail, 'hide_onboarding'), '1'); setOnboardingHidden(true); }} style=${{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: '11px', cursor: 'pointer' }}>Ocultar</button>
                </div>
                <div class="onboarding-steps">
                  <div class=${`onboarding-step ${sueldoFixedFlag ? 'done' : ''}`}>
                    <span>${sueldoFixedFlag ? 'Listo — ' : '1. '}Escribe tu sueldo abajo y toca <strong>Fijar</strong></span>
                  </div>
                  <div class=${`onboarding-step ${fixedStatus.length > 0 ? 'done' : ''}`}>
                    <span>${fixedStatus.length > 0 ? 'Listo — ' : '2. '}Configura tus pagos fijos</span>
                    ${fixedStatus.length === 0 && html`<button type="button" class="btn-pay-fixed" onClick=${() => setModal('fixed')}>Configurar</button>`}
                  </div>
                  <div class="onboarding-step">
                    <span>3. Agrega tus pagos, marca <strong>Listo / Pendiente</strong> y guarda</span>
                  </div>
                </div>
              </div>
            `}

            <div id="summary-card">
              <div class="summary-hero">
                <div>
                  <div class="hero-label">Restante disponible</div>
                  <div id="summary-restante" class=${`hero-val ${restante >= 0 ? 'val-green' : 'val-red'}`}>RD$ ${SC.fmt(restante)}</div>
                </div>
                <div style=${{ textAlign: 'right' }}>
                  <span class=${`badge-count ${fixedStatus.filter(f => !f.isDone).length === 0 ? 'done' : 'pending'}`}>
                    ${fixedStatus.filter(f => !f.isDone).length === 0 ? 'Fijos completos' : `${fixedStatus.filter(f => !f.isDone).length} fijos pendientes`}
                  </span>
                </div>
              </div>

              <div class="summary-grid">
                <div class="summary-stat">
                  <div style=${{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                    <span class="stat-label">Sueldo quincenal</span>
                    <button type="button" class="icon-inline" onClick=${handleFixSueldo} title="Fijar sueldo por defecto" style=${{ background: 'var(--primary-soft)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', fontSize: '10px', fontWeight: 600, padding: '2px 6px', borderRadius: '6px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      <${Ico.Pin} size=${10} /> Fijar
                    </button>
                  </div>
                  <input class="sueldo-input" type="number" value=${sueldo} onInput=${e => setSueldo(e.target.value)} />
                </div>
                <div class="summary-stat">
                  <span class="stat-label">Total pagos</span>
                  <span id="summary-total" class="stat-val val-white">RD$ ${SC.fmt(total)}</span>
                </div>
              </div>

              <div class="progress-bar">
                <div id="summary-fill" class=${`progress-fill ${restante < 0 ? 'over' : ''}`} style=${{ width: `${pct}%` }}></div>
              </div>
              <div class="progress-labels">
                <span>RD$ 0</span>
                <span id="summary-pct">${Math.round(pct)}% usado</span>
                <span>RD$ ${SC.fmt(sueldoNum)}</span>
              </div>
            </div>

            <div id="cards-alert-strip" class=${`cards-strip ${pendingCardAlerts.length > 0 ? 'has-urgent' : ''}`} onClick=${() => setModal('cards')} role="button" tabIndex="0" onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setModal('cards'); } }}>
              <div class="cards-strip-thumbs" aria-hidden="true">
                ${cardReminders.map(c => html`<img key=${c.id} src=${c.photo} alt="" />`)}
              </div>
              <div class="cards-strip-text">
                <div class="cards-strip-title">
                  <${Ico.Bell} size=${12} />
                  <span>Tarjetas & Cuotas BHD · Qik</span>
                  ${pendingCardAlerts.length > 0 && html`<span class="badge-count pending">${pendingCardAlerts.length} aviso${pendingCardAlerts.length > 1 ? 's' : ''}</span>`}
                </div>
                <div class="cards-strip-sub">
                  ${(() => {
                    const active = cardReminders.filter(c => !skippedSet.has(c.id));
                    return active.length === 0
                      ? 'Todas las tarjetas marcadas sin deuda en esta quincena'
                      : active.map(c => `${c.name}: ${c.dueDateText}`).join(' · ');
                  })()}
                </div>
              </div>
              <span class="cards-strip-cta">Ver</span>
            </div>

            <div class="section-header">
              <div class="section-title"><${Ico.Pin} size=${13} /> Pagos fijos pendientes</div>
              <div style=${{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                ${fixedStatus.length > 0 && html`
                  <span class=${`badge-count ${fixedStatus.filter(f => !f.isDone).length === 0 ? 'done' : 'pending'}`}>
                    ${fixedStatus.filter(f => f.isDone).length}/${fixedStatus.length} listos
                  </span>
                `}
                <button type="button" class="icon-inline" onClick=${() => setModal('fixed')} style=${{ background: 'var(--primary-soft)', border: '1px solid rgba(99,102,241,0.35)', color: '#a5b4fc', fontSize: '11px', fontWeight: 600, padding: '3px 9px', borderRadius: '99px', cursor: 'pointer' }}>
                  <${Ico.Sliders} size=${11} /> ${fixedStatus.length > 0 ? 'Editar fijos' : 'Poner pagos fijos'}
                </button>
              </div>
            </div>
            ${fixedStatus.length > 0 ? html`
              <div id="fixed-list">
                ${fixedStatus.map(f => html`
                  <div key=${f.cat} class=${`fixed-card ${f.isDone ? 'is-done' : 'is-pending'}`}>
                    <div class="fixed-info">
                      <div class="fixed-name">${SC.labelOf(f.cat)}</div>
                      <div class="fixed-last">Último: ${f.last != null ? `RD$ ${SC.fmt(f.last)}` : '—'}</div>
                    </div>
                    ${f.isDone
                      ? html`<span class="fixed-done-tag icon-inline"><${Ico.Check} size=${11} /> Listo</span>`
                      : html`<button class="btn-pay-fixed icon-inline" onClick=${() => handlePayFixed(f.cat)}><${Ico.Plus} size=${11} /> Pagar</button>`
                    }
                  </div>
                `)}
              </div>
            ` : html`
              <div style=${{ textAlign: 'center', color: 'var(--muted)', padding: '16px 12px', fontSize: '12px', background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: '14px', marginBottom: '14px' }}>
                No tienes pagos fijos configurados todavía.
                <div style=${{ marginTop: '8px' }}>
                  <button class="btn-primary icon-inline" style=${{ display: 'inline-flex', width: 'auto', padding: '7px 14px', fontSize: '12px' }} onClick=${() => setModal('fixed')}><${Ico.Pin} size=${12} /> Poner pagos fijos</button>
                </div>
              </div>
            `}

            <div class="section-header">
              <div class="section-title"><${Ico.Card} size=${13} /> Pagos recurrentes</div>
              <span class="badge-count">${rows.length} ítems</span>
            </div>
            <div id="rows-list">
              ${rows.length === 0 ? html`
                <div style=${{ textAlign: 'center', color: 'var(--muted)', padding: '24px 12px', fontSize: '13px', background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: '14px' }}>
                  No hay pagos agregados en esta quincena.<br/>Toca <strong>Pagar</strong> en tus pagos fijos o <strong>Agregar</strong> abajo.
                </div>
              ` : rows.map((r, i) => {
                const last = lastAmounts[r.categoria];
                const isFixed = activeFixedCats.includes(r.categoria);
                const curEstado = r.estado === 'listo' ? 'listo' : 'pendiente';
                return html`
                  <div key=${r.id || i} class=${`expense-row ${curEstado === 'listo' ? 'is-listo' : ''}`}>
                    <div class="row-main">
                      <div>
                        <select value=${r.categoria} onChange=${e => {
                          const val = e.target.value;
                          if (val === '__nueva__') { handleAddCustomCategory(i, false); return; }
                          setRows(prev => prev.map((item, idx) => {
                            if (idx !== i) return item;
                            const oldLast = lastAmounts[item.categoria];
                            const curVal = parseFloat(item.monto);
                            const shouldFill = !item.monto || curVal === 0 || (oldLast != null && curVal === oldLast);
                            return { ...item, categoria: val, monto: shouldFill && lastAmounts[val] != null ? String(lastAmounts[val]) : item.monto };
                          }));
                        }}>
                          ${activeFixedCats.length > 0 && html`
                            <optgroup label="Pagos fijos">
                              ${activeFixedCats.map(c => html`<option key=${c} value=${c}>${SC.labelOf(c)}</option>`)}
                            </optgroup>
                          `}
                          <optgroup label="Variables / Personalizados">
                            ${varCats.map(c => html`<option key=${c} value=${c}>${SC.labelOf(c)}</option>`)}
                          </optgroup>
                          <option value="__nueva__">+ Nuevo campo / columna…</option>
                        </select>
                      </div>
                      <div>
                        <input
                          type="number"
                          step="0.01"
                          value=${r.monto}
                          placeholder=${last != null ? SC.fmt(last) : '0.00'}
                          onInput=${e => {
                            const val = e.target.value;
                            setRows(prev => prev.map((item, idx) => idx === i ? { ...item, monto: val } : item));
                          }}
                        />
                        ${last != null && html`
                          <div class="last-hint" onClick=${() => setRows(prev => prev.map((item, idx) => idx === i ? { ...item, monto: String(last) } : item))}>
                            <${Ico.Undo} size=${11} /> Último: ${SC.fmt(last)}
                          </div>
                        `}
                      </div>
                      <button class="btn-delete" title="Eliminar" onClick=${() => setRows(prev => prev.filter((_, idx) => idx !== i))}><${Ico.Close} /></button>
                    </div>
                    <div class="row-footer">
                      <span class="row-tag icon-inline">${isFixed ? html`<${Ico.Pin} size=${10} /> Fijo` : html`<${Ico.Shuffle} size=${10} /> Variable`}</span>
                      <div class="row-status">
                        <button class=${`status-pill icon-inline ${curEstado === 'listo' ? 'active-listo' : ''}`} onClick=${() => setRows(prev => prev.map((item, idx) => idx === i ? { ...item, estado: 'listo' } : item))}><${Ico.Check} size=${11} /> Listo</button>
                        <button class=${`status-pill icon-inline ${curEstado === 'pendiente' ? 'active-pendiente' : ''}`} onClick=${() => setRows(prev => prev.map((item, idx) => idx === i ? { ...item, estado: 'pendiente' } : item))}><${Ico.Clock} size=${11} /> Pendiente</button>
                      </div>
                    </div>
                  </div>
                `;
              })}
            </div>

            <div id="quick-add">
              <div class="section-title" style=${{ margin: 0 }}><${Ico.Shuffle} size=${13} /> Otros pagos (Variables)</div>
              <div id="quick-grid">
                ${varCats.map(c => html`
                  <button key=${c} class="quick-btn" onClick=${() => handleAddRow(c)}>
                    <span class="qcat">${SC.labelOf(c)}</span>
                    <span class="qamt">${lastAmounts[c] != null ? `${c === 'Dólares' ? 'USD' : 'RD$'} ${SC.fmt(lastAmounts[c])}` : 'Sin monto previo'}</span>
                  </button>
                `)}
                <button class="quick-btn" style=${{ borderStyle: 'dashed', borderColor: 'var(--primary)' }} onClick=${() => handleAddCustomCategory(null, false)}>
                  <span class="qcat" style=${{ color: '#a5b4fc' }}>+ Nuevo campo</span>
                  <span class="qamt">Crea columna en Sheet</span>
                </button>
              </div>
            </div>

            <div class="section-header">
              <div class="section-title"><${Ico.Note} /> Notas</div>
            </div>
            <textarea id="notes-area" rows="2" placeholder="Notas adicionales de esta quincena…" value=${notas} onInput=${e => setNotas(e.target.value)}></textarea>
          </div>
        `}

        ${activeTab === 'analisis' && html`
          <${AnalyticsTab}
            rows=${rows}
            total=${total}
            sueldo=${sueldoNum}
            restante=${restante}
            historyEntries=${historyEntries}
            onCopyWhatsApp=${handleCopySummary}
            onDownloadCSV=${handleDownloadCSV}
          />
        `}

        ${activeTab === 'historico' && html`
          <${HistoryTab}
            period=${period}
            rows=${rows}
            total=${total}
            restante=${restante}
            lastAmounts=${lastAmounts}
            historyEntries=${historyEntries}
            onJumpDate=${handleJumpToDate}
          />
        `}
      </div>
    `}

    ${screen === 'app' && activeTab === 'pagos' && html`
      <div id="bottom-bar">
        <div class="bottom-inner">
          <button class="btn-primary" onClick=${() => handleAddRow()}><${Ico.Plus} /> Agregar</button>
          <button class="btn-secondary" onClick=${handleApplyAllLasts} title="Rellenar con los últimos montos"><${Ico.Undo} /> Últimos</button>
          <button class="btn-primary btn-save" onClick=${handleSaveToSheet} disabled=${saving}>
            <${Ico.Save} /> ${saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    `}

    ${modal === 'sheet' && html`
      <${SheetModal}
        sheetName=${config.SHEET_NAME}
        headers=${sheetHeaders || SC.SHEET_COLUMNS}
        rows=${sheetRows || []}
        colors=${sheetColors}
        activeDate=${period.date}
        onRefresh=${handleSyncAll}
        onClose=${() => setModal(null)}
        onJumpDate=${handleJumpToDate}
        onDeleteCol=${handleDeleteColumn}
      />
    `}

    ${modal === 'cols' && html`
      <${ColumnsModal}
        headers=${sheetHeaders || SC.SHEET_COLUMNS}
        onAdd=${name => handleAddCustomCategory(null, false, name)}
        onRename=${handleRenameColumn}
        onDelete=${handleDeleteColumn}
        onClose=${() => setModal(null)}
      />
    `}

    ${modal === 'fixed' && html`
      <${FixedModal}
        allCats=${allCats}
        fixedCats=${activeFixedCats}
        lastAmounts=${lastAmounts}
        onToggle=${cat => {
          const n = SC.normCol(cat);
          const exists = activeFixedCats.some(c => SC.normCol(c) === n);
          const next = exists ? activeFixedCats.filter(c => SC.normCol(c) !== n) : [...activeFixedCats, cat];
          setFixedCats(next);
          localStorage.setItem(SC.userKeyFor(userEmail, 'fixed_cats'), JSON.stringify(next));
        }}
        onAddFixed=${name => handleAddCustomCategory(null, true, name)}
        onClose=${() => setModal(null)}
      />
    `}

    ${modal === 'help' && html`<${HelpModal} onClose=${() => setModal(null)} />`}

    ${modal === 'cards' && html`
      <${CardsModal}
        periodLabel=${period.label}
        cards=${cardReminders}
        skippedIds=${skippedCards}
        autoEnabled=${autoCardsEnabled}
        onToggleAuto=${next => {
          setAutoCardsEnabled(next);
          localStorage.setItem(SC.userKeyFor(userEmail, 'cards_auto'), next ? '1' : '0');
        }}
        onToggleSkip=${handleToggleSkipCard}
        onRegister=${handleRegisterCardReminder}
        onDismissToday=${handleDismissCardsToday}
        onClose=${() => setModal(null)}
      />
    `}

    <footer id="creator-footer" class=${`creator-footer ${screen === 'app' && activeTab === 'pagos' ? 'with-bottom-bar' : ''}`}>
      <a href="https://github.com/UnknownRD" target="_blank" rel="noopener noreferrer" class="creator-link" title="GitHub de UnknownRD">
        <${GitHubIcon} />
        <span>Creado por <strong>UnknownRD</strong> × <strong>Antigravity</strong></span>
      </a>
    </footer>
  `;
}

// ── Subcomponentes React ─────────────────────────────────────────
function SetupScreen({ config, onBack, onSave, onError }) {
  const [sid, setSid] = useState(config.SHEET_ID || '');
  const [sname, setSname] = useState(config.SHEET_NAME || 'Hoja 2');
  const [cid, setCid] = useState(config.CLIENT_ID || '');

  const handleSave = () => {
    let cleanSid = sid.trim();
    const m = cleanSid.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (m) cleanSid = m[1];
    if (!cid.trim() || !cleanSid) { onError('Completa Client ID y Sheet ID'); return; }
    onSave({ CLIENT_ID: cid.trim(), SHEET_ID: cleanSid, SHEET_NAME: sname.trim() || 'Hoja 2' });
  };

  return html`
    <div id="setup-screen">
      <div style=${{ textAlign: 'center', padding: '16px 0 20px' }}>
        <div style=${{ display: 'inline-flex', padding: '12px', borderRadius: '14px', background: 'var(--primary-soft)', color: 'var(--primary)' }}><${Ico.Sliders} size=${28} /></div>
        <h2 style=${{ fontSize: '18px', fontWeight: 700, marginTop: '10px' }}>Configuración inicial</h2>
        <p style=${{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px' }}>Conecta tu Google Sheet una sola vez</p>
      </div>
      <div class="setup-card">
        <h3>1. ID de tu Google Sheet</h3>
        <p>Está en la URL de tu hoja: <code>docs.google.com/spreadsheets/d/[ID]/edit</code></p>
        <input type="text" value=${sid} onInput=${e => setSid(e.target.value)} placeholder="1BxiMVs0..." />
      </div>
      <div class="setup-card">
        <h3>2. Nombre de la pestaña</h3>
        <input type="text" value=${sname} onInput=${e => setSname(e.target.value)} placeholder="Hoja 2" />
      </div>
      <div class="setup-card">
        <h3>3. Google Cloud Client ID</h3>
        <input type="text" value=${cid} onInput=${e => setCid(e.target.value)} placeholder="123456...apps.googleusercontent.com" />
      </div>
      <div style=${{ display: 'flex', gap: '8px' }}>
        <button class="btn-secondary" style=${{ flex: 1 }} onClick=${onBack}>Volver</button>
        <button class="btn-primary" style=${{ flex: 2 }} onClick=${handleSave}>Guardar y continuar</button>
      </div>
    </div>
  `;
}

function ChooseSheetScreen({ user, driveApiDisabled, onCreateNew, onConnectExisting, onSignOut }) {
  const [sid, setSid] = useState('');
  const [sname, setSname] = useState('Hoja 2');
  return html`
    <div id="choose-sheet-screen" style=${{ padding: '20px 16px 40px', maxWidth: '520px', margin: '0 auto' }}>
      <div style=${{ textAlign: 'center', padding: '16px 0 20px' }}>
        <div style=${{ display: 'inline-flex', padding: '12px', borderRadius: '14px', background: 'var(--primary-soft)', color: 'var(--primary)' }}><${Ico.Table} size=${28} /></div>
        <h2 style=${{ fontSize: '18px', fontWeight: 700, marginTop: '10px' }}>Conecta tu Hoja de Cálculo</h2>
        <p style=${{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px' }}>
          ${user?.email ? `Sesión iniciada como ${user.email}` : 'Sesión iniciada'}
          ${driveApiDisabled && html`<br/><span style=${{ color: 'var(--warning)' }}>Activa "Google Drive API" en Google Cloud para detectar tu hoja en otros dispositivos.</span>`}
        </p>
      </div>
      <div class="setup-card">
        <h3>Opción 1: Crear hoja nueva automáticamente</h3>
        <p>Crea una hoja limpia en <strong>tu Google Drive</strong> (Fecha, Total, Sueldo, Restante y Notas).</p>
        <button class="btn-primary" style=${{ width: '100%', marginTop: '12px' }} onClick=${onCreateNew}><${Ico.Plus} /> Crear hoja nueva</button>
      </div>
      <div class="setup-card">
        <h3>Opción 2: Conectar una hoja existente</h3>
        <input type="text" value=${sid} onInput=${e => setSid(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." />
        <input type="text" value=${sname} onInput=${e => setSname(e.target.value)} placeholder="Hoja 2" style=${{ marginTop: '8px' }} />
        <button class="btn-secondary" style=${{ width: '100%', marginTop: '10px' }} onClick=${() => {
          const m = sid.trim().match(/\/d\/([a-zA-Z0-9-_]+)/);
          onConnectExisting(m ? m[1] : sid.trim(), sname.trim() || 'Hoja 2');
        }}><${Ico.Link} /> Conectar esta hoja</button>
      </div>
      <div style=${{ textAlign: 'center', marginTop: '12px' }}>
        <button onClick=${onSignOut} style=${{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: '12px', cursor: 'pointer', textDecoration: 'underline' }}>
          Cerrar sesión / Cambiar de cuenta Google
        </button>
      </div>
    </div>
  `;
}

function AnalyticsTab({ rows, total, sueldo, restante, historyEntries, onCopyWhatsApp, onDownloadCSV }) {
  const breakdown = useMemo(() => {
    const map = {};
    rows.forEach(r => {
      if (r.categoria === 'Dólares') return;
      const val = parseFloat(r.monto) || 0;
      if (val > 0) map[r.categoria] = (map[r.categoria] || 0) + val;
    });
    return Object.entries(map)
      .map(([cat, val]) => ({ cat, val, pct: total > 0 ? (val / total) * 100 : 0 }))
      .sort((a, b) => b.val - a.val);
  }, [rows, total]);

  const recentTrend = historyEntries.slice(-8);
  const maxTrend = Math.max(1, ...recentTrend.map(h => h.total));
  const avgHistory = recentTrend.length > 0
    ? recentTrend.reduce((s, h) => s + h.total, 0) / recentTrend.length
    : total;
  const topExpense = breakdown[0];
  const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];

  return html`
    <div class="tab-panel" key="tab-analisis">
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Promedio quincena</div>
          <div class="kpi-val">RD$ ${SC.fmt(avgHistory)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Mayor gasto</div>
          <div class="kpi-val">${topExpense ? SC.labelOf(topExpense.cat) : '—'}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Disponible</div>
          <div class="kpi-val" style=${{ color: restante >= 0 ? 'var(--success)' : 'var(--danger)' }}>
            ${sueldo > 0 ? `${Math.round((restante / sueldo) * 100)}%` : '—'}
          </div>
        </div>
      </div>

      <div class="analytics-card">
        <h3 class="icon-inline"><${Ico.Chart} /> Distribución de esta quincena</h3>
        ${breakdown.length === 0 ? html`
          <div style=${{ color: 'var(--muted)', fontSize: '12px', textAlign: 'center', padding: '16px' }}>Agrega pagos en la pestaña Pagos para ver la distribución.</div>
        ` : breakdown.map((item, idx) => html`
          <div key=${item.cat} class="bar-row">
            <div class="bar-meta">
              <span><strong>${SC.labelOf(item.cat)}</strong></span>
              <span>RD$ ${SC.fmt(item.val)} (${Math.round(item.pct)}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style=${{ width: `${item.pct}%`, background: palette[idx % palette.length], animationDelay: `${idx * 0.05}s` }}></div>
            </div>
          </div>
        `)}
      </div>

      <div class="analytics-card">
        <h3 class="icon-inline"><${Ico.Calendar} /> Tendencia últimas ${recentTrend.length} quincenas</h3>
        ${recentTrend.length === 0 ? html`
          <div style=${{ color: 'var(--muted)', fontSize: '12px', textAlign: 'center', padding: '16px' }}>Sin histórico suficiente para graficar.</div>
        ` : html`
          <svg class="trend-svg" viewBox="0 0 360 140" preserveAspectRatio="none">
            ${recentTrend.map((h, i) => {
              const slotW = 360 / recentTrend.length;
              const barW = Math.min(28, slotW * 0.56);
              const barH = Math.max(6, (h.total / maxTrend) * 96);
              const x = i * slotW + (slotW - barW) / 2;
              const y = 110 - barH;
              return html`
                <g key=${h.date}>
                  <rect x=${x} y=${y} width=${barW} height=${barH} rx="5" fill="var(--primary)" opacity="0.88" />
                  <text x=${x + barW / 2} y="128" text-anchor="middle" font-size="9" fill="var(--muted)">${h.date.slice(5)}</text>
                  <text x=${x + barW / 2} y=${y - 4} text-anchor="middle" font-size="8.5" fill="var(--text)">${Math.round(h.total / 1000)}k</text>
                </g>
              `;
            })}
          </svg>
        `}
      </div>

      <div class="export-row">
        <button type="button" class="btn-secondary" style=${{ flex: 1 }} onClick=${onCopyWhatsApp}><${Ico.Copy} /> Copiar resumen</button>
        <button type="button" class="btn-secondary" style=${{ flex: 1 }} onClick=${onDownloadCSV}><${Ico.Download} /> Exportar CSV</button>
      </div>
    </div>
  `;
}

function HistoryTab({ period, rows, total, restante, lastAmounts, historyEntries, onJumpDate }) {
  const [query, setQuery] = useState('');
  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return historyEntries;
    return historyEntries.filter(h =>
      h.date.includes(q) || h.items.some(it => SC.labelOf(it.cat).toLowerCase().includes(q))
    );
  }, [historyEntries, query]);

  return html`
    <div class="tab-panel" key="tab-historico">
      <div class="section-header">
        <div class="section-title"><${Ico.List} /> Resumen de esta quincena</div>
        <span class="badge-count">${period.label}</span>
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
              ${rows.length === 0 ? html`
                <tr><td colspan="3" style=${{ textAlign: 'center', color: 'var(--muted)', padding: '16px' }}>No hay pagos registrados en esta quincena.</td></tr>
              ` : rows.map((r, i) => {
                const amt = parseFloat(r.monto) || 0;
                const last = lastAmounts[r.categoria];
                let diffNode = html`<span class="diff-eq">—</span>`;
                if (last != null && amt > 0) {
                  const diff = amt - last;
                  if (Math.abs(diff) < 0.01) diffNode = html`<span class="diff-eq">= igual</span>`;
                  else if (diff > 0) diffNode = html`<span class="diff-up">+${SC.fmt(diff)}</span>`;
                  else diffNode = html`<span class="diff-down">${SC.fmt(diff)}</span>`;
                }
                return html`
                  <tr key=${r.id || i}>
                    <td><strong>${SC.labelOf(r.categoria)}</strong></td>
                    <td class="text-right">${r.categoria === 'Dólares' ? 'USD' : 'RD$'} ${SC.fmt(amt)}</td>
                    <td class="text-right">${diffNode}</td>
                  </tr>
                `;
              })}
            </tbody>
            ${rows.length > 0 && html`
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td class="text-right">RD$ ${SC.fmt(total)}</td>
                  <td class=${`text-right ${restante >= 0 ? 'val-green' : 'val-red'}`}>Rest: ${SC.fmt(restante)}</td>
                </tr>
              </tfoot>
            `}
          </table>
        </div>
      </div>

      <div class="section-header">
        <div class="section-title"><${Ico.Calendar} /> Histórico de quincenas</div>
        <span class="badge-count">${filteredHistory.length} registros</span>
      </div>
      <div class="input-search-wrap" style=${{ marginBottom: '10px' }}>
        <${Ico.Search} />
        <input
          type="text"
          value=${query}
          onInput=${e => setQuery(e.target.value)}
          placeholder="Buscar por fecha o concepto…"
          style=${{ width: '100%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '9px 12px', color: 'var(--text)', fontSize: '13px', outline: 'none' }}
        />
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
              ${filteredHistory.length === 0 ? html`
                <tr><td colspan="3" style=${{ textAlign: 'center', color: 'var(--muted)', padding: '16px' }}>Sin resultados.</td></tr>
              ` : filteredHistory.map(h => html`
                <tr key=${h.date} class=${`clickable ${SC.sameQuincena(h.date, period.date) ? 'active-period' : ''}`} onClick=${() => onJumpDate(h.date)}>
                  <td style=${{ whiteSpace: 'nowrap' }}><strong>${h.date}</strong></td>
                  <td>
                    ${h.items.map(it => html`<span key=${it.cat} class="chip-mini">${SC.labelOf(it.cat)}: ${SC.fmt(it.val)}</span>`)}
                  </td>
                  <td class="text-right" style=${{ whiteSpace: 'nowrap' }}><strong>RD$ ${SC.fmt(h.total)}</strong></td>
                </tr>
              `)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function SheetModal({ sheetName, headers, rows, colors, activeDate, onRefresh, onClose, onJumpDate, onDeleteCol }) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const cleanQ = q.trim().toLowerCase();
    const mapped = rows.map((r, i) => ({ row: r, rIdx: i }));
    if (!cleanQ) return mapped;
    return mapped.filter(({ row }) => SC.parseSheetDate(row[0]).includes(cleanQ) || row.some(c => String(c ?? '').toLowerCase().includes(cleanQ)));
  }, [rows, q]);

  return html`
    <div id="sheet-modal" class="sheet-modal" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet-modal-box">
        <div class="sheet-modal-head">
          <div>
            <h3 class="icon-inline"><${Ico.Table} size=${16} /> Hoja de cálculo <span class="badge-count" style=${{ marginLeft: '6px' }}>${sheetName}</span></h3>
            <p style=${{ fontSize: '11px', color: 'var(--muted)' }}>Toca cualquier fila con fecha para editar esa quincena</p>
          </div>
          <div style=${{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button class="btn-secondary" style=${{ padding: '6px 10px', fontSize: '12px' }} onClick=${onRefresh} title="Actualizar"><${Ico.Sync} /></button>
            <button class="btn-secondary" style=${{ padding: '6px 10px', fontSize: '12px' }} onClick=${onClose}><${Ico.Close} /> Cerrar</button>
          </div>
        </div>
        <div class="sheet-modal-toolbar">
          <div class="input-search-wrap">
            <${Ico.Search} />
            <input type="text" value=${q} onInput=${e => setQ(e.target.value)} placeholder="Filtrar por fecha, nota o monto…" />
          </div>
        </div>
        <div class="sheet-modal-body">
          ${filtered.length === 0 ? html`
            <div style=${{ textAlign: 'center', color: 'var(--muted)', padding: '32px', fontSize: '13px' }}>No hay filas que coincidan con el filtro.</div>
          ` : html`
            <table class="sheet-grid-table">
              <thead>
                <tr>
                  <th class="sticky-col">Fecha</th>
                  ${headers.slice(1).map((h, idx) => html`
                    <th key=${idx}>
                      <div style=${{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span>${h || `Col ${idx + 2}`}</span>
                        <button onClick=${e => { e.stopPropagation(); onDeleteCol(idx + 1); }} title="Eliminar columna" style=${{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '13px', lineHeight: 1, padding: '0 2px' }}>×</button>
                      </div>
                    </th>
                  `)}
                </tr>
              </thead>
              <tbody>
                ${filtered.map(({ row, rIdx }) => {
                  const dStr = SC.parseSheetDate(row[0]);
                  const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(dStr);
                  return html`
                    <tr key=${rIdx} class=${`${hasDate ? 'clickable' : ''} ${hasDate && SC.sameQuincena(dStr, activeDate) ? 'active-period' : ''}`} onClick=${() => { if (hasDate) onJumpDate(dStr); }}>
                      <td class="sticky-col">${hasDate ? dStr : (row[0] ?? '')}</td>
                      ${headers.slice(1).map((_, idx) => {
                        const cIdx = idx + 1;
                        const val = row[cIdx];
                        const st = colors?.[`${rIdx}:${cIdx}`];
                        const bgStyle = st === 'listo' ? { background: 'rgba(16,185,129,0.16)' } : st === 'pendiente' ? { background: 'rgba(245,158,11,0.18)' } : {};
                        if (val == null || val === '') return html`<td key=${cIdx} style=${{ color: 'var(--muted)', ...bgStyle }}>—</td>`;
                        if (typeof val === 'number') return html`<td key=${cIdx} class="text-right" style=${bgStyle}>${SC.fmt(val)}</td>`;
                        return html`<td key=${cIdx} style=${bgStyle}>${String(val)}</td>`;
                      })}
                    </tr>
                  `;
                })}
              </tbody>
            </table>
          `}
        </div>
      </div>
    </div>
  `;
}

function ColumnsModal({ headers, onAdd, onRename, onDelete, onClose }) {
  const [newName, setNewName] = useState('');
  const [drafts, setDrafts] = useState({});
  const editableItems = useMemo(() => headers
    .map((h, idx) => ({ name: String(h || '').trim(), idx }))
    .filter(item => item.idx > 0 && item.name && !SC.SYSTEM_COLUMNS.has(SC.normCol(item.name))), [headers]);

  return html`
    <div id="cols-modal" class="sheet-modal" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet-modal-box" style=${{ maxWidth: '520px' }}>
        <div class="sheet-modal-head">
          <div>
            <h3 class="icon-inline"><${Ico.Sliders} size=${16} /> Gestionar columnas</h3>
            <p style=${{ fontSize: '11px', color: 'var(--muted)' }}>Agrega, renombra o elimina columnas de tu Google Sheet</p>
          </div>
          <button class="btn-secondary" style=${{ padding: '6px 10px', fontSize: '12px' }} onClick=${onClose}><${Ico.Close} /> Cerrar</button>
        </div>
        <div class="sheet-modal-toolbar" style=${{ display: 'flex', gap: '8px' }}>
          <input id="new-col-name" type="text" value=${newName} onInput=${e => setNewName(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && newName.trim()) { onAdd(newName); setNewName(''); } }} placeholder="Nombre de nueva columna (ej: Agua, Gimnasio)…" />
          <button class="btn-primary" style=${{ flex: '0 0 auto', padding: '8px 14px' }} onClick=${() => { if (newName.trim()) { onAdd(newName); setNewName(''); } }}><${Ico.Plus} /> Agregar</button>
        </div>
        <div class="sheet-modal-body" style=${{ padding: '12px 16px' }}>
          ${editableItems.length === 0 ? html`
            <div style=${{ textAlign: 'center', color: 'var(--muted)', padding: '20px', fontSize: '13px' }}>No hay columnas editables cargadas.</div>
          ` : editableItems.map(item => html`
            <div key=${item.idx} class="col-mgr-row">
              <input
                type="text"
                value=${drafts[item.idx] !== undefined ? drafts[item.idx] : item.name}
                onInput=${e => setDrafts(prev => ({ ...prev, [item.idx]: e.target.value }))}
              />
              <button class="btn-secondary" style=${{ padding: '6px 10px', fontSize: '12px' }} onClick=${() => onRename(item.idx, drafts[item.idx] !== undefined ? drafts[item.idx] : item.name)}><${Ico.Save} size=${12} /> Guardar</button>
              <button class="btn-delete" title="Eliminar columna" onClick=${() => onDelete(item.idx)}><${Ico.Trash} /></button>
            </div>
          `)}
        </div>
      </div>
    </div>
  `;
}

function FixedModal({ allCats, fixedCats, lastAmounts, onToggle, onAddFixed, onClose }) {
  const [newName, setNewName] = useState('');
  const fixedSet = useMemo(() => new Set(fixedCats.map(SC.normCol)), [fixedCats]);

  return html`
    <div id="fixed-modal" class="sheet-modal" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet-modal-box" style=${{ maxWidth: '480px' }}>
        <div class="sheet-modal-head">
          <div>
            <h3 class="icon-inline"><${Ico.Pin} size=${16} /> Configurar pagos fijos</h3>
            <p style=${{ fontSize: '11px', color: 'var(--muted)' }}>Elige cuáles son fijos o agrega uno nuevo</p>
          </div>
          <button class="btn-secondary" style=${{ padding: '6px 10px', fontSize: '12px' }} onClick=${onClose}><${Ico.Check} /> Listo</button>
        </div>
        <div class="sheet-modal-toolbar" style=${{ display: 'flex', gap: '8px' }}>
          <input id="new-fixed-name" type="text" value=${newName} onInput=${e => setNewName(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && newName.trim()) { onAddFixed(newName); setNewName(''); } }} placeholder="Nuevo pago fijo (ej: Luz, Agua, Casa)…" />
          <button class="btn-primary" style=${{ flex: '0 0 auto', padding: '8px 14px' }} onClick=${() => { if (newName.trim()) { onAddFixed(newName); setNewName(''); } }}><${Ico.Plus} /> Agregar</button>
        </div>
        <div class="sheet-modal-body" style=${{ padding: '12px 16px' }}>
          ${allCats.length === 0 ? html`
            <div style=${{ textAlign: 'center', color: 'var(--muted)', padding: '20px', fontSize: '13px' }}>Escribe arriba el nombre de tu primer pago fijo y toca <strong>Agregar</strong>.</div>
          ` : allCats.map(cat => {
            const isFixed = fixedSet.has(SC.normCol(cat));
            return html`
              <div key=${cat} class="col-mgr-row" style=${{ justifyContent: 'space-between' }}>
                <div>
                  <div style=${{ fontSize: '13px', fontWeight: 600 }}>${SC.labelOf(cat)}</div>
                  <div style=${{ fontSize: '11px', color: 'var(--muted)' }}>
                    ${lastAmounts[cat] != null ? `Último: RD$ ${SC.fmt(lastAmounts[cat])}` : 'Sin monto previo'}
                  </div>
                </div>
                <button type="button" onClick=${() => onToggle(cat)} class=${`status-pill icon-inline ${isFixed ? 'active-listo' : ''}`} style=${{ padding: '6px 12px' }}>
                  ${isFixed ? html`<${Ico.Pin} size=${11} /> Fijo` : 'Marcar fijo'}
                </button>
              </div>
            `;
          })}
        </div>
      </div>
    </div>
  `;
}

function HelpModal({ onClose }) {
  return html`
    <div id="help-modal" class="sheet-modal" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet-modal-box" style=${{ maxWidth: '520px' }}>
        <div class="sheet-modal-head">
          <div>
            <h3 class="icon-inline"><${Ico.Help} size=${16} /> Cómo funciona la app</h3>
            <p style=${{ fontSize: '11px', color: 'var(--muted)' }}>Guía rápida de uso</p>
          </div>
          <button class="btn-secondary" style=${{ padding: '6px 10px', fontSize: '12px' }} onClick=${onClose}><${Ico.Close} /> Cerrar</button>
        </div>
        <div class="sheet-modal-body" style=${{ padding: '14px 16px', fontSize: '13px', lineHeight: 1.6 }}>
          <div class="setup-card">
            <h3>1. Configura tu sueldo y pagos fijos</h3>
            <p>Escribe tu sueldo quincenal y toca <strong>Fijar</strong>. Luego toca <strong>Poner pagos fijos</strong> para elegir los gastos que repites cada quincena.</p>
          </div>
          <div class="setup-card">
            <h3>2. Registra pagos con el último monto</h3>
            <p>Al tocar <strong>Pagar</strong>, <strong>Agregar</strong> o <strong>Últimos</strong>, se rellena el último monto registrado.</p>
          </div>
          <div class="setup-card">
            <h3>3. Estados y colores en Google Sheets</h3>
            <p>Cada pago debe marcarse como <strong>Listo</strong> (verde en tu Sheet) o <strong>Pendiente</strong> (amarillo).</p>
          </div>
          <div class="setup-card" style=${{ marginBottom: 0 }}>
            <h3>4. Análisis, Tarjetas y Columnas</h3>
            <p>Usa <strong>Análisis</strong> para gráficos y exportación, <strong>Tarjetas</strong> para fechas de corte/pago (BHD y Qik), y <strong>Columnas</strong> / <strong>Sheet</strong> para tu hoja.</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function CardsModal({ periodLabel, cards, skippedIds = [], autoEnabled, onToggleAuto, onToggleSkip, onRegister, onDismissToday, onClose }) {
  const skippedSet = new Set(skippedIds);
  const orderedCards = [...cards].sort((a, b) => Number(skippedSet.has(a.id)) - Number(skippedSet.has(b.id)));

  return html`
    <div id="cards-modal" class="sheet-modal" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet-modal-box cards-modal-box" style=${{ maxWidth: '660px' }}>
        <div class="sheet-modal-head cards-modal-head">
          <div>
            <h3 class="icon-inline"><${Ico.Card} size=${16} /> Tarjetas de Crédito y Cuotas <span class="badge-count" style=${{ marginLeft: '4px' }}>${periodLabel}</span></h3>
            <p style=${{ fontSize: '11px', color: 'var(--muted)' }}>Cortes, límites de pago y opción de obviar si no debes</p>
          </div>
          <button type="button" class="btn-secondary" style=${{ flex: '0 0 auto', width: 'auto', padding: '6px 10px', fontSize: '12px' }} onClick=${onClose}><${Ico.Close} /> Cerrar</button>
        </div>

        <div class="sheet-modal-body" style=${{ padding: '14px 16px' }}>
          <div class="cards-modal-grid">
            ${orderedCards.map(card => {
              const isSkipped = skippedSet.has(card.id);
              return html`
                <div key=${card.id} class=${`credit-reminder-card accent-${card.accent} urgency-${isSkipped ? 'skipped' : card.urgency} ${isSkipped ? 'is-skipped' : ''}`}>
                  <div class="credit-card-photo-wrap">
                    <img src=${card.photo} alt=${card.name} />
                    <span class="credit-bank-chip">${card.bank}</span>
                    ${isSkipped ? html`
                      <span class="credit-skipped-chip">Sin deuda</span>
                    ` : card.rowState === 'listo' ? html`
                      <span class="credit-paid-chip icon-inline"><${Ico.Check} size=${11} /> Pagado</span>
                    ` : card.rowState === 'pendiente' ? html`
                      <span class="credit-pending-chip icon-inline"><${Ico.Clock} size=${11} /> Pendiente</span>
                    ` : null}
                  </div>

                  <div class="credit-card-body">
                    <div class="credit-card-top">
                      <div>
                        <h4>${card.name}</h4>
                        <span class=${`credit-status-pill urgency-${isSkipped ? 'skipped' : card.urgency}`}>
                          ${isSkipped ? 'Sin deuda · Obviada esta quincena' : card.badge}
                        </span>
                      </div>
                    </div>

                    ${!isSkipped && html`
                      <div class="credit-meta-grid">
                        ${card.cutDay ? html`
                          <div class="credit-meta-box is-cut">
                            <span class="credit-meta-lbl">Corte mensual</span>
                            <strong class="credit-meta-val">${card.cutDateText}</strong>
                            <span class="credit-meta-sub">${card.cutRuleText}</span>
                          </div>
                        ` : html`
                          <div class="credit-meta-box is-cut">
                            <span class="credit-meta-lbl">Tipo de compromiso</span>
                            <strong class="credit-meta-val">Cuotas mensuales</strong>
                            <span class="credit-meta-sub">Recordatorio anticipado</span>
                          </div>
                        `}
                        <div class="credit-meta-box is-due">
                          <span class="credit-meta-lbl">Fecha límite de pago</span>
                          <strong class="credit-meta-val">${card.dueDateText}</strong>
                          <span class="credit-meta-sub">${card.dueRuleText}</span>
                        </div>
                      </div>

                      <p class="credit-card-desc">${card.desc}</p>
                    `}

                    <div class="credit-card-actions">
                      ${!isSkipped && (card.rowState === 'listo' ? html`
                        <button type="button" class="btn-secondary" style=${{ padding: '7px 12px', fontSize: '12px', flex: '0 0 auto', width: 'auto' }} onClick=${() => onRegister(card)}>
                          <${Ico.Check} size=${12} /> Listo en quincena (${SC.fmt(card.rowAmount)})
                        </button>
                      ` : html`
                        <button type="button" class="btn-primary btn-card-cta" style=${{ padding: '7px 12px', fontSize: '12px', flex: '0 0 auto', width: 'auto' }} onClick=${() => onRegister(card)}>
                          <${Ico.Plus} size=${12} /> ${card.rowState === 'pendiente' ? `Ir a pagar (${SC.labelOf(card.categoryToUse)})` : `Registrar en "${SC.labelOf(card.categoryToUse)}"`}
                        </button>
                      `)}
                      <button
                        type="button"
                        class=${`btn-skip-card ${isSkipped ? 'is-reactivate' : ''}`}
                        onClick=${() => onToggleSkip(card.id)}
                      >
                        ${isSkipped ? 'Reactivar recordatorio' : 'No debo (Obviar)'}
                      </button>
                    </div>
                  </div>
                </div>
              `;
            })}
          </div>
        </div>

        <div class="cards-modal-foot">
          <label class="cards-auto-toggle">
            <input type="checkbox" checked=${autoEnabled} onChange=${e => onToggleAuto(e.target.checked)} />
            <span>Mostrar alerta automática al iniciar</span>
          </label>
          <div style=${{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" class="btn-secondary" style=${{ padding: '7px 12px', fontSize: '12px', flex: '0 0 auto', width: 'auto' }} onClick=${onDismissToday}>
              No recordar hoy
            </button>
            <button type="button" class="btn-primary" style=${{ padding: '7px 14px', fontSize: '12px', flex: '0 0 auto', width: 'auto' }} onClick=${onClose}>
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
