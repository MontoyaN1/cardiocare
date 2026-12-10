import { withNativeFederation, fromPackageJson, mappingsFromWorkspace } from '@angular-architects/native-federation/config';

export default withNativeFederation({
  name: 'remote-clinical',

  // El shell monta estas rutas bajo /clinical.
  exposes: {
    './Routes': './apps/remote-clinical/src/app/app.routes.ts',
  },

  shared: fromPackageJson().patch(['@angular/*'], { includeSecondaries: { keepAll: true } }),

  sharedMappings: mappingsFromWorkspace({ singleton: true }).filter(['@cardiocare/*']).get(),

  skip: ['rxjs/ajax', 'rxjs/fetch', 'rxjs/testing', 'rxjs/webSocket'],

  features: {
    denseChunking: true,
    denseExternals: true,
    strictImports: false,
  },
});
