import { execFileSync } from 'child_process';
import { resolve } from 'path';
import { pathToFileURL } from 'url';

export function checkNpmLogin() {
  try {
    execFileSync('npm', ['whoami'], { stdio: 'inherit' });
    console.log('✔ npm 已登录');
    return true;
  } catch {
    console.error('❌ npm 未登录，请运行 npm login 后再执行 release');
    return false;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (!checkNpmLogin()) process.exit(1);
}
