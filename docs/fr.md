# smartENERGY

Les prix horaires du tarif d'électricité dynamique
[smartCONTROL](https://www.smartenergy.at/smartcontrol) de smartENERGY (Autriche) dans
Gladys : le prix de l'heure en cours, les heures les moins chères du jour, un graphique des
prix d'aujourd'hui et de demain, des déclencheurs de scène pour lancer vos appareils quand
l'électricité est la moins chère, et un contrat d'énergie qui chiffre la consommation de
votre compteur.

Cette intégration n'a aucun lien avec smartENERGY. Elle lit l'API publique des prix de
smartENERGY, testée sur l'API réelle, mais elle a été développée sans contrat smartENERGY :
vos retours sont les bienvenus.

## Présentation

smartENERGY publie, sans compte ni clé, les prix de son tarif smartCONTROL : le **prix
day-ahead EPEX Spot Autriche, heure par heure, TVA de 20 % comprise**. L'intégration ajoute
par défaut les **frais de traitement** smartCONTROL (1,44 ct/kWh TTC) : le prix actuel est
celui que smartENERGY affiche sur son site et facture au kWh. Le prix brut du marché (hors
TVA) de l'heure en cours reste disponible dans sa propre fonctionnalité.

Les prix du lendemain sont publiés dans l'après-midi. Toutes les heures sont affichées à
l'heure de Vienne, et une journée va de minuit à minuit à cette heure-là, quel que soit le
fuseau de votre Gladys.

**smartENERGY ou aWATTar ?** Les deux suivent le même marché EPEX Spot Autriche.
L'intégration aWATTar calcule le tarif aWATTar HOURLY (marché + 1,5 ct HT, puis TVA) ;
celle-ci calcule smartCONTROL (marché + 1,20 ct HT de frais de traitement, puis TVA), à
partir des prix que smartENERGY publie lui-même. Choisissez celle de votre fournisseur.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un accès internet de Gladys vers `apis.smartenergy.at`.
- Rien d'autre : ni compte, ni clé d'API, ni matériel.

## Installation

1. Dans Gladys, ouvrez **Intégrations → Installer depuis GitHub** et saisissez
   `https://github.com/guim31/gladys-smartenergy`.
2. Ouvrez l'intégration, vérifiez les champs, enregistrez.
3. Ouvrez l'onglet **Découverte** et ajoutez l'appareil **smartENERGY smartCONTROL**.
4. Sur un tableau de bord, ajoutez le widget **Prix de l'électricité**.
5. Si vous le souhaitez, créez sur votre compteur électrique un contrat d'énergie
   **smartENERGY smartCONTROL** (voir _Contrat d'énergie_).

## Configuration

| Champ                              | Défaut   | Rôle                                                                     |
| ---------------------------------- | -------- | ------------------------------------------------------------------------ |
| Inclure la TVA                     | Oui      | Prix avec la TVA autrichienne (20 %), comme smartENERGY les affiche      |
| Supplément (ct/kWh, TTC)           | 1,44     | Ajouté à chaque heure. Vide : les frais de traitement smartCONTROL, 1,44 |
| Langue des noms de fonctionnalités | Français | Utilisée à l'ajout de l'appareil : les noms ne changent plus ensuite     |

Les décimales acceptent le point ou la virgule (`1,44`). Une valeur illisible revient à
1,44. Pour voir votre **prix complet au kWh**, ajoutez au supplément vos frais de réseau,
prélèvements et taxes au kWh (TTC).

Le bouton **Relever les prix maintenant** interroge smartENERGY tout de suite et affiche ce
qu'il publie pour aujourd'hui et demain : utile pour vérifier la connexion.

## Formule du prix

Pour chaque heure :

`prix = prix de l'API + supplément` (TTC), divisé par 1,2 quand la TVA est exclue.

- Le prix de l'API est le prix EPEX Spot AT avec 20 % de TVA, vérifié le 8 décembre 2026 à
  9 h : marché 31,106 ct, API 37,327 ct (× 1,2), site de smartENERGY 38,77 ct (+ 1,44 ct de
  frais de traitement).
- Tarif smartCONTROL (décembre 2026) : prix de l'énergie EPEX Spot AT, frais de traitement
  1,20 ct/kWh HT (1,44 TTC), forfait mensuel 2,49 € HT (2,99 € TTC).
- Non compris : le forfait mensuel, les frais de réseau et les prélèvements.

## L'appareil smartENERGY

Un seul appareil, en lecture seule, actualisé par l'intégration elle-même chaque minute (les
prix sont lus chez smartENERGY une fois par heure).

| Fonctionnalité                    | Type     | Valeur                                                                              |
| --------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| Prix actuel (€/kWh)               | Prix     | Prix smartCONTROL de l'heure en cours                                               |
| Prix heure suivante (€/kWh)       | Prix     | Prix de l'heure suivante (après 23 h, une fois demain connu)                        |
| Prix moyen du jour (€/kWh)        | Prix     | Moyenne des heures du jour                                                          |
| Prix min du jour (€/kWh)          | Prix     | Heure la moins chère du jour                                                        |
| Prix max du jour (€/kWh)          | Prix     | Heure la plus chère du jour                                                         |
| Heure la moins chère du jour      | Texte    | Début de l'heure la moins chère, `HH:MM`                                            |
| Heure la plus chère du jour       | Texte    | Début de l'heure la plus chère, `HH:MM`                                             |
| Rang de l'heure (1 = moins chère) | Compteur | Rang de l'heure en cours dans la journée, 1 à 24 (23 ou 25 aux changements d'heure) |
| Prix du marché actuel (€/kWh HT)  | Prix     | Prix EPEX Spot AT de l'heure en cours, sans TVA ni frais                            |

Gladys n'a pas d'unité €/kWh : les prix s'affichent en euros, le nom précise l'unité. Quand
une fonctionnalité est la seule de son type sur l'appareil, le tableau de bord affiche le
libellé générique du type (« Compteur (entier) ») à la place de son nom.

## Widget du tableau de bord

**Prix de l'électricité** indique le prix affiché (avec ou sans TVA), trois tuiles
(maintenant, heure suivante, moyenne du jour), le graphique d'aujourd'hui et de demain avec
l'heure la moins chère et la plus chère de chaque jour et un trait à l'heure actuelle, puis
l'heure la moins chère d'aujourd'hui et de demain, la moyenne de demain et le prix du marché
de l'heure en cours. Tant que les prix de demain ne sont pas publiés, il le dit.

## Contrat d'énergie

L'intégration alimente un calendrier de prix, `smartenergy-smartcontrol` (au quart d'heure,
prix de l'API TTC), et apporte un modèle de contrat, **smartENERGY smartCONTROL**. Sur votre
compteur électrique dans Gladys, créez un contrat à partir de ce modèle : Gladys calcule
alors le coût de votre consommation au prix de chaque heure, plus les frais de traitement
(0,0144 €/kWh par défaut) et le forfait mensuel (2,99 € par défaut), tous deux modifiables.
Les réglages de l'appareil (TVA, supplément) ne s'appliquent pas au contrat : il utilise le
prix TTC du calendrier plus les frais du modèle.

Une heure sans prix connu (intégration arrêtée plusieurs jours) est chiffrée au prix de repli
du contrat (0,30 €/kWh par défaut, TTC, hors frais de traitement).

## Déclencheurs de scène

Trois déclencheurs, dans l'éditeur de scènes sous **smartENERGY**. Ils comparent les prix de
la configuration (prix smartCONTROL, avec ou sans TVA).

### Les heures les moins chères du jour commencent

Se déclenche une fois par jour, au début de la plage d'heures consécutives la moins chère du
jour. Choisissez la durée de la plage : 1 à 6 ou 8 heures (1 heure, c'est l'heure la moins
chère du jour). Variables : prix moyen de la plage, heure de début et de fin.

### Une des heures les moins chères commence

Se déclenche au début de chacune des N heures les moins chères du jour, consécutives ou
non. Choisissez N : 1 à 6, 8, 10 ou 12. Variables : prix de l'heure, son rang, heure de
début et de fin.

### Le prix passe sous un seuil

Se déclenche au début d'une heure dont le prix est sous le seuil quand l'heure précédente ne
l'était pas : une fois par période bon marché. Choisissez le seuil : de 0 ct/kWh (prix
configuré, supplément compris, sous zéro) à 50 ct/kWh par pas de 5. Variables : prix de l'heure, heure de début, et fin de la
période bon marché d'après les prix connus. Contrairement à une condition sur la
fonctionnalité **Prix actuel**, il dit combien de temps dure la période, et il fonctionne
sans l'appareil.

Tous les déclencheurs partent au début de l'heure, avec 10 minutes de retard au plus
(redémarrage de Gladys ou de l'intégration) : une heure commencée depuis plus longtemps ne
déclenche rien.

## Exemples de scènes

- **Lave-vaisselle dans les 3 heures les moins chères** : déclencheur _Les heures les moins
  chères du jour commencent_, 3 heures → allumer la prise du lave-vaisselle.
- **Ballon d'eau chaude sur les 4 heures les moins chères** : déclencheur _Une des heures les
  moins chères commence_, 4 → allumer le ballon ; une seconde scène sur _Rang de l'heure_
  supérieur à 4 → l'éteindre.
- **Soirée bon marché** : déclencheur _Le prix passe sous un seuil_, 20 ct/kWh → lancer la
  borne de recharge et envoyer « Électricité sous 20 ct jusqu'à {end_time} ».

## Actualisation et usage de l'API

smartENERGY n'annonce aucun quota pour son API gratuite. L'intégration reste légère :

- une requête par heure, pour aujourd'hui et demain ensemble ;
- dès 13 h, de nouveau toutes les 15 minutes jusqu'à la publication des prix du lendemain,
  puis de nouveau toutes les heures (environ 60 requêtes par jour au pire) ;
- après un échec, nouvel essai après 5, 10, 20, 40 puis 60 minutes ; les derniers prix connus
  restent utilisés entre-temps (les prix sont connus un jour à l'avance).

Les états ne sont publiés que lorsqu'ils changent, plus un rappel toutes les 6 heures.

## Dépannage

- **« smartENERGY est injoignable »** dans l'écran de configuration : Gladys n'a pas accès à
  internet, ou smartENERGY est en panne. Les derniers prix connus restent utilisés ; appuyez
  sur **Relever les prix maintenant** pour réessayer.
- **« ne publie encore aucun prix pour aujourd'hui »** : smartENERGY a répondu sans prix pour
  la journée, un incident de publication. L'intégration réessaie toutes les 15 minutes.
- **Aucune valeur sur l'appareil** : ajoutez d'abord l'appareil depuis l'onglet Découverte ;
  ses valeurs arrivent aussitôt.
- **Le contrat affiche des prix de repli** : l'intégration était arrêtée quand ces heures ont
  été publiées ; l'API ne sert qu'aujourd'hui et demain, les heures passées ne peuvent plus
  être relues.
- **Logs de debug** : réglez `LOG_LEVEL=debug` sur le conteneur pour voir chaque
  actualisation.

## Limites

- Développée sans contrat smartENERGY : la formule suit ce que smartENERGY publie, pas une
  facture. Comparez avec votre facture et ajustez les champs.
- Prix horaires, comme smartCONTROL les facture. L'API envoie des quarts d'heure (égaux dans
  une même heure aujourd'hui) ; s'ils différaient, l'appareil et les déclencheurs
  utiliseraient leur moyenne horaire, le calendrier d'énergie garde chaque quart d'heure.
- Pas de connexion au compte : ni consommation venant de smartENERGY, ni prix personnels.
- Les déclencheurs ne regardent que la journée en cours : une plage la moins chère ne
  chevauche jamais minuit.
- Le jour du passage à l'heure d'hiver, 02:00 apparaît deux fois dans les heures affichées.
- Une baisse à minuit n'est vue que si l'intégration tournait avant minuit (l'API ne sert
  aucun jour passé).
- Lecture seule : l'intégration ne pilote rien elle-même.
- Les noms des fonctionnalités sont fixés à l'ajout de l'appareil ; changer la langue ensuite
  ne les renomme pas.
