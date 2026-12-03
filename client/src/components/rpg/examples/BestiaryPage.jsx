/**
 * BestiaryPage — Página de bestiario con criaturas y sus stats
 * Demuestra el uso de paneles variados y estructura de información
 */

import {
  RPGPage,
  RPGSection,
  RPGPanel,
  RPGBadge,
  RPGDivider
} from '../index';

export function BestiaryPage({ creatures = [] }) {
  const defaultCreatures = [
    {
      id: 1,
      name: 'Goblin Arquero',
      cr: 1,
      type: 'Humanoide pequeño (Goblin)',
      hp: 7,
      ac: 15,
      threat: 'Leve'
    },
    {
      id: 2,
      name: 'Orco Guerrero',
      cr: 3,
      type: 'Humanoide grande (Orco)',
      hp: 45,
      ac: 13,
      threat: 'Moderado'
    },
    {
      id: 3,
      name: 'Dragón Azul Joven',
      cr: 9,
      type: 'Dragón grande (Dragón)',
      hp: 110,
      ac: 17,
      threat: 'Peligroso'
    },
    {
      id: 4,
      name: 'Esqueleto',
      cr: 1,
      type: 'No-muerto mediano (Esqueleto)',
      hp: 13,
      ac: 15,
      threat: 'Leve'
    },
    {
      id: 5,
      name: 'Lich',
      cr: 21,
      type: 'No-muerto mediano (Lich)',
      hp: 135,
      ac: 17,
      threat: 'Mortal'
    }
  ];

  const entries = creatures.length > 0 ? creatures : defaultCreatures;

  const getThreatColor = (threat) => {
    switch (threat) {
      case 'Leve':
        return 'success';
      case 'Moderado':
        return 'magic';
      case 'Peligroso':
        return 'danger';
      case 'Mortal':
        return 'danger';
      default:
        return 'default';
    }
  };

  const getThreatVariant = (threat) => {
    switch (threat) {
      case 'Leve':
        return 'stone';
      case 'Moderado':
        return 'magic';
      case 'Peligroso':
        return 'danger';
      case 'Mortal':
        return 'danger';
      default:
        return 'default';
    }
  };

  return (
    <RPGPage
      title="🐲 Bestiario"
      subtitle="Compendio de criaturas encontradas en la campaña"
    >
      <RPGPanel variant="stone">
        <RPGPanel.Title>📖 Introducción</RPGPanel.Title>
        <p>
          Este bestiario recopila información sobre todas las criaturas que el grupo
          ha encontrado o investigado. Utiliza esta información para preparar
          encuentros y entender los peligros que acechan.
        </p>
      </RPGPanel>

      <RPGDivider />

      {/* ─── Criaturas ─── */}
      <RPGSection title="🦑 Criaturas Catalogadas">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {entries.map((creature) => (
            <RPGPanel key={creature.id} variant={getThreatVariant(creature.threat)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <div>
                  <h4
                    style={{
                      fontSize: '1.2rem',
                      fontWeight: '700',
                      color: 'var(--ink)',
                      marginBottom: '0.25rem'
                    }}
                  >
                    {creature.name}
                  </h4>
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
                    {creature.type}
                  </p>
                </div>
                <RPGBadge variant={getThreatColor(creature.threat)}>
                  {creature.threat}
                </RPGBadge>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-faded)', marginBottom: '0.3rem' }}>
                    CR (Desafío)
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--gold)' }}>
                    {creature.cr}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-faded)', marginBottom: '0.3rem' }}>
                    Puntos de Vida
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--blood)' }}>
                    {creature.hp}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-faded)', marginBottom: '0.3rem' }}>
                    CA (Clase Armadura)
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--night-blue)' }}>
                    {creature.ac}
                  </div>
                </div>
              </div>
            </RPGPanel>
          ))}
        </div>
      </RPGSection>

      <RPGDivider />

      {/* ─── Estadísticas ─── */}
      <RPGPanel variant="magic">
        <RPGPanel.Title>📊 Estadísticas del Bestiario</RPGPanel.Title>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: '1rem'
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--gold)' }}>
              {entries.length}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
              Criaturas Totales
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--gold)' }}>
              {Math.max(...entries.map(c => c.cr))}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
              CR Máximo
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--gold)' }}>
              {entries.filter(c => c.threat === 'Peligroso' || c.threat === 'Mortal').length}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
              Muy Peligrosas
            </div>
          </div>
        </div>
      </RPGPanel>
    </RPGPage>
  );
}

BestiaryPage.displayName = 'BestiaryPage';
