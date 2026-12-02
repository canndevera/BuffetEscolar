
<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/supabase'

const ingresos = ref([])
const descripcion = ref('')
const categoria = ref('Ventas')
const monto = ref('')
const fecha = ref(new Date().toLocaleDateString('en-CA'))
const cargando = ref(false)
const guardando = ref(false)
const mensaje = ref('')
const error = ref('')

const totalIngresos = computed(() =>
  ingresos.value.reduce((total, ingreso) => total + Number(ingreso.monto), 0)
)

async function cargarIngresos() {
  cargando.value = true
  error.value = ''

  try {
    const { data, error: errorConsulta } = await supabase
      .from('ingresos')
      .select('*')
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false })

    if (errorConsulta) {
      error.value = errorConsulta.message
    } else {
      ingresos.value = data || []
    }
  } catch (e) {
    console.error(e)
    error.value = 'No se pudieron cargar los ingresos.'
  } finally {
    cargando.value = false
  }
}

async function registrarIngreso() {
  mensaje.value = ''
  error.value = ''

  if (!descripcion.value.trim() || !monto.value || Number(monto.value) <= 0) {
    error.value = 'Completá la descripción y un monto válido.'
    return
  }

  guardando.value = true

  try {
    const { data: { user }, error: errorUsuario } = await supabase.auth.getUser()

    if (errorUsuario || !user) {
      error.value = 'No se pudo identificar al usuario.'
      return
    }

    const { error: errorRegistro } = await supabase
      .from('ingresos')
      .insert({
        descripcion: descripcion.value.trim(),
        categoria: categoria.value,
        monto: Number(monto.value),
        fecha: fecha.value,
        usuario_id: user.id
      })

    if (errorRegistro) {
      error.value = errorRegistro.message
    } else {
      mensaje.value = 'Ingreso registrado correctamente.'
      descripcion.value = ''
      monto.value = ''
      categoria.value = 'Ventas'
      fecha.value = new Date().toLocaleDateString('en-CA')
      await cargarIngresos()
    }
  } catch (e) {
    error.value = 'Ocurrió un error al registrar el ingreso.'
    console.error(e)
  } finally {
    guardando.value = false
  }
}

async function eliminarIngreso(id) {
  if (!confirm('¿Querés eliminar este ingreso?')) return

  error.value = ''
  mensaje.value = ''

  try {
    const { error: errorEliminar } = await supabase
      .from('ingresos')
      .delete()
      .eq('id', id)

    if (errorEliminar) {
      error.value = errorEliminar.message
    } else {
      mensaje.value = 'Ingreso eliminado correctamente.'
      await cargarIngresos()
    }
  } catch (e) {
    error.value = 'No se pudo eliminar el ingreso.'
    console.error(e)
  }
}

function formatoDinero(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(valor)
}

function formatoFecha(valor) {
  if (!valor) return '-'
  const partes = valor.split('-')
  return `${partes[2]}/${partes[1]}/${partes[0]}`
}

onMounted(cargarIngresos)
</script>

<template>
  <main class="pagina">
    <header class="encabezado">
      <div>
        <h1>Gestión de ingresos</h1>
        <p>Registrá y controlá el dinero que ingresa a la precooperativa.</p>
      </div>

      <RouterLink to="/inicio" class="boton-volver">
        Volver al inicio
      </RouterLink>
    </header>

    <p v-if="mensaje" class="mensaje correcto">{{ mensaje }}</p>
    <p v-if="error" class="mensaje error">{{ error }}</p>

    <section class="resumen">
      <article class="tarjeta">
        <span>Total de ingresos</span>
        <strong>{{ formatoDinero(totalIngresos) }}</strong>
      </article>

      <article class="tarjeta">
        <span>Ingresos registrados</span>
        <strong>{{ ingresos.length }}</strong>
      </article>
    </section>

    <section class="panel">
      <div class="encabezado-panel">
        <div>
          <h2>Registrar un ingreso</h2>
          <p>Completá los datos para guardar un nuevo ingreso.</p>
        </div>
      </div>

      <form @submit.prevent="registrarIngreso">
        <div class="campos">
          <div class="campo">
            <label>Descripción</label>
            <input
              v-model="descripcion"
              type="text"
              placeholder="Ej.: Ventas del buffet"
              required
            />
          </div>

          <div class="campo">
            <label>Categoría</label>
            <select v-model="categoria">
              <option>Ventas</option>
              <option>Aportes</option>
              <option>Donaciones</option>
              <option>Otros</option>
            </select>
          </div>

          <div class="campo">
            <label>Monto ($)</label>
            <input
              v-model="monto"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Ej.: 5000"
              required
            />
          </div>

          <div class="campo">
            <label>Fecha</label>
            <input v-model="fecha" type="date" required />
          </div>
        </div>

        <button type="submit" class="boton-principal" :disabled="guardando">
          {{ guardando ? 'Guardando...' : 'Registrar ingreso' }}
        </button>
      </form>
    </section>

    <section class="panel">
      <div class="encabezado-panel">
        <div>
          <h2>Historial de ingresos</h2>
          <p>Consultá los ingresos registrados y sus categorías.</p>
        </div>
      </div>

      <div v-if="cargando" class="cargando">
        Cargando ingresos...
      </div>

      <div v-else-if="ingresos.length === 0" class="vacio">
        <strong>Todavía no hay ingresos registrados.</strong>
        <p>Cuando registres un ingreso, aparecerá en esta tabla.</p>
      </div>

      <div v-else class="tabla">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Descripción</th>
              <th>Categoría</th>
              <th>Monto</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="ingreso in ingresos" :key="ingreso.id">
              <td>{{ formatoFecha(ingreso.fecha) }}</td>
              <td class="nombre">{{ ingreso.descripcion }}</td>
              <td>{{ ingreso.categoria }}</td>
              <td class="monto">{{ formatoDinero(ingreso.monto) }}</td>
              <td>
                <button
                  class="boton-eliminar"
                  type="button"
                  @click="eliminarIngreso(ingreso.id)"
                >
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
  font-family: Arial, Helvetica, sans-serif;
}

