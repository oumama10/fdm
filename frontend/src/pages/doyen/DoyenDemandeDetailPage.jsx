import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getDemandeById, soumettreDecisionDoyen } from '../../api/requests';

const T = {
  blue:      '#0C447C',
  lightBlue: '#1a7abf',
  green:     '#16a34a',
  red:       '#dc2626',
  orange:    '#f97316',
  amber:     '#f59e0b',
  textDark:  '#0f172a',
  textMid:   '#374151',
  textMuted: '#64748b',
  border:    '#e2e8f0',
  bgWhite:   '#ffffff',
  bgSubtle:  '#f8fafc',
  radius:    12,
  radiusSm:  8,
};

const ACTIVE = ['en_cours', 'en_instance'];

const STATUT_BADGE = {
  en_cours:    { bg: '#dbeafe', color: '#1e3a8a', border: '#93c5fd', label: 'En cours' },
  traite:      { bg: '#bbf7d0', color: '#14532d', border: '#86efac', label: 'Traité' },
  en_instance: { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa', label: 'En instance' },
  refuse:      { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'Refusé' },
};
const URGENCE_BADGE = {
  normal: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', label: 'Normal' },
  moyen:  { bg: '#fef3c7', color: '#92400e', border: '#fcd34d', label: 'Moyen' },
  urgent: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'Urgent' },
};

function g(d, snake, camel) {
  return d[camel] !== undefined ? d[camel] : d[snake];
}

function Chip({ map, value }) {
  const s = map[value] || { bg: '#f1f5f9', color: '#6b7280', border: '#e5e7eb', label: value };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '5px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>
      {s.label}
    </span>
  );
}

function InfoField({ label, value }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 12, fontWeight: 500, color: T.textMuted }}>{label}</span>
      <div style={{
        height: 40, padding: '0 12px', display: 'flex', alignItems: 'center',
        border: `1px solid ${T.border}`, borderRadius: T.radiusSm,
        fontSize: 14, color: T.textDark, background: T.bgWhite,
      }}>
        {value || '—'}
      </div>
    </div>
  );
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function DecisionDisplay({ dec }) {
  const isApp = dec.decision === 'approuve';
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 12,
        padding: '12px 18px', borderRadius: T.radiusSm,
        background: isApp ? '#f0fdf4' : '#fef2f2',
        border: `1px solid ${isApp ? '#86efac' : '#fca5a5'}`,
      }}>
        <span style={{ fontSize: 22 }}>{isApp ? '✅' : '❌'}</span>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: isApp ? '#14532d' : '#991b1b' }}>
            {isApp ? 'Approuvé' : 'Rejeté'}
          </div>
          <div style={{ fontSize: 12, color: T.textMuted, marginTop: 2 }}>
            {fmtDate(g(dec, 'date_decision', 'dateDecision'))}
            {(dec.nomDoyen ?? dec.nom_doyen) && ` · par ${dec.nomDoyen ?? dec.nom_doyen}`}
          </div>
        </div>
      </div>
      {dec.commentaire && (
        <div style={{
          padding: '12px 16px', borderRadius: T.radiusSm,
          border: `1px solid ${T.border}`, background: T.bgSubtle,
          fontSize: 14, color: T.textDark, whiteSpace: 'pre-wrap', lineHeight: '1.6',
        }}>
          {dec.commentaire}
        </div>
      )}
    </div>
  );
}

function DecisionForm({ onSubmit, isPending, error, initialDecision = 'approuve', initialComment = '', submitLabel = 'Soumettre mon avis' }) {
  const [decision,    setDecision]    = useState(initialDecision);
  const [commentaire, setCommentaire] = useState(initialComment);

  const disabled = !commentaire.trim() || isPending;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Decision toggle */}
      <div style={{ display: 'flex', gap: 10 }}>
        {[
          { value: 'approuve', label: '✓ Approuver', activeColor: T.green, activeBg: '#f0fdf4', activeBorder: '#86efac' },
          { value: 'rejete',   label: '✗ Rejeter',   activeColor: T.red,   activeBg: '#fef2f2', activeBorder: '#fca5a5' },
        ].map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setDecision(opt.value)}
            style={{
              padding: '9px 22px', borderRadius: T.radiusSm, fontSize: 14, fontWeight: 600,
              cursor: 'pointer',
              border: `2px solid ${decision === opt.value ? opt.activeBorder : T.border}`,
              background: decision === opt.value ? opt.activeBg : T.bgWhite,
              color: decision === opt.value ? opt.activeColor : T.textMuted,
              transition: 'all 0.15s',
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Comment */}
      <div>
        <label style={{ fontSize: 13, fontWeight: 500, color: T.textMuted, display: 'block', marginBottom: 6 }}>
          Commentaire <span style={{ color: T.red }}>*</span>
        </label>
        <textarea
          value={commentaire}
          onChange={(e) => setCommentaire(e.target.value)}
          rows={4}
          placeholder="Motivez votre avis…"
          style={{
            width: '100%', boxSizing: 'border-box',
            padding: '10px 14px',
            border: `1px solid ${T.border}`, borderRadius: T.radiusSm,
            fontSize: 14, color: T.textDark, resize: 'vertical',
            outline: 'none', fontFamily: 'inherit', lineHeight: '1.5',
          }}
        />
      </div>

      {error && <p style={{ margin: 0, fontSize: 13, color: T.red }}>{error}</p>}

      <button
        type="button"
        disabled={disabled}
        onClick={() => onSubmit({ decision, commentaire: commentaire.trim() })}
        style={{
          alignSelf: 'flex-start',
          padding: '10px 26px', borderRadius: T.radiusSm, border: 'none',
          background: decision === 'approuve' ? T.green : T.red,
          color: '#fff', fontSize: 14, fontWeight: 600,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.5 : 1,
        }}
      >
        {isPending ? 'Soumission…' : submitLabel}
      </button>
    </div>
  );
}

