import { allowsAccess, safeReturnUrl } from './access';
import { fakeUser } from './auth.fixtures';

describe('allowsAccess', () => {
  const nurse = fakeUser({ roles: ['ENFERMERO'], permissions: ['patients:read', 'tasks:read'] });

  it('sin usuario nunca permite', () => {
    expect(allowsAccess(null, {})).toBe(false);
  });

  it('sin requisitos basta con estar autenticado', () => {
    expect(allowsAccess(nurse, undefined)).toBe(true);
    expect(allowsAccess(nurse, {})).toBe(true);
  });

  it('permite si tiene al menos un permiso de la lista', () => {
    expect(allowsAccess(nurse, { permissions: ['shifts:write', 'tasks:read'] })).toBe(true);
  });

  it('niega si no tiene ninguno de los permisos', () => {
    expect(allowsAccess(nurse, { permissions: ['shifts:write', 'episodes:discharge'] })).toBe(false);
  });

  it('permite por rol y niega por rol ausente', () => {
    expect(allowsAccess(nurse, { roles: ['ADMIN'] })).toBe(false);
    expect(allowsAccess(fakeUser({ roles: ['ADMIN'] }), { roles: ['ADMIN'] })).toBe(true);
  });

  it('tolera un usuario sin lista de permisos', () => {
    expect(allowsAccess(fakeUser({ permissions: undefined }), { permissions: ['patients:read'] })).toBe(false);
  });
});

describe('safeReturnUrl', () => {
  it('acepta rutas internas', () => {
    expect(safeReturnUrl('/clinical/patients?page=2')).toBe('/clinical/patients?page=2');
  });

  it('rechaza destinos externos, protocolo relativo, vacío y bucle al login', () => {
    expect(safeReturnUrl('https://malo.example')).toBe('/');
    expect(safeReturnUrl('//malo.example')).toBe('/');
    expect(safeReturnUrl('')).toBe('/');
    expect(safeReturnUrl(null)).toBe('/');
    expect(safeReturnUrl('/login?returnUrl=/x')).toBe('/');
  });
});
