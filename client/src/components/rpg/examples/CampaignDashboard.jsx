/**
 * CampaignDashboard — Ejemplo completo de dashboard de campaña
 * Demuestra el uso de todos los componentes RPG en un escenario real
 *
 * Uso en una página:
 *   <CampaignDashboard campaign={campaignData} />
 */

import {
  RPGPage,
  RPGSection,
  RPGPanel,
  RPGBadge,
  RPGGrid,
  RPGSlot,
  RPGListItem,
  RPGDivider
} from '../index';

export function CampaignDashboard({ campaign = {} }) {
  const {
    name = 'Campaña Sin Título',
    subtitle = 'Aventura épica en el reino de Faerûn',
    level = 1,
    sessions = 0,
    description = 'Una campaña llena de misterios...'
  } = campaign;

  const mockCharacters = [
    { id: 1, name: 'Thorak Martillofilos', class: 'Guerrero', level: 5 },
    { id: 2, name: 'Elara la Sabia', class: 'Maga', level: 4 },
    { id: 3, name: 'Rogar Sombras', class: 'Pícaro', level: 5 }
  ];

  const mockMissions = [
    { id: 1, title: 'Rescatar a los aldeanos', difficulty: 'Moderado' },
    { id: 2, title: 'Encontrar el artefacto perdido', difficulty: 'Peligroso' },
    { id: 3, title: 'Negociar con los duendes', difficulty: 'Leve' }
  ];

  const mockSharedItems = [
    { icon: '⚔️', count: 2, name: 'Espadas mágicas' },
    { icon: '📜', count: 7, name: 'Pergaminos arcanos' },
    { icon: '💎', count: 1, name: 'Cristal del poder' },
    { icon: '🧪', count: 12, name: 'Pociones de cura' }
  ];

  return (
    <RPGPage title={name} subtitle={subtitle}>
      {/* ─── Panel principal de información ─── */}
      <RPGPanel variant="wood">
        <RPGPanel.Title>📖 Información de la Campaña</RPGPanel.Title>
        <p style={{ marginBottom: '1rem' }}>{description}</p>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <strong>Nivel:</strong> {level}
          </div>
          <div>
            <strong>Sesiones:</strong> {sessions}
          </div>
          <div>
            <RPGBadge variant="success">Activa</RPGBadge>
          </div>
        </div>
      </RPGPanel>

      <RPGDivider />

      {/* ─── Personajes ─── */}
      <RPGSection title="⚔️ Personajes">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {mockCharacters.map((char) => (
            <RPGListItem
              key={char.id}
              icon="🎭"
              title={char.name}
              description={`${char.class} · Nivel ${char.level}`}
            />
          ))}
        </div>
      </RPGSection>

      <RPGDivider />

      {/* ─── Misiones ─── */}
      <RPGSection title="🗺️ Misiones Activas">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {mockMissions.map((mission) => (
            <RPGListItem
              key={mission.id}
              icon="📍"
              title={mission.title}
              description={
                <span>
                  Dificultad:{' '}
                  <RPGBadge
                    variant={
                      mission.difficulty === 'Peligroso'
                        ? 'danger'
                        : mission.difficulty === 'Moderado'
                          ? 'magic'
                          : 'success'
                    }
                  >
                    {mission.difficulty}
                  </RPGBadge>
                </span>
              }
            />
          ))}
        </div>
      </RPGSection>

      <RPGDivider />

      {/* ─── Inventario Compartido ─── */}
      <RPGSection title="💰 Inventario Compartido">
        <p style={{ marginBottom: '1rem', color: 'var(--ink-faded)', fontSize: '0.95rem' }}>
          Objetos mágicos y recursos del grupo
        </p>
        <RPGGrid>
          {mockSharedItems.map((item, idx) => (
            <RPGSlot
              key={idx}
              icon={item.icon}
              count={item.count}
              title={item.name}
            />
          ))}
        </RPGGrid>
      </RPGSection>

      <RPGDivider />

      {/* ─── Estadísticas ─── */}
      <RPGPanel variant="magic">
        <RPGPanel.Title>📊 Estadísticas de la Campaña</RPGPanel.Title>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '1rem'
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--gold)' }}>
              {mockCharacters.length}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
              Personajes
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--gold)' }}>
              {mockMissions.length}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
              Misiones Activas
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--gold)' }}>
              {mockSharedItems.reduce((sum, item) => sum + item.count, 0)}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-faded)' }}>
              Objetos Totales
            </div>
          </div>
        </div>
      </RPGPanel>
    </RPGPage>
  );
}

CampaignDashboard.displayName = 'CampaignDashboard';
