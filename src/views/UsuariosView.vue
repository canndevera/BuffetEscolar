
<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '@/supabase'
import { RouterLink } from 'vue-router'

const usuarios = ref([])
const correos = ref([])
const nuevoCorreo = ref('')

const cargando = ref(false)
const cargandoCorreos = ref(false)
const guardando = ref(null)
const agregandoCorreo = ref(false)
const revocando = ref(null)

const error = ref('')
const mensaje = ref('')
const errorCorreos = ref('')
const mensajeCorreos = ref('')

const roles = [
  { valor: 'administrador', nombre: 'Administrador' },
  { valor: 'encargado', nombre: 'Encargado' },
  { valor: 'vendedor', nombre: 'Vendedor' },
  { valor: 'integrante', nombre: 'Integrante' }
]

function nombreRol(rol) {
  return roles.find(item => item.valor === rol)?.nombre || rol
}

async function cargarUsuarios() {
  cargando.value = true
  error.value = ''
  mensaje.value = ''

  try {
    const { data, error: consultaError } = await supabase
      .from('perfiles')
      .select('id, correo, rol')
      .order('correo')

    if (consultaError) {
      error.value = consultaError.message
    } else {
      usuarios.value = data || []
    }
  } catch (e) {
    console.error(e)
    error.value = 'Ocurrió un error al cargar los usuarios.'
  } finally {
    cargando.value = false
  }
}

async function cambiarRol(usuario) {
  error.value = ''
  mensaje.value = ''
  guardando.value = usuario.id

  try {
    const { error: actualizacionError } = await supabase
      .from('perfiles')
      .update({ rol: usuario.rol })
      .eq('id', usuario.id)

    if (actualizacionError) {
      error.value = actualizacionError.message
      await cargarUsuarios()
    } else {
      mensaje.value = `El rol de ${usuario.correo} se actualizó correctamente.`
      await cargarUsuarios()
    }
  } catch (e) {
    console.error(e)
    error.value = 'No se pudo actualizar el rol.'
  } finally {
    guardando.value = null
  }
}

async function cargarCorreos() {
  cargandoCorreos.value = true
  errorCorreos.value = ''
  mensajeCorreos.value = ''

  try {
    const { data, error: consultaError } = await supabase.rpc(
      'listar_correos_autorizados'
    )

    if (consultaError) {
      errorCorreos.value = consultaError.message
    } else {
      correos.value = data || []
    }
  } catch (e) {
    console.error(e)
    errorCorreos.value = 'No se pudieron cargar los correos autorizados.'
  } finally {
    cargandoCorreos.value = false
  }
}

async function agregarCorreo() {
  errorCorreos.value = ''
  mensajeCorreos.value = ''

  const correo = nuevoCorreo.value.trim().toLowerCase()

  if (!correo) {
    errorCorreos.value = 'Ingresá un correo electrónico.'
    return
  }

  agregandoCorreo.value = true

  try {
    const { error: agregarError } = await supabase.rpc(
      'agregar_correo_autorizado',
      { p_correo: correo }
    )

    if (agregarError) {
      errorCorreos.value = agregarError.message
      return
    }

    nuevoCorreo.value = ''
    mensajeCorreos.value = 'Correo autorizado para registrarse correctamente.'
    await cargarCorreos()
  } catch (e) {
    console.error(e)
    errorCorreos.value = 'No se pudo autorizar el correo.'
  } finally {
    agregandoCorreo.value = false
  }
}

async function revocarCorreo(correo) {
  const confirmar = window.confirm(
    `¿Querés quitarle a ${correo} el permiso para crear una cuenta?`
  )

  if (!confirmar) return

  errorCorreos.value = ''
  mensajeCorreos.value = ''
  revocando.value = correo

  try {
    const { error: revocarError } = await supabase.rpc(
      'revocar_correo_autorizado',
      { p_correo: correo }
    )

    if (revocarError) {
      errorCorreos.value = revocarError.message
      return
    }

    mensajeCorreos.value = 'Se quitó el permiso de registro correctamente.'
    await cargarCorreos()
  } catch (e) {
    console.error(e)
    errorCorreos.value = 'No se pudo quitar el permiso de registro.'
  } finally {
    revocando.value = null
  }
}

onMounted(() => {
  cargarUsuarios()
  cargarCorreos()
})
</script>

