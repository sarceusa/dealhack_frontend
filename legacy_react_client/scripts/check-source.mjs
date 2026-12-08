import fs from 'node:fs';import path from 'node:path';
const required=['src/main.jsx','src/App.jsx','src/pages/DealWorkspace.jsx','src/pages/InterviewEditor.jsx','src/pages/SellerPortal.jsx','src/styles.css'];
for(const f of required){const full=path.resolve(f);if(!fs.existsSync(full)||fs.statSync(full).size<50)throw Error(`Missing source file: ${f}`);}
console.log('React source structure check passed. Use npm run build for a real compiler check after installing dependencies.');
