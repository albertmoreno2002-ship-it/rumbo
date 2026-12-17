# Rumbo — planificador de metas 2027

App personal, **offline-first** e instalable (PWA) en iPhone y Mac. Cuatro horizontes (año → mes → semana → día),
puntos y rachas sin penalización, recordatorios que obligan a cerrarse y un arranque/cierre diario pensado para
personas a quienes cuesta despertarse. Todo en español y sin culpa: cumplir suma, no cumplir no resta.

> Nombre elegido: **Rumbo** (corto, en español, "dirección").
> La imagen de referencia que mencionaste **no llegó** al chat; el estilo sigue la descripción de texto (papel crema, rojo-naranja neón, verde bosque, títulos redondeados, tipografía de máquina de escribir, pestañas de carpeta). Si me la pasas, se afina.

## Resumen rápido

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 176 tests
npm run build      # genera dist/ (con service worker)
npm run preview    # prueba la versión instalable en http://localhost:4173
```

## Decisiones tomadas sin consultar

| Tema | Decisión y motivo |
|---|---|
| **Estilos** | **CSS Modules + variables CSS** (no Tailwind). El look "papel" (sombras duras, bordes gruesos, textura, modo oscuro) vive en variables y se reutiliza mejor así; no añade dependencias ni paso de compilación y cada componente trae su CSS aislado. |
| **Rutas** | `HashRouter`: las URLs son `…/#/hoy`, `…/#/arranque`, `…/#/cierre`. Funciona en GitHub Pages y sin conexión sin reglas de servidor (un `/hoy` "limpio" daría 404 al recargar en Pages). |
| **Nombre de rutas** | `/hoy`, `/arranque`, `/cierre` (+ `/recuento`, `/yo`, `/meta/:id`, `/repaso/semana`, `/repaso/mes`). |
| **Fuente de verdad** | IndexedDB (Dexie). Firebase es un espejo opcional: la app funciona igual sin cuenta, sin configuración y sin red. |
| **Sincronización** | Por registro, "gana el `updatedAt` más reciente"; borrados lógicos (`deleted`) para que viajen. Suficiente para una persona con 2–3 dispositivos. Un reloj muy desajustado en un dispositivo podría hacer que gane el dato equivocado. |
| **IDs deterministas** | Los puntos (`habit:<id>:<día>`, `goal:<id>`…) y los datos de ejemplo (`seed:*`, con `updatedAt = 0`) tienen ID fijo: marcar dos veces no duplica y dos dispositivos que siembran lo mismo se fusionan. |
| **Progreso padre-hijo** | Media simple de hijas y subtareas (cada una pesa igual), recursiva. El estado de un padre se **deriva** del progreso (0 % pendiente, >0 en curso, 100 % hecha); solo las hojas se marcan a mano. |
| **Puntos de metas** | Se conceden al llegar a "hecha" (también a padres cuyo progreso llega a 100 %) y se retiran si deja de estarlo. Por defecto: año 100, mes 40, semana 15, día 5 (editable). |
| **Niveles** | Nivel *n* empieza en 50·n·(n−1) puntos: 0, 100, 300, 600, 1000… |
| **Rachas** | Diarias por días y semanales por semanas ISO. La racha **no se rompe hasta que termina el periodo en curso** (si hoy aún no lo hiciste, cuenta desde ayer). |
| **Metas semanales** | Tienen un objetivo de veces por semana (p. ej. 3 videos); los puntos llegan **una vez** al alcanzarlo. |
| **Semanas** | ISO 8601 (lunes a domingo). La semana pertenece al año y mes de su **jueves**: 1–3 ene 2027 son la semana 53 de 2026. |
| **Recordatorios** | Nunca se descartan. "Reprogramar" exige fecha y hora **futuras**; "No hecho" exige un motivo de la lista. Los vencidos salen solos al abrir la app (y al volver tras 5 min en segundo plano); la hoja se puede cerrar, pero el recordatorio sigue vencido y en la insignia. |
| **Insignia** | Nº de recordatorios vencidos + los de hoy aún abiertos. |
| **Fallar no resta** | No hay puntos negativos. Lo no hecho se ve (días en rojo-naranja, Recuento, historial). |
| **Color = importancia** | Cada meta tiene importancia **Alta (rojo-naranja neón) · Media (ámbar) · Baja (salvia calmada)**; las hijas la heredan si no tienen la suya. Se ve en la cinta lateral de la tarjeta, en la barra de progreso y en el fondo del dibujo, y las listas van ordenadas de alta a baja. En recordatorios el mismo color indica urgencia: vencido = rojo-naranja, de hoy = ámbar, futuro = salvia. Por eso las pestañas de carpeta y los chips de categoría son neutros: el color solo significa importancia. |
| **Dibujos por tema** | Cada meta, recordatorio y la meta principal llevan un dibujo a línea elegido por palabras del título y, si no hay pistas, por su categoría: cámara (fotografía), pizza (comida/subir de peso), mancuerna (ejercicio y resistencia), zapatilla (correr), avión (viajes y París), casa (mudanza), coche, monedas (ahorro), globos de diálogo (inglés), megáfono (publicidad), maletín (clientes)… Ver `src/lib/artFor.ts`. |
| **Tipografía** | Títulos en **Nunito Black** (redondeada, gruesa) y cuerpo en **Cutive Mono** (máquina de escribir fina), ambas autoalojadas con `@fontsource` para que funcionen sin conexión. Cutive Mono solo tiene un peso: las negritas del cuerpo son sintéticas, y el cuerpo va a 16 px con gris de apoyo más oscuro para compensar su trazo fino. |
| **Orden por zonas** | El hábito «Orden (espacio y cosas)» se divide en una tarjeta «Orden y espacios» con seis zonas que se marcan por separado (+3 cada una): **Ropa, Organizar, Limpieza, Baño, Cocina y Cuarto**, cada una con su icono. Los dispositivos que ya tenían el hábito único lo reciben archivado (su historial y puntos se conservan) y obtienen las zonas una sola vez (`migrateOrdenSplit`). |
| **Marcador a prueba de fallos** | Revisión de «los puntos se congelan» (tests en `tests/puntos-bugs.test.ts`). Corregido: (1) marcar o sumar varias veces seguidas perdía toques porque se leía el estado fuera de la transacción; ahora leer y escribir van juntos; (2) cambiar el objetivo semanal o los puntos de un hábito/meta ya hecho dejaba los puntos desfasados hasta el siguiente toque; ahora se recalcula lo de hoy/esta semana (lo pasado no cambia); (3) un dato corrupto (texto, NaN) se sumaba como texto y rompía el total; ahora cuenta 0 y la copia de seguridad lo rechaza; (4) sincronizar puntos de metas ahora es una sola transacción; (5) al volver de segundo plano en iOS se comprueba la base de datos y se reabre si el sistema la cerró, y se busca versión nueva de la app para no quedarse con código viejo. |
| **Antes de 2027** | Hoy es 17 dic 2026: el tablero arranca en 2027 y las pestañas Mes/Semana abren en enero de 2027 hasta que llegue la fecha. |

