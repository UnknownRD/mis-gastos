# Mis Gastos Quincenales 💸

PWA para controlar pagos y gastos quincenales, conectada con Google Sheets.

## 🚀 Deploy en GitHub Pages

1. Crea un repositorio en GitHub (público, nombre: `mis-gastos`)
2. Sube todos estos archivos al repositorio
3. Ve a **Settings → Pages → Source: main branch → / (root)**
4. Tu app estará en: `https://[tu-usuario].github.io/mis-gastos`

## ⚙️ Configuración

Al abrir la app por primera vez, se te pedirá:
- **Sheet ID**: el ID de tu Google Sheet (está en la URL)
- **Google Client ID**: de Google Cloud Console

Ver instrucciones detalladas dentro de la app (pantalla de configuración).

## 📱 Instalar en Android

1. Abre la URL en Chrome para Android
2. Toca el menú (⋮) → **"Agregar a pantalla de inicio"**
3. Se instala como app nativa

## 🗂️ Estructura

```
mis-gastos/
├── index.html      ← App principal
├── app.js          ← Lógica + Google Sheets API
├── styles.css      ← Estilos
├── sw.js           ← Service Worker (offline)
├── manifest.json   ← PWA manifest
└── icons/
    ├── icon-192.png
    └── icon-512.png
```
