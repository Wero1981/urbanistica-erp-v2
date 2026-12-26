import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rdvUrbCanAccess, rdvUrbCanWrite, rdvUrbGetRole } from "../src/core/permissions/RDV_URB_ROLES.js";
test('roles globales: administración restringida y consulta sin escritura', () => {
  for (const role of ['administrador', 'capturista', 'consulta']) {
    assert.equal(rdvUrbCanAccess(role, 'inmuebles'), true);
    assert.equal(rdvUrbCanAccess(role, 'administracion'), role === 'administrador');
    assert.equal(rdvUrbCanAccess(role, 'usuarios'), role === 'administrador');
    assert.equal(rdvUrbCanAccess(role, 'roles'), role === 'administrador');
    assert.equal(rdvUrbCanWrite(role), role !== 'consulta');
  }
});
test('no infiere privilegios por nombre, superusuario ni membresía V1', () => {
  assert.equal(rdvUrbGetRole({ username: 'admin', is_superuser: true }), null);
  assert.equal(rdvUrbGetRole({ role: { name: 'Administrador' } }), null);
  assert.equal(rdvUrbGetRole({ role: { code: 'capturista' } }), 'capturista');
  for (const role of [null, undefined, 'admin', 'toString']) {
    assert.equal(rdvUrbCanAccess(role, 'administracion'), false);
    assert.equal(rdvUrbCanWrite(role), false);
  }
});

test('permisos por módulo independientes del nivel inicial del rol', () => {
  for (const code of ['consulta', 'capturista']) {
    const role = { code, modules: { propiedades: 'write', datos: 'none', negocios: 'read', administracion: 'write' } };
    assert.equal(rdvUrbCanAccess(role, 'datos'), false);
    assert.equal(rdvUrbCanWrite(role, 'propiedades'), true);
    assert.equal(rdvUrbCanAccess(role, 'negocios'), true);
    assert.equal(rdvUrbCanWrite(role, 'negocios'), false);
    assert.equal(rdvUrbCanAccess(role, 'administracion'), false);
    assert.equal(rdvUrbCanAccess(role, 'finanzas'), false);
  }
  assert.equal(rdvUrbCanWrite({ code: 'administrador', modules: { datos: 'none' } }, 'datos'), true);
});
