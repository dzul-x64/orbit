import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

export type Violation = {
  file: string;
  line: number;
  rule: string;
  detail: string;
};

const ALLOWED_CSS_IMPORTS = new Set([
  "../styled-system/styles.css",
  "../../styled-system/styles.css",
  "@fontsource-variable/inter",
  "@fontsource-variable/oxanium",
]);

const TRANSITIONAL_CSS_IMPORTS = new Set([
  "./base.css",
  "./public.css",
  "./destinations.css",
  "./workspace.css",
]);

// Semantic/test hooks that carry no styling authority once migrated to Panda.
export const ALLOWED_SEMANTIC_HOOKS = new Set([
  "pub",
  "pub-golden",
  "pub-field",
  "pub-field-pick",
  "pub-sky-canvas",
  "pub-space-canvas",
  "pub-landing",
  "pub-leaders",
  "pub-pick-ring",
  "pub-satellites",
  "pub-satellite",
  "pub-compact",
  "pub-atlas",
  "pub-atlas-notes",
  "pub-inline",
  "pub-cta",
  "pub-mode-trigger",
  "pub-audio-trigger",
  "pub-mode-panel",
  "pub-atmosphere",
  "pub-sync-layer",
  "pub-sync-dot",
  "pub-choreo-ring",
  "pub-about-ring",
  "pub-transfer-ring",
  "pub-demo-ring",
  "ws-shell",
  "ws-grid-event",
  "ws-dialog",
  "ws-explore-place",
]);

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "prototype" || entry === "node_modules" || entry === "styled-system" || entry === "dist") continue;
      walkFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

