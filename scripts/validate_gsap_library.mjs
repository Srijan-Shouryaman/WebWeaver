import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const LIBRARY_DIR = path.join(ROOT_DIR, "library", "gsap");
const CATALOG_PATH = path.join(LIBRARY_DIR, "catalog.json");
const INDEX_PATH = path.join(LIBRARY_DIR, "index.ts");
const SHARED_RUNTIME_PATH = path.join(LIBRARY_DIR, "_shared", "gsap-runtime.ts");

const STRICT_JSMIN = process.argv.includes("--strict-jsmin");
const GSAP_VERSION = "3.15.1";

const FORBIDDEN_LAYOUT_PROPS = new Set([
  "top",
  "left",
  "right",
  "bottom",
  "width",
  "height",
  "margin",
  "padding",
]);

const REACT_WRAPPER_PROPS = new Set(["as", "className", "style", "children"]);
const VALID_SURFACES = new Set(["landing", "inner"]);
const TWEEN_METHODS = new Set(["to", "from", "fromTo", "set", "quickTo"]);

const errors = [];
const warnings = [];

function fail(scope, msg) {
  errors.push(`[${scope}] ${msg}`);
}

function warn(scope, msg) {
  warnings.push(`[${scope}] ${msg}`);
}

function getPropertyNameText(nameNode) {
  if (!nameNode) return null;
  if (
    ts.isIdentifier(nameNode) ||
    ts.isStringLiteral(nameNode) ||
    ts.isNumericLiteral(nameNode)
  ) {
    return nameNode.text;
  }
  return null;
}

function extractLiteralValue(node) {
  if (!node) return { ok: false };
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return { ok: true, value: node.text };
  }
  if (ts.isNumericLiteral(node)) {
    return { ok: true, value: Number(node.text) };
  }
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return { ok: true, value: -Number(node.operand.text) };
  }
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.PlusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return { ok: true, value: Number(node.operand.text) };
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) {
    return { ok: true, value: true };
  }
  if (node.kind === ts.SyntaxKind.FalseKeyword) {
    return { ok: true, value: false };
  }
  if (node.kind === ts.SyntaxKind.NullKeyword) {
    return { ok: true, value: null };
  }
  return { ok: false };
}

