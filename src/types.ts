export interface Usuario {
  dni: string;
  nombre: string;
  email: null;
  telefono?: string;
  createdAt: any; // Firestore serverTimestamp
}
