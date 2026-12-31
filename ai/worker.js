import * as ort from "onnxruntime-web/wasm";
import { DemucsProcessor } from "demucs-web";
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
const model = new DemucsProcessor({
  ort,
  sessionOptions: { executionProviders: ["wasm"] },
  onProgress: ({ currentSegment }) => postMessage({ progress: currentSegment }),
});
onmessage = async ({ data }) => {
  try {
    if (data.model) {
      ort.env.wasm.wasmBinary = data.wasm;
      await model.loadModel(data.model);
    }
    const result = await model.separate(...data.pcm);
    const stems = ["vocals", "drums", "bass", "other"].flatMap((k) => [
      result[k].left,
      result[k].right,
    ]);
    postMessage(
      { stems },
      stems.map((a) => a.buffer),
    );
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
