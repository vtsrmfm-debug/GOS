import React, { useMemo, useState } from 'react';
import { Check, Copy, Eye, FilePlus2, Pencil, Search, Trash2, X } from 'lucide-react';
import { Marche, NavSection, OrdreService, SCHEMA_LIMITS, TypeOrdre } from '../types';
import { formatFrenchDate } from '../lib/numbering';
import { ConfirmModal } from './ConfirmModal';

interface Props {
  ordres: OrdreService[];
  marches: Marche[];
  typesOrdres: TypeOrdre[];
  initialConsultOrdre?: OrdreService | null;
  onClearInitialConsult?: () => void;
  onUpdateOrdre: (
    ordre: OrdreService,
    input: {
      typeCode: string;
      typeLibelle: string;
      dateOrdre: string;
      observation: string;
    },
  ) => Promise<void>;
  onDeleteOrdre: (ordre: OrdreService) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function HistoriqueOrdresView({
  ordres,
  marches,
  typesOrdres,
  initialConsultOrdre = null,
  onClearInitialConsult,
  onUpdateOrdre,
  onDeleteOrdre,
  onNavigate,
}: Props) {
  const [quickSearch, setQuickSearch] = useState('');
  const [filterMarcheId, setFilterMarcheId] = useState('');
  const [filterTypeCode, setFilterTypeCode] = useState('');
  const [filterAnnee, setFilterAnnee] = useState('');
  const [filterDateDebut, setFilterDateDebut] = useState('');
  const [filterDateFin, setFilterDateFin] = useState('');

  const [consultOrdre, setConsultOrdre] = useState<OrdreService | null>(initialConsultOrdre);
  const [editOrdre, setEditOrdre] = useState<OrdreService | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrdreService | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Formulaire modification
  const [editTypeCode, setEditTypeCode] = useState('');
  const [editCustomLibelle, setEditCustomLibelle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editObservation, setEditObservation] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const availableYears = useMemo(
    () => Array.from(new Set(ordres.map((o) => o.annee))).sort((a, b) => b - a),
    [ordres],
  );

  const uniqueTypeCodes = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of typesOrdres) map.set(t.code, t.libelle);
    for (const o of ordres) if (!map.has(o.typeCode)) map.set(o.typeCode, o.typeLibelle);
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [typesOrdres, ordres]);

  const filtered = useMemo(() => {
    return ordres.filter((o) => {
      if (quickSearch.trim()) {
        const q = quickSearch.trim().toLowerCase();
        const match =
          o.numeroComplet.toLowerCase().includes(q) ||
          o.marcheNumero.toLowerCase().includes(q) ||
          o.marcheIntitule.toLowerCase().includes(q) ||
          o.typeLibelle.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filterMarcheId && o.marcheId !== filterMarcheId) return false;
      if (filterTypeCode && o.typeCode !== filterTypeCode) return false;
      if (filterAnnee && String(o.annee) !== filterAnnee) return false;
      if (filterDateDebut && o.dateOrdre < filterDateDebut) return false;
      if (filterDateFin && o.dateOrdre > filterDateFin) return false;
      return true;
    });
  }, [ordres, quickSearch, filterMarcheId, filterTypeCode, filterAnnee, filterDateDebut, filterDateFin]);

  const hasFilters = Boolean(
    quickSearch || filterMarcheId || filterTypeCode || filterAnnee || filterDateDebut || filterDateFin,
  );

  const openEdit = (o: OrdreService) => {
    setEditOrdre(o);
    setEditTypeCode(o.typeCode);
    setEditCustomLibelle(o.typeCode === 'AUTRE' ? o.typeLibelle : '');
    setEditDate(o.dateOrdre);
    setEditObservation(o.observation || '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOrdre) return;
    setEditError(null);

    const matchedType = typesOrdres.find((t) => t.code === editTypeCode);
    const resolvedLibelle =
      editTypeCode === 'AUTRE'
        ? editCustomLibelle.trim()
        : matchedType?.libelle ?? editOrdre.typeLibelle;

    if (editTypeCode === 'AUTRE' && resolvedLibelle.length < SCHEMA_LIMITS.ordreTypeLibelleMin) {
      setEditError("Veuillez préciser le type d'ordre personnalisé.");
      return;
    }

    setBusy(true);
    try {
      await onUpdateOrdre(editOrdre, {
        typeCode: editTypeCode,
        typeLibelle: resolvedLibelle,
        dateOrdre: editDate,
        observation: editObservation,
      });
      setEditOrdre(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erreur lors de la modification.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await onDeleteOrdre(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (id: string, num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
  };

  const closeConsult = () => {
    setConsultOrdre(null);
    onClearInitialConsult?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            Historique des ordres
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {filtered.length} ordre(s) affiché(s) sur {ordres.length} enregistré(s)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('nouvel-ordre')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          Créer un ordre
        </button>
      </div>

      {/* Recherche rapide & Filtres */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Recherche rapide par numéro complet d'ordre (ex : D/1/15/2026)..."
            className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={filterMarcheId}
            onChange={(e) => setFilterMarcheId(e.target.value)}
            aria-label="Filtrer par marché"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            <option value="">Tous les marchés</option>
            {marches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.numero} — {m.intitule}
              </option>
            ))}
          </select>

          <select
            value={filterTypeCode}
            onChange={(e) => setFilterTypeCode(e.target.value)}
            aria-label="Filtrer par type d'ordre"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            <option value="">Tous les types</option>
            {uniqueTypeCodes.map(([code, libelle]) => (
              <option key={code} value={code}>
                {code} — {libelle}
              </option>
            ))}
          </select>

          <select
            value={filterAnnee}
            onChange={(e) => setFilterAnnee(e.target.value)}
            aria-label="Filtrer par année"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            <option value="">Toutes les années</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filterDateDebut}
            onChange={(e) => setFilterDateDebut(e.target.value)}
            aria-label="Date de début"
            title="Date de début"
            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />

          <input
            type="date"
            value={filterDateFin}
            onChange={(e) => setFilterDateFin(e.target.value)}
            aria-label="Date de fin"
            title="Date de fin"
            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setQuickSearch('');
                setFilterMarcheId('');
                setFilterTypeCode('');
                setFilterAnnee('');
                setFilterDateDebut('');
                setFilterDateFin('');
              }}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Effacer tous les filtres
            </button>
          </div>
        )}
      </div>

      {/* Tableau */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {ordres.length === 0
                ? 'Aucun ordre de service enregistré pour le moment'
                : 'Aucun ordre ne correspond à vos critères de recherche'}
            </p>
            {ordres.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('nouvel-ordre')}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
              >
                Créer le premier ordre
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="px-5 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                    Numéro complet
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                    N° marché
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600">
                    Intitulé du marché
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                    Type d'ordre
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 text-right whitespace-nowrap">
                    Date
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-600 text-right whitespace-nowrap">
                    Année
                  </th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-600 text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                          {o.numeroComplet}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(o.id, o.numeroComplet)}
                          title="Copier le numéro"
                          aria-label={`Copier ${o.numeroComplet}`}
                          className="text-slate-400 hover:text-slate-700 transition-colors"
                        >
                          {copiedId === o.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {o.marcheNumero}
                    </td>
                    <td
                      className="px-4 py-3 text-sm text-slate-800 max-w-[240px] truncate"
                      title={o.marcheIntitule}
                    >
                      {o.marcheIntitule}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span className="font-mono font-medium text-slate-900">{o.typeCode}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-slate-600">{o.typeLibelle}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 text-right whitespace-nowrap tabular-nums">
                      {formatFrenchDate(o.dateOrdre)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 text-right tabular-nums">
                      {o.annee}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConsultOrdre(o)}
                          title="Consulter"
                          aria-label={`Consulter ${o.numeroComplet}`}
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(o)}
                          title="Modifier"
                          aria-label={`Modifier ${o.numeroComplet}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(o)}
                          title="Supprimer"
                          aria-label={`Supprimer ${o.numeroComplet}`}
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
      {consultOrdre && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Ordre de service</p>
                <h2 className="font-mono text-xl font-semibold text-blue-700 tabular-nums">
                  {consultOrdre.numeroComplet}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeConsult}
                aria-label="Fermer"
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">N° de séquence</p>
                  <p className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                    {consultOrdre.numeroSequence}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Année d'exercice</p>
                  <p className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                    {consultOrdre.annee}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Marché associé</p>
                <p className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                  {consultOrdre.marcheNumero}
                </p>
                <p className="text-slate-700 mt-0.5">{consultOrdre.marcheIntitule}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">Type d'ordre</p>
                  <p className="text-slate-900 mt-0.5">
                    <span className="font-mono font-medium">{consultOrdre.typeCode}</span>
                    <span className="text-slate-400 mx-1">·</span>
                    {consultOrdre.typeLibelle}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Date de l'ordre</p>
                  <p className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                    {formatFrenchDate(consultOrdre.dateOrdre)}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Observation</p>
                <p className="text-slate-700 mt-0.5 whitespace-pre-wrap">
                  {consultOrdre.observation || 'Aucune observation renseignée.'}
                </p>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeConsult}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Modifier */}
      {editOrdre && (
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
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Modifier l'ordre de service
                </h2>
                <p className="font-mono text-xs text-blue-700 mt-0.5 tabular-nums">
                  {editOrdre.numeroComplet} (numéro immuable)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditOrdre(null)}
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
              <label className="block text-sm font-medium text-slate-900 mb-1">Type d'ordre</label>
              <select
                value={editTypeCode}
                onChange={(e) => setEditTypeCode(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {uniqueTypeCodes.map(([code, libelle]) => (
                  <option key={code} value={code}>
                    {code} — {libelle}
                  </option>
                ))}
              </select>
            </div>

            {editTypeCode === 'AUTRE' && (
              <div>
                <label className="block text-sm font-medium text-slate-900 mb-1">
                  Libellé personnalisé
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.ordreTypeLibelleMax}
                  value={editCustomLibelle}
                  onChange={(e) => setEditCustomLibelle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">
                Date de l'ordre (exercice {editOrdre.annee})
              </label>
              <input
                type="date"
                required
                min={`${editOrdre.annee}-01-01`}
                max={`${editOrdre.annee}-12-31`}
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">Observation</label>
              <textarea
                rows={3}
                maxLength={SCHEMA_LIMITS.ordreObservationMax}
                value={editObservation}
                onChange={(e) => setEditObservation(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg resize-none"
              />
            </div>

            <div className="pt-3 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditOrdre(null)}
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

      {/* Confirmation suppression */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Supprimer cet ordre de service ?"
        description={`L'ordre ${deleteTarget?.numeroComplet} sera définitivement supprimé. Conformément aux règles d'intégrité, les autres ordres ne seront pas renumérotés et ce numéro ne sera jamais réutilisé.`}
        confirmLabel="Supprimer définitivement"
        variant="danger"
        busy={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
