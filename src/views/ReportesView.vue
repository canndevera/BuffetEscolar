
<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/supabase'

const ventas = ref([])
const gastos = ref([])
const ingresos = ref([])
const cargando = ref(true)
const error = ref('')

function dinero(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(valor)
}

function fechaLocal(valor) {
  if (!valor) return ''

  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return valor
  }

  const fecha = new Date(valor)
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')

  return `${anio}-${mes}-${dia}`
}

function formatoFecha(valor) {
  if (!valor) return '-'

  const partes = valor.split('-')
  return `${partes[2]}/${partes[1]}/${partes[0]}`
}

const hoy = fechaLocal(new Date())

const ventasHoy = computed(() =>
  ventas.value.filter(v => fechaLocal(v.fecha) === hoy)
)

const ingresosHoy = computed(() =>
  ingresos.value.filter(i => fechaLocal(i.fecha) === hoy)
)

const gastosHoy = computed(() =>
  gastos.value.filter(g => fechaLocal(g.fecha) === hoy)
)

const totalVentasHoy = computed(() =>
  ventasHoy.value.reduce((s, v) => s + Number(v.total || 0), 0)
)

const totalIngresosHoy = computed(() =>
  ingresosHoy.value.reduce((s, i) => s + Number(i.monto || 0), 0)
)

const totalGastosHoy = computed(() =>
  gastosHoy.value.reduce((s, g) => s + Number(g.monto || 0), 0)
)

const resultadoHoy = computed(() =>
  totalVentasHoy.value + totalIngresosHoy.value - totalGastosHoy.value
)

async function cargarReportes() {
  cargando.value = true
  error.value = ''

  try {
    const [
      resultadoVentas,
      resultadoGastos,
      resultadoIngresos
    ] = await Promise.all([
      supabase.from('ventas').select('*').order('fecha', { ascending: false }),
      supabase.from('gastos').select('*').order('fecha', { ascending: false }),
      supabase.from('ingresos').select('*').order('fecha', { ascending: false })
    ])

    if (
      resultadoVentas.error ||
      resultadoGastos.error ||
      resultadoIngresos.error
    ) {
      error.value =
        resultadoVentas.error?.message ||
        resultadoGastos.error?.message ||
        resultadoIngresos.error?.message
    } else {
      ventas.value = resultadoVentas.data || []
      gastos.value = resultadoGastos.data || []
      ingresos.value = resultadoIngresos.data || []
    }
  } catch (e) {
    console.error(e)
    error.value = 'Ocurrió un error al cargar los reportes.'
  } finally {
    cargando.value = false
  }
}

onMounted(cargarReportes)
</script>

