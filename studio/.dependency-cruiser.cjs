/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-deep-imports-from-app',
      severity: 'error',
      comment:
        'src/app/ must import src/packages/<pkg>/* root entrypoints only, never src/packages/<pkg>/<subfolder>/*.',
      from: {
        path: '^src/app/',
      },
      to: {
        path: '^src/packages/[^/]+/.+/.+',
      },
    },
    {
      name: 'no-deep-imports-between-packages',
      severity: 'error',
      comment:
        'Packages must import other packages via src/packages/<pkg>/* root entrypoints only, never src/packages/<pkg>/<subfolder>/*.',
      from: {
        path: '^src/packages/([^/]+)/',
      },
      to: {
        path: '^src/packages/[^/]+/.+/.+',
        pathNot: '^src/packages/$1/',
      },
    },
    {
      name: 'tests-through-entrypoints',
      severity: 'error',
      comment:
        'Tests under src/packages/<pkg>/tests/ must import package root entrypoints and their own tests/ fixtures only, never any lib/ internals.',
      from: {
        path: '^src/packages/([^/]+)/tests/',
      },
      to: {
        path: '^src/packages/[^/]+/.+/.+',
        pathNot: '^src/packages/$1/tests/',
      },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies are forbidden under src/.',
      from: {
        path: '^src/',
      },
      to: {
        circular: true,
      },
    },
    {
      name: 'no-orphans-in-packages',
      severity: 'warn',
      comment:
        'Warn on orphan modules under src/packages/*/lib/ that are not referenced by any entrypoint.',
      from: {
        orphan: true,
        path: '^src/packages/[^/]+/lib/',
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: 'tsconfig.json',
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
    reporterOptions: {
      text: {
        highlightFocused: true,
      },
    },
  },
};
