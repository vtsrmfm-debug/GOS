import { useCallback, useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import {
  BackupPayload,
  Compteur,
  DEFAULT_FORMAT_NUMEROTATION,
  DEFAULT_ORGANISME,
  Marche,
  NavSection,
  OrdreService,
  Parametres,
  StatutMarche,
  ToastMessage,
  TypeMarche,
  TypeOrdre,
  WORKSPACE_ID,
} from './types';
import {
  ajouterTypeOrdre,
  changerStatutMarche,
  creerMarche,
  creerOrdreService,
  enregistrerParametres,
  loadWorkspaceData,
  modifierMarche,
  modifierOrdreService,
  modifierTypeOrdre,
  restaurerSauvegarde,
  supprimerMarche,
  supprimerOrdreService,
  supprimerTypeOrdre,
} from './lib/firestoreService';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { MarcheFormView } from './components/MarcheFormView';
import { OrdreFormView } from './components/OrdreFormView';
import { HistoriqueMarchesView } from './components/HistoriqueMarchesView';
import { HistoriqueOrdresView } from './components/HistoriqueOrdresView';
import { ParametresView } from './components/ParametresView';
import { ToastContainer } from './components/ToastContainer';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Tableau de bord',
  'nouveau-marche': "Enregistrement d'un marché",
  'nouvel-ordre': "Création d'un ordre",
  'historique-marches': 'Historique des marchés',
  'historique-ordres': 'Historique des ordres',
  parametres: 'Paramètres',
};