### Modelo de datos (Dexie / Firestore `users/{uid}/{tabla}/{id}`)

`goals` (título, por qué, horizonte, periodo `2027 | 2027-03 | 2027-W12 | 2026-12-17`, `parentId`, categoría, puntos, progreso manual, estado, subtareas) ·
`habits` (diario/semanal, puntos, objetivo) · `habitLogs` (`habitId:periodo`) · `pointEvents` (libro de puntos) ·
`reminders` (hora, estado `open/done/notdone`, motivo, historial de reprogramaciones) · `dayPlans` (3 prioridades, intención, meta principal, checklist, `startedAt/closedAt`) ·
`reviews` (repasos) · `settings` (tema, hora de cierre…; las claves `local:*` no se sincronizan).

### Pantallas

Barra inferior con 5 pestañas: **Hoy · Semana · Mes · Año · Más**.

| Pestaña | Qué hay |
| --- | --- |
| **Hoy** (`/hoy`) | Saludo · 3 prioridades · recordatorios de hoy (Hecho / Reprogramar / No hecho) · hábitos como botones grandes (la «Casa» agrupada, 0/6) · Meta principal con su «por qué». |
| **Semana** (`/semana`) | Lunes–domingo con recordatorios (días tocables) · metas semanales con progreso («1 de 3», +/−) y enlace a su meta mensual · «Próximos días». |
| **Mes** (`/mes`) | Solo las metas del mes elegido (con su meta madre como enlace) · calendario compacto · flechas y nombre del mes. |
| **Año** (`/anio`) | «Tablero 2027»: metas anuales con barra de avance, categoría, «por qué» y «X metas mensuales». |
| **Más** (`/mas`) | Recuento («¿Por qué no lo hice?») · Recompensas · Historial de puntos · Ajustes · Nube · Copia de seguridad · Ayuda · «Cómo ganas puntos». |

