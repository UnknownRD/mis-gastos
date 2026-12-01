# Pagos Recurrentes — PWA 💵

Aplicación web progresiva (**PWA**) diseñada para controlar pagos fijos y variables por quincena desde **PC y Android**, sincronizada directamente con **Google Sheets** en tu propio Google Drive (100% privada, sin servidores ni bases de datos intermedias).

🌐 **App en línea:** https://unknownrd.github.io/mis-gastos/

---

## 🧭 Guía rápida: ¿Cómo funciona?

1. **Inicia sesión con Google** (en la misma pestaña, sin popups bloqueados).
2. **Conecta tu hoja de cálculo (solo la primera vez):**
   - Si eres un usuario nuevo, puedes crear automáticamente una hoja limpia en **tu propio Google Drive** con 1 clic, o pegar el enlace de una hoja que ya tengas.
   - La próxima vez que entres, la app recuerda tu hoja (y la busca en tu Drive si cambias de dispositivo).
3. **Configura tus pagos fijos y tu sueldo quincenal:**
   - Usa **`+ Poner pagos fijos`** para marcar qué gastos se repiten cada quincena.
   - Escribe tu sueldo quincenal y toca **`📌 Fijar`** para dejarlo guardado para futuras quincenas.
4. **Registra tu quincena en segundos:**
   - Al agregar un pago o tocar **`+ Pagar`**, la app rellena automáticamente el **último monto** registrado en tu historial.
   - Marca cada ítem como **`✓ Listo`** o **`⏳ Pendiente`** (obligatorio) y toca **`💾 Guardar`**.
   - Tu Google Sheet se actualiza en vivo y pinta cada celda de **verde** (*Listo*) o **amarillo** (*Pendiente*).

---

## 📸 Recorrido visual por la aplicación

### 1. Inicio de sesión directo
Pantalla de acceso limpia con inicio de sesión con Google integrado en la misma ventana (compatible con Chrome, Brave y modo app instalada en Android).

![Pantalla de inicio de sesión](docs/screenshots/01-login.png)

---

### 2. Conexión automática para nuevos usuarios (Multi-usuario)
Cada cuenta de Google es **100% independiente**. Si entras por primera vez con otra cuenta, puedes crear tu propia hoja limpia en tu Google Drive en 1 clic o conectar una existente.

![Conectar o crear hoja de cálculo](docs/screenshots/02-conectar-hoja.png)

---

### 3. Panel principal de la quincena
Vista central diseñada para gestionar toda la quincena de un vistazo:
- **Selector de quincena (`◀` / `▶`):** muestra el día exacto de pago (ej. *15* o *30* de cada mes) y botón **Hoy**.
- **Resumen financiero en tiempo real:** muestra el **Restante disponible**, **Sueldo quincenal** (con botón **`📌 Fijar`**), **Total pagos** y barra de porcentaje usado.
- **📌 Pagos fijos pendientes:** lista con contador (`X/Y listos`) y el último monto de cada pago fijo; toca **`+ Pagar`** para agregarlo como listo.
- **💳 Pagos recurrentes:** selector de categoría, campo de monto con chip rápido **`↩ Último`**, etiqueta de tipo (*Fijo* / *Variable*) y estado obligatorio **`✓ Listo`** / **`⏳ Pendiente`**.
- **Barra inferior fija:** botones **`+ Agregar`**, **`↩`** (autocompletar últimos montos) y **`💾 Guardar`**.

![Panel principal de escritorio](docs/screenshots/03-panel-principal.png)

---

### 4. Resumen de quincena e Histórico navegable
Al final del panel principal encontrarás dos tablas interactivas:
- **📋 Resumen de esta quincena:** muestra cada concepto agregado, su monto y la variación respecto al último monto registrado (**`vs Último`**).
- **📅 Histórico de quincenas:** lista cronológica con tus quincenas guardadas; **toca cualquier fila** para saltar directo a editar o revisar esa quincena.

![Tablas de resumen e histórico](docs/screenshots/04-historico.png)

---

### 5. Visor de Hoja de Cálculo integrado (`📊 Sheet`)
Revisa toda tu hoja de cálculo **sin salir de la aplicación**:
- Columna **Fecha** y encabezados fijos al hacer scroll.
- Buscador en tiempo real por fecha, monto o nota.
- Celdas coloreadas según estado (**verde** = *Listo*, **amarillo** = *Pendiente*).
- Toca cualquier fila con fecha para abrirla en el editor, o usa la **`×`** del encabezado para eliminar una columna.

![Visor de hoja de cálculo en página](docs/screenshots/05-visor-sheet.png)

---

