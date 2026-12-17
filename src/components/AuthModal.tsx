import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import type { UserProfile } from '../types/stepjane';
import { validateEcuadorianCedula } from '../utils/commerce';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onLogout: () => void;
  onCustomerLogin: (identifier: string, password: string) => Promise<void>;
  onCustomerRegister: (payload: {
    fullName: string;
    cedula: string;
    phone: string;
    email: string;
    username: string;
    password: string;
    confirmPassword: string;
    address: string;
    birthday: string;
    referredBy?: string;
  }) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onCoordinatorStatus: () => Promise<{ claimed: boolean }>;
  onCoordinatorClaim: (username: string, password: string) => Promise<void>;
  onCoordinatorLogin: (username: string, password: string) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLogout,
  onCustomerLogin,
  onCustomerRegister,
  onGoogleLogin,
  onCoordinatorStatus,
  onCoordinatorClaim,
  onCoordinatorLogin,
}) => {
  const [tab, setTab] = useState<'login' | 'register' | 'coordinator'>('login');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register state (iPhone + Desktop friendly)
  const [fullName, setFullName] = useState('');
  const [cedula, setCedula] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [address, setAddress] = useState('');
  const [birthday, setBirthday] = useState('');
  const [referredBy, setReferredBy] = useState('');

  // Coordinator state
  const [coordClaimed, setCoordClaimed] = useState(true);
  const [coordUsername, setCoordUsername] = useState('');
  const [coordPassword, setCoordPassword] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    void onCoordinatorStatus()
      .then((s) => {
        setCoordClaimed(s.claimed);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onCustomerLogin(identifier, password);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cedula.trim()) {
      const check = validateEcuadorianCedula(cedula);
      if (!check.valid) {
        setError(check.message || 'Cédula ecuatoriana inválida.');
        return;
      }
    }
    if (regPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setBusy(true);
    try {
      await onCustomerRegister({
        fullName,
        cedula,
        phone,
        email,
        username: username || email.split('@')[0],
        password: regPassword,
        confirmPassword,
        address,
        birthday,
        referredBy: referredBy || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos crear la cuenta.');
    } finally {
      setBusy(false);
    }
  };

  const handleCoordinatorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (!coordClaimed) {
        await onCoordinatorClaim(coordUsername, coordPassword);
      } else {
        await onCoordinatorLogin(coordUsername, coordPassword);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciales de coordinador incorrectas.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = async () => {
    setError(null);
    setBusy(true);
    try {
      await onGoogleLogin();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar el acceso con Google.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Acceso y Registro Step Jane"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full border border-[#E8E1E0] overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#FAF8F7] border-b border-[#E8E1E0] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C191A]">
              {currentUser ? 'Tu Sesión en Step Jane' : 'Bienvenida a Step Jane'}
            </h2>
            <p className="text-xs text-[#6B6264]">
              Compatible con iPhone, Android y navegador web
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de acceso"
            className="w-10 h-10 rounded-full hover:bg-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {currentUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0] space-y-1">
                <p className="text-xs text-[#6B6264]">
                  {currentUser.role === 'coordinator' ? 'Coordinador autorizado' : 'Cliente Step Jane'}
                </p>
                <p className="text-lg font-semibold text-[#1C191A]">{currentUser.fullName}</p>
                <p className="text-sm text-[#5C5456]">{currentUser.email}</p>
                {currentUser.phone && <p className="text-xs text-[#6B6264]">WhatsApp: {currentUser.phone}</p>}
              </div>

              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="w-full py-3 rounded-lg border border-[#E8E1E0] text-sm font-medium text-[#1C191A] hover:bg-[#FAF8F7]"
              >
                Cerrar sesión
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3EFEF] rounded-xl mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                    tab === 'login' ? 'bg-white text-[#9D2B53] shadow-sm' : 'text-[#5C5456]'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                    tab === 'register' ? 'bg-white text-[#9D2B53] shadow-sm' : 'text-[#5C5456]'
                  }`}
                >
                  Crear cuenta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('coordinator');
                    setError(null);
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                    tab === 'coordinator' ? 'bg-white text-[#9D2B53] shadow-sm' : 'text-[#5C5456]'
                  }`}
                >
                  Coordinador
                </button>
              </div>

              {error && (
                <p className="mb-4 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
                  {error}
                </p>
              )}

              {tab === 'login' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleClick}
                    className="w-full py-3 px-4 rounded-lg border border-[#D8CECC] bg-white text-sm font-semibold text-[#1C191A] hover:border-[#9D2B53] transition-colors"
                  >
                    Continuar con Google
                  </button>

                  <div className="flex items-center gap-3 text-xs text-[#7A7173]">
                    <div className="flex-1 h-px bg-[#E8E1E0]" />
                    <span>o con tu usuario y contraseña</span>
                    <div className="flex-1 h-px bg-[#E8E1E0]" />
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-3">
                    <div>
                      <label htmlFor="login-id" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Usuario o correo
                      </label>
                      <input
                        id="login-id"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="tuusuario o correo@ejemplo.com"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="login-pass" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Contraseña
                      </label>
                      <input
                        id="login-pass"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244]"
                    >
                      Iniciar sesión
                    </button>
                  </form>
                </div>
              )}

              {tab === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Nombre completo
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-cedula" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Número de cédula
                      </label>
                      <input
                        id="reg-cedula"
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={cedula}
                        onChange={(e) => setCedula(e.target.value.replace(/\D/g, ''))}
                        className="w-full px-3 py-2 text-sm font-mono border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Número de celular / WhatsApp
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Correo electrónico
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-user" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Usuario
                      </label>
                      <input
                        id="reg-user"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-bday" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Fecha de nacimiento (descuentos)
                      </label>
                      <input
                        id="reg-bday"
                        type="date"
                        value={birthday}
                        onChange={(e) => setBirthday(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-pass" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Contraseña
                      </label>
                      <input
                        id="reg-pass"
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-pass2" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Repetir contraseña
                      </label>
                      <input
                        id="reg-pass2"
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-address" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Dirección
                      </label>
                      <input
                        id="reg-address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-ref" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Código referido (opcional)
                      </label>
                      <input
                        id="reg-ref"
                        type="text"
                        value={referredBy}
                        onChange={(e) => setReferredBy(e.target.value)}
                        placeholder="Ej. SJ-ANA123"
                        className="w-full px-3 py-2 text-sm font-mono border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244] inline-flex items-center justify-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Crear cuenta y activar Carnet Digital</span>
                  </button>
                </form>
              )}

              {tab === 'coordinator' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0] text-xs text-[#5C5456] flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#9D2B53] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#1C191A]">
                        {coordClaimed
                          ? 'Acceso para Coordinadores'
                          : 'Configuración inicial de Coordinación'}
                      </p>
                      <p className="mt-0.5">
                        {coordClaimed
                          ? 'Ingresa únicamente con tu usuario coordinador y contraseña.'
                          : 'Registra tu usuario coordinador y contraseña inicial para habilitar el panel administrativo.'}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleCoordinatorSubmit} className="space-y-3">
                    <div>
                      <label htmlFor="coord-user" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Usuario coordinador
                      </label>
                      <input
                        id="coord-user"
                        type="text"
                        required
                        value={coordUsername}
                        onChange={(e) => setCoordUsername(e.target.value)}
                        placeholder="Ingresa tu usuario"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>
                    <div>
                      <label htmlFor="coord-pass" className="block text-xs font-medium text-[#5C5456] mb-1">
                        Contraseña
                      </label>
                      <input
                        id="coord-pass"
                        type="password"
                        required
                        value={coordPassword}
                        onChange={(e) => setCoordPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-lg bg-[#1C191A] text-white text-sm font-semibold hover:bg-[#9D2B53] inline-flex items-center justify-center gap-2"
                    >
                      <Lock className="w-4 h-4" />
                      <span>{coordClaimed ? 'Ingresar como Coordinador' : 'Guardar acceso y entrar'}</span>
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