Fuera de la barra: Detalle de meta (`/meta/:id`) · Arranque (`/arranque`) · Cierre (`/cierre`) · Repasos · **Ayuda** (`/ayuda`, «Cómo funciona» en 4 pasos; en la primera apertura sale un recorrido de 3 pantallas que se puede saltar). Los enlaces antiguos (`/?h=…`, `/yo`) redirigen a las pantallas nuevas.

### Ajustes de la ronda 2 (pulido)

- **Periodos**: Mes abre en el mes real del dispositivo (p. ej. «diciembre 2026») y Semana en la semana real. «Este mes» / «Esta semana» solo aparecen si el periodo mostrado es el de hoy; si no, se ve su nombre («Enero 2027», «Semana 2 · 11–17 ene»).
- **Semana**: arriba, «X de Y metas cumplidas esta semana» (metas semanales + hábitos semanales con objetivo). «Aún no hay metas en este periodo» solo sale si no hay metas ni recordatorios. **Hoy** repite ese resumen con un enlace a Semana.
- **Hora de 24 horas**: Ajustes, Cierre, Reprogramar y Nuevo recordatorio usan dos selectores (hora y minutos), así se ve «22:00» sea cual sea el idioma del móvil. `<html lang="es">`.
- **Porcentaje único**: «0 %» con espacio fino sin salto (U+202F), en texto y para lectores de pantalla (`aria-valuetext`).
- **Recordatorios**: sin textos ocultos duplicados («Hecho», «Reprogramar»); las etiquetas del deslizar viven en CSS.
- **Repasos**: «Repaso guiado» + solo el periodo («Semana 51 · 14–20 dic»).
- **Metas sin fecha**: el botón es «Fijar fecha» (no «Reprogramar»). **Eliminar meta** pide confirmación: «Esto no se puede deshacer», con Cancelar y Eliminar.
- **Recorrido**: solo la primera vez; lo visto o saltado se guarda en `localStorage` (`rumbo:recorrido`). «Ver el recorrido otra vez» en Ayuda lo reabre. Quien ya lo vio con la versión anterior no lo vuelve a ver.
- **Notificaciones en iPhone sin instalar**: «Activar notificaciones» explica «Para recibir avisos, añade Rumbo a la pantalla de inicio desde Safari.»
- **Recompensas vacías**: tres ejemplos tocables (café 50, tarde libre 150, libro 300) que crean la recompensa al instante.
- Ninguno de estos cambios toca el esquema de datos: no hay migración nueva.

### Recompensas

Tú defines el catálogo (nombre + coste en puntos). Canjear gasta **puntos disponibles**, pero el **total histórico y el nivel nunca bajan**; cada canje queda en el historial (`−coste`) y se puede deshacer.

### Migraciones de datos (sin pérdida)

- Dexie **versión 2** (aditiva): tablas nuevas `rewards` y `redemptions`; los datos existentes no se tocan y las copias de seguridad antiguas siguen importándose.
- `migrateData()` (al arrancar, idempotente): el grupo de hábitos «Orden y espacios» pasa a «Casa» y se quita el texto en inglés «Today's focus: …» del «por qué» de las metas.

### Fases (un commit por fase)

