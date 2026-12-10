# Seguridad de CEDI Studio 5.3: qué cambió y cómo publicarlo

## Qué había antes

| Problema | Consecuencia |
|---|---|
| Contraseñas de todos los usuarios en texto plano en Firestore (`lms_users.pass`). | Cualquier visitante, sin iniciar sesión, podía descargarlas (la app entraba como usuario anónimo y leía la colección completa). |
| Toda la base, contraseñas incluidas, copiada en `localStorage`. | Quedaba en el navegador de cualquier computador del colegio. |
| El inicio de sesión comparaba la contraseña en el navegador. | No había ninguna verificación en el servidor. |
| Super Admin = "el correo coincide", evaluado en el navegador. | Bastaba con escribir directo en Firestore un usuario con ese correo y otra contraseña. |
| Código de registro de instructor en `js/00-config.js`. | Era visible para cualquiera con "Ver código fuente". |
| Nombres, empresas y SKU insertados como HTML sin escapar (XSS). | Un aprendiz podía ejecutar código en el navegador del instructor. |

## Los 8 errores al crear una app con IA, aplicados a CEDI Studio (diciembre 2026)

| # | Error | Cómo queda CEDI Studio |
|---|---|---|
| 1 | **No indexar la base de datos** | Toda consulta filtra por instructor, aprendiz o estado, y las que ordenan tienen índice compuesto en `firestore.indexes.json` (historial de órdenes y, desde ahora, el registro de actividad). El panel de actividad ya no descarga todo el historial: pide solo los últimos 30 días y máximo 300 eventos. El historial de órdenes va por páginas. Límite conocido: el Instructor Creador sigue recibiendo todos los colegios, fichas, aprendices y bodegas al entrar; está bien para cientos de aprendices, pero con decenas de miles habría que paginarlo. |
| 2 | **Pedirle todo de una vez** | La app está dividida en 38 módulos pequeños (`js/00-config.js` … `js/35-comentarios.js`), cada uno con una responsabilidad, y los cambios se hacen por partes con pruebas en cada una. |
| 3 | **No revisar lo que te da** | 153 pruebas de reglas y 12 grupos de pruebas de punta a punta corren solas en GitHub en cada cambio. Al revisar esta vez aparecieron dos fallas reales que ya están corregidas: (1) un aprendiz que ya había aceptado la autorización de datos quedaba «bloqueado» para su instructor, que no podía cambiarle el grupo, el nombre ni restablecerle la clave, porque la fecha de la autorización se convertía en otro tipo de dato al guardar; (2) las pruebas de reglas fallaban si el emulador conservaba datos de otra corrida. |
| 4 | **Dejar las API keys en el frontend** | No hay claves secretas en el código. La `apiKey` de Firebase y la clave de sitio de reCAPTCHA son públicas por diseño; la seguridad la ponen las reglas del servidor. |
| 5 | **No poner límites de uso** | Firebase limita los intentos de inicio de sesión y el plan gratuito se detiene en vez de cobrar. La app limita los eventos del registro (uno cada 3 o 30 s) y los comentarios (uno por minuto), y el servidor limita el tamaño de cada campo. Queda lista **App Check** (reCAPTCHA v3), apagada hasta que pongas la clave: con ella activa, Firebase rechaza los pedidos que no vengan de tu página (robots, scripts). Pasos en el README. |
| 6 | **No usar caché** | Los datos llegan con escuchas en vivo: se descargan una vez y luego solo llegan los cambios. El paquete de la app lleva su huella en el nombre (`paquete/app.<huella>.js`), así el navegador lo guarda un año y solo lo vuelve a bajar cuando cambia; las librerías se guardan 7 días. No se guarda la base de datos en el disco del navegador a propósito: muchos aprendices usan computadores compartidos del colegio. |
| 7 | **Confiar en el input del usuario** | El documento (6 a 15 números o letras, sin símbolos), el nombre (nombre y apellido, solo letras) y el correo se validan antes de crear la cuenta, también en la carga masiva, que ahora muestra en pantalla qué filas no entraron y por qué. El servidor vuelve a revisar el documento y el nombre, así nadie se lo salta llamando a la API directamente. |
| 8 | **Lanzar sin probar con gente real** | Botón **💬 Reportar un problema** en el panel del instructor y en el portal del aprendiz. Lo que escriben llega con la pantalla en la que estaban a **🛡️ Actividad de seguridad**. Guía del piloto con 3 personas en el README. |

