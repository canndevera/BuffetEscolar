
<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/supabase'

const cargando = ref(true)
const error = ref('')
const ventas = ref([])
const ventasAnteriores = ref([])
const ingresos = ref([])
const gastos = ref([])
const detalles = ref([])
const productos = ref([])
const fechaSeleccionada = ref(fechaLocal(new Date()))

function fechaLocal(fecha) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

function obtenerSemana(fechaTexto) {
  const fecha = new Date(`${fechaTexto}T12:00:00`)
  const dia = fecha.getDay()
  const diferencia = dia === 0 ? -6 : 1 - dia

  const lunes = new Date(fecha)
  lunes.setDate(fecha.getDate() + diferencia)

  const domingo = new Date(lunes)
  domingo.setDate(lunes.getDate() + 6)

  return {
    inicio: fechaLocal(lunes),
    fin: fechaLocal(domingo),
    inicioFecha: lunes,
    finFecha: domingo
  }
}

const semana = computed(() => obtenerSemana(fechaSeleccionada.value))

const nombreSemana = computed(() => {
  const formato = fecha => new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short'
  }).format(fecha)

  return `${formato(semana.value.inicioFecha)} al ${formato(semana.value.finFecha)}`
})

function moverSemana(cantidad) {
  const fecha = new Date(`${fechaSeleccionada.value}T12:00:00`)
  fecha.setDate(fecha.getDate() + cantidad * 7)
  fechaSeleccionada.value = fechaLocal(fecha)
  cargarIndicadores()
}

const totalVentas = computed(() =>
  ventas.value.reduce((suma, venta) => suma + Number(venta.total || 0), 0)
)

const cantidadVentas = computed(() => ventas.value.length)

const otrosIngresos = computed(() =>
  ingresos.value
    .filter(item => String(item.categoria || '').toLowerCase() !== 'ventas')
    .reduce((suma, item) => suma + Number(item.monto || 0), 0)
)

const totalGastos = computed(() =>
  gastos.value.reduce((suma, gasto) => suma + Number(gasto.monto || 0), 0)
)

const resultadoNeto = computed(() =>
  totalVentas.value + otrosIngresos.value - totalGastos.value
)

const promedioVenta = computed(() =>
  cantidadVentas.value ? totalVentas.value / cantidadVentas.value : 0
)

const totalAnterior = computed(() =>
  ventasAnteriores.value.reduce((suma, venta) =>
    suma + Number(venta.total || 0), 0
  )
)

const variacionSemanal = computed(() => {
  if (totalAnterior.value === 0) {
    return totalVentas.value > 0 ? 100 : 0
  }

  return ((totalVentas.value - totalAnterior.value) /
    totalAnterior.value) * 100
})

const ventasPorDia = computed(() => {
  const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
  const resultado = dias.map((dia, indice) => ({
    dia,
    total: 0,
    cantidad: 0,
    indice
  }))

  ventas.value.forEach(venta => {
    const fecha = new Date(venta.fecha)
    const indice = (fecha.getDay() + 6) % 7

    resultado[indice].total += Number(venta.total || 0)
    resultado[indice].cantidad++
  })

  return resultado
})

const maximoDia = computed(() =>
  Math.max(...ventasPorDia.value.map(dia => dia.total), 1)
)

const mejorDia = computed(() => {
  if (!ventas.value.length) return 'Sin ventas'
  return ventasPorDia.value.reduce((mejor, dia) =>
    dia.total > mejor.total ? dia : mejor
  ).dia
})

const pagos = computed(() => {
  const metodos = {}

  ventas.value.forEach(venta => {
    const metodo = venta.metodo_pago || 'Sin especificar'
    metodos[metodo] = (metodos[metodo] || 0) + Number(venta.total || 0)
  })

  return Object.entries(metodos)
    .map(([nombre, total]) => ({ nombre, total }))
    .sort((a, b) => b.total - a.total)
})

