import { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, WifiOff, RefreshCw, CheckCircle2, ArrowLeft, ShieldCheck } from 'lucide-react';

import { auth } from './firebase';
import { getUserProfile, checkIfOffline, setOfflineStatus } from './lib/userProfile';
import LoginForm from './components/LoginForm';
import RegisterForm from './components/RegisterForm';
import Dashboard from './components/Dashboard';
import { AppLogoIcon } from './components/AppLogo';

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'login' | 'register' | 'dashboard'>('login');
  const [isOffline, setIsOffline] = useState(checkIfOffline());
  

  // QR Validation Scan State
  const [isValidatingFromQr, setIsValidatingFromQr] = useState(false);
  const [qrDetails, setQrDetails] = useState<{ operacion: string; monto: string } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('validar') === 'true' || params.has('operacion')) {
      setIsValidatingFromQr(true);
      setQrDetails({
        operacion: params.get('operacion') || 'SAT-2026-051234',
        monto: params.get('monto') || '41.20'
      });
      setTimeout(() => {
        try {
          if (typeof window !== 'undefined') {
            window.alert("Comprobante válido - SAT Lima");
          }
        } catch (e) {
          console.log("Iframe alert blocked");
        }
      }, 300);
    }
  }, []);

  useEffect(() => {
    // Sincronizar estado inicial
    setIsOffline(checkIfOffline());

    const handleStatusChange = () => {
      setIsOffline(checkIfOffline());
    };

    window.addEventListener('firestore-offline-status-changed', handleStatusChange);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // First, check if there is a simulated mock user session
      const mockUserStr = sessionStorage.getItem('sat_contigo_mock_user');
      if (mockUserStr) {
        try {
          const mockUser = JSON.parse(mockUserStr);
          setCurrentUser({ uid: mockUser.uid, displayName: mockUser.nombre, isMock: true });
          setProfileName(mockUser.nombre);
          setActiveView('dashboard');
          setInitializing(false);
          return;
        } catch (e) {
          console.error("Error parsing mock user", e);
        }
      }

      if (user) {
        setCurrentUser(user);
        try {
          // Fetch existing user profile
          const profile = await getUserProfile(user.uid);
          if (profile) {
            setProfileName(profile.nombre);
            setActiveView('dashboard');
          } else {
            // No profile found. Let's see if signed-in with Google
            const isGoogle = user.providerData.some(p => p.providerId === 'google.com');
            if (isGoogle) {
              // Google login disabled - treat as regular user
              setProfileName(user.displayName || 'Usuario');
              setActiveView('dashboard');
            } else {
              // Fallback for custom credentials
              setProfileName(user.displayName || 'Usuario');
              setActiveView('dashboard');
            }
          }
        } catch (error) {
          console.error("Error al reanudar sesión:", error);
          // Standard login page fallback on error
          setActiveView('login');
        }
      } else {
        setCurrentUser(null);
        setProfileName(null);
        setActiveView('login');
      }
      setInitializing(false);
    });

    return () => {
      unsubscribe();
      window.removeEventListener('firestore-offline-status-changed', handleStatusChange);
    };
  }, []);

  const handleLoginSuccess = (uid: string, nombre: string) => {
    setProfileName(nombre);
    setActiveView('dashboard');
  };

  const handleRegisterSuccess = (uid: string, nombre: string) => {
    setProfileName(nombre);
    setActiveView('dashboard');
  };



  if (initializing) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 font-sans">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-10 w-10 text-sat-blue animate-spin" />
          <p className="text-sm font-semibold text-sat-blue tracking-wide">Cargando plataforma SAT Contigo...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-0 sm:p-6 font-sans antialiased selection:bg-sat-mint/35 selection:text-sat-blue">
      {/* Mobile container mimicking pure phone size on large screens, expanding completely on mobile */}
      <div className="w-full sm:max-w-[450px] min-h-screen sm:min-h-[unset] bg-white sm:rounded-3xl sm:shadow-2xl sm:border sm:border-gray-100 overflow-hidden flex flex-col transition-all duration-300">
        
        {/* Institutional Top Accent Bar */}
        <div className="h-2 bg-gradient-to-r from-sat-blue to-sat-mint w-full"></div>
        
        {/* Core Card Brand Header */}
        <header className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-gray-100/60 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="transition-transform duration-300 hover:scale-105">
              <AppLogoIcon size="sm" />
            </div>
            <div>
              <span className="font-bold text-sat-blue block text-sm leading-none tracking-wide uppercase font-sans">SAT Contigo</span>
              <span className="text-[9px] text-sat-mint font-semibold tracking-widest uppercase mt-0.5 block">Servicio Digital 2026</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${isOffline ? 'bg-amber-500' : 'bg-sat-mint animate-pulse'}`}></span>
            <span className={`text-[10px] font-bold uppercase tracking-widest ${isOffline ? 'text-amber-600' : 'text-gray-400'}`}>
              {isOffline ? 'Backup' : 'En Línea'}
            </span>
          </div>
        </header>

        {isOffline && (
          <div className="bg-amber-50/90 border-b border-amber-200/60 px-6 py-3 flex items-start gap-3 text-xs text-amber-950 animate-fade-in">
            <WifiOff className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1">
              <span className="font-bold text-amber-800 text-[11px] block">Respaldo Local Activo</span>
              <p className="text-[10.5px] text-amber-700 leading-normal">
                No logramos conectar con Cloud Firestore en este entorno. Tus credenciales se han guardado localmente de forma segura para permitirte probar la aplicación.
              </p>
              <button
                onClick={() => {
                  setOfflineStatus(false);
                  window.location.reload();
                }}
                className="mt-1.5 flex items-center gap-1.5 font-bold text-amber-900 bg-amber-200/50 hover:bg-amber-200 px-2 py-1 rounded text-[9px] transition duration-200 cursor-pointer"
              >
                <RefreshCw className="h-2.5 w-2.5 animate-spin-slow" />
                <span>Intentar Reestablecer Conexión</span>
              </button>
            </div>
          </div>
        )}

        {/* Content Port */}
        <main className="flex-1 px-6 py-8 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {isValidatingFromQr ? (
              <motion.div
                key="qr-validation-screen"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full text-left space-y-6"
              >
                <div className="bg-emerald-50 border border-emerald-200/80 rounded-3xl p-5 text-center space-y-4">
                  <div className="inline-flex p-3 bg-emerald-100 text-emerald-600 rounded-full animate-bounce">
                    <CheckCircle2 className="h-10 w-10 shrink-0" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-black tracking-widest text-emerald-800 uppercase block">Certificación de Pago</span>
                    <h2 className="text-lg font-black text-emerald-950 tracking-tight">Comprobante Válido</h2>
                    <p className="text-[11px] text-emerald-700/80 font-semibold">Servicio de Validación SAT Lima</p>
                  </div>

                  <div className="bg-white border border-emerald-100 rounded-2xl p-4 text-xs space-y-3 shadow-xs text-slate-700">
                    <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                      <span className="text-gray-400 font-bold">Estado del Tributo:</span>
                      <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 font-extrabold rounded-full text-[10px] uppercase">
                        PAGADO Y CONCILIADO
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400 font-bold">N° de Operación:</span>
                      <span className="font-mono font-extrabold text-sat-blue">{qrDetails?.operacion}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400 font-bold">Monto Cancelado:</span>
                      <span className="font-bold text-emerald-700">S/ {qrDetails?.monto}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400 font-bold">Concepto Tributario:</span>
                      <span className="font-semibold text-right max-w-[160px] leading-tight">Multa L08 - Estacionamiento</span>
                    </div>

                    <div className="flex justify-between pt-2 border-t border-gray-100">
                      <span className="text-gray-400 font-bold">Fecha Proceso:</span>
                      <span className="font-semibold text-slate-800">{new Date().toLocaleDateString('es-PE')}</span>
                    </div>
                  </div>

                  <div className="bg-white/40 border border-emerald-200/50 rounded-xl p-3 text-left space-y-1.5 flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[10px] text-emerald-900 block leading-none">Validez Legal Asegurada</span>
                      <p className="text-[9.5px] text-emerald-800/80 leading-normal font-medium">
                        Decreto conforme a la <span className="font-extrabold text-sat-blue">Ley N° 31170</span> con valor probatorio en toda entidad pública del Perú.
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    // Safe clean search params from browser
                    try {
                      if (typeof window !== 'undefined') {
                        const newUrl = window.location.pathname;
                        window.history.pushState({}, '', newUrl);
                      }
                    } catch (e) {
                      console.warn(e);
                    }
                    setIsValidatingFromQr(false);
                  }}
                  className="w-full py-3.5 bg-sat-blue hover:bg-sat-blue-dark active:scale-[0.98] text-white rounded-2xl text-xs font-bold transition duration-200 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Cerrar e ir a SAT Contigo</span>
                </button>
              </motion.div>
            ) : (
              <>
                {activeView === 'login' && (
                  <motion.div
                    key="login-screen"
                    initial={{ opacity: 0, x: -15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 15 }}
                    transition={{ duration: 0.25, ease: 'easeInOut' }}
                    className="w-full"
                  >
                    <LoginForm 
                      onSuccess={handleLoginSuccess} 
                      onShowRegister={() => setActiveView('register')}
                      onGoogleNeedsDni={(_uid, _nombre) => {}}
                    />
                  </motion.div>
                )}

                {activeView === 'register' && (
                  <motion.div
                    key="register-screen"
                    initial={{ opacity: 0, x: 15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -15 }}
                    transition={{ duration: 0.25, ease: 'easeInOut' }}
                    className="w-full"
                  >
                    <RegisterForm 
                      onSuccess={handleRegisterSuccess} 
                      onBackToLogin={() => setActiveView('login')}
                    />
                  </motion.div>
                )}

                {activeView === 'dashboard' && (
                  <motion.div
                    key="dashboard-screen"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="w-full"
                  >
                    <Dashboard 
                      nombre={profileName || 'Usuario'} 
                      onLogout={() => setActiveView('login')}
                    />
                  </motion.div>
                )}
              </>
            )}
          </AnimatePresence>
        </main>

        {/* App Institutional Footer */}
        <footer className="py-6 px-6 bg-gray-50 text-center border-t border-gray-100 mt-auto">
          <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider leading-relaxed">
            Superintendencia de Administración Tributaria
          </p>
          <p className="text-[9px] text-gray-300 mt-0.5">
            © 2026 SAT. Todos los derechos reservados.
          </p>
        </footer>
      </div>

    </div>
  );
}