## Las 6 fallas de una app hecha con IA, aplicadas a CEDI Studio (diciembre 2026)

| # | Falla | Cómo queda en CEDI Studio |
|---|-------|---------------------------|
| 1 | **Error boundaries** (un error deja la pantalla en blanco) | Todo error que no se manejó (también el de una promesa) muestra un aviso entendible y la app sigue funcionando. El ciclo de dibujo 3D ya atrapaba sus errores. Si un archivo de la app no llega al cargar, sale un aviso con **Reintentar** en lugar de una página a medias. |
| 2 | **API keys expuestas** | No hay claves secretas en el código. La `apiKey` web de Firebase es pública por diseño: identifica el proyecto pero no da permisos (los permisos están en `firestore.rules`). Lo que sí debes hacer: **restringir la clave** a tu dominio y activar **App Check** (pasos en «Pasos que debes hacer tú en la consola»). |
| 3 | **Cargas infinitas** | Toda lectura o escritura en la nube tiene un tiempo límite de 20 s (30 s para el inicio de sesión). Si no responde, el botón se libera y sale un mensaje claro («La conexión está muy lenta…»). Si la bodega del grupo no llega, ya no se queda esperando en silencio: a los 10 s pide revisar el internet. |
| 4 | **Cero observabilidad** | Los errores de la app quedan en **🛡️ Actividad de seguridad** con el icono 🐞: qué falló, en qué archivo y línea, en qué pantalla y a quién. Como máximo 5 por sesión y sin repetir, para no llenar el registro. El instructor ve los de sus aprendices; el creador ve todos. |
| 5 | **Formularios frágiles** | Un formulario no se envía dos veces: mientras el primer envío sigue en curso, el botón queda deshabilitado y los clics o Enter extra no hacen nada. Los campos de texto tienen largo máximo (200 caracteres; 128 la contraseña; 2.000 los textos largos). El servidor vuelve a validar tipos y largos en `firestore.rules`. |
| 6 | **Datos sin acceso seguro** | Las reglas niegan todo por defecto y cada colección dice quién lee y quién escribe (121 pruebas automáticas). Un aprendiz solo ve lo suyo y lo de su grupo; un instructor solo lo de sus fichas. La única lectura sin sesión es `lms_logins` (ver «Límites»), que no trae datos personales. |

**Para que funcione el registro de errores hay que publicar `firestore.rules`** (agrega el tipo `error_app`).

## Los 4 puntos del video, aplicados a CEDI Studio

1. **Token en localStorage / XSS.**
   - Todo el texto de usuario se escapa (`esc()` en `js/01-core.js`).
   - Se quitaron los `onclick` en línea.
   - Hay una *Content-Security-Policy* en `index.html` que bloquea scripts inyectados.
   - La sesión de Firebase vive en `sessionStorage` y se borra al cerrar la pestaña.
   - Ya no se guarda la base en `localStorage`, y la app limpia la copia que dejó la versión anterior.
2. **Admin en el frontend.**
   - Todos los permisos están en `firestore.rules`, en el servidor.
   - El Instructor Creador se reconoce por su correo **verificado** en el token de Firebase Authentication, no por un campo editable.
   - Los instructores nuevos quedan *pendientes* hasta que el creador los aprueba.
   - Cada instructor ve únicamente sus colegios, fichas, aprendices, bodegas y órdenes.
   - Un aprendiz no puede cambiar su rol, su ficha, la retroalimentación docente ni el plazo de sus órdenes. El servidor aplica el SLA con su propio reloj.
