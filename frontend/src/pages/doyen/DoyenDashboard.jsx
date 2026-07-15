import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import { getDemandes } from '../../api/requests';

const T = {
  blue:      '#0C447C',
  lightBlue: '#1a7abf',
  green:     '#16a34a',
  orange:    '#f97316',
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

function getField(d, snake, camel) {
  return d[camel] !== undefined ? d[camel] : d[snake];
}

export default function DoyenDashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const prenom = user?.nom_complet ?? user?.nomComplet ?? 'Doyen';

  const { data, isLoading } = useQuery({
    queryKey: ['demandes', 'list'],
    queryFn: getDemandes,
    staleTime: 30000,
  });

  const rows = data?.data?.results ?? data?.data ?? [];

  const signalees = rows.filter((d) => {
    const envoye = getField(d, 'envoye_au_doyen', 'envoyeAuDoyen');
    const dec    = getField(d, 'doyen_decision', 'doyenDecision');
    const statut = d.statut;
    return envoye && !dec && ACTIVE.includes(statut);
  }).length;

  const activesSansAvis = rows.filter((d) => {
    const envoye = getField(d, 'envoye_au_doyen', 'envoyeAuDoyen');
    const dec    = getField(d, 'doyen_decision', 'doyenDecision');
    const statut = d.statut;
    return !envoye && !dec && ACTIVE.includes(statut);
  }).length;

  const avisDejaEmis = rows.filter((d) => {
    const dec = getField(d, 'doyen_decision', 'doyenDecision');
    return Boolean(dec);
  }).length;

  const val = (n) => (isLoading ? '…' : n);

  return (
    <div style={{ display: 'grid', gap: 24 }}>

      {/* Welcome */}
      <div style={{ background: T.bgWhite, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: '28px 32px' }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: T.blue }}>
          Bonjour, {prenom}
        </h2>
        <p style={{ margin: '6px 0 0', fontSize: 14, color: T.textMuted }}>
          Doyen · Vue d'ensemble
        </p>
      </div>

      {/* Three stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <StatCard
          label="Demandes signalées"
          value={val(signalees)}
          color={T.orange}
          sub="Transmises par le gestionnaire · en attente de votre avis"
          urgent
        />
        <StatCard
          label="Demandes actives sans avis"
          value={val(activesSansAvis)}
          color={T.lightBlue}
          sub="Actives · non signalées · aucun avis soumis"
        />
        <StatCard
          label="Avis soumis"
          value={val(avisDejaEmis)}
          color={T.green}
          sub="Avis émis par vous sur ces demandes"
        />
      </div>

      {/* CTA */}
      <div style={{ display: 'flex', gap: 12 }}>
        <button
          type="button"
          onClick={() => navigate('/doyen/demandes?tab=signalees')}
          style={{
            padding: '10px 24px', borderRadius: T.radiusSm, border: 'none',
            background: T.orange, color: '#fff', fontSize: 14, fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Voir les demandes signalées →
        </button>
        <button
          type="button"
          onClick={() => navigate('/doyen/demandes?tab=toutes')}
          style={{
            padding: '10px 24px', borderRadius: T.radiusSm,
            border: `1px solid ${T.border}`, background: T.bgWhite,
            color: T.textMid, fontSize: 14, fontWeight: 600, cursor: 'pointer',
          }}
        >
          Toutes les demandes
        </button>
      </div>
    </div>
  );
}

function StatCard({ label, value, color, sub, urgent }) {
  return (
    <div style={{
      background: T.bgWhite,
      border: `1px solid ${urgent ? color + '44' : T.border}`,
      borderLeft: urgent ? `4px solid ${color}` : `1px solid ${T.border}`,
      borderRadius: T.radius,
      padding: '20px 24px',
    }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: T.textMuted, marginBottom: 10 }}>{label}</div>
      <div style={{ fontSize: 38, fontWeight: 700, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 12, color: T.textMuted, marginTop: 8, lineHeight: 1.4 }}>{sub}</div>
    </div>
  );
}
