// Configuración de la app web copiada de Firebase Console.
// Estos datos identifican el proyecto web; la seguridad la aplican Authentication y Firestore Rules.
export const firebaseConfig = {
  apiKey: "AIzaSyC5TC3J7-JlEwf8lMSj5the110pZH2BMvM",
  authDomain: "casaclean10.firebaseapp.com",
  projectId: "casaclean10",
  storageBucket: "casaclean10.firebasestorage.app",
  messagingSenderId: "729713514543",
  appId: "1:729713514543:web:ba19f9963d8333934e0eda"
};

export const firebaseConfigurado = Object.values(firebaseConfig).every(Boolean);

export const vapidKey = "";