3. **Endpoints sin límite de intentos.**
   - Firebase Authentication bloquea por su cuenta los intentos repetidos (`auth/too-many-requests`).
   - El formulario agrega una espera creciente después de 5 fallos.
   - Los códigos de invitación pasaron de 4 a 8 caracteres aleatorios criptográficos.
   - *Recomendado:* activar **App Check** (reCAPTCHA Enterprise) en la consola de Firebase para que solo tu sitio pueda llamar a la base.
4. **Sin 2FA / OTP / verificación de correo.**
   - Los instructores **ya no verifican su correo** (los correos de verificación no llegaban a muchos correos institucionales): el filtro es la **aprobación del Instructor Creador**, que ve el nombre y el correo de cada uno antes de aprobarlo. Solo el Creador verifica su propio correo.
   - Recuperar la contraseña se hace por correo.
   - *Opcional:* 2FA con SMS o TOTP requiere pasar el proyecto a *Firebase Authentication with Identity Platform* (plan Blaze). Las cuentas de aprendices usan su documento y no tienen correo real, así que para ellos no aplica.

## Checklist de 25 puntos ("Claude, no quiero que me hackeen la app"), aplicado a CEDI Studio

| # | Punto | Estado en CEDI Studio |
|---|---|---|
| 1 | Autenticación sólida | Firebase Authentication. El Creador aprueba a cada instructor (sin verificación de correo). Las claves nuevas exigen mínimo 8 caracteres con letras y números, sin el documento. Las claves comprometidas (migradas, restablecidas o iguales al documento) **se deben cambiar al entrar**. |
| 2 | Claves API fuera del código | La `apiKey` web de Firebase es pública por diseño: identifica el proyecto, no da permisos. Los permisos están en `firestore.rules`. **Restríngela** (ver pasos). |
| 3 | Base de datos protegida | Todo lo decide `firestore.rules`. Cada instructor ve solo lo suyo y el aprendiz solo lo propio. Lo cubren **83 pruebas automáticas** de ataques. |
| 4 | HTTPS forzado | Netlify sirve con HTTPS. `_headers` agrega HSTS (2 años) y `upgrade-insecure-requests`. |
| 5 | Contraseñas con hash | Las guarda Firebase Authentication con hash (scrypt). La base ya no tiene ninguna contraseña. |
| 6 | Validar en el servidor | Las reglas validan tipos y tamaños: logo ≤ 200 KB y solo PNG/JPG/WEBP, bodega ≤ 600 objetos, órdenes de 1 a 50 líneas con plazo ≤ 3 días que nacen pendientes, códigos de ficha ≤ 2 años, guías conocidas y notas solo de guías habilitadas. |
| 7 | Protección XSS | Todo texto de usuario pasa por `esc()`. No hay `onclick` en línea. La CSP solo permite scripts del propio sitio (`script-src 'self'`). |
| 8 | Vigilar actividad rara | Nueva colección `lms_audit`, solo para agregar: escrituras rechazadas, 3 o más intentos fallidos, cambios y restablecimientos de clave. Se revisa en **🛡️ Actividad de seguridad**. |
| 9 | Blindar rutas de admin | No hay rutas de servidor. Los poderes del Creador salen de su correo verificado en el token, no de un campo editable. |
| 10 | Consultas parametrizadas | Firestore no usa SQL, así que no hay inyección SQL. Las consultas usan `where()` con valores, no texto armado. |
| 11 | Variables de entorno | El código no guarda secretos de servidor. La configuración web de Firebase no es secreta. |
| 12 | Límite de peticiones | Firebase Auth bloquea los intentos repetidos y el formulario agrega una espera creciente. *Recomendado:* App Check para frenar los bots. |
| 13 | CORS restringido | No hay API propia. Firebase acepta solo los dominios autorizados en Authentication. La restricción por *referrer* de la clave cierra el resto. |
| 14 | Cabeceras de seguridad | `_headers`: CSP, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`. |
| 15 | Cookies seguras | La app no usa cookies. La sesión vive en `sessionStorage` y se borra al cerrar la pestaña. |
| 16 | Protección CSRF | No aplica: no hay cookies de sesión. Cada petición lleva el token de Firebase en la cabecera. |
| 17 | Enlaces que caducan | El **número de la ficha no vence**. Lo que vence es el código para unirse (CEDI-XXXXXXXX): dura **2 años**, lo que dura la formación. Si el código se filtra, **🔄 Renovar** crea uno nuevo e invalida el anterior. El servidor rechaza los vencidos. El correo de restablecimiento de Firebase también caduca. |
| 18 | Límite de archivos | Logo: solo PNG/JPG/WEBP, hasta 5 MB al elegirlo, máximo 8000 px, se comprime a 256 px y el servidor exige ≤ 200 KB. Importación masiva: máximo 200 líneas. |
| 19 | Precios en el servidor | Equivale al **cierre de las órdenes**. Ya no hay notas, y el servidor rechaza cualquier nota que se intente escribir. Con su propio reloj decide si la orden quedó *completada* (a tiempo) o *vencida*, e impide ampliar plazos. |
| 20 | Sin modo depuración | No hay `console.log` de datos ni `debugger`. El modo emulador solo se activa en `localhost` con `?emulator=1`. |
| 21 | Dependencias al día | Three.js r187 y Firebase 13.4.0. `npm audit --omit=dev` da **0 vulnerabilidades**. Las 20 restantes son de herramientas de desarrollo (firebase-tools) y no se publican. |
| 22 | Fuera paquetes inútiles | El paquete de Three.js incluye solo los módulos usados (se quitó el bloom). No se carga nada desde un CDN. |
| 23 | Archivos expuestos | La carpeta `sitio/` publica solo la página: sin `tests/`, `scripts/`, `firestore.rules`, `package.json` ni `.git`. |
| 24 | Secretos en Git | El historial no tiene secretos de servidor. El antiguo código de registro `CEDI-INST-2026` aparece en commits viejos, pero **ya no se usa**: el registro de instructores lo aprueba el Creador. |
| 25 | Revocar claves | Las contraseñas comprometidas quedan marcadas y se cambian obligatoriamente. Si sospechas un abuso de la `apiKey`, se puede rotar en Google Cloud (pasos abajo). |

### Pasos que debes hacer tú en la consola (5 minutos)
1. **Publica las reglas nuevas** (`npm run deploy:reglas`). Publica también los índices: el comando ya los incluye. Sin las reglas no funcionan el registro de actividad, los códigos que vencen, el avance en las guías ni el cierre de órdenes sin nota.
2. **Restringe la clave web:** Google Cloud Console → APIs y servicios → Credenciales → la clave *Browser key* del proyecto `cedi-tiol`:
   - Restricción de aplicaciones: *Sitios web (HTTP referrers)* con `https://steady-centaur-f63620.netlify.app/*` y `http://localhost/*`.
   - Restricción de API: *Identity Toolkit API*, *Token Service API* y *Cloud Firestore API*.
