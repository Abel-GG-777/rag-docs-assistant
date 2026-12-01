import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chunkDocuments, retrieve } from '../src/retrieval.js';
import { answerQuestion } from '../src/rag.js';
import { createGenerator } from '../src/model.js';

const documents = JSON.parse(readFileSync(new URL('../public/examples.json', import.meta.url), 'utf8'));
const question = '¿Cuál es el plazo para solicitar un reembolso?';

test('recupera la fuente más relevante y normaliza las tildes', () => {
  assert.equal(retrieve(question, documents)[0].name, 'politica-de-reembolsos.txt');
  assert.equal(retrieve('¿Cual es el horario de recojo?', documents)[0].name, 'envios-y-recojo.md');
  assert.deepEqual(retrieve('¿Dónde queda Saturno?', documents), []);
});

test('divide el texto sin perder los extremos y limita los fragmentos largos', () => {
  const text = `inicio ${'palabra '.repeat(180)}final ${'x'.repeat(3500)}`;
  const chunks = chunkDocuments([{ name: 'texto.txt', text }]);
  assert.ok(chunks.length > 2);
  assert.match(chunks[0].text, /^inicio /);
  assert.ok(chunks.some((chunk) => chunk.text.includes(' final ')));
  assert.ok(chunks.every((chunk) => chunk.text.length <= 900));
  assert.ok(chunks.map((chunk) => chunk.text).join('').replace(/[^x]/g, '').length >= 3500);
});

test('omite la inferencia sin coincidencias y valida las citas', async () => {
  const missing = await answerQuestion({ question: '¿Dónde queda Saturno?', documents }, () => assert.fail('Se llamó al modelo sin evidencia'));
  assert.equal(missing.status, 'no_evidence');
  const refusal = await answerQuestion({ question, documents }, async () => 'SIN_BASE');
  assert.equal(refusal.status, 'no_evidence');
  const invalid = await answerQuestion({ question, documents }, async () => 'Cita inexistente [9].');
  assert.equal(invalid.status, 'sources_only');
  assert.equal(invalid.sources[0].id, 1);
  const uncited = await answerQuestion({ question, documents }, async () => 'El plazo es de 14 días.');
  assert.equal(uncited.answer, 'El plazo es de 14 días. [1]');
  const ambiguous = await answerQuestion({ question: '¿Cuántos días tarda el reembolso?', documents }, async () => 'El plazo es de 14 días.');
  assert.equal(ambiguous.sources.length, 2);
  assert.equal(ambiguous.status, 'sources_only');
});

test('envía los fragmentos al generador y reutiliza el modelo', async () => {
  let modelLoads = 0;
  const generate = createGenerator(async (task, modelId, options) => {
    modelLoads += 1;
    assert.equal(task, 'text-generation');
    assert.match(modelId, /Qwen2\.5/);
    assert.equal(options.device, 'wasm');
    return async (messages) => {
      assert.match(messages[1].content, /14 días calendario/);
      return [{ generated_text: [...messages, { role: 'assistant', content: 'El plazo es de 14 días calendario [1].' }] }];
    };
  });
  const result = await answerQuestion({ question, documents }, generate);
  assert.equal(result.status, 'answered');
  assert.equal(result.answer, 'El plazo es de 14 días calendario [1].');
  assert.equal(result.sources[0].name, 'politica-de-reembolsos.txt');
  await answerQuestion({ question, documents }, generate);
  assert.equal(modelLoads, 1);
});
