import { Routes } from '@angular/router';
import { permissionGuard } from '@cardiocare/shared';
import { AdminHome } from './admin-home';

/** Rutas de administración; el shell las monta bajo /admin y solo para el rol ADMIN. */
export const routes: Routes = [{ path: '', component: AdminHome, canActivate: [permissionGuard({ roles: ['ADMIN'] })] }];
