// Builds native/build/Release/evidra_whisper.node.
//
//   1. whisper.cpp is cloned at tag v1.9.1 into native/whisper.cpp (gitignored)
//      and the checkout must be the pinned commit; anything else stops here.
//   2. on Linux one allocator change is applied to ggml (patch-ggml.mjs: Electron cannot take a
//      1 GiB aligned block); the check above keeps it to the pinned source.
//   3. cmake-js configures and compiles CMakeLists.txt. The addon uses Node-API
//      only (ABI-stable), so one build loads in Node and in Electron.
//
// Windows: needs MSVC (VS 2019, 2022 or 2026 Build Tools with the C++ workload) and
// CMake. Neither has to be on PATH: both are found through vswhere.
// macOS: Xcode command-line tools and CMake (Metal is enabled by whisper.cpp).

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchGgml } from './patch-ggml.mjs';

const WHISPER_TAG = 'v1.9.1';
const WHISPER_COMMIT = 'f049fff95a089aa9969deb009cdd4892b3e74916';
const WHISPER_REPO = 'https://github.com/ggml-org/whisper.cpp.git';

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, 'whisper.cpp');

const run = (cmd, args, options = {}) => {
  const result = spawnSync(cmd, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

if (!existsSync(source)) {
  run('git', ['clone', '--depth', '1', '--branch', WHISPER_TAG, WHISPER_REPO, source]);
}
const head = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (head !== WHISPER_COMMIT) {
  console.error(`whisper.cpp is at ${head}, expected ${WHISPER_TAG} (${WHISPER_COMMIT}).`);
  console.error(`Delete ${source} and run this again.`);
  process.exit(1);
}

if (process.platform === 'linux') {
  const ggml = join(source, 'ggml', 'src', 'ggml.c');
  const text = readFileSync(ggml, 'utf8');
  const patched = patchGgml(text);
  if (patched !== text) writeFileSync(ggml, patched);
}

// `--out <dir>` builds elsewhere; other arguments (e.g. --CDEVIDRA_OPENMP=ON) go to cmake-js
const extra = process.argv.slice(2);
const outAt = extra.indexOf('--out');
const out = outAt >= 0 ? extra.splice(outAt, 2)[1] : join(here, 'build');

const env = { ...process.env };
const args = ['compile', '--directory', here, '--out', out, '--config', 'Release', ...extra];

if (process.platform === 'win32') {
  const vswhere = join(
    process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)',
    'Microsoft Visual Studio\\Installer\\vswhere.exe',
  );
  const installs = existsSync(vswhere)
    ? JSON.parse(
        execFileSync(vswhere, ['-products', '*', '-all', '-format', 'json'], { encoding: 'utf8' }),
      )
    : [];
  // newest Visual Studio whose x64 compiler is really on disk (an install can
  // list the C++ workload with an empty VC\Tools\MSVC folder)
  const hasCompiler = (i) => {
    const msvc = join(i.installationPath, 'VC\\Tools\\MSVC');
    if (!existsSync(msvc)) return false;
    return readdirSync(msvc).some((v) => existsSync(join(msvc, v, 'bin\\Hostx64\\x64\\cl.exe')));
  };
  const vs = installs
    .filter(hasCompiler)
    .toSorted((a, b) =>
      b.installationVersion.localeCompare(a.installationVersion, 'en', { numeric: true }),
    )[0];
  if (!vs) {
    console.error('No Visual Studio with C++ build tools found (vswhere).');
    process.exit(1);
  }
  const major = Number(vs.installationVersion.split('.')[0]);
  // 18 = VS 2026 (GitHub's windows-latest runner); its generator needs CMake 4.2 or newer
  const generator = {
    16: 'Visual Studio 16 2019',
    17: 'Visual Studio 17 2022',
    18: 'Visual Studio 18 2026',
  }[major];
  if (!generator) {
    console.error(`Unsupported Visual Studio ${vs.installationVersion}`);
    process.exit(1);
  }
  args.push('--generator', generator, '--arch', 'x64');
  // a newer CMake does not discover an older Build Tools instance by itself
  const instance = `${vs.installationPath.replaceAll('\\', '/')},version=${vs.installationVersion}`;
  args.push(`--CDCMAKE_GENERATOR_INSTANCE=${instance}`);

  // CMake: PATH first, else the copy bundled with any Visual Studio install
  if (spawnSync('cmake', ['--version']).status !== 0) {
    const bundled = installs
      .map((i) =>
        join(i.installationPath, 'Common7\\IDE\\CommonExtensions\\Microsoft\\CMake\\CMake\\bin'),
      )
      .find((dir) => existsSync(join(dir, 'cmake.exe')));
    if (!bundled) {
      console.error('CMake not found on PATH or in any Visual Studio install.');
      process.exit(1);
    }
    env.PATH = `${bundled}${delimiter}${env.PATH ?? env.Path ?? ''}`;
    delete env.Path;
  }
}

run(process.execPath, [join(here, '..', 'node_modules', 'cmake-js', 'bin', 'cmake-js'), ...args], {
  env,
  cwd: join(here, '..'),
});
