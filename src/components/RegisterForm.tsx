import { useState, FormEvent } from 'react';
import { User, Lock, ChevronLeft, Loader2, Award, Phone } from 'lucide-react';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import { createUserProfile } from '../lib/userProfile';
import AppLogo from './AppLogo';

interface RegisterFormProps {
  onSuccess: (uid: string, nombre: string) => void;
  onBackToLogin: () => void;
}

export default function RegisterForm({ onSuccess, onBackToLogin }: RegisterFormProps) {
  const [dni, setDni] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);

  // Password strength evaluation
  const getPasswordStrength = (pwd: string) => {
    if (!pwd) return { score: 0, label: '', textClass: 'text-gray-400' };
    const hasUpper = /[A-Z]/.test(pwd);
    const len = pwd.length;

    if (len < 6 || !hasUpper) {
      return { score: 1, label: 'Débil (Requiere mínimo 6 caracteres y una mayúscula)', textClass: 'text-red-500' };
    }

    const hasLower = /[a-z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);
    const bonusCount = [hasLower, hasNumber, hasSpecial].filter(Boolean).length;

    if (len >= 8 && bonusCount >= 1) {
      return { score: 3, label: 'Alto - Seguro', textClass: 'text-emerald-500' };
    }

    return { score: 2, label: 'Medio', textClass: 'text-amber-500' };
  };

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate DNI (strict 8 numeric digits)
    const dniRegex = /^[0-9]{8}$/;
    if (!dniRegex.test(dni)) {
      setError('El DNI debe tener exactamente 8 caracteres numéricos.');
      return;
    }

    // Validate NOMBRE (at least 3 characters)
    if (nombre.trim().length < 3) {
      setError('El nombre completo debe tener al menos 3 caracteres.');
      return;
    }

    // Validate TELEFONO (strict 9 numeric digits)
    const telefonoRegex = /^[0-9]{9}$/;
    if (!telefonoRegex.test(telefono)) {
      setError('El número de teléfono debe tener exactamente 9 dígitos.');
      return;
    }

    // Validate PASSWORD (at least 6 characters and containing uppercase letter)
    const hasUppercase = /[A-Z]/.test(password);
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (!hasUppercase) {
      setError('La contraseña debe contener al menos una letra mayúscula (A-Z).');
      return;
    }

    setLoading(true);
    try {
      // Map DNI to internal email
      const internalEmail = `${dni}@sat.local`;
      
      // 1. Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, internalEmail, password);
      const user = userCredential.user;

      // Update Auth Profile's displayName
      await updateProfile(user, { displayName: nombre });

      // 2. Create profile document in Firestore
      await createUserProfile(user.uid, dni, nombre, telefono);

      setSuccess(true);
      setTimeout(() => {
        onSuccess(user.uid, nombre);
      }, 1500);

    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Este DNI ya se encuentra registrado en el sistema de SAT Contigo.');
      } else if (err.code === 'auth/weak-password') {
        setError('La contraseña es demasiado débil. Usa al menos 6 caracteres.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('El registro de cuentas... no está habilitado en Firebase.');
      } else {
        setError('Ocurrió un error al registrar el usuario.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative">
        <button
          onClick={onBackToLogin}
          className="absolute left-0 top-2 p-2 bg-gray-50 hover:bg-gray-100 rounded-full text-sat-blue transition duration-200 z-30 cursor-pointer pointer-events-auto flex items-center justify-center shadow-xs"
          type="button"
          disabled={loading}
          aria-label="Volver al inicio de sesión"
        >
          <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
        </button>
        <div className="text-center">
          <AppLogo size="md" className="mx-auto mb-4 hover:scale-105 transition-transform duration-300" showText={false} />
          <h1 className="text-xl font-bold text-sat-blue tracking-tight">Registro SAT</h1>
          <p className="text-xs text-gray-500 mt-1">Crea tu credencial de servicios única</p>
        </div>
      </div>

      {success ? (
        <div className="p-6 bg-emerald-50 border border-emerald-100 rounded-2xl text-center space-y-3 animate-fade-in">
          <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
            <Award className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-emerald-800">¡Registro Exitoso!</h3>
          <p className="text-xs text-emerald-600 leading-relaxed">
            Hemos creado tu cuenta de acceso satisfactoriamente. Redireccionando al portal...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-dni" className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">
              DNI (8 dígitos)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                <User className="h-4 w-4" />
              </span>
              <input
                id="reg-dni"
                type="text"
                pattern="[0-9]*"
                maxLength={8}
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="00000000"
                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all text-sm"
                disabled={loading}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-nombre" className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">
              Nombre Completo
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                <Award className="h-4 w-4" />
              </span>
              <input
                id="reg-nombre"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Juan Pérez Domínguez"
                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all text-sm"
                disabled={loading}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-telefono" className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">
              Número de Teléfono (9 dígitos)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                <Phone className="h-4 w-4" />
              </span>
              <input
                id="reg-telefono"
                type="text"
                pattern="[0-9]*"
                maxLength={9}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="999888777"
                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all text-sm"
                disabled={loading}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-sat-blue uppercase tracking-wider mb-2">
              Contraseña (mínimo 6 caracteres con mayúscula)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                <Lock className="h-4 w-4" />
              </span>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-sat-blue focus:ring-2 focus:ring-sat-blue/10 transition-all text-sm"
                disabled={loading}
                required
              />
            </div>

            {/* Visual Password Strength Indicators */}
            {password && (
              <div className="mt-2.5 space-y-1.5">
                <div className="flex justify-between items-center text-[10px] uppercase font-bold tracking-wider">
                  <span className="text-gray-400">Fuerza:</span>
                  <span className={`transition-all duration-200 ${strength.textClass}`}>{strength.label}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 h-1.5 w-full">
                  <div className={`h-full rounded-full transition-all duration-305 ${
                    strength.score === 1 ? 'bg-red-500' :
                    strength.score === 2 ? 'bg-amber-500' :
                    strength.score === 3 ? 'bg-emerald-500' : 'bg-gray-200'
                  }`} />
                  <div className={`h-full rounded-full transition-all duration-305 ${
                    strength.score === 2 ? 'bg-amber-500' :
                    strength.score === 3 ? 'bg-emerald-500' : 'bg-gray-200'
                  }`} />
                  <div className={`h-full rounded-full transition-all duration-305 ${
                    strength.score === 3 ? 'bg-emerald-500' : 'bg-gray-200'
                  }`} />
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3.5 px-4 bg-sat-mint hover:bg-sat-mint-dark active:scale-[0.99] text-white font-semibold rounded-xl transition-all duration-300 text-sm flex items-center justify-center gap-2 shadow-lg shadow-sat-mint/15 focus:outline-none focus:ring-2 focus:ring-sat-mint/20 mt-2"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin h-4 w-4" />
                <span>Registrando...</span>
              </>
            ) : (
              <span>Confirmar Registro</span>
            )}
          </button>
        </form>
      )}

      <div className="text-center pt-2">
        <p className="text-xs text-gray-500 font-medium font-sans">
          ¿Ya tienes cuenta activa?{' '}
          <button
            onClick={onBackToLogin}
            className="text-sat-blue hover:text-sat-blue-dark font-bold hover:underline ml-1 focus:outline-none"
            disabled={loading}
          >
            Inicia sesión aquí
          </button>
        </p>
      </div>
    </div>
  );
}