const productosMasVendidos = computed(() => {
  const ranking = {}

  detalles.value.forEach(detalle => {
    const producto = productos.value.find(
      p => String(p.id) === String(detalle.producto_id)
    )

    const nombre = producto?.nombre || `Producto #${detalle.producto_id}`

    if (!ranking[detalle.producto_id]) {
      ranking[detalle.producto_id] = {
        id: detalle.producto_id,
        nombre,
        cantidad: 0,
        total: 0
      }
    }

    ranking[detalle.producto_id].cantidad += Number(detalle.cantidad || 0)
    ranking[detalle.producto_id].total += Number(detalle.subtotal || 0)
  })

  return Object.values(ranking)
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 5)
})

const stockBajo = computed(() =>
  productos.value.filter(producto =>
    Number(producto.stock) > 0 &&
    Number(producto.stock) <= Number(producto.stock_minimo || 0)
  )
)

const stockAgotado = computed(() =>
  productos.value.filter(producto => Number(producto.stock) <= 0)
)

const totalUnidades = computed(() =>
  detalles.value.reduce((suma, detalle) =>
    suma + Number(detalle.cantidad || 0), 0
  )
)

function formatoDinero(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(valor)
}

function formatoPorcentaje(valor) {
  return `${valor > 0 ? '+' : ''}${valor.toFixed(1)}%`
}

async function cargarIndicadores() {
  cargando.value = true
  error.value = ''

  try {
    const actual = semana.value

    const inicio = new Date(actual.inicioFecha)
    inicio.setHours(0, 0, 0, 0)

    const finExclusivo = new Date(actual.finFecha)
    finExclusivo.setDate(finExclusivo.getDate() + 1)
    finExclusivo.setHours(0, 0, 0, 0)

    const inicioAnterior = new Date(inicio)
    inicioAnterior.setDate(inicioAnterior.getDate() - 7)

    const finAnterior = new Date(inicio)

    const inicioISO = inicio.toISOString()
    const finISO = finExclusivo.toISOString()
    const inicioAnteriorISO = inicioAnterior.toISOString()
    const finAnteriorISO = finAnterior.toISOString()

    const [
      consultaVentas,
      consultaAnteriores,
      consultaIngresos,
      consultaGastos,
      consultaProductos
    ] = await Promise.all([
      supabase.from('ventas')
        .select('id, fecha, total, metodo_pago')
        .gte('fecha', inicioISO)
        .lt('fecha', finISO)
        .order('fecha'),

      supabase.from('ventas')
        .select('id, total')
        .gte('fecha', inicioAnteriorISO)
        .lt('fecha', finAnteriorISO),

      supabase.from('ingresos')
        .select('id, descripcion, categoria, monto, fecha')
        .gte('fecha', actual.inicio)
        .lte('fecha', actual.fin),

      supabase.from('gastos')
        .select('id, descripcion, categoria, monto, fecha')
        .gte('fecha', actual.inicio)
        .lte('fecha', actual.fin),

      supabase.from('productos')
        .select('id, nombre, stock, stock_minimo, activo')
    ])

    const consultas = [
      consultaVentas,
      consultaAnteriores,
      consultaIngresos,
      consultaGastos,
      consultaProductos
    ]

    const fallo = consultas.find(resultado => resultado.error)

    if (fallo) throw fallo.error

    ventas.value = consultaVentas.data || []
    ventasAnteriores.value = consultaAnteriores.data || []
    ingresos.value = consultaIngresos.data || []
    gastos.value = consultaGastos.data || []
    productos.value = (consultaProductos.data || [])
      .filter(producto => producto.activo !== false)

    if (ventas.value.length) {
      const ids = ventas.value.map(venta => venta.id)

      const { data, error: errorDetalles } = await supabase
        .from('detalle_ventas')
        .select('venta_id, producto_id, cantidad, subtotal')
        .in('venta_id', ids)

      if (errorDetalles) throw errorDetalles

      detalles.value = data || []
    } else {
      detalles.value = []
    }

  } catch (e) {
    console.error('Error al cargar indicadores:', e)
    error.value = 'No se pudieron cargar los indicadores: ' + e.message
  } finally {
    cargando.value = false
  }
}

