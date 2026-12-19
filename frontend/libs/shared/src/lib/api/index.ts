import type { components } from './schema';

/**
 * Tipos derivados de `contracts/openapi.yaml` (generados con `npm run api:types`).
 * Nunca se escriben a mano: si falta un campo, se corrige el contrato (PR) y se regenera.
 */
export type { components, paths } from './schema';

type Schemas = components['schemas'];

export type ProblemDetail = Schemas['ProblemDetail'];
export type LoginRequest = Schemas['LoginRequest'];
export type TokenResponse = Schemas['TokenResponse'];
export type UserSession = Schemas['UserSession'];

export type Paciente = Schemas['PacienteDetalle'];
export type PacienteNuevo = Schemas['PacienteNuevo'];
export type PaginaPacientes = Schemas['PaginaPacientes'];

export type Episodio = Schemas['EpisodioDetalle'];
export type EpisodioNuevo = Schemas['EpisodioNuevo'];
export type EstadoEpisodio = Schemas['EstadoEpisodio'];
export type PaginaEpisodios = Schemas['PaginaEpisodios'];
export type AltaNueva = Schemas['AltaNueva'];
export type Alta = Schemas['AltaDetalle'];

export type Tarea = Schemas['TareaDetalle'];
export type TareaNueva = Schemas['TareaNueva'];
export type TareaEdicion = Schemas['TareaEdicion'];
export type EstadoTarea = Schemas['EstadoTarea'];
export type CambioEstadoTarea = Schemas['CambioEstadoTarea'];
export type PaginaTareas = Schemas['PaginaTareas'];

export type Turno = Schemas['TurnoDetalle'];
export type TurnoNuevo = Schemas['TurnoNuevo'];
export type TurnoActualizacion = Schemas['TurnoNuevo'];
export type AsignacionTurno = Schemas['AsignacionTurno'];
export type AsignacionTurnoDetalle = Schemas['AsignacionTurnoDetalle'];
export type ProfesionalTurno = Schemas['ProfesionalTurno'];
export type PaginaTurnos = Schemas['PaginaTurnos'];

export type Handover = Schemas['HandoverDetalle'];
export type HandoverNuevo = Schemas['HandoverNuevo'];
export type ConfirmacionHandover = Schemas['ConfirmacionHandover'];
export type PaginaHandovers = Schemas['PaginaHandovers'];

export type RegistroVital = Schemas['RegistroVitalDetalle'];
export type RegistroVitalNuevo = Schemas['RegistroVitalNuevo'];
export type PaginaRegistrosVitales = Schemas['PaginaRegistrosVitales'];
export type RegistroVitalCorreccion = Schemas['RegistroVitalCorreccion'];
export type Anulacion = Schemas['Anulacion'];

export type Nota = Schemas['NotaDetalle'];
export type NotaNueva = Schemas['NotaNueva'];
export type NotaCorreccion = Schemas['NotaCorreccion'];
export type PaginaNotas = Schemas['PaginaNotas'];

export type AiBorrador = Schemas['AiBorrador'];
export type AiSeccion = Schemas['AiSeccion'];
export type AiItem = Schemas['AiItem'];
export type AiFuente = Schemas['AiFuente'];
