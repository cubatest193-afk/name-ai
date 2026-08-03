const fs = require('fs');
let code = fs.readFileSync('utils/unsensor-ai.ts', 'utf-8');
code = code.replace(
  "import { fileURLToPath } from 'url';",
  ""
);
code = code.replace(
  "const __filename = fileURLToPath(import.meta.url);\nconst __dirname = path.dirname(__filename);\n",
  ""
);
code = code.replace(
  "const BASE_DIR = __dirname;",
  "const BASE_DIR = process.cwd();"
);
fs.writeFileSync('utils/unsensor-ai.ts', code);
console.log('Patched utils/unsensor-ai.ts');
