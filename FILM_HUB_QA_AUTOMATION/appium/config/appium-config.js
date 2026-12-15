const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const { APP_ROOT } = require('../../test-data/fixtures/qa-utils');

function resolveAdbPath() {
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const envSdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (envSdk) {
    const candidate = path.join(envSdk, 'platform-tools', exe);
    if (fs.existsSync(candidate)) return candidate;
  }
  try {
    const lp = fs.readFileSync(path.join(APP_ROOT, 'android', 'local.properties'), 'utf8');
    const match = lp.match(/^sdk\.dir=(.+)$/m);
    if (match) {
      const sdkDir = match[1].trim().replace(/\\\\/g, '\\').replace(/\\:/g, ':');
      const adb = path.join(sdkDir, 'platform-tools', exe);
      if (fs.existsSync(adb)) return adb;
    }
  } catch {}
  return 'adb';
}

function getConnectedAndroidDevices() {
  const adb = resolveAdbPath();
  try {
    const out = execSync(`"${adb}" devices`, { encoding: 'utf8', timeout: 8000 });
    const lines = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('List of devices') && !l.startsWith('* daemon'));
    return lines
      .map((l) => {
        const [serial, state] = l.split(/\s+/);
        return { serial, state };
      })
      .filter((d) => d.state === 'device');
  } catch {
    return [];
  }
}

module.exports = { resolveAdbPath, getConnectedAndroidDevices };
