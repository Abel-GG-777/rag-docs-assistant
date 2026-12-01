const fileInput = document.querySelector('#files');
const exampleButton = document.querySelector('#load-example');
const emptyDocuments = document.querySelector('#empty-documents');
const documentList = document.querySelector('#document-list');
const documentStatus = document.querySelector('#document-status');
const question = document.querySelector('#question');
const questionForm = document.querySelector('#question-form');
const askButton = document.querySelector('#ask');
const queryStatus = document.querySelector('#query-status');
const result = document.querySelector('#result');
const answer = document.querySelector('#answer');
const evidence = document.querySelector('#evidence');
const sources = document.querySelector('#sources');

let documents = [];
let worker;

function ask(prompt) {
  worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) {
        queryStatus.textContent = data.progress < 100
          ? `Descargando el modelo… ${data.progress}%`
          : 'Preparando la respuesta…';
      } else if (data.error) {
        reject(new Error(data.error));
      } else {
        resolve(data.result);
      }
    };
    worker.onerror = (event) => {
      console.error('Error al iniciar el motor RAG:', event.message);
      worker.terminate();
      worker = undefined;
      reject(new Error('No se pudo iniciar el modelo en este navegador.'));
    };
    worker.postMessage({ question: prompt, documents });
  });
}

function setBusy(busy) {
  fileInput.disabled = busy;
  exampleButton.disabled = busy;
  askButton.disabled = busy || documents.length === 0;
}

function showDocuments(nextDocuments) {
  documents = nextDocuments;
  documentList.replaceChildren();
  for (const { name } of documents) {
    const item = document.createElement('li');
    item.textContent = name;
    documentList.append(item);
  }
  documentList.hidden = documents.length === 0;
  emptyDocuments.hidden = documents.length > 0;
  result.hidden = true;
  queryStatus.textContent = '';
}

fileInput.addEventListener('change', async () => {
  const selected = [...fileInput.files];
  if (selected.length === 0) return;
  setBusy(true);
  documentStatus.textContent = '';
  try {
    if (selected.length > 3 || selected.some((file) => !/\.(txt|md)$/i.test(file.name) || file.size > 40_000 || file.name.length > 120)) {
      throw new Error('Selecciona hasta 3 archivos TXT o MD de hasta 40 KB cada uno. Usa nombres de hasta 120 caracteres.');
    }
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const loaded = await Promise.all(selected.map(async (file) => {
      let text;
      try {
        text = decoder.decode(await file.arrayBuffer()).trim();
      } catch {
        throw new Error(`Guarda ${file.name} en UTF-8 y vuelve a seleccionarlo.`);
      }
      if (!text) throw new Error(`${file.name} está vacío.`);
      return { name: file.name, text };
    }));
    showDocuments(loaded);
    documentStatus.textContent = 'Archivos listos para consultar.';
  } catch (error) {
    documentStatus.textContent = error.message;
  } finally {
    fileInput.value = '';
    setBusy(false);
  }
});

exampleButton.addEventListener('click', async () => {
  setBusy(true);
  documentStatus.textContent = '';
  try {
    const response = await fetch('./examples.json');
    if (!response.ok) throw new Error();
    showDocuments(await response.json());
    question.value = '¿Cuál es el plazo para solicitar un reembolso?';
    question.focus();
    documentStatus.textContent = 'Ejemplo cargado.';
  } catch {
    documentStatus.textContent = 'No se pudo cargar el ejemplo. Vuelve a intentarlo.';
  } finally {
    setBusy(false);
  }
});

questionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (askButton.disabled) return;
  const prompt = question.value.trim();
  if (!prompt) {
    queryStatus.textContent = 'Escribe una pregunta.';
    question.focus();
    return;
  }
  setBusy(true);
  question.readOnly = true;
  result.hidden = true;
  queryStatus.textContent = 'Buscando fragmentos y preparando la respuesta…';
  try {
    const data = await ask(prompt);
    answer.textContent = data.answer;
    sources.replaceChildren();
    for (const source of data.sources) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      const text = document.createElement('p');
      summary.textContent = `[${source.id}] ${source.name} · fragmento ${source.section}`;
      text.textContent = source.text;
      details.append(summary, text);
      sources.append(details);
    }
    evidence.hidden = data.sources.length === 0;
    queryStatus.textContent = '';
    result.hidden = false;
  } catch (error) {
    queryStatus.textContent = error.message || 'No se pudo completar la consulta.';
  } finally {
    question.readOnly = false;
    setBusy(false);
  }
});
