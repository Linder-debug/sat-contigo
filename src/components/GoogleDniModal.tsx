interface GoogleDniModalProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  nombre: string;
  onSuccess: (dni: string) => void;
}

export default function GoogleDniModal({ isOpen, onClose, uid, nombre, onSuccess }: GoogleDniModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4">
        <h3 className="text-lg font-bold text-sat-blue">Vincular DNI</h3>
        <p className="text-xs text-gray-500">
          Hola, {nombre}. Tu cuenta de Google no tiene un DNI asociado. Por favor, ingresa tu DNI de 8 dígitos para vincularlo a tu perfil del SAT.
        </p>
        <button onClick={onClose} className="w-full py-2 bg-gray-100 text-gray-700 text-xs rounded-xl font-bold">
          Cerrar
        </button>
      </div>
    </div>
  );
}
