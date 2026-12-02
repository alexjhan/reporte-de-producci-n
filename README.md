# Reporte de Producción

Aplicación para **planificar la producción por área en un diagrama de Gantt** y que cada
responsable de área **registre el avance** de sus equipos. Toda la información se guarda en
**Google Sheets**. La aplicación corre en una PC que actúa como servidor dentro de la red de la planta.

## Qué hace

| Rol | Puede |
| --- | --- |
| **Administrador (planificación)** | Ver todas las áreas, crear/editar/eliminar equipos, importar la planificación desde Excel, descargar la plantilla, registrar avance. |
| **Responsable de área** | Ver sólo su área y registrar el **% de avance** (con observación) de sus equipos. |

- **Gantt**: cada barra es un equipo (nombre · serie · cantidad) entre su fecha de inicio y de entrega.
  En la esquina superior derecha de la barra se muestra el **% de avance y la fecha del último registro**.
  El color indica el estado: por iniciar, en curso, en riesgo (avance por debajo de lo esperado), atrasado y completado.
  La línea roja vertical marca el día de hoy. Hay zoom por día, semana o mes, y una vista de tabla.
- **Importar Excel**: el administrador sube un `.xlsx` con las columnas
  `Área, Equipo, Serie, Cantidad, Fecha inicio, Fecha entrega`; ve una vista previa con los errores
  por fila y confirma. La plantilla se descarga desde el mismo diálogo.
- **Google Sheets**: la app crea dos pestañas en la hoja:
  - `Planificacion`: una fila por equipo (ID, área, equipo, serie, cantidad, fechas, avance actual, fecha y autor del último avance).
  - `Historial`: una fila por cada registro de avance (fecha, equipo, %, usuario, observación).

## Instalación en la PC servidor

Requisitos: **Node.js 20 o superior** (https://nodejs.org) y Git.

```sh
git clone <URL-del-repositorio>
cd reporte-de-producci-n
npm install
```

### 1. Conectar con Google Sheets (cuenta de servicio)

1. Entre a https://console.cloud.google.com y cree un proyecto (o use uno existente).
2. Menú **APIs y servicios → Biblioteca**, busque **Google Sheets API** y pulse **Habilitar**.
3. **APIs y servicios → Credenciales → Crear credenciales → Cuenta de servicio**. Póngale un nombre
   (por ejemplo `reporte-produccion`) y termine el asistente (no necesita roles).
4. Abra la cuenta de servicio creada → pestaña **Claves → Agregar clave → Crear clave nueva → JSON**.
   Se descarga un archivo `.json`. Cópielo a la carpeta del proyecto con el nombre
   `credenciales-google.json` (este archivo **no** se sube a Git).
5. Cree una hoja nueva en Google Sheets. Pulse **Compartir** y agregue como **Editor** el correo de la
   cuenta de servicio (termina en `@...iam.gserviceaccount.com`, aparece dentro del JSON como `client_email`).
6. Copie el ID de la hoja: es la parte de la URL entre `/d/` y `/edit`.
   `https://docs.google.com/spreadsheets/d/`**`ESTE_ES_EL_ID`**`/edit`
7. Copie `.env.example` como `.env` y complete:

```ini
GOOGLE_SHEET_ID=ESTE_ES_EL_ID
GOOGLE_APPLICATION_CREDENTIALS=credenciales-google.json
PORT=3001
```

> Si no se configura Google Sheets, la app funciona igual en **modo local** y guarda los datos en
> `server/data/datos-locales.json` (útil para probar). El panel izquierdo indica en qué modo está.

### 2. Usuarios

La primera vez que arranca, el servidor crea `server/data/usuarios.json` a partir de
`server/usuarios.ejemplo.json`. **Cambie las contraseñas** en `server/data/usuarios.json`
(ese archivo no se sube a Git). Cada usuario tiene:

```json
{ "nombre": "Julio Llantoy", "usuario": "julio.llantoy", "password": "...", "area": "Laser", "rol": "area" }
```

- `rol: "admin"` con `area: "*"` para planificación (usuario por defecto: `admin` / `admin2026`).
- `rol: "area"` con el nombre exacto del área para los responsables.

Las áreas disponibles están en `shared/types.ts` (`AREAS`).

### 3. Arrancar el servidor

```sh
npm run servidor
```

Compila la aplicación y la sirve en `http://localhost:3001`. Desde otras PC o celulares de la misma red,
entre con la IP de la PC servidor, por ejemplo `http://192.168.1.50:3001`
(la IP se ve con `ipconfig` en Windows). Si Windows pregunta por el firewall, permita el acceso en redes privadas.

Para que arranque solo al encender la PC, puede usar [pm2](https://pm2.keymetrics.io/):
`npm i -g pm2 pm2-windows-startup`, luego `pm2 start npm --name produccion -- start`, `pm2 save` y `pm2-startup install`
(ejecute `npm run build` antes, y de nuevo cada vez que actualice el código).

## Desarrollo

```sh
npm run dev        # web en http://localhost:8080 + API en :3001 con recarga automática
npm run typecheck  # verificación de tipos (web y servidor)
npm test
```

Estructura:

- `src/` aplicación web (React + Vite + Tailwind + shadcn/ui).
  - `pages/Registro.tsx` pantalla de planificación (Gantt / tabla).
  - `components/planificacion/` Gantt y diálogos (avance, equipo, importación).
- `server/` servidor Express: sesión, API, lectura de Excel y escritura en Google Sheets.
- `shared/types.ts` tipos y lista de áreas compartidos entre web y servidor.
