/** Libro de ayuda. Cada sección del panel lateral vive aquí para poder sumar capítulos después. */

export interface DocsNavItem {
  readonly id: string;
  readonly label: string;
  readonly group: string;
}

export interface RoleGuide {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly analogy: string;
  readonly summary: string;
  readonly day: readonly string[];
  readonly can: readonly string[];
  readonly cannot: readonly string[];
}

export interface ModuleGuide {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly steps: readonly string[];
  readonly tips: readonly string[];
  readonly related: readonly { id: string; label: string }[];
}

export const DOCS_NAV: readonly DocsNavItem[] = [
  { id: 'inicio', label: 'Cómo leer este libro', group: 'Empezar' },
  { id: 'roles', label: 'Qué es un rol', group: 'Roles' },
  { id: 'comparar', label: 'Comparar roles', group: 'Roles' },
  { id: 'admin', label: 'Administrador', group: 'Roles' },
  { id: 'jefe_enfermeria', label: 'Jefe de enfermería', group: 'Roles' },
  { id: 'enfermero', label: 'Enfermero', group: 'Roles' },
  { id: 'medico', label: 'Médico', group: 'Roles' },
  { id: 'clinico', label: 'Clínico', group: 'Módulos' },
  { id: 'cuidado', label: 'Cuidado', group: 'Módulos' },
  { id: 'turnos', label: 'Turnos', group: 'Módulos' },
  { id: 'entregas', label: 'Entregas SBAR', group: 'Módulos' },
  { id: 'administracion', label: 'Administración', group: 'Módulos' },
  { id: 'ia', label: 'CardioCare AI', group: 'Procesos' },
  { id: 'alta', label: 'Alta demostrativa', group: 'Procesos' },
];

