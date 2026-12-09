'use strict';
// ============================================================
// CONFIGURACIÓN FIREBASE — proyecto CEDI-TIOL
// Conectado a Firebase Console > cedi-tiol
// ============================================================
const MANUAL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDqM606MpHhszTljLU9a54DXLw2YW0y_rs",
  authDomain: "cedi-tiol.firebaseapp.com",
  projectId: "cedi-tiol",
  storageBucket: "cedi-tiol.firebasestorage.app",
  messagingSenderId: "492324521662",
  appId: "1:492324521662:web:94135c362649fa292e00ef"
};

// ============================================================
// PROYECTO DE PRUEBAS (recomendado): un segundo proyecto de Firebase para ensayar sin tocar
// los datos reales de los aprendices. Créalo en Firebase Console (ej. «cedi-tiol-pruebas»),
// agrega una app web y pega aquí su configuración. Pasos en README → «Ambiente de pruebas».
//   · En tu computador (localhost) y en las vistas previas de Netlify se usa ESTE proyecto.
//   · El sitio publicado usa siempre el proyecto real (MANUAL_FIREBASE_CONFIG).
//   · Mientras esté vacío, en tu computador sale un aviso rojo: estás probando contra la base real.
// ============================================================
const FIREBASE_CONFIG_PRUEBAS = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// Correo del Instructor Creador (Super Admin).
// IMPORTANTE: este valor solo decide qué botones muestra la interfaz.
// El permiso real lo hacen cumplir las reglas de Firestore (firestore.rules),
// que exigen este mismo correo Y que esté verificado en Firebase Authentication.
// Si lo cambias aquí, cámbialo también en firestore.rules.
const CREATOR_EMAIL = 'instructordscm@gmail.com';

// Dominio técnico para las cuentas de aprendices (inician sesión con su documento).
// No se envían correos a este dominio; solo identifica la cuenta en Firebase Authentication.
const APPRENTICE_EMAIL_DOMAIN = 'aprendices.cedi-tiol.firebaseapp.com';

// Migración desde la versión anterior (contraseñas guardadas en Firestore).
// Déjalo en true SOLO mientras migras las cuentas antiguas; luego ponlo en false
// y publica las reglas de firestore.rules. Ver SEGURIDAD.md.
const LEGACY_MIGRATION = true;

// Ya no existe "código especial de registro de instructor": era visible para cualquiera
// en el código fuente. Ahora los instructores nuevos quedan "pendientes" hasta que el
// Instructor Creador los aprueba en Control Global (lo verifican las reglas del servidor).

// Firebase App Check (límite contra robots y scripts que usan tu base de datos sin pasar por la app).
// Vacío = apagado. Para activarlo (ver README, «Límites de uso»): crea una clave de sitio de
// reCAPTCHA v3, regístrala en Firebase Console → App Check y pega aquí la CLAVE DE SITIO
// (la pública; la secreta va solo en la consola de Firebase, nunca aquí).
const APP_CHECK_CLAVE_SITIO = "";
