"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GraphProvider = void 0;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
class GraphProvider {
    constructor(_extensionUri) {
        this._extensionUri = _extensionUri;
        this._onDidChangeTreeData = new vscode.EventEmitter();
        this.onDidChangeTreeData = this._onDidChangeTreeData.event;
    }
    refresh() {
        this._onDidChangeTreeData.fire();
    }
    getTreeItem(element) {
        return element;
    }
    getChildren(element) {
        if (!element) {
            // Root level - show project summary
            return Promise.resolve([
                new DependencyItem('Show Dependency Graph', vscode.TreeItemCollapsibleState.None, {
                    command: 'spider.showDependencyGraph',
                    title: 'Show Graph'
                })
            ]);
        }
        return Promise.resolve([]);
    }
    async showGraph(projectStructure) {
        const panel = vscode.window.createWebviewPanel('dependencyGraph', 'Dependency Graph', vscode.ViewColumn.One, {
            enableScripts: true,
            retainContextWhenHidden: true
        });
        panel.webview.html = this.getWebviewContent(projectStructure);
    }
    getWebviewContent(projectStructure) {
        const graphData = this.prepareGraphData(projectStructure);
        const depMapping = this.prepareDependencyMapping(projectStructure);
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dependency Graph</title>
    <script src="https://unpkg.com/vis-network/standalone/umd/vis-network.min.js"></script>
    <style>
        body, html {
            margin: 0;
            padding: 0;
            height: 100%;
            font-family: Arial, sans-serif;
            background-color: #f5f5f5;
        }
        body {
            overflow: hidden;
        }
        #graph {
            position: absolute;
            top: 60px;
            left: 0;
            right: 0;
            bottom: 0;
            background-color: #ffffff;
            background-image: 
                linear-gradient(rgba(200, 200, 200, 0.2) 1px, transparent 1px),
                linear-gradient(90deg, rgba(200, 200, 200, 0.2) 1px, transparent 1px);
            background-size: 20px 20px;
        }
        #graph canvas {
            position: relative;
            z-index: 10;
        }
        #errorBanner {
            position: absolute;
            top: 70px;
            left: 10px;
            z-index: 2000;
            background: rgba(255, 80, 80, 0.95);
            color: #fff;
            padding: 10px 12px;
            border-radius: 6px;
            font-size: 12px;
            max-width: 420px;
            display: none;
        }
        .controls {
            position: absolute;
            top: 10px;
            left: 10px;
            z-index: 1000;
            background: rgba(255, 255, 255, 0.95);
            padding: 10px;
            border-radius: 5px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            display: flex;
            gap: 10px;
            align-items: center;
        }
        .controls input[type="text"] {
            padding: 5px 10px;
            border: 1px solid #ddd;
            border-radius: 3px;
            width: 200px;
        }
        .controls button {
            margin: 2px;
            padding: 5px 10px;
            border: 1px solid #ccc;
            background: #f0f0f0;
            border-radius: 3px;
            cursor: pointer;
        }
        .controls button:hover {
            background: #e0e0e0;
        }
        .controls label {
            display: flex;
            align-items: center;
            gap: 5px;
            font-size: 12px;
        }
        .legend {
            position: absolute;
            bottom: 10px;
            left: 10px;
            z-index: 1000;
            background: rgba(255, 255, 255, 0.95);
            padding: 10px;
            border-radius: 5px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .legend h4 {
            margin: 0 0 10px 0;
            font-size: 14px;
        }
        .legend-item {
            display: flex;
            align-items: center;
            margin: 5px 0;
            font-size: 12px;
        }
        .legend-color {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            margin-right: 8px;
            border: 1px solid #ccc;
        }
        .info {
            position: absolute;
            bottom: 10px;
            right: 10px;
            z-index: 1000;
            background: rgba(255, 255, 255, 0.95);
            padding: 10px;
            border-radius: 5px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            max-width: 300px;
        }
    </style>
</head>
<body>
    <div class="controls">
        <input type="text" placeholder="Search modules..." id="searchInput" onkeyup="filterNodes()">
        <label><input type="checkbox" id="showNodeModules" checked> Show node_modules</label>
        <label><input type="checkbox" id="showVirtual" checked> Show virtual module</label>
        <label><input type="checkbox" id="showLibrary" checked> Show library module</label>
        <label>
            Attraction
            <input type="range" id="attractionSlider" min="-5000" max="-50" step="10" value="-1800" oninput="applyPhysicsSettings()">
        </label>
        <label>
            Min distance
            <input type="range" id="minDistanceSlider" min="80" max="600" step="10" value="220" oninput="applyPhysicsSettings()">
        </label>
        <button onclick="fitNetwork()">Fit to Screen</button>
        <button onclick="togglePhysics()">Toggle Physics</button>
        <button onclick="changeLayout('hierarchical')">Hierarchical</button>
        <button onclick="changeLayout('physics')">Physics</button>
    </div>
    
    <div id="errorBanner"></div>
    <div id="graph"></div>
    
    <div class="legend">
        <h4>File Types</h4>
        <div class="legend-item"><div class="legend-color" style="background-color: #3178c6;"></div>TypeScript (.ts)</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #f7df1e;"></div>JavaScript (.js)</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #1572b6;"></div>CSS (.css)</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #e34f26;"></div>HTML (.html)</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #4fc08d;"></div>Vue (.vue)</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #ff6b6b;"></div>Component</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #cf649a;"></div>SCSS/SASS</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #777bb4;"></div>PHP (.php)</div>
        <div class="legend-item"><div class="legend-color" style="background-color: #666666;"></div>Other</div>
    </div>
    
    <div class="info">
        <h3>Project Statistics</h3>
        <p><strong>Files:</strong> ${projectStructure.files.length}</p>
        <p><strong>Dependencies:</strong> ${projectStructure.dependencies.length}</p>
        <p><strong>Root:</strong> ${projectStructure.root}</p>
    </div>

    <script>
        const graphData = ${JSON.stringify(graphData)};
        const depMapping = ${JSON.stringify(depMapping)};

        function showError(message) {
            const banner = document.getElementById('errorBanner');
            if (!banner) return;
            banner.textContent = message;
            banner.style.display = 'block';
        }

        function render() {
            const container = document.getElementById('graph');
            if (!container) {
                showError('Graph container not found.');
                return;
            }

            if (typeof vis === 'undefined' || !vis || !vis.Network) {
                showError('vis-network failed to load. Check if the webview can access unpkg.com, or switch to bundling vis-network locally.');
                return;
            }

            if (!graphData || !Array.isArray(graphData.nodes) || graphData.nodes.length === 0) {
                showError('No nodes were generated. (nodes=0)');
                return;
            }

            const nodesDS = new vis.DataSet(graphData.nodes);
            const edgesDS = new vis.DataSet([]);

            // Keep original (full) datasets to support focus toggle.
            const fullNodeIds = new Set(graphData.nodes.map(n => n.id));

            // Apply per-extension node colors
            nodesDS.forEach(function(n) {
                const ext = (n.fileInfo && n.fileInfo.extension) ? n.fileInfo.extension : '';
                const bg = getNodeColor(ext);
                nodesDS.update({
                    id: n.id,
                    color: {
                        border: '#ffffff',
                        background: bg,
                        highlight: { border: '#ffffff', background: bg },
                        hover: { border: '#ffffff', background: bg }
                    }
                });
            });

            const options = {
                nodes: {
                    shape: 'dot',
                    size: 18,
                    font: {
                        size: 13,
                        color: '#2c3e50',
                        strokeWidth: 4,
                        strokeColor: '#ffffff'
                    },
                    borderWidth: 2,
                    color: { border: '#ffffff', background: '#42b883' }
                },
                edges: {
                    width: 1.8,
                    arrows: {
                        to: { enabled: true, scaleFactor: 0.9 }
                    },
                    color: { color: 'rgba(60, 60, 60, 0.65)' },
                    smooth: { enabled: true, type: 'continuous' }
                },
                physics: {
                    enabled: true,
                    stabilization: { iterations: 250 },
                    barnesHut: {
                        gravitationalConstant: -1800,
                        centralGravity: 0.18,
                        springLength: 220,
                        springConstant: 0.03,
                        damping: 0.18,
                        avoidOverlap: 0.3
                    }
                },
                interaction: {
                    hover: true,
                    tooltipDelay: 200
                }
            };

            const network = new vis.Network(container, { nodes: nodesDS, edges: edgesDS }, options);

            // Expose to global scope for UI buttons
            window.__spiderNetwork = network;
            window.__spiderNodes = nodesDS;
            window.__spiderEdges = edgesDS;

            // Second pass: once nodes are laid out, add dependency edges
            network.once('stabilizationIterationsDone', function () {
                try {
                    applyDependencyEdges();
                } catch (e) {
                    showError('Failed to apply dependency edges: ' + (e && e.message ? e.message : String(e)));
                }
            });

            // Double click: toggle focus on N+1 (calls) + N-1 (calledBy)
            window.__spiderFocus = { enabled: false, nodeId: null };
            network.on('doubleClick', function (params) {
                try {
                    if (!params || !params.nodes || params.nodes.length !== 1) return;
                    const nodeId = params.nodes[0];
                    toggleFocus(nodeId);
                } catch (e) {
                    showError('Double-click focus failed: ' + (e && e.message ? e.message : String(e)));
                }
            });

            // Apply initial slider values (in case user changed defaults)
            try {
                applyPhysicsSettings();
            } catch (e) {
                // ignore
            }

            setTimeout(() => {
                try {
                    network.fit({
                        animation: { duration: 600, easingFunction: 'easeInOutQuad' }
                    });
                } catch (e) {
                    // ignore
                }
            }, 100);
        }

        function applyDependencyEdges() {
            const nodesDS = window.__spiderNodes;
            const edgesDS = window.__spiderEdges;
            if (!nodesDS || !edgesDS) return;

            // reset
            edgesDS.clear();

            const edges = (depMapping && Array.isArray(depMapping.edges)) ? depMapping.edges : [];
            if (edges.length === 0) {
                showError('No edges were generated. (edges=0)');
                return;
            }

            let added = 0;
            const seen = new Set();
            for (let i = 0; i < edges.length; i++) {
                const e = edges[i];
                if (!e || !e.from || !e.to) continue;

                const fromNode = nodesDS.get(e.from);
                let toNode = nodesDS.get(e.to);
                if (!fromNode) continue;

                // If target is a CDN node, it might not exist yet in the dataset.
                if (!toNode && isCdnNodeId(e.to)) {
                    nodesDS.update({
                        id: e.to,
                        label: (e.to || '').replace(/^cdn:/, ''),
                        fileInfo: { extension: '.cdn' },
                        color: {
                            border: '#999999',
                            background: 'rgba(150, 150, 150, 0.65)',
                            highlight: { border: '#999999', background: 'rgba(150, 150, 150, 0.65)' },
                            hover: { border: '#999999', background: 'rgba(150, 150, 150, 0.65)' }
                        },
                        font: {
                            color: '#2c3e50',
                            strokeWidth: 4,
                            strokeColor: '#ffffff'
                        }
                    });
                    toNode = nodesDS.get(e.to);
                }

                if (!toNode) continue;

                // Stable unique id for strict dedup
                const edgeId = (e.id && String(e.id).length > 0)
                    ? String(e.id)
                    : (e.from + '=>' + e.to);

                if (seen.has(edgeId)) continue;
                seen.add(edgeId);

                const callerExt = fromNode.fileInfo ? fromNode.fileInfo.extension : '';
                const c = isCdnNodeId(e.to) ? 'rgba(150, 150, 150, 0.7)' : getNodeColor(callerExt);

                // update() is idempotent (add or replace)
                edgesDS.update({
                    id: edgeId,
                    from: e.from,
                    to: e.to,
                    width: 1.8,
                    color: { color: c, opacity: 0.8 },
                    arrows: { to: { enabled: true, scaleFactor: 0.9 } },
                    smooth: { enabled: true, type: 'continuous' }
                });
                added++;
            }

            if (added === 0) {
                showError('No edges could be linked to visible nodes. (edges=0)');
            }
        }

        function toggleFocus(nodeId) {
            const nodes = window.__spiderNodes;
            const edges = window.__spiderEdges;
            const network = window.__spiderNetwork;
            if (!nodes || !edges || !network) return;

            const focus = window.__spiderFocus || { enabled: false, nodeId: null };
            const sameNode = focus.enabled && focus.nodeId === nodeId;
            if (sameNode) {
                focus.enabled = false;
                focus.nodeId = null;
                window.__spiderFocus = focus;

                nodes.forEach(function (n) {
                    nodes.update({ id: n.id, hidden: false });
                });
                edges.forEach(function (e) {
                    edges.update({ id: e.id, hidden: false });
                });

                network.unselectAll();
                return;
            }

            const m = (depMapping && depMapping.mapping) ? depMapping.mapping : {};
            const entry = m[nodeId];
            const calls = entry && Array.isArray(entry.calls) ? entry.calls : [];
            const calledBy = entry && Array.isArray(entry.calledBy) ? entry.calledBy : [];

            const visible = new Set([nodeId]);
            for (const c of calls) visible.add(c);
            for (const c of calledBy) visible.add(c);

            focus.enabled = true;
            focus.nodeId = nodeId;
            window.__spiderFocus = focus;

            nodes.forEach(function (n) {
                nodes.update({ id: n.id, hidden: !visible.has(n.id) });
            });

            edges.forEach(function (e) {
                const show = visible.has(e.from) && visible.has(e.to);
                edges.update({ id: e.id, hidden: !show });
            });

            network.selectNodes([nodeId]);
            network.fit({ nodes: Array.from(visible), animation: { duration: 450, easingFunction: 'easeInOutQuad' } });
        }

        function applyPhysicsSettings() {
            const network = window.__spiderNetwork;
            if (!network) return;

            const attractionEl = document.getElementById('attractionSlider');
            const minDistEl = document.getElementById('minDistanceSlider');
            const attraction = attractionEl ? Number(attractionEl.value) : -1800;
            const springLength = minDistEl ? Number(minDistEl.value) : 220;

            network.setOptions({
                physics: {
                    enabled: true,
                    barnesHut: {
                        gravitationalConstant: attraction,
                        centralGravity: 0.18,
                        springLength: springLength,
                        springConstant: 0.03,
                        damping: 0.18,
                        avoidOverlap: 0.3
                    }
                }
            });
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', render);
        } else {
            render();
        }

        // Helper functions
        function getNodeColor(extension) {
            const colors = {
                '.js': '#f7df1e',
                '.ts': '#3178c6',
                '.jsx': '#61dafb',
                '.tsx': '#3178c6',
                '.vue': '#4fc08d',
                '.html': '#e34f26',
                '.css': '#1572b6',
                '.scss': '#cf649a',
                '.sass': '#cf649a',
                '.php': '#777bb4'
            };
            return colors[extension] || '#666';
        }

        function isCdnNodeId(id) {
            return typeof id === 'string' && id.startsWith('cdn:');
        }

        function fitNetwork() {
            const network = window.__spiderNetwork;
            if (!network) return;
            network.fit({
                animation: { duration: 600, easingFunction: 'easeInOutQuad' }
            });
        }

        function togglePhysics() {
            const network = window.__spiderNetwork;
            if (!network) return;
            const enabled = !!(network.physics && network.physics.options && network.physics.options.enabled);
            network.setOptions({ physics: { enabled: !enabled } });
        }

        function changeLayout(layoutType) {
            const network = window.__spiderNetwork;
            if (!network) return;
            if (layoutType === 'hierarchical') {
                network.setOptions({
                    layout: {
                        hierarchical: {
                            enabled: true,
                            direction: 'UD',
                            sortMethod: 'directed',
                            levelSeparation: 150,
                            nodeSpacing: 120
                        }
                    },
                    physics: false
                });
            } else {
                network.setOptions({
                    layout: { hierarchical: { enabled: false } },
                    physics: { enabled: true }
                });
            }
        }

        function filterNodes() {
            const nodes = window.__spiderNodes;
            const edges = window.__spiderEdges;
            const network = window.__spiderNetwork;
            if (!nodes || !edges || !network) return;

            const search = (document.getElementById('searchInput').value || '').trim().toLowerCase();
            const dimColor = 'rgba(170, 170, 170, 0.25)';

            // restore / dim
            nodes.forEach(function(n) {
                const label = (n.label || '').toLowerCase();
                const ext = (n.fileInfo && n.fileInfo.extension) ? n.fileInfo.extension : '';
                const bg = getNodeColor(ext);
                const match = !search || label.includes(search) || (n.id || '').toLowerCase().includes(search);
                nodes.update({
                    id: n.id,
                    hidden: false,
                    color: {
                        border: '#ffffff',
                        background: match ? bg : dimColor,
                        highlight: { border: '#ffffff', background: bg },
                        hover: { border: '#ffffff', background: bg }
                    },
                    font: {
                        color: match ? '#2c3e50' : 'rgba(44, 62, 80, 0.25)',
                        strokeWidth: 4,
                        strokeColor: '#ffffff'
                    }
                });
            });

            // Focus on matches
            if (search) {
                const matchedIds = [];
                nodes.forEach(function(n) {
                    const label = (n.label || '').toLowerCase();
                    const match = label.includes(search) || (n.id || '').toLowerCase().includes(search);
                    if (match) matchedIds.push(n.id);
                });
                if (matchedIds.length > 0) {
                    network.selectNodes(matchedIds);
                    network.fit({ nodes: matchedIds, animation: { duration: 400, easingFunction: 'easeInOutQuad' } });
                } else {
                    network.unselectAll();
                }
            } else {
                network.unselectAll();
            }
        }
    </script>
</body>
</html>`;
    }
    prepareGraphData(projectStructure) {
        const nodes = [];
        const root = projectStructure.root;
        // Create nodes for each file
        projectStructure.files.forEach(file => {
            const nodeId = path.relative(root, file.path);
            const node = {
                id: nodeId,
                label: file.name,
                fileInfo: {
                    path: file.path,
                    size: file.size,
                    extension: file.extension,
                    dependencies: file.dependencies.length
                }
            };
            nodes.push(node);
        });
        // Add CDN nodes (external URLs referenced in src/href)
        const cdnSet = new Set();
        for (const dep of projectStructure.dependencies) {
            if (dep.type !== 'cdn')
                continue;
            const raw = (dep.to || '').trim();
            if (!raw)
                continue;
            const id = `cdn:${raw}`;
            if (cdnSet.has(id))
                continue;
            cdnSet.add(id);
            nodes.push({
                id,
                label: raw,
                fileInfo: { path: raw, size: 0, extension: '.cdn', dependencies: 0 },
                color: {
                    border: '#999999',
                    background: 'rgba(150, 150, 150, 0.65)',
                    highlight: { border: '#999999', background: 'rgba(150, 150, 150, 0.65)' },
                    hover: { border: '#999999', background: 'rgba(150, 150, 150, 0.65)' }
                }
            });
        }
        return { nodes, edges: [] };
    }
    prepareDependencyMapping(projectStructure) {
        const root = projectStructure.root;
        const filesRel = projectStructure.files.map((f) => path.relative(root, f.path));
        const fileSet = new Set(filesRel);
        const mapping = {};
        for (const f of filesRel)
            mapping[f] = { calls: new Set(), calledBy: new Set() };
        const fileByBasename = new Map();
        for (const f of filesRel) {
            const b = path.basename(f).toLowerCase();
            const arr = fileByBasename.get(b) || [];
            arr.push(f);
            fileByBasename.set(b, arr);
        }
        const toKebab = (name) => {
            return name
                .replace(/([a-z])([A-Z])/g, '$1-$2')
                .replace(/_/g, '-')
                .toLowerCase();
        };
        const resolveComponentRef = (componentName) => {
            const kebab = toKebab(componentName);
            const candidates = [
                `${kebab}.vue`,
                `${componentName}.vue`,
                `${kebab}.js`,
                `${componentName}.js`,
                `${kebab}.ts`,
                `${componentName}.ts`
            ].map((x) => x.toLowerCase());
            for (const cand of candidates) {
                const hits = fileByBasename.get(cand);
                if (hits && hits.length > 0)
                    return hits[0];
            }
            return null;
        };
        const normalizeTo = (toRaw) => {
            const raw = (toRaw || '').trim();
            if (!raw)
                return '';
            const noQuery = raw.split('#')[0].split('?')[0];
            const slashes = noQuery.replace(/\\/g, '/');
            return slashes.replace(/^['\"]+|['\"]+$/g, '');
        };
        const tryMatch = (fromRel, toRaw) => {
            const fromDir = path.dirname(fromRel);
            const normalized = normalizeTo(toRaw);
            if (!normalized)
                return null;
            const candidates = [];
            candidates.push(path.normalize(normalized.replace(/^\/+/, '')));
            if (normalized.startsWith('./') || normalized.startsWith('../')) {
                candidates.push(path.normalize(path.join(fromDir, normalized)));
            }
            if (normalized.startsWith('/')) {
                candidates.push(path.normalize(normalized.replace(/^\/+/, '')));
            }
            if (!path.extname(normalized)) {
                ['.js', '.ts', '.vue', '.php', '.html', '.css'].forEach((e) => {
                    candidates.push(path.normalize(normalized + e));
                    candidates.push(path.normalize(path.join(fromDir, normalized + e)));
                });
                ['index.js', 'index.ts', 'index.vue'].forEach((idx) => {
                    candidates.push(path.normalize(path.join(normalized, idx)));
                    candidates.push(path.normalize(path.join(fromDir, normalized, idx)));
                });
            }
            for (const cand of candidates) {
                const clean = cand.replace(/^\.\//, '');
                if (fileSet.has(clean))
                    return clean;
            }
            const base = path.basename(normalized);
            for (const f of fileSet) {
                if (f.endsWith(normalized) || f.endsWith(base))
                    return f;
            }
            return null;
        };
        const flatEdges = [];
        const edgeSet = new Set();
        for (const dep of projectStructure.dependencies) {
            const fromRel = dep.from.replace(/^\.\//, '');
            if (!mapping[fromRel])
                continue;
            if (!dep.to)
                continue;
            // CDN edges: create explicit nodes (grey) and keep only from -> cdn
            if (dep.type === 'cdn' && (dep.to.startsWith('http') || dep.to.startsWith('//'))) {
                const toRel = `cdn:${dep.to}`;
                mapping[fromRel].calls.add(toRel);
                const edgeId = `${fromRel}=>${toRel}`;
                if (!edgeSet.has(edgeId)) {
                    edgeSet.add(edgeId);
                    flatEdges.push({ id: edgeId, from: fromRel, to: toRel });
                }
                continue;
            }
            // Global component registrations: component:Name => try resolve to file
            if (dep.type === 'componentRef' && dep.to.startsWith('component:')) {
                const componentName = dep.to.replace(/^component:/, '');
                const resolved = resolveComponentRef(componentName);
                if (resolved) {
                    mapping[fromRel].calls.add(resolved);
                    mapping[resolved].calledBy.add(fromRel);
                    const edgeId = `${fromRel}=>${resolved}`;
                    if (!edgeSet.has(edgeId)) {
                        edgeSet.add(edgeId);
                        flatEdges.push({ id: edgeId, from: fromRel, to: resolved });
                    }
                }
                continue;
            }
            const toRel = tryMatch(fromRel, dep.to);
            if (!toRel)
                continue;
            if (!mapping[toRel])
                continue;
            mapping[fromRel].calls.add(toRel);
            mapping[toRel].calledBy.add(fromRel);
            const edgeId = `${fromRel}=>${toRel}`;
            if (!edgeSet.has(edgeId)) {
                edgeSet.add(edgeId);
                flatEdges.push({
                    id: edgeId,
                    from: fromRel,
                    to: toRel
                });
            }
        }
        const out = {};
        for (const [k, v] of Object.entries(mapping)) {
            out[k] = { calls: Array.from(v.calls).sort(), calledBy: Array.from(v.calledBy).sort() };
        }
        return { mapping: out, edges: flatEdges };
    }
    getNodeColor(extension) {
        const colors = {
            '.js': '#f7df1e',
            '.ts': '#3178c6',
            '.jsx': '#61dafb',
            '.tsx': '#3178c6',
            '.vue': '#4fc08d',
            '.html': '#e34f26',
            '.css': '#1572b6',
            '.scss': '#cf649a',
            '.sass': '#cf649a',
            '.php': '#777bb4'
        };
        return colors[extension] || '#666';
    }
    getEdgeColor(type) {
        const colors = {
            'import': '#2ecc71',
            'require': '#3498db',
            'include': '#9b59b6',
            'link': '#e67e22',
            'script': '#e74c3c',
            'cdn': '#f39c12',
            'component': '#ff6b6b',
            'template': '#4ecdc4'
        };
        return colors[type] || '#95a5a6';
    }
    resolveDependencyPath(fromFile, dependency, rootPath) {
        // Handle relative paths
        if (dependency.startsWith('./') || dependency.startsWith('../')) {
            const fromDir = path.dirname(fromFile);
            return path.resolve(fromDir, dependency);
        }
        // Handle absolute paths within project
        if (!dependency.startsWith('http') && !dependency.startsWith('//')) {
            return path.resolve(rootPath, dependency);
        }
        // Return as-is for external URLs
        return dependency;
    }
}
exports.GraphProvider = GraphProvider;
class DependencyItem extends vscode.TreeItem {
    constructor(label, collapsibleState, command) {
        super(label, collapsibleState);
        this.label = label;
        this.collapsibleState = collapsibleState;
        this.command = command;
    }
}
//# sourceMappingURL=graphProvider.js.map