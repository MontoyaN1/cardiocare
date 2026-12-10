import { Routes } from '@angular/router';
import { CareHome } from './care-home';

/** Rutas del dominio clínico. El shell las monta bajo `/clinical`; en modo independiente van en la raíz. */
export const routes: Routes = [{ path: '', component: CareHome }];
