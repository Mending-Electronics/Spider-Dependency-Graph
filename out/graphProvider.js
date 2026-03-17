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
            retainContextWhenHidden: true,
            localResourceRoots: [this._extensionUri]
        });
        panel.webview.html = this.getWebviewContentWithWebview(projectStructure, panel.webview);
    }
    getWebviewContent(projectStructure) {
        return this.getWebviewContentWithUri(projectStructure, this._extensionUri);
    }
    getWebviewContentForBrowser(projectStructure) {
        return this.getWebviewContentWithUri(projectStructure, null);
    }
    getWebviewContentWithWebview(projectStructure, webview) {
        return this.getWebviewContentWithUri(projectStructure, this._extensionUri, webview);
    }
    getWebviewContentWithUri(projectStructure, extensionUri, webview) {
        const graphData = this.prepareGraphData(projectStructure);
        const depMapping = this.prepareDependencyMapping(projectStructure);
        const scriptSrc = extensionUri && webview ?
            `${webview.asWebviewUri(extensionUri)}/src/js/vis-network.min.js` :
            'src/js/vis-network.min.js';
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dependency Graph</title>
    <!-- <script src="https://unpkg.com/vis-network/standalone/umd/vis-network.min.js"></script> -->
    <script src="${scriptSrc}"></script>
    <link href="${extensionUri && webview ? `${webview.asWebviewUri(extensionUri)}/src/css/bootstrap.min.css` : 'src/css/bootstrap.min.css'}" rel="stylesheet">
    <link href="${extensionUri && webview ? `${webview.asWebviewUri(extensionUri)}/src/css/bootstrap-icons.css` : 'src/css/bootstrap-icons.css'}" rel="stylesheet">
    <script src="${extensionUri && webview ? `${webview.asWebviewUri(extensionUri)}/src/js/bootstrap.bundle.min.js` : 'src/js/bootstrap.bundle.min.js'}"></script>
    <script src="${extensionUri && webview ? `${webview.asWebviewUri(extensionUri)}/src/js/color-mode.js` : 'src/js/color-mode.js'}"></script>
    <style>
        :root {
            --bs-primary: #006782;
            --bs-primary-hover: #005570;
            --bs-primary-rgb: 0, 103, 130;
        }
        
        body, html {
            margin: 0;
            padding: 0;
            height: 100%;
            font-family: system-ui, -apple-system, sans-serif;
            background-color: #f8f9fa;
        }
        
        body {
            overflow: hidden;
        }
        
        #graph {
            position: absolute;
            top: 60px; /* Adjusted for navbar height */
            left: 0;
            right: 0;
            bottom: 0;
            background-color: #ffffff;
            background-image: 
                linear-gradient(rgba(200, 200, 200, 0.2) 1px, transparent 1px),
                linear-gradient(90deg, rgba(200, 200, 200, 0.2) 1px, transparent 1px);
            background-size: 20px 20px;
            z-index: 2
        }
        
        #graph canvas {
            position: relative;
            z-index: 10;
        }
        
        #errorBanner {
            position: absolute;
            top: 130px; /* Adjusted for navbar height */
            left: 10px;
            z-index: 2000;
            background: rgba(220, 53, 69, 0.95);
            color: #fff;
            padding: 12px 16px;
            border-radius: 8px;
            font-size: 14px;
            max-width: 420px;
            display: none;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        
        /* Custom Bootstrap overrides */
        .btn-primary {
            background-color: var(--bs-primary) !important;
            border-color: var(--bs-primary) !important;
            color: white !important;
        }
        
        .btn-primary:hover {
            background-color: var(--bs-primary-hover) !important;
            border-color: var(--bs-primary-hover) !important;
        }
        
        .form-check-input:checked {
            background-color: var(--bs-primary);
            border-color: var(--bs-primary);
        }
        
        .form-range::-webkit-slider-thumb {
            background: var(--bs-primary);
        }
        
        .form-range::-moz-range-thumb {
            background: var(--bs-primary);
        }
        
        .form-range::-webkit-slider-thumb:hover {
            background: #6ea5b6;
        }
        
        .form-range::-moz-range-thumb:hover {
            background: #6ea5b6;
        }
        
        .form-range::-webkit-slider-thumb:active {
            background: #6ea5b6;
        }
        
        .form-range::-moz-range-thumb:active {
            background: #6ea5b6;
        }
        
        .navbar {
            background-color: var(--bs-primary) !important;
        }
        
        .controls {
            background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(10px);
            border-bottom: 1px solid #dee2e6;
        }
        
        .legend .card-header {
            background-color: var(--bs-primary) !important;
            color: white;
            border-bottom: none;
        }
        
        /* Navbar styles */
        .navbar {
            min-height: 55px;
        }
        
        
        .navbar-nav {
            align-items: center;
        }
        
        .nav-item {
            display: flex;
            align-items: center;
        }
        
        .form-label {
            white-space: nowrap;
        }
    </style>
