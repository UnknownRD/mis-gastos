# Pagos Recurrentes — PWA 💵

Aplicación web progresiva (**PWA**) personal para controlar pagos recurrentes por quincena, conectada directamente con **Google Sheets** sin necesidad de backend.

🌐 **URL publicada:** https://unknownrd.github.io/mis-gastos/

---

## ✨ Funcionalidades principales

- **Último monto automático:** al agregar cualquier categoría, toma automáticamente el último monto registrado en tu hoja de cálculo (con un botón rápido `↩ Último` para aplicarlo en cualquier momento).
- **Listado de pagos fijos pendientes (`📌`):** muestra el progreso (`X/7 listos`) de tus 7 pagos fijos (**Mami, Cuotas, Casa, Internet, Transporte, Supermercado, Ahorros**) con un botón **`+ Pagar`** que los agrega marcados como listos.
- **Pagos variables (`🔀`):** accesos rápidos para **Tarjeta, Préstamo, Crediclick, Tarjeta de crédito, Dólares y Cuotas 2**.
- **Cálculo en tiempo real:** sueldo quincenal por defecto de **`RD$ 25,523`** (editable por quincena), cálculo instantáneo del **Total**, **Restante disponible** y barra de progreso.
- **Navegación por quincena (`◀` / `▶`):** muestra el día exacto de la quincena (ej. `15 de Noviembre, 2026` o `30 de Noviembre, 2026`), con botón **Hoy** para volver al periodo actual.
- **Tablas de histórico en pantalla:**
  - **📋 Resumen de esta quincena:** detalle de conceptos agregados y comparación contra el último monto (`vs Último`).
  - **📅 Histórico de quincenas:** últimas 10 quincenas guardadas en el Sheet; al tocar cualquier fila saltas directo a esa quincena.
- **Visor de Hoja de Cálculo integrado (`📊 Sheet`):** abre toda tu hoja dentro de la misma página (sin salir a Drive) con buscador por fecha, monto o nota, columna de fecha fija, actualización en vivo (`🔄`) y salto directo a cualquier quincena al hacer clic.
- **Cero configuración inicial:** el `Sheet ID` y `Client ID` vienen preconfigurados en `app.js`, así que al abrirla en el teléfono solo inicias sesión con Google.

---

## 🔗 Cómo funciona la conexión con Google Sheets

1. **Autenticación OAuth 2.0 (Google Identity Services):** el botón **"Continuar con Google"** solicita permiso de lectura/escritura (`spreadsheets` y `drive.file`) únicamente bajo tu sesión de Google en el navegador.
2. **Lectura inteligente (`app.js`):**
   - Lee el rango `A1:Z` usando `valueRenderOption: 'UNFORMATTED_VALUE'` para obtener números y fechas seriales exactos sin problemas de formato (`RD$` o comas).
   - Detecta automáticamente los encabezados de la fila 1 (ignorando mayúsculas, tildes o espacios extra) y busca la pestaña correcta si el nombre configurado no coincide.
   - Agrupa fechas por quincena (`día <= 15` = quincena del 15; `día > 15` = quincena de fin de mes), reconociendo fechas reales aunque caigan en día 13, 14 o 28.
   - Guarda una copia en caché (`localStorage` + memoria) para navegar rápido entre quincenas.
3. **Guardado (`💾 Guardar`):** si ya existe una fila para esa quincena la actualiza; si no existe, inserta una nueva fila al final de la hoja con fecha, categorías, total, sueldo, restante y notas.

---

## 📱 Instalar como app (PWA)

### En Android (Chrome)
1. Abre https://unknownrd.github.io/mis-gastos/ en **Chrome**.
2. Inicia sesión con Google.
3. Toca el menú **`⋮`** → **"Instalar app"** o **"Agregar a pantalla de inicio"**.

### En PC (Chrome / Edge / Brave)
1. Abre la URL en el navegador *(en Brave, desactiva Shields `🦁` si bloquea las APIs de Google)*.
2. Haz clic en el ícono de **Instalar** en la barra de direcciones.

---

## 🗂️ Estructura del proyecto

```text
mis-gastos-pwa/
├── index.html        # Estructura HTML, pantallas y modal del visor de Sheet
├── app.js            # Lógica principal, OAuth2, Google Sheets API y renderizado
├── styles.css        # Diseño oscuro responsive y estilos del modal/tablas
├── sw.js             # Service Worker (estrategia network-first con respaldo offline)
├── manifest.json     # Configuración PWA (nombre, colores, rutas relativas, íconos)
├── icons/
│   ├── icon-192.png  # Ícono PWA 192x192 (billetes + moneda)
│   └── icon-512.png  # Ícono PWA 512x512 (billetes + moneda)
└── README.md         # Documentación del proyecto
```

---

## 🚀 Cómo publicar actualizaciones

Los cambios se publican automáticamente en **GitHub Pages** desde la rama `main`:

```bash
git add .
git commit -m "Descripción del cambio"
git push origin main
```

> **Nota:** Cuando modifiques `index.html`, `app.js` o `styles.css`, recuerda incrementar la versión de `CACHE_NAME` en `sw.js` para que los navegadores y teléfonos descarguen la versión nueva de inmediato.