3. **Activa App Check** (Firebase Console → App Check) con reCAPTCHA Enterprise. Primero en modo monitoreo; actívalo para Firestore y Authentication cuando veas tráfico verificado.
4. Si alguna vez se filtró una contraseña de administrador, cámbiala y revisa **🛡️ Actividad de seguridad**.

## Pasos para publicar (en este orden)

> Haz una copia de seguridad antes: Firebase Console → Firestore → Importar/Exportar, o usa `gcloud firestore export`.

1. **Firebase Console → Authentication → Método de inicio de sesión:** activa **Correo electrónico/contraseña**. Por ahora deja también **Anónimo**, que lo usa la migración.
2. **Authentication → Configuración → Dominios autorizados:** agrega el dominio donde publicas la app.
3. **Publica el código nuevo** con las reglas *antiguas* todavía activas.
4. **Inicia sesión como Instructor Creador** con tu correo y tu contraseña de siempre. La cuenta se traslada sola a Firebase Authentication. Verifica el correo que te llega y pulsa **Ya verifiqué**.
5. Ve a **Control Global → 🔐 Migrar cuentas antiguas.**
   - Cada usuario queda en Firebase Authentication **con su misma contraseña**, y la contraseña se borra de la base.
   - Las cuentas que no se pueden migrar (por ejemplo, con contraseña de menos de 6 caracteres, el mínimo de Firebase) quedan marcadas con **"restablecer acceso"**. Su instructor lo resuelve con el botón **🔑 Acceso**.
   - Los instructores quedan pendientes hasta que el Creador los aprueba (no se envía correo de verificación).
