# CEDI Studio 5.0 (Edición Mejorada v2)

Plataforma modular de formación logística multi-colegio con simulador 3D PBR, diseño CAD de Centros de Distribución, gestión de empresas/catálogos propios y evaluación WMS con SLA.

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

## Conexión a Firebase (CEDI-TIOL)
`js/00-config.js` ya está conectado a tu proyecto `cedi-tiol` y configurado con `instructordscm@gmail.com` como único Instructor Creador (Super Admin), sin botones de Acceso Rápido/Demo. Las 5 colecciones están alineadas con Firestore: `lms_users`, `lms_schools`, `lms_fichas`, `lms_warehouses` y `lms_orders`.
