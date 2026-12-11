import { Routes } from '@angular/router';
import { permissionGuard } from '@cardiocare/shared';
import { CareHome } from './pages/care-home';
import { EpisodeCare } from './pages/episode-care';
import { TasksPage } from './pages/tasks-page';

const canFollow = permissionGuard({ permissions: ['vitals:read', 'notes:read', 'tasks:read', 'ai:read'] });
const canSeeTasks = permissionGuard({ permissions: ['tasks:read'] });

/** Rutas del dominio de cuidado; el shell las monta bajo /care. `tasks` y `episodes/:id` son más específicas que la raíz. */
export const routes: Routes = [
  { path: '', component: CareHome, canActivate: [canFollow] },
  { path: 'tasks', component: TasksPage, canActivate: [canSeeTasks] },
  { path: 'episodes/:id', component: EpisodeCare, canActivate: [canFollow] },
];