export const ROLE_GUIDES: readonly RoleGuide[] = [
  {
    id: 'admin',
    code: 'ADMIN',
    name: 'Administrador',
    analogy:
      'Piense en el administrador como quien guarda el llavero del prototipo: entrega llaves, cambia cerraduras y también puede entrar a casi todas las salas.',
    summary:
      'Crea y mantiene las cuentas ficticias. Además puede usar las funciones clínicas, de turno y de alta que hoy existen en CardioCare.',
    day: [
      'Entra a Administración, revisa la tabla de usuarios y marca quién está conectado.',
      'Si alguien nuevo debe practicar el flujo, crea la cuenta y elige el rol según el trabajo que va a ensayar.',
      'Si una cuenta ya no debe usarse, la desactiva. El historial queda, porque los registros clínicos no se borran en silencio.',
    ],
    can: [
      'Consultar, crear, editar y desactivar usuarios, y asignarles un rol.',
      'Abrir Clínico para consultar y registrar pacientes y episodios.',
      'Registrar signos vitales, notas de evolución y actividades.',
      'Crear turnos, asignar personal, preparar una entrega y confirmar su recepción.',
      'Pedir un borrador de resumen a CardioCare AI y dejar la revisión humana.',
      'Autorizar el alta demostrativa y cerrar el episodio.',
    ],
    cannot: [
      'Borrar usuarios ni el rastro clínico: desactivar deja la cuenta inactiva.',
      'Desactivarse a sí mismo ni dejar el prototipo sin ningún administrador activo.',
      'Cargar datos reales de pacientes.',
    ],
  },
  {
    id: 'jefe_enfermeria',
    code: 'JEFE_ENFERMERIA',
    name: 'Jefe de enfermería',
    analogy:
      'Es quien arma el tablero del turno: decide quién cubre cada franja y se asegura de que el relevo quede por escrito.',
    summary:
      'Coordina el cuidado del turno. Puede hacer el seguimiento clínico del día y también organizar turnos y entregas SBAR.',
    day: [
      'Revisa las actividades pendientes y el estado del episodio desde Cuidado.',
      'Arma o ajusta el turno y asigna al personal.',
      'Al cerrar el relevo, deja la entrega SBAR o confirma la que recibe.',
    ],
    can: [
      'Consultar y registrar signos vitales, notas de evolución y actividades.',
      'Consultar turnos, crearlos y asignar personal.',
      'Preparar una entrega de turno y confirmar su recepción.',
      'Pedir un borrador de resumen a CardioCare AI, siempre pendiente de revisión humana.',
    ],
    cannot: [
      'Crear cuentas ni cambiar roles: eso es trabajo de ADMIN.',
      'Autorizar el alta del episodio.',
      'Entrar a Clínico para registrar pacientes o episodios: hoy ese módulo está reservado a ADMIN.',
    ],
  },
  {
    id: 'enfermero',
    code: 'ENFERMERO',
    name: 'Enfermero',
    analogy:
      'Es quien recorre la sala: toma signos, deja notas, marca actividades y entrega el turno. No reparte las llaves ni cierra el alta.',
    summary:
      'Hace el seguimiento del paciente durante el turno. Ve los turnos, pero no los arma.',
    day: [
      'Abre Cuidado y registra vitales, evolución y el avance de las actividades.',
      'Consulta el turno en el que participa.',
      'Al terminar, prepara la entrega SBAR o confirma la que le entregan.',
    ],
    can: [
      'Consultar y registrar signos vitales, notas de evolución y actividades.',
      'Consultar los turnos asignados.',
      'Preparar una entrega de turno y confirmar su recepción.',
      'Pedir un borrador de resumen a CardioCare AI, siempre pendiente de revisión humana.',
    ],
    cannot: [
      'Crear turnos ni cambiar asignaciones: eso corresponde a JEFE_ENFERMERIA o ADMIN.',
      'Administrar usuarios ni asignar roles.',
      'Autorizar el alta del episodio.',
      'Entrar a Clínico para registrar pacientes o episodios: hoy ese módulo está reservado a ADMIN.',
    ],
  },
  {
    id: 'medico',
    code: 'MEDICO',
    name: 'Médico',
    analogy:
      'Es quien lee la evolución y, si corresponde, firma el cierre demostrativo del episodio. Puede mirar la entrega del turno, pero no es quien la arma ni quien la recibe.',
    summary:
      'Revisa y documenta la evolución, deja actividades y puede autorizar el alta demostrativa.',
    day: [
      'Abre Cuidado, revisa vitales y notas, y deja su propia evolución o actividades.',
      'Consulta una entrega de turno si necesita el contexto del relevo.',
      'Si el episodio debe cerrarse en la demo, autoriza el alta.',
    ],
    can: [
      'Consultar y registrar signos vitales, notas de evolución y actividades.',
      'Consultar entregas de turno ya registradas.',
      'Pedir un borrador de resumen a CardioCare AI, siempre pendiente de revisión humana.',
      'Autorizar el alta demostrativa y cerrar el episodio.',
    ],
    cannot: [
      'Preparar ni confirmar la recepción de una entrega de turno.',
      'Consultar ni administrar turnos.',
      'Administrar usuarios ni asignar roles.',
      'Entrar a Clínico para registrar pacientes o episodios: hoy ese módulo está reservado a ADMIN.',
    ],
  },
];

