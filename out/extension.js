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
exports.deactivate = exports.activate = void 0;
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const dependencyScanner_1 = require("./dependencyScanner");
const graphProvider_1 = require("./graphProvider");
function activate(context) {
    console.log('Spider Dependency Graph extension is now active!');
    const dependencyScanner = new dependencyScanner_1.DependencyScanner();
    const graphProvider = new graphProvider_1.GraphProvider(context.extensionUri);
    // Register the command to show dependency graph
    const showGraphCommand = vscode.commands.registerCommand('spider.showDependencyGraph', async () => {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('No workspace folder opened');
            return;
        }
        const workspaceRoot = workspaceFolders[0].uri.fsPath;
        try {
            // Scan dependencies
            const dependencies = await dependencyScanner.scanProject(workspaceRoot);
            // Show the graph
            await graphProvider.showGraph(dependencies);
        }
        catch (error) {
            vscode.window.showErrorMessage(`Error scanning dependencies: ${error}`);
        }
    });
    const openGraphCommand = vscode.commands.registerCommand('spider.openDependencyGraph', async () => {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('No workspace folder opened');
            return;
        }
        const choice = await vscode.window.showQuickPick([
            { label: 'Open in VSCode', description: 'Webview inside VSCode' },
            { label: 'Open in Browser', description: 'Chrome / Edge / default browser' }
        ], { placeHolder: 'Open dependency graph…' });
        if (!choice)
            return;
        const workspaceRoot = workspaceFolders[0].uri.fsPath;
        try {
            const dependencies = await dependencyScanner.scanProject(workspaceRoot);
            if (choice.label === 'Open in VSCode') {
                await graphProvider.showGraph(dependencies);
                return;
            }
            const html = graphProvider.getWebviewContentForBrowser(dependencies);
            if (!html) {
                vscode.window.showErrorMessage('Failed to generate graph HTML for browser.');
                return;
            }
            // Create temporary directory
            const tempDir = path.join(os.tmpdir(), `spider-dependency-graph-${Date.now()}`);
            fs.mkdirSync(tempDir, { recursive: true });
            // Copy all required assets to temp directory
            const assetsDir = path.join(__dirname, 'src');
            // Copy CSS files
            fs.mkdirSync(path.join(tempDir, 'css'), { recursive: true });
            fs.copyFileSync(path.join(assetsDir, 'css', 'bootstrap.min.css'), path.join(tempDir, 'css', 'bootstrap.min.css'));
            fs.copyFileSync(path.join(assetsDir, 'css', 'bootstrap-icons.css'), path.join(tempDir, 'css', 'bootstrap-icons.css'));
            // Copy JS files
            fs.mkdirSync(path.join(tempDir, 'js'), { recursive: true });
            fs.copyFileSync(path.join(assetsDir, 'js', 'bootstrap.bundle.min.js'), path.join(tempDir, 'js', 'bootstrap.bundle.min.js'));
            fs.copyFileSync(path.join(assetsDir, 'js', 'color-mode.js'), path.join(tempDir, 'js', 'color-mode.js'));
            fs.copyFileSync(path.join(assetsDir, 'js', 'vis-network.min.js'), path.join(tempDir, 'js', 'vis-network.min.js'));
            // Update HTML to use relative paths
            const updatedHtml = html.replace(/src\//g, '');
            const filePath = path.join(tempDir, 'index.html');
            fs.writeFileSync(filePath, updatedHtml, 'utf8');
            await vscode.env.openExternal(vscode.Uri.file(filePath));
        }
        catch (error) {
            vscode.window.showErrorMessage(`Error scanning dependencies: ${error}`);
        }
    });
    // Register tree view provider
    vscode.window.registerTreeDataProvider('spiderDependencyGraph', graphProvider);
    context.subscriptions.push(showGraphCommand, openGraphCommand);
}
exports.activate = activate;
function deactivate() { }
exports.deactivate = deactivate;
//# sourceMappingURL=extension.js.map