export default function App() {
  const currentYear = new Date().getFullYear();

  const [dataLoading, setDataLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [consultOrdreFromDash, setConsultOrdreFromDash] = useState<OrdreService | null>(null);

  const [marches, setMarches] = useState<Marche[]>([]);
  const [compteurs, setCompteurs] = useState<Compteur[]>([]);
  const [ordres, setOrdres] = useState<OrdreService[]>([]);
  const [typesOrdres, setTypesOrdres] = useState<TypeOrdre[]>([]);
  const [parametres, setParametres] = useState<Parametres>({
    ownerId: WORKSPACE_ID,
    nomOrganisme: DEFAULT_ORGANISME,
    formatNumerotation: DEFAULT_FORMAT_NUMEROTATION,
    remiseAZeroAnnuelle: true,
    updatedAt: null,
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(async () => {
    setDataLoading(true);
    setLoadError(null);
    try {
      const workspace = await loadWorkspaceData(WORKSPACE_ID);
      setMarches(workspace.marches);
      setCompteurs(workspace.compteurs);
      setOrdres(workspace.ordres);
      setParametres(workspace.parametres);
      setTypesOrdres(workspace.typesOrdres);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors du chargement des données.';
      setLoadError(msg);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // --- Handlers métiers ---

  const handleCreateMarche = async (input: {
    numero: string;
    intitule: string;
    titulaire: string;
    typeMarche: TypeMarche;
    delaiExecution: string;
    annee: number;
  }): Promise<Marche> => {
    const created = await creerMarche(WORKSPACE_ID, input);
    setMarches((prev) =>
      [created, ...prev].sort(
        (a, b) => b.annee - a.annee || b.numero.localeCompare(a.numero, 'fr', { numeric: true }),
      ),
    );
    notify('success', `Marché ${created.numero} enregistré`, created.intitule);
    return created;
  };

  const handleUpdateMarche = async (
    marche: Marche,
    input: {
      numero: string;
      intitule: string;
      titulaire: string;
      typeMarche: TypeMarche;
      delaiExecution: string;
    },
  ) => {
    const updated = await modifierMarche(WORKSPACE_ID, marche, input);
    setMarches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    if (updated.intitule !== marche.intitule) {
      setOrdres((prev) =>
        prev.map((o) =>
          o.marcheId === updated.id
            ? {
                ...o,
                marcheNumero: updated.numero,
                marcheNumeroBase: updated.numeroBase,
                marcheIntitule: updated.intitule,
              }
            : o,
        ),
      );
    }
    notify('success', `Marché ${updated.numero} mis à jour`);
  };

  const handleChangeStatutMarche = async (marche: Marche, statut: StatutMarche) => {
    const updated = await changerStatutMarche(marche, statut);
    setMarches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    notify(
      'success',
      statut === 'Archive' ? `Marché ${updated.numero} archivé` : `Marché ${updated.numero} réactivé`,
    );
  };

  const handleDeleteMarche = async (marche: Marche) => {
    const deletedOrders = await supprimerMarche(WORKSPACE_ID, marche);
    setMarches((prev) => prev.filter((m) => m.id !== marche.id));
    if (deletedOrders > 0) {
      setOrdres((prev) => prev.filter((o) => o.marcheId !== marche.id));
    }
    notify(
      'success',
      `Marché ${marche.numero} supprimé`,
      deletedOrders > 0
        ? `${deletedOrders} ordre(s) associé(s) supprimé(s).`
        : 'Aucune renumérotation appliquée aux autres marchés.',
    );
  };

  const handleCreateOrdre = async (input: {
    marcheId: string;
    typeCode: string;
    typeLibelle: string;
    dateOrdre: string;
    observation: string;
  }): Promise<OrdreService> => {
    const created = await creerOrdreService(WORKSPACE_ID, input);
    await refreshData();
    notify(
      'success',
      `Ordre ${created.numeroComplet} généré`,
      `${created.typeCode} — ${created.marcheNumero}`,
    );
    return created;
  };

  const handleUpdateOrdre = async (
    ordre: OrdreService,
    input: {
      typeCode: string;
      typeLibelle: string;
      dateOrdre: string;
      observation: string;
    },
  ) => {
    const updated = await modifierOrdreService(ordre, input);
    setOrdres((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    notify('success', `Ordre ${updated.numeroComplet} mis à jour`);
  };

  const handleDeleteOrdre = async (ordre: OrdreService) => {
    await supprimerOrdreService(ordre);
    setOrdres((prev) => prev.filter((o) => o.id !== ordre.id));
    setMarches((prev) =>
      prev.map((m) =>
        m.id === ordre.marcheId ? { ...m, nombreOrdres: Math.max(0, m.nombreOrdres - 1) } : m,
      ),
    );
    notify(
      'success',
      `Ordre ${ordre.numeroComplet} supprimé`,
      'Aucun autre ordre renuméroté ; numéro définitivement réservé.',
    );
  };

  const handleSaveParametres = async (input: {
    nomOrganisme: string;
    formatNumerotation: string;
    remiseAZeroAnnuelle: boolean;
  }) => {
    const updated = await enregistrerParametres(WORKSPACE_ID, input);
    setParametres(updated);
    notify('success', 'Paramètres généraux enregistrés');
  };

  const handleAddTypeOrdre = async (input: { code: string; libelle: string }) => {
    const maxOrder = typesOrdres.reduce((acc, t) => Math.max(acc, t.ordreAffichage), 10);
    const created = await ajouterTypeOrdre(WORKSPACE_ID, {
      ...input,
      ordreAffichage: Math.min(98, maxOrder + 1),
    });
    setTypesOrdres((prev) =>
      [...prev, created].sort(
        (a, b) => a.ordreAffichage - b.ordreAffichage || a.code.localeCompare(b.code),
      ),
    );
    notify('success', `Type ${created.code} ajouté`);
  };

  const handleUpdateTypeOrdre = async (
    typeOrdre: TypeOrdre,
    input: { code: string; libelle: string; actif: boolean },
  ) => {
    const updated = await modifierTypeOrdre(WORKSPACE_ID, typeOrdre, input);
    setTypesOrdres((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    notify('success', `Type ${updated.code} mis à jour`);
  };

  const handleDeleteTypeOrdre = async (typeOrdre: TypeOrdre) => {
    await supprimerTypeOrdre(WORKSPACE_ID, typeOrdre);
    setTypesOrdres((prev) => prev.filter((t) => t.id !== typeOrdre.id));
    notify('success', `Type ${typeOrdre.code} supprimé`);
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    const summary = await restaurerSauvegarde(WORKSPACE_ID, payload);
    await refreshData();
    notify(
      'success',
      'Sauvegarde restaurée',
      `${summary.marchesRestaures} marché(s) ajouté(s), ${summary.ordresRestaures} ordre(s) restauré(s), ${summary.ordresIgnores} doublon(s) ignoré(s).`,
    );
  };

  const handleConsultOrdreFromDashboard = (ordre: OrdreService) => {
    setConsultOrdreFromDash(ordre);
    setActiveSection('historique-ordres');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeSection={activeSection}
        onSelect={(section) => {
          setConsultOrdreFromDash(null);
          setActiveSection(section);
        }}
        nomOrganisme={parametres.nomOrganisme}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        marchesCount={marches.length}
        ordresCount={ordres.length}
        currentYear={currentYear}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barre mobile compacte (< 15% hauteur) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Ouvrir le menu"
            className="p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-sm font-semibold text-slate-900 truncate">
            {SECTION_TITLES[activeSection]}
          </span>
          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
            {currentYear}
          </span>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-9 max-w-[1440px] w-full mx-auto">
          {loadError ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-xl">
              <h2 className="text-base font-semibold text-red-900">
                Erreur de chargement Firestore
              </h2>
              <p className="text-sm text-red-800 mt-1 break-words">{loadError}</p>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800"
              >
                Réessayer
              </button>
            </div>
          ) : dataLoading && marches.length === 0 && ordres.length === 0 && typesOrdres.length === 0 ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-8 w-56 bg-slate-200 rounded-md" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="h-28 bg-white border border-slate-200 rounded-xl" />
                <div className="h-28 bg-white border border-slate-200 rounded-xl" />
                <div className="h-28 bg-white border border-slate-200 rounded-xl" />
                <div className="h-28 bg-white border border-slate-200 rounded-xl" />
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  marches={marches}
                  ordres={ordres}
                  typesOrdres={typesOrdres}
                  currentYear={currentYear}
                  nomOrganisme={parametres.nomOrganisme}
                  onNavigate={setActiveSection}
                  onConsultOrdre={handleConsultOrdreFromDashboard}
                />
              )}

              {activeSection === 'nouveau-marche' && (
                <MarcheFormView
                  formatNumerotation={parametres.formatNumerotation}
                  currentYear={currentYear}
                  onCreateMarche={handleCreateMarche}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'nouvel-ordre' && (
                <OrdreFormView
                  marches={marches}
                  typesOrdres={typesOrdres}
                  formatNumerotation={parametres.formatNumerotation}
                  onCreateOrdre={handleCreateOrdre}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'historique-marches' && (
                <HistoriqueMarchesView
                  marches={marches}
                  ordres={ordres}
                  compteurs={compteurs}
                  onUpdateMarche={handleUpdateMarche}
                  onChangeStatut={handleChangeStatutMarche}
                  onDeleteMarche={handleDeleteMarche}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'historique-ordres' && (
                <HistoriqueOrdresView
                  ordres={ordres}
                  marches={marches}
                  typesOrdres={typesOrdres}
                  initialConsultOrdre={consultOrdreFromDash}
                  onClearInitialConsult={() => setConsultOrdreFromDash(null)}
                  onUpdateOrdre={handleUpdateOrdre}
                  onDeleteOrdre={handleDeleteOrdre}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'parametres' && (
                <ParametresView
                  parametres={parametres}
                  typesOrdres={typesOrdres}
                  marches={marches}
                  ordres={ordres}
                  compteurs={compteurs}
                  currentYear={currentYear}
                  onSaveParametres={handleSaveParametres}
                  onAddTypeOrdre={handleAddTypeOrdre}
                  onUpdateTypeOrdre={handleUpdateTypeOrdre}
                  onDeleteTypeOrdre={handleDeleteTypeOrdre}
                  onRestoreBackup={handleRestoreBackup}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