6. **Publica las reglas e índices nuevos:** `firebase deploy --only firestore:rules,firestore:indexes`, o copia `firestore.rules` en Firestore → Reglas.
7. **Desactiva el inicio de sesión Anónimo** y pon `LEGACY_MIGRATION = false` en `js/00-config.js`.

## Cómo inician sesión ahora

- **Instructores:** correo y contraseña. Si la olvidan, usan "¿Olvidaste tu contraseña?" y reciben un correo.
- **Aprendices:** número de documento y contraseña. Si el aprendiz la olvida, el instructor pulsa **🔑 Acceso** y desde ahí el aprendiz entra con su documento como contraseña. Luego la puede cambiar con **🔒 Clave**.
  - Sin un servidor propio (Cloud Functions, plan Blaze), Firebase no permite cambiar la contraseña de *otra* cuenta. Por eso, al restablecer, se crea una cuenta nueva vinculada al mismo perfil. La anterior queda sin acceso porque las reglas exigen el vínculo `lms_accounts`.

## Flota (versión 5.4)

La flota se guarda dentro del documento de la bodega (`fleet`), sin lecturas extra. Las reglas limitan la lista a 5 vehículos para que nadie infle el documento. Solo el dueño de la bodega (o su instructor) puede escribirla, igual que el resto de la bodega. Después de actualizar `firestore.rules` hay que publicarlas de nuevo (`npm run deploy:reglas`).

## Resumen de la práctica (versión 5.4 ampliada)

Al cerrar una orden, el navegador del aprendiz guarda `practica`: un mapa plano con números, sí/no y textos cortos (vehículo, placa, día, novedad). Las reglas (`validPractica`) solo aceptan las claves conocidas, revisan el tipo de cada una y limitan el largo de los textos; cualquier otro campo se rechaza. Los procesos de las guías van en `practica.proc`, un mapa de máximo 60 valores (números o sí/no). No contiene notas ni datos personales. Como todo lo que envía el navegador, es un registro de la práctica, no una prueba infalsificable. Hay que publicar las reglas de nuevo (`npm run deploy:reglas`).

## Límites que siguen existiendo

- **El cierre de una orden lo envía el navegador del aprendiz** al terminar la simulación. Como ya no hay notas, lo único que alguien con conocimientos técnicos podría hacer es marcar *completada* una orden a tiempo sin hacer la simulación. El servidor no le deja cambiar el plazo ni marcarla completada fuera de tiempo.
- **Asistencia:** se guarda dentro de la ficha, así que un aprendiz puede leer la asistencia de sus compañeros de ficha.
- **`lms_logins` (documento → cuenta)** se puede consultar sin sesión, uno por uno, para permitir el inicio de sesión con documento. Revela si un documento está registrado, pero no expone datos personales.

## Pruebas

```bash
npm install
npm run test:reglas   # 153 pruebas de las reglas en el emulador de Firestore (requiere Java)
npm run test:e2e      # pruebas de punta a punta (con emuladores y `npm run servir` corriendo)
```

