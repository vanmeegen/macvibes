// Startet ein Werkzeug (vp, cf) unter echtem Node.js statt unter Bun.
//
// `cf` und `@cloudflare/vite-plugin` laden cloudflare.config.ts nur unter
// Node ≥ 22.18. Bun bleibt Paketmanager und Skript-Runner; unter Linux und
// Windows bringt das Template sein Node als optionalDependency mit
// (node-<os>-<cpu>), sonst muss ein System-Node im PATH sein (macOS).
// `node` direkt im package.json-Skript reicht nicht: `bun run` biegt es auf
// Bun um, wenn kein echtes Node im PATH liegt.
//
// Aufruf: bun scripts/node.ts <vp|cf> [args...]
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';

const BINARIES = new Map([
  ['vp', join('node_modules', 'vite-plus', 'bin', 'vp')],
  ['cf', join('node_modules', 'cf', 'bin', 'cf')],
]);

function bundledNode(): string | undefined {
  const isWindows = process.platform === 'win32';
  const os = isWindows ? 'win' : process.platform;
  const executable = isWindows ? 'node.exe' : join('bin', 'node');
  const candidate = join('node_modules', `node-${os}-${process.arch}`, executable);
  return existsSync(candidate) ? candidate : undefined;
}

const [name = '', ...args] = process.argv.slice(2);
const script = BINARIES.get(name);
if (script === undefined) {
  throw new Error(`Aufruf: bun scripts/node.ts <${[...BINARIES.keys()].join('|')}> [args...]`);
}

const node = bundledNode();
const env: NodeJS.ProcessEnv = { ...process.env, DO_NOT_TRACK: '1' };
if (node !== undefined) {
  // Auch Kindprozesse (z. B. cf → vp) sollen dieses Node finden.
  env.PATH = `${dirname(node)}${delimiter}${env.PATH ?? ''}`;
}

const child = spawn(node ?? 'node', [script, ...args], { stdio: 'inherit', env });
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => child.kill(signal));
}
child.on('error', (error) => {
  console.error(`Node.js konnte nicht gestartet werden (${node ?? 'node'}):`, error);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal === null ? 1 : 128);
});
