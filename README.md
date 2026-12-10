# CEDI Studio 5.5

Plataforma modular de formación logística multi-colegio con simulador 3D PBR, diseño CAD de Centros de Distribución, gestión de empresas/catálogos propios y evaluación WMS con SLA.

## Versión 5.5 profesional: ambiente de pruebas, datos personales, respaldos, reportes y más (diciembre 2026)

### 1. Ambiente de pruebas separado
La app elige sola a qué Firebase conectarse:
- **En el sitio publicado** usa el proyecto real `cedi-tiol`.
- **En tu computador (`localhost`) y en las vistas previas de Netlify** (direcciones con `--`, por ejemplo `deploy-preview-3--tu-sitio.netlify.app`) usa el **proyecto de pruebas**, si lo configuraste. Abajo a la izquierda aparece una etiqueta amarilla «🧪 Ambiente de pruebas».
- Si no lo has configurado, esas direcciones usan el proyecto real y la etiqueta sale en rojo, para que no se te olvide.
- `?ambiente=real` fuerza el proyecto real y `?emulator=1` usa los emuladores locales.

**Cómo crear el proyecto de pruebas (10 minutos, gratis):**
1. En [console.firebase.google.com](https://console.firebase.google.com) crea un proyecto llamado `cedi-tiol-pruebas` (sin Google Analytics).
2. **Authentication → Comenzar → Correo electrónico/contraseña → Habilitar.**
3. **Firestore Database → Crear base de datos →** modo producción, misma región que el real.
4. Publica las reglas en ese proyecto: `npm run deploy:reglas:pruebas`.
5. **Configuración del proyecto → Tus apps → Web (`</>`)**, registra la app y copia los 6 valores en `FIREBASE_CONFIG_PRUEBAS` de `js/00-config.js` (no toques `FIREBASE_CONFIG`, el real).
6. En **Authentication → Configuración → Dominios autorizados** agrega `localhost` y tu dominio de Netlify.
7. Crea allí tu cuenta de Instructor Creador con el mismo correo que en el proyecto real.

### 2. Autorización de datos personales (Ley 1581 de 2012)
- La primera vez que alguien entra, la app le muestra la autorización de tratamiento de datos y no lo deja seguir hasta que la acepte. Si la rechaza, se cierra la sesión.
- Si el aprendiz es **menor de edad**, debe escribir el nombre completo de su **acudiente** y confirmar que está de acuerdo. El servidor no acepta la autorización de un menor sin acudiente.
- Queda guardado en el perfil (`datos`: versión, fecha del servidor, menor, acudiente). Si cambias el texto, sube `DATOS_VERSION` en `js/30-datos-personales.js` y todos la vuelven a aceptar.
- La política completa está en **`privacidad.html`** (enlace al pie del inicio de sesión). **Antes de publicar, completa lo que está entre [CORCHETES]** (responsable, NIT, ciudad, correo de contacto) y, si puedes, que la revise un abogado.

### 3. Copias de seguridad
- Botón **💾 Respaldo** en el panel del instructor: descarga un archivo `.json` con sus colegios, fichas, aprendices, avance de guías, bodegas, órdenes y hallazgos. El Creador descarga todo. Debajo del botón dice cuándo fue el último respaldo y avisa si pasaron más de 30 días.
- **Respaldo automático diario (opcional, requiere el plan Blaze de pago por uso; cuesta centavos):**
  ```bash
  gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14w --project=cedi-tiol
  ```

### 4. Pruebas automáticas en GitHub
- `.github/workflows/pruebas.yml` corre en cada `push` a `main` o `desarrollo`: arma el paquete de producción, corre las pruebas de las reglas y las pruebas de punta a punta (un navegador real usando la app contra los emuladores). No toca el proyecto real ni gasta créditos de Firebase o Netlify.
- El resultado se ve en la pestaña **Actions** del repositorio. Si algo falla, deja las capturas como archivo descargable.
- En tu computador: `npm run test:reglas` y, con los emuladores y `npm run servir` corriendo, `npm run test:e2e` (o `SUITES=senal,frio npm run test:e2e`).

### 5. Reporte del aprendiz en PDF
- Botón **📄 Reporte** en cada aprendiz (panel del instructor) y **📄 Mi reporte** en el portal del aprendiz.
- Trae asistencia, avance de las guías, órdenes con nota y tiempos, estado de la bodega y hallazgos de interventoría, con espacio para firmas. **🖨️ Imprimir / Guardar PDF** usa el diálogo del navegador («Guardar como PDF»).

### 6. Carga más rápida
- `npm run build` (lo que corre Netlify) junta los 38 archivos de la app en **un solo `paquete/app.<huella>.js`** reducido (unos 555 KB en lugar de 700 KB en 38 pedidos). La huella cambia cuando cambia el código, así el navegador lo guarda un año sin riesgo de usar una copia vieja.
- Barra de carga arriba mientras abre y, si algo falla al cargar, un aviso con botón **Recargar**.
- **Calidad 3D automática:** si el equipo no alcanza 24 cuadros por segundo, el simulador baja la calidad un nivel y lo avisa. Si eliges la calidad a mano, se respeta tu elección.

### 7. Dominio propio (por ejemplo `cedistudio.co`)
No hace falta cambiar código. Pasos:
1. Compra el dominio (en Colombia, `.co` o `.com.co`, en cualquier registrador).
2. En Netlify: **Domain management → Add a domain**, escríbelo y sigue las instrucciones: o cambias los servidores DNS del dominio a los de Netlify (lo más fácil) o creas los registros `A` / `CNAME` que te indique. Netlify activa HTTPS gratis en unos minutos.
3. En Firebase: **Authentication → Configuración → Dominios autorizados →** agrega el dominio nuevo (y `www.` si lo usas). Sin esto el inicio de sesión falla.
4. Recomendado: en **Google Cloud Console → APIs y servicios → Credenciales**, abre la clave de API del navegador y en **Restricciones de aplicaciones → Sitios web** deja solo tu dominio, `*.netlify.app` de tu sitio y `localhost`.
5. Cambia el enlace del sitio donde lo hayas compartido; la dirección de Netlify sigue funcionando.

### 8. Novedades y recorrido de bienvenida
- Al entrar por primera vez, un **recorrido** señala las partes principales del panel (instructor) o del portal (aprendiz). Se puede saltar.
- Cuando hay versión nueva, aparece una vez la ventana **🆕 Novedades**. Se abre cuando quieras con el botón «🆕 CEDI Studio 5.5» de arriba o «🆕 Novedades» del aprendiz. Para anunciar cambios, edita `NOVEDADES` y `APP_VERSION` en `js/33-bienvenida.js`.

### 9. Límites de uso: App Check (opcional, recomendado antes de abrir a muchos colegios)
Impide que alguien use tu base de datos con un programa propio (robots, scripts), sin pasar por la página. Es gratis.
1. En [google.com/recaptcha/admin](https://www.google.com/recaptcha/admin) crea una clave **reCAPTCHA v3** con tu dominio (por ejemplo `steady-centaur-f63620.netlify.app` y tu dominio propio).
2. En Firebase Console → **App Check → Apps →** tu app web → **reCAPTCHA v3**: pega la **clave secreta** y guarda.
3. Pega la **clave de sitio** (la otra, la pública) en `APP_CHECK_CLAVE_SITIO` de `js/00-config.js` y publica. `npm run build` abre la política de seguridad solo lo necesario para reCAPTCHA.
4. Espera un par de días mirando en App Check → **Métricas** que casi todo el tráfico salga «verificado». Entonces, en **Cloud Firestore → Aplicar (Enforce)**. Desde ese momento Firebase rechaza lo que no venga de tu página.
- App Check solo funciona en el sitio publicado. En tu computador y en las vistas previas se usa el proyecto de pruebas, sin App Check.

### 10. Prueba con 3 personas antes de lanzar
1. Escoge 3 personas que no conozcan la app (idealmente 2 aprendices y 1 instructor de otro colegio).
2. Dales acceso **sin explicarles nada**: solo el enlace y el código de la ficha.
3. Pídeles 3 tareas: «crea tu bodega», «haz la guía 5» y «despacha una orden». Si puedes, míralas sin ayudarlas y anota dónde dudan.
4. Lo que no entiendan o falle lo envían con **💬 Reportar un problema**. Lo lees en **🛡️ Actividad de seguridad** con la pantalla en la que estaban.
5. Arregla lo que se repita en 2 de las 3 personas antes de abrir a todo el colegio.


### 11. «🔐 Mis datos» (derechos del titular, Ley 1581)
Botón en el encabezado del aprendiz y del instructor. Cada persona **ve** los datos que la plataforma guarda de ella, los **descarga** en un archivo (perfil sin contraseña, avance de guías, bodega, órdenes, hallazgos y asistencia, solo los suyos) y **pide** consulta, corrección, eliminación o revocar la autorización. La solicitud llega al instructor en **Actividad de seguridad** como «Solicitud sobre datos personales», con el plazo de ley (10 días hábiles para consultas, 15 para reclamos).

### 12. Excel de seguimiento por ficha
En cada grupo del panel del instructor, el botón **📊 Excel** descarga `seguimiento-ficha-<código>-<fecha>.xlsx` con tres hojas: *Seguimiento* (una fila por aprendiz: último ingreso, días sin entrar, guías, órdenes, hallazgos, asistencia), *Guías* (estado de cada guía por aprendiz) y *Datos de la ficha*. Se arma en el navegador, sin librerías externas; abre en Excel, Google Sheets y LibreOffice.

### 13. «Necesitan atención» en el inicio del instructor
Lista a los aprendices que no han entrado nunca o llevan 7 días o más sin entrar, que tienen 2 o más guías habilitadas sin terminar, hallazgos de interventoría abiertos u órdenes con el plazo vencido. El último ingreso se guarda con la hora del servidor (como mucho una escritura cada 12 horas por persona, para no gastar cuota).

### 14. Instalar como app (celular y computador)
En el sitio publicado (https) aparece el botón **📲 Instalar app**: CEDI Studio queda con su ícono, abre en su propia ventana y carga más rápido. El *service worker* (`sw.js`) solo guarda los **archivos** de la aplicación (código, estilos, modelos, íconos); **nunca** guarda datos de aprendices: las peticiones a Firebase ni se tocan. Cada publicación cambia su versión y borra el caché viejo. Para quitarlo de un equipo: abrir la página con `?sw=0`.

### 15. Colores: azul logístico
La marca pasó del verde al **azul marino** (confianza, orden, el color más usado en transporte y logística) con **naranja de seguridad** de acento (acción y visibilidad, como los chalecos y la señalización de bodega). El verde se conserva solo donde significa algo: «correcto / completada / presente», las zonas del piso 3D, los semáforos y las señales de salida y seguridad (NTC 1461), que por norma son verdes.


### 16. Eliminar fichas y colegios
En **Mis Grupos y Colegios**, cada ficha tiene **🗑️ Eliminar ficha**. Se confirma escribiendo el número de la ficha y borra la ficha, su código de invitación y todo lo de sus aprendices (perfil, acceso por documento, bodegas 3D individuales y de grupo, avance en las guías, órdenes y hallazgos). Sirve también para atender una solicitud de eliminación de la Ley 1581. Descarga el respaldo antes: no se puede deshacer. El registro de **Actividad de seguridad** se conserva y anota quién eliminó qué ficha. La cuenta de inicio de sesión del aprendiz en Firebase Authentication queda sin perfil y ya no puede entrar; si quieres borrarla del todo, hazlo en la consola de Firebase (Authentication). Un colegio se puede eliminar (**🗑️ Eliminar colegio**) cuando ya no tiene fichas.

### 17. El CEDI del aprendiz nace en blanco
Al crear su usuario, la bodega del aprendiz no trae nada: ni zonas, ni racks, ni muelles, ni empresa o catálogo de ejemplo. El aprendiz:
- crea su empresa y su catálogo en **🏢 Empresa**;
- decide el **tamaño del edificio** (16 a 120 m por lado, panel «🏗️ Tamaño del edificio» del diseñador);
- ubica cada pieza y cambia su **tamaño** (zonas, racks, mezanine, mesas, carriles demarcados y señales) y su **color** (zonas y piezas; los equipos de manutención, las señales NTC y el cuarto frío conservan sus colores reglamentarios). «Original» devuelve el color de fábrica.

**🧹 Vaciar** quita todo lo ubicado (se puede deshacer antes de guardar). Cuando el instructor habilita el cuarto frío o el cuarto de equipos, se **desbloquean en el catálogo**: ya no se colocan solos. Las bodegas que ya existían no cambian. Las reglas limitan el edificio a 16–120 m por lado (hay que publicar las reglas de nuevo).

### 18. Practicar la ruta de entrega
La ruta por la ciudad llega al final de una **orden de despacho** (después de validar la salida en portería). Además, el aprendiz tiene en su portal **🚚 Practicar ruta de entrega**: sale directo a la ciudad con un camión de su flota ya cargado en orden LIFO, con 2 o 3 entregas, novedades, comparendos y costo de ACPM. No crea órdenes ni cuenta para la nota.
## Novedades incluidas en esta versión
1. **Correcciones técnicas 3D:**
   - Cuadrícula única en `y = 0.015` (sin superposición con zonas) controlable desde el botón **▦ Cuadrícula** en todos los modos.
   - Portón motorizado seccional completamente animado (las franjas suben junto con el panel).
   - Validación de altura real en el 2do nivel (Mezanine): obliga a subir por las escaleras para completar la auditoría.
2. **Guía paso a paso para el aprendiz (`js/10-guia-aprendiz.js`):**
   - Checklist interactivo colapsable en Modo Arquitecto con barra de progreso y accesos directos.
   - Barra contextual inferior que explica la herramienta activa o el objeto seleccionado.
   - Banner superior en vivo durante órdenes WMS con distancia, consejos contextuales (puerta cerrada, 2do nivel, salida exterior, avería QC), barra de progreso, ruta luminosa 3D en el piso y letrero flotante sobre el objetivo.
   - Modal **❓ Guía 3D** con 3 pestañas de ayuda siempre accesible.
3. **Realismo 3D y Editor CAD avanzado:**
   - Operario articulado (caminata animada, escáner RF y caja visible en manos cuando transporta carga) y montacargas con ruedas giratorias, baliza ámbar, faros LED y pallet visible en horquillas.
   - Cielo degradado, patio exterior con asfalto, paso cebra, árboles, luminarias, muros acanalados con zócalo de seguridad, cerchas con LED High-Bay en el techo y cajas kraft con cinta y código de barras.
   - Historial **Deshacer / Rehacer** (`Ctrl+Z` / `Ctrl+Y`, hasta 25 pasos) y botones de cuadrícula, centrar vista y guía compartidos en todos los modos.
4. **Gestión académica y seguridad:**
   - Credenciales de Super Admin ocultas de la pantalla pública de inicio de sesión (configurables en `js/00-config.js`).
   - Exportación de **Inventario Consolidado (CSV)** por bodega desde el portal del aprendiz y desde la inspección docente.
   - Tarjeta de **Mi Registro de Asistencia** visible en el portal del aprendiz leyendo directamente desde `lms_fichas`.

## Cuarto frío como anexo exterior y señalización del aprendiz (diciembre 2026)

**Cuarto frío.** Ya no se pone dentro de la bodega encima de las estanterías:

- Va **afuera**, pegado a un muro de la bodega. Al moverlo se pega solo al muro más cercano; con R se cambian el largo y el fondo.
- Se entra **desde la bodega** por una **puerta corrediza de 3,2 m** abierta en ese muro, con tecla E y animación. Por ahí pasan los equipos de manutención.
- Sus muros aislados son sólidos: no se atraviesan ni desde la bodega ni desde el patio. Sin el traje térmico completo no se entra aunque la puerta esté abierta.
- En las propiedades de cada cuarto frío, el aprendiz decide si le pone:
  - **unidad de refrigeración**: evaporador adentro y condensadora afuera. Sin ella el cuarto no enfría.
  - **cortina PVC en la puerta**: va montada en el marco, no es un objeto aparte.
  - **termómetro**: va junto a la puerta y muestra la temperatura real. Sin él, el HUD no muestra la temperatura.
- Se pueden tener varios cuartos fríos, cada uno con su propia temperatura, y llevar racks y estibas adentro.
- Las bodegas que tenían el cuarto frío adentro lo pasan al muro más cercano. La puerta suelta se quita y la cortina suelta pasa a ser la opción del cuarto.

**Señalización (pestaña 🪧 Señales del diseñador).** Es una opción que habilita el instructor: en la inspección de la bodega, casilla **🪧 Habilitar señalización y demarcación**, o para toda la ficha en **Zonas especiales**. Mientras no esté habilitada, la pestaña sale bloqueada; cuando la activa, al aprendiz se le abre en vivo. Si la quita, lo que ya está ubicado se conserva.

La plataforma no pone señales: el aprendiz las ubica donde y cuando quiera, según lo visto en clase. Incluye:

- una biblioteca de 68 avisos como los comerciales, con buscador y en colores NTC 1461: salvamento (salida de emergencia, ruta de evacuación, botiquín, camilla, punto de encuentro…), contra incendio, prohibición (no fumar, no parquear, área restringida…), obligación (EPP, casco, gafas, tapabocas, traje térmico…), advertencia (riesgo eléctrico, montacargas, zona de carga, sustancias químicas…) e informativas de área (baño, vestier, cafetería, oficina, archivo, despacho, cuarto frío…)
- cada aviso va en la pared, en un poste o colgado del techo, y se puede cambiar de aviso o de montaje en «Objeto seleccionado»
- letreros de área colgantes con texto propio
- puerta de emergencia con barra antipánico y flechas de ruta de evacuación en el piso
- extintor con su base y demarcación
- demarcación de piso: línea amarilla, sendero peatonal, franja amarilla y negra y esquineros de estiba, con medidas ajustables
- guardaescoba curvo sanitario

El validador solo recuerda qué tipos de señalización faltan, no dónde ponerlos. Fuera del diseñador, las zonas se ven como un tinte suave, para que la demarcación que se ve sea la que pintó el aprendiz. Las bodegas nuevas ya no traen demarcación puesta.

## Interventoría del instructor: hallazgos en la bodega (diciembre 2026)

Cuando el instructor inspecciona una bodega (**🔍 Inspeccionar**), el panel de la derecha tiene la sección **🔎 Interventoría**. Sirve para recorrer la bodega como un interventor y dejar comentarios de mejora en el lugar exacto:

1. El instructor toca **📍 Registrar hallazgo** y hace clic en la bodega, sobre la estiba, el rack o el punto del piso. Arrastrar sigue girando la cámara; solo el clic ubica el hallazgo. Escape cancela.
2. Elige el **tipo** (estiba o mercancía mal ubicada, señalización, seguridad, orden y aseo, almacenamiento, documentos u otro) y la **gravedad** (leve, moderada o crítica). Luego escribe qué encontró y qué deben mejorar.
3. En la bodega aparece un **pin numerado (H1, H2…)**. Es rojo si está abierto, amarillo si el grupo lo corrigió y verde si el instructor lo cerró. Todo el grupo ve los pines al diseñar y en la simulación.
4. En su portal, el grupo ve la lista de hallazgos. Con **📍 Ver en la bodega** abren el diseñador enfocado en el pin. Corrigen el problema, escriben qué hicieron y tocan **✅ Marcar corregido**.
5. El instructor ve la respuesta en el panel de inspección. Con **✔ Verificar y cerrar** cierra el hallazgo y con **↺ Reabrir** lo devuelve al grupo si no quedó bien. También puede eliminarlo.

Los hallazgos se guardan en su propia colección (`lms_hallazgos`), no dentro de la bodega. Así el aprendiz no puede borrar ni cambiar lo que escribió el instructor: solo puede marcarlo como corregido y responder.

## Computador de la bodega: inventario, kárdex y registros (diciembre 2026)

En la simulación, al acercarse a un puesto con computador aparece **💻 Usar el computador (K)**. Los puestos son la mesa de control de calidad, la estación de packing y la estación de auditoría del mezanine, que se usa desde arriba. Se abre con la tecla K o tocando el botón (sirve en el celular), y Escape lo cierra. El sistema tiene cinco pestañas:

- **Inventario:** cajas y unidades por producto y por ubicación, con la ocupación de la bodega.
- **Kárdex:** por producto, con el método de promedio ponderado (entradas, salidas, saldo, costo unitario y valor). Avisa si no coincide con el inventario físico.
- **Entradas y Salidas:** documento, fecha y hora, proveedor o cliente, producto, cantidad, ubicación y quién lo registró.
- **Mis prácticas:** las órdenes ya cerradas, con su retroalimentación.

Cada pestaña se puede descargar en CSV.

Al cerrar una orden, el inventario se mueve de verdad:

- El recibo ubica las unidades en el rack del put-away, o donde haya espacio.
- El despacho las saca de las ubicaciones, primero de picking.
- Si falta espacio o existencia, el aprendiz recibe un aviso.

Los movimientos se guardan en la bodega (`movs`, máximo 300), así que todo el grupo los ve.

## Bodegas por grupo de trabajo (diciembre 2026)

La bodega 3D ya no es de cada aprendiz sino de su **grupo de trabajo**.

- El instructor asigna el número de grupo (1 a 20) en **Aprendices y Bodegas**, columna **Grupo**. En **Mis Grupos y Colegios**, cada ficha muestra cuántos aprendices tiene cada grupo y cuántos están sin grupo.
- Los aprendices con el mismo grupo en la misma ficha comparten una sola bodega (`lms_warehouses/g_<ficha>_<grupo>`): diseño, empresa, catálogo, flota e inventario. Cualquier integrante puede modificarla.
- Cada grupo empieza con una bodega nueva. Las bodegas individuales anteriores no se borran, pero ya no se usan mientras el aprendiz tenga grupo.
- Las órdenes siguen siendo de cada aprendiz; cada uno las ejecuta en la bodega de su grupo, y el instructor ve la práctica de cada uno.
- El portal muestra el grupo y quién hizo el último cambio. Cuando un compañero guarda, los demás reciben un aviso.
- Si dos integrantes guardan al mismo tiempo, queda el último cambio: conviene que se pongan de acuerdo.
- Un aprendiz sin grupo sigue trabajando en su bodega individual.

## Versión 5.5: los procesos de las guías dentro del CEDI 3D (diciembre 2026)

Lo que enseña cada guía (sección 3.4 del manual) se practica dentro de la simulación, en el paso de la orden donde ocurre. Solo aparecen los procesos de las guías que el instructor habilitó en la ficha del aprendiz.

- **Despacho (guías 01, 07 y 08):** cubicaje de la orden (peso, volumen y qué limita), verificación de las estibas contra la lista de empaque con una diferencia oculta, cargue físico estiba por estiba en el camión (con equipo si la bodega lo tiene), amarre con correas, cierre de puertas y precinto, y llamada al cliente con el protocolo.
- **Recibo y almacenamiento (guías 02, 05, 09 y 10):** cita y cotejo de orden de compra, remisión y factura; conteo físico de las estibas con vencimiento y temperatura; cuarentena; tipo de estiba y capacidad; ubicación por ABC; kárdex promedio ponderado y conteo cíclico.
- **Alistamiento y empaque (guías 00, 04, 06 y 07):** tipo de carga, método y tecnología de picking, ruta de picking con lotes FEFO/FIFO, armado del pallet por tendidos, rotulado ISO 780 y consolidación en contenedor.
- **Operación (guías 02, 03 y 09):** preoperacional de los equipos (con fallas y "fuera de servicio"), ronda del cuarto frío con el formato de temperatura y tiempo de exposición, y auditoría de BPA.
- **Cierre de la orden (guías 00, 01, 09 y 10):** devolución con causal y disposición final, PQRS por chat con radicado y plazo de la Ley 1755 de 2015, costo logístico total y tablero de indicadores con plan de mejora.

Cada resultado se guarda en `practica.proc` de la orden (máximo 60 valores) y el instructor lo ve en **Ver práctica**. Hay que volver a publicar `firestore.rules` porque las reglas ahora aceptan ese campo. Con todas las guías activas una orden toma más tiempo: conviene dar más minutos de plazo.

## Versión 5.4: equipos, cuarto frío, flota, cargue y ruteo en la ciudad (diciembre 2026)

- **12 equipos de manutención** (pestaña 🚜 Equipos del arquitecto): transpaletas manual y eléctrica, apilador, montacargas eléctrico y a gas (GLP), retráctil, trilateral, recogepedidos, carro plataforma, zorra, banda transportadora y estación de carga. El aprendiz decide cuáles comprar y ubicar; se habilitan cuando el instructor activa el cuarto de manutención (guía 02). En la simulación se sube con **F** (o E cerca del equipo) y la terminal WMS evalúa si usó el equipo adecuado en cada tarea. El montacargas a gas dentro del cuarto frío genera alerta.
- **Cuarto frío completo:** la cortina de lamas PVC es **opcional** (el aprendiz decide ponerla; el validador solo la sugiere). Con la puerta abierta y sin cortina el cuarto se calienta y el HUD muestra la temperatura (−18 °C de consigna, alarma en −15 °C). No se puede entrar sin el **traje de cuarto frío completo** (chaqueta y pantalón térmicos, guantes, pasamontañas y botas térmicas; referencia EN 342).
- **🚚 Mi flota** (portal del aprendiz y botón Flota del estudio 3D): color de cabina, logo de la empresa, rótulo, cinta retrorreflectiva, placa (3 letras y 3 números; amarilla particular, blanca servicio público), municipio, SOAT, revisión técnico-mecánica, licencia del conductor y equipo de carretera. Vista previa 3D que gira. Se guarda en `lms_warehouses/{id}.fleet` (máx. 5 vehículos, validado en las reglas).
- **Plan de ruta y cargue** (paso "Cargue en Muelle" de las órdenes de despacho): el aprendiz ordena las paradas y acomoda cada estiba en la plataforma (40 unidades por estiba). Se calcula LIFO, huecos, balance izquierda/derecha, centro de gravedad, peso frente a capacidad y peso bruto legal.
- **Revisión preoperacional en portería:** placa, SOAT, RTM, licencia de la categoría correcta y peso bruto bloquean la salida; el equipo de carretera incompleto y la falta de cinta reflectiva generan aviso.
- **Ruteo en una ciudad 3D:** conducción con W/S/A/D (o botones táctiles), cinturón con B, entrega con E, cámara con C, minimapa, semáforos, tráfico y zona escolar. Comparendos de referencia: C.29 exceso de velocidad, D.04 semáforo en rojo, C.06 sin cinturón. Si el cargue no fue LIFO, al entregar hay que reacomodar estibas. Al final compara el plan con la ruta más corta.
- La retroalimentación de la orden (máx. 300 caracteres) prioriza: tiempo, escaneos, vehículo, avería, cargue, ruta, normativa, frío y equipos.

**Normativa usada (valores de referencia para la práctica):**
- Ley 2251 de 2022 — 50 km/h urbano, 30 km/h zonas escolares y residenciales: https://www.cali.gov.co/publicaciones/191587/secretaria-de-movilidad-reitera-los-limites-de-velocidad-establecidos-en-la-ley-2251-de-2022/ · https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=189806
- Resolución 4100 de 2004, art. 8 (pesos máximos por configuración): https://coviandina.com/sites/default/files/pdf/peajes/res_4100_28-DIC-2004-PESOS-Y-DIMENSIONES-TRANSPORTE-CARGA.pdf · https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=36620
- Resolución 1500 de 2005 (categorías de licencia): https://runt.gov.co/sites/default/files/normas/Resoluci%C3%B3n%201500%20de%202005%20MT%20%28Cambia%20categor%C3%ADa%20LC%29.pdf
- Placa blanca y amarilla: https://www.elespectador.com/autos/vehiculos-con-placa-blanca-diferencias-con-la-placa-amarilla-beneficios-y-como-solicitarla/
- Ley 769 de 2002, art. 30 (equipo de carretera): https://leyonline.co/laws/codigo-nacional-de-transito-terrestre/articulo-30-equipos-de-prevencion · https://bogota.gov.co/mi-ciudad/movilidad/que-debe-tener-un-kit-de-carretera-de-un-vehiculo-bogota-colombia
- Ropa de protección contra el frío (EN 342): https://www.insst.es/documentacion/colecciones-tecnicas/ntp-notas-tecnicas-de-prevencion/27-serie-ntp-numeros-926-a-960-ano-2012/nota-tecnica-de-prevencion-ntp-940
- Cortinas de lamas PVC en cámaras frigoríficas: https://www.que.es/2023/12/19/cortinas-lamas-pvc-tanto-utilizan-camaras-frigorificas/

Los códigos de comparendo (art. 131 de la Ley 769) se muestran como referencia pedagógica; la cinta retrorreflectiva se presenta como buena práctica.

## Versión 5.4.2: mejor en el celular

- **Panel del instructor:** el menú pasa a una barra inferior (Inicio, Grupos, Aprendices, Órdenes y Global) y el encabezado deja ver el nombre del instructor; Clave y Salir quedan compactos.
- **Tablas de aprendices y órdenes:** en pantallas angostas cada fila se muestra como una tarjeta con sus etiquetas, sin cortes a la derecha. Las tarjetas de resumen van de dos en dos.
- **Simulación 3D:** la terminal WMS empieza plegada (paso actual y botón Escanear) y se abre con **Detalles**. Si falta elegir el vehículo, el selector se queda visible. Los botones de cámara, techo y equipo caben en la barra superior, y se oculta la ayuda de teclado.
- **Instrucciones táctiles:** en celular y tableta dicen "tocando el piso" y "toca Cinturón" en lugar de las teclas WASD, B o R.
- **Ciudad:** minimapa y panel de velocidad más pequeños para que no se tapen; los controles táctiles respetan la barra de inicio del iPhone.
- Sin zoom automático de iOS al escribir en un campo, altura real de la pantalla (`100dvh`) y respeto de la muesca.

## Versión 5.4 ampliada: documentos, novedades, frío en ruta, restricciones, amarre, costos y panel del instructor

- **Documentos del despacho** (después del cargue): el aprendiz diligencia la **remisión** por parada, la **lista de empaque** por estiba, la **factura** (subtotal, IVA 19 % y total por cliente) y el **manifiesto de carga** (placa, configuración, estibas, peso, peso bruto legal y licencia). Se calculan contra lo que realmente cargó en el camión. Se puede salir con documentos incompletos, pero queda anotado.
- **Firma de la remisión:** en cada entrega el cliente firma la remisión con lo recibido; si hubo devolución, queda escrita la novedad.
- **Novedades en la entrega y logística inversa:** cada orden trae una novedad estable: estiba averiada, cliente ausente o vía cerrada por obra. El aprendiz decide qué hacer; la respuesta correcta devuelve la mercancía al CEDI con trazabilidad (guía 09).
- **Cadena de frío en el furgón:** con carga refrigerada el HUD muestra la temperatura del furgón (consigna 4 °C, máximo 8 °C). Al abrir puertas se calienta; el equipo de frío se enciende con **R**. Si se pasa de 8 °C se rompe la cadena de frío.
- **Pico y placa y restricción horaria (simulados):** en portería se elige la hora de salida; el día sale de la orden. Camiones de más de 20 años tienen pico y placa por último dígito (5:30–21:00) y los modelos anteriores a 2014 no circulan de 6:00–8:00 ni de 17:00–20:00. La carga perecedera está exenta. Salir en horario prohibido genera el comparendo **C.14** de referencia. La flota tiene ahora el campo **modelo**.
- **Aseguramiento de la carga:** cintas con trinquete, esquineros, película stretch y barra de bloqueo. Sin amarre, en un frenazo (espacio = freno de emergencia) o choque la carga se corre.
- **Costo de la ruta en ACPM:** kilómetros recorridos, galones según el rendimiento de cada vehículo y su carga, y costo en pesos frente a la ruta óptima.
- **Panel del instructor:** cada orden cerrada guarda un resumen de la práctica (`practica`) y en la tabla de órdenes aparece **Ver práctica**, con ejecución, vehículo y normativa, cargue, documentos, ruta, comparendos, novedad, cadena de frío y retroalimentación. El tablero tiene la tarjeta **Despachos del grupo** (LIFO, documentos al primer intento, despachos sin comparendos y temas para reforzar).

**Fuentes de esta ampliación (verifica que sigan vigentes; las restricciones de la ciudad son simuladas e *inspiradas* en estas normas):**
- Decreto 840 de 2019 (Bogotá), restricción a vehículos de carga: https://bogota.gov.co/mi-ciudad/te-explicamos-el-decreto-840-de-2019-sobre-restricciones-camiones · https://bogota.gov.co/mi-ciudad/restricciones-de-movilidad-para-vehiculos-de-carga-en-bogota
- Decreto 088 de 2024 (Bogotá), restricción horaria por alerta ambiental: https://bogota.gov.co/mi-ciudad/movilidad/decreto-088-restriccion-para-vehiculos-de-carga-por-alerta-ambiental
- Comparendo C.14 (Ley 769 de 2002, art. 131): https://leyonline.co/laws/codigo-nacional-de-transito-terrestre/articulo-131-multas · https://www.pulzo.com/economia/multas-transito-colombia-cuanto-cuesta-infraccion-c14-PP3506377
- Precio del ACPM (referencia, Bogotá $11.616 por galón): https://www.portafolio.co/economia/gasolina-y-acpm-no-subiran-en-diciembre-de-2026-estos-son-los-precios-por-ciudad-en-colombia-507468 · https://cambiocolombia.com/economia/articulo/2026/10/gasolina-y-acpm-no-suben-en-noviembre-estos-son-los-precios-por-ciudad

## Versión 5.3: guías de aprendizaje, recorrido animado y seguridad reforzada (diciembre 2026)
- **Módulos de las 11 guías del programa** (Técnico en Integración de Operaciones Logísticas, 137136), de la 00 a la 10. Contenido en `js/11-guias-contenido.js` y lógica en `js/11-guias.js`.
  - **Instructor:** botón **📚 Guías** en cada ficha (Inicio y Mis Grupos). Marca las guías que ya trabajó en clase. En el mismo modal ve una tabla con el avance de cada aprendiz por guía: ✔ hizo la práctica y el repaso, ½ hizo solo una parte.
  - Al habilitar la **Guía 02** aparece el Cuarto de Equipos de Manutención en la bodega 3D de cada aprendiz de la ficha. Con la **Guía 03** aparece el Cuarto Frío. Esto se puede desactivar con la casilla del modal.
  - **Aprendiz:** sección **📚 Mis Guías de Aprendizaje** con las 11 tarjetas. Las que no están habilitadas aparecen con candado. Cada módulo trae cuatro pestañas: Temas, Conceptos (tarjetas para voltear), Práctica y Repaso.
  - **Prácticas interactivas** que cambian en cada intento:
    - Semáforo de costos con presupuesto (00).
    - Clasificación: PQRS (01), equipo de manutención (02), lecturas del cuarto frío (03), recibir o rechazar (05), documentos del despacho (08) y destino de las devoluciones (09).
    - Cubicaje: pallet americano o europalet (04) y carga de un furgón o contenedor (07).
    - Cálculo de indicadores: picking (06) y KPI del CEDI (10).
  - La guía 10 muestra además los indicadores reales del aprendiz, calculados con sus órdenes.
  - **Sin notas:** la práctica y el repaso muestran qué respondió bien y qué debe revisar. Solo se registra que la trabajó, en `lms_progress/{idAprendiz}`.
  - Las reglas solo aceptan avance en guías que el instructor habilitó en la ficha.
- **Recorrido del CEDI en secuencia de imágenes** (`js/12-secuencia.js`, `assets/secuencia-cedi/`).
  - Son 97 cuadros WebP de 960×540 (3,5 MB) renderizados con el propio motor 3D. Recorren el muelle de entrada, control de calidad, almacenamiento, cuarto frío, picking, packing y despacho.
  - Se dibujan cuadro a cuadro en un `<canvas>`. Avanzan al desplazar la página, con la barra, con **▶ Recorrer** o tocando una parada.
  - Cada parada muestra las guías relacionadas y las abre si están habilitadas. Las imágenes se descargan solo cuando la sección aparece en pantalla.
  - Cada módulo de guía usa el cuadro de su área como portada.
- **Seguridad** (checklist de 25 puntos, detalle en `SEGURIDAD.md`):
  - Cambio de contraseña obligatorio para claves comprometidas.
  - Registro de actividad sospechosa (🛡️ Actividad de seguridad).
  - El código para unirse a una ficha dura 2 años y se puede renovar si se filtra. El número de la ficha no vence.
  - Límites de tamaño en logos, bodegas y órdenes, validados en el servidor.
  - Cabeceras HTTP en `_headers` y CSP solo con `'self'`.
- **Sin calificaciones.** Se quitaron las notas de las órdenes, del diseño 3D, la definitiva, la planilla de notas y las notas de las guías. Las órdenes y las guías quedan como práctica con retroalimentación:
  - Al cerrar una orden queda *Completada* (a tiempo) o *Vencida* (fuera de tiempo), con lo que pasó: escaneos fuera de lugar, vehículo elegido y avería reportada o no.
  - El validador de la bodega 3D muestra cuántas cosas hay por mejorar en lugar de una nota. El instructor deja su retroalimentación escrita.
  - En el panel del instructor, *Promedio global* pasa a ser **Guías trabajadas** (%). La tabla de aprendices muestra elementos de la bodega, órdenes pendientes y guías trabajadas.
- **Solo se descargan las órdenes pendientes.** Las cerradas se cargan cuando se piden (**📜 Historial**, de 50 en 50 para el instructor y de 10 en 10 para el aprendiz). Así la cuota gratuita alcanza de sobra. Ver *Consumo de la base de datos*.
- **Dependencias al día y sin CDN:** Three.js r187 y Firebase 13.4.0 quedan dentro de `vendor/`. Se quitó el *bloom*, que lavaba la imagen. Ver *Actualizar dependencias*.

## Consumo de la base de datos (plan gratuito de Firebase)
El plan gratuito (Spark) permite **50.000 lecturas y 20.000 escrituras al día** y nunca cobra: si se pasa, Firestore deja de responder hasta la medianoche del Pacífico (2–3 a. m. en Colombia). Para no llegar al límite, la app:

- **Escucha en tiempo real en lugar de volver a consultar.** Cada sesión abre sus suscripciones una sola vez. Moverse entre pantallas no cuesta lecturas y, después de la primera carga, solo se cobra el documento que cambió.
- **Caché en memoria mientras la pestaña está abierta.** Abrir un modal, cambiar de vista o volver del 3D no vuelve a descargar nada. Recargar la página o entrar de nuevo sí vuelve a leer los documentos.
  - *Probé* la caché persistente de Firestore (IndexedDB), que también ahorra lecturas al recargar. La descarté porque con la bodega 3D abierta en un equipo lento los guardados quedaban en espera más de 20 segundos, y eso podía hacer perder el cierre de una orden.
- **Cada rol lee solo lo suyo:** el aprendiz lee sus propios documentos y el instructor solo los de sus fichas.
- **Solo las órdenes pendientes llegan en vivo.** Las completadas y vencidas, que son la mayoría con el tiempo, se leen solo al pedir el historial, y por páginas. Las consultas del historial usan los índices de `firestore.indexes.json`. Si aún no están publicados, la app usa una consulta más simple y sigue funcionando.
- **Caché del navegador para lo pesado.** Las librerías de `vendor/` y las imágenes del recorrido (`assets/`) se guardan 7 días (ver `_headers`). El recorrido de 3,5 MB se descarga una vez por equipo y no consume Firestore.

Lecturas aproximadas por inicio de sesión:

| Quién | Lecturas | Ejemplo |
|---|---|---|
| Aprendiz | ≈ 5 + órdenes pendientes + últimas 10 cerradas | ≈ 15–20 |
| Instructor | ≈ 3 por aprendiz + órdenes pendientes | 90 aprendices ≈ 300 |
| Ver historial | 50 por página | solo cuando se pide |
| Creador | todo menos las órdenes cerradas | crece con todos los instructores |

Con 10 instructores que entran 3 veces al día (≈ 9.000) y 300 aprendices que entran 2 veces (≈ 11.000), el día queda cerca de **20.000 lecturas**, menos de la mitad del límite. Ya no crece con el tiempo, porque las órdenes cerradas no se descargan al entrar.

Si el uso crece, revisa **Firebase Console → Firestore → Uso**. Si te acercas al límite, pasa al plan Blaze con una **alerta de presupuesto**. Las primeras 50.000 lecturas diarias siguen siendo gratis.

## Actualizar dependencias
```bash
npm install
npm run vendor   # reconstruye vendor/three/three.min.js y copia Firebase a vendor/firebase
npm audit --omit=dev
```
Luego prueba la app y las reglas (`npm run test:reglas`) antes de publicar.

## Versión 5.2: motor 3D realista, EPP, zonas especiales y órdenes (diciembre 2026)
- **Motor 3D nuevo:** Three.js (hoy r187, ver 5.3), incluido en `vendor/three`. Ya no depende de ningún CDN.
  - Iluminación física, cielo con dispersión atmosférica, oclusión ambiental (GTAO) y suavizado SMAA.
  - Piso de concreto pulido con laca, cajas con bordes redondeados y operario nuevo.
  - **Selector de calidad** en la barra 3D: Baja, Media, Alta y **4K Ultra**, que dibuja la pantalla completa a 3840 px. La elección se recuerda en cada equipo.
- **Cámara con el mouse:**
  - Arrastrar gira la cámara y la rueda acerca o aleja. Al acercarte del todo pasas a 1.ª persona.
  - En vista aérea, clic derecho y arrastrar desplaza la cámara.
  - La tecla **C** cambia entre 3.ª persona, 1.ª persona y vista aérea.
  - El lienzo 3D se ajusta solo al mostrar u ocultar paneles. Antes, en simulación quedaba una franja negra.
- **EPP obligatorio:**
  - El operario entra **sin EPP** y pasa por un *punto de control*: casco y gafas, chaleco reflectivo, botas con puntera y guantes.
  - Sin los 4 elementos no puede caminar ni escanear.
  - Cada pieza se ve en el modelo 3D.
  - Para abrir el Cuarto Frío necesita además la **chaqueta térmica**. El botón 🦺 EPP vuelve a abrir el punto de control.
- **Cuarto Frío y Cuarto de Equipos de Manutención los activa el instructor:**
  - Vienen bloqueados. El aprendiz los ve en el catálogo con 🔒.
  - El instructor los activa por aprendiz (Inspección docente) o para **toda la ficha** (botón **❄️🚜 Zonas** en Mis Grupos).
  - Al activarlos aparecen en la bodega del aprendiz, que puede moverlos, redimensionarlos y guardarlos.
  - Las bodegas antiguas que ya los tenían siguen igual.
- **Órdenes con varios productos:**
  - Una línea por producto (por ejemplo, Zapatos 20 + Suelas 40), con el total de unidades.
  - El instructor **no elige vehículo**. El aprendiz lo elige en la terminal WMS según la carga, de 40 unidades por estiba.
  - La retroalimentación avisa si el vehículo se queda corto, si está sobredimensionado o si rompe la cadena de frío. El vehículo queda registrado en la orden.
- **Todo en español:** tipos de orden, "tiempo límite" en lugar de SLA, menú "Inicio", terminal WMS y etiquetas del formulario.

## Publicar en Netlify (gratis)
1. En Firebase Console, abre **Authentication → Configuración → Dominios autorizados** y agrega `steady-centaur-f63620.netlify.app` (o tu dominio). Sin esto, el inicio de sesión falla.
2. **Publicación automática (recomendada):** en Netlify, *Site configuration → Build & deploy → Continuous deployment → Link repository*, elige GitHub y el repositorio `cedi-studio`, rama `main`. El archivo `netlify.toml` ya trae el comando y la carpeta de publicación (`dist`, solo los archivos de la página, incluido `_headers`), así que no hay que escribir nada más. Cada cambio en `main` se publica solo.
   **A mano:** en *Deploys*, arrastra la carpeta **`sitio/`** que viene en la entrega.
3. Las reglas y los índices de Firestore se publican aparte, con `npm run deploy:reglas` (equivale a `firebase deploy --only firestore:rules,firestore:indexes`). Si copias `firestore.rules` en la consola, crea también los dos índices de `firestore.indexes.json` (o abre el enlace que muestra la consola del navegador la primera vez que se pide el historial).

## Versión 5.1: seguridad y correcciones (diciembre 2026)
- **Autenticación real con Firebase Authentication.** Ya no se guardan contraseñas en la base de datos. Hay reglas de servidor en `firestore.rules`, verificación de correo para instructores, aprobación de instructores nuevos por el Creador y límite de intentos.
- **Guía de despliegue y migración** de las cuentas existentes en **`SEGURIDAD.md`**. Léela antes de publicar.
- **Corregido:**
  - La vista 3D y los modales estaban anidados dentro del portal del aprendiz (pantalla en blanco al abrir el 3D desde el panel del instructor).
  - XSS en nombres, empresas y SKU.
  - Mapa de entorno PBR que nunca se aplicaba.
  - La talanquera se duplicaba en cada redibujado.
  - Arrastrar la cámara hacía caminar al operario.
  - La cámara arrancaba fuera de la bodega.
  - La inspección docente mostraba la nota y la observación del aprendiz anterior.
  - `renderAttendance` no existía.
  - "undefined" en el paso de recepción.
  - SKU borrados que reaparecían al guardar.
  - CSV sin tildes en Excel.
- **Agregado:** tarjeta **Mi Registro de Asistencia** en el portal del aprendiz y botón **🔒 Clave** para que cada usuario cambie su contraseña.
- **Tailwind compilado** (`css/tailwind.css`) en lugar del CDN de desarrollo. Si cambias clases, recompila con `npm run build:css`.

## Conexión a Firebase (CEDI-TIOL)
`js/00-config.js` está conectado a tu proyecto `cedi-tiol`. El Instructor Creador es `instructordscm@gmail.com`; el mismo correo figura en `firestore.rules`.

Colecciones en `artifacts/{appId}/public/data/`:
- `lms_users`, `lms_schools`, `lms_fichas`, `lms_warehouses`, `lms_orders`
- `lms_accounts` (vincula la cuenta de Firebase Authentication con el perfil)
- `lms_invites` (códigos de ficha)
- `lms_logins` (inicio de sesión con número de documento)
