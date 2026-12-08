import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Usuario } from '../types';

// Check if we already detected we are offline
export function checkIfOffline(): boolean {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('firestore_offline') === 'true';
  }
  return false;
}

export function setOfflineStatus(offline: boolean) {
  if (typeof window !== 'undefined') {
    if (offline) {
      sessionStorage.setItem('firestore_offline', 'true');
    } else {
      sessionStorage.removeItem('firestore_offline');
    }
    // Dispatch custom event to notify React components
    window.dispatchEvent(new Event('firestore-offline-status-changed'));
  }
}

/**
 * Obtiene el perfil del usuario desde Firestore por su UID de autenticación.
 * Si falla por estar offline o no configurado, recurre a LocalStorage.
 */
export async function getUserProfile(uid: string): Promise<Usuario | null> {
  const path = `usuarios/${uid}`;
  
  // Utilizar respaldo inmediato si ya sabemos que el cliente reporta sin conexión
  if (checkIfOffline()) {
    return getLocalProfileFallback(uid);
  }

  try {
    const docSnap = await getDoc(doc(db, 'usuarios', uid));
    if (docSnap.exists()) {
      const data = docSnap.data() as Usuario;
      // Sincronizar localmente para tener respaldo offline
      saveLocalProfile(uid, data);
      return data;
    }
    return getLocalProfileFallback(uid);
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const isOffline = errorMessage.toLowerCase().includes('offline') || 
                      errorMessage.toLowerCase().includes('client is offline');
    
    if (isOffline) {
      console.warn("Firestore error de red detectado (Offline). Usando respaldo en almacenamiento local.");
      setOfflineStatus(true);
      return getLocalProfileFallback(uid);
    }
    
    // Si falla por permisos porque la base de datos no existe en producción
    console.error("Firestore GET falló, intentando fallback local:", errorMessage);
    return getLocalProfileFallback(uid);
  }
}

/**
 * Crea el perfil del usuario en Firestore.
 * Si falla por estar offline o no configurado, recurre a guardar en LocalStorage.
 */
export async function createUserProfile(uid: string, dni: string, nombre: string, telefono?: string): Promise<void> {
  const path = `usuarios/${uid}`;
  const localData: Usuario = {
    dni,
    nombre,
    email: null,
    telefono,
    createdAt: new Date().toISOString()
  };

  // Guardar siempre una copia local como método de contingencia
  saveLocalProfile(uid, localData);

  if (checkIfOffline()) {
    return;
  }

  try {
    await setDoc(doc(db, 'usuarios', uid), {
      dni,
      nombre,
      email: null,
      telefono: telefono || null,
      createdAt: serverTimestamp()
    });
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const isOffline = errorMessage.toLowerCase().includes('offline') || 
                      errorMessage.toLowerCase().includes('client is offline');

    if (isOffline) {
      console.warn("Firestore error de red en CREATE (Offline). Guardado localmente con éxito.");
      setOfflineStatus(true);
      return;
    }

    // Fallback silencioso para dar continuidad de prueba al usuario en sandbox
    console.error("Firestore CREATE falló, registrado localmente para desarrollo:", errorMessage);
  }
}

export function getLocalProfileFallback(uid: string): Usuario | null {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(`sat_contigo_profile_${uid}`);
  if (stored) {
    try {
      return JSON.parse(stored) as Usuario;
    } catch {
      return null;
    }
  }
  return null;
}

export function saveLocalProfile(uid: string, data: Usuario) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(`sat_contigo_profile_${uid}`, JSON.stringify(data));
}
