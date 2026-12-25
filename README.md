# Paris Élégance

Carnet privé collaboratif des adresses élégantes et historiques de Paris.

## Fonctionnalités

- Carte OpenStreetMap / Leaflet avec 22 adresses de départ et lieux ajoutés par les membres.
- Filtres catégorie, budget, arrondissement, texte et statut de visite.
- Connexion et inscription par e-mail via Supabase Auth, profil personnel avec pseudo et plusieurs carnets privés sur invitation.
- Ajout manuel de lieux avec position GPS choisie sur la carte, suivi individuel des visites et synchronisation régulière.
- Export/import JSON de lieux ; partage des filtres par URL.
- Aucune clé secrète dans le navigateur : seule la clé **publishable** Supabase est intégrée.

## Démarrage

Ouvrir `index.html` avec un serveur HTTP local, ou activer GitHub Pages (Settings → Pages → Deploy from branch → main / root).

1. Sur la page, créer un compte / se connecter avec son e-mail.
2. Dans « Mes carnets », créer un carnet avec son nom et son pseudo, puis copier le lien privé depuis le panneau propriétaire.
3. Les amis ouvrent le lien, se connectent et choisissent un pseudo.
4. Le propriétaire personnalise le nom, la description et une photo de couverture facultative ; les éditeurs proposent des lieux et des envies communes, les lecteurs consultent et suivent leurs propres visites.

La base Supabase existante `paris-elegance` (région Paris, projet `ytdzcxlbtqhpopnyyjys`) est réutilisée : `rooms`, `room_members`, `custom_places`, `place_visits`, ainsi que les RPC `create_room`, `join_room` et `rotate_invite`. Les accès sont protégés par Row-Level Security.

## Confidentialité

Le code GitHub Pages est public, mais les données de groupe ne sont accessibles qu'aux membres authentifiés. Les jetons d'invitation donnent accès au groupe : ne les publiez pas. Ils sont placés dans le fragment `#` du lien et peuvent être renouvelés par le propriétaire. Les marques de visite sont individuelles. Les données cartographiques sont servies par OpenStreetMap ; les CDN Leaflet / Supabase chargent des ressources externes.

## Limites

- Application statique sans serveur personnalisé : les coordonnées des lieux ajoutés sont choisies manuellement sur la carte.
- Synchronisation par rechargement toutes les 5 secondes quand la session est active.
- L'accès au carnet nécessite une connexion Supabase, et la confirmation d'e-mail peut être requise selon les réglages Auth.
- Vérifier les conditions d'utilisation du fond de carte et du géocodeur avant une utilisation à grande échelle.

## Installation mobile (PWA)

- **iPhone / iPad** : ouvrir le site dans Safari, Partager → Sur l’écran d’accueil → Ajouter (activer « Ouvrir comme app web » si proposé).
- **Android** : ouvrir le site dans Chrome, utiliser « Installer l’app » ou le menu du navigateur → Installer l’application / Ajouter à l’écran d’accueil.
- Aucun APK ni App Store requis. Le site et l’application partagent la même base de données ; une nouvelle connexion peut être nécessaire après installation.
- Le service worker est limité au chemin du site GitHub Pages. Il ne met en cache qu’une page statique de secours hors connexion, jamais les carnets, les réponses Supabase ni les tuiles de carte. L’application principale nécessite une connexion Internet.

## Profil et permissions des carnets

- La page Mon profil permet de modifier le pseudo personnel, de changer le mot de passe et de se déconnecter. Le pseudo choisi lors de l'inscription est conservé dans les métadonnées Auth du compte, exclusivement pour l'affichage.
- Chaque carnet possède un nom, une description, une couverture JPEG optionnelle redimensionnée (640 × 360, 150 000 octets maximum) et une liste de membres. Une personne peut créer plusieurs carnets et basculer entre eux. La photo est stockée avec le carnet et n'est jamais publiée sur un service d'images public.
- **Propriétaire** : personnalise le carnet, génère/renouvelle le lien, change le rôle d'un membre et révoque son accès. **Éditeur** : ajoute les lieux et gère les envies communes. **Lecteur** : consulte et met à jour ses propres visites. Les membres non propriétaires peuvent quitter le carnet.
- Le retrait d'un membre révoque son accès et renouvelle automatiquement le jeton d'invitation. Les contributions déjà partagées sont conservées et les anciennes invitations ne fonctionnent plus. Un membre qui rejoint de nouveau via le nouveau lien garde sa précédente permission.
- Les permissions sont contrôlées en base (RLS et fonctions serveur vérifiant l'identité authentifiée), indépendamment des contrôles de l'interface. Le schéma pe_private n'est pas exposé par le Data API ; les RPC publiques sont des wrappers SECURITY INVOKER. Aucun jeton privé ou photo n'est ajouté au dépôt GitHub.
- Les migrations SQL `supabase/migrations/` correspondent aux extensions déjà appliquées sur le projet existant. Ne pas les rejouer sur une base déjà migrée.
- En cas d'inscription à partir d'une invitation, il peut être nécessaire de rouvrir le lien après confirmation de l'e-mail (notamment si la confirmation s'ouvre dans un autre navigateur).
