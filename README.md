# Asistente de documentos con RAG

Consulta archivos TXT o Markdown en español. La aplicación busca con BM25 los fragmentos que coinciden con tu pregunta, genera una respuesta con Qwen2.5 y muestra los fragmentos citados. La búsqueda y la generación se ejecutan en un Web Worker en el navegador.

[Abrir la demo pública](https://abel-gg-777.github.io/rag-docs-assistant/)

## Probar la demo

1. Selecciona **Cargar ejemplo** para usar dos documentos de una tienda ficticia.
2. Pulsa **Consultar documentos** con la pregunta sobre el plazo de reembolso. La política indica 14 días calendario desde la entrega.
3. Abre la fuente `[1]` para leer el fragmento. Prueba otra pregunta, como «¿Dónde queda Saturno?», para ver la respuesta cuando no hay coincidencias.

También puedes cargar hasta tres archivos TXT o Markdown en UTF-8, de hasta 40 KB cada uno. La app no sube los documentos. La primera consulta con coincidencias descarga los pesos del modelo de Hugging Face, unos 512 MB. El modelo se reutiliza en la pestaña abierta y la caché de modelos de la app está desactivada. Usa un navegador de escritorio actualizado para la inferencia WebAssembly.

## Ejecutar en local

Requiere Node.js 22 o superior.

```bash
npm ci --ignore-scripts
npm test
npm start
```

Abre [localhost:7860](http://localhost:7860). `npm run build` genera el sitio en `.cache/site`.

## Despliegue automatizado

El flujo de GitHub Actions se ejecuta con cada cambio en `main`. Corre las pruebas de Node.js, construye el sitio y lo publica en GitHub Pages. Después abre la versión publicada con Chromium, verifica el SHA y comprueba que la respuesta al ejemplo incluye el plazo y la cita a su fuente. El sitio usa archivos estáticos y descarga los pesos desde Hugging Face durante la primera consulta con evidencia.

[Ver las ejecuciones de GitHub Actions](https://github.com/Abel-GG-777/rag-docs-assistant/actions/workflows/pages.yml)