1. Modelo, CRUD, jerarquía, tablero 2027 y sembrado (incluye la lógica pura y sus tests, porque la capa de datos la comparte).
2. Puntos, rachas e historial. 3. Recordatorios, insignia y recuento. 4. Hoy, `/arranque`, `/cierre`, repasos.
5. Firebase, PWA y copia de seguridad. 6. Pulido visual y documentación.

## Ejecutar en local

```bash
cd rumbo
npm install
cp .env.example .env.local     # opcional: solo si quieres la nube
npm run dev
```

Sin `.env.local` la app funciona completa en el dispositivo; en «Yo → Nube» verás "Sin configurar".

> **Estado real (2026-12-17):** el proyecto de Firebase `rumbo-metas-3nngh` ya está creado (plan Spark), con Firestore en `eur3`, acceso **anónimo** y **Google** habilitados, las reglas de `firestore.rules` publicadas y el dominio de GitHub Pages autorizado. Las claves web están como *Variables* de GitHub Actions y en `.env.local` (ignorado por git). Para republicar reglas: `npx firebase-tools deploy --only firestore:rules`.

## Firebase gratis (plan Spark), paso a paso

1. Entra en <https://console.firebase.google.com> con tu cuenta de Google → **Agregar proyecto** (desactiva Google Analytics; no pide tarjeta).
2. **Compilación → Authentication → Comenzar**. En *Método de acceso* activa **Anónimo** y **Google** (elige un correo de asistencia).
3. En *Authentication → Configuración → Dominios autorizados* añade `TU_USUARIO.github.io` (y deja `localhost`). Sin esto, "Entrar con Google" falla en la versión publicada.
4. **Compilación → Firestore Database → Crear base de datos** → modo producción → región cercana.
5. En la pestaña **Reglas**, pega el contenido de [`firestore.rules`](firestore.rules) y publica:
   ```
   match /users/{userId}/{document=**} {
     allow read, write: if request.auth != null && request.auth.uid == userId;
   }
   ```
6. **Configuración del proyecto (engranaje) → Tus apps → `</>` Web**, registra la app y copia la configuración.
7. Pasa esos valores a `.env.local` (ver `.env.example`): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.
   La configuración web **no es secreta**; lo que protege tus datos son las reglas del paso 5.

Cuotas diarias del plan Spark según la documentación oficial: 50 000 lecturas, 20 000 escrituras, 20 000 borrados y 1 GiB. Una persona usando la app queda muy por debajo.

## Desplegar en GitHub Pages (gratis)

1. Crea un repositorio (p. ej. `rumbo`) y sube este proyecto: `git remote add origin … && git push -u origin main`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → pestaña Variables**: crea `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (opcional si no usas la nube).
4. Cada `push` a `main` ejecuta [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): instala, corre los tests, compila con `VITE_BASE=/<repo>/` y publica. La app queda en `https://TU_USUARIO.github.io/rumbo/`.

### Volver a desplegar (después de cambios)

```bash
npm test && npm run build          # comprueba que todo pasa
git add -A && git commit -m "Describe el cambio"
git push origin main               # el push lanza el despliegue solo
```

- Sigue el progreso en la pestaña **Actions** del repositorio (tarda ~1–2 min). Para lanzarlo a mano sin cambios: `gh workflow run "Desplegar en GitHub Pages"`.
- Los datos de cada usuario viven en su navegador (IndexedDB) y en Firebase, así que **desplegar no borra nada**; la base se actualiza sola (migración v1→v2) al abrir la nueva versión.
- Si la app instalada en el iPhone sigue mostrando la versión vieja: ciérrala del todo y ábrela otra vez (el service worker se actualiza al segundo arranque).

## Instalar la app

**iPhone (Safari):** abre la URL → botón Compartir → **Añadir a pantalla de inicio** → Añadir. Ábrela desde el icono (no desde Safari).
Después, en «Yo → Avisos», toca **Activar notificaciones** (iOS solo deja pedirlas con la app instalada y desde un toque tuyo; iOS/iPadOS 16.4 o superior).

**Mac:** en **Safari** → Archivo → *Añadir al Dock*. En **Chrome/Edge** → icono de instalar en la barra de direcciones (o menú → *Instalar Rumbo*). Aparece con su icono en el Dock.

