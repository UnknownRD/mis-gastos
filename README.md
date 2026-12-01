# Pagos Recurrentes

Aplicación web progresiva (PWA) para el control de pagos fijos y variables por quincena, conectada directamente a Google Sheets sin servidor intermedio.

**Acceso en línea:** https://unknownrd.github.io/mis-gastos/

---

## Índice

1. [Cómo funciona (guía paso a paso)](#cómo-funciona-guía-paso-a-paso)
2. [Referencia rápida de botones y secciones](#referencia-rápida-de-botones-y-secciones)
3. [Reglas de cálculo y sincronización](#reglas-de-cálculo-y-sincronización)
4. [Capturas de pantalla](#capturas-de-pantalla)
5. [Instalación como aplicación (PWA)](#instalación-como-aplicación-pwa)
6. [Solución de problemas frecuentes](#solución-de-problemas-frecuentes)
7. [Arquitectura técnica y despliegue propio](#arquitectura-técnica-y-despliegue-propio)

---

## Cómo funciona (guía paso a paso)

### 1. Inicio de sesión
Al abrir la aplicación, selecciona **Continuar con Google**. La autenticación se realiza en la misma ventana (sin ventanas emergentes) y solicita únicamente permisos de lectura/escritura sobre tus hojas de cálculo en Google Drive.

### 2. Conexión de la hoja de cálculo (solo la primera vez)
Si ingresas con una cuenta de Google nueva, la aplicación te ofrecerá dos opciones:
- **Crear mi hoja nueva ahora:** genera automáticamente una hoja llamada `Mis Pagos Recurrentes` en tu Google Drive con las columnas base (`Fecha`, `Total Gastos`, `Sueldo Quincenal`, `Restante`, `Notas`).
- **Conectar esta hoja:** permite vincular una hoja existente pegando su enlace o ID de Google Sheets y el nombre de la pestaña (por defecto `Hoja 2`).

En accesos posteriores, la aplicación recuerda tu hoja automáticamente. Si inicias sesión desde otro teléfono o navegador, la busca en tu Google Drive de forma automática.

### 3. Configuración inicial recomendada
1. **Fijar sueldo quincenal:** escribe tu sueldo en el campo *Sueldo quincenal* y presiona **Fijar**. Ese monto quedará guardado como valor por defecto para todas las quincenas nuevas.
2. **Definir pagos fijos:** presiona **+ Poner pagos fijos** (o **Editar fijos**) para agregar tus pagos fijos recurrentes (por ejemplo: *Casa*, *Internet*, *Transporte*) o marcar columnas existentes como fijas.

### 4. Registro de una quincena
- En la sección **Pagos fijos pendientes**, presiona **+ Pagar** junto a cada pago fijo para agregarlo a la quincena con su último monto registrado y marcado como **Listo**.
- Para agregar pagos variables o adicionales, utiliza los accesos rápidos en **Otros pagos (Variables)** o el botón **+ Agregar** en la barra inferior.
- Al seleccionar una categoría o cambiarla en una fila existente, el campo de monto se completa con el **último monto** registrado en tu historial (también puedes aplicarlo manualmente con el chip **Último** o el botón **Autocompletar** `↩`).
- Cada fila debe tener un estado obligatorio: **Listo** o **Pendiente**.
- Presiona **Guardar** en la barra inferior para enviar los cambios a Google Sheets.

### 5. Consulta y edición de periodos anteriores
- Usa las flechas **`◀`** y **`▶`** en la barra de fecha para moverte entre quincenas (`15` y fin de cada mes), o **Hoy** para volver a la quincena actual.
- También puedes hacer clic directamente en cualquier fila de la tabla **Histórico de quincenas** o dentro del visor **Sheet** para abrir ese periodo.

---

## Referencia rápida de botones y secciones

### Barra superior
| Control | Función |
| :--- | :--- |
| **Sincronizar** | Vuelve a descargar toda la hoja desde Google Sheets y actualiza montos, histórico y columnas. |
| **Columnas** | Abre el gestor para agregar nuevas columnas, renombrar encabezados o eliminar columnas existentes. |
| **Sheet** | Abre el visor completo de tu hoja de cálculo dentro de la misma página, con buscador y salto directo por fecha. |
| **Salir** | Cierra la sesión actual y limpia el estado temporal en memoria. |

### Panel principal y barra inferior
| Control / Sección | Función |
| :--- | :--- |
| **Restante disponible** | Diferencia en tiempo real entre el sueldo quincenal y el total de pagos registrados en la quincena. |
| **Fijar** (junto al sueldo) | Guarda el monto ingresado como sueldo quincenal predeterminado del usuario. |
| **Editar fijos / + Poner pagos fijos** | Permite agregar nuevos pagos fijos o alternar qué columnas aparecen en el listado de pendientes. |
| **+ Agregar** | Añade una nueva fila de pago a la quincena activa. |
| **`↩`** (Autocompletar) | Si la quincena está vacía, carga todos los pagos fijos con su último monto; si ya tiene filas, actualiza sus montos al último registrado. |
| **Guardar** | Crea o actualiza la fila de la quincena en Google Sheets, copia el formato de la fila anterior y colorea las celdas según su estado. |

---

## Reglas de cálculo y sincronización

- **Agrupación de quincenas:** las fechas registradas entre el día `1` y el `15` corresponden a la quincena del `15`; las fechas del `16` en adelante corresponden a la quincena de fin de mes. Si una fecha en tu hoja cae en día `13`, `14` o `28`, se agrupa correctamente en su quincena.
- **Colores en Google Sheets:** al guardar, las celdas marcadas como **Listo** se colorean en verde suave y las marcadas como **Pendiente** en ámbar suave. Si eliminas un pago de la quincena y guardas, el color de esa celda se limpia. Al volver a cargar la quincena, la aplicación lee el color de la celda para restaurar su estado.
- **Inserción de columnas nuevas:** toda columna nueva creada desde la aplicación se inserta automáticamente antes de `Total Gastos`, manteniendo `Total Gastos`, `Sueldo Quincenal`, `Restante` y `Notas` al final y heredando el formato de la hoja.
- **Preservación de fórmulas:** al actualizar una fila existente, las columnas de sistema/conversión que no edita la aplicación permanecen intactas para no sobrescribir fórmulas.
- **Moneda extranjera (`Dólares`):** los montos ingresados en la columna `Dólares` se excluyen de la suma directa en `RD$` del total quincenal.
- **Aislamiento multiusuario:** cada cuenta de Google almacena sus propias configuraciones (`sheet_id`, categorías personalizadas, pagos fijos, sueldo base y caché de últimos montos) de forma independiente.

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

## Instalación como aplicación (PWA)

- **Android (Chrome / Brave):** abre https://unknownrd.github.io/mis-gastos/, inicia sesión y selecciona **Instalar aplicación** o **Agregar a pantalla de inicio** desde el menú del navegador.
- **Escritorio (Chrome / Edge / Brave):** abre la URL y haz clic en el ícono de instalación en la barra de direcciones.

---

## Solución de problemas frecuentes

- **En Brave no carga el inicio de sesión o falla la conexión:** desactiva **Shields** para el dominio `unknownrd.github.io` (ícono del león en la barra de direcciones) y recarga la página.
- **Error `access_denied` al iniciar sesión con otra cuenta:** la aplicación OAuth en Google Cloud está en modo de prueba; agrega el correo Gmail del usuario en **Pantalla de consentimiento de OAuth → Usuarios de prueba** (o publica la aplicación en Google Cloud).
- **Al entrar en un dispositivo nuevo pide conectar la hoja otra vez:** asegúrate de tener habilitada **Google Drive API** en el proyecto de Google Cloud Console para que la aplicación pueda localizar automáticamente tu hoja en Drive.
- **No se ven los últimos cambios publicados:** presiona `Ctrl + Shift + R` en escritorio o recarga la página en el navegador móvil para actualizar el Service Worker.

---

## Arquitectura técnica y despliegue propio

- **Frontend estático:** React 18 (`htm` + Hooks, sin paso de compilación ni dependencias de CDN externas), HTML5 y CSS3 responsive.
- **Autenticación:** flujo implícito OAuth 2.0 en la misma ventana con alcances `spreadsheets` y `drive.file`.
- **Análisis y exportación:** gráficos SVG interactivos de distribución por categoría y tendencia quincenal, cambio de tema claro/oscuro y exportación a WhatsApp o CSV.
- **Almacenamiento remoto:** Google Sheets API v4 (`values.get` con `UNFORMATTED_VALUE`, `values.update`, `values.append`, `spreadsheets.create` y `spreadsheets.batchUpdate`).

### Despliegue de una copia propia

1. Haz un fork o copia este repositorio y habilita **GitHub Pages** desde la rama `main`.
2. Crea un proyecto en [Google Cloud Console](https://console.cloud.google.com/).
3. Habilita **Google Sheets API** y **Google Drive API** en la biblioteca de APIs.
4. Configura la pantalla de consentimiento OAuth y agrega los correos permitidos en **Usuarios de prueba**.
5. Crea un **ID de cliente OAuth 2.0 (Aplicación web)** registrando tu dominio en **Orígenes de JavaScript autorizados** y la URL de tu aplicación en **URIs de redireccionamiento autorizados**.
6. Ingresa tu `Client ID` y `Sheet ID` desde la opción **Configurar Sheet / Client ID** en la pantalla de inicio (o configúralos en `DEFAULT_CONFIG` dentro de `app.js`).

### Estructura del proyecto

```text
mis-gastos-pwa/
├── index.html          # Contenedor principal y carga de módulos
├── sheets.js           # Core de OAuth 2.0, Google Drive y Google Sheets API v4
├── app.js              # Aplicación React 18 (pestañas, gráficos, modales y UI)
├── styles.css          # Estilos responsive, tema claro/oscuro y animaciones
├── sw.js               # Service Worker (network-first con respaldo offline)
├── manifest.json       # Configuración PWA
├── vendor/             # React 18, ReactDOM 18 y htm empaquetados localmente
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
├── docs/
│   └── screenshots/    # Capturas de la aplicación
└── README.md
```

---

Desarrollado por **[UnknownRD](https://github.com/UnknownRD)** en colaboración con **Antigravity**.
