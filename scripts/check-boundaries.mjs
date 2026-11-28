import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const adapterFeatures = new Set(['input', 'player', 'level', 'timeline', 'graphics']);
const errors = [];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : absolute.endsWith('.ts') ? [absolute] : [];
  }));
  return nested.flat();
}

function fail(file, message) {
  errors.push(`${path.relative(root, file)}: ${message}`);
}

function inspectImport(file, specifier) {
  const relative = path.relative(path.join(root, 'src'), file).split(path.sep);
  const [layer, feature] = relative;
  const isTest = file.endsWith('.test.ts');
  if (!specifier.startsWith('.')) {
    if (isTest && specifier === 'vitest') return;
    if (layer === 'contracts' || layer === 'core' || (layer === 'features' && !adapterFeatures.has(feature))) {
      fail(file, `pure module cannot import package "${specifier}"`);
    }
    return;
  }

  const destination = path.resolve(path.dirname(file), specifier).replace(/\.(?:ts|js)$/, '');
  const target = path.relative(path.join(root, 'src'), destination).split(path.sep);
  const [targetLayer, targetFeature] = target;
  const isPublicFeature = targetLayer === 'features' && target.length === 3 && target[2] === 'index';
  if (layer === 'contracts' && targetLayer !== 'contracts') {
    fail(file, 'contracts may only import contracts');
  } else if (layer === 'core' && !['contracts', 'core'].includes(targetLayer)) {
    fail(file, 'core may only import core or contracts');
  } else if (layer === 'features' && !(
    ['contracts', 'core'].includes(targetLayer) || (targetLayer === 'features' && targetFeature === feature)
  )) {
    fail(file, 'features may only import their own directory, core or contracts');
  } else if (layer === 'game' && !(
    ['game', 'core', 'contracts'].includes(targetLayer) || isPublicFeature
  )) {
    fail(file, 'game must use a feature public index.ts entry');
  } else if (layer !== 'features' && targetLayer === 'features' && !isPublicFeature) {
    fail(file, 'feature internals are private; import its index.ts');
  }
}

for (const file of await walk(path.join(root, 'src'))) {
  const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const parts = path.relative(path.join(root, 'src'), file).split(path.sep);
  const pure = ['contracts', 'core'].includes(parts[0]) || (parts[0] === 'features' && !adapterFeatures.has(parts[1]));
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      inspectImport(file, node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteral(argument)) inspectImport(file, argument.text);
      else fail(file, 'computed imports bypass module boundaries');
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      inspectImport(file, node.argument.literal.text);
    }
    if (pure && ts.isIdentifier(node) && ['window', 'document', 'localStorage', 'Phaser'].includes(node.text)) {
      fail(file, `pure module cannot reference browser global ${node.text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Module boundaries passed.');
}