<template>
  <main class="pagina">
    <RouterLink to="/inicio" class="volver-inicio">
      Volver al inicio
    </RouterLink>

    <header class="encabezado">
      <div>
        <h1>Gestión de usuarios</h1>
        <p>Consultá los usuarios y administrá sus permisos.</p>
      </div>
    </header>

    <section class="resumen">
      <article class="tarjeta">
        <span class="etiqueta-titulo">Usuarios registrados</span>
        <h2>{{ usuarios.length }}</h2>
        <small>Integrantes registrados en el sistema</small>
      </article>
    </section>

    <section class="panel">
      <div class="panel-titulo">
        <div>
          <h2>Usuarios registrados</h2>
          <p>Consultá el rol de cada integrante y modificá sus permisos.</p>
        </div>

        <button
          class="boton-actualizar"
          @click="cargarUsuarios"
          :disabled="cargando"
        >
          Actualizar
        </button>
      </div>

      <p v-if="cargando" class="estado">Cargando usuarios...</p>

      <p v-if="error" class="mensaje error">{{ error }}</p>
      <p v-if="mensaje" class="mensaje exito">{{ mensaje }}</p>

      <div v-if="!cargando && usuarios.length" class="tabla-contenedor">
        <table>
          <thead>
            <tr>
              <th>Correo electrónico</th>
              <th>Rol asignado</th>
              <th>Cambiar rol</th>
              <th>Acción</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="usuario in usuarios" :key="usuario.id">
              <td class="correo">{{ usuario.correo }}</td>

              <td>
                <span class="rol-actual">
                  {{ nombreRol(usuario.rol) }}
                </span>
              </td>

              <td>
                <select v-model="usuario.rol">
                  <option
                    v-for="rol in roles"
                    :key="rol.valor"
                    :value="rol.valor"
                  >
                    {{ rol.nombre }}
                  </option>
                </select>
              </td>

              <td>
                <button
                  class="boton-guardar"
                  :disabled="guardando === usuario.id"
                  @click="cambiarRol(usuario)"
                >
                  {{ guardando === usuario.id ? 'Guardando...' : 'Guardar rol' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="!cargando && !error && usuarios.length === 0" class="vacio">
        <strong>No hay usuarios registrados.</strong>
      </div>
    </section>

    <section class="panel panel-correos">
      <div class="panel-titulo">
        <div>
          <h2>Permisos para crear cuentas</h2>
          <p>
            Desde acá podés decidir qué correos tienen permiso para registrarse
            en el sistema del Buffet Escolar.
          </p>
        </div>

        <button
          class="boton-actualizar"
          @click="cargarCorreos"
          :disabled="cargandoCorreos"
        >
          Actualizar
        </button>
      </div>

      <form class="formulario-correo" @submit.prevent="agregarCorreo">
        <div class="campo-correo">
          <label for="nuevo-correo">Correo del nuevo integrante</label>
          <input
            id="nuevo-correo"
            v-model="nuevoCorreo"
            type="email"
            placeholder="ejemplo@correo.com"
            required
          />
        </div>

        <button
          class="boton-guardar"
          type="submit"
          :disabled="agregandoCorreo"
        >
          {{ agregandoCorreo ? 'Guardando...' : 'Dar permiso de registro' }}
        </button>
      </form>

      <p class="aclaracion">
        Los correos autorizados pueden crear una cuenta. Si quitás el permiso,
        ese correo ya no podrá registrarse nuevamente. Esto no elimina cuentas
        que ya existen.
      </p>

      <p v-if="errorCorreos" class="mensaje error">
        {{ errorCorreos }}
      </p>

      <p v-if="mensajeCorreos" class="mensaje exito">
        {{ mensajeCorreos }}
      </p>

      <p v-if="cargandoCorreos" class="estado">
        Cargando permisos de registro...
      </p>

      <div
        v-if="!cargandoCorreos && correos.length"
        class="tabla-contenedor"
      >
        <table>
          <thead>
            <tr>
              <th>Correo electrónico</th>
              <th>Permiso de registro</th>
              <th>Acción</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="item in correos" :key="item.correo">
              <td class="correo">{{ item.correo }}</td>

              <td>
                <span
                  :class="item.autorizado ? 'estado-activo' : 'estado-inactivo'"
                >
                  {{ item.autorizado ? 'Puede registrarse' : 'Sin permiso' }}
                </span>
              </td>

              <td>
                <button
                  v-if="item.autorizado"
                  class="boton-revocar"
                  :disabled="revocando === item.correo"
                  @click="revocarCorreo(item.correo)"
                >
                  {{ revocando === item.correo ? 'Procesando...' : 'Quitar permiso' }}
                </button>

                <span v-else class="texto-revocado">
                  Permiso quitado
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="!cargandoCorreos && !errorCorreos && correos.length === 0"
        class="vacio"
      >
        <strong>No hay correos autorizados.</strong>
      </div>
    </section>
  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

.pagina {
  min-height: 100vh;
  padding: 32px;
  background: #f5f5ef;
  color: #303d34;
  font-family: Arial, sans-serif;
}

.volver-inicio {
  display: inline-flex;
  align-items: center;
  margin-bottom: 28px;
  padding: 11px 17px;
  background: white;
  color: #526d59;
  border: 1px solid #dce5d9;
  border-radius: 10px;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  transition: 0.2s ease;
}

.volver-inicio:hover {
  background: #e9efe5;
}

.encabezado {
  margin-bottom: 28px;
}

.encabezado h1 {
  margin: 0 0 8px;
  color: #34483a;
  font-size: 30px;
  font-weight: 700;
}

.encabezado p {
  margin: 0;
  color: #89948b;
  font-size: 14px;
}

.resumen {
  margin-bottom: 25px;
}

.tarjeta,
.panel {
  background: white;
  border: 1px solid #e8ebe3;
  border-radius: 15px;
  box-shadow: 0 3px 12px rgba(48, 61, 52, 0.04);
}

.tarjeta {
  max-width: 350px;
  padding: 23px;
}

.etiqueta-titulo {
  display: block;
  margin-bottom: 9px;
  color: #89948b;
  font-size: 13px;
}

.tarjeta h2 {
  margin: 0 0 8px;
  color: #34483a;
  font-size: 28px;
  font-weight: 700;
}

.tarjeta small {
  color: #89948b;
  font-size: 12px;
}

.panel {
  padding: 25px;
  margin-bottom: 25px;
}

.panel-titulo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 15px;
  margin-bottom: 22px;
}

.panel-titulo h2 {
  margin: 0 0 7px;
  color: #34483a;
  font-size: 20px;
  font-weight: 700;
}

.panel-titulo p {
  margin: 0;
  color: #89948b;
  font-size: 14px;
  line-height: 1.5;
}

button {
  border: none;
  border-radius: 10px;
  padding: 12px 17px;
  cursor: pointer;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  transition: 0.2s ease;
}

.boton-actualizar {
  background: #edf2e9;
  color: #607b62;
}

.boton-actualizar:hover {
  background: #dfe9da;
}

.boton-guardar {
  background: #66836a;
  color: white;
}

.boton-guardar:hover {
  background: #506e55;
}

.boton-revocar {
  background: #f8eeee;
  color: #a45149;
}

.boton-revocar:hover {
  background: #f2dddd;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.tabla-contenedor {
  width: 100%;
  overflow-x: auto;
  border: 1px solid #edf0e9;
  border-radius: 10px;
}

table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

th,
td {
  padding: 15px 14px;
  border-bottom: 1px solid #edf0e9;
}

th {
  color: #66776a;
  background: #f3f6f0;
  font-size: 12px;
  font-weight: 700;
}

td {
  color: #68756b;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover {
  background: #fafbf8;
}

.correo {
  color: #3e5143;
  font-weight: 600;
}

.rol-actual {
  display: inline-block;
  padding: 7px 11px;
  border-radius: 7px;
  background: #edf2e9;
  color: #526d59;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

select,
input {
  width: 100%;
  padding: 10px;
  border: 1px solid #dce5d8;
  border-radius: 9px;
  background: white;
  color: #465b48;
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

select {
  min-width: 145px;
}

select:focus,
input:focus {
  border-color: #8da58a;
}

.formulario-correo {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  margin-bottom: 12px;
}

.campo-correo {
  flex: 1;
}

.campo-correo label {
  display: block;
  margin-bottom: 8px;
  color: #50594e;
  font-size: 13px;
  font-weight: 600;
}

.formulario-correo input {
  height: 43px;
}

.aclaracion {
  margin: 0 0 20px;
  color: #89948b;
  font-size: 12px;
  line-height: 1.6;
}

.estado-activo,
.estado-inactivo {
  display: inline-block;
  padding: 6px 10px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
}

.estado-activo {
  background: #edf6ec;
  color: #43804a;
}

.estado-inactivo {
  background: #f8eeee;
  color: #a45149;
}

.texto-revocado {
  color: #89948b;
  font-size: 12px;
}

.mensaje,
.estado {
  padding: 13px 15px;
  border-radius: 10px;
  margin: 12px 0;
  font-size: 14px;
}

.error {
  background: #fff0ee;
  border: 1px solid #f2d3cf;
  color: #a64d43;
}

.exito {
  background: #edf6ec;
  border: 1px solid #d8e9d5;
  color: #43804a;
}

.estado {
  background: #f3f6f0;
  color: #718174;
}

.vacio {
  padding: 30px 15px;
  color: #89948b;
  text-align: center;
  font-size: 14px;
}

@media (max-width: 600px) {
  .pagina {
    padding: 18px 14px;
  }

  .encabezado h1 {
    font-size: 26px;
  }

  .panel {
    padding: 19px 15px;
  }

  .tarjeta {
    padding: 18px;
  }

  .panel-titulo {
    align-items: flex-start;
  }

  .boton-actualizar {
    width: 100%;
  }

  .formulario-correo {
    flex-direction: column;
    align-items: stretch;
  }

  .formulario-correo .boton-guardar {
    width: 100%;
  }
}
</style>
