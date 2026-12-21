import {
  FilePlus2,
  FolderKanban,
  FolderPlus,
  LayoutDashboard,
  ListOrdered,
  Settings,
  X,
} from 'lucide-react';
import { NavSection } from '../types';

interface Props {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  nomOrganisme: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  marchesCount: number;
  ordresCount: number;
  currentYear: number;
}

export function Sidebar({
  activeSection,
  onSelect,
  nomOrganisme,
  mobileOpen,
  onCloseMobile,
  marchesCount,
  ordresCount,
  currentYear,
}: Props) {
  const handleNav = (section: NavSection) => {
    onSelect(section);
    onCloseMobile();
  };

  const navItemClass = (section: NavSection) =>
    `w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
      activeSection === section
        ? 'bg-blue-700 text-white'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 select-none">
      {/* Identité */}
      <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center shrink-0">
              <ListOrdered className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-base font-semibold tracking-tight text-white truncate">
              Registre OS
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2 truncate" title={nomOrganisme}>
            {nomOrganisme}
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu"
          className="lg:hidden text-slate-400 hover:text-white p-1.5 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Navigation principale">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className={navItemClass('dashboard')}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="truncate">Tableau de bord</span>
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">
            Opérations
          </p>
          <button
            type="button"
            onClick={() => handleNav('nouveau-marche')}
            className={navItemClass('nouveau-marche')}
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span className="truncate">Enregistrement d'un marché</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('nouvel-ordre')}
            className={navItemClass('nouvel-ordre')}
          >
            <FilePlus2 className="w-4 h-4 shrink-0" />
            <span className="truncate">Création d'un ordre</span>
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">
            Historique
          </p>
          <button
            type="button"
            onClick={() => handleNav('historique-marches')}
            className={navItemClass('historique-marches')}
          >
            <FolderKanban className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">Historique des marchés</span>
            <span
              className={`font-mono text-xs tabular-nums ${
                activeSection === 'historique-marches' ? 'text-blue-100' : 'text-slate-400'
              }`}
            >
              {marchesCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('historique-ordres')}
            className={navItemClass('historique-ordres')}
          >
            <ListOrdered className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">Historique des ordres</span>
            <span
              className={`font-mono text-xs tabular-nums ${
                activeSection === 'historique-ordres' ? 'text-blue-100' : 'text-slate-400'
              }`}
            >
              {ordresCount}
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">
            Configuration
          </p>
          <button
            type="button"
            onClick={() => handleNav('parametres')}
            className={navItemClass('parametres')}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="truncate">Paramètres</span>
          </button>
        </div>
      </nav>

      {/* Pied sobre */}
      <div className="border-t border-slate-800 px-5 py-4 text-xs text-slate-400 flex items-center justify-between">
        <span>Exercice en cours</span>
        <span className="font-mono font-medium text-slate-200 tabular-nums">
          {currentYear}
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* Bureau */}
      <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0 border-r border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
