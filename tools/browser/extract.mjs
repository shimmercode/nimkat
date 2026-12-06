import chromium from '@sparticuz/chromium';
const p = await chromium.executablePath();
console.log('EXEC:', p);
console.log('ARGS count:', chromium.args.length);
