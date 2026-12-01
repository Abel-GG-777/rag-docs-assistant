import { env, pipeline } from './vendor/transformers.web.min.js';
import { createGenerator } from './model.js';
import { answerQuestion } from './rag.js';

env.allowLocalModels = false;
env.useBrowserCache = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;

const generate = createGenerator(pipeline, (event) => {
  if (event.status === 'progress' && event.file?.endsWith('.onnx') && Number.isFinite(event.progress)) {
    self.postMessage({ progress: Math.round(event.progress) });
  } else if (event.status === 'ready') {
    self.postMessage({ progress: 100 });
  }
});

self.addEventListener('message', async ({ data }) => {
  try {
    self.postMessage({ result: await answerQuestion(data, generate) });
  } catch (error) {
    console.error(error);
    self.postMessage({ error: 'No se pudo ejecutar el modelo. Comprueba tu conexión o prueba en un navegador de escritorio actualizado.' });
  }
});
