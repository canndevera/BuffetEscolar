
<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/supabase'

const router = useRouter()

const correoUsuario = ref('')
const rolUsuario = ref('')
const cerrandoSesion = ref(false)

const cargandoDatos = ref(true)
const errorDatos = ref('')

const totalProductos = ref(0)
const stockDisponible = ref(0)
const ventasDia = ref(0)
const ingresosDia = ref(0)
const movimientos = ref([])

const puedeVerIngresos = () =>
  ['administrador', 'encargado'].includes(rolUsuario.value)

function fechaActual() {
  const ahora = new Date()
  const anio = ahora.getFullYear()
  const mes = String(ahora.getMonth() + 1).padStart(2, '0')
  const dia = String(ahora.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

function obtenerFecha(registro) {
  const valor = registro.created_at || registro.fecha

  if (!valor) return ''

  if (String(valor).includes('T')) {
    const fecha = new Date(valor)
    if (Number.isNaN(fecha.getTime())) return ''
    return fechaActualDeObjeto(fecha)
  }

  return String(valor).slice(0, 10)
}

function fechaActualDeObjeto(fecha) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

function formatoDinero(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(Number(valor) || 0)
}

function formatoFechaHora(valor) {
  if (!valor) return 'Fecha no disponible'

  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return String(valor)

  return fecha.toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

async function cargarDatos() {
  cargandoDatos.value = true
  errorDatos.value = ''

  const hoy = fechaActual()

  try {
    const consultas = [
      supabase
        .from('productos')
        .select('id, stock, activo'),

      supabase
        .from('ventas')
        .select('*'),

      puedeVerIngresos()
        ? supabase.from('ingresos').select('*')
        : Promise.resolve({ data: [], error: null })
    ]

    const [respuestaProductos, respuestaVentas, respuestaIngresos] =
      await Promise.all(consultas)

    if (respuestaProductos.error) throw respuestaProductos.error
    if (respuestaVentas.error) throw respuestaVentas.error
    if (respuestaIngresos.error) throw respuestaIngresos.error

    const productos = respuestaProductos.data || []
    const ventas = respuestaVentas.data || []
    const ingresos = respuestaIngresos.data || []

    const productosActivos = productos.filter(p => p.activo === true)

    totalProductos.value = productosActivos.length

    stockDisponible.value = productosActivos.reduce(
      (total, producto) => total + Number(producto.stock || 0),
      0
    )

    const ventasHoy = ventas.filter(
      venta => obtenerFecha(venta) === hoy
    )

    const ingresosHoy = ingresos.filter(
      ingreso => obtenerFecha(ingreso) === hoy
    )

    ventasDia.value = ventasHoy.reduce(
      (total, venta) => total + Number(venta.total || 0),
      0
    )

    ingresosDia.value = ingresosHoy.reduce(
      (total, ingreso) => total + Number(ingreso.monto || 0),
      0
    )

    const ultimasVentas = ventas.map(venta => ({
      id: `venta-${venta.id}`,
      tipo: 'Venta',
      descripcion: `Venta registrada · ${venta.metodo_pago || 'Sin medio de pago'}`,
      monto: Number(venta.total || 0),
      fecha: venta.created_at || venta.fecha || ''
    }))

    const ultimosIngresos = ingresos.map(ingreso => ({
      id: `ingreso-${ingreso.id}`,
      tipo: 'Ingreso',
      descripcion: ingreso.descripcion || 'Ingreso registrado',
      monto: Number(ingreso.monto || 0),
      fecha: ingreso.created_at || ingreso.fecha || ''
    }))

    movimientos.value = [...ultimasVentas, ...ultimosIngresos]
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
      .slice(0, 5)

  } catch (error) {
    console.error('Error al cargar el inicio:', error)
    errorDatos.value = 'No se pudieron cargar todos los datos: ' + error.message
  } finally {
    cargandoDatos.value = false
  }
}

onMounted(async () => {
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    console.error(error?.message)
    return
  }

  correoUsuario.value = user.email

  const { data: perfil, error: errorPerfil } = await supabase
    .from('perfiles')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (errorPerfil) {
    console.error(errorPerfil.message)
    return
  }

  rolUsuario.value = perfil.rol
  await cargarDatos()
})

async function cerrarSesion() {
  try {
    cerrandoSesion.value = true

    const { error } = await supabase.auth.signOut()

    if (error) throw error

    router.push('/login')
  } catch (error) {
    alert(error.message)
  } finally {
    cerrandoSesion.value = false
  }
}
</script>

<template>
  <div class="panel">
    <aside class="sidebar">
      <div class="marca">
        <div class="logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 21c-4-2-7-6-7-11 5 0 9 2 10 6 1-4 3-6 6-7 0 6-3 10-9 12Z"/>
            <path d="M12 21c0-5 2-9 7-12"/>
          </svg>
        </div>
        <div>
          <h2>Buffet Escolar</h2>
          <small>Sistema de gestión</small>
        </div>
      </div>

      <nav>
        <p class="titulo-menu">MENÚ PRINCIPAL</p>

        <RouterLink to="/inicio" class="opcion activa">
          <span>⌂</span>
          <span>Inicio</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado', 'vendedor'].includes(rolUsuario)"
          to="/productos"
          class="opcion"
        >
          <span>▤</span>
          <span>Productos</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado'].includes(rolUsuario)"
          to="/stock"
          class="opcion"
        >
          <span>↗</span>
          <span>Stock</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado', 'vendedor'].includes(rolUsuario)"
          to="/ventas"
          class="opcion"
        >
          <span>🛒</span>
          <span>Ventas</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado'].includes(rolUsuario)"
          to="/gastos"
          class="opcion"
        >
          <span>▣</span>
          <span>Gastos</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado'].includes(rolUsuario)"
          to="/ingresos"
          class="opcion"
        >
          <span>$</span>
          <span>Ingresos</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado'].includes(rolUsuario)"
          to="/reportes"
          class="opcion"
        >
          <span>▥</span>
          <span>Reportes</span>
        </RouterLink>

        <!-- NUEVO APARTADO INDICADORES -->
        <RouterLink
          v-if="['administrador', 'encargado'].includes(rolUsuario)"
          to="/indicadores"
          class="opcion"
        >
          <span>▥</span>
          <span>Indicadores</span>
        </RouterLink>

        <RouterLink
          v-if="['administrador', 'encargado'].includes(rolUsuario)"
          to="/usuarios"
          class="opcion"
        >
          <span>♙</span>
          <span>Usuarios</span>
        </RouterLink>
      </nav>

      <div class="usuario">
        <div class="usuario-icono">♙</div>
        <div class="datos-usuario">
          <strong>{{ rolUsuario ? rolUsuario.charAt(0).toUpperCase() + rolUsuario.slice(1) : 'Usuario' }}</strong>
          <small>{{ correoUsuario }}</small>
        </div>
      </div>

      <button class="salir" @click="cerrarSesion" :disabled="cerrandoSesion">
        {{ cerrandoSesion ? 'Cerrando...' : 'Cerrar sesión' }}
      </button>
    </aside>

    <main class="contenido">
      <header class="encabezado">
        <div>
          <h1>¡Bienvenido al buffet!</h1>
          <p>Administrá tu buffet escolar desde un solo lugar.</p>
        </div>

        <span class="estado">
          <span class="punto"></span>
          Sistema conectado
        </span>
      </header>

      <section class="bienvenida">
        <div>
          <h2>Panel de control</h2>
          <p>
            Desde aquí vas a poder administrar los productos,
            controlar el stock y registrar las ventas.
          </p>
        </div>

        <div class="bienvenida-icono">▣</div>
      </section>

      <div v-if="errorDatos" class="error-datos">
        {{ errorDatos }}
      </div>

      <h3 class="subtitulo">Resumen general</h3>

      <section class="tarjetas">
        <article class="tarjeta">
          <div class="tarjeta-icono">▤</div>
          <p>Productos activos</p>
          <h2>{{ cargandoDatos ? '...' : totalProductos }}</h2>
          <small>Productos disponibles en el sistema</small>
        </article>

        <article class="tarjeta">
          <div class="tarjeta-icono">↗</div>
          <p>Stock disponible</p>
          <h2>{{ cargandoDatos ? '...' : stockDisponible }}</h2>
          <small>Unidades disponibles de productos activos</small>
        </article>

        <article class="tarjeta">
          <div class="tarjeta-icono">▣</div>
          <p>Ventas del día</p>
          <h2>{{ cargandoDatos ? '...' : formatoDinero(ventasDia) }}</h2>
          <small>Importe total de ventas de hoy</small>
        </article>

        <article v-if="puedeVerIngresos()" class="tarjeta">
          <div class="tarjeta-icono">$</div>
          <p>Ingresos del día</p>
          <h2>{{ cargandoDatos ? '...' : formatoDinero(ingresosDia) }}</h2>
          <small>Ingresos adicionales registrados hoy</small>
        </article>
      </section>

      <section class="actividad">
        <div class="titulo-actividad">
          <h3>Actividad reciente</h3>
          <button type="button" @click="cargarDatos" :disabled="cargandoDatos">
            {{ cargandoDatos ? 'Actualizando...' : 'Actualizar' }}
          </button>
        </div>

        <div v-if="cargandoDatos" class="vacio">
          Cargando movimientos...
        </div>

        <div v-else-if="movimientos.length" class="lista-actividad">
          <article
            v-for="movimiento in movimientos"
            :key="movimiento.id"
            class="movimiento"
          >
            <div class="movimiento-icono">
              {{ movimiento.tipo === 'Venta' ? '▣' : '$' }}
            </div>

            <div class="movimiento-datos">
              <strong>{{ movimiento.tipo }}</strong>
              <p>{{ movimiento.descripcion }}</p>
              <small>{{ formatoFechaHora(movimiento.fecha) }}</small>
            </div>

            <strong class="movimiento-monto">
              {{ formatoDinero(movimiento.monto) }}
            </strong>
          </article>
        </div>

        <div v-else class="vacio">
          <div class="actividad-icono">▤</div>
          <p>Todavía no hay movimientos registrados.</p>
          <small>
            Cuando registres ventas o ingresos, aparecerán aquí.
          </small>
        </div>
      </section>

      <footer>
        Sistema de Gestión del Buffet Escolar · 2026
      </footer>
    </main>
  </div>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

.panel {
  min-height: 100vh;
  display: flex;
  background: #f5f5ef;
  color: #303d34;
  font-family: Arial, Helvetica, sans-serif;
}

.sidebar {
  width: 260px;
  min-height: 100vh;
  background: #ffffff;
  padding: 28px 20px;
  display: flex;
  flex-direction: column;
  box-shadow: 3px 0 18px rgba(50, 70, 45, 0.05);
  flex-shrink: 0;
}

.marca {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 5px 5px 30px;
  border-bottom: 1px solid #edf0e9;
}

.logo {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  color: #607b62;
  background: #e9efe5;
  border-radius: 13px;
}

.logo svg {
  width: 27px;
  height: 27px;
}

.marca h2 {
  font-size: 19px;
  margin: 0 0 5px;
  color: #526b4c;
}

.marca small {
  color: #98a394;
  font-size: 12px;
}

.titulo-menu {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #929d8e;
  margin: 28px 10px 14px;
}

.sidebar nav {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.opcion {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 13px 14px;
  border-radius: 10px;
  text-decoration: none;
  color: #697766;
  font-size: 14px;
  cursor: pointer;
  transition: 0.2s ease;
}

.opcion span:first-child {
  width: 19px;
  text-align: center;
  font-size: 18px;
}

.opcion:hover,
.opcion.activa {
  background: #eaf1e5;
  color: #587450;
}

.opcion.activa {
  font-weight: 700;
}

.usuario {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  padding: 18px 5px;
  border-top: 1px solid #edf0e9;
  overflow: hidden;
}

.usuario-icono {
  width: 39px;
  height: 39px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: #607b62;
  background: #edf4e9;
  border-radius: 50%;
}

.datos-usuario {
  min-width: 0;
}

.usuario strong,
.usuario small {
  display: block;
}

.usuario strong {
  font-size: 13px;
  color: #526b4c;
}

.usuario small {
  font-size: 11px;
  color: #929d8e;
  overflow-wrap: anywhere;
}

.salir {
  width: 100%;
  padding: 13px;
  border: 1px solid #f0ded9;
  border-radius: 10px;
  background: #fff5f2;
  color: #ad675c;
  font-size: 14px;
  cursor: pointer;
}

.salir:hover {
  background: #f9e8e3;
}

.salir:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.contenido {
  flex: 1;
  min-width: 0;
  padding: 38px 42px;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 30px;
}

.encabezado h1 {
  font-size: 27px;
  color: #40563c;
  margin: 0 0 9px;
}

.encabezado p {
  color: #899587;
  font-size: 14px;
  margin: 0;
}

.estado {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #e8f4e7;
  color: #64865d;
  padding: 10px 15px;
  border-radius: 20px;
  font-size: 12px;
  white-space: nowrap;
}

.punto {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6e9a65;
}

.bienvenida {
  background: linear-gradient(120deg, #e5efdf, #f5eee2);
  border-radius: 17px;
  padding: 30px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 32px;
}

.bienvenida h2 {
  color: #506849;
  font-size: 22px;
  margin: 0 0 12px;
}

.bienvenida p {
  color: #788674;
  font-size: 14px;
  line-height: 1.7;
  max-width: 550px;
  margin: 0;
}

.bienvenida-icono {
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: #688365;
  background: rgba(255, 255, 255, 0.55);
  border-radius: 18px;
  font-size: 35px;
}

.subtitulo {
  color: #4c6048;
  font-size: 19px;
  margin: 0 0 18px;
}

.tarjetas {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 30px;
}

.tarjeta {
  background: #ffffff;
  border-radius: 15px;
  padding: 22px;
  box-shadow: 0 3px 12px rgba(50, 70, 45, 0.04);
  border: 1px solid #e8ebe3;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  min-width: 0;
}

.tarjeta:hover {
  transform: translateY(-3px);
  box-shadow: 0 7px 17px rgba(50, 70, 45, 0.07);
}

.tarjeta-icono {
  display: grid;
  place-items: center;
  width: 43px;
  height: 43px;
  border-radius: 12px;
  background: #edf2e9;
  color: #607b62;
  font-size: 22px;
}

.tarjeta p {
  color: #849080;
  font-size: 13px;
  margin: 17px 0 8px;
}

.tarjeta h2 {
  color: #526b4c;
  font-size: 23px;
  margin: 0 0 8px;
  overflow-wrap: anywhere;
}

.tarjeta small {
  color: #929d8e;
  font-size: 11px;
}

.actividad {
  background: #ffffff;
  padding: 25px;
  border-radius: 15px;
  border: 1px solid #e8ebe3;
  box-shadow: 0 3px 12px rgba(50, 70, 45, 0.04);
}

.titulo-actividad {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 18px;
}

.actividad h3 {
  color: #4c6048;
  font-size: 18px;
  margin: 0;
}

.titulo-actividad button {
  border: 1px solid #dce6d8;
  border-radius: 8px;
  padding: 8px 12px;
  background: #edf2e9;
  color: #587450;
  cursor: pointer;
}

.titulo-actividad button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.lista-actividad {
  display: grid;
}

.movimiento {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 0;
  border-bottom: 1px solid #edf0e9;
}

.movimiento:last-child {
  border-bottom: none;
}

.movimiento-icono {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 12px;
  background: #edf2e9;
  color: #607b62;
  font-size: 20px;
}

.movimiento-datos {
  min-width: 0;
  flex: 1;
}

.movimiento-datos strong {
  color: #526b4c;
  font-size: 14px;
}

.movimiento-datos p {
  color: #71806c;
  font-size: 13px;
  margin: 5px 0;
}

.movimiento-datos small {
  color: #929d8e;
  font-size: 11px;
}

.movimiento-monto {
  color: #526b4c;
  font-size: 14px;
  white-space: nowrap;
}

.vacio {
  text-align: center;
  padding: 25px 10px;
}

.actividad-icono {
  width: 55px;
  height: 55px;
  display: grid;
  place-items: center;
  margin: 0 auto;
  border-radius: 15px;
  color: #71876d;
  background: #edf2e9;
  font-size: 25px;
}

.vacio p {
  color: #71806c;
  font-size: 14px;
  margin: 14px 0 7px;
}

.vacio small {
  color: #929d8e;
  font-size: 12px;
}

.error-datos {
  padding: 13px 15px;
  margin-bottom: 20px;
  border-radius: 9px;
  background: #fff0ed;
  color: #a94f45;
  font-size: 13px;
}

footer {
  text-align: center;
  color: #929d8e;
  font-size: 12px;
  padding: 30px 10px 10px;
}

@media (max-width: 1100px) {
  .tarjetas {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .contenido {
    padding: 30px 25px;
  }
}

@media (max-width: 700px) {
  .panel {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
    min-height: auto;
  }

  .usuario {
    margin-top: 25px;
  }

  .contenido {
    padding: 25px 18px;
  }

  .encabezado {
    flex-direction: column;
    align-items: flex-start;
  }

  .bienvenida {
    padding: 22px;
  }

  .bienvenida-icono {
    width: 58px;
    height: 58px;
  }

  .tarjetas {
    grid-template-columns: 1fr;
  }

  .movimiento {
    flex-wrap: wrap;
  }
}
</style>
