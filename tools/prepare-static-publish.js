// Mirrors the static inputs in launcher/SakuraLoveLauncher.csproj.
// This prepares browser-test assets only; use dotnet publish for the executable.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(root, 'launcher/publish'));
const files = ['index.html', '404.html', 'styles.css', 'themes.css', 'script.js', 'particle-network.min.js'];
fs.mkdirSync(output, { recursive: true });
for (const file of [...files, 'assets', 'live2d-widget-v3-main']) {
  fs.cpSync(path.join(root, file), path.join(output, file), { recursive: true });
}
console.log(`Static publish prepared from source: ${output}`);
