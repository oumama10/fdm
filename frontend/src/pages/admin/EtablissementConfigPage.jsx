import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Landmark, UploadCloud, Save } from 'lucide-react';

import { updateEtablissementConfig } from '../../api/users';
import { useEtablissementConfig, ETABLISSEMENT_CONFIG_QUERY_KEY } from '../../hooks/useEtablissementConfig';
import { resolveMediaUrl } from '../../lib/utils';
import defaultLogo from '../../assets/logos_usmba_fmpdf.png';

export default function EtablissementConfigPage() {
  const queryClient = useQueryClient();
  const { data: config, isLoading } = useEtablissementConfig();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({ nom: '', nombreFonctionnaires: 0 });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (config) {
      setForm({
        nom: config.nom ?? '',
        nombreFonctionnaires: config.nombreFonctionnaires ?? 0,
      });
    }
  }, [config]);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  }

  function handleLogoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  const updateM = useMutation({
    mutationFn: updateEtablissementConfig,
    onSuccess: (res) => {
      queryClient.setQueryData(ETABLISSEMENT_CONFIG_QUERY_KEY, res.data);
      setSuccessMsg('Informations enregistrées avec succès.');
      setLogoFile(null);
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      setLogoPreview(null);
      setTimeout(() => setSuccessMsg(''), 3000);
    },
  });

  async function handleSubmit(e) {
    e.preventDefault();
    setSuccessMsg('');

    const nextErrors = {};
    if (!form.nom.trim()) nextErrors.nom = "Le nom de l'établissement est requis.";
    if (form.nombreFonctionnaires === '' || Number(form.nombreFonctionnaires) < 0) {
      nextErrors.nombreFonctionnaires = 'Veuillez saisir un nombre valide.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const formData = new FormData();
    formData.append('nom', form.nom.trim());
    formData.append('nombreFonctionnaires', String(form.nombreFonctionnaires));
    if (logoFile) formData.append('logo', logoFile);

    try {
      await updateM.mutateAsync(formData);
    } catch (err) {
      const d = err?.response?.data;
      if (d && typeof d === 'object') {
        const mapped = {};
        Object.entries(d).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setErrors(mapped);
      } else {
        setErrors({ global: "Erreur lors de l'enregistrement." });
      }
    }
  }

  if (isLoading) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>
        Chargement des informations...
      </div>
    );
  }

  const displayedLogo = logoPreview || resolveMediaUrl(config?.logo) || defaultLogo;

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Landmark size={24} /> Informations d'Établissement
      </h1>

      <form onSubmit={handleSubmit} style={{ border: '1px solid #e5e7eb', borderRadius: 12, background: '#fff', padding: 24, display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 12,
              border: '1px solid #e5e7eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              flexShrink: 0,
              background: '#f9fafb',
            }}
          >
            <img src={displayedLogo} alt="Logo actuel" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <button type="button" style={secBtn} onClick={() => fileInputRef.current?.click()}>
              <UploadCloud size={14} style={{ marginRight: 6 }} /> Changer le logo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoChange}
              style={{ display: 'none' }}
            />
            {errors.logo ? <div style={errStyle}>{errors.logo}</div> : null}
          </div>
        </div>

        <label style={labelStyle}>
          Nom de l'établissement
          <input
            style={inputStyle}
            value={form.nom}
            onChange={(e) => setField('nom', e.target.value)}
            placeholder="Ex: GestStock FMP"
          />
          {errors.nom ? <span style={errStyle}>{errors.nom}</span> : null}
        </label>

        <label style={labelStyle}>
          Nombre de fonctionnaires
          <input
            type="number"
            min={0}
            style={inputStyle}
            value={form.nombreFonctionnaires}
            onChange={(e) => setField('nombreFonctionnaires', e.target.value)}
          />
          {errors.nombreFonctionnaires ? <span style={errStyle}>{errors.nombreFonctionnaires}</span> : null}
        </label>

        {errors.global ? <div style={errStyle}>{errors.global}</div> : null}
        {successMsg ? <div style={{ color: '#047857', fontSize: 13, fontWeight: 500 }}>{successMsg}</div> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" style={priBtn} disabled={updateM.isPending}>
            <Save size={16} style={{ marginRight: 6 }} />
            {updateM.isPending ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </div>
  );
}

const labelStyle = { display: 'grid', gap: 6, fontSize: 13, color: '#374151', fontWeight: 500 };
const inputStyle = { border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', fontSize: 14, outline: 'none', color: '#111827' };
const errStyle = { color: '#b91c1c', fontSize: 12, fontWeight: 400 };

const priBtn = { border: 'none', borderRadius: 8, padding: '8px 16px', background: '#7C3AED', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center' };
const secBtn = { border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', background: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#374151', display: 'flex', alignItems: 'center' };