## Automatización en Atajos del iPhone

Objetivo: que al despertar se abra el `/arranque` (y por la noche el `/cierre`).

1. Abre **Atajos** → pestaña **Automatización** → **+** (Nueva automatización) → **Hora del día**.
2. Elige la hora (p. ej. 07:00) y **Repetir: Diariamente** → Siguiente.
3. **Añadir acción** → busca **Abrir URLs** → pega `https://TU_USUARIO.github.io/rumbo/#/arranque`.
4. Siguiente → elige **Ejecutar inmediatamente** y desactiva **Notificar al ejecutar** → Listo.
5. Repite con la hora del cierre (22:00 por defecto) y `https://TU_USUARIO.github.io/rumbo/#/cierre`.

> Aviso honesto: no pude comprobar estos pasos en un iPhone ni la documentación oficial de Apple que consulté nombra esas opciones literalmente (solo confirma que la automatización "Hora del día" existe y que se puede ejecutar sin preguntar). Los nombres exactos de los menús pueden variar según la versión de iOS. Además, **"Abrir URLs" suele abrir Safari y no la app instalada**; como Safari y la app instalada guardan datos separados, activa la sincronización de Firebase para que ambos vean lo mismo. Si no la usas, abre `/arranque` desde la propia app (botón «Arranque» en Hoy).

La app también declara *shortcuts* en el manifest (Arranque, Cierre, Hoy) que Chrome/Android y escritorio muestran al mantener pulsado el icono.

## Notificaciones e insignia: qué esperar

- **Notification API**: si hay permiso, los recordatorios que llegan a su hora generan una notificación del sistema cuando la app está en segundo plano y un aviso dentro de la app cuando está abierta. Sin permiso (o sin soporte) solo se ve el aviso interno + la lista de «Hoy».
- **Insignia del icono** (`navigator.setAppBadge(n)` / `clearAppBadge()`): se actualiza al abrir la app, cada 15 s con ella abierta y al completar tareas. Requiere app instalada; en iPhone además se muestra una vez concedido el permiso de notificaciones. Si el dispositivo no la soporta, el contador aparece en la pestaña «Hoy».
- **Limitación importante:** no hay servidor de *push* (exigiría Cloud Functions, que necesitan plan de pago). Con la app **cerrada del todo no llegan avisos**; al abrirla, los vencidos aparecen de inmediato. En iPhone, notificaciones e insignia solo funcionan con la app instalada.

## Verificación

- `npm run build` ✔ · `npm test` ✔ (185 tests: reglas de puntos (hábito una vez al día, meta semanal al llegar al objetivo, recordatorio hecho +5, reprogramar sin puntos, recompensas sin restar puntos), periodo por defecto (mes y semana reales), resumen y mensaje vacío de Semana, formato de porcentaje, hora de 24 h, confirmación de borrado, recorrido en localStorage, aviso de iPhone, ejemplos de recompensas, semanas ISO y cambio de año, progreso padre-hijo, puntos/niveles, rachas, recordatorios, canje de recompensas, migración v1→v2 de la base de datos, calendario, ayuda, copia de seguridad, con `fake-indexeddb`).
- **Navegador (móvil 375×812)**: recorridas las 5 pestañas y la ayuda; creada una meta anual, mensual (con meta madre) y semanal; marcado un hábito; reprogramado un recordatorio; creada y canjeada una recompensa; sin textos en inglés ni controles sin nombre.
- **Sin conexión**: probado con `npm run preview`: tras la primera carga se instala el service worker (18 recursos en caché), se apagó el servidor, se recargó y la app arrancó con todos sus datos.
- APIs revisadas contra la documentación oficial o los tipos instalados de cada librería: Badging (MDN), notificaciones web en iOS (WebKit), Firebase Auth/Firestore (documentación + tipos del SDK, incluido `auth/credential-already-in-use`), `importScripts` de Workbox (tipos de `workbox-build`), despliegue de Vite en GitHub Pages.
- **No verificado**: el flujo real de Atajos en un iPhone, ni notificaciones/insignia en un dispositivo físico (no tengo acceso a ellos desde aquí).

