export const MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';

export function createGenerator(pipeline, onProgress) {
  let loadingModel;

  return async function generate(messages) {
    loadingModel ??= pipeline('text-generation', MODEL_ID, {
      device: 'wasm',
      dtype: 'q8',
      revision: '22942cb7d7ba4cc81bb4673549ca4d4614469b5e',
      progress_callback: onProgress,
    }).catch((error) => {
      loadingModel = undefined;
      throw error;
    });

    const model = await loadingModel;
    const [result] = await model(messages, { max_new_tokens: 80, do_sample: false });
    return result.generated_text.at(-1).content;
  };
}
