# Spider Dependency Graph

Une extension VSCode pour visualiser les dépendances entre fichiers de votre projet sous forme de graphe interactif toile d'araignée.

## Fonctionnalités

- **Analyse complète du projet** : Scan automatique de tous les fichiers supportés dans votre workspace
- **Support multi-langages** : PHP, HTML, Vue.js, JavaScript, TypeScript, CSS, SCSS/SASS
- **Détection intelligente des dépendances** :
  - Imports ES6/CommonJS (JS/TS)
  - Include/require (PHP)
  - Balises script/link (HTML)
  - Imports CSS (@import, url())
  - Composants Vue
- **Visualisation interactive** : Graphe toile d'araignée avec vis-network
- **Interface web moderne** : Panneau VSCode intégré avec contrôles interactifs

## Installation

1. Clonez ce dépôt dans votre dossier d'extensions VSCode
2. Exécutez `npm install` pour installer les dépendances
3. Exécutez `npm run compile` pour compiler l'extension
4. Redémarrez VSCode

## Utilisation

1. Ouvrez un projet dans VSCode
2. Utilisez la commande `Ctrl+Shift+P` (ou `Cmd+Shift+P` sur Mac)
3. Tapez "Show Dependency Graph" et sélectionnez la commande
4. Le graphe des dépendances s'ouvrira dans un nouveau panneau

## Contrôles du graphe

- **Fit to Screen** : Ajuste le graphe pour s'adapter à l'écran
- **Toggle Physics** : Active/désactive la simulation physique
- **Hierarchical** : Affiche le graphe en mode hiérarchique
- **Physics** : Retour au mode physique normal

## Légende des couleurs

### Nœuds (fichiers)
- 🟡 JavaScript (.js)
- 🔵 TypeScript (.ts)
- 🔵 React JSX (.jsx/.tsx)
- 🟢 Vue (.vue)
- 🔴 HTML (.html)
- 🔵 CSS (.css)
- 🟣 SCSS/SASS (.scss/.sass)
- 🟣 PHP (.php)

### Arêtes (dépendances)
- 🟢 Import ES6
- 🔵 Require CommonJS
- 🟣 Include PHP
- 🟠 Lien/CSS
- 🔴 Script
- 🟡 CDN/Externe

## Structure du projet

```
├── src/
│   ├── extension.ts          # Point d'entrée de l'extension
│   ├── dependencyScanner.ts   # Analyse des dépendances
│   └── graphProvider.ts       # Fournisseur de graphe et interface web
├── out/                       # Fichiers compilés
├── package.json              # Configuration de l'extension
├── tsconfig.json             # Configuration TypeScript
└── README.md                 # Ce fichier
```

## Développement

Pour développer cette extension :

```bash
# Installer les dépendances
npm install

# Compiler en mode watch
npm run watch

# Compiler une seule fois
npm run compile
```


## 🛠️ Installation

### From VSIX (Recommended)
1. Build the extension (see Build section below)
2. Install the `.vsix` file:
   ```bash
   code --install-extension vue-withoutbuildtools-*.vsix
   ```

### Development Install
1. Clone this repository
2. Open in VSCode/Windsurf
3. Press **F5** to launch Extension Development Host
4. Test with `.vue` files

---

## 🔧 Development

### Prerequisites
- VSCode or Windsurf
- Node.js (for packaging, not required for development)

### Building the Extension
```bash
# Install vsce (VSCode Extension CLI)
npm install -g vsce

# Package into .vsix
vsce package
```



## Technologies utilisées

- **VSCode Extension API** : Intégration avec VSCode
- **TypeScript** : Développement typé
- **vis-network** : Visualisation de graphes
- **Regex** : Analyse des dépendances dans les fichiers

## License

MIT License