<template>
  <main class="pagina">
    <RouterLink to="/inicio" class="volver-inicio">
      Volver al inicio
    </RouterLink>

    <header class="encabezado">
      <div>
        <h1>Reportes</h1>
        <p>Resumen económico y seguimiento de la precooperativa.</p>
      </div>
    </header>

    <div v-if="cargando" class="cargando">
      <span class="circulo-carga"></span>
      Cargando reportes...
    </div>

    <p v-if="error" class="mensaje error">{{ error }}</p>

    <template v-if="!cargando && !error">
      <h2 class="titulo-resumen">Resumen del día</h2>

      <section class="resumen">
        <article class="tarjeta">
          <div>
            <span class="etiqueta-titulo">Ventas de hoy</span>
            <h2>{{ dinero(totalVentasHoy) }}</h2>
            <small>{{ ventasHoy.length }} ventas registradas</small>
          </div>
        </article>

        <article class="tarjeta">
          <div>
            <span class="etiqueta-titulo">Ingresos de hoy</span>
            <h2>{{ dinero(totalIngresosHoy) }}</h2>
            <small>{{ ingresosHoy.length }} ingresos registrados</small>
          </div>
        </article>

        <article class="tarjeta">
          <div>
            <span class="etiqueta-titulo">Gastos de hoy</span>
            <h2>{{ dinero(totalGastosHoy) }}</h2>
            <small>{{ gastosHoy.length }} gastos registrados</small>
          </div>
        </article>

        <article class="tarjeta">
          <div>
            <span class="etiqueta-titulo">Resultado de hoy</span>
            <h2 :class="resultadoHoy >= 0 ? 'positivo' : 'negativo'">
              {{ dinero(resultadoHoy) }}
            </h2>
            <small>Ventas + ingresos − gastos</small>
          </div>
        </article>
      </section>

      <section class="panel">
        <div class="panel-titulo">
          <div>
            <h2>Historial de ventas</h2>
            <p>Detalle de las ventas realizadas.</p>
          </div>
        </div>

        <div v-if="ventas.length === 0" class="vacio">
          <strong>No hay ventas registradas.</strong>
        </div>

        <div v-else class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Método de pago</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="venta in ventas" :key="venta.id">
                <td>{{ new Date(venta.fecha).toLocaleString('es-AR') }}</td>
                <td>{{ venta.metodo_pago }}</td>
                <td class="monto">{{ dinero(venta.total) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-titulo">
          <div>
            <h2>Historial de ingresos</h2>
            <p>Detalle de los ingresos adicionales registrados.</p>
          </div>
        </div>

        <div v-if="ingresos.length === 0" class="vacio">
          <strong>No hay ingresos registrados.</strong>
        </div>

        <div v-else class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Descripción</th>
                <th>Categoría</th>
                <th>Monto</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ingreso in ingresos" :key="ingreso.id">
                <td>{{ formatoFecha(ingreso.fecha) }}</td>
                <td class="nombre">{{ ingreso.descripcion }}</td>
                <td>{{ ingreso.categoria }}</td>
                <td class="monto">{{ dinero(ingreso.monto) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-titulo">
          <div>
            <h2>Historial de gastos</h2>
            <p>Detalle de los gastos registrados.</p>
          </div>
        </div>

        <div v-if="gastos.length === 0" class="vacio">
          <strong>No hay gastos registrados.</strong>
        </div>

        <div v-else class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Descripción</th>
                <th>Categoría</th>
                <th>Monto</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="gasto in gastos" :key="gasto.id">
                <td>{{ formatoFecha(gasto.fecha) }}</td>
                <td class="nombre">{{ gasto.descripcion }}</td>
                <td>{{ gasto.categoria }}</td>
                <td class="monto">{{ dinero(gasto.monto) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div class="acciones">
        <button
          class="boton-actualizar"
          @click="cargarReportes"
          :disabled="cargando"
        >
          Actualizar reportes
        </button>
      </div>
    </template>
  </main>
</template>

<style scoped>
.pagina {
  min-height: 100vh;
  padding: 32px;
  background: #f5f5ef;
  color: #303d34;
  box-sizing: border-box;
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

.encabezado p,
.panel-titulo p {
  margin: 0;
  color: #89948b;
  font-size: 14px;
}

.titulo-resumen {
  margin: 0 0 17px;
  color: #34483a;
  font-size: 19px;
}

.resumen {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 25px;
}

.tarjeta {
  display: flex;
  align-items: center;
  padding: 23px;
  background: white;
  border: 1px solid #e8ebe3;
  border-radius: 15px;
  box-shadow: 0 3px 12px rgba(48, 61, 52, 0.04);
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
  font-size: 23px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.tarjeta small {
  color: #89948b;
  font-size: 12px;
}

.positivo {
  color: #4c8055 !important;
}

.negativo {
  color: #bd625b !important;
}

.panel {
  padding: 25px;
  margin-bottom: 22px;
  background: white;
  border: 1px solid #e8ebe3;
  border-radius: 15px;
  box-shadow: 0 3px 12px rgba(48, 61, 52, 0.04);
}

.panel-titulo {
  margin-bottom: 22px;
}

.panel-titulo h2 {
  margin: 0 0 7px;
  color: #34483a;
  font-size: 20px;
  font-weight: 700;
}

.tabla-contenedor {
  width: 100%;
  overflow-x: auto;
  border: 1px solid #edf0e9;
  border-radius: 10px;
}

table {
  width: 100%;
  min-width: 600px;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

th,
td {
  padding: 14px;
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

.nombre {
  color: #3e5143;
  font-weight: 600;
}

.monto {
  color: #4f7256;
  font-weight: 700;
}

.vacio {
  padding: 30px 15px;
  color: #89948b;
  text-align: center;
  font-size: 14px;
}

.acciones {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 25px;
}

.boton-actualizar {
  padding: 12px 20px;
  border: none;
  border-radius: 10px;
  background: #66836a;
  color: white;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: 0.2s ease;
}

.boton-actualizar:hover {
  background: #506e55;
}

.boton-actualizar:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.mensaje {
  padding: 14px 17px;
  border-radius: 10px;
  margin: 0 0 20px;
  font-size: 14px;
}

.error {
  background: #fff0ee;
  border: 1px solid #f2d3cf;
  color: #a64d43;
}

.cargando {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 22px;
  color: #718174;
  background: white;
  border: 1px solid #e8ebe3;
  border-radius: 12px;
}

.circulo-carga {
  width: 18px;
  height: 18px;
  border: 3px solid #e0e9dc;
  border-top-color: #66836a;
  border-radius: 50%;
  animation: girar 0.8s linear infinite;
}

@keyframes girar {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1100px) {
  .resumen {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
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

  .resumen {
    grid-template-columns: 1fr;
  }

  .boton-actualizar {
    width: 100%;
  }
}
</style>
