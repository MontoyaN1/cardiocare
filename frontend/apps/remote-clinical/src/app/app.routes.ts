import { Routes } from '@angular/router';
import { ClinicalHome } from './clinical-home';

/** Rutas del dominio clínico. El shell las monta bajo `/clinical`; en modo independiente van en la raíz. */
export const routes: Routes = [{ path: '', component: ClinicalHome }];
