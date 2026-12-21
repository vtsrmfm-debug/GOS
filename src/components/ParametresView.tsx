import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BackupPayload,
  Compteur,
  DEFAULT_FORMAT_NUMEROTATION,
  Marche,
  OrdreService,
  Parametres,
  SCHEMA_LIMITS,
  TypeOrdre,
} from '../types';
import { formatOrdreNumero } from '../lib/numbering';
import {
  buildBackupPayload,
  downloadJsonBackup,
  exportToExcel,
  exportToPdf,
} from '../lib/exportService';
import { ConfirmModal } from './ConfirmModal';

type SettingsTab = 'generaux' | 'types' | 'sauvegarde' | 'donnees';

interface Props {
  parametres: Parametres;
  typesOrdres: TypeOrdre[];
  marches: Marche[];
  ordres: OrdreService[];
  compteurs: Compteur[];
  currentYear: number;
  onSaveParametres: (input: {
    nomOrganisme: string;
    formatNumerotation: string;
    remiseAZeroAnnuelle: boolean;
  }) => Promise<void>;
  onAddTypeOrdre: (input: { code: string; libelle: string }) => Promise<void>;
  onUpdateTypeOrdre: (
    typeOrdre: TypeOrdre,
    input: { code: string; libelle: string; actif: boolean },
  ) => Promise<void>;
  onDeleteTypeOrdre: (typeOrdre: TypeOrdre) => Promise<void>;
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function ParametresView({
  parametres,
  typesOrdres,
  marches,
  ordres,
  compteurs,
  currentYear,
  onSaveParametres,
  onAddTypeOrdre,
  onUpdateTypeOrdre,
  onDeleteTypeOrdre,
  onRestoreBackup,
  onNotify,
}: Props) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('generaux');

  // A. Paramètres généraux
  const [nomOrganisme, setNomOrganisme] = useState(parametres.nomOrganisme);
  const [formatNumerotation, setFormatNumerotation] = useState(parametres.formatNumerotation);
  const [remiseAZeroAnnuelle, setRemiseAZeroAnnuelle] = useState(parametres.remiseAZeroAnnuelle);
  const [savingGeneral, setSavingGeneral] = useState(false);

