#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

const root = path.resolve(__dirname, '..');
const profiles = ['development', 'development-simulator', 'preview', 'production'];
const platforms = ['all', 'android', 'ios'];

function argumentsFor(args, env) {
  const result = { profile: 'production', platform: 'all', push: false };
  if (args.includes('--build')) { result.profile = env.EAS_BUILD_PROFILE || 'production'; result.platform = env.EAS_BUILD_PLATFORM || 'all'; }
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--build') continue;
    if (arg === '--push') result.push = true;
    else if (arg === '--profile' || arg === '--platform') result[arg.slice(2)] = args[++index];
    else throw new Error('Use --profile development|development-simulator|preview|production, --platform all|android|ios, --push, or --build.');
  }
  if (!profiles.includes(result.profile) || !platforms.includes(result.platform)) throw new Error('Choose a supported build profile and platform.');
  return result;
}

// Match Expo's dotenv precedence. Existing shell/EAS values take priority.
function loadEnvironment(profile) {
  const mode = process.env.NODE_ENV || (profile.startsWith('development') ? 'development' : 'production');
  for (const filename of [`.env.${mode}.local`, '.env.local', `.env.${mode}`, '.env']) {
    const file = path.join(root, filename);
    if (!fs.existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(fs.readFileSync(file, 'utf8')))) if (process.env[key] === undefined) process.env[key] = value;
  }
}

function publicHttpsApi(value) {
  try {
    const url = new URL(value); const host = url.hostname.toLowerCase();
    const local = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || /\.(localhost|local|lan|internal|test)$/.test(host) || /^\[(::|::1|f[cd][0-9a-f]{2}:|fe80:)/.test(host);
    const placeholder = /(^|\.)(example\.(com|org|net)|invalid)$/.test(host);
    return url.protocol === 'https:' && !local && !placeholder && !url.username && !url.password && !url.search && !url.hash;
  } catch { return false; }
}

function assess({ env, config, profile = 'production', platform = 'all', push = false, exists = fs.existsSync, read = (file) => fs.readFileSync(file, 'utf8') }) {
  const strict = profile === 'production'; const standalone = strict || profile === 'preview'; const android = platform !== 'ios'; const ios = platform !== 'android'; const checks = [];
  const check = (ok, message, required = strict) => checks.push({ level: ok ? 'PASS' : required ? 'FAIL' : 'WARN', message });
  check(publicHttpsApi(env.EXPO_PUBLIC_API_URL), 'EXPO_PUBLIC_API_URL must be a real public HTTPS API base URL without credentials, query or fragment.', standalone);
  const projectId = config.extra?.eas?.projectId;
  check(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId || ''), 'EAS_PROJECT_ID must identify your real Expo project (UUID format).', standalone || push);
  if (android) {
    const maps = (config.plugins || []).find((entry) => Array.isArray(entry) && entry[0] === 'react-native-maps');
    const hasMapsKey = /^AIza[\w-]{35}$/.test(maps?.[1]?.androidGoogleMapsApiKey || '');
    check(hasMapsKey, 'GOOGLE_MAPS_ANDROID_API_KEY is needed for the embedded Android map; without it preview uses external Maps links (format check only).');
    if (profile === 'preview' && !hasMapsKey) check(config.extra?.maps?.androidEnabled === false, 'A preview without a maps key must disable the embedded Android map and use the external Maps fallback.', true);
    const filename = config.android?.googleServicesFile;
    let firebaseValid = false;
    if (filename) {
      try {
        const file = path.resolve(root, filename);
        if (exists(file)) {
          const data = JSON.parse(read(file));
          firebaseValid = !data.private_key && data.type !== 'service_account' && !!data.project_info?.project_id && !!data.project_info?.project_number && data.client?.some((client) => client.client_info?.android_client_info?.package_name === config.android?.package);
        }
      } catch { /* Do not print file contents, paths or provider errors. */ }
    }
    check(firebaseValid, 'Android push needs GOOGLE_SERVICES_JSON pointing to Firebase app configuration matching android.package; never use a private service-account key.', push || !!filename);
  }
  if (ios) checks.push({ level: 'MANUAL', message: 'Verify Apple signing and APNs credentials for the configured iOS bundle identifier; credentials are not inspected here.' });
  checks.push({ level: 'MANUAL', message: 'Verify project ownership, HTTPS reachability, Google key restrictions/billing and actual push delivery on a configured native runtime.' });
  if (profile === 'preview') checks.push({ level: 'INFO', message: 'Preview APKs require a public HTTPS backend and a linked Expo project. Embedded Android maps are optional because an external Maps fallback is available; phone push stays unavailable until configured.' });
  else if (!strict) checks.push({ level: 'INFO', message: 'Development configuration can use a local API. Missing map or push credentials still disable those native capabilities.' });
  return checks;
}

function main() {
  try {
    const options = argumentsFor(process.argv.slice(2), process.env);
    loadEnvironment(options.profile);
    const base = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
    const config = require('../app.config.js')({ config: base });
    const checks = assess({ env: process.env, config, ...options });
    console.log(`Offbeat configuration preflight: ${options.profile} / ${options.platform}`);
    checks.forEach(({ level, message }) => console.log(`${level} ${message}`));
    const failed = checks.filter((item) => item.level === 'FAIL').length;
    console.log(failed ? `Not ready: ${failed} configuration requirement(s) need attention. No build or network request was started.` : 'Configuration checks passed. External credentials and native behavior still need verification.');
    process.exitCode = failed ? 1 : 0;
  } catch {
    // Error messages from file/config parsers can contain sensitive input.
    console.error('Preflight could not inspect configuration. Check supported flags, Node 22.13+, valid app.json and readable local environment files. No environment values were printed.');
    process.exitCode = 1;
  }
}
module.exports = { argumentsFor, publicHttpsApi, assess };
if (require.main === module) main();
