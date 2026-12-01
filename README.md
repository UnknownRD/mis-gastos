# Pagos Recurrentes

Aplicación web progresiva (PWA) para el control de pagos fijos y recurrentes por quincena, conectada directamente a Google Sheets sin servidor intermedio.

**Demo en producción:** https://unknownrd.github.io/mis-gastos/

---

## Descripción general

Cada usuario se autentica con su cuenta de Google mediante OAuth 2.0 y trabaja exclusivamente sobre su propia hoja de cálculo en Google Drive. La aplicación detecta automáticamente los encabezados de la hoja, recuerda el último monto registrado para cada concepto y sincroniza los cambios directamente mediante la API de Google Sheets.

### Características principales

- **Último monto automático:** al agregar un concepto o cambiar de categoría, se sugiere automáticamente el último monto registrado para ese campo.
- **Pagos fijos y variables:** lista de verificación de pagos fijos pendientes por quincena con control de estado obligatorio (`Listo` / `Pendiente`).
- **Sueldo quincenal configurable:** cálculo en tiempo real del total comprometido, porcentaje utilizado y monto restante disponible, con opción para fijar el sueldo base por usuario.
- **Navegación por quincena:** cambio entre quincenas (`15` y fin de mes), resumen detallado del periodo activo e histórico navegable.
- **Visor de hoja integrado:** consulta y filtrado de la hoja de cálculo dentro de la misma interfaz, con indicación visual de estado por color de celda (`verde` para listo, `ámbar` para pendiente).
- **Gestión de columnas:** creación, renombrado y eliminación de columnas directamente en Google Sheets, insertando nuevos campos antes de las columnas de totales y preservando el formato existente.
- **Soporte multiusuario:** cada cuenta de Google mantiene sus propias configuraciones y hojas de forma aislada, con creación automática de una hoja base limpia para nuevos usuarios.

---

## Flujo de uso

1. Iniciar sesión con Google.
2. En el primer acceso de una cuenta nueva, crear una hoja base en Google Drive o vincular una existente mediante su URL o ID. En inicios posteriores, la aplicación recuerda la hoja configurada (y la localiza en Drive si se cambia de dispositivo).
3. Definir los pagos fijos y fijar el sueldo quincenal base.
4. Registrar los pagos de la quincena, marcar su estado (`Listo` o `Pendiente`) y guardar para actualizar Google Sheets.

---

## Capturas de pantalla

### Inicio de sesión
![Inicio de sesión](docs/screenshots/01-login.png)

### Configuración inicial para nuevos usuarios
![Conectar o crear hoja de cálculo](docs/screenshots/02-conectar-hoja.png)

### Panel principal
![Panel principal](docs/screenshots/03-panel-principal.png)

### Resumen del periodo e histórico
![Resumen e histórico](docs/screenshots/04-historico.png)

### Visor de hoja de cálculo integrado
![Visor de hoja de cálculo](docs/screenshots/05-visor-sheet.png)

### Gestión de columnas
![Gestión de columnas](docs/screenshots/06-columnas.png)

### Configuración de pagos fijos
![Configuración de pagos fijos](docs/screenshots/07-pagos-fijos.png)

### Vista móvil
<p align="center">
  <img src="docs/screenshots/08-movil.png" alt="Vista móvil" width="360" />
</p>

---

## Instalación como PWA

- **Android (Chrome / Brave):** abrir https://unknownrd.github.io/mis-gastos/ y seleccionar **Instalar aplicación** o **Agregar a pantalla de inicio** desde el menú del navegador.
- **Escritorio (Chrome / Edge / Brave):** abrir la URL y utilizar el botón de instalación en la barra de direcciones. *(En Brave puede ser necesario desactivar Shields para permitir las peticiones a las APIs de Google).*

---

## Arquitectura y configuración técnica

- **Autenticación:** flujo implícito de OAuth 2.0 en la misma ventana (`spreadsheets` y `drive.file`), evitando ventanas emergentes bloqueadas en navegadores móviles y modo standalone.
- **Sincronización:** lectura en modo `UNFORMATTED_VALUE` para evitar errores de formato numérico o fechas seriales, mapeo dinámico de encabezados en la fila 1 y actualización por lotes (`batchUpdate`) para copiar formato de fila y aplicar colores de estado.
- **Almacenamiento local:** preferencias de usuario (`sheet_id`, `custom_categories`, `fixed_cats`, `default_sueldo` y caché de últimos montos) separadas por correo electrónico en `localStorage`.

### Despliegue propio en Google Cloud

Si se desea desplegar una instancia independiente:

1. Crear un proyecto en [Google Cloud Console](https://console.cloud.google.com/).
2. Habilitar **Google Sheets API** y **Google Drive API** en la biblioteca de APIs.
3. Configurar la pantalla de consentimiento OAuth y agregar los usuarios autorizados si permanece en modo prueba.
4. Crear credenciales **OAuth 2.0 (Aplicación web)** registrando el dominio en **Orígenes de JavaScript autorizados** y **URIs de redireccionamiento autorizados**.

---

## Estructura del proyecto

```text
mis-gastos-pwa/
├── index.html          # Estructura principal y modales
├── app.js              # Lógica de negocio, OAuth 2.0 y Google Sheets API
├── styles.css          # Hoja de estilos responsive (escritorio y móvil)
├── sw.js               # Service Worker (network-first con respaldo offline)
├── manifest.json       # Configuración PWA
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
├── docs/
│   └── screenshots/    # Capturas de la aplicación
└── README.md
```

---

## Publicación en GitHub Pages

```bash
git add .
git commit -m "Actualización"
git push origin main
```

Al modificar archivos estáticos (`index.html`, `app.js`, `styles.css`), incrementar la versión de consulta (`?v=XX`) en `index.html` y `CACHE_NAME` en `sw.js` para forzar la actualización de caché en los clientes instalados.

---

Desarrollado por **[UnknownRD](https://github.com/UnknownRD)** en colaboración con **Antigravity**.