### 6. Gestor de Columnas (`⚙️ Columnas`)
Administra la estructura de tu Google Sheet desde la app:
- **Agregar nuevas columnas:** se insertan automáticamente **antes de `Total Gastos`** (manteniendo *Total, Sueldo, Restante y Notas* al final) y heredan el formato de tu hoja.
- **Renombrar columnas existentes:** actualiza el encabezado directamente en la fila 1 de Google Sheets.
- **Eliminar columnas:** borra columnas que ya no necesites.

![Menú de gestión de columnas](docs/screenshots/06-columnas.png)

---

### 7. Configurar Pagos Fijos (`📌 Poner pagos fijos` / `⚙️ Editar fijos`)
Elige exactamente qué columnas forman parte de tu checklist de **Pagos fijos pendientes**, o crea un nuevo pago fijo que se añade automáticamente a tu Google Sheet.

![Configurar pagos fijos](docs/screenshots/07-pagos-fijos.png)

---

### 8. Vista Móvil / PWA en Android
Interfaz 100% responsive adaptada a pantallas de teléfono, con tarjetas en columna única, modales a pantalla completa y barra de acciones fija al alcance del pulgar.

<p align="center">
  <img src="docs/screenshots/08-movil.png" alt="Vista móvil responsive" width="360" />
</p>

---

## 📱 Cómo instalarla como App (PWA)

### En Android (Chrome / Brave)
1. Abre **https://unknownrd.github.io/mis-gastos/** en **Chrome** (o **Brave**).
2. Toca el menú **`⋮`** → **"Instalar app"** o **"Agregar a pantalla de inicio"**.
3. Se instalará con su ícono de dinero y funcionará en pantalla completa como una app nativa.

### En PC (Chrome / Edge / Brave)
1. Abre la URL en el navegador *(si usas Brave y bloquea las peticiones de Google, desactiva Shields `🦁` para el sitio)*.
2. Haz clic en el ícono de **Instalar** en la barra de direcciones.

---

## ⚙️ Arquitectura y sincronización con Google

- **Autenticación OAuth 2.0 (Implicit Flow en la misma ventana):** solicita acceso `spreadsheets` y `drive.file` directamente desde el navegador del usuario y guarda el token de sesión con control de expiración.
- **Lectura inteligente (`UNFORMATTED_VALUE`):** obtiene números y fechas seriales puros sin errores de formato (`RD$` o comas), mapea dinámicamente los encabezados de la fila 1 y agrupa por quincena (`día <= 15` o `día > 15`).
- **Aislamiento multi-usuario:** cada cuenta de Google guarda sus configuraciones (`sheet_id`, `custom_categories`, `fixed_cats`, `default_sueldo`, `last_amounts`) bajo su propio correo en `localStorage`, por lo que ningún usuario ve los datos de otro.
- **Formato y colores en Google Sheets (`batchUpdate`):** al guardar nuevas filas copia el formato de la fila anterior (`PASTE_FORMAT`) y pinta cada celda pagada en verde suave (*Listo*) o ámbar suave (*Pendiente*).

### Requisitos si despliegas tu propia copia en Google Cloud Console
1. Crea un proyecto en [Google Cloud Console](https://console.cloud.google.com/).
2. En **APIs y servicios → Biblioteca**, habilita:
   - **Google Sheets API** *(obligatoria para leer y guardar)*
   - **Google Drive API** *(recomendada para detectar automáticamente la hoja del usuario en otros dispositivos)*
3. Crea un **ID de cliente OAuth 2.0 (Aplicación web)** agregando tu dominio en **Orígenes de JavaScript autorizados** y **URIs de redireccionamiento autorizados**.
4. En **Pantalla de consentimiento de OAuth**, agrega los correos permitidos en **Usuarios de prueba** (o publica la app).

---

## 🗂️ Estructura del proyecto

```text
mis-gastos-pwa/
├── index.html             # Estructura HTML, pantallas y modales
├── app.js                 # Lógica principal, OAuth2, Google Sheets API y UI
├── styles.css             # Diseño oscuro fintech responsive (PC y móvil)
├── sw.js                  # Service Worker (estrategia network-first con fallback offline)
├── manifest.json          # Manifiesto PWA (nombre, colores, rutas relativas, íconos)
├── icons/
│   ├── icon-192.png       # Ícono PWA 192×192
│   └── icon-512.png       # Ícono PWA 512×512
├── docs/
│   └── screenshots/       # Capturas de pantalla para el README
└── README.md              # Documentación completa
```

---

## 🚀 Publicar cambios en GitHub Pages

```bash
git add .
git commit -m "Descripción del cambio"
git push origin main
```

> **Tip:** Al modificar `index.html`, `app.js` o `styles.css`, actualiza el parámetro `?v=XX` en `index.html` y `CACHE_NAME` en `sw.js` para que los teléfonos descarguen la nueva versión de inmediato.

---

## 👨‍💻 Autor

Creado por **[UnknownRD](https://github.com/UnknownRD)** de la mano con **Antigravity** 🤝