Las dos corren solas en GitHub Actions en cada `push` (`.github/workflows/pruebas.yml`).

## Bodegas por grupo

- Solo el instructor de la ficha puede poner o cambiar el campo `grupo` de un aprendiz (número de 1 a 20). El aprendiz no puede cambiárselo.
- La bodega `g_<ficha>_<grupo>` solo la leen y la editan los aprendices cuyo perfil tiene esa ficha y ese grupo, su instructor y el creador.
- Los integrantes no pueden cambiar la observación docente, las zonas bloqueadas, la ficha ni el grupo de la bodega.
- `lastBy` y `lastAt` registran quién guardó por última vez.
- Hay que volver a publicar `firestore.rules`. Las pruebas de `tests/reglas.test.cjs` cubren estos casos.

## Hallazgos de interventoría (`lms_hallazgos`)

- Solo el instructor crea hallazgos, a su nombre (`instructorId`), siempre en estado `abierto` y solo en bodegas que son suyas (el servidor lo verifica leyendo la bodega).
- Los leen el instructor que los creó, el creador y los aprendices dueños de esa bodega: el aprendiz individual o los integrantes del grupo. Otro grupo no los ve.
- El aprendiz solo puede cambiar `estado` a `corregido` y escribir `respuesta`, `respAt` y `respPor`. No puede cambiar el texto, el tipo, la gravedad ni la ubicación, ni cerrarlo, borrarlo o tocar uno ya cerrado.
- Cerrar, reabrir y borrar es solo del instructor.
- Los textos tienen límite (600 caracteres el hallazgo y la respuesta) y el tipo, la gravedad y el estado solo aceptan los valores conocidos.


## Datos personales (Ley 1581 de 2012 y Decreto 1377 de 2013)

- Nadie usa la app sin aceptar antes la autorización de tratamiento de datos. Queda en el perfil, en el campo `datos`, con la fecha del servidor (`at == request.time`, no se puede inventar).
- Un menor de edad no puede aceptar sin escribir el nombre de su acudiente: el servidor lo rechaza.
- Solo el dueño del perfil puede escribir su propio `datos`; el instructor no puede aceptar por él.
- Política publicada en `privacidad.html`. Completa los datos entre [CORCHETES] antes de publicar.
- **«🔐 Mis datos»**: cada titular ve y descarga solo sus datos (las reglas de Firestore ya limitan qué puede leer) y sus solicitudes quedan en `lms_audit` (tipo `solicitud_datos`, solo agregar, máx. 600 caracteres).
- **App instalable**: `sw.js` solo guarda archivos GET del mismo sitio; nunca respuestas de Firebase ni datos de aprendices. `_headers` lo sirve sin caché para que cada versión nueva se aplique.
- **Eliminar fichas**: el instructor solo puede borrar bodegas y accesos por documento de SUS aprendices (las reglas lo verifican); cada eliminación queda en `lms_audit` (tipo `borrar_ficha`).
- **Último ingreso**: el usuario solo puede escribir su propio `ultimoIngreso` y solo con la hora del servidor (`request.time`); no puede inventar fechas.
- Hay que volver a publicar `firestore.rules`.

## Ambiente de pruebas

- `localhost` y las vistas previas de Netlify usan el proyecto `cedi-tiol-pruebas` (si está configurado en `FIREBASE_CONFIG_PRUEBAS`), así las pruebas no tocan datos reales de aprendices.
- Publica las mismas reglas allí: `npm run deploy:reglas:pruebas`.

## Copias de seguridad

- El respaldo que descarga el instructor solo trae lo que las reglas ya le dejan leer (sus colegios, fichas, aprendices, avance de guías, bodegas, órdenes y hallazgos). Guárdalo en un lugar privado: contiene datos personales.
- El respaldo automático de Firestore (plan Blaze) se configura con `gcloud firestore backups schedules create` (ver README).
