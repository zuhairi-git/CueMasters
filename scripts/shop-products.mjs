// The products to make in Play Console, from the prices in src/shop-goods.ts: writes play-store/products.md, or prints them with --json.
// Google Play charges what is set in Play Console, not what is written in the code: after a price changes here, change it there too.
import { writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const { outputFiles: [{ text }] } = await build({
  stdin: { contents: "export * from './src/shop-goods'; export { everyone } from './src/avatar-art';", resolveDir: new URL('..', import.meta.url).pathname.replace(/^\/(?=\w:)/, ''), loader: 'ts' },
  bundle: true, write: false, format: 'esm', logLevel: 'error',
});
const { everyone, members, figurePrice, figureProduct, packProduct, packs, isFree } = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
const dollars = value => '$' + value.toFixed(2);
export const products = [
  ...everyone.map(({ name }, member) => ({
    id: figureProduct(member), name, price: dollars(figurePrice.usd),
    description: isFree(member, 0) ? `Nine more outfits for ${name}, for every season.` : `${name} for your table, with 10 outfits for every season.`,
  })),
  ...packs.map(pack => ({ id: packProduct(pack), name: pack.name, price: dollars(pack.usd), description: `${pack.to - pack.from} figures at once, with all 10 outfits for each of them.` })),
];
if (process.argv.includes('--json')) console.log(JSON.stringify(products, null, 2));
else {
  await writeFile(new URL('../play-store/products.md', import.meta.url), `# Products of the shop

Written by \`node scripts/shop-products.mjs\` from \`src/shop-goods.ts\`. Do not edit it by hand.

Every one is a one-time product with one **buy** option, which has to be **activated**: a draft is not for sale. They are bought once and kept, never used up.
Play Console offers products only after a build with the billing library was uploaded. A product id can never be changed, nor used again once deleted.
Prices are US dollars before tax; Play Console works out the other countries.

| Product id | Name | Description | Price |
|---|---|---|---|
${products.map(({ id, name, description, price }) => `| \`${id}\` | ${name} | ${description} | ${price} |`).join('\n')}
`);
  console.log(products.length + ' products in play-store/products.md');
}
