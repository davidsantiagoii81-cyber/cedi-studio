# Seguridad de CEDI Studio 5.0: qué cambió y cómo publicarlo

## Qué había antes

| Problema | Consecuencia |
|---|---|
| Contraseñas de todos los usuarios en texto plano en Firestore (`lms_users.pass`). | Cualquier visitante, sin iniciar sesión, podía descargarlas (la app entraba como usuario anónimo y leía la colección completa). |
| Toda la base, contraseñas incluidas, copiada en `localStorage`. | Quedaba en el navegador de cualquier computador del colegio. |
| El inicio de sesión comparaba la contraseña en el navegador. | No había ninguna verificación en el servidor. |
| Super Admin = "el correo coincide", evaluado en el navegador. | Bastaba con escribir directo en Firestore un usuario con ese correo y otra contraseña. |
| Código de registro de instructor en `js/00-config.js`. | Era visible para cualquiera con "Ver código fuente". |
| Nombres, empresas y SKU insertados como HTML sin escapar (XSS). | Un aprendiz podía ejecutar código en el navegador del instructor. |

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
   - Un aprendiz no puede cambiar su rol, su ficha, la nota docente ni el plazo de sus órdenes. El servidor aplica el SLA con su propio reloj.
3. **Endpoints sin límite de intentos.**
   - Firebase Authentication bloquea por su cuenta los intentos repetidos (`auth/too-many-requests`).
   - El formulario agrega una espera creciente después de 5 fallos.
   - Los códigos de invitación pasaron de 4 a 8 caracteres aleatorios criptográficos.
   - *Recomendado:* activar **App Check** (reCAPTCHA Enterprise) en la consola de Firebase para que solo tu sitio pueda llamar a la base.
4. **Sin 2FA / OTP / verificación de correo.**
   - Los instructores deben **verificar su correo** antes de operar (lo exigen las reglas).
   - Recuperar la contraseña se hace por correo.
   - *Opcional:* 2FA con SMS o TOTP requiere pasar el proyecto a *Firebase Authentication with Identity Platform* (plan Blaze). Las cuentas de aprendices usan su documento y no tienen correo real, así que para ellos no aplica.

## Pasos para publicar (en este orden)

> Haz una copia de seguridad antes: Firebase Console → Firestore → Importar/Exportar, o usa `gcloud firestore export`.

1. **Firebase Console → Authentication → Método de inicio de sesión:** activa **Correo electrónico/contraseña**. Por ahora deja también **Anónimo**, que lo usa la migración.
2. **Authentication → Configuración → Dominios autorizados:** agrega el dominio donde publicas la app.
3. **Publica el código nuevo** con las reglas *antiguas* todavía activas.
4. **Inicia sesión como Instructor Creador** con tu correo y tu contraseña de siempre. La cuenta se traslada sola a Firebase Authentication. Verifica el correo que te llega y pulsa **Ya verifiqué**.
5. Ve a **Control Global → 🔐 Migrar cuentas antiguas.**
   - Cada usuario queda en Firebase Authentication **con su misma contraseña**, y la contraseña se borra de la base.
   - Las cuentas que no se pueden migrar (por ejemplo, con contraseña de menos de 6 caracteres, el mínimo de Firebase) quedan marcadas con **"restablecer acceso"**. Su instructor lo resuelve con el botón **🔑 Acceso**.
   - Los instructores reciben un correo para verificar su cuenta.
6. **Publica las reglas nuevas:** `firebase deploy --only firestore:rules`, o copia `firestore.rules` en Firestore → Reglas.
7. **Desactiva el inicio de sesión Anónimo** y pon `LEGACY_MIGRATION = false` en `js/00-config.js`.

## Cómo inician sesión ahora

- **Instructores:** correo y contraseña. Si la olvidan, usan "¿Olvidaste tu contraseña?" y reciben un correo.
- **Aprendices:** número de documento y contraseña. Si el aprendiz la olvida, el instructor pulsa **🔑 Acceso** y desde ahí el aprendiz entra con su documento como contraseña. Luego la puede cambiar con **🔒 Clave**.
  - Sin un servidor propio (Cloud Functions, plan Blaze), Firebase no permite cambiar la contraseña de *otra* cuenta. Por eso, al restablecer, se crea una cuenta nueva vinculada al mismo perfil. La anterior queda sin acceso porque las reglas exigen el vínculo `lms_accounts`.

## Límites que siguen existiendo

- **La nota de una orden la calcula el navegador del aprendiz** durante la simulación. Las reglas impiden ampliar el plazo, poner nota fuera de 1.0–5.0 o puntuar una orden vencida. Aun así, alguien con conocimientos técnicos podría enviar una nota alta en una orden a tiempo sin hacer la simulación. Para impedirlo del todo, la nota tendría que calcularla una Cloud Function.
- **La nota de diseño 3D** (`layoutGrade`) la recalcula el validador cuando el aprendiz guarda. Eso reemplaza la nota que haya puesto el instructor, igual que en la versión anterior. La observación docente sí está protegida.
- **Asistencia:** se guarda dentro de la ficha, así que un aprendiz puede leer la asistencia de sus compañeros de ficha.
- **`lms_logins` (documento → cuenta)** se puede consultar sin sesión, uno por uno, para permitir el inicio de sesión con documento. Revela si un documento está registrado, pero no expone datos personales.

## Pruebas

```bash
npm install
npm run test:reglas   # 36 pruebas de las reglas en el emulador de Firestore (requiere Java)
```
