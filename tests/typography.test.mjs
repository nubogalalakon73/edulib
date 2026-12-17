import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

test("Manrope is self-hosted, variable and supports genuine Bold 700", () => {
  const css = read("node_modules/@fontsource-variable/manrope/index.css");
  assert.match(css, /font-family:\s*'Manrope Variable'/);
  assert.match(css, /font-weight:\s*200 800/);
  assert.match(css, /font-display:\s*swap/);
  assert.match(css, /\.\/files\/manrope-latin-wght-normal\.woff2/);
  assert.match(read("app/layout.tsx"), /import "@fontsource-variable\/manrope"/);
  assert.ok(!css.includes("https://fonts.googleapis.com"));
});

test("heading and body font tokens stay separate", () => {
  const config = read("tailwind.config.ts");
  assert.match(config, /heading:\s*\[[\s\S]*?Manrope Variable/);
  assert.match(config, /sans:\s*\[\s*'"Inter Variable"'/);
  const css = read("app/globals.css");
  assert.match(css, /body\s*\{[\s\S]*?font-sans/);
  assert.match(css, /h1,[\s\S]*?h6\s*\{\s*@apply font-heading font-bold/);
  assert.match(css, /\.prose-edu h2\s*\{[^}]*font-heading[^}]*font-bold/);
  assert.match(css, /\.prose-edu h3\s*\{[^}]*font-heading[^}]*font-bold/);
  assert.ok(!read("components/logo.tsx").includes("font-heading"), "wordmark is not part of the heading-font change");
});

test("all semantic display headings explicitly use the Manrope Bold tokens", () => {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(new URL(`${dir}/`, root), { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (path.endsWith(".tsx")) files.push(path);
    }
  }
  walk("app"); walk("components");
  let headings = 0;
  for (const path of files) {
    const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && /^h[1-6]$/.test(node.tagName.getText(source))) {
        const attr = node.attributes.properties.find(property => ts.isJsxAttribute(property) && property.name.getText(source) === "className");
        assert.ok(attr?.initializer && ts.isStringLiteral(attr.initializer), `${path}: heading needs an explicit display class`);
        assert.match(attr.initializer.text, /\bfont-heading\b/, path);
        assert.match(attr.initializer.text, /\bfont-bold\b/, path);
        assert.doesNotMatch(attr.initializer.text, /\bfont-(?:normal|medium|semibold|extrabold|black)\b/, path);
        headings += 1;
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  assert.ok(headings >= 50, `inspected ${headings} display headings`);
});
