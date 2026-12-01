import { copyFile, mkdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('.cache/site/', root);
await mkdir(new URL('vendor/', output), { recursive: true });

const groups = {
  'public/': ['index.html', 'app.js', 'styles.css', 'examples.json'],
  'src/': ['worker.js', 'model.js', 'retrieval.js', 'rag.js'],
  'node_modules/@huggingface/transformers/dist/': [
    'transformers.web.min.js', 'ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm',
  ],
};

for (const [directory, files] of Object.entries(groups)) {
  const from = new URL(directory, root);
  const to = directory.startsWith('node_modules/') ? new URL('vendor/', output) : output;
  await Promise.all(files.map((file) => copyFile(new URL(file, from), new URL(file, to))));
}

await writeFile(new URL('release.json', output), JSON.stringify({ sha: process.env.GITHUB_SHA || 'local' }));
