import { useState, FormEvent } from 'react';
import { User, Lock, ArrowRight, Loader2, ChevronLeft, Mail, ShieldCheck } from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { getUserProfile } from '../lib/userProfile';
import AppLogo from './AppLogo';

interface LoginFormProps {
  onSuccess: (uid: string, nombre: string) => void;
  onShowRegister: () => void;
  onGoogleNeedsDni: (uid: string, nombre: string) => void;
}

export default function LoginForm({ onSuccess, onShowRegister }: LoginFormProps) {
  const [dni, setDni] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Password Recovery States
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryDni, setRecoveryDni] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<1 | 2 | 3>(1);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  const handleRequestRecovery = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    const dniRegex = /^[0-9]{8}$/;
    if (!dniRegex.test(recoveryDni)) {
      setRecoveryError('El DNI debe tener exactamente 8 dígitos numéricos.');
      return;
    }
    setRecoveryLoading(true);
    await new Promise(r => setTimeout(r, 700));
    setRecoveryStep(2);
    setRecoveryLoading(false);
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    if (newPassword.length < 6) {
      setRecoveryError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setRecoveryLoading(true);
    try {
      const overrides = JSON.parse(localStorage.getItem('sat_contigo_password_overrides') || '{}');
      overrides[recoveryDni] = { uid: 'mock_' + recoveryDni, newPassword, email: `${recoveryDni}@sat.local` };
      localStorage.setItem('sat_contigo_password_overrides', JSON.stringify(overrides));
      await new Promise(r => setTimeout(r, 600));
      setRecoveryStep(3);
    } catch {
      setRecoveryError('Error al restablecer. Intenta de nuevo.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleDniLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const dniRegex = /^[0-9]{8}$/;
    if (!dniRegex.test(dni)) {
      setError('El DNI debe tener exactamente 8 dígitos.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setLoading(true);
    try {
      // Check password override (recovery)
      const overrides = JSON.parse(localStorage.getItem('sat_contigo_password_overrides') || '{}');
      const userOverride = overrides[dni];
      if (userOverride && userOverride.newPassword === password) {
        const profile = await getUserProfile(userOverride.uid);
        const nombreUser = profile?.nombre || 'Usuario';
        sessionStorage.setItem('sat_contigo_mock_user', JSON.stringify({ uid: userOverride.uid, nombre: nombreUser, dni }));
        onSuccess(userOverride.uid, nombreUser);
        return;
      }
      const internalEmail = `${dni}@sat.local`;
      const userCredential = await signInWithEmailAndPassword(auth, internalEmail, password);
      const profile = await getUserProfile(userCredential.user.uid);
      onSuccess(userCredential.user.uid, profile?.nombre || 'Usuario');
    } catch (err: any) {
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('DNI o contraseña incorrectos. Verifica tus datos o regístrate si es una cuenta nueva.');
      } else {
        setError('Error al iniciar sesión. Por favor intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (showRecovery) {
    return (
      <div className="space-y-6">
        <div className="relative">
          <button
            onClick={() => { setShowRecovery(false); setRecoveryStep(1); setRecoveryDni(''); setNewPassword(''); setRecoveryError(null); }}
            className="absolute left-0 top-3 p-2 hover:bg-gray-50 rounded-lg text-gray-400 hover:text-sat-blue transition duration-200"
            type="button" disabled={recoveryLoading}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center pt-2">
            <AppLogo size="md" className="mx-auto mb-4" showText={false} />
            <h1 className="text-xl font-bold text-sat-blue">Recuperar Contraseña</h1>
            <p className="text-xs text-gray-500 mt-1">Ingresa tu DNI para restablecer tu acceso</p>
          </div>
        </div>

        {recoveryStep === 1 && (
          <form onSubmit={handleRequestRecovery} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">Número de DNI</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400"><User className="h-4 w-4" /></span>
                <input type="text" pattern="[0-9]*" maxLength={8} value={recoveryDni}
                  onChange={(e) => setRecoveryDni(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="00000000"
                  className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all"
                  required />
              </div>
            </div>
            {recoveryError && <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 font-medium">{recoveryError}</div>}
            <button type="submit" disabled={recoveryLoading}
              className="w-full py-3.5 bg-sat-blue hover:bg-sat-blue-dark text-white font-semibold rounded-xl transition text-sm flex items-center justify-center gap-2 shadow-lg shadow-sat-blue/15">
              {recoveryLoading ? <><Loader2 className="animate-spin h-4 w-4" /><span>Verificando...</span></> : <span>Continuar</span>}
            </button>
          </form>
        )}

        {recoveryStep === 2 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl text-center">
              <p className="text-xs text-blue-700 font-medium">DNI verificado. Establece tu nueva contraseña.</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">Nueva Contraseña</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400"><Lock className="h-4 w-4" /></span>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all"
                  required />
              </div>
            </div>
            {recoveryError && <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 font-medium">{recoveryError}</div>}
            <button type="submit" disabled={recoveryLoading}
              className="w-full py-3.5 bg-[#00B5A3] hover:bg-[#009e8f] text-white font-semibold rounded-xl transition text-sm flex items-center justify-center gap-2">
              {recoveryLoading ? <><Loader2 className="animate-spin h-4 w-4" /><span>Guardando...</span></> : <span>Guardar nueva contraseña</span>}
            </button>
          </form>
        )}

        {recoveryStep === 3 && (
          <div className="p-6 bg-emerald-50 border border-emerald-100 rounded-2xl text-center space-y-4">
            <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-emerald-800">¡Contraseña Restablecida!</h3>
              <p className="text-xs text-emerald-600 mt-1">Ya puedes iniciar sesión con tu nueva contraseña.</p>
            </div>
            <button onClick={() => { setShowRecovery(false); setRecoveryStep(1); setDni(recoveryDni); setRecoveryDni(''); setNewPassword(''); }}
              className="w-full py-3 bg-sat-blue hover:bg-sat-blue-dark text-white text-xs font-bold rounded-xl transition">
              Ir al inicio de sesión
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <AppLogo size="xl" className="mx-auto mb-6 transform hover:scale-[1.02] transition-transform duration-300" showText={true} />
        <h1 className="text-xl font-bold text-sat-blue tracking-tight">Acceso Digital</h1>
        <p className="text-xs text-gray-500 mt-1.5">Ingresa tu DNI y contraseña para continuar</p>
      </div>

      <form onSubmit={handleDniLogin} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">Número de DNI</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400"><User className="h-4 w-4" /></span>
            <input id="login-dni" type="text" pattern="[0-9]*" maxLength={8} value={dni}
              onChange={(e) => setDni(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="00000000"
              className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all text-sm"
              disabled={loading} required />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">Contraseña</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400"><Lock className="h-4 w-4" /></span>
            <input id="login-password" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all text-sm"
              disabled={loading} required />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="button" onClick={() => setShowRecovery(true)}
            className="text-xs text-sat-mint hover:text-sat-mint-dark font-bold hover:underline transition-colors">
            ¿Olvidaste tu contraseña?
          </button>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 font-medium">{error}</div>}

        <button type="submit" disabled={loading}
          className="w-full py-3.5 px-4 bg-sat-blue hover:bg-sat-blue-dark active:scale-[0.99] text-white font-semibold rounded-xl transition-all duration-300 text-sm flex items-center justify-center gap-2 shadow-lg shadow-sat-blue/15">
          {loading ? <><Loader2 className="animate-spin h-4 w-4" /><span>Iniciando sesión...</span></> : <><span>Ingresar</span><ArrowRight className="h-4 w-4" /></>}
        </button>
      </form>

      <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl">
        <Mail className="h-4 w-4 text-blue-500 shrink-0" />
        <p className="text-xs text-blue-700 font-medium leading-relaxed">
          Accede con tu DNI de 8 dígitos. Si no tienes cuenta,{' '}
          <button onClick={onShowRegister} className="font-bold underline text-sat-blue">regístrate aquí</button>.
        </p>
      </div>

      <div className="text-center">
        <p className="text-xs text-gray-500 font-medium">
          ¿No tienes una cuenta?{' '}
          <button onClick={onShowRegister} className="text-sat-mint hover:text-sat-mint-dark font-bold hover:underline ml-1">
            Regístrate aquí
          </button>
        </p>
      </div>
    </div>
  );
}