function scanTweenVarsForLayoutProps(sourceFile, scopeLabel) {
  function checkObjectLiteral(objNode) {
    for (const prop of objNode.properties) {
      if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) {
        continue;
      }
      const key = getPropertyNameText(prop.name);
      if (!key || key === "scrollTrigger") {
        continue;
      }
      if (FORBIDDEN_LAYOUT_PROPS.has(key)) {
        const pos = sourceFile.getLineAndCharacterOfPosition(prop.getStart(sourceFile));
        fail(
          scopeLabel,
          `Forbidden layout-thrashing tween property "${key}" at line ${pos.line + 1}. Use GPU-compositor properties only.`,
        );
      }
    }
  }

  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const methodName = node.expression.name.text;
      if (TWEEN_METHODS.has(methodName)) {
        const args = node.arguments;
        if (methodName === "quickTo") {
          if (args[1] && ts.isStringLiteral(args[1]) && FORBIDDEN_LAYOUT_PROPS.has(args[1].text)) {
            const pos = sourceFile.getLineAndCharacterOfPosition(args[1].getStart(sourceFile));
            fail(
              scopeLabel,
              `Forbidden layout-thrashing quickTo property "${args[1].text}" at line ${pos.line + 1}.`,
            );
          }
          if (args[2] && ts.isObjectLiteralExpression(args[2])) {
            checkObjectLiteral(args[2]);
          }
        } else if (methodName === "fromTo") {
          if (args[1] && ts.isObjectLiteralExpression(args[1])) {
            checkObjectLiteral(args[1]);
          }
          if (args[2] && ts.isObjectLiteralExpression(args[2])) {
            checkObjectLiteral(args[2]);
          }
        } else {
          if (args[1] && ts.isObjectLiteralExpression(args[1])) {
            checkObjectLiteral(args[1]);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

function extractPreviewMetadata(sourceFile, effectId, scopeLabel) {
  let defaultsMap = null;
  let registeredMediaQuery = null;
  let foundRegistration = false;

  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "DEFAULTS" &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      defaultsMap = {};
      for (const prop of node.initializer.properties) {
        if (!ts.isPropertyAssignment(prop)) {
          fail(scopeLabel, "DEFAULTS object must contain static property assignments.");
          continue;
        }
        const key = getPropertyNameText(prop.name);
        const lit = extractLiteralValue(prop.initializer);
        if (!key || !lit.ok) {
          fail(scopeLabel, `DEFAULTS.${key ?? "?"} must have a static literal value.`);
          continue;
        }
        defaultsMap[key] = lit.value;
      }
    }

    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isElementAccessExpression(node.left) &&
      ts.isIdentifier(node.left.expression) &&
      node.left.expression.text === "registry" &&
      ts.isStringLiteral(node.left.argumentExpression) &&
      node.left.argumentExpression.text === effectId
    ) {
      foundRegistration = true;
      if (ts.isObjectLiteralExpression(node.right)) {
        for (const prop of node.right.properties) {
          if (!ts.isPropertyAssignment(prop)) continue;
          const key = getPropertyNameText(prop.name);
          if (key === "mediaQuery") {
            const lit = extractLiteralValue(prop.initializer);
            if (lit.ok && typeof lit.value === "string") {
              registeredMediaQuery = lit.value;
            }
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  if (!defaultsMap) {
    fail(scopeLabel, 'Missing `var DEFAULTS = { ... };` object literal.');
  }
  if (!foundRegistration) {
    fail(scopeLabel, `Missing \`registry["${effectId}"] = { mediaQuery, run }\` registration.`);
  }

  return { defaultsMap, registeredMediaQuery };
}

function extractReactMetadata(sourceFile, componentName, sourceText, scopeLabel) {
  const firstLine = sourceText.split(/\r?\n/, 1)[0]?.trim();
  if (firstLine !== '"use client";' && firstLine !== "'use client';") {
    fail(scopeLabel, 'Line 1 must be `"use client";`.');
  }

  let propDefaults = null;
  let useGsapCalls = 0;
  let hasMatchMedia = false;

  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      if (spec === "framer-motion" || spec.startsWith("framer-motion/")) {
        fail(scopeLabel, `Forbidden import "${spec}". framer-motion is banned.`);
      }
      if (spec === "next" || spec.startsWith("next/")) {
        fail(scopeLabel, `Forbidden import "${spec}". Effect wrappers must have zero next/* imports.`);
      }
    }

    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const spec = node.arguments[0].text;
      if (spec === "framer-motion" || spec.startsWith("framer-motion/") || spec === "next" || spec.startsWith("next/")) {
        fail(scopeLabel, `Forbidden dynamic import "${spec}".`);
      }
    }

    if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === "matchMedia"
    ) {
      hasMatchMedia = true;
    }

    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "useGSAP"
    ) {
      useGsapCalls += 1;
      const configArg = node.arguments[1];
      let hasRevertOnUpdate = false;
      if (configArg && ts.isObjectLiteralExpression(configArg)) {
        for (const prop of configArg.properties) {
          if (
            ts.isPropertyAssignment(prop) &&
            getPropertyNameText(prop.name) === "revertOnUpdate" &&
            prop.initializer.kind === ts.SyntaxKind.TrueKeyword
          ) {
            hasRevertOnUpdate = true;
          }
        }
      }
      if (!hasRevertOnUpdate) {
        fail(scopeLabel, "Every useGSAP() call must include `revertOnUpdate: true`.");
      }
    }

    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      node.name.text === componentName &&
      node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      const firstParam = node.parameters[0];
      if (!firstParam || !ts.isObjectBindingPattern(firstParam.name)) {
        fail(scopeLabel, `Component ${componentName} must destructure its props object.`);
      } else {
        propDefaults = {};
        for (const el of firstParam.name.elements) {
          const propName = el.propertyName
            ? getPropertyNameText(el.propertyName)
            : ts.isIdentifier(el.name)
              ? el.name.text
              : null;
          if (!propName || REACT_WRAPPER_PROPS.has(propName)) {
            continue;
          }
          if (!el.initializer) {
            fail(scopeLabel, `Prop "${propName}" in ${componentName} is missing a default value.`);
            continue;
          }
          const lit = extractLiteralValue(el.initializer);
          if (!lit.ok) {
            fail(scopeLabel, `Prop "${propName}" in ${componentName} must have a static literal default.`);
            continue;
          }
          propDefaults[propName] = lit.value;
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  if (!propDefaults) {
    fail(scopeLabel, `Missing exported function component "${componentName}".`);
  }
  if (useGsapCalls === 0) {
    fail(scopeLabel, "Must call useGSAP() with `revertOnUpdate: true`.");
  }
  if (!hasMatchMedia) {
    fail(scopeLabel, "Must guard animations with gsap.matchMedia().");
  }

  return { propDefaults };
}

function assertThreeWayParity(effectId, schemaDefaults, previewDefaults, reactDefaults) {
  const allKeys = Array.from(
    new Set([
      ...Object.keys(schemaDefaults || {}),
      ...Object.keys(previewDefaults || {}),
      ...Object.keys(reactDefaults || {}),
    ]),
  ).sort();

  for (const key of allKeys) {
    const inSchema = Object.prototype.hasOwnProperty.call(schemaDefaults || {}, key);
    const inPreview = Object.prototype.hasOwnProperty.call(previewDefaults || {}, key);
    const inReact = Object.prototype.hasOwnProperty.call(reactDefaults || {}, key);

    if (!inSchema || !inPreview || !inReact) {
      fail(
        `${effectId}:parity`,
        `Option key "${key}" mismatch — present in schema=${inSchema}, preview.js=${inPreview}, Effect.tsx=${inReact}.`,
      );
      continue;
    }

    const sVal = schemaDefaults[key];
    const pVal = previewDefaults[key];
    const rVal = reactDefaults[key];

    if (!Object.is(sVal, pVal) || !Object.is(sVal, rVal)) {
      fail(
        `${effectId}:parity`,
        `Default mismatch for "${key}": schema=${JSON.stringify(sVal)}, preview.js=${JSON.stringify(pVal)}, Effect.tsx=${JSON.stringify(rVal)}.`,
      );
    }
  }
}

function runPythonJsminBatch(previewFiles) {
  const payload = JSON.stringify(previewFiles);
  const pyCode = [
    "import json, sys",
    "from jsmin import jsmin",
    "items = json.loads(sys.stdin.read())",
    "out = {}",
    "for item in items:",
    "    with open(item['path'], 'r', encoding='utf-8') as f:",
    "        out[item['id']] = jsmin(f.read())",
    "sys.stdout.write(json.dumps(out))",
  ].join("\n");

  const proc = spawnSync("uv", ["run", "--with", "jsmin", "python", "-c", pyCode], {
    input: payload,
    encoding: "utf-8",
    maxBuffer: 10 * 1024 * 1024,
  });

  if (proc.error || proc.status !== 0) {
    const detail = proc.error ? proc.error.message : (proc.stderr || proc.stdout || "").trim();
    if (STRICT_JSMIN) {
      fail("jsmin", `Python jsmin failed under --strict-jsmin: ${detail}`);
    } else {
      warn("jsmin", `SKIPPED Python jsmin check (unavailable): ${detail}`);
    }
    return { status: "skipped" };
  }

  let minifiedMap;
  try {
    minifiedMap = JSON.parse(proc.stdout);
  } catch (err) {
    fail("jsmin", `Failed to parse Python jsmin JSON output: ${err.message}`);
    return { status: "failed" };
  }

  for (const item of previewFiles) {
    const minified = minifiedMap[item.id];
    if (typeof minified !== "string" || !minified.trim()) {
      fail(`${item.id}/preview.js`, "Python jsmin produced empty output.");
      continue;
    }
    try {
      new vm.Script(minified, { filename: `${item.id}/preview.min.js` });
    } catch (err) {
      fail(`${item.id}/preview.js`, `Post-jsmin vm.Script parse failed: ${err.message}`);
    }
  }

  return { status: "passed" };
}

function runTypecheck() {
  const tscEntry = path.join(ROOT_DIR, "node_modules", "typescript", "bin", "tsc");
  const proc = spawnSync(process.execPath, [tscEntry, "-p", "tsconfig.gsap.json", "--noEmit"], {
    cwd: ROOT_DIR,
    encoding: "utf-8",
  });
  if (proc.error || proc.status !== 0) {
    const output = (proc.stdout || "") + (proc.stderr || "");
    fail("tsc", `TypeScript check failed:\n${output.trim()}`);
  }
}

function main() {
  if (!fs.existsSync(LIBRARY_DIR)) {
    fail("library", `Missing directory: ${LIBRARY_DIR}`);
  }
  if (!fs.existsSync(SHARED_RUNTIME_PATH)) {
    fail("_shared", `Missing shared runtime: ${SHARED_RUNTIME_PATH}`);
  } else {
    const sharedSrc = fs.readFileSync(SHARED_RUNTIME_PATH, "utf-8");
    const firstLine = sharedSrc.split(/\r?\n/, 1)[0]?.trim();
    if (firstLine !== '"use client";' && firstLine !== "'use client';") {
      fail("_shared/gsap-runtime.ts", 'Line 1 must be `"use client";`.');
    }
  }

  const indexSource = fs.existsSync(INDEX_PATH) ? fs.readFileSync(INDEX_PATH, "utf-8") : "";
  if (!indexSource) {
    fail("index.ts", `Missing barrel file: ${INDEX_PATH}`);
  }

  const effectDirs = fs
    .readdirSync(LIBRARY_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort();

  if (effectDirs.length === 0) {
    fail("library", "No GSAP effect directories found.");
  }

  const previewFilesForJsmin = [];
  const catalogEffects = [];

  for (const dirName of effectDirs) {
    const dirPath = path.join(LIBRARY_DIR, dirName);
    const schemaPath = path.join(dirPath, "schema.json");
    const previewPath = path.join(dirPath, "preview.js");
    const reactPath = path.join(dirPath, "Effect.tsx");

    let complete = true;
    for (const [label, filePath] of [
      ["schema.json", schemaPath],
      ["preview.js", previewPath],
      ["Effect.tsx", reactPath],
    ]) {
      if (!fs.existsSync(filePath)) {
        fail(dirName, `Missing required file: ${label}`);
        complete = false;
      }
    }
    if (!complete) continue;

    // 1. Parse & validate schema.json
    let schema;
    try {
      schema = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
    } catch (err) {
      fail(`${dirName}/schema.json`, `Invalid JSON: ${err.message}`);
      continue;
    }

    if (schema.id !== dirName) {
      fail(`${dirName}/schema.json`, `schema.id "${schema.id}" must match folder "${dirName}".`);
    }
    if (typeof schema.name !== "string" || !schema.name.trim()) {
      fail(`${dirName}/schema.json`, "Missing non-empty `name`.");
    }
    if (typeof schema.description !== "string" || !schema.description.trim()) {
      fail(`${dirName}/schema.json`, "Missing non-empty `description`.");
    }
    if (typeof schema.reactComponent !== "string" || !schema.reactComponent.trim()) {
      fail(`${dirName}/schema.json`, "Missing non-empty `reactComponent`.");
    }
    if (
      !Array.isArray(schema.surface) ||
      schema.surface.length === 0 ||
      schema.surface.some((s) => !VALID_SURFACES.has(s))
    ) {
      fail(`${dirName}/schema.json`, '`surface` must be a non-empty array of "landing" | "inner".');
    }
    if (typeof schema.lcpSafe !== "boolean") {
      fail(`${dirName}/schema.json`, "`lcpSafe` must be a boolean.");
    }
    if (typeof schema.mediaQuery !== "string" || !schema.mediaQuery.trim()) {
      fail(`${dirName}/schema.json`, "`mediaQuery` must be a non-empty string.");
    }
    if (!Array.isArray(schema.plugins)) {
      fail(`${dirName}/schema.json`, "`plugins` must be an array of strings.");
    }

    const schemaDefaults = {};
    if (!schema.properties || typeof schema.properties !== "object") {
      fail(`${dirName}/schema.json`, "`properties` must be an object.");
    } else {
      for (const [propName, propDef] of Object.entries(schema.properties)) {
        if (!propDef || typeof propDef !== "object" || !("default" in propDef)) {
          fail(`${dirName}/schema.json`, `Property "${propName}" must declare a \`default\`.`);
          continue;
        }
        schemaDefaults[propName] = propDef.default;
      }
    }

    // 2. Classic-script vm.Script parse + AST scan on preview.js
    const previewSource = fs.readFileSync(previewPath, "utf-8");
    try {
      new vm.Script(previewSource, { filename: previewPath });
    } catch (err) {
      fail(`${dirName}/preview.js`, `Classic-script vm.Script parse failed: ${err.message}`);
    }

    const previewAst = ts.createSourceFile(
      previewPath,
      previewSource,
      ts.ScriptTarget.ES2022,
      true,
      ts.ScriptKind.JS,
    );
    scanTweenVarsForLayoutProps(previewAst, `${dirName}/preview.js`);
    const { defaultsMap: previewDefaults, registeredMediaQuery } = extractPreviewMetadata(
      previewAst,
      dirName,
      `${dirName}/preview.js`,
    );

    if (registeredMediaQuery && registeredMediaQuery !== schema.mediaQuery) {
      fail(
        `${dirName}/preview.js`,
        `mediaQuery "${registeredMediaQuery}" does not match schema.json "${schema.mediaQuery}".`,
      );
    }

    previewFilesForJsmin.push({ id: dirName, path: previewPath });

    // 3. React contract & AST scan on Effect.tsx
    const reactSource = fs.readFileSync(reactPath, "utf-8");
    const reactAst = ts.createSourceFile(
      reactPath,
      reactSource,
      ts.ScriptTarget.ES2022,
      true,
      ts.ScriptKind.TSX,
    );
    scanTweenVarsForLayoutProps(reactAst, `${dirName}/Effect.tsx`);
    const { propDefaults: reactDefaults } = extractReactMetadata(
      reactAst,
      schema.reactComponent,
      reactSource,
      `${dirName}/Effect.tsx`,
    );

    // 4. 3-way option/default parity
    if (previewDefaults && reactDefaults) {
      assertThreeWayParity(dirName, schemaDefaults, previewDefaults, reactDefaults);
    }

    // 5. Barrel export check
    if (indexSource && schema.reactComponent && !indexSource.includes(schema.reactComponent)) {
      fail("index.ts", `Missing export for component "${schema.reactComponent}" (${dirName}).`);
    }

    catalogEffects.push({
      id: schema.id,
      name: schema.name,
      description: schema.description,
      reactComponent: schema.reactComponent,
      importPath: `./${schema.id}/Effect`,
      surface: schema.surface,
      lcpSafe: schema.lcpSafe,
      mediaQuery: schema.mediaQuery,
      plugins: schema.plugins,
      properties: schema.properties,
    });
  }

  // 6. Python jsmin verification
  const jsminResult = runPythonJsminBatch(previewFilesForJsmin);

  // 7. Strict TypeScript check
  runTypecheck();

  for (const w of warnings) {
    console.warn(`WARN  ${w}`);
  }

  if (errors.length > 0) {
    console.error(`\nGSAP library validation FAILED (${errors.length} error(s)):\n`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const catalog = {
    version: "1.0.0",
    gsapVersion: GSAP_VERSION,
    runtime: {
      sharedFiles: ["library/gsap/_shared/gsap-runtime.ts"],
      npmDependencies: {
        gsap: GSAP_VERSION,
        "@gsap/react": "^2.1.2",
      },
      cdn: {
        core: `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VERSION}/dist/gsap.min.js`,
        scrollTrigger: `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VERSION}/dist/ScrollTrigger.min.js`,
        splitText: `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VERSION}/dist/SplitText.min.js`,
      },
    },
    effects: catalogEffects,
  };

  fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`, "utf-8");

  console.log(
    `OK  Validated ${catalogEffects.length} paired GSAP effects ` +
      `(3-way parity, vm.Script, jsmin=${jsminResult.status}, AST layout scan, React contract, tsc --noEmit).`,
  );
  console.log(`OK  Generated ${path.relative(ROOT_DIR, CATALOG_PATH)}`);
}

main();
