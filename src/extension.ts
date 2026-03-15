import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DependencyScanner } from './dependencyScanner';
import { GraphProvider } from './graphProvider';

export function activate(context: vscode.ExtensionContext) {
    console.log('Spider Dependency Graph extension is now active!');

    const dependencyScanner = new DependencyScanner();
    const graphProvider = new GraphProvider(context.extensionUri);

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
        } catch (error) {
            vscode.window.showErrorMessage(`Error scanning dependencies: ${error}`);
        }
    });

    const openGraphCommand = vscode.commands.registerCommand('spider.openDependencyGraph', async () => {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('No workspace folder opened');
            return;
        }

        const choice = await vscode.window.showQuickPick(
            [
                { label: 'Open in VSCode', description: 'Webview inside VSCode' },
                { label: 'Open in Browser', description: 'Chrome / Edge / default browser' }
            ],
            { placeHolder: 'Open dependency graph…' }
        );

        if (!choice) return;

        const workspaceRoot = workspaceFolders[0].uri.fsPath;

        try {
            const dependencies = await dependencyScanner.scanProject(workspaceRoot);
            if (choice.label === 'Open in VSCode') {
                await graphProvider.showGraph(dependencies);
                return;
            }

            const html = graphProvider.getWebviewContent(dependencies);

            if (!html) {
                vscode.window.showErrorMessage('Failed to generate graph HTML for browser.');
                return;
            }

            const filePath = path.join(os.tmpdir(), `spider-dependency-graph-${Date.now()}.html`);
            fs.writeFileSync(filePath, html, 'utf8');
            await vscode.env.openExternal(vscode.Uri.file(filePath));
        } catch (error) {
            vscode.window.showErrorMessage(`Error scanning dependencies: ${error}`);
        }
    });

    // Register tree view provider
    vscode.window.registerTreeDataProvider('spiderDependencyGraph', graphProvider);

    context.subscriptions.push(showGraphCommand, openGraphCommand);
}

export function deactivate() {}
