import { Routes } from '@angular/router';
import { AdminHome } from './admin-home';

/** Rutas del dominio clínico. El shell las monta bajo `/clinical`; en modo independiente van en la raíz. */
export const routes: Routes = [{ path: '', component: AdminHome }];