export const MODULE_GUIDES: readonly ModuleGuide[] = [
  {
    id: 'clinico',
    title: 'Clínico',
    summary:
      'Aquí nace el paciente ficticio y su episodio. Es el registro base: sin paciente y episodio no hay seguimiento ni alta.',
    steps: [
      'Abra Clínico: la tabla se desplaza (scroll). No hay “por página / anterior / siguiente”.',
      'Ver abre un modal centrado con ficha (documento, nacimiento, sexo) y episodios.',
      'Gestionar episodios entra al detalle: ahí Agregar episodio, Alta y Eliminar (solo activos sin alta) son modal.',
      'Agregar paciente abre modal con datos ficticios; al guardar entra a la ficha.',
      'El episodio activo es el hilo que sigue Cuidado; el alta lo cierra en la demo.',
    ],
    tips: [
      'Hoy solo ADMIN entra a Clínico para registrar. Otros roles trabajan el episodio desde Cuidado.',
      'No mezcle pacientes reales: el prototipo es educativo.',
    ],
    related: [
      { id: 'cuidado', label: 'Cuidado' },
      { id: 'alta', label: 'Alta demostrativa' },
      { id: 'admin', label: 'Rol Administrador' },
    ],
  },
  {
    id: 'cuidado',
    title: 'Cuidado',
    summary:
      'Seguimiento del episodio: signos vitales, notas, actividades y el borrador de IA. Todo queda ligado al episodio, no al listado de pacientes.',
    steps: [
      'Abra Cuidado y pulse Abrir expediente en un episodio.',
      'Cabecera con paciente/estado + pestañas: Vitales, Notas, Actividades, Resumen IA (según rol).',
      'En cada pestaña: formulario arriba, historial abajo. Listas largas se desplazan (scroll).',
      'Episodio cerrado = solo consulta. Resumen IA es borrador: acepte, corrija o descarte; no se vuelca solo.',
    ],
    tips: [
      'Un episodio cerrado no admite nuevos registros: sirve para consultar el rastro.',
      'Si no ve episodios, su rol quizá no tiene permiso de listado: use Actividades si está habilitado.',
    ],
    related: [
      { id: 'clinico', label: 'Clínico' },
      { id: 'ia', label: 'CardioCare AI' },
      { id: 'entregas', label: 'Entregas SBAR' },
    ],
  },
  {
    id: 'turnos',
    title: 'Turnos',
    summary:
      'Organiza quién cubre cada franja. La tabla se mantiene limpia: los filtros viven en un desplegable y el personal se confirma al guardar.',
    steps: [
      'Abra Turnos. La tabla muestra nombre, horario, estado y profesionales (scroll interno).',
      'Despliegue Filtros solo cuando necesite acotar (nombre, estado, asignación, fechas).',
      'Con Agregar turno o Editar, arme el turno y elija profesionales; Guarde para aplicar altas y bajas.',
      'Use Ver para consultar el detalle sin cambiar asignaciones.',
    ],
    tips: [
      'Los cambios de personal en edición son borrador hasta Guardar.',
      'JEFE_ENFERMERIA y ADMIN arman turnos; ENFERMERO suele solo consultar el suyo.',
    ],
    related: [
      { id: 'entregas', label: 'Entregas SBAR' },
      { id: 'jefe_enfermeria', label: 'Rol Jefe de enfermería' },
      { id: 'comparar', label: 'Comparar roles' },
    ],
  },
  {
    id: 'entregas',
    title: 'Entregas SBAR',
    summary:
      'El relevo escrito entre turnos. SBAR ordena Situación, Background, Assessment y Recommendation sin inventar datos.',
    steps: [
      'En Turnos abra la pestaña Entregas. La lista se desplaza (scroll), sin paginador clásico.',
      'Pulse Agregar entrega: modal SBAR (4 secciones). Queda pendiente hasta Confirmar recepción.',
      'Tras confirmar puede Ver actividades pendientes del episodio en Cuidado.',
      'Si hay muchas entregas, despliegue Filtros y filtre por ID de episodio.',
    ],
    tips: [
      'Una entrega pendiente pide confirmación; no la deje sin dueño en la demo.',
      'MEDICO puede consultar entregas, pero no preparar ni confirmar recepción.',
    ],
    related: [
      { id: 'turnos', label: 'Turnos' },
      { id: 'cuidado', label: 'Cuidado' },
      { id: 'enfermero', label: 'Rol Enfermero' },
    ],
  },
  {
    id: 'administracion',
    title: 'Administración',
    summary:
      'Cuentas ficticias y roles. Misma lógica visual que Turnos: tabla, Ver / Editar / Eliminar (desactivar) y formularios en modal.',
    steps: [
      'Abra Administración y revise usuarios activos e inactivos.',
      'Al crear o editar, elija un solo rol. Si duda, abra la ayuda de roles.',
      'Desactivar no borra el historial: deja la cuenta fuera de sesión.',
      'No se puede desactivar la sesión actual ni dejar el prototipo sin administrador activo.',
    ],
    tips: [
      'El frontend oculta botones; el backend es quien autoriza de verdad.',
      'Contraseña nueva solo si quiere cambiarla en edición.',
    ],
    related: [
      { id: 'roles', label: 'Qué es un rol' },
      { id: 'comparar', label: 'Comparar roles' },
      { id: 'admin', label: 'Rol Administrador' },
    ],
  },
  {
    id: 'ia',
    title: 'CardioCare AI',
    summary:
      'Borrador de resumen con fuentes. Nunca diagnostica, no prescribe y no se incorpora solo como nota clínica.',
    steps: [
      'Desde el episodio en Cuidado, pulse Generar.',
      'Lea cada sección y las fuentes citadas. Si falta un dato, verá “sin información disponible”.',
      'Acepte, corrija o descarte: la decisión queda registrada; no crea nota automática.',
      'Si la IA no responde, el resto del seguimiento sigue activo.',
    ],
    tips: [
      'La IA no toca la base de datos: el backend envía un contexto limitado.',
      'Trate el texto como apoyo de lectura, no como autoridad clínica.',
    ],
    related: [
      { id: 'cuidado', label: 'Cuidado' },
      { id: 'comparar', label: 'Comparar roles' },
    ],
  },
  {
    id: 'alta',
    title: 'Alta demostrativa',
    summary:
      'Cierre funcional del episodio para la demo. No simula autoridad clínica real: solo practica el flujo de egreso.',
    steps: [
      'En Clínico, abra el paciente y el episodio activo.',
      'Complete fecha de egreso, instrucciones y seguimiento ambulatorio.',
      'Confirme expresamente: el cierre no se deshace en el prototipo.',
      'Tras el alta, el episodio queda cerrado en Cuidado (solo consulta).',
    ],
    tips: [
      'Solo ADMIN y MEDICO pueden autorizar el alta.',
      'No use el alta para “arreglar” datos: corrija con nuevos registros mientras el episodio esté activo.',
    ],
    related: [
      { id: 'clinico', label: 'Clínico' },
      { id: 'medico', label: 'Rol Médico' },
      { id: 'comparar', label: 'Comparar roles' },
    ],
  },
];

export const ROLE_MATRIX: readonly {
  action: string;
  ADMIN: boolean;
  JEFE_ENFERMERIA: boolean;
  ENFERMERO: boolean;
  MEDICO: boolean;
}[] = [
  { action: 'Administrar usuarios y roles', ADMIN: true, JEFE_ENFERMERIA: false, ENFERMERO: false, MEDICO: false },
  { action: 'Pacientes y episodios', ADMIN: true, JEFE_ENFERMERIA: false, ENFERMERO: false, MEDICO: false },
  { action: 'Signos vitales y notas', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: true, MEDICO: true },
  { action: 'Actividades asistenciales', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: true, MEDICO: true },
  { action: 'Consultar turnos', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: true, MEDICO: false },
  { action: 'Crear turnos y asignar personal', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: false, MEDICO: false },
  { action: 'Preparar entrega de turno', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: true, MEDICO: false },
  { action: 'Confirmar recepción de entrega', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: true, MEDICO: false },
  { action: 'Pedir borrador de IA', ADMIN: true, JEFE_ENFERMERIA: true, ENFERMERO: true, MEDICO: true },
  { action: 'Autorizar alta demostrativa', ADMIN: true, JEFE_ENFERMERIA: false, ENFERMERO: false, MEDICO: true },
];
