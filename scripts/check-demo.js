import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const site = `${process.argv[2].replace(/\/$/, '')}/`;
const release = await fetch(new URL(`release.json?sha=${process.env.GITHUB_SHA}`, site));
assert.equal(release.status, 200);
assert.equal((await release.json()).sha, process.env.GITHUB_SHA);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text());
  });
  await page.goto(site);
  await page.getByRole('button', { name: 'Cargar ejemplo' }).click();
  await page.getByText('Ejemplo cargado.', { exact: true }).waitFor();
  const question = page.getByRole('textbox', { name: 'Tu pregunta' });
  const ask = page.getByRole('button', { name: 'Consultar documentos' });
  const inferenceError = page.locator('#query-status').filter({ hasText: 'No se pudo' });
  const result = page.locator('#result');
  await question.fill('¿Dónde queda Saturno?');
  await ask.click();
  await result.or(inferenceError).waitFor();
  assert.equal(await inferenceError.count(), 0, await page.locator('#query-status').textContent());
  assert.equal(await page.locator('#answer').innerText(), 'No encontré información suficiente para responder en los documentos.');
  await question.fill('¿Cuál es el plazo para solicitar un reembolso?');
  await ask.click();
  await result.or(inferenceError).waitFor({ timeout: 480_000 });
  assert.equal(await inferenceError.count(), 0, await page.locator('#query-status').textContent());
  const answer = await page.locator('#answer').innerText();
  assert.match(answer, /\b14\s+d[ií]as\b/iu);
  assert.match(answer, /\[1\]/);
  await page.getByText('[1] politica-de-reembolsos.txt · fragmento 1', { exact: true }).click();
  await page.locator('#sources p').filter({ hasText: '14 días calendario desde la entrega del pedido' }).waitFor();
  console.log(answer);
} finally {
  await browser.close();
}
