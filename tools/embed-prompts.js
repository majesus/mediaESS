/* Incrusta docs/prompt.md y docs/prompt_basico.md en assets/js/prompts.js (la consola no usa fetch, así que
 * funciona también abierta como archivo local). Ejecutar tras editar los prompts: node tools/embed-prompts.js */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, 'docs', f), 'utf8').trim() + '\n';
const out = '/* Generado por tools/embed-prompts.js a partir de docs/*.md; no editar a mano. */\nwindow.MEDIAESS_PROMPTS = ' +
  JSON.stringify({ 'docs/prompt.md': read('prompt.md'), 'docs/prompt_basico.md': read('prompt_basico.md') }, null, 1) + ';\n';
fs.writeFileSync(path.join(root, 'assets/js/prompts.js'), out);
console.log('assets/js/prompts.js actualizado');
