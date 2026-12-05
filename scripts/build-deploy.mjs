import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const deployDir = path.join(rootDir, 'deploy-bundle');
const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(cmd, cwd = rootDir) {
  console.log(`> ${cmd} (${cwd})`);
  execSync(cmd, {
    cwd,
    stdio: 'inherit',
    env: {
      ...process.env,
      EXPO_NO_TELEMETRY: '1',
      EXPO_PUBLIC_API_BASE_URL: '',
    },
  });
}

run(`${npmBin} --workspace=packages/shared run build`);
run(`${npmBin} --workspace=apps/backend run build`);
run(`${npmBin} --workspace=apps/mobile run build:web`);

fs.rmSync(deployDir, { recursive: true, force: true });
fs.mkdirSync(deployDir, { recursive: true });

// Copy backend dist & shared package cleanly for standalone Node hosting (no monorepo workspaces needed)
fs.cpSync(path.join(rootDir, 'apps/backend/dist'), path.join(deployDir, 'dist'), {
  recursive: true,
});
fs.cpSync(path.join(rootDir, 'apps/mobile/dist-web'), path.join(deployDir, 'public'), {
  recursive: true,
});

const sharedDest = path.join(deployDir, 'shared');
fs.mkdirSync(sharedDest, { recursive: true });
fs.cpSync(path.join(rootDir, 'packages/shared/dist'), path.join(sharedDest, 'dist'), {
  recursive: true,
});
fs.copyFileSync(
  path.join(rootDir, 'packages/shared/package.json'),
  path.join(sharedDest, 'package.json'),
);

const backendPkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'apps/backend/package.json'), 'utf-8'),
);

const deployPkg = {
  name: 'karobar-hisab-kitab-server',
  version: backendPkg.version,
  private: true,
  type: 'module',
  main: './dist/server.js',
  engines: {
    node: '>=20.0.0',
  },
  scripts: {
    start: 'node dist/server.js',
  },
  dependencies: {
    ...backendPkg.dependencies,
    '@karobar/shared': 'file:./shared',
  },
};

fs.writeFileSync(
  path.join(deployDir, 'package.json'),
  JSON.stringify(deployPkg, null, 2),
  'utf-8',
);

console.log(`Deploy bundle ready at: ${deployDir}`);
