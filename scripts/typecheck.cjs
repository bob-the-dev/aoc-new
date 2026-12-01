// Type-checks the project with tsconfig.json. Uses a local `typescript` install when present,
// otherwise the TypeScript that ships with VS Code (the npm registry isn't reachable here).
const { existsSync } = require('node:fs');
const { join } = require('node:path');

const candidates = [
  join(__dirname, '..', 'node_modules', 'typescript', 'lib', 'typescript.js'),
  '/Applications/Visual Studio Code.app/Contents/Resources/app/extensions/node_modules/typescript/lib/typescript.js',
  '/Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/extensions/node_modules/typescript/lib/typescript.js',
];
const tsPath = candidates.find((p) => existsSync(p));
if (!tsPath) {
  console.error('No TypeScript found. Install it (npm i -D typescript) or install VS Code.');
  process.exit(1);
}
const ts = require(tsPath);

const root = join(__dirname, '..');
const config = ts.getParsedCommandLineOfConfigFile(join(root, 'tsconfig.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => console.error(ts.flattenDiagnosticMessageText(d.messageText, '\n')),
});
const program = ts.createProgram({ rootNames: config.fileNames, options: config.options });
const diagnostics = [...config.errors, ...ts.getPreEmitDiagnostics(program)];

if (diagnostics.length) {
  console.log(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: (f) => f,
    getCurrentDirectory: () => root,
    getNewLine: () => '\n',
  }));
}
console.log(`TypeScript ${ts.version}: ${config.fileNames.length} files, ${diagnostics.length} errors`);
process.exit(diagnostics.length ? 1 : 0);
