// Configuração do Firebase do GB Admin (projeto separado do Diário).
// Esses dados NÃO são secretos: quem protege os dados são as regras em firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyCCRUq-P8RuI-mjzTPLwRUk-uy_AzoMf0Q",
  authDomain: "gbadmin-48ff9.firebaseapp.com",
  projectId: "gbadmin-48ff9",
  storageBucket: "gbadmin-48ff9.firebasestorage.app",
  messagingSenderId: "961926716415",
  appId: "1:961926716415:web:4eb3a61a35051fd4e5e5ca"
};

// Quem entra no painel e em qual academia: membros/{uid} no banco (BJJ Core multiacademia).
// O dono do BJJ Core é o SUPERADMIN_UID de js/logica/academia.js (o mesmo das regras).