export function scanSourceText(filePath: string, sourceText: string, enforce: boolean): Violation[] {
  const violations: Violation[] = [];
  const kind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.ESNext, true, kind);

  const add = (pos: number, rule: string, detail: string) => {
    const lc = sf.getLineAndCharacterOfPosition(pos);
    violations.push({ file: filePath, line: lc.line + 1, rule, detail });
  };

  // Scan comments for forbidden suppression directives outside type-fixtures.
  if (!filePath.includes("type-fixtures")) {
    const commentMatches = sourceText.matchAll(/@ts-(ignore|nocheck|expect-error)/g);
    for (const m of commentMatches) {
      add(m.index ?? 0, "no-ts-suppression", `Forbidden directive ${m[0]}`);
    }
  }

  const visit = (node: ts.Node) => {
    // 1. Disallow `as any`
    if (ts.isAsExpression(node) && node.type.kind === ts.SyntaxKind.AnyKeyword) {
      add(node.getStart(sf), "no-as-any", "Type assertion `as any` is forbidden");
    }

    // 2. Check CSS imports
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      if (spec.endsWith(".css")) {
        if (!ALLOWED_CSS_IMPORTS.has(spec) && (enforce || !TRANSITIONAL_CSS_IMPORTS.has(spec))) {
          add(node.getStart(sf), "no-native-css-import", `Unapproved stylesheet import: ${spec}`);
        }
      }
    }

    // 3. Disallow <style> element creation or style.cssText injection
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "createElement" &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text.toLowerCase() === "style"
    ) {
      add(node.getStart(sf), "no-style-injection", "Dynamic <style> element creation is forbidden");
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      node.left.name.text === "cssText"
    ) {
      add(node.getStart(sf), "no-style-injection", "Direct style.cssText assignment is forbidden");
    }

    // 4. Inspect Panda css()/cva()/sva() calls for raw bracket escapes or runtime expressions
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === "css" || node.expression.text === "cva" || node.expression.text === "sva")
    ) {
      const inspectStyleObj = (expr: ts.Expression) => {
        if (!ts.isObjectLiteralExpression(expr)) return;
        for (const prop of expr.properties) {
          if (!ts.isPropertyAssignment(prop)) continue;
          if (ts.isStringLiteral(prop.initializer)) {
            const val = prop.initializer.text;
            if (/^\[.+\]$/.test(val)) {
              add(prop.initializer.getStart(sf), "no-arbitrary-bracket", `Arbitrary Panda escape literal: ${val}`);
            }
          } else if (ts.isObjectLiteralExpression(prop.initializer)) {
            inspectStyleObj(prop.initializer);
          } else if (
            node.expression &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === "css" &&
            !ts.isNumericLiteral(prop.initializer) &&
            !ts.isNoSubstitutionTemplateLiteral(prop.initializer) &&
            prop.initializer.kind !== ts.SyntaxKind.TrueKeyword &&
            prop.initializer.kind !== ts.SyntaxKind.FalseKeyword &&
            !ts.isArrayLiteralExpression(prop.initializer)
          ) {
            // Disallow non-literal runtime values inside css({})
            add(prop.initializer.getStart(sf), "no-runtime-in-css", "Dynamic/non-literal value inside css() is forbidden");
          }
        }
      };
      for (const arg of node.arguments) inspectStyleObj(arg);
    }

    // 5. Under --enforce, disallow untyped class="literal" styling strings in JSX
    if (enforce && ts.isJsxAttribute(node) && node.name.getText(sf) === "class" && node.initializer && ts.isStringLiteral(node.initializer)) {
      const tokens = node.initializer.text.trim().split(/\s+/).filter(Boolean);
      const unapproved = tokens.filter((t) => !ALLOWED_SEMANTIC_HOOKS.has(t));
      if (unapproved.length > 0) {
        add(node.getStart(sf), "no-untyped-class-literal", `Untyped JSX class literal(s): ${unapproved.join(", ")}`);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return violations;
}

function runSelfTest(): number {
  const bad = [
    `import "./custom.css";`,
    `const x = foo as any;`,
    `const s = document.createElement("style");`,
    `const cls = css({ color: "[#123456]" });`,
    `const dyn = css({ top: runtimeY });`,
    `const el = <div class="untyped-box" />;`,
  ].join("\n");

  const found = scanSourceText("fixture-bad.tsx", bad, true);
  const rules = new Set(found.map((v) => v.rule));
  const expected = [
    "no-native-css-import",
    "no-as-any",
    "no-style-injection",
    "no-arbitrary-bracket",
    "no-runtime-in-css",
    "no-untyped-class-literal",
  ];
  for (const r of expected) {
    if (!rules.has(r)) {
      console.error(`SELF-TEST FAILED: expected violation rule "${r}" not triggered`);
      return 1;
    }
  }

  const good = [
    `import "../styled-system/styles.css";`,
    `import { css } from "../styled-system/css";`,
    `const box = css({ color: "orbit.gold", padding: "4" });`,
    `const el = <div class={box} style={vars} />;`,
    `const hook = <nav class="pub-compact" />;`,
  ].join("\n");

  const goodViolations = scanSourceText("fixture-good.tsx", good, true);
  if (goodViolations.length > 0) {
    console.error("SELF-TEST FAILED: clean fixture triggered violations:", goodViolations);
    return 1;
  }

  console.log(`check-style-contract self-test PASS (${expected.length} negative rules verified, 0 false positives)`);
  return 0;
}

const args = new Set(process.argv.slice(2));
if (args.has("--self-test")) {
  process.exit(runSelfTest());
}

const enforce = args.has("--enforce");
const webRoot = join(import.meta.dir, "..");
const srcRoot = join(webRoot, "src");
const files = walkFiles(srcRoot);

const cssFiles = files.filter((f) => f.endsWith(".css")).map((f) => relative(webRoot, f));
const tsFiles = files.filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"));

const violations: Violation[] = [];
if (enforce) {
  for (const cssFile of cssFiles) {
    violations.push({ file: cssFile, line: 1, rule: "no-native-css-file", detail: "First-party .css file must be migrated and removed" });
  }
}

for (const file of tsFiles) {
  const rel = relative(webRoot, file);
  const text = readFileSync(file, "utf8");
  violations.push(...scanSourceText(rel, text, enforce));
}

if (!enforce) {
  console.log(`[style-gate:inventory] First-party CSS files (${cssFiles.length}): ${cssFiles.join(", ")}`);
}
if (violations.length > 0) {
  for (const v of violations) {
    console.error(`${v.file}:${v.line} [${v.rule}] ${v.detail}`);
  }
  process.exit(1);
}
console.log(`[style-gate:${enforce ? "enforce" : "inventory"}] PASS (${tsFiles.length} active TS/TSX files checked, 0 violations)`);