  // B. Types d'ordres
  const [newCode, setNewCode] = useState('');
  const [newLibelle, setNewLibelle] = useState('');
  const [addingType, setAddingType] = useState(false);
  const [editingType, setEditingType] = useState<TypeOrdre | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editLibelle, setEditLibelle] = useState('');
  const [deleteTypeTarget, setDeleteTypeTarget] = useState<TypeOrdre | null>(null);
  const [busyType, setBusyType] = useState(false);

  // C. Sauvegarde et restauration
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [restoring, setRestoring] = useState(false);

  // D. Filtre compteurs
  const [counterYearFilter, setCounterYearFilter] = useState('');
  const availableCounterYears = useMemo(
    () => Array.from(new Set(compteurs.map((c) => c.annee))).sort((a, b) => b - a),
    [compteurs],
  );
  const filteredCounters = useMemo(
    () =>
      compteurs.filter((c) => !counterYearFilter || String(c.annee) === counterYearFilter),
    [compteurs, counterYearFilter],
  );

  const previewExample = useMemo(
    () => formatOrdreNumero(formatNumerotation || DEFAULT_FORMAT_NUMEROTATION, 1, '15', currentYear),
    [formatNumerotation, currentYear],
  );

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGeneral(true);
    try {
      await onSaveParametres({
        nomOrganisme,
        formatNumerotation,
        remiseAZeroAnnuelle,
      });
    } catch (err) {
      onNotify(
        'error',
        'Erreur de sauvegarde',
        err instanceof Error ? err.message : 'Vérifiez vos paramètres.',
      );
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newLibelle.trim()) return;
    setAddingType(true);
    try {
      await onAddTypeOrdre({ code: newCode, libelle: newLibelle });
      setNewCode('');
      setNewLibelle('');
    } catch (err) {
      onNotify(
        'error',
        "Impossible d'ajouter le type",
        err instanceof Error ? err.message : 'Veuillez vérifier les champs saisis.',
      );
    } finally {
      setAddingType(false);
    }
  };

  const handleSaveEditType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingType) return;
    setBusyType(true);
    try {
      await onUpdateTypeOrdre(editingType, {
        code: editCode,
        libelle: editLibelle,
        actif: editingType.actif,
      });
      setEditingType(null);
    } catch (err) {
      onNotify(
        'error',
        'Erreur de modification',
        err instanceof Error ? err.message : 'Impossible de modifier ce type.',
      );
    } finally {
      setBusyType(false);
    }
  };

  const handleToggleTypeActif = async (t: TypeOrdre) => {
    try {
      await onUpdateTypeOrdre(t, { code: t.code, libelle: t.libelle, actif: !t.actif });
    } catch (err) {
      onNotify(
        'error',
        'Erreur',
        err instanceof Error ? err.message : 'Impossible de modifier ce statut.',
      );
    }
  };

  const handleConfirmDeleteType = async () => {
    if (!deleteTypeTarget) return;
    setBusyType(true);
    try {
      await onDeleteTypeOrdre(deleteTypeTarget);
      setDeleteTypeTarget(null);
    } catch (err) {
      onNotify(
        'error',
        'Suppression impossible',
        err instanceof Error ? err.message : 'Erreur lors de la suppression.',
      );
    } finally {
      setBusyType(false);
    }
  };

  const handleBackupJson = () => {
    const payload = buildBackupPayload(parametres, typesOrdres, marches, compteurs, ordres);
    downloadJsonBackup(payload);
    onNotify('success', 'Sauvegarde JSON téléchargée', `${marches.length} marché(s) et ${ordres.length} ordre(s) exportés.`);
  };

  const handleExportExcel = () => {
    exportToExcel(marches, ordres, compteurs);
    onNotify('success', 'Export Excel généré', 'Le fichier .xlsx a été téléchargé.');
  };

  const handleExportPdf = () => {
    exportToPdf(parametres, marches, ordres);
    onNotify('success', 'Export PDF généré', 'Le rapport administratif .pdf a été téléchargé.');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || !Array.isArray(parsed.marches) || !Array.isArray(parsed.ordresService)) {
        throw new Error('Structure de sauvegarde non reconnue.');
      }
      setPendingBackup(parsed);
    } catch (err) {
      onNotify(
        'error',
        'Fichier de sauvegarde invalide',
        err instanceof Error ? err.message : 'Sélectionnez un fichier JSON exporté depuis Registre OS.',
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setRestoring(true);
    try {
      await onRestoreBackup(pendingBackup);
      setPendingBackup(null);
    } finally {
      setRestoring(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'generaux', label: 'Paramètres généraux' },
    { id: 'types', label: "Types d'ordres" },
    { id: 'sauvegarde', label: 'Sauvegarde et export' },
    { id: 'donnees', label: 'Gestion des données' },
  ];

  const yearsSummary = useMemo(() => {
    const map = new Map<number, { annee: number; marches: number; ordres: number }>();
    for (const m of marches) {
      const row = map.get(m.annee) ?? { annee: m.annee, marches: 0, ordres: 0 };
      row.marches += 1;
      map.set(m.annee, row);
    }
    for (const o of ordres) {
      const row = map.get(o.annee) ?? { annee: o.annee, marches: 0, ordres: 0 };
      row.ordres += 1;
      map.set(o.annee, row);
    }
    return Array.from(map.values()).sort((a, b) => b.annee - a.annee);
  }, [marches, ordres]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
          Paramètres
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configuration générale, catalogue des catégories, sauvegarde et suivi des compteurs annuels.
        </p>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* A. Paramètres généraux */}
      {activeTab === 'generaux' && (
        <form
          onSubmit={handleSaveGeneral}
          className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div>
            <label
              htmlFor="param-organisme"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Nom de l'organisme ou de la direction
            </label>
            <input
              id="param-organisme"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.nomOrganismeMax}
              value={nomOrganisme}
              onChange={(e) => setNomOrganisme(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1.5">
                Année d'exercice en cours
              </label>
              <input
                type="text"
                readOnly
                value={String(currentYear)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-slate-50 text-slate-700 border border-slate-200 rounded-lg"
              />
              <p className="text-xs text-slate-500 mt-1">Déterminée automatiquement.</p>
            </div>

            <div>
              <label
                htmlFor="param-format"
                className="block text-sm font-medium text-slate-900 mb-1.5"
              >
                Format de numérotation
              </label>
              <input
                id="param-format"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.formatNumerotationMax}
                value={formatNumerotation}
                onChange={(e) => setFormatNumerotation(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
              />
              <p className="text-xs text-slate-500 mt-1">
                Jetons obligatoires : <code className="font-mono">{'{seq}'}</code>,{' '}
                <code className="font-mono">{'{marche}'}</code>,{' '}
                <code className="font-mono">{'{annee}'}</code>
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-slate-600">Aperçu du format (marché 15, ordre 1)</span>
            <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
              {previewExample}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900">Remise à zéro annuelle</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Lorsque cette option est activée, chaque marché repart automatiquement à 1 lors du passage à une nouvelle année (ex. D/1/15/2027), tout en conservant les historiques antérieurs.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={remiseAZeroAnnuelle}
              onClick={() => setRemiseAZeroAnnuelle((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                remiseAZeroAnnuelle ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${
                  remiseAZeroAnnuelle ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              disabled={savingGeneral}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingGeneral ? 'Enregistrement...' : 'Enregistrer les paramètres'}
            </button>
          </div>
        </form>
      )}

      {/* B. Gestion des types d'ordres */}
      {activeTab === 'types' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddType}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Code court
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.ordreTypeCodeMax}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Ex : ORR"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Libellé du type d'ordre
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.ordreTypeLibelleMax}
                value={newLibelle}
                onChange={(e) => setNewLibelle(e.target.value)}
                placeholder="Ex : Ordre de reprise"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={addingType}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {addingType ? 'Ajout...' : 'Ajouter'}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70">
                    <th className="px-5 py-3 text-xs font-medium text-slate-600">Code</th>
                    <th className="px-4 py-3 text-xs font-medium text-slate-600">Libellé</th>
                    <th className="px-4 py-3 text-xs font-medium text-slate-600">Origine</th>
                    <th className="px-4 py-3 text-xs font-medium text-slate-600">État</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-600 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {typesOrdres.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-mono text-sm font-semibold text-slate-900">
                        {t.code}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">{t.libelle}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {t.estSysteme ? 'Standard' : 'Personnalisé'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleTypeActif(t)}
                          className={`text-xs font-medium underline underline-offset-2 ${
                            t.actif ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {t.actif ? 'Actif' : 'Désactivé'}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingType(t);
                              setEditCode(t.code);
                              setEditLibelle(t.libelle);
                            }}
                            title="Modifier"
                            aria-label={`Modifier le type ${t.code}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!t.estSysteme && (
                            <button
                              type="button"
                              onClick={() => setDeleteTypeTarget(t)}
                              title="Supprimer"
                              aria-label={`Supprimer le type ${t.code}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* C. Sauvegarde et export */}
      {activeTab === 'sauvegarde' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Exportation et sauvegarde
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Téléchargez une copie complète de vos données pour archivage ou édition administrative.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleBackupJson}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-blue-700" />
                  Sauvegarder les données (.json)
                </span>
                <span className="text-xs text-slate-500">Complet</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  Exporter au format Excel (.xlsx)
                </span>
                <span className="text-xs text-slate-500">3 onglets</span>
              </button>

              <button
                type="button"
                onClick={handleExportPdf}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-red-700" />
                  Exporter au format PDF (.pdf)
                </span>
                <span className="text-xs text-slate-500">A4 paysage</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Restauration d'une sauvegarde
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Importez un fichier de sauvegarde <code className="font-mono">.json</code> précédemment exporté. Une confirmation explicite vous sera demandée avant toute opération. Les compteurs existants ne régressent jamais et les ordres déjà présents sont ignorés sans créer de doublons.
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <Upload className="w-4 h-4" />
                Sélectionner un fichier de sauvegarde (.json)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* D. Gestion des données et compteurs */}
      {activeTab === 'donnees' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Total marchés</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {marches.length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Total ordres</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {ordres.length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Marchés actifs</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {marches.filter((m) => m.statut === 'Actif').length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Compteurs suivis</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
                {compteurs.length}
              </p>
            </div>
          </div>

          {yearsSummary.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Synthèse par année d'exercice
                </h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/70 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5 text-xs font-medium text-slate-600">Année</th>
                    <th className="px-4 py-2.5 text-xs font-medium text-slate-600 text-right">Marchés</th>
                    <th className="px-5 py-2.5 text-xs font-medium text-slate-600 text-right">Ordres</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearsSummary.map((row) => (
                    <tr key={row.annee}>
                      <td className="px-5 py-2.5 font-mono font-medium text-slate-900 tabular-nums">
                        {row.annee}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700 text-right tabular-nums">
                        {row.marches}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-slate-900 font-medium text-right tabular-nums">
                        {row.ordres}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Compteurs par marché et par année */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Compteurs de numérotation par marché et par année
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Les séquences antérieures sont conservées intégralement et aucun numéro attribué n'est réutilisé.
                </p>
              </div>
              {availableCounterYears.length > 0 && (
                <select
                  value={counterYearFilter}
                  onChange={(e) => setCounterYearFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Toutes les années</option>
                  {availableCounterYears.map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredCounters.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Aucun compteur actif pour le moment. Les compteurs sont créés automatiquement lors de la génération d'ordres de service.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/70 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-2.5 text-xs font-medium text-slate-600">N° marché</th>
                      <th className="px-4 py-2.5 text-xs font-medium text-slate-600 text-right">Année</th>
                      <th className="px-4 py-2.5 text-xs font-medium text-slate-600 text-right">Dernier N° attribué</th>
                      <th className="px-5 py-2.5 text-xs font-medium text-slate-600 text-right">Prochain N° prévu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCounters.map((c) => (
                      <tr key={c.id}>
                        <td className="px-5 py-2.5 font-mono font-medium text-slate-900 tabular-nums">
                          {c.marcheNumero}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-700 text-right tabular-nums">
                          {c.annee}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-900 text-right tabular-nums">
                          {c.dernierNumero}
                        </td>
                        <td className="px-5 py-2.5 font-mono text-blue-700 font-medium text-right tabular-nums">
                          {formatOrdreNumero(
                            parametres.formatNumerotation,
                            c.dernierNumero + 1,
                            c.marcheNumeroBase,
                            c.annee,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal modification type */}
      {editingType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEditType}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Modifier le type d'ordre
              </h2>
              <button
                type="button"
                onClick={() => setEditingType(null)}
                aria-label="Fermer"
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">Code</label>
              <input
                type="text"
                required
                disabled={editingType.estSysteme}
                maxLength={SCHEMA_LIMITS.ordreTypeCodeMax}
                value={editCode}
                onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1">Libellé</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.ordreTypeLibelleMax}
                value={editLibelle}
                onChange={(e) => setEditLibelle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingType(null)}
                disabled={busyType}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busyType}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                {busyType ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation suppression type personnalisé */}
      <ConfirmModal
        open={Boolean(deleteTypeTarget)}
        title="Supprimer ce type d'ordre ?"
        description={`Le type personnalisé « ${deleteTypeTarget?.code} — ${deleteTypeTarget?.libelle} » sera supprimé du catalogue. Les ordres existants portant ce code conservent leur libellé historique.`}
        confirmLabel="Supprimer"
        variant="danger"
        busy={busyType}
        onConfirm={handleConfirmDeleteType}
        onCancel={() => setDeleteTypeTarget(null)}
      />

      {/* Confirmation restauration sauvegarde */}
      <ConfirmModal
        open={Boolean(pendingBackup)}
        title="Confirmer la restauration ?"
        description={`Cette opération va importer ${pendingBackup?.marches.length ?? 0} marché(s), ${pendingBackup?.ordresService.length ?? 0} ordre(s) et ${pendingBackup?.typesOrdres?.length ?? 0} type(s) depuis la sauvegarde sélectionnée. Les enregistrements déjà existants seront préservés sans doublons et les compteurs ne régresseront jamais.`}
        confirmLabel="Restaurer la sauvegarde"
        variant="primary"
        busy={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingBackup(null)}
      />
    </div>
  );
}
