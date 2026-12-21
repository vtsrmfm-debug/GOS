# Spécification de Sécurité Firestore — Registre OS

## 1. Invariants de données

1. **Isolation stricte par propriétaire** : Chaque document (`marches`, `compteurs`, `ordres_service`, `parametres`, `types_ordres`) porte un `ownerId` égal à `request.auth.uid`. Aucun utilisateur ne peut lire, lister, créer, modifier ou supprimer les données d'un autre utilisateur.
2. **Email vérifié obligatoire** : Toute opération de lecture ou d'écriture exige `request.auth != null && request.auth.token.email_verified == true`.
3. **Unicité et intégrité référentielle des ordres** : Un `ordre_service` ne peut pas être créé sans un `marcheId` existant appartenant au même propriétaire.
4. **Atomicité du compteur (getAfter)** : La création d'un `ordre_service` doit être accompagnée, dans la même transaction Firestore, de la mise à jour ou création du compteur `compteurs/{marcheId}_{annee}` tel que `dernierNumero == numeroSequence`.
5. **Monotonie des compteurs** : `dernierNumero` ne peut jamais diminuer lors d'une mise à jour, garantissant qu'aucun numéro déjà attribué n'est réutilisé. La suppression d'un compteur est interdite.
6. **Immuabilité des numéros d'ordre** : `numeroSequence`, `numeroComplet`, `marcheId`, `annee`, `ownerId` et `createdAt` sont strictement immuables après création d'un ordre de service.
7. **Protection contre les champs fantômes** : `keys().hasAll(...) && keys().hasOnly(...)` sur création, et `affectedKeys().hasOnly(...)` sur chaque action de mise à jour.
8. **Horodatage serveur** : `createdAt == request.time` à la création et `updatedAt == request.time` à la création et à la mise à jour.

## 2. Les 12 charges utiles hostiles ("Dirty Dozen")

1. **Usurpation d'identité (marches.create)** : `{ "ownerId": "autre_uid", "numero": "15/2026", ... }` → Refusé (`ownerId != request.auth.uid`).
2. **Email non vérifié (marches.create)** : Requête avec `email_verified: false` → Refusé par `isVerifiedUser()`.
3. **Champ fantôme / Shadow field (marches.create)** : Ajout de `{ "isAdmin": true }` → Refusé par `keys().hasOnly(...)`.
4. **Injection de type (ordres_service.update)** : `{ "typeLibelle": 12345 }` → Refusé par `isValidOrdreService(incoming())`.
5. **Ordre orphelin (ordres_service.create)** : `{ "marcheId": "inexistant_123", ... }` → Refusé par `exists(/databases/.../marches/inexistant_123)`.
6. **Désynchronisation du compteur (ordres_service.create)** : Création d'un ordre sans incrémenter `compteurs/{marcheId}_{annee}` dans la même transaction → Refusé par `getAfter(...)`.
7. **Régression de compteur (compteurs.update)** : `{ "dernierNumero": 1 }` alors que l'existant vaut `5` → Refusé (`incoming().dernierNumero >= existing().dernierNumero`).
8. **Altération d'un numéro attribué (ordres_service.update)** : Tentative de modifier `numeroComplet: "D/99/15/2026"` → Refusé par `affectedKeys().hasOnly(['typeCode', 'typeLibelle', 'dateOrdre', 'observation', 'updatedAt'])`.
9. **Suppression de compteur (compteurs.delete)** : Requête `delete` sur `/compteurs/abc_2026` → Refusé (`allow delete: if false`).
10. **Empoisonnement d'ID (marches.create)** : ID de document contenant des caractères spéciaux (`"../hack"`) ou dépassant 128 caractères → Refusé par `isValidId(marcheId)`.
11. **Empoisonnement de taille / Denial of Wallet (ordres_service.create)** : `observation` de 10 000 caractères → Refusé (`data.observation.size() <= 500`).
12. **Falsification d'horodatage (marches.create)** : `createdAt` fixé à une date client arbitraire au lieu de `request.time` → Refusé (`data.createdAt == request.time`).

## 3. Matrice des collections et actions

| Collection | get | list | create | update | delete |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/marches/{marcheId}` | propriétaire | `resource.data.ownerId == uid` | vérifié + schéma + ID valide | action édition / statut / compteur | interdit (archivage uniquement) |
| `/compteurs/{compteurId}` | propriétaire | `resource.data.ownerId == uid` | vérifié + marché existant + schéma | monotone (`>= existing`) | interdit |
| `/ordres_service/{ordreId}` | propriétaire | `resource.data.ownerId == uid` | vérifié + marché existant + `getAfter` compteur | action édition (sans renumérotation) | propriétaire |
| `/parametres/{userId}` | `userId == uid` | interdit | `userId == uid` + schéma | `userId == uid` + schéma | interdit |
| `/parametres/{userId}/types_ordres/{typeId}` | `userId == uid` | `userId == uid` | `userId == uid` + schéma | `userId == uid` + schéma | `userId == uid && !estSysteme` |
