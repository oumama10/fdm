import { useMemo, useState } from 'react';

const REQUIRED_MESSAGE = 'Ce champ est requis.';

// ── Design tokens ─────────────────────────────────────────────────────────
const C = {
  textPrimary:   '#0f172a',
  textSecondary: '#475569',
  textMuted:     '#94a3b8',
  border:        '#e2e8f0',
  bgWhite:       '#fff',
  bgSubtle:      '#f8fafc',
  accent:        '#0C447C',
  accentLine:    '#1a7abf',
  danger:        '#ef4444',
};

// ── Field helpers ─────────────────────────────────────────────────────────
function Field({ label, required, children }) {
  return (
    <label style={fieldWrapStyle}>
      {label && (
        <span style={fieldLabelStyle}>
          {label}
          {required && <span style={{ color: C.danger, marginLeft: 2 }}>*</span>}
        </span>
      )}
      {children}
    </label>
  );
}

function Input({ style: extra, ...props }) {
  return <input style={{ ...fieldInputStyle, ...extra }} {...props} />;
}

function Select({ style: extra, children, ...props }) {
  return (
    <select style={{ ...fieldInputStyle, ...extra }} {...props}>
      {children}
    </select>
  );
}

export default function UtilisateurFormModal({
  mode = 'create',
  initialData,
  roles = [],
  services = [],
  etablissements = [],
  batiments = [],
  existingUsers = [],
  onClose,
  onSubmit,
  isSubmitting,
}) {
  const isCreate = mode === 'create';

  // Derive initial etablissement/batiment from the user's current service
  const initialServiceId = String(initialData?.id_service?.id_service || initialData?.id_service || '');
  const initialBatimentId = useMemo(() => {
    if (!initialServiceId) return '';
    const svc = services.find((s) => String(s.id_service) === initialServiceId);
    return String(svc?.id_batiment ?? svc?.idBatiment ?? '');
  }, [initialServiceId, services]);
  const initialEtablissementId = useMemo(() => {
    if (!initialBatimentId) return '';
    const bat = batiments.find((b) => String(b.idBatiment ?? b.id_batiment) === initialBatimentId);
    const etabId = bat?.idEtablissement ?? bat?.id_etablissement?.id_etablissement ?? bat?.id_etablissement;
    return String(etabId || '');
  }, [initialBatimentId, batiments]);

  const [form, setForm] = useState(() => ({
    nom_complet: initialData?.nom_complet || '',
    email: initialData?.email || '',
    password: '',
    id_role: String(initialData?.id_role?.id_role || initialData?.id_role || ''),
    id_etablissement: initialEtablissementId,
    id_batiment: initialBatimentId,
    id_service: initialServiceId,
  }));
  const [errors, setErrors] = useState({});

  // Cascading filters
  const filteredBatiments = useMemo(() => {
    if (!form.id_etablissement) return [];
    return batiments.filter((b) => {
      const etabId = b.idEtablissement ?? b.id_etablissement?.id_etablissement ?? b.id_etablissement;
      return String(etabId) === String(form.id_etablissement);
    });
  }, [batiments, form.id_etablissement]);

  const filteredServices = useMemo(() => {
    if (!form.id_batiment) return [];
    return services.filter((s) => String(s.id_batiment ?? s.idBatiment ?? '') === String(form.id_batiment));
  }, [services, form.id_batiment]);

  const duplicateEmail = useMemo(() => {
    const trimmed = form.email.trim().toLowerCase();
    if (!trimmed) return false;
    return existingUsers.some((user) => {
      if (initialData?.id_utilisateur && user.id_utilisateur === initialData.id_utilisateur) return false;
      return String(user.email || '').toLowerCase() === trimmed;
    });
  }, [existingUsers, form.email, initialData?.id_utilisateur]);

  function setField(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'id_etablissement') {
        next.id_batiment = '';
        next.id_service = '';
      }
      if (name === 'id_batiment') {
        next.id_service = '';
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, [name]: '' }));
  }

  function validate() {
    const next = {};

    if (!form.nom_complet.trim()) next.nom_complet = REQUIRED_MESSAGE;
    if (!form.email.trim()) next.email = REQUIRED_MESSAGE;
    if (duplicateEmail) next.email = 'Cet email est déjà utilisé.';
    if (!form.id_role) next.id_role = REQUIRED_MESSAGE;

    if (isCreate && !form.password.trim()) {
      next.password = REQUIRED_MESSAGE;
    } else if (form.password.trim() && form.password.trim().length < 6) {
      next.password = 'Le mot de passe doit contenir au moins 6 caractères.';
    }

    if (!form.id_etablissement) next.id_etablissement = 'Veuillez choisir un établissement.';
    if (!form.id_batiment) next.id_batiment = 'Veuillez choisir un bâtiment.';
    if (!form.id_service) next.id_service = REQUIRED_MESSAGE;

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;

    const payload = {
      nom_complet: form.nom_complet.trim(),
      email: form.email.trim(),
      id_role: Number(form.id_role),
      actif: initialData?.actif ?? true,
    };

    if (form.password.trim()) {
      payload.password = form.password.trim();
    }

    if (form.id_service) payload.id_service = Number(form.id_service);

    await onSubmit?.(payload, { setErrors });
  }

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={shellStyle} onClick={(event) => event.stopPropagation()}>

        {/* ── Header ── */}
        <div style={headerStyle}>
          <div style={headerTitleBlockStyle}>
            <h2 style={titleStyle}>{isCreate ? 'Nouvel utilisateur' : 'Modifier utilisateur'}</h2>
          </div>
          <button type="button" style={closeBtnStyle} onClick={onClose} aria-label="Fermer">✕</button>
        </div>

        {/* ── Body ── */}
        <div style={bodyStyle}>

          {/* Informations générales */}
          <section style={sectionCardStyle}>
            <h3 style={sectionTitleStyle}>Informations générales</h3>

            <Field label="Nom complet" required>
              <Input
                value={form.nom_complet}
                onChange={(e) => setField('nom_complet', e.target.value)}
              />
              {errors.nom_complet ? <span style={errorTextStyle}>{errors.nom_complet}</span> : null}
            </Field>

            <div style={row2Style}>
              <Field label="Email" required>
                <Input value={form.email} onChange={(e) => setField('email', e.target.value)} />
                {errors.email ? <span style={errorTextStyle}>{errors.email}</span> : null}
              </Field>

              <Field label={isCreate ? 'Mot de passe' : 'Nouveau mot de passe'} required={isCreate}>
                <Input
                  type="password"
                  autoComplete="new-password"
                  placeholder={isCreate ? '' : 'Laisser vide pour ne pas changer'}
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                />
                {errors.password ? <span style={errorTextStyle}>{errors.password}</span> : null}
              </Field>
            </div>
          </section>

          {/* Rôle & Affectation */}
          <section style={sectionCardStyle}>
            <h3 style={sectionTitleStyle}>Rôle &amp; Affectation</h3>

            <Field label="Rôle" required>
              <Select value={form.id_role} onChange={(e) => setField('id_role', e.target.value)}>
                <option value="">Sélectionner</option>
                {roles
                  .filter((role) => role.nom_role !== 'fournisseur')
                  .map((role) => (
                    <option key={role.id_role} value={role.id_role}>
                      {role.nom_role}
                    </option>
                  ))}
              </Select>
              {errors.id_role ? <span style={errorTextStyle}>{errors.id_role}</span> : null}
            </Field>

            {/* Cascading: Établissement → Bâtiment → Service */}
            <div style={row2Style}>
              <Field label="Établissement" required>
                <Select
                  value={form.id_etablissement}
                  onChange={(e) => setField('id_etablissement', e.target.value)}
                >
                  <option value="">-- Choisir un établissement --</option>
                  {etablissements.map((et) => {
                    const etabId = et.idEtablissement ?? et.id_etablissement;
                    return (
                      <option key={etabId} value={etabId}>
                        {et.nom}
                      </option>
                    );
                  })}
                </Select>
                {errors.id_etablissement ? <span style={errorTextStyle}>{errors.id_etablissement}</span> : null}
              </Field>

              <Field label="Bâtiment" required>
                <Select
                  value={form.id_batiment}
                  onChange={(e) => setField('id_batiment', e.target.value)}
                  disabled={!form.id_etablissement}
                  style={{ color: !form.id_etablissement ? C.textMuted : undefined }}
                >
                  <option value="">
                    {form.id_etablissement ? '-- Choisir un bâtiment --' : "-- Sélectionner un établissement d'abord --"}
                  </option>
                  {filteredBatiments.map((b) => {
                    const batId = b.idBatiment ?? b.id_batiment;
                    return (
                      <option key={batId} value={batId}>
                        {b.nom}
                      </option>
                    );
                  })}
                </Select>
                {errors.id_batiment ? <span style={errorTextStyle}>{errors.id_batiment}</span> : null}
              </Field>
            </div>

            <Field label="Service" required>
              <Select
                value={form.id_service}
                onChange={(e) => setField('id_service', e.target.value)}
                disabled={!form.id_batiment}
                style={{ color: !form.id_batiment ? C.textMuted : undefined }}
              >
                <option value="">
                  {form.id_batiment ? '-- Choisir un service --' : "-- Sélectionner un bâtiment d'abord --"}
                </option>
                {filteredServices.map((service) => {
                  const svcId = service.id_service ?? service.idService;
                  return (
                    <option key={svcId} value={svcId}>
                      {service.nom_service}
                    </option>
                  );
                })}
              </Select>
              {errors.id_service ? <span style={errorTextStyle}>{errors.id_service}</span> : null}
            </Field>
          </section>

        </div>

        {/* ── Footer ── */}
        <div style={footerStyle}>
          <div style={{ display: 'flex', gap: 10, marginLeft: 'auto' }}>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-bold text-gray-700 shadow-sm transition-all duration-200 hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSubmitting}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 h-10 text-[12px] font-bold text-white shadow-sm transition-all duration-200 hover:bg-blue-700 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const overlayStyle = {
  position: 'fixed',
  inset: 0,
  zIndex: 100,
  background: 'rgba(15, 23, 42, 0.45)',
  display: 'grid',
  placeItems: 'center',
  padding: '1rem',
};