</head>
<body>


        <nav class="navbar navbar-expand-lg bg-primary" data-bs-theme="dark">
            <div class="container-fluid">
                <!-- Brand -->
                <h5 class="navbar-brand text-white d-inline-block me-5 mb-3 font-family-brand">
                    MENDING
                    <span class="text-primary-emphasis fs-5">ELECTRONICS</span>
                </h5>
                
                <!-- Mobile toggler -->
                <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#navbarResponsive" aria-controls="navbarResponsive" aria-expanded="false" aria-label="Toggle navigation">
                    <span class="navbar-toggler-icon text-white"></span>
                </button>
                
                <!-- Collapsible content -->
                <div class="collapse navbar-collapse" id="navbarResponsive">
                    <div class="navbar-nav">

                        <!-- Search (always visible) -->
                        <div class="nav-item mb-3">
                            <input class="form-control" type="search" placeholder="Search modules..." id="searchInput" onkeyup="filterNodes()">
                        </div>

                         <!-- Attraction -->
                        <div class="nav-item d-flex align-items-center mb-3">
                            <label class="form-label text-white mb-0 mx-2">Attraction : </label>
                            <input type="range" class="form-range" id="attractionSlider" min="-5000" max="-50" step="10" value="-1800" oninput="applyPhysicsSettings()">
                        </div>
                        
                        <!-- Min distance -->
                        <div class="nav-item d-flex align-items-center mb-3">
                            <label class="form-label text-white mb-0 mx-2">Distance :</label>
                            <input type="range" class="form-range" id="minDistanceSlider" min="80" max="600" step="10" value="220" oninput="applyPhysicsSettings()">
                        </div>
                        
                        <!-- Buttons -->
                        <div class="nav-item mb-3">
                            <button class="btn btn-primary" onclick="fitNetwork()">Fit</button>
                        </div>
                        
                        <div class="nav-item mb-3">
                            <button class="btn btn-primary" onclick="togglePhysics()">Toggle Physics</button>
                        </div>
                        <div class="nav-item mb-3">
                            <button class="btn btn-primary" onclick="changeLayout('hierarchical')">Layout Hierarchical</button>
                        </div>
                        <div class="nav-item mb-3">
                            <button class="btn btn-primary" onclick="changeLayout('physics')">Layout Physics</button>
                        </div>
                        
                    </div>
                </div>
            </div>
        </nav>

    
    <div id="errorBanner"></div>
    <div id="graph"></div>
    
    <div class="legend card position-absolute bottom-0 start-0 m-3" style="z-index: 1000; max-width: 250px;">
        <div class="card-header">
            <h5 class="card-title mb-0">File Types</h5>
        </div>
        <div class="card-body bg-white p-2">
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-ts" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #3178c6;"></div>
                <label class="form-check-label flex-grow-1" for="filter-ts">TypeScript (.ts)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-js" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #f7df1e;"></div>
                <label class="form-check-label flex-grow-1" for="filter-js">JavaScript (.js)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-css" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #1572b6;"></div>
                <label class="form-check-label flex-grow-1" for="filter-css">CSS (.css)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-html" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #e34f26;"></div>
                <label class="form-check-label flex-grow-1" for="filter-html">HTML (.html)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-vue" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #4fc08d;"></div>
                <label class="form-check-label flex-grow-1" for="filter-vue">Vue (.vue)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-component" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #ff6b6b;"></div>
                <label class="form-check-label flex-grow-1" for="filter-component">Component</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-scss" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #cf649a;"></div>
                <label class="form-check-label flex-grow-1" for="filter-scss">SCSS/SASS</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-php" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #777bb4;"></div>
                <label class="form-check-label flex-grow-1" for="filter-php">PHP (.php)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-py" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #0969da;"></div>
                <label class="form-check-label flex-grow-1" for="filter-py">Python (.py)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-dart" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #00B4AB;"></div>
                <label class="form-check-label flex-grow-1" for="filter-dart">Dart (.dart)</label>
            </div>
            <div class="legend-item form-check d-flex align-items-center mb-2">
                <input type="checkbox" class="form-check-input me-2" id="filter-other" checked onchange="filterByExtension()">
                <div class="legend-color rounded-circle me-2" style="width: 12px; height: 12px; background-color: #666666;"></div>
                <label class="form-check-label flex-grow-1" for="filter-other">Other</label>
            </div>
            <button id="showAllBtn" class="btn btn-primary btn-sm w-100 mt-2" onclick="toggleAllExtensions()">Show All</button>
        </div>
    </div>
    
    <!--
    <div class="info card position-absolute bottom-0 end-0 m-3" style="z-index: 1000; max-width: 300px;">
        <div class="card-header bg-primary text-white">
            <h5 class="card-title mb-0">Project Statistics</h5>
        </div>
        <div class="card-body bg-white">
            <p class="mb-2"><strong>Files:</strong> ${projectStructure.files.length}</p>
            <p class="mb-2"><strong>Dependencies:</strong> ${projectStructure.dependencies.length}</p>
            <p class="mb-0"><strong>Root:</strong> ${projectStructure.root}</p>
        </div>
    </div>
    -->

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
                '.php': '#777bb4',
                '.py': '#0969da',
                '.dart': '#00B4AB'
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

        function filterByExtension() {
            const nodes = window.__spiderNodes;
            const edges = window.__spiderEdges;
            const network = window.__spiderNetwork;
            if (!nodes || !edges || !network) return;

            // Get extension filter states
            const filters = {
                '.ts': document.getElementById('filter-ts').checked,
                '.js': document.getElementById('filter-js').checked,
                '.css': document.getElementById('filter-css').checked,
                '.html': document.getElementById('filter-html').checked,
                '.vue': document.getElementById('filter-vue').checked,
                'component': document.getElementById('filter-component').checked,
                '.scss': document.getElementById('filter-scss').checked,
                '.sass': document.getElementById('filter-scss').checked,
                '.php': document.getElementById('filter-php').checked,
                '.py': document.getElementById('filter-py').checked,
                '.dart': document.getElementById('filter-dart').checked,
                'other': document.getElementById('filter-other').checked,
                '.cdn': document.getElementById('filter-other').checked // CDN files use .cdn extension
            };

            // Apply filters to nodes
            nodes.forEach(function(n) {
                const ext = (n.fileInfo && n.fileInfo.extension) ? n.fileInfo.extension : '';
                let isVisible = false;

                // Check if extension should be visible
                if (filters[ext]) {
                    isVisible = true;
                } else if (ext === '.scss' || ext === '.sass') {
                    isVisible = filters['.scss']; // Both SCSS and SASS use same filter
                } else if (ext === '.cdn') {
                    isVisible = filters['other']; // CDN files use other filter
                } else if (!filters[ext] && ext !== '' && !Object.keys(filters).includes(ext)) {
                    isVisible = filters['other']; // Unrecognized extensions use other filter
                }

                nodes.update({
                    id: n.id,
                    hidden: !isVisible
                });
            });

            // Filter edges based on visible nodes
            const visibleNodeIds = new Set();
            nodes.forEach(function(n) {
                if (!n.hidden) {
                    visibleNodeIds.add(n.id);
                }
            });

            edges.forEach(function(e) {
                const fromVisible = visibleNodeIds.has(e.from);
                const toVisible = visibleNodeIds.has(e.to);
                edges.update({
                    id: e.id,
                    hidden: !(fromVisible && toVisible)
                });
            });

            // Update button text based on current state
            updateToggleButton();
        }

        function updateToggleButton() {
            const button = document.getElementById('showAllBtn');
            const checkboxes = [
                'filter-ts', 'filter-js', 'filter-css', 'filter-html', 'filter-vue',
                'filter-component', 'filter-scss', 'filter-php', 'filter-py', 'filter-dart', 'filter-other'
            ];
            
            // Check if all are checked
            let allChecked = true;
            checkboxes.forEach(id => {
                const checkbox = document.getElementById(id);
                if (checkbox && !checkbox.checked) {
                    allChecked = false;
                }
            });
            
            // Update button text
            button.textContent = allChecked ? 'Hide All' : 'Show All';
        }

        function toggleAllExtensions() {
            const button = document.getElementById('showAllBtn');
            const checkboxes = [
                'filter-ts', 'filter-js', 'filter-css', 'filter-html', 'filter-vue',
                'filter-component', 'filter-scss', 'filter-php', 'filter-py', 'filter-dart', 'filter-other'
            ];
            
            // Check current state - if all are checked, uncheck all; otherwise, check all
            let allChecked = true;
            checkboxes.forEach(id => {
                const checkbox = document.getElementById(id);
                if (checkbox && !checkbox.checked) {
                    allChecked = false;
                }
            });
            
            // Toggle state
            const newState = !allChecked;
            checkboxes.forEach(id => {
                const checkbox = document.getElementById(id);
                if (checkbox) {
                    checkbox.checked = newState;
                }
            });
            
            // Update button text
            button.textContent = newState ? 'Hide All' : 'Show All';
            
            // Apply the filter
            filterByExtension();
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