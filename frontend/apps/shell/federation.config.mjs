import { withNativeFederation, fromPackageJson, mappingsFromWorkspace } from '@angular-architects/native-federation/config';

export default withNativeFederation({
  name: 'shell',

  // Angular y dependencias reactivas como singleton (una sola instancia de @angular/core).
  shared: fromPackageJson().patch(['@angular/*'], { includeSecondaries: { keepAll: true } }),

  // Librería interna compartida: una sola instancia entre shell y remotes.
  sharedMappings: mappingsFromWorkspace({ singleton: true }).filter(['@cardiocare/*']).get(),

  skip: ['rxjs/ajax', 'rxjs/fetch', 'rxjs/testing', 'rxjs/webSocket'],

  features: {
    denseChunking: true,
    denseExternals: true,
    strictImports: false,
  },
});
