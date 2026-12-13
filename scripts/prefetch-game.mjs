// The lobby only imports the game (src/main.ts, Babylon and all) once a mode is tapped, and importing it early
// would run its side effects. A prefetch hint lets the browser fetch those chunks at idle priority after the
// lobby has loaded, so the tap finds them in the HTTP cache instead of starting a 6 MB download.

const normalise = id => id.replaceAll('\\', '/');

/** The chunk for `entry` and its static imports that no entry chunk already loads, with their CSS. */
export function prefetchFiles(bundle, entry = '/src/main.ts') {
  const chunks = Object.values(bundle).filter(file => file.type === 'chunk');
  const byName = new Map(chunks.map(chunk => [chunk.fileName, chunk]));
  const reach = start => {
    const seen = new Set();
    const visit = name => {
      if (seen.has(name) || !byName.has(name)) return;
      seen.add(name);
      for (const imported of byName.get(name).imports) visit(imported);
    };
    for (const chunk of start) visit(chunk.fileName);
    return seen;
  };
  // Rollup can leave a dynamic entry without a facade, so look for the module itself.
  const game = chunks.find(chunk => [chunk.facadeModuleId, ...(chunk.moduleIds ?? [])]
    .some(id => id && normalise(id).endsWith(entry)));
  if (!game) return { scripts: [], styles: [] };
  const loaded = reach(chunks.filter(chunk => chunk.isEntry));
  const loadedCss = new Set([...loaded].flatMap(name => [...(byName.get(name).viteMetadata?.importedCss ?? [])]));
  const scripts = [...reach([game])].filter(name => !loaded.has(name));
  const styles = [...new Set(scripts.flatMap(name => [...(byName.get(name).viteMetadata?.importedCss ?? [])]))]
    .filter(name => !loadedCss.has(name));
  return { scripts, styles };
}

/** Adds `<link rel="prefetch">` for the game chunks to the built index.html. */
export function prefetchGame(entry = '/src/main.ts') {
  let base = './';
  return {
    name: 'cue-prefetch-game',
    apply: 'build',
    configResolved(config) { base = config.base || './'; },
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        if (!context.bundle) return;
        const { scripts, styles } = prefetchFiles(context.bundle, entry);
        const link = (file, as) => ({
          tag: 'link',
          attrs: { rel: 'prefetch', as, crossorigin: true, href: base + file },
          injectTo: 'head',
        });
        return [...scripts.map(file => link(file, 'script')), ...styles.map(file => link(file, 'style'))];
      },
    },
  };
}
