import {
  AlertTriangle,
  Bot,
  CloudSun,
  LayoutDashboard,
  Map,
  Settings,
  Sprout,
  Truck,
} from 'lucide-react';

import type { MissionView } from '../lib/mission-views';

const NAV_ITEMS: Array<{
  id: MissionView;
  label: string;
  icon: typeof LayoutDashboard;
  group?: 'main' | 'ops' | 'footer';
}> = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard, group: 'main' },
  { id: 'mapa', label: 'Mapa del lote', icon: Map, group: 'main' },
  { id: 'flota', label: 'Flota (T.A.T.U.)', icon: Truck, group: 'main' },
  { id: 'hallazgos', label: 'Hallazgos', icon: Sprout, group: 'ops' },
  { id: 'alertas', label: 'Alertas del equipo', icon: AlertTriangle, group: 'ops' },
  { id: 'rovertito', label: 'RoVertito', icon: Bot, group: 'ops' },
  { id: 'clima', label: 'Clima (NASA POWER)', icon: CloudSun, group: 'ops' },
];

interface AppSidebarProps {
  active: MissionView;
  onNavigate: (view: MissionView) => void;
  collapsed?: boolean;
}

export function AppSidebar({ active, onNavigate, collapsed = false }: AppSidebarProps) {
  return (
    <aside
      className={`app-sidebar${collapsed ? ' is-collapsed' : ''}`}
      aria-label="Navegación principal"
    >
      <div className="app-sidebar-brand" title="Agrover">
        <span className="app-sidebar-logo" aria-hidden>
          A
        </span>
        <span className="visually-hidden">Agrover</span>
      </div>

      <nav className="app-sidebar-nav">
        <ul className="app-sidebar-list">
          {NAV_ITEMS.filter((item) => item.group === 'main').map((item) => (
            <li key={item.id}>
              <SidebarButton
                item={item}
                active={active === item.id}
                onClick={() => onNavigate(item.id)}
              />
            </li>
          ))}
        </ul>

        <div className="app-sidebar-divider" role="separator" />

        <ul className="app-sidebar-list">
          {NAV_ITEMS.filter((item) => item.group === 'ops').map((item) => (
            <li key={item.id}>
              <SidebarButton
                item={item}
                active={active === item.id}
                onClick={() => onNavigate(item.id)}
              />
            </li>
          ))}
        </ul>
      </nav>

      <div className="app-sidebar-footer">
        <SidebarButton
          item={{ id: 'config', label: 'Configuración', icon: Settings }}
          active={active === 'config'}
          onClick={() => onNavigate('config')}
        />
      </div>
    </aside>
  );
}

function SidebarButton({
  item,
  active,
  onClick,
}: {
  item: { id: MissionView; label: string; icon: typeof LayoutDashboard };
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      className={`app-sidebar-btn${active ? ' is-active' : ''}`}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      title={item.label}
      data-view={item.id}
      onClick={onClick}
    >
      <Icon aria-hidden className="app-sidebar-icon" />
    </button>
  );
}
