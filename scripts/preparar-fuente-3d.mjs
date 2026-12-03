import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const { readFont, fontName, fontToGlyphs } = await import(process.env.FONT_SDF_MODULE || '@mapka/font-sdf');
const fontPath = fileURLToPath(new URL('../fonts/IsidoraSemiBold.otf', import.meta.url));
const output = new URL('../fonts/glifos/Isidora%20SemiBold/', import.meta.url);
const font = await readFont(fontPath);
const { family, style } = fontName(font);
if (`${family} ${style}` !== 'Isidora SemiBold') throw new Error('La fuente no es Isidora SemiBold.');

const text = await readFile(new URL('./RedVial.js', import.meta.url), 'utf8');
const streets = JSON.parse(text.slice(text.indexOf('{')).trim().replace(/;\s*$/, ''));
const characters = new Set(streets.features.flatMap((feature) => [...(feature.properties.name || '')]));
const missing = [...characters].filter((character) => font.charToGlyph(character).index === 0);
if (missing.length) throw new Error(`La fuente no contiene estos caracteres: ${missing.join(' ')}`);

const ranges = new Set(Object.keys(font.encoding.cmap.glyphIndexMap)
	.map((codepoint) => Math.floor(Number(codepoint) / 256) * 256));
await mkdir(output, { recursive: true });
for (const start of [...ranges].sort((a, b) => a - b)) {
	const end = start + 255;
	await writeFile(new URL(`${start}-${end}.pbf`, output), fontToGlyphs(font, start, end));
	console.log(`Generado ${start}-${end}.pbf`);
}
