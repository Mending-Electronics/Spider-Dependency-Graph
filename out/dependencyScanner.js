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
exports.DependencyScanner = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
class DependencyScanner {
    constructor() {
        this.supportedExtensions = ['.php', '.html', '.vue', '.js', '.css', '.ts', '.jsx', '.tsx', '.scss', '.sass', '.py', '.dart'];
    }
    async scanProject(rootPath) {
        const files = [];
        const allDependencies = [];
        // Scan all files
        await this.scanDirectory(rootPath, rootPath, files);
        // Analyze dependencies for each file
        for (const file of files) {
            const dependencies = await this.analyzeFileDependencies(file.path, rootPath);
            file.dependencies = dependencies;
            allDependencies.push(...dependencies);
        }
        return {
            root: rootPath,
            files,
            dependencies: allDependencies
        };
    }
    async scanDirectory(dirPath, rootPath, files) {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path.join(dirPath, entry.name);
            if (entry.isDirectory()) {
                // Skip node_modules and other common ignore directories
                if (['node_modules', '.git', '.vscode', 'dist', 'build'].includes(entry.name)) {
                    continue;
                }
                await this.scanDirectory(fullPath, rootPath, files);
            }
            else if (entry.isFile()) {
                const ext = path.extname(entry.name);
                if (this.supportedExtensions.includes(ext)) {
                    const stats = fs.statSync(fullPath);
                    files.push({
                        path: fullPath,
                        name: entry.name,
                        extension: ext,
                        size: stats.size,
                        dependencies: []
                    });
                }
            }
        }
    }
    async analyzeFileDependencies(filePath, rootPath) {
        const dependencies = [];
        const content = fs.readFileSync(filePath, 'utf-8');
        const ext = path.extname(filePath);
        const relativePath = path.relative(rootPath, filePath);
        switch (ext) {
            case '.js':
            case '.ts':
            case '.jsx':
            case '.tsx':
                dependencies.push(...this.analyzeJavaScriptDependencies(content, relativePath));
                break;
            case '.php':
                dependencies.push(...this.analyzePhpDependencies(content, relativePath));
                break;
            case '.html':
                dependencies.push(...this.analyzeHtmlDependencies(content, relativePath));
                break;
            case '.vue':
                dependencies.push(...this.analyzeVueDependencies(content, relativePath));
                break;
            case '.css':
            case '.scss':
            case '.sass':
                dependencies.push(...this.analyzeCssDependencies(content, relativePath));
                break;
            case '.py':
                dependencies.push(...this.analyzePythonDependencies(content, relativePath));
                break;
            case '.dart':
                dependencies.push(...this.analyzeDartDependencies(content, relativePath));
                break;
        }
        return dependencies
            .map((d) => ({
            ...d,
            to: this.normalizeDependencyTarget(d.to)
        }))
            .filter((d) => d.to.length > 0);
    }
    normalizeDependencyTarget(target) {
        const t = (target || '').trim();
        if (!t)
            return '';
        // Strip quotes
        let v = t.replace(/^['"`]/, '').replace(/['"`]$/, '');
        // Strip query/hash
        v = v.replace(/[#?].*$/, '');
        // Keep external urls (for CDN nodes)
        if (v.startsWith('http://') || v.startsWith('https://') || v.startsWith('//'))
            return v;
        // Convert absolute web path to project-relative
        if (v.startsWith('/'))
            v = v.replace(/^\/+/, '');
        // Handle Python templates: if no path separator, assume templates/ folder
        if (!v.includes('/') && !v.includes('\\') && v.endsWith('.html')) {
            v = 'templates/' + v;
        }
        return v;
    }
    analyzeJavaScriptDependencies(content, filePath) {
        const dependencies = [];
        const lines = content.split('\n');
        // ES6 imports
        const importRegex = /import\s+.*?\s+from\s+['"]([^'"]+)['"];/g;
        // CommonJS requires
        const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
        // Dynamic imports
        const dynamicImportRegex = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
        // Vue components in template strings
        const vueComponentRegex = /<([A-Z][a-zA-Z0-9-]*)[^>]*>/g;
        // Vue 3 global component registration: app.component('Name', ...)
        const vueGlobalComponentRegex = /\bcomponent\s*\(\s*['"]([A-Z][A-Za-z0-9_]*)['"]/g;
        lines.forEach((line, index) => {
            let match;
            // ES6 imports
            while ((match = importRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'import',
                    line: index + 1
                });
            }
            // CommonJS requires
            while ((match = requireRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'require',
                    line: index + 1
                });
            }
            // Dynamic imports
            while ((match = dynamicImportRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'import',
                    line: index + 1
                });
            }
            // Vue components in template literals
            if (line.includes('template:') || line.includes('`')) {
                while ((match = vueComponentRegex.exec(line)) !== null) {
                    const componentName = match[1];
                    // Convert PascalCase to kebab-case for file naming
                    const fileName = componentName
                        .replace(/([a-z])([A-Z])/g, '$1-$2')
                        .toLowerCase() + '.vue';
                    dependencies.push({
                        from: filePath,
                        to: fileName,
                        type: 'component',
                        line: index + 1
                    });
                }
            }
            // Vue global component registration
            while ((match = vueGlobalComponentRegex.exec(line)) !== null) {
                const componentName = match[1];
                dependencies.push({
                    from: filePath,
                    to: `component:${componentName}`,
                    type: 'componentRef',
                    line: index + 1
                });
            }
        });
        return dependencies;
    }
    analyzePhpDependencies(content, filePath) {
        const dependencies = [];
        const lines = content.split('\n');
        // PHP include, require, include_once, require_once
        const phpRegex = /(include|require|include_once|require_once)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
        // Same but without parentheses: require_once '...';
        const phpNoParenRegex = /(include|require|include_once|require_once)\s+['"]([^'"]+)['"]/g;
        // __DIR__ concatenations: require_once __DIR__ . '/../Core/Database.php';
        const phpDirConcatRegex = /(include|require|include_once|require_once)\s+([^;]+);/g;
        // HTML tags in PHP (echo, print)
        const htmlTagRegex = /<(?:script|link|img)\s+[^>]*?(?:src|href)\s*=\s*['"]([^'"]+)['"][^>]*>/g;
        // Vue components in PHP templates
        const vueComponentRegex = /<([A-Z][a-zA-Z0-9-]*)[^>]*>/g;
        const extractPhpConcatPaths = (expr) => {
            const out = [];
            if (!expr)
                return out;
            const s = expr;
            // Extract all quoted strings in concatenation; keep only those that look like paths.
            const strRe = /['"]([^'"]+)['"]/g;
            let m;
            while ((m = strRe.exec(s)) !== null) {
                const v = (m[1] || '').trim();
                if (!v)
                    continue;
                // Ignore pure variables/templates
                if (v.includes('$'))
                    continue;
                // Heuristic: contains a slash or endswith .php
                if (v.includes('/') || v.endsWith('.php'))
                    out.push(v);
            }
            return out;
        };
        lines.forEach((line, index) => {
            let match;
            // PHP includes/requires
            while ((match = phpRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[2],
                    type: 'include',
                    line: index + 1
                });
            }
            while ((match = phpNoParenRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[2],
                    type: 'include',
                    line: index + 1
                });
            }
            // __DIR__ / concat patterns
            while ((match = phpDirConcatRegex.exec(line)) !== null) {
                const expr = match[2] || '';
                const parts = extractPhpConcatPaths(expr);
                for (const p of parts) {
                    dependencies.push({
                        from: filePath,
                        to: p,
                        type: 'include',
                        line: index + 1
                    });
                }
            }
            // HTML tags with src/href
            while ((match = htmlTagRegex.exec(line)) !== null) {
                const isCdn = match[1].startsWith('http') || match[1].startsWith('//');
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: isCdn ? 'cdn' : 'link',
                    line: index + 1
                });
            }
            // Vue components in PHP templates
            while ((match = vueComponentRegex.exec(line)) !== null) {
                const componentName = match[1];
                // Skip standard HTML and PHP tags
                if (!['DIV', 'SPAN', 'P', 'A', 'IMG', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'LI', 'FORM', 'INPUT', 'BUTTON', 'SCRIPT', 'LINK', 'STYLE', 'META', 'HEAD', 'BODY', 'HTML', '?PHP'].includes(componentName)) {
                    const fileName = componentName
                        .replace(/([a-z])([A-Z])/g, '$1-$2')
                        .toLowerCase() + '.vue';
                    dependencies.push({
                        from: filePath,
                        to: fileName,
                        type: 'component',
                        line: index + 1
                    });
                }
            }
        });
        return dependencies;
    }
    analyzeHtmlDependencies(content, filePath) {
        const dependencies = [];
        const lines = content.split('\n');
        // Script tags with src
        const scriptRegex = /<script\s+(?:[^>]*?\s+)?src\s*=\s*['"]([^'"]+)['"]/g;
        // Link tags with href
        const linkRegex = /<link\s+(?:[^>]*?\s+)?href\s*=\s*['"]([^'"]+)['"]/g;
        // Img tags with src
        const imgRegex = /<img\s+(?:[^>]*?\s+)?src\s*=\s*['"]([^'"]+)['"]/g;
        // Vue components in templates
        const vueComponentRegex = /<([A-Z][a-zA-Z0-9-]*)[^>]*>/g;
        // CSS imports in style tags
        const cssImportRegex = /@import\s+['"]([^'"]+)['"];/g;
        // CSS url() in style tags
        const cssUrlRegex = /url\s*\(\s*['"]?([^'")\s]+)['"]?\s*\)/g;
        // Jinja / Django templates
        const jinjaIncludeRegex = /{%-?\s*include\s+['"]([^'"]+)['"][^%]*%}/g;
        const jinjaExtendsRegex = /{%-?\s*extends\s+['"]([^'"]+)['"][^%]*%}/g;
        const jinjaImportRegex = /{%-?\s*import\s+['"]([^'"]+)['"][^%]*%}/g;
        const djangoStaticRegex = /{%-?\s*static\s+['"]([^'"]+)['"][^%]*%}/g;
        const urlForStaticRegex = /url_for\(\s*['\"]static['\"]\s*,\s*filename\s*=\s*['\"]([^'\"]+)['\"]\s*\)/g;
        lines.forEach((line, index) => {
            let match;
            // Script tags
            while ((match = scriptRegex.exec(line)) !== null) {
                const isCdn = match[1].startsWith('http') || match[1].startsWith('//');
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: isCdn ? 'cdn' : 'script',
                    line: index + 1
                });
            }
            // Link tags
            while ((match = linkRegex.exec(line)) !== null) {
                const isCdn = match[1].startsWith('http') || match[1].startsWith('//');
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: isCdn ? 'cdn' : 'link',
                    line: index + 1
                });
            }
            // Img tags
            while ((match = imgRegex.exec(line)) !== null) {
                const isCdn = match[1].startsWith('http') || match[1].startsWith('//');
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: isCdn ? 'cdn' : 'link',
                    line: index + 1
                });
            }
            // Vue components
            while ((match = vueComponentRegex.exec(line)) !== null) {
                const componentName = match[1];
                // Skip standard HTML tags
                if (!['DIV', 'SPAN', 'P', 'A', 'IMG', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'LI', 'FORM', 'INPUT', 'BUTTON', 'SCRIPT', 'LINK', 'STYLE', 'META', 'HEAD', 'BODY', 'HTML'].includes(componentName)) {
                    const fileName = componentName
                        .replace(/([a-z])([A-Z])/g, '$1-$2')
                        .toLowerCase() + '.vue';
                    dependencies.push({
                        from: filePath,
                        to: fileName,
                        type: 'component',
                        line: index + 1
                    });
                }
            }
            // CSS imports in style tags
            while ((match = cssImportRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'link',
                    line: index + 1
                });
            }
            // CSS URLs in style tags
            while ((match = cssUrlRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'link',
                    line: index + 1
                });
            }
            // Jinja/DTL template deps
            while ((match = jinjaIncludeRegex.exec(line)) !== null) {
                dependencies.push({ from: filePath, to: match[1], type: 'template', line: index + 1 });
            }
            while ((match = jinjaExtendsRegex.exec(line)) !== null) {
                dependencies.push({ from: filePath, to: match[1], type: 'template', line: index + 1 });
            }
            while ((match = jinjaImportRegex.exec(line)) !== null) {
                dependencies.push({ from: filePath, to: match[1], type: 'template', line: index + 1 });
            }
            while ((match = djangoStaticRegex.exec(line)) !== null) {
                dependencies.push({ from: filePath, to: match[1], type: 'link', line: index + 1 });
            }
            while ((match = urlForStaticRegex.exec(line)) !== null) {
                dependencies.push({ from: filePath, to: match[1], type: 'link', line: index + 1 });
            }
        });
        return dependencies;
    }
    analyzeVueDependencies(content, filePath) {
        const dependencies = [];
        // Combine JavaScript and HTML analysis for Vue files
        dependencies.push(...this.analyzeJavaScriptDependencies(content, filePath));
        dependencies.push(...this.analyzeHtmlDependencies(content, filePath));
        // Vue-specific template section analysis
        const templateMatch = content.match(/<template[^>]*>([\s\S]*?)<\/template>/);
        if (templateMatch) {
            const templateContent = templateMatch[1];
            const vueComponentRegex = /<([A-Z][a-zA-Z0-9-]*)[^>]*>/g;
            let match;
            while ((match = vueComponentRegex.exec(templateContent)) !== null) {
                const componentName = match[1];
                // Skip standard HTML tags
                if (!['DIV', 'SPAN', 'P', 'A', 'IMG', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'LI', 'FORM', 'INPUT', 'BUTTON', 'SCRIPT', 'LINK', 'STYLE', 'META', 'HEAD', 'BODY', 'HTML', 'TEMPLATE', 'SLOT'].includes(componentName)) {
                    const fileName = componentName
                        .replace(/([a-z])([A-Z])/g, '$1-$2')
                        .toLowerCase() + '.vue';
                    dependencies.push({
                        from: filePath,
                        to: fileName,
                        type: 'component',
                        line: 0 // Template line number is hard to track
                    });
                }
            }
        }
        // Vue-specific script section analysis
        const scriptMatch = content.match(/<script[^>]*>([\s\S]*?)<\/script>/);
        if (scriptMatch) {
            const scriptContent = scriptMatch[1];
            dependencies.push(...this.analyzeJavaScriptDependencies(scriptContent, filePath));
        }
        // Vue-specific style section analysis
        const styleMatch = content.match(/<style[^>]*>([\s\S]*?)<\/style>/);
        if (styleMatch) {
            const styleContent = styleMatch[1];
            dependencies.push(...this.analyzeCssDependencies(styleContent, filePath));
        }
        return dependencies;
    }
    analyzeCssDependencies(content, filePath) {
        const dependencies = [];
        const lines = content.split('\n');
        // CSS @import
        const cssImportRegex = /@import\s+['"`]([^'"`]+)['"`]/g;
        // CSS url()
        const urlRegex = /url\s*\(\s*['"`]?([^'"`)\s]+)['"`]?\s*\)/g;
        lines.forEach((line, index) => {
            let match;
            // CSS imports
            while ((match = cssImportRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'link',
                    line: index + 1
                });
            }
            // CSS URLs
            while ((match = urlRegex.exec(line)) !== null) {
                dependencies.push({
                    from: filePath,
                    to: match[1],
                    type: 'link',
                    line: index + 1
                });
            }
        });
        return dependencies;
    }
    analyzePythonDependencies(content, filePath) {
        const dependencies = [];
        const lines = content.split('\n');
        // import x.y as z
        const importRegex = /^\s*import\s+([a-zA-Z0-9_\.]+)(?:\s+as\s+\w+)?/;
        // from x.y import z
        const fromImportRegex = /^\s*from\s+([a-zA-Z0-9_\.]+)\s+import\s+([a-zA-Z0-9_\*\,\s]+)$/;
        // Flask/Django render_template calls
        const renderTemplateRegex = /render_template\s*\(\s*['"]([^'"]+)['"][^)]*\)/;
        // Flask/Django render_template_string calls
        const renderTemplateStringRegex = /render_template_string\s*\(\s*['"]([^'"]+)['"][^)]*\)/;
        // Jinja2 template loading
        const jinjaTemplateRegex = /jinja2\.Template\s*\(\s*['"]([^'"]+)['"][^)]*\)/;
        // Django template loader
        const djangoTemplateRegex = /get_template\s*\(\s*['"]([^'"]+)['"][^)]*\)/;
        // FastAPI Jinja2 templates
        const fastapiTemplateRegex = /TemplateResponse\s*\(\s*['"]([^'"]+)['"][^)]*\)/;
        lines.forEach((line, index) => {
            let m = importRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
                return;
            }
            m = fromImportRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
                return;
            }
            // Check for template rendering calls
            m = renderTemplateRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'template', line: index + 1 });
                return;
            }
            m = renderTemplateStringRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'template', line: index + 1 });
                return;
            }
            m = jinjaTemplateRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'template', line: index + 1 });
                return;
            }
            m = djangoTemplateRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'template', line: index + 1 });
                return;
            }
            m = fastapiTemplateRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'template', line: index + 1 });
            }
        });
        return dependencies;
    }
    analyzeDartDependencies(content, filePath) {
        const dependencies = [];
        const lines = content.split('\n');
        // import 'package';
        const packageImportRegex = /^\s*import\s+['"]([^'"]+)['"](?:\s+as\s+\w+)?/;
        // import 'file';
        const fileImportRegex = /^\s*import\s+['"]([^'"]+)['"](?:\s+as\s+\w+)?/;
        // export import
        const exportImportRegex = /^\s*export\s+import\s+['"]([^'"]+)['"](?:\s+as\s+\w+)?/;
        // part directive
        const partRegex = /^\s*part\s+['"]([^'"]+)['"]/;
        // part of directive
        const partOfRegex = /^\s*part\s+of\s+['"]([^'"]+)['"]/;
        lines.forEach((line, index) => {
            let m = packageImportRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
                return;
            }
            m = fileImportRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
                return;
            }
            m = exportImportRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
                return;
            }
            m = partRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
                return;
            }
            m = partOfRegex.exec(line);
            if (m && m[1]) {
                dependencies.push({ from: filePath, to: m[1], type: 'import', line: index + 1 });
            }
        });
        return dependencies;
    }
}
exports.DependencyScanner = DependencyScanner;
//# sourceMappingURL=dependencyScanner.js.map