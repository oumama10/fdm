import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Mail, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { useAuthStore } from '../store/authStore';
import { useEtablissementConfig } from '../hooks/useEtablissementConfig';
import { resolveMediaUrl } from '../lib/utils';
import defaultLogo from '../assets/logos_usmba_fmpdf.png';
import loginBg from '../assets/bacground_login.png';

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
  admin: '/gestionnaire/dashboard',
  doyen: '/doyen/dashboard',
};

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const { data: etablissementConfig } = useEtablissementConfig();
  const logoSrc = resolveMediaUrl(etablissementConfig?.logo) || defaultLogo;
  const nomEtab = etablissementConfig?.nom || 'GestStock FMP';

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
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6 md:p-8 font-sans">
      <div className="w-full max-w-6xl bg-white rounded-[24px] shadow-xl border border-slate-100 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[600px] md:min-h-[700px]">
        
        {/* Left Side: Premium Image Banner */}
        <div className="hidden md:flex md:col-span-6 lg:col-span-7 relative flex-col justify-between p-10 text-white overflow-hidden m-3 rounded-[20px] bg-brand-900 select-none">
          {/* Background Image (Original, Unchanged) */}
          <img
            src={loginBg}
            alt={`${nomEtab} Login Background`}
            className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none transition-transform duration-700 hover:scale-105"
          />
          
          {/* Top visual elements / Badge */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-full border border-white/20 text-xs font-semibold tracking-wider uppercase">
              Portail Institutionnel
            </div>
          </div>

          {/* Floating Dashboard Preview Card (Sellora style) */}
          <div className="relative z-10 my-6 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 shadow-2xl space-y-5 max-w-md mx-auto w-full">
            {/* Header of the mock card */}
            <div className="flex justify-between items-center pb-3 border-b border-white/10">
              <div className="text-left">
                <span className="text-[9px] uppercase tracking-wider text-white/60 font-bold">Tableau de bord</span>
                <h3 className="font-bricolage text-sm font-bold text-white">Statistiques du Stock</h3>
              </div>
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                Live
              </span>
            </div>

            {/* Grid of stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 text-left">
                <span className="text-[10px] text-white/50 block font-medium">Articles en Stock</span>
                <span className="font-bricolage text-2xl font-bold block mt-1 text-white">12,480</span>
                <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-1 mt-1">
                  <span>↑ 12%</span> <span className="text-white/35">ce mois</span>
                </span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 text-left">
                <span className="text-[10px] text-white/50 block font-medium">Demandes Traitées</span>
                <span className="font-bricolage text-2xl font-bold block mt-1 text-white">98.4%</span>
                <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-1 mt-1">
                  <span>↑ 2.1%</span> <span className="text-white/35 font-medium">cette semaine</span>
                </span>
              </div>
            </div>

            {/* Mini Chart Mockup */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 space-y-3">
              <div className="flex justify-between items-center text-[10px] text-white/50">
                <span>Flux de Matériel (Semestre)</span>
                <div className="flex gap-2 font-medium">
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span> Entrées</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Sorties</span>
                </div>
              </div>
              {/* Vertical bars */}
              <div className="flex items-end justify-between h-16 pt-2 px-1">
                {[
                  { h1: '30%', h2: '15%' },
                  { h1: '45%', h2: '35%' },
                  { h1: '60%', h2: '40%' },
                  { h1: '85%', h2: '55%' },
                  { h1: '50%', h2: '45%' },
                  { h1: '75%', h2: '60%' },
                ].map((bar, i) => (
                  <div key={i} className="flex gap-0.5 items-end h-full w-[12%] justify-center">
                    <div className="bg-blue-400/90 rounded-t-sm w-1.5 transition-all duration-300 hover:bg-blue-300" style={{ height: bar.h1 }} />
                    <div className="bg-emerald-400/90 rounded-t-sm w-1.5 transition-all duration-300 hover:bg-emerald-300" style={{ height: bar.h2 }} />
                  </div>
                ))}
              </div>
              {/* X Axis */}
              <div className="flex justify-between text-[8px] text-white/40 pt-1 border-t border-white/5 font-mono">
                <span>Jan</span>
                <span>Fév</span>
                <span>Mar</span>
                <span>Avr</span>
                <span>Mai</span>
                <span>Jun</span>
              </div>
            </div>

          </div>

          {/* Bottom texts matching the layout style of Sellora */}
          <div className="relative z-10 space-y-4 max-w-lg">
            <h2 className="font-bricolage text-3xl lg:text-4xl font-bold leading-tight tracking-tight text-left">
              Simplifiez la gestion de votre magasin.
            </h2>
            <p className="text-white/80 font-inter text-sm lg:text-base leading-relaxed text-left">
              Une solution intégrée et performante pour gérer vos stocks, suivre les demandes de matériel, éditer les décharges et analyser vos données de consommation.
            </p>
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="col-span-12 md:col-span-6 lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 md:p-14 bg-white">
          
          {/* Middle: Login Form Content */}
          <div className="my-auto space-y-6">
            <div className="space-y-2 flex flex-col items-center">
              <div className="flex items-center gap-3 justify-center mb-2">
                <img
                  src={logoSrc}
                  alt={`${nomEtab} Logo`}
                  className="h-16 w-auto object-contain"
                />
                <span className="font-bricolage text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {nomEtab}
                </span>
              </div>
              <p className="text-sm text-slate-500 text-center">
                Saisissez votre email et mot de passe pour accéder à votre espace de travail.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              
              {/* Email Input */}
              <div className="space-y-1.5 text-left">
                <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Adresse email
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                    <Mail size={18} />
                  </span>
                  <input
                    id="email"
                    type="email"
                    placeholder="nom@usmba.ac.ma"
                    {...register('email')}
                    className={`w-full bg-slate-50/50 border ${
                      errors.email ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-200 focus:ring-blue-500/20 focus:border-blue-500'
                    } rounded-xl pl-11 pr-4 py-3 text-sm transition-all focus:outline-none focus:ring-4`}
                  />
                </div>
                {errors.email && (
                  <p className="text-red-600 text-xs mt-1 pl-1">{errors.email.message}</p>
                )}
              </div>

              {/* Password Input */}
              <div className="space-y-1.5 text-left">
                <div className="flex justify-between items-center">
                  <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Mot de passe
                  </label>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                    <Lock size={18} />
                  </span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    {...register('password')}
                    className={`w-full bg-slate-50/50 border ${
                      errors.password ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-200 focus:ring-blue-500/20 focus:border-blue-500'
                    } rounded-xl pl-11 pr-12 py-3 text-sm transition-all focus:outline-none focus:ring-4`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-red-600 text-xs mt-1 pl-1">{errors.password.message}</p>
                )}
              </div>

              {/* Remember Me Placeholder matching Sellora */}
              <div className="flex items-center text-xs py-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-600 select-none">
                  <input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/20" />
                  <span>Se souvenir de moi</span>
                </label>
              </div>

              {/* Server Authentication Errors */}
              {authError && (
                <div className="bg-red-50 border border-red-100 text-red-800 rounded-xl p-3.5 text-xs flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 flex-shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-3 px-4 text-sm font-semibold tracking-wide transition-all duration-300 shadow-md shadow-blue-500/10 focus:outline-none focus:ring-4 focus:ring-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-[0.98]"
              >
                {isSubmitting ? 'Connexion en cours…' : 'Se connecter'}
              </button>
            </form>
          </div>

          {/* Bottom: Footer Info */}
          <div className="pt-8 text-center text-[11px] text-slate-400 border-t border-slate-100">
            <span>© {new Date().getFullYear()} {nomEtab}. Tous droits réservés.</span>
          </div>

        </div>

      </div>
    </div>
  );
}
