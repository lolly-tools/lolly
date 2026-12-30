# Déployer

Fais tourner Lolly sur Kubernetes, un serveur, un compte cloud, YunoHost ou un hébergement statique. L'application sur [lolly.tools](https://lolly.tools/) ne demande aucune configuration. Déploie donc Lolly quand tu veux ta propre adresse, ton propre design system ou un espace de travail partagé.

## Deux choses à héberger

- ![L'outil Design dans la galerie de Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[L'application web Lolly](/info/deployment.html)** Des fichiers statiques sur n'importe quel serveur web. Le travail reste dans le navigateur de chacun.
- ![La page Overview de la console Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** La même application avec un serveur : connexion, projets partagés, bibliothèque de marque, approbations et exports serveur.

## Pars de ce que tu as

::: cards
- <!--i:eti-hexagon--> **[Kubernetes et Rancher](/info/work-platform-deployment.html)** Il te faut un cluster, PostgreSQL et un fournisseur d'identité. Tu obtiens Lolly Work depuis un chart Helm signé.
- <!--i:eti-monitor--> **[Un serveur](/info/work-ready-made-package.html)** Il te faut une machine Linux avec Docker et un domaine. Tu obtiens Lolly Work avec HTTPS et connexion par mot de passe.
- <!--i:eti-layers--> **[AWS ou MulgaDC Spinifex](/info/work-aws-compatible.html)** Il te faut un compte qui peut créer des serveurs. Tu obtiens Lolly Work sur un cluster ou sur une seule machine virtuelle.
- <!--i:eti-globe--> **[UpCloud ou Evroc](/info/work-cloud-deployment.html)** Il te faut un compte et OpenTofu ou Terraform. Tu obtiens un nouveau serveur et un pare-feu, prêts pour Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Il te faut un serveur YunoHost et un domaine entier. Tu obtiens Lolly Work, avec connexion depuis tes comptes YunoHost.
- <!--i:eti-file--> **[Un hébergement statique](/info/deployment.html#build-the-files)** Il te faut un serveur web ou un CDN. Tu obtiens l'application web seule, en ligne ou derrière ton pare-feu.
:::

Pour l'application web seule sur un cluster, utilise le [chart propre à l'application web](/info/build-kubernetes.html). Pour distribuer les applications de bureau et mobiles, commence par [Lolly sur ton appareil](/info/install.html).

## Essayer d'abord Lolly Work

::: cards
- <!--i:eti-eye--> **[La démo publique](/info/start/what-lolly-work-does-today.html#try-the-demo)** Connecte-toi dans ton navigateur comme marketeur ou administrateur d'exemple.
- <!--i:eti-hexagon--> **[Une commande Helm](/info/work-platform-deployment.html#try-it-with-one-command)** La console d'administration sur ton cluster, avec des personnes d'exemple et sans base de données.
- <!--i:eti-cpu--> **[Ton propre ordinateur](/info/work-install.html#1-try-it-on-your-computer)** Une copie locale à partir du code source, avec Node.
:::

## Après l'installation

::: cols
## Configurer l'instance

- [Premiers réglages](/info/work-customer-setup.html)
- [Tous les réglages](/info/work-configuration.html)
- [Authentification unique et SCIM](/info/work-enterprise-identity.html)
- [Exports signés](/info/work-c2pa.html)
- [Services externes accessibles à l'application](/info/connector-origins.html)

## Assurer le service

- [Mises à jour, sauvegardes et reprise](/info/work-operations.html)
- [Métriques et alertes](/info/work-metrics.html)
- [Tableaux de bord d'utilisation](/info/work-telemetry.html)
- [Un CDN en frontal](/info/work-edge-cdn.html)
- [Le journal d'audit](/info/work-audit.html)

## Vérifier et compiler

- [Ce que chaque paquet a passé](/info/work-official-installations.html)
- [Comment les éléments s'articulent](/info/work-deployment.html)
- [Vérifier avant la production](/info/work-production-readiness.html)
- [Compiler les applications toi-même](/info/build-guide.html)
:::
