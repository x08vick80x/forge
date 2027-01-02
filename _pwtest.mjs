import { chromium } from 'playwright';
const b = await chromium.launch();
console.log('launched ok');
await b.close();
