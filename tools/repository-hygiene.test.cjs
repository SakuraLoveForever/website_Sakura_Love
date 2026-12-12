const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..');

test('generated output and local settings are ignored and absent from the Git index', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const generated = /^(?:node_modules\/|launcher\/(?:bin|obj|publish)\/|artifacts\/|test-results\/|playwright-report\/|blob-report\/|debug-current\.png$|launcher-8081-check\.png$|test-.*\.png$|repomix-output\.xml$|\.claude\/settings\.local\.json$)|(?:^|\/)__pycache__\//;
  assert.deepEqual(tracked.filter(file => generated.test(file)), []);
  for (const file of ['node_modules/example.js', 'launcher/bin/example.dll', 'launcher/obj/cache', 'launcher/publish/index.html', 'artifacts/example.png', 'test-results/.last-run.json', 'repomix-output.xml', 'debug-current.png', 'test-404.png', '.claude/settings.local.json', '.github/prompts/ui-ux-pro-max/scripts/__pycache__/example.pyc']) {
    execFileSync('git', ['check-ignore', '--quiet', '--', file], { cwd: root });
  }
});

test('source generates a complete static publish tree without installed .NET outputs', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'sakura-static-publish-'));
  try {
    const output = path.join(temporary, 'site');
    execFileSync(process.execPath, [path.join(root, 'tools/prepare-static-publish.js'), output], { cwd: root });
    const currentRuntime = fs.readdirSync(path.join(root, 'assets/vinyl')).filter(file => /\.(?:js|css)$/.test(file)).map(file => `assets/vinyl/${file}`);
    for (const file of ['index.html', '404.html', 'styles.css', 'script.js', 'themes.css', 'particle-network.min.js', 'assets/avatar.png', 'assets/editorial/app.js', 'assets/editorial/site-data.js', 'assets/music/catalog.json', 'assets/vendor/fuse/fuse.basic.min.mjs', 'live2d-widget-v3-main/Core/live2dcubismcore.min.js', ...currentRuntime]) {
      assert.deepEqual(fs.readFileSync(path.join(output, file)), fs.readFileSync(path.join(root, file)), file);
    }
    for (const directory of ['assets', 'live2d-widget-v3-main']) {
      const sourceFiles = fs.readdirSync(path.join(root, directory), { recursive: true }).filter(file => fs.statSync(path.join(root, directory, file)).isFile()).sort();
      const generatedFiles = fs.readdirSync(path.join(output, directory), { recursive: true }).filter(file => fs.statSync(path.join(output, directory, file)).isFile()).sort();
      assert.deepEqual(generatedFiles, sourceFiles, directory);
    }
    assert.equal(fs.existsSync(path.join(output, 'SakuraLoveLauncher.exe')), false);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});