export default function DoyenDemandeDetailPage() {
  const { id }      = useParams();
  const queryClient = useQueryClient();
  const [editMode,    setEditMode]    = useState(false);
  const [submitError, setSubmitError] = useState('');

  const { data: resp, isLoading } = useQuery({
    queryKey: ['demandes', 'detail', id],
    queryFn:  () => getDemandeById(id),
    staleTime: 30000,
  });
  const demande = resp?.data;

  const mutation = useMutation({
    mutationFn: (payload) => soumettreDecisionDoyen(id, payload),
    onSuccess: () => {
      setSubmitError('');
      setEditMode(false);
      queryClient.invalidateQueries({ queryKey: ['demandes', 'detail', id] });
      queryClient.invalidateQueries({ queryKey: ['demandes', 'list'] });
    },
    onError: (err) => {
      setSubmitError(err?.response?.data?.detail || 'Erreur lors de la soumission.');
    },
  });

  if (isLoading) {
    return <div style={{ padding: 32, color: T.textMuted, fontSize: 14 }}>Chargement…</div>;
  }
  if (!demande) {
    return <div style={{ padding: 32, color: T.red, fontSize: 14 }}>Demande introuvable.</div>;
  }

  const envoye  = g(demande, 'envoye_au_doyen', 'envoyeAuDoyen') ?? false;
  const doyenDec = g(demande, 'doyen_decision', 'doyenDecision') ?? null;
  const isActive = ACTIVE.includes(demande.statut);
  const numero   = demande.numero ?? `DEM-${String(g(demande, 'id_demande', 'idDemande')).padStart(4, '0')}`;
  const chefNom  = demande.chefDemandeur?.nomComplet ?? demande.chef_demandeur?.nom_complet ?? '—';
  const chefEmail = demande.chefDemandeur?.email ?? demande.chef_demandeur?.email ?? '—';
  const svcNom   = demande.service?.nomService ?? demande.service?.nom_service ?? '—';
  const etabNom  = demande.service?.etablissementNom ?? demande.service?.etablissement_nom ?? '—';
  const batNom   = demande.service?.batimentNom ?? demande.service?.batiment_nom ?? '—';

  return (
    <div style={{ display: 'grid', gap: 16, paddingBottom: 40 }}>

      {/* SECTION 1 — Header */}
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: T.blue }}>
              Détails de la Demande
            </h1>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.lightBlue, marginTop: 4, display: 'block' }}>
              # {numero}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <Chip map={STATUT_BADGE}  value={demande.statut} />
            <Chip map={URGENCE_BADGE} value={demande.urgence} />
          </div>
        </div>
        <div style={{ height: 3, background: T.lightBlue, borderRadius: 2, margin: '0 -24px' }} />
      </div>

      {/* Signalée banner */}
      {envoye && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '14px 20px', borderRadius: T.radiusSm,
          background: '#fff7ed', border: '1px solid #fed7aa',
        }}>
          <span style={{ fontSize: 22 }}>⚠️</span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#c2410c' }}>
              Cette demande a été transmise par le gestionnaire pour votre avis
            </div>
            <div style={{ fontSize: 12, color: '#9a3412', marginTop: 2 }}>
              Veuillez soumettre votre avis dans la section ci-dessous.
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2 — Informations du demandeur */}
      <div style={card}>
        <h3 style={sectionTitle}>Informations du demandeur</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 14 }}>
          <InfoField label="Nom complet"   value={chefNom} />
          <InfoField label="Email"         value={chefEmail} />
          <InfoField label="Établissement" value={etabNom} />
          <InfoField label="Bâtiment"      value={batNom} />
          <InfoField label="Service"       value={svcNom} />
          <InfoField label="Date de demande" value={fmtDate(g(demande, 'date_demande', 'dateDemande'))} />
        </div>
      </div>

      {/* SECTION 3 — Articles demandés */}
      <div style={card}>
        <h3 style={sectionTitle}>Articles demandés</h3>
        <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
          {(demande.lignes || []).map((ligne, i) => {
            const qd  = ligne.quantiteDemandee ?? ligne.quantite_demandee ?? 0;
            const des = ligne.ressource?.designation ?? '—';
            const ref = ligne.ressource?.reference ?? `ART-${String(ligne.idRessource ?? ligne.id_ressource).padStart(3, '0')}`;
            return (
              <div key={i} style={{
                padding: '12px 16px', borderRadius: T.radiusSm,
                border: `1px solid ${T.border}`, background: T.bgSubtle,
              }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: T.textDark }}>{des}</div>
                <div style={{ fontSize: 12, color: T.textMuted, marginTop: 4 }}>
                  Réf : {ref} &nbsp;·&nbsp; Quantité demandée : <strong>{qd}</strong>
                </div>
              </div>
            );
          })}
          {(!demande.lignes || demande.lignes.length === 0) && (
            <div style={{ fontSize: 13, color: T.textMuted }}>Aucun article.</div>
          )}
        </div>
      </div>

      {/* SECTION 4 — Justification */}
      {(demande.justification) && (
        <div style={card}>
          <h3 style={sectionTitle}>Justification / Commentaires</h3>
          <div style={{
            marginTop: 14, padding: '10px 14px',
            border: `1px solid ${T.border}`, borderRadius: T.radiusSm,
            minHeight: 72, fontSize: 14, color: T.textDark,
            background: T.bgSubtle, whiteSpace: 'pre-wrap', lineHeight: '1.6',
          }}>
            {demande.justification}
          </div>
        </div>
      )}

      {/* SECTION 5 — Avis du Doyen */}
      <div style={card}>
        <h3 style={sectionTitle}>Votre avis</h3>
        <div style={{ marginTop: 16 }}>

          {/* CASE A — Demand closed */}
          {!isActive && (
            <div>
              <div style={{
                padding: '12px 16px', borderRadius: T.radiusSm,
                background: '#f8fafc', border: `1px solid ${T.border}`,
                fontSize: 14, color: T.textMuted, marginBottom: doyenDec ? 16 : 0,
              }}>
                🔒 Cette demande est clôturée. Aucun avis possible.
              </div>
              {doyenDec && <DecisionDisplay dec={doyenDec} />}
            </div>
          )}

          {/* CASE B — Active + existing decision */}
          {isActive && doyenDec && !editMode && (
            <div style={{ display: 'grid', gap: 14 }}>
              <DecisionDisplay dec={doyenDec} />
              <button
                type="button"
                onClick={() => { setEditMode(true); setSubmitError(''); }}
                style={{
                  alignSelf: 'flex-start',
                  padding: '8px 20px', borderRadius: T.radiusSm,
                  border: `1px solid ${T.border}`, background: T.bgWhite,
                  color: T.textMid, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                ✏️ Modifier mon avis
              </button>
            </div>
          )}

          {/* CASE B — Edit form */}
          {isActive && doyenDec && editMode && (
            <div style={{ display: 'grid', gap: 14 }}>
              <DecisionForm
                onSubmit={(payload) => mutation.mutate(payload)}
                isPending={mutation.isPending}
                error={submitError}
                initialDecision={doyenDec.decision}
                initialComment={doyenDec.commentaire}
                submitLabel="Mettre à jour"
              />
              <button
                type="button"
                onClick={() => { setEditMode(false); setSubmitError(''); }}
                style={{
                  alignSelf: 'flex-start',
                  padding: '8px 20px', borderRadius: T.radiusSm,
                  border: `1px solid ${T.border}`, background: T.bgWhite,
                  color: T.textMuted, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Annuler
              </button>
            </div>
          )}

          {/* CASE C — Active + no decision yet */}
          {isActive && !doyenDec && (
            <DecisionForm
              onSubmit={(payload) => mutation.mutate(payload)}
              isPending={mutation.isPending}
              error={submitError}
              submitLabel="Soumettre mon avis"
            />
          )}
        </div>
      </div>
    </div>
  );
}

const card         = { background: T.bgWhite, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: '20px 24px' };
const sectionTitle = { margin: 0, fontSize: 15, fontWeight: 600, color: T.textDark };
