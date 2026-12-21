import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, FilePlus2, FolderPlus } from 'lucide-react';
import { Marche, NavSection, OrdreService, SCHEMA_LIMITS, TypeOrdre } from '../types';
import {
  extractYearFromDateString,
  formatFrenchDate,
  getTodayIsoDate,
} from '../lib/numbering';

interface Props {
  marches: Marche[];
  typesOrdres: TypeOrdre[];
  formatNumerotation: string;
  onCreateOrdre: (input: {
    marcheId: string;
    typeCode: string;
    typeLibelle: string;
    dateOrdre: string;
    observation: string;
  }) => Promise<OrdreService>;
  onNavigate: (section: NavSection) => void;
}

export function OrdreFormView({
  marches,
  typesOrdres,
  formatNumerotation,
  onCreateOrdre,
  onNavigate,
}: Props) {
  const activeTypes = useMemo(() => typesOrdres.filter((t) => t.actif), [typesOrdres]);
  const defaultTypeCode = activeTypes[0]?.code ?? 'OR';

  const [marcheId, setMarcheId] = useState('');
  const [typeCode, setTypeCode] = useState(defaultTypeCode);
  const [customTypeLibelle, setCustomTypeLibelle] = useState('');
  const [dateOrdre, setDateOrdre] = useState(getTodayIsoDate());
  const [observation, setObservation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrdre, setCreatedOrdre] = useState<OrdreService | null>(null);
  const [copied, setCopied] = useState(false);

  const marchesActifs = useMemo(() => marches.filter((m) => m.statut === 'Actif'), [marches]);
  const marchesArchives = useMemo(() => marches.filter((m) => m.statut === 'Archive'), [marches]);
  const selectedMarche = useMemo(() => marches.find((m) => m.id === marcheId) ?? null, [marches, marcheId]);
  const selectedType = useMemo(
    () => activeTypes.find((t) => t.code === typeCode) ?? null,
    [activeTypes, typeCode],
  );
  const orderYear = useMemo(() => extractYearFromDateString(dateOrdre), [dateOrdre]);

  const handleCopyNumero = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleResetForNew = () => {
    setCreatedOrdre(null);
    setMarcheId('');
    setTypeCode(defaultTypeCode);
    setCustomTypeLibelle('');
    setDateOrdre(getTodayIsoDate());
    setObservation('');
    setError(null);
    setCopied(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!marcheId || !selectedMarche) {
      setError('Veuillez sélectionner un marché concerné.');
      return;
    }

    const isAutre = typeCode === 'AUTRE';
    const resolvedLibelle = isAutre
      ? customTypeLibelle.trim()
      : selectedType?.libelle ?? typeCode;

    if (isAutre && resolvedLibelle.length < SCHEMA_LIMITS.ordreTypeLibelleMin) {
      setError("Veuillez préciser librement le type d'ordre personnalisé.");
      return;
    }
    if (!dateOrdre) {
      setError("Veuillez sélectionner la date de l'ordre.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateOrdre({
        marcheId,
        typeCode,
        typeLibelle: resolvedLibelle,
        dateOrdre,
        observation: observation.trim(),
      });
      setCreatedOrdre(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer l'ordre de service.");
    } finally {
      setSubmitting(false);
    }
  };

  // Écran de confirmation après génération transactionnelle
  if (createdOrdre) {
    return (
      <div className="max-w-2xl space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <p className="text-sm font-medium text-emerald-700">
            Ordre de service enregistré avec succès
          </p>

          <p className="mt-4 font-mono text-4xl sm:text-5xl font-semibold text-slate-900 tracking-tight tabular-nums break-all">
            {createdOrdre.numeroComplet}
          </p>

          <button
            type="button"
            onClick={() => void handleCopyNumero(createdOrdre.numeroComplet)}
            className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                Numéro copié
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copier le numéro
              </>
            )}
          </button>

          <div className="mt-8 pt-6 border-t border-slate-200 text-left grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-slate-500">Marché concerné</p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5 font-mono tabular-nums">
                {createdOrdre.marcheNumero}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">{createdOrdre.marcheIntitule}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Type d'ordre</p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">
                <span className="font-mono">{createdOrdre.typeCode}</span>
                <span className="text-slate-400 mx-1.5">·</span>
                <span>{createdOrdre.typeLibelle}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Date de l'ordre</p>
              <p className="text-sm font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatFrenchDate(createdOrdre.dateOrdre)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Année d'exercice</p>
              <p className="text-sm font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {createdOrdre.annee}
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              FERMER
            </button>
            <button
              type="button"
              onClick={handleResetForNew}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4" />
              NOUVEL ORDRE
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
          Création d'un ordre de service
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Le numéro unique est attribué automatiquement par transaction sécurisée uniquement lors de la validation de l'enregistrement.
        </p>
      </div>

      {marches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <FolderPlus className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">
            Aucun marché enregistré
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Un ordre de service doit obligatoirement être rattaché à un marché existant. Enregistrez d'abord un marché.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('nouveau-marche')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
            Enregistrer un marché
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {/* Sélection du marché */}
          <div>
            <label
              htmlFor="ordre-marche"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Marché concerné <span className="text-red-700">*</span>
            </label>
            <select
              id="ordre-marche"
              required
              value={marcheId}
              onChange={(e) => {
                setMarcheId(e.target.value);
                if (error) setError(null);
              }}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            >
              <option value="">Sélectionner un marché...</option>
              {marchesActifs.length > 0 && (
                <optgroup label="Marchés actifs">
                  {marchesActifs.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.numero} — {m.intitule} ({m.annee})
                    </option>
                  ))}
                </optgroup>
              )}
              {marchesArchives.length > 0 && (
                <optgroup label="Marchés archivés">
                  {marchesArchives.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.numero} — {m.intitule} ({m.annee}, archivé)
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Affichage automatique du numéro et de l'intitulé du marché */}
          {selectedMarche && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500">N° du marché</p>
                <p className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {selectedMarche.numero}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Intitulé du marché</p>
                <p className="text-sm font-medium text-slate-900 mt-0.5">
                  {selectedMarche.intitule}
                </p>
              </div>
              <div className="sm:col-span-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Titulaire : <strong className="text-slate-900">{selectedMarche.titulaire}</strong> · Type : {selectedMarche.typeMarche}
                </span>
                <span>
                  Schéma appliqué :{' '}
                  <strong className="font-mono text-slate-900">
                    {formatNumerotation
                      .replaceAll('{seq}', 'N°')
                      .replaceAll('{marche}', selectedMarche.numeroBase)
                      .replaceAll('{annee}', String(orderYear))}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Type d'ordre et Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="ordre-type"
                className="block text-sm font-medium text-slate-900 mb-1.5"
              >
                Type d'ordre <span className="text-red-700">*</span>
              </label>
              <select
                id="ordre-type"
                required
                value={typeCode}
                onChange={(e) => setTypeCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
              >
                {activeTypes.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.code} — {t.libelle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ordre-date"
                className="block text-sm font-medium text-slate-900 mb-1.5"
              >
                Date de l'ordre <span className="text-red-700">*</span>
              </label>
              <input
                id="ordre-date"
                type="date"
                required
                value={dateOrdre}
                onChange={(e) => setDateOrdre(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
              />
              <p className="mt-1 text-xs text-slate-500">
                Année d'exercice retenue automatiquement : <span className="font-mono font-medium text-slate-700">{orderYear}</span>
              </p>
            </div>
          </div>

          {/* Champ libre si AUTRE */}
          {typeCode === 'AUTRE' && (
            <div>
              <label
                htmlFor="ordre-type-custom"
                className="block text-sm font-medium text-slate-900 mb-1.5"
              >
                Préciser le type d'ordre personnalisé <span className="text-red-700">*</span>
              </label>
              <input
                id="ordre-type-custom"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.ordreTypeLibelleMax}
                value={customTypeLibelle}
                onChange={(e) => setCustomTypeLibelle(e.target.value)}
                placeholder="Ex : Ordre de reprise des travaux"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          )}

          {/* Observation optionnelle */}
          <div>
            <label
              htmlFor="ordre-observation"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Observation (facultatif)
            </label>
            <textarea
              id="ordre-observation"
              rows={3}
              maxLength={SCHEMA_LIMITS.ordreObservationMax}
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              placeholder="Référence de courrier, précision de démarrage ou motif d'arrêt..."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 resize-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={submitting || !selectedMarche}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60"
            >
              <FilePlus2 className="w-4 h-4" />
              {submitting ? 'Génération...' : 'ENREGISTRER'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
