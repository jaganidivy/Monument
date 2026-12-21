const path = require("path");
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

const ROOT_DIR = __dirname;
const SRC_DIR = path.join(ROOT_DIR, "src");

function toPosix(filePath) {
  return filePath.replace(/\\/g, "/");
}

function getRelativeToRoot(absPath) {
  return toPosix(path.relative(ROOT_DIR, absPath));
}

function resolveImportTarget(source, filename) {
  if (source.startsWith("@/")) {
    return toPosix(path.relative(ROOT_DIR, path.join(SRC_DIR, source.slice(2))));
  }
  if (source.startsWith(".")) {
    return toPosix(path.relative(ROOT_DIR, path.resolve(path.dirname(filename), source)));
  }
  return null;
}

function getCallerFeature(relPath) {
  const match = relPath.match(/^src\/features\/([^/]+)\//);
  return match ? match[1] : null;
}

function getTargetFeature(relPath) {
  const match = relPath.match(/^src\/features\/([^/]+)(?:\/|$)/);
  return match ? match[1] : null;
}

const monumentBoundariesPlugin = {
  rules: {
    "layer-boundaries": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Enforce Monument layer boundaries (I3 Supabase isolation, shared leaf rule, thin app routes, no cross-feature imports).",
        },
        schema: [],
      },
      create(context) {
        const filename = context.filename || context.getFilename();
        if (!filename || filename === "<input>") {
          return {};
        }

        const callerRel = getRelativeToRoot(path.resolve(filename));
        const inApp = callerRel.startsWith("app/");
        const inData = callerRel.startsWith("src/data/");
        const inShared = callerRel.startsWith("src/shared/");
        const callerFeature = getCallerFeature(callerRel);

        function checkSource(node, source) {
          if (typeof source !== "string") {
            return;
          }

          // Rule 1 (I3): Only src/data/** may import @supabase/supabase-js.
          if (
            (source === "@supabase/supabase-js" ||
              source.startsWith("@supabase/supabase-js/")) &&
            !inData
          ) {
            context.report({
              node,
              message:
                "Invariant I3: only src/data/** may import @supabase/supabase-js.",
            });
            return;
          }

          const targetRel = resolveImportTarget(source, filename);
          if (!targetRel) {
            return;
          }

          // Rule 2 (shared leaf): src/shared/** must not import src/features/** or src/data/**.
          if (
            inShared &&
            (targetRel === "src/features" ||
              targetRel.startsWith("src/features/") ||
              targetRel === "src/data" ||
              targetRel.startsWith("src/data/"))
          ) {
            context.report({
              node,
              message:
                "Leaf rule: src/shared/** must not import from src/features/** or src/data/**.",
            });
            return;
          }

          // Rule 3 (thin routes): app/** must not import src/data/** directly.
          if (inApp && (targetRel === "src/data" || targetRel.startsWith("src/data/"))) {
            context.report({
              node,
              message:
                "Thin routes rule: app/** must not import from src/data/** directly.",
            });
            return;
          }

          // Rule 4 (no cross-feature imports): src/features/<A>/** -> src/features/<B>/**.
          if (callerFeature) {
            const targetFeature = getTargetFeature(targetRel);
            if (targetFeature && targetFeature !== callerFeature) {
              context.report({
                node,
                message: `Cross-feature import blocked: src/features/${callerFeature} must not import from src/features/${targetFeature}. Move shared code to src/shared/.`,
              });
            }
          }
        }

        return {
          ImportDeclaration(node) {
            checkSource(node.source, node.source.value);
          },
          ExportNamedDeclaration(node) {
            if (node.source) {
              checkSource(node.source, node.source.value);
            }
          },
          ExportAllDeclaration(node) {
            if (node.source) {
              checkSource(node.source, node.source.value);
            }
          },
          ImportExpression(node) {
            if (node.source && node.source.type === "Literal") {
              checkSource(node.source, node.source.value);
            }
          },
          CallExpression(node) {
            if (
              node.callee.type === "Identifier" &&
              node.callee.name === "require" &&
              node.arguments.length === 1 &&
              node.arguments[0].type === "Literal"
            ) {
              checkSource(node.arguments[0], node.arguments[0].value);
            }
          },
        };
      },
    },
  },
};

module.exports = defineConfig([
  {
    ignores: [
      "node_modules/**",
      ".expo/**",
      "android/**",
      "ios/**",
      "dist/**",
      "web-build/**",
      "docs/**",
      "monument-mobile-20x9/**",
      "supabase/**",
    ],
  },
  expoConfig,
  {
    files: ["eslint.config.js"],
    languageOptions: {
      globals: {
        __dirname: "readonly",
        module: "readonly",
        require: "readonly",
      },
    },
  },
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    plugins: {
      "monument-boundaries": monumentBoundariesPlugin,
    },
    rules: {
      "monument-boundaries/layer-boundaries": "error",
    },
  },
]);