## Correcciones de la ronda de revisión (3)

- **Mes/Año/Semana**: el mensaje «Aún no hay metas en este periodo» sale una sola vez; el título de la semana es «Semana 51 · 14–20 dic» (sin romperse en dos líneas).
- **Calendario**: «Hecho» va tachado en verde; «No hecho» NO va tachado, con borde discontinuo y etiqueta propia («× No hecho»).
- **Accesibilidad**: botones de recordatorios con nombre claro («Marcar como hecho: …», «Reprogramar: …»), sin textos ocultos duplicados; las tarjetas de meta se leen «Meta: …, progreso N %».
- **Repasos**: el periodo aparece una sola vez (en el selector).
- **Metas sin fecha**: se listan con la etiqueta «Sin fecha» y su botón es «Fijar fecha» (con fecha sigue siendo «Reprogramar»).
- **Cierre de la noche**: el paso «Mañana» tiene «Saltar este paso»; si no hay prioridades, el cierre lo dice («Mañana empieza en blanco»).
- **Diálogos y formularios**: las hojas (y el recorrido) se desmontan al instante al cerrar o guardar; los formularios se vacían al cerrarse, para que no reaparezca texto viejo.
- Probado solo en el perfil de pruebas del servidor local (no se tocaron datos reales ni se probó Google ni la importación).

## Ronda 4: listas, cuentas, tablero con imagen y repaso anual

### Listas de pendientes en las prioridades del día
Cada una de las 3 prioridades de Hoy puede ser una **Meta**, una **Lista de pendientes** (añadir, marcar, editar, borrar, subir/bajar; contador «2 de 5 listos») o una **Nota corta**. «Agregar» pregunta el tipo; la lista se abre con el campo listo y **Enter** añade el siguiente pendiente. Las listas son del día: lo que no marcas no pasa solo. El **Cierre** tiene el paso «¿Los paso a mañana?» (Sí copia los pendientes sin marcar a la lista de mañana; No los deja). Las listas **no dan ni quitan puntos**. Se guardan en la base local (tabla `checklists`, Dexie **versión 3**, aditiva), se sincronizan con Firestore y van en la copia de seguridad (las copias antiguas siguen importándose). Las prioridades que ya existían siguen funcionando (se leen como notas).

### Cuentas: administrador e invitados
- Inicio de sesión con **usuario y contraseña** (Firebase Auth correo/contraseña). El usuario se convierte por dentro en `usuario@rumbo.local`; no hay verificación de correo.
- **Administrador**: quien tenía la sesión anónima la convierte en cuenta de administrador con `linkWithCredential`: **conserva el mismo uid y todos sus datos**, y antes de empezar se descarga una **copia de seguridad automática**. Si no quieres cambiar nada todavía, «Ahora no, seguir como hasta ahora» deja todo como estaba.
- **Invitados** (Más → Invitados, solo administrador): crear usuario + contraseña inicial, ver la lista, desactivar/reactivar, nueva contraseña y eliminar (borra su cuenta y sus datos en la nube). Cada invitado ve su Rumbo **vacío y con todas las funciones**, con sus propias metas, recordatorios, puntos y recompensas; no ve el panel de invitados ni la configuración de la nube. «Cerrar sesión» está en Más.
- **Aislamiento**: cada perfil tiene su propia base local (`rumbo` para el administrador, `rumbo-u-{uid}` para cada invitado) y en Firestore `users/{uid}/**` solo lo lee y escribe ese uid (`firestore.rules`).
- **Cómo crea el administrador a un invitado sin cerrar su sesión (gratis, sin Cloud Functions)**: usa una segunda instancia de Firebase con nombre propio (`rumbo-invitados`, sin persistencia). Sin Admin SDK, esa es también la única manera de administrar la cuenta ajena (desactivar, cambiar contraseña, borrar), así que **el administrador guarda la contraseña vigente de cada invitado en su propio árbol de Firestore** (`users/{admin}/guests/{uid}`), protegido por las reglas. Consecuencias que debes conocer: el administrador puede ver la contraseña de cada invitado (y el invitado hoy no puede cambiarla por su cuenta); «desactivar» cambia la contraseña de Auth por una aleatoria (los accesos ya abiertos caducan en ~1 h); y cualquiera con la clave web pública del proyecto podría registrar cuentas de correo/contraseña (quedan aisladas por las reglas y sin datos). Es el precio de no usar servidores de pago.
- **Primer administrador**: `config/admin` es un candado de una sola vez (se lee sin sesión, se crea solo con tu propio uid y nadie lo puede cambiar). Si la nube no está configurada, la app sigue funcionando en local como antes.