onMounted(cargarIndicadores)
</script>

<template>
  <main class="indicadores-page">

    <header class="encabezado">
      <div>
        <span class="subtitulo">CONTROL DE GESTIÓN</span>
        <h1>Panel de indicadores</h1>
        <p>Conocé cómo funcionó el buffet durante la semana.</p>
      </div>

      <RouterLink to="/inicio" class="volver">
        Volver al inicio
      </RouterLink>
    </header>

    <section class="filtro-semana">
      <div>
        <span>PERÍODO ANALIZADO</span>
        <h2>{{ nombreSemana }}</h2>
      </div>

      <div class="controles">
        <button @click="moverSemana(-1)">←</button>
        <input
          v-model="fechaSeleccionada"
          type="date"
          @change="cargarIndicadores"
        />
        <button @click="moverSemana(1)">→</button>
        <button class="hoy" @click="fechaSeleccionada = fechaLocal(new Date()); cargarIndicadores()">
          Esta semana
        </button>
      </div>
    </section>

    <div v-if="error" class="mensaje error">{{ error }}</div>

    <div v-if="cargando" class="cargando">
      Cargando los indicadores...
    </div>

    <template v-else>
      <section class="tarjetas">

        <article class="tarjeta principal">
          <span>RECAUDACIÓN SEMANAL</span>
          <strong>{{ formatoDinero(totalVentas) }}</strong>
          <small>Dinero obtenido por ventas</small>
        </article>

        <article class="tarjeta">
          <span>VENTAS REALIZADAS</span>
          <strong>{{ cantidadVentas }}</strong>
          <small>Operaciones registradas</small>
        </article>

        <article class="tarjeta">
          <span>PROMEDIO POR VENTA</span>
          <strong>{{ formatoDinero(promedioVenta) }}</strong>
          <small>Importe promedio</small>
        </article>

        <article class="tarjeta">
          <span>RESULTADO NETO</span>
          <strong :class="resultadoNeto < 0 ? 'negativo' : 'positivo'">
            {{ formatoDinero(resultadoNeto) }}
          </strong>
          <small>Ventas + otros ingresos − gastos</small>
        </article>

      </section>

      <section class="panel">
        <div class="titulo-panel">
          <div>
            <h2>Recaudación por día</h2>
            <p>Dinero obtenido en cada jornada.</p>
          </div>
          <span class="etiqueta">SEMANAL</span>
        </div>

        <div class="grafico">
          <div
            v-for="dia in ventasPorDia"
            :key="dia.dia"
            class="barra-contenedor"
          >
            <strong>{{ formatoDinero(dia.total) }}</strong>
            <div class="barra-fondo">
              <div
                class="barra"
                :style="{ height: (dia.total / maximoDia * 100) + '%' }"
              ></div>
            </div>
            <span>{{ dia.dia }}</span>
            <small>{{ dia.cantidad }} ventas</small>
          </div>
        </div>

        <div class="resumen-grafico">
          <div>
            <span>Mejor día</span>
            <strong>{{ mejorDia }}</strong>
          </div>
          <div>
            <span>Unidades vendidas</span>
            <strong>{{ totalUnidades }}</strong>
          </div>
        </div>
      </section>

      <section class="dos-columnas">

        <article class="panel">
          <h2>Comparación semanal</h2>
          <p>Recaudación frente a la semana anterior.</p>

          <div class="comparacion">
            <div>
              <span>Semana actual</span>
              <strong>{{ formatoDinero(totalVentas) }}</strong>
            </div>
            <div>
              <span>Semana anterior</span>
              <strong>{{ formatoDinero(totalAnterior) }}</strong>
            </div>
          </div>

          <div
            class="variacion"
            :class="variacionSemanal >= 0 ? 'sube' : 'baja'"
          >
            {{ formatoPorcentaje(variacionSemanal) }}
            {{ variacionSemanal >= 0 ? 'de aumento' : 'de disminución' }}
          </div>
        </article>

        <article class="panel">
          <h2>Medios de pago</h2>
          <p>Distribución de la recaudación.</p>

          <div v-if="pagos.length" class="lista-pagos">
            <div v-for="pago in pagos" :key="pago.nombre">
              <div class="fila-pago">
                <strong>{{ pago.nombre }}</strong>
                <span>{{ formatoDinero(pago.total) }}</span>
              </div>
              <div class="progreso">
                <div
                  :style="{ width: (totalVentas ? pago.total / totalVentas * 100 : 0) + '%' }"
                ></div>
              </div>
            </div>
          </div>
          <p v-else class="vacio">No hay pagos registrados.</p>
        </article>

      </section>

      <section class="dos-columnas">

        <article class="panel">
          <h2>Productos más vendidos</h2>
          <p>Ranking según unidades vendidas.</p>

          <div v-if="productosMasVendidos.length" class="ranking">
            <div
              v-for="(producto, indice) in productosMasVendidos"
              :key="producto.id"
              class="fila-ranking"
            >
              <span class="puesto">{{ indice + 1 }}</span>
              <div class="datos-producto">
                <strong>{{ producto.nombre }}</strong>
                <small>{{ formatoDinero(producto.total) }}</small>
              </div>
              <strong>{{ producto.cantidad }} un.</strong>
            </div>
          </div>
          <p v-else class="vacio">Todavía no hay productos vendidos esta semana.</p>
        </article>

        <article class="panel">
          <h2>Estado del stock</h2>
          <p>Productos que necesitan atención.</p>

          <div class="stock-resumen">
            <div class="stock-alerta agotado">
              <span>Sin stock</span>
              <strong>{{ stockAgotado.length }}</strong>
            </div>
            <div class="stock-alerta bajo">
              <span>Stock bajo</span>
              <strong>{{ stockBajo.length }}</strong>
            </div>
          </div>

          <div v-if="stockAgotado.length || stockBajo.length" class="alertas">
            <div v-for="producto in stockAgotado" :key="producto.id">
              <strong>{{ producto.nombre }}</strong>
              <span class="texto-agotado">Agotado</span>
            </div>
            <div v-for="producto in stockBajo" :key="producto.id">
              <strong>{{ producto.nombre }}</strong>
              <span class="texto-bajo">Quedan {{ producto.stock }}</span>
            </div>
          </div>
          <p v-else class="vacio">No hay alertas de stock.</p>
        </article>

      </section>

      <section class="panel economia">
        <h2>Resumen económico semanal</h2>
        <p>Ingresos y egresos registrados durante el período.</p>

        <div class="economia-filas">
          <div>
            <span>Recaudación por ventas</span>
            <strong>{{ formatoDinero(totalVentas) }}</strong>
          </div>
          <div>
            <span>Otros ingresos</span>
            <strong>{{ formatoDinero(otrosIngresos) }}</strong>
          </div>
          <div>
            <span>Gastos</span>
            <strong class="texto-gasto">− {{ formatoDinero(totalGastos) }}</strong>
          </div>
          <div class="resultado">
            <span>Resultado neto</span>
            <strong>{{ formatoDinero(resultadoNeto) }}</strong>
          </div>
        </div>
      </section>

      <p class="nota">
        Los indicadores se calculan con los registros de Supabase.
        Los ingresos de categoría Ventas no se suman nuevamente para evitar duplicaciones.
      </p>

      <div class="actualizar">
        <button @click="cargarIndicadores">Actualizar indicadores</button>
      </div>
    </template>

  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
  font-family: Arial, Helvetica, sans-serif;
}