const shellStyle = {
  width: 'min(640px, 100%)',
  maxHeight: '90vh',
  background: C.bgWhite,
  borderRadius: 16,
  border: `1px solid ${C.border}`,
  boxShadow: '0 20px 48px rgba(15, 23, 42, 0.18)',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
};

const headerStyle = {
  position: 'relative',
  padding: '20px 24px 0',
  background: C.bgWhite,
  flexShrink: 0,
};

const headerTitleBlockStyle = {
  paddingBottom: 16,
  borderBottom: `3px solid ${C.accentLine}`,
};

const titleStyle = {
  margin: 0,
  fontSize: '1.125rem',
  fontWeight: 700,
  color: C.accent,
};

const closeBtnStyle = {
  position: 'absolute',
  top: 18,
  right: 20,
  border: 'none',
  background: 'transparent',
  fontSize: '1rem',
  color: C.textMuted,
  cursor: 'pointer',
  lineHeight: 1,
  padding: 4,
};

const bodyStyle = {
  flex: 1,
  overflowY: 'auto',
  padding: '20px 24px',
  display: 'grid',
  gap: 16,
};

const footerStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '16px 24px',
  borderTop: `1px solid ${C.border}`,
  flexShrink: 0,
  background: C.bgWhite,
};

const sectionCardStyle = {
  border: `1px solid ${C.border}`,
  borderRadius: 12,
  background: C.bgWhite,
  padding: '16px 20px',
  display: 'grid',
  gap: 14,
};

const sectionTitleStyle = {
  margin: 0,
  fontSize: '0.9375rem',
  fontWeight: 600,
  color: C.textPrimary,
};

const row2Style = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 16,
};

const fieldWrapStyle = {
  display: 'grid',
  gap: 6,
};

const fieldLabelStyle = {
  fontSize: '0.8125rem',
  fontWeight: 500,
  color: C.textSecondary,
};

const fieldInputStyle = {
  width: '100%',
  height: '2.5rem',
  padding: '0.5rem 0.75rem',
  fontSize: '0.875rem',
  color: C.textPrimary,
  background: C.bgWhite,
  border: `1px solid ${C.border}`,
  borderRadius: 8,
  boxSizing: 'border-box',
  outline: 'none',
  fontFamily: 'inherit',
};

const errorTextStyle = {
  fontSize: '0.75rem',
  color: C.danger,
  fontWeight: 500,
};