#### Pasos para activarlo en tu proyecto Firebase (una vez)
1. Consola de Firebase → Authentication → Método de acceso → activa **Correo electrónico/contraseña** (el anónimo y Google se pueden dejar).
2. Publica las reglas nuevas: pega `firestore.rules` en Firestore → Reglas → Publicar (o `firebase deploy --only firestore:rules`).
3. Despliega la app (ver «Desplegar en GitHub Pages»), ábrela, en la pantalla «Protege tu Rumbo con una cuenta» elige tu usuario y contraseña. Se descarga la copia de seguridad y tus datos quedan con llave.
4. Más → Invitados → crea los perfiles que quieras y pásales usuario y contraseña.

### Tablero 2027 con imagen
En Año: **Copiar metas 2027** (texto de todas las metas anuales, mensuales y semanales, con su «por qué», listo para ChatGPT o Midjourney) y **Subir imagen del tablero** (una por año). La imagen se comprime en el navegador a JPEG de **≈300 KB como máximo** (lado mayor 1600 px), se guarda en IndexedDB y se sincroniza dentro del documento del usuario (límite de Firestore 1 MB). **Sin Firebase Storage.** Sin imagen, no queda ningún hueco.

### Repaso anual y «¿Cómo sé que lo logré?»
- **Repaso anual** (Más → Repasos, y un aviso en Año durante diciembre y enero): metas anuales cumplidas y no cumplidas del año, con casillas para **pasar las no cumplidas al año siguiente** (quedan marcadas como reprogramadas).
- Campo opcional **«¿Cómo sé que lo logré?»** al crear o editar una meta; se ve en su ficha y en el texto que se copia del tablero.

### Pruebas
- `npm test`: 222 pruebas (puntos, listas, tablero, repaso anual, cuentas, migraciones…).
- `npm run test:emulador`: pruebas de inicio de sesión y reglas contra el **emulador de Firebase** (Auth 9099 + Firestore 8080; nunca tocan la nube real). Necesitan **Java 25 o superior** (lo exige `firebase-tools`; en esta máquina hay un JRE en `.tools/jdk25`, ignorado por git: `export PATH="$PWD/.tools/jdk25/jdk-25.0.5.1+2-jre/Contents/Home/bin:$PATH"`) y `firebase-tools`; ver `tests-emulador/`. Comprueban: crear invitado sin cerrar la sesión del administrador, entrar como invitado, que un invitado no lee lo del administrador ni al revés, desactivar/reactivar, nueva contraseña, eliminar, migración anónima→administrador sin perder datos y el candado de `config/admin`.
- Para usar la app contra el emulador en local: `VITE_FIREBASE_EMULATOR=1 npm run dev`.

## Limitaciones conocidas y pendientes

- Sin push con la app cerrada (ver arriba).
- Conflictos de sincronización: gana el último `updatedAt`; no hay fusión campo a campo.
- Los borrados lógicos no se purgan nunca de Firestore.
- Los datos de ejemplo de 2027 son editables pero no hay botón "restaurar ejemplo".
- Un invitado no puede cambiar su propia contraseña (la administra el administrador).
- El inicio de sesión con Google usa ventana emergente; en algunos iPhone en modo app instalada puede bloquearse (alternativa: dejar la sesión anónima y usar exportar/importar).
- Pendiente de pulir: marcar días anteriores de un hábito (por diseño no se permite, para mantener la disciplina), buscador de metas y arrastrar para reordenar.