.indicadores-page {
  min-height: 100vh;
  padding: 32px;
  background: #f5f5ef;
  color: #354536;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

.subtitulo {
  color: #81927c;
  font-size: 11px;
  font-weight: bold;
  letter-spacing: 2px;
}

h1 {
  margin: 8px 0;
  color: #354b38;
  font-size: 30px;
}

.encabezado p,
.panel p {
  color: #849082;
  margin: 5px 0 0;
  font-size: 14px;
}

.volver {
  padding: 11px 17px;
  background: #607b62;
  color: white;
  text-decoration: none;
  border-radius: 8px;
  font-weight: bold;
}

.filtro-semana,
.panel,
.tarjeta {
  background: white;
  border: 1px solid #e8ebe3;
  border-radius: 13px;
  box-shadow: 0 3px 12px rgba(40, 60, 40, .04);
}

.filtro-semana {
  padding: 19px 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.filtro-semana span,
.tarjeta span {
  color: #819080;
  font-size: 11px;
  font-weight: bold;
  letter-spacing: .7px;
}

.filtro-semana h2 {
  margin: 7px 0 0;
  color: #405842;
  font-size: 19px;
}

.controles {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

button,
input {
  font: inherit;
}

.controles button,
.actualizar button {
  border: 0;
  padding: 10px 13px;
  border-radius: 7px;
  background: #eaf0e6;
  color: #526c52;
  cursor: pointer;
  font-weight: bold;
}

.controles input {
  padding: 9px;
  border: 1px solid #dce4d8;
  border-radius: 7px;
  color: #526052;
}

.controles .hoy {
  background: #607b62;
  color: white;
}

.tarjetas {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 22px;
}

.tarjeta {
  padding: 21px;
  min-width: 0;
}

.tarjeta.principal {
  background: #607b62;
  border-color: #607b62;
}

.tarjeta.principal span,
.tarjeta.principal small {
  color: #e5eee2;
}

.tarjeta strong {
  display: block;
  margin: 13px 0 8px;
  color: #526d53;
  font-size: clamp(19px, 2vw, 26px);
  overflow-wrap: anywhere;
}

.tarjeta.principal strong {
  color: white;
}

.tarjeta small {
  color: #899486;
  font-size: 12px;
}

.positivo {
  color: #527b59 !important;
}

.negativo {
  color: #bd6259 !important;
}

.panel {
  padding: 23px;
  margin-bottom: 21px;
}

.panel h2 {
  color: #405842;
  font-size: 19px;
  margin: 0 0 7px;
}

.titulo-panel {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  align-items: center;
}

.etiqueta {
  color: #607b62;
  background: #edf3e9;
  border-radius: 20px;
  padding: 7px 12px;
  font-size: 10px;
  font-weight: bold;
}

.grafico {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 15px;
  height: 240px;
  margin-top: 30px;
}

.barra-contenedor {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  gap: 7px;
}

.barra-contenedor > strong {
  font-size: 10px;
  color: #70806c;
  text-align: center;
  overflow-wrap: anywhere;
}

.barra-fondo {
  height: 145px;
  width: 100%;
  max-width: 55px;
  background: #f0f3ec;
  border-radius: 8px 8px 3px 3px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
  margin-top: auto;
}

.barra {
  width: 100%;
  min-height: 0;
  background: #759174;
  border-radius: 7px 7px 0 0;
  transition: height .3s;
}

.barra-contenedor > span {
  font-size: 13px;
  font-weight: bold;
  color: #526b52;
}

.barra-contenedor small {
  color: #929d8e;
  font-size: 10px;
}

.resumen-grafico {
  display: flex;
  gap: 35px;
  flex-wrap: wrap;
  border-top: 1px solid #edf0e9;
  padding-top: 17px;
  margin-top: 15px;
}

.resumen-grafico div,
.comparacion div {
  display: grid;
  gap: 6px;
}

.resumen-grafico span,
.comparacion span {
  color: #899587;
  font-size: 12px;
}

.resumen-grafico strong,
.comparacion strong {
  color: #526d53;
  font-size: 17px;
}

.dos-columnas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.comparacion {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 25px 0;
}

.comparacion div {
  padding: 15px;
  background: #f6f8f3;
  border-radius: 9px;
  min-width: 0;
}

.comparacion strong {
  font-size: 18px;
  overflow-wrap: anywhere;
}

.variacion {
  display: inline-block;
  padding: 9px 13px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: bold;
}

.sube {
  background: #eaf3e8;
  color: #527b59;
}

.baja {
  background: #faece9;
  color: #b45e54;
}

.lista-pagos {
  display: grid;
  gap: 18px;
  margin-top: 24px;
}

.fila-pago {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  margin-bottom: 8px;
}

.fila-pago strong {
  color: #526652;
  text-transform: capitalize;
}

.fila-pago span {
  color: #70816c;
}

.progreso {
  height: 9px;
  background: #edf1e9;
  border-radius: 10px;
  overflow: hidden;
}

.progreso div {
  height: 100%;
  background: #799576;
  border-radius: 10px;
}

.ranking {
  display: grid;
  gap: 13px;
  margin-top: 22px;
}

.fila-ranking {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid #eef0eb;
}

.puesto {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #edf3e9;
  color: #607b62;
  font-weight: bold;
}

.datos-producto {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.datos-producto strong {
  overflow-wrap: anywhere;
  font-size: 13px;
}

.datos-producto small {
  color: #899587;
}

.fila-ranking > strong {
  color: #607b62;
  font-size: 13px;
  white-space: nowrap;
}

.stock-resumen {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 22px 0;
}

.stock-alerta {
  display: grid;
  gap: 6px;
  padding: 14px;
  border-radius: 9px;
}

.stock-alerta span {
  font-size: 12px;
}

.stock-alerta strong {
  font-size: 25px;
}

.agotado {
  background: #faeeeb;
  color: #b45e54;
}

.bajo {
  background: #f8f2e4;
  color: #a17a36;
}

.alertas {
  display: grid;
  gap: 10px;
}

.alertas div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid #eef0eb;
  font-size: 12px;
}

.alertas strong {
  overflow-wrap: anywhere;
}

.texto-agotado {
  color: #bd6259;
  font-weight: bold;
}

.texto-bajo {
  color: #a17a36;
  font-weight: bold;
}

.economia-filas {
  margin-top: 20px;
}

.economia-filas div {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  padding: 14px 0;
  border-bottom: 1px solid #edf0e9;
}

.economia-filas span {
  color: #718071;
  font-size: 14px;
}

.economia-filas strong {
  color: #526d53;
}

.economia-filas .texto-gasto {
  color: #bd6259;
}

.economia-filas .resultado {
  border-bottom: 0;
  margin-top: 5px;
  padding-top: 20px;
}

.resultado strong {
  font-size: 21px;
}

.nota {
  color: #8a9687;
  font-size: 12px;
  line-height: 1.6;
  margin: 10px 0 20px;
}

.actualizar {
  display: flex;
  justify-content: flex-end;
}

.actualizar button {
  background: #607b62;
  color: white;
}

.cargando,
.vacio {
  color: #899587;
  padding: 18px 0;
  font-size: 13px;
}

.mensaje {
  padding: 13px;
  border-radius: 8px;
  margin-bottom: 18px;
}

.error {
  color: #a94442;
  background: #fae9e7;
}

@media (max-width: 1000px) {
  .tarjetas {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dos-columnas {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .indicadores-page {
    padding: 17px;
  }

  .tarjetas {
    grid-template-columns: 1fr;
  }

  .grafico {
    gap: 5px;
  }

  .barra-contenedor > strong {
    font-size: 8px;
  }

  .comparacion {
    grid-template-columns: 1fr;
  }
}
</style>
