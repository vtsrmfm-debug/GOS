import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Eye,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Compteur,
  Marche,
  NavSection,
  OrdreService,
  SCHEMA_LIMITS,
  StatutMarche,
  TypeMarche,
} from '../types';
import { formatFrenchDate } from '../lib/numbering';
import { ConfirmModal } from './ConfirmModal';

interface Props {
  marches: Marche[];
  ordres: OrdreService[];
  compteurs: Compteur[];
  onUpdateMarche: (
    marche: Marche,
    input: {
      numero: string;
      intitule: string;
      titulaire: string;
      typeMarche: TypeMarche;
      delaiExecution: string;
    },
  ) => Promise<void>;
  onChangeStatut: (marche: Marche, statut: StatutMarche) => Promise<void>;
  onDeleteMarche: (marche: Marche) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function HistoriqueMarchesView({
  marches,
  ordres,
  compteurs,
  onUpdateMarche,
  onChangeStatut,
  onDeleteMarche,
  onNavigate,
}: Props) {
  const [filterNumero, setFilterNumero] = useState('');
  const [filterTitulaire, setFilterTitulaire] = useState('');
  const [filterAnnee, setFilterAnnee] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatut, setFilterStatut] = useState<'Tous' | StatutMarche>('Tous');

  const [consultMarche, setConsultMarche] = useState<Marche | null>(null);
  const [editMarche, setEditMarche] = useState<Marche | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Marche | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Marche | null>(null);
  const [busy, setBusy] = useState(false);

