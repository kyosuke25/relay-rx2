const fs = require("fs"),
  path = require("path"),
  esbuild = require("esbuild");
const dir = path.dirname(require.resolve("onnxruntime-web/wasm"));
const worker = esbuild.buildSync({
  entryPoints: ["ai/worker.js"],
  bundle: true,
  platform: "browser",
  format: "iife",
  define: {
    "location.origin": '"https://relay.invalid"',
    "import.meta.url": '"https://relay.invalid/runtime.js"',
  },
  write: false,
  minify: true,
  nodePaths: process.env.NODE_PATH ? [process.env.NODE_PATH] : [],
}).outputFiles[0].text;
const wasm = fs
  .readFileSync(dir + "/ort-wasm-simd-threaded.wasm")
  .toString("base64");
fs.writeFileSync(
  "ai/runtime.js",
  "window.relayAI=" + JSON.stringify({ worker, wasm }),
);
const model = fs.readFileSync(process.argv[2]);
const file = fs.openSync("ai/model.js", "w");
fs.writeSync(file, "window.relayModel=new Uint8Array(" + model.length + ");\n");
for (let i = 0; i < model.length; i += 1048576)
  fs.writeSync(
    file,
    'relayModel.set(decode64("' +
      model.subarray(i, i + 1048576).toString("base64") +
      '"),' +
      i +
      ");\n",
  );
fs.closeSync(file);
