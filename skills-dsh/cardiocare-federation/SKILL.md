---
name: cardiocare-federation
description: "Configurar, depurar o extender los microfrontends Angular 22 de CardioCare con Native Federation (Shell + Remotes): carga de remotes, shared dependencies, puertos, URLs por entorno y fallos típicos. Usar al tocar federation.config, remoteEntry, shared deps, Ingress de remotes, o cuando un remote falla dentro del shell."
---

# CardioCare — Native Federation (Angular 22)

Contexto: Shell en 4200 + Remotes por dominio: clinical 4201, care 4202, shifts 4203, admin 4204. CardioCare AI es una ruta (shell o clinical), no un quinto remote.

## Reglas

1. Usar `@angular-architects/native-federation` 22.x con el builder esbuild de Angular. NO usar el plugin webpack `@angular-architects/module-federation`: no aplica a Angular 22.
2. Angular y sus dependencias reactivas van como **singleton** en `shared`: una sola instancia de `@angular/core`, `@angular/common`, `@angular/router` y RxJS. Agregar una dependencia nueva exige revisar la lista de `shared` en shell y remotes al tiempo; dos instancias de core es el fallo clásico (componentes que no se instancian o DI roto).
3. Un remote no importa código de otro. Comunicación entre remotes solo por eventos/contratos explícitos o servicios acotados del shell. Prohibido estado global indiscriminado.
4. Las URLs de los `remoteEntry` se configuran por entorno (archivo de configuración, no hardcode): en dev son localhost:420x; en Kubernetes deben salir del Ingress. Este punto rompe la fase 8 si se hardcodea.
5. Carga dinámica de remotes en runtime según lo resuelva el shell (anexo §17.3); el menú del shell se arma de los manifest, no de imports estáticos.
6. Formularios con Signal Forms; componentes standalone con OnPush; `resource`/`httpResource` para datos asíncronos (estables en Angular 22).
7. Consumo de datos solo vía tipos derivados de `contracts/openapi.yaml`; sin endpoint real, fixtures con la misma forma (jamás inventar endpoints).
8. Rutas del shell con `loadChildren` de un remote se protegen con **`canMatch`** (`permissionMatch`), no `canActivate`: este corre después de cargar el remote, así que el código de un módulo no autorizado igual se descargaría. Verificado en navegador (B-1).

## Checklist al agregar o depurar un remote

- [ ] `federation.config.js` del remote declara `exposes` correctos y nombre único.
- [ ] El shell lo resuelve por su manifest/URL de entorno y navega sus rutas con prefijo propio.
- [ ] El remote compila y corre SOLO (sin shell) en su puerto: es el requisito "probar individualmente" (§25).
- [ ] Una sola instancia de `@angular/core` en el bundle compartido (verificar en devtools/network).
- [ ] Estados de carga/error/vacío presentes; sin datos clínicos en consola.
- [ ] Estilos y tokens de diseño tomados del `shared` del shell, no duplicados (detalle CSS/responsive: skill `cardiocare-ui`).

Fallo típico: "funciona en el remote solo pero en blanco dentro del shell" → casi siempre versión de Angular distinta entre shell y remote, o `shared` mal declarado. Alinear versiones exactas antes de tocar código.

Lectura mínima: solo el app tocado + configs federation + `shared` relevante. Protocolo: `cardiocare-contexto`.
