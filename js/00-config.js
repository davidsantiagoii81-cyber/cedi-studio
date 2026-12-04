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

// Correo exclusivo del Instructor Creador (Super Admin).
// Únicamente esta cuenta entra con permisos globales de Creador desde el login de Instructor.
const CREATOR_EMAIL = 'instructordscm@gmail.com';

// Código especial obligatorio para registrar nuevas cuentas de Instructor.
// Solo quien conozca este código puede crear una cuenta de Instructor desde el formulario público.
const INSTRUCTOR_REG_CODE = 'CEDI-INST-2026';
