import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { useAuthStore } from '../store/authStore';
import logo from '../assets/logos_usmba_fmpdf.png';

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email requis.' })
    .min(1, 'Email requis.')
    .email('Adresse email invalide.'),
  password: z.string({ required_error: 'Mot de passe requis.' }).min(1, 'Mot de passe requis.'),
});

const roleRedirectMap = {
  gestionnaire_magasin: '/gestionnaire/dashboard',
  service_financiere: '/financiere/marches',
  chef_service: '/chef/demandes',
  fournisseur: '/fournisseur/marches',
  admin: '/admin/utilisateurs',
};

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const cardStyle = useMemo(
    () => ({
      width: '100%',
      maxWidth: 420,
      background: 'rgba(255, 255, 255, 0.85)',
      backdropFilter: 'blur(16px)',
      borderRadius: 20,
      border: '1px solid rgba(255, 255, 255, 0.6)',
      boxShadow: '0 20px 40px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.02)',
      padding: 32,
    }),
    []
  );

  const onSubmit = async (values) => {
    setAuthError('');
    try {
      await login(values.email, values.password);
      const user = useAuthStore.getState().user;
      const role = user?.id_role?.nom_role || user?.role;
      navigate(roleRedirectMap[role] || '/login', { replace: true });
    } catch (error) {
      if (error?.response?.status === 401) {
        setAuthError('Identifiants invalides. Veuillez réessayer.');
        return;
      }
      setAuthError('Une erreur est survenue. Veuillez réessayer plus tard.');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #e0e7ff 0%, #f1f5f9 50%, #e0f2fe 100%)',
        padding: 16,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <div style={cardStyle}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              height: 72,
              margin: '0 auto 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img
              src={logo}
              alt="FMPDF Logo"
              style={{
                maxHeight: '100%',
                maxWidth: '100%',
                objectFit: 'contain',
              }}
            />
          </div>
          <h1 style={{ margin: 0, fontSize: 22, color: '#1e293b', fontWeight: 800, fontFamily: "'Bricolage Grotesque', sans-serif", letterSpacing: '-0.02em' }}>FMPDF</h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', fontWeight: 500, lineHeight: 1.4 }}>
            Faculté de Médecine, de Pharmacie et de Médecine Dentaire de Fès
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="email" style={{ display: 'block', marginBottom: 6, fontSize: 14, color: '#111827' }}>
              Adresse email
            </label>
            <input
              id="email"
              type="email"
              placeholder="nom@usmba.ac.ma"
              {...register('email')}
              style={{
                width: '100%',
                border: `1px solid ${errors.email ? '#ef4444' : '#d1d5db'}`,
                borderRadius: 10,
                padding: '10px 12px',
                fontSize: 14,
                outline: 'none',
              }}
            />
            {errors.email && (
              <p style={{ margin: '6px 0 0', color: '#dc2626', fontSize: 12 }}>{errors.email.message}</p>
            )}
          </div>

          <div style={{ marginBottom: 10 }}>
            <label htmlFor="password" style={{ display: 'block', marginBottom: 6, fontSize: 14, color: '#111827' }}>
              Mot de passe
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                {...register('password')}
                style={{
                  width: '100%',
                  border: `1px solid ${errors.password ? '#ef4444' : '#d1d5db'}`,
                  borderRadius: 10,
                  padding: '10px 40px 10px 12px',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: 2,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.password && (
              <p style={{ margin: '6px 0 0', color: '#dc2626', fontSize: 12 }}>{errors.password.message}</p>
            )}
          </div>

          {authError && (
            <div
              style={{
                marginBottom: 12,
                background: '#fee2e2',
                color: '#991b1b',
                border: '1px solid #fecaca',
                borderRadius: 10,
                padding: '8px 10px',
                fontSize: 13,
              }}
            >
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              width: '100%',
              border: 'none',
              background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
              color: '#fff',
              borderRadius: 10,
              padding: '11px 12px',
              fontSize: 14,
              fontWeight: 600,
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              opacity: isSubmitting ? 0.7 : 1,
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)',
              transition: 'transform 0.15s ease, opacity 0.15s ease',
            }}
            onMouseEnter={(e) => {
              if (!isSubmitting) {
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 6px 16px rgba(37, 99, 235, 0.3)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isSubmitting) {
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(37, 99, 235, 0.2)';
              }
            }}
          >
            {isSubmitting ? 'Connexion en cours…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}
