const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

function normalizeAboutBuild(value) {
  return value.replace(/ data-built="\d{4}-\d\d-\d\d \d\d:\d\d UTC" data-revision="(?:[a-f0-9]{40})?"/g, ' data-built="BUILD_TIME" data-revision=""')
    .replace(/(https:\/\/github\.com\/ttomohisa\/htmlapps-duckdb-explorer)\/tree\/[0-9a-f]{40}(?=["<])/g, '$1')
    .replace(/(<span data-bk-en>Built<\/span><\/dt><dd>)\d{4}-\d\d-\d\d \d\d:\d\d UTC<\/dd>/g, '$1BUILD_TIME</dd>');
}

function expandAboutSource() {
  const script = "$t=[IO.File]::ReadAllText((Join-Path $PWD 'src/index.template.html'));" +
    "$s=& ./scripts/expand-app-info.ps1 -Template $t;" +
    "[Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($s)))";
  const bytes = require('node:child_process').execFileSync('pwsh', ['-NoProfile','-Command',script],
    {cwd: path.join(__dirname, '..'), encoding:'utf8', maxBuffer: 12 * 1024 * 1024});
  return Buffer.from(bytes, 'base64').toString('utf8');
}

function normalizeBuildConstants(html) {
  html = normalizeAboutBuild(html);
  return html.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/^  const (APP_CONFIG|BUILD_MANIFEST|assetBundle) = .*;$/gm, '  const $1 = <embedded>;');
}
test('tracked root release alias contains the current source', () => {
  const source = expandAboutSource();
  const alias = fs.readFileSync(path.join(__dirname, '../duckdb-explorer.html'), 'utf8');
  assert.equal(normalizeBuildConstants(alias), normalizeBuildConstants(source), 'Rebuild and synchronize duckdb-explorer.html from the verified readable release artifact');
});

test('validation CI checks the committed root alias before regenerating it', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/build-standalone.yml'), 'utf8');
  const verifyCommitted = workflow.indexOf('run: ./scripts/check-repository.ps1');
  const rebuild = workflow.indexOf('run: ./scripts/prepare-release.ps1');
  assert.ok(verifyCommitted >= 0 && verifyCommitted < rebuild, 'Validate the committed source/root pair before the release flow updates the checkout alias');
});
