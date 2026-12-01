import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { rollup } from "rollup";
import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import { transform } from "esbuild";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = resolve(__dirname, "..");
const outDir = resolve(rootDir, "dist", "backvoid-plugin");
const themesOutDir = resolve(rootDir, "dist", "themes");

const TS_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".jsx"]);

function esbuildTransformPlugin() {
  return {
    name: "esbuild-transform",
    async transform(code, id) {
      const ext = extname(id);
      if (!TS_EXTENSIONS.has(ext)) return null;

      const loader = ext.endsWith("x")
        ? ext.includes("t")
          ? "tsx"
          : "jsx"
        : "ts";

      const result = await transform(code, {
        loader,
        sourcefile: id,
        target: "es2019",
        jsx: "transform",
        jsxFactory: "React.createElement",
        jsxFragment: "React.Fragment",
      });

      return {
        code: result.code,
        map: result.map || null,
      };
    },
  };
}

function esbuildMinifyPlugin() {
  return {
    name: "esbuild-minify",
    async renderChunk(code) {
      const result = await transform(code, {
        minify: true,
        target: "es2019",
      });
      return {
        code: result.code,
        map: null,
      };
    },
  };
}

async function exportStandaloneThemes() {
  // Compile winterThemes.ts with esbuild in memory to extract standalone theme JSON files
  const srcPath = resolve(rootDir, "src", "themes", "winterThemes.ts");
  const tsSource = await readFile(srcPath, "utf8");
  const { code } = await transform(tsSource, {
    loader: "ts",
    format: "esm",
    target: "es2020",
  });

  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  const mod = await import(dataUrl);

  await mkdir(themesOutDir, { recursive: true });
  for (const theme of mod.WINTER_THEMES) {
    const themeJson = mod.toVendettaThemeJson(theme);
    const outFile = resolve(themesOutDir, `${theme.id}.json`);
    await writeFile(outFile, JSON.stringify(themeJson, null, 2), "utf8");
  }
  console.log(`Exported ${mod.WINTER_THEMES.length} standalone winter themes to dist/themes/`);
}

async function build() {
  await mkdir(outDir, { recursive: true });

  const manifestRaw = await readFile(resolve(rootDir, "manifest.json"), "utf8");
  const manifest = JSON.parse(manifestRaw);

  const bundle = await rollup({
    input: resolve(rootDir, manifest.main),
    external(id) {
      return id === "react" || id.startsWith("@vendetta");
    },
    onwarn(warning, warn) {
      if (warning.code === "MISSING_GLOBAL_NAME") return;
      warn(warning);
    },
    plugins: [
      nodeResolve({
        extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs", ".json"],
      }),
      commonjs(),
      esbuildTransformPlugin(),
      esbuildMinifyPlugin(),
    ],
  });

  const outJsPath = resolve(outDir, "index.js");

  await bundle.write({
    file: outJsPath,
    format: "iife",
    compact: true,
    exports: "named",
    globals(id) {
      if (id.startsWith("@vendetta")) {
        return id.substring(1).replace(/\//g, ".");
      }
      if (id === "react") {
        return "window.React";
      }
      return id;
    },
  });

  await bundle.close();

  const builtBytes = await readFile(outJsPath);
  const hash = createHash("sha256").update(builtBytes).digest("hex");

  const distManifest = {
    ...manifest,
    main: "index.js",
    hash,
  };

  await writeFile(
    resolve(outDir, "manifest.json"),
    JSON.stringify(distManifest, null, 2),
    "utf8"
  );

  await exportStandaloneThemes();

  console.log(`Built ${manifest.name} (${builtBytes.length} bytes)`);
  console.log(`SHA-256: ${hash}`);
  console.log(`Output:  ${outDir}`);
}

build().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});