.pagina {
  min-height: 100vh;
  padding: 32px;
  background: #f5f5ef;
  color: #354536;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 15px;
  margin-bottom: 28px;
}

h1 {
  margin: 0 0 8px;
  color: #354536;
  font-size: 28px;
}

.encabezado p {
  margin: 0;
  color: #788477;
  font-size: 15px;
}

h2 {
  margin: 0 0 6px;
  color: #405442;
  font-size: 20px;
}

.encabezado-panel p {
  margin: 0;
  color: #849082;
  font-size: 14px;
}

.boton-volver {
  padding: 10px 16px;
  border: 1px solid #607b62;
  border-radius: 7px;
  background: #607b62;
  color: white;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
}

.boton-volver:hover,
.boton-principal:hover {
  background: #49664d;
}

.resumen {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  margin-bottom: 24px;
}

.tarjeta,
.panel {
  background: white;
  border: 1px solid #e9ebe4;
  border-radius: 12px;
  padding: 22px;
  box-shadow: 0 2px 8px rgba(40, 60, 40, 0.05);
}

.tarjeta {
  flex: 1;
  min-width: 190px;
}

.tarjeta span {
  display: block;
  color: #788477;
  font-size: 14px;
}

.tarjeta strong {
  display: block;
  margin-top: 8px;
  color: #607b62;
  font-size: 28px;
}

.panel {
  margin-bottom: 22px;
}

.encabezado-panel {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

form {
  display: grid;
  gap: 18px;
}

.campos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

label {
  color: #526457;
  font-size: 13px;
  font-weight: 600;
}

input,
select {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #dce3d8;
  border-radius: 7px;
  background: white;
  color: #354536;
  font-size: 14px;
}

input:focus,
select:focus {
  outline: none;
  border-color: #829b80;
}

.boton-principal {
  justify-self: start;
  padding: 10px 16px;
  border: 1px solid #607b62;
  border-radius: 7px;
  background: #607b62;
  color: white;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.boton-principal:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.tabla {
  width: 100%;
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  background: white;
  text-align: left;
}

th,
td {
  padding: 13px 12px;
  border-bottom: 1px solid #e9ede6;
  white-space: nowrap;
}

th {
  background: #f1f4ee;
  color: #526b56;
  font-size: 13px;
  font-weight: 600;
}

td {
  color: #526052;
  font-size: 14px;
}

.nombre {
  font-weight: 600;
}

.monto {
  color: #4f7256;
  font-weight: 600;
}

.boton-eliminar {
  padding: 8px 13px;
  border: 1px solid #ead4d0;
  border-radius: 7px;
  background: #f8e9e6;
  color: #a85850;
  font-weight: 600;
  cursor: pointer;
}

.boton-eliminar:hover {
  background: #efd6d1;
}

.vacio {
  padding: 25px;
  text-align: center;
  color: #849082;
}

.vacio p {
  margin-bottom: 0;
}

.mensaje {
  padding: 12px;
  border-radius: 7px;
  margin: 12px 0;
}

.error {
  background: #fff0ed;
  color: #b94d42;
}

.correcto {
  background: #edf5eb;
  color: #47794c;
}

.cargando {
  padding: 20px;
  color: #718174;
  background: white;
  border-radius: 10px;
}

@media (max-width: 650px) {
  .pagina {
    padding: 16px;
  }

  h1 {
    font-size: 24px;
  }

  .tarjeta,
  .panel {
    padding: 16px;
  }

  .campos {
    grid-template-columns: 1fr;
  }

  .boton-principal {
    width: 100%;
  }
}
</style>
