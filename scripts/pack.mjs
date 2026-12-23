import { build } from 'esbuild'

/** Puts a server file with all its libraries into one file, the way it runs on Vercel. */
export const pack = (entry, outfile) => build({
  entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', target: 'node22',
  external: ['@electric-sql/pglite', 'pg-native'],
  // Own names, because a library may declare `createRequire` itself.
  banner: { js: "import { createRequire as createRequireForPack } from 'node:module'; const require = createRequireForPack(import.meta.url);" },
})