  // Formulaire modification
  const [editNumero, setEditNumero] = useState('');
  const [editIntitule, setEditIntitule] = useState('');
  const [editTitulaire, setEditTitulaire] = useState('');
  const [editType, setEditType] = useState<TypeMarche>('Simple');
  const [editDelai, setEditDelai] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(marches.map((m) => m.annee))).sort((a, b) => b - a);
    return years;
  }, [marches]);

  const filtered = useMemo(() => {
    return marches.filter((m) => {
      if (filterNumero.trim()) {
        const q = filterNumero.trim().toLowerCase();
        if (!m.numero.toLowerCase().includes(q) && !m.intitule.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filterTitulaire.trim()) {
        if (!m.titulaire.toLowerCase().includes(filterTitulaire.trim().toLowerCase())) {
          return false;
        }
      }
      if (filterAnnee && String(m.annee) !== filterAnnee) return false;
      if (filterType && m.typeMarche !== filterType) return false;
      if (filterStatut !== 'Tous' && m.statut !== filterStatut) return false;
      return true;
    });
  }, [marches, filterNumero, filterTitulaire, filterAnnee, filterType, filterStatut]);

  const openEdit = (m: Marche) => {
    setEditMarche(m);
    setEditNumero(m.numero);
    setEditIntitule(m.intitule);
    setEditTitulaire(m.titulaire);
    setEditType(m.typeMarche);
    setEditDelai(m.delaiExecution);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMarche) return;
    setEditError(null);
    setBusy(true);
    try {
      await onUpdateMarche(editMarche, {
        numero: editNumero,
        intitule: editIntitule,
        titulaire: editTitulaire,
        typeMarche: editType,
        delaiExecution: editDelai,
      });
      setEditMarche(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erreur lors de la modification.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setBusy(true);
    try {
      const next: StatutMarche = archiveTarget.statut === 'Actif' ? 'Archive' : 'Actif';
      await onChangeStatut(archiveTarget, next);
      setArchiveTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await onDeleteMarche(deleteTarget);
      if (consultMarche?.id === deleteTarget.id) setConsultMarche(null);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const hasFilters = Boolean(
    filterNumero || filterTitulaire || filterAnnee || filterType || filterStatut !== 'Tous',
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            Historique des marchés
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {filtered.length} marché(s) affiché(s) sur {marches.length} enregistré(s)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('nouveau-marche')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          Enregistrer un marché
        </button>
      </div>

      {/* Filtres */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterNumero}
              onChange={(e) => setFilterNumero(e.target.value)}
              placeholder="N° de marché ou intitulé..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <input
            type="text"
            value={filterTitulaire}
            onChange={(e) => setFilterTitulaire(e.target.value)}
            placeholder="Filtrer par titulaire..."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />

          <select
            value={filterAnnee}
            onChange={(e) => setFilterAnnee(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            <option value="">Toutes les années</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            <option value="">Tous les types</option>
            <option value="Simple">Simple</option>
            <option value="Cadre">Cadre</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Tous', 'Actif', 'Archive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatut(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterStatut === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'Archive' ? 'Archivés' : st === 'Actif' ? 'Actifs' : 'Tous'}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setFilterNumero('');
                setFilterTitulaire('');
                setFilterAnnee('');
                setFilterType('');
                setFilterStatut('Tous');
              }}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Effacer les filtres
            </button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {marches.length === 0
                ? 'Aucun marché enregistré pour le moment'
                : 'Aucun marché ne correspond à vos filtres'}
            </p>
            {marches.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('nouveau-marche')}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
              >
                Enregistrer le premier marché
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="px-5 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">N° marché</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600">Intitulé</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600">Titulaire</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">Type</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">Délai</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 text-right whitespace-nowrap">Année</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 text-right whitespace-nowrap">Ordres</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">Statut</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-600 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3 font-mono text-sm font-medium text-slate-900 whitespace-nowrap tabular-nums">
                      {m.numero}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800 max-w-[260px] truncate" title={m.intitule}>
                      {m.intitule}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 max-w-[180px] truncate" title={m.titulaire}>
                      {m.titulaire}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {m.typeMarche}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {m.delaiExecution}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 text-right tabular-nums">
                      {m.annee}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm font-medium text-slate-900 text-right tabular-nums">
                      {m.nombreOrdres}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                      <span className={m.statut === 'Actif' ? 'text-emerald-700' : 'text-amber-700'}>
                        {m.statut === 'Actif' ? 'Actif' : 'Archivé'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConsultMarche(m)}
                          title="Consulter"
                          aria-label={`Consulter le marché ${m.numero}`}
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          title="Modifier"
                          aria-label={`Modifier le marché ${m.numero}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(m)}
                          title={m.statut === 'Actif' ? 'Archiver' : 'Réactiver'}
                          aria-label={
                            m.statut === 'Actif'
                              ? `Archiver le marché ${m.numero}`
                              : `Réactiver le marché ${m.numero}`
                          }
                          className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-md transition-colors"
                        >
                          {m.statut === 'Actif' ? (
                            <Archive className="w-4 h-4" />
                          ) : (
                            <ArchiveRestore className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(m)}
                          title="Supprimer"
                          aria-label={`Supprimer le marché ${m.numero}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Consulter */}
      {consultMarche && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Fiche marché</p>
                <h2 className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {consultMarche.numero}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setConsultMarche(null)}
                aria-label="Fermer"
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-500">Intitulé</p>
                  <p className="font-medium text-slate-900 mt-0.5">{consultMarche.intitule}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Titulaire</p>
                  <p className="text-slate-900 mt-0.5">{consultMarche.titulaire}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Type / Délai</p>
                  <p className="text-slate-900 mt-0.5">
                    {consultMarche.typeMarche} · {consultMarche.delaiExecution}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Année / Statut</p>
                  <p className="text-slate-900 mt-0.5">
                    <span className="font-mono tabular-nums">{consultMarche.annee}</span> ·{' '}
                    <span className={consultMarche.statut === 'Actif' ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                      {consultMarche.statut === 'Actif' ? 'Actif' : 'Archivé'}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Ordres enregistrés</p>
                  <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {consultMarche.nombreOrdres}
                  </p>
                </div>
              </div>

              {/* Compteurs par année */}
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Compteurs de numérotation par année
                </h3>
                {compteurs.filter((c) => c.marcheId === consultMarche.id).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Aucun ordre généré pour ce marché à ce jour.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {compteurs
                      .filter((c) => c.marcheId === consultMarche.id)
                      .map((c) => (
                        <div key={c.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            Exercice {c.annee}
                          </span>
                          <span className="text-slate-600 tabular-nums">
                            Dernier N° attribué :{' '}
                            <strong className="font-mono text-slate-900">{c.dernierNumero}</strong>
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Ordres associés */}
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Ordres de service rattachés
                </h3>
                {ordres.filter((o) => o.marcheId === consultMarche.id).length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun ordre de service rattaché.</p>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 font-medium text-slate-600">Numéro</th>
                          <th className="px-3 py-2 font-medium text-slate-600">Type</th>
                          <th className="px-3 py-2 font-medium text-slate-600 text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ordres
                          .filter((o) => o.marcheId === consultMarche.id)
                          .map((o) => (
                            <tr key={o.id}>
                              <td className="px-3 py-2 font-mono font-medium text-blue-700 tabular-nums">
                                {o.numeroComplet}
                              </td>
                              <td className="px-3 py-2 text-slate-700">
                                {o.typeCode} · {o.typeLibelle}
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-600 text-right tabular-nums">
                                {formatFrenchDate(o.dateOrdre)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setConsultMarche(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Modifier */}
      {editMarche && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Modifier le marché
              </h2>
              <button
                type="button"
                onClick={() => setEditMarche(null)}
                aria-label="Fermer"
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                {editError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">N° du marché</label>
              <input
                type="text"
                required
                disabled={editMarche.nombreOrdres > 0}
                maxLength={SCHEMA_LIMITS.marcheNumeroMax}
                value={editNumero}
                onChange={(e) => setEditNumero(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
              />
              {editMarche.nombreOrdres > 0 && (
                <p className="text-xs text-slate-500 mt-1">
                  Verrouillé car des ordres de service sont déjà numérotés avec cette référence.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">Intitulé</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.marcheIntituleMax}
                value={editIntitule}
                onChange={(e) => setEditIntitule(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">Titulaire</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.marcheTitulaireMax}
                value={editTitulaire}
                onChange={(e) => setEditTitulaire(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-900 mb-1">Type</label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as TypeMarche)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Simple">Simple</option>
                  <option value="Cadre">Cadre</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-900 mb-1">Délai</label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.marcheDelaiMax}
                  value={editDelai}
                  onChange={(e) => setEditDelai(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditMarche(null)}
                disabled={busy}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                {busy ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation archivage */}
      <ConfirmModal
        open={Boolean(archiveTarget)}
        title={
          archiveTarget?.statut === 'Actif' ? 'Archiver ce marché ?' : 'Réactiver ce marché ?'
        }
        description={
          archiveTarget?.statut === 'Actif'
            ? `Le marché ${archiveTarget?.numero} sera marqué comme archivé. Tous ses ordres de service et compteurs historiques restent intégralement conservés.`
            : `Le marché ${archiveTarget?.numero} redeviendra actif et apparaîtra de nouveau en priorité lors de la création d'ordres.`
        }
        confirmLabel={archiveTarget?.statut === 'Actif' ? 'Archiver' : 'Réactiver'}
        variant="primary"
        busy={busy}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />

      {/* Confirmation suppression */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Supprimer ce marché ?"
        description={
          deleteTarget && deleteTarget.nombreOrdres > 0
            ? `Le marché ${deleteTarget.numero} et ses ${deleteTarget.nombreOrdres} ordre(s) de service associé(s) seront définitivement supprimés. Les compteurs de séquence restent conservés afin d'éviter toute réutilisation de numéros déjà attribués.`
            : `Le marché ${deleteTarget?.numero} sera définitivement supprimé de la base de données.`
        }
        confirmLabel="Supprimer définitivement"
        variant="danger"
        busy={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
