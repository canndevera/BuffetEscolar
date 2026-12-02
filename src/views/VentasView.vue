
<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/supabase'

const productos = ref([])
const carrito = ref([])
const metodoPago = ref('efectivo')
const cargando = ref(true)
const guardando = ref(false)
const mensaje = ref('')
const error = ref('')

const total = computed(() =>
  carrito.value.reduce(
    (suma, item) => suma + Number(item.precio) * item.cantidad,
    0
  )
)

async function cargarProductos() {
  cargando.value = true
  error.value = ''

  const { data, error: errorProductos } = await supabase
    .from('productos')
    .select('id, nombre, precio, stock, activo')
    .eq('activo', true)
    .order('nombre')

  if (errorProductos) {
    error.value = 'No se pudieron cargar los productos: ' + errorProductos.message
  } else {
    productos.value = data || []
  }

  cargando.value = false
}

function agregarProducto(producto) {
  mensaje.value = ''
  error.value = ''

  const existente = carrito.value.find(
    item => item.id === producto.id
  )

  if (existente) {
    if (existente.cantidad >= Number(producto.stock)) {
      error.value = 'No hay suficiente stock disponible.'
      return
    }

    existente.cantidad++
  } else {
    if (Number(producto.stock) <= 0) {
      error.value = 'Este producto no tiene stock disponible.'
      return
    }

    carrito.value.push({
      id: producto.id,
      nombre: producto.nombre,
      precio: Number(producto.precio),
      stock: Number(producto.stock),
      cantidad: 1
    })
  }
}

function cambiarCantidad(item, cambio) {
  const nuevaCantidad = item.cantidad + cambio

  if (nuevaCantidad <= 0) {
    carrito.value = carrito.value.filter(p => p.id !== item.id)
    return
  }

  if (nuevaCantidad > item.stock) {
    error.value = 'No hay suficiente stock disponible.'
    return
  }

  error.value = ''
  item.cantidad = nuevaCantidad
}

function formatoPrecio(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(valor)
}

async function confirmarVenta() {
  mensaje.value = ''
  error.value = ''

  if (carrito.value.length === 0) {
    error.value = 'Agregá al menos un producto.'
    return
  }

  for (const item of carrito.value) {
    const productoActual = productos.value.find(p => p.id === item.id)

    if (!productoActual || Number(productoActual.stock) < item.cantidad) {
      error.value = `No hay stock suficiente de ${item.nombre}.`
      await cargarProductos()
      return
    }
  }

  guardando.value = true

  try {
    const { data: sesion, error: errorSesion } =
      await supabase.auth.getUser()

    if (errorSesion || !sesion?.user) {
      throw new Error('No hay una sesión activa.')
    }

    // GUARDAR LA VENTA
    const { data: venta, error: errorVenta } = await supabase
      .from('ventas')
      .insert({
        usuario_id: sesion.user.id,
        total: total.value,
        metodo_pago: metodoPago.value
      })
      .select('id')
      .single()

    if (errorVenta) throw errorVenta

    // GUARDAR LOS DETALLES
    const detalles = carrito.value.map(item => ({
      venta_id: venta.id,
      producto_id: item.id,
      cantidad: item.cantidad,
      precio_unitario: item.precio,
      subtotal: item.precio * item.cantidad
    }))

    const { error: errorDetalles } = await supabase
      .from('detalle_ventas')
      .insert(detalles)

    if (errorDetalles) throw errorDetalles

    // DESCONTAR EL STOCK
    for (const item of carrito.value) {
      const nuevoStock = item.stock - item.cantidad

      const { error: errorStock } = await supabase
        .from('productos')
        .update({ stock: nuevoStock })
        .eq('id', item.id)

      if (errorStock) throw errorStock
    }

    mensaje.value = `¡Venta registrada correctamente! Total: ${formatoPrecio(total.value)}`

    carrito.value = []
    metodoPago.value = 'efectivo'

    await cargarProductos()

  } catch (e) {
    console.error('Error al registrar venta:', e)
    error.value = 'No se pudo completar la venta: ' + e.message
  } finally {
    guardando.value = false
  }
}

onMounted(cargarProductos)
</script>

<template>
  <main class="ventas-page">
    <header class="encabezado">
      <div>
        <h1>Gestión de ventas 🛒</h1>
        <p>Registrá las ventas y controlá los productos vendidos.</p>
      </div>
      <RouterLink to="/inicio" class="volver">← Volver al inicio</RouterLink>
    </header>

    <p v-if="error" class="mensaje error">{{ error }}</p>
    <p v-if="mensaje" class="mensaje correcto">{{ mensaje }}</p>

    <p v-if="cargando">Cargando productos...</p>

    <div v-else class="contenido">
      <section class="panel">
        <h2>Productos disponibles</h2>

        <div v-if="productos.length" class="productos">
          <article
            v-for="producto in productos"
            :key="producto.id"
            class="producto"
          >
            <div>
              <h3>{{ producto.nombre }}</h3>
              <p>{{ formatoPrecio(Number(producto.precio)) }}</p>
              <small>Stock: {{ producto.stock }}</small>
            </div>

            <button
              type="button"
              @click="agregarProducto(producto)"
              :disabled="Number(producto.stock) <= 0 || guardando"
            >
              + Agregar
            </button>
          </article>
        </div>

        <p v-else>No hay productos activos disponibles.</p>
      </section>

      <section class="panel carrito">
        <h2>Carrito de venta</h2>

        <div v-if="carrito.length">
          <article
            v-for="item in carrito"
            :key="item.id"
            class="item-carrito"
          >
            <div>
              <strong>{{ item.nombre }}</strong>
              <small>{{ formatoPrecio(item.precio) }} c/u</small>
            </div>

            <div class="cantidad">
              <button type="button" @click="cambiarCantidad(item, -1)">−</button>
              <strong>{{ item.cantidad }}</strong>
              <button type="button" @click="cambiarCantidad(item, 1)">+</button>
            </div>

            <strong>{{ formatoPrecio(item.precio * item.cantidad) }}</strong>
          </article>
        </div>

        <p v-else class="vacio">Todavía no agregaste productos.</p>

        <div class="pago">
          <label for="metodo">Medio de pago</label>
          <select id="metodo" v-model="metodoPago">
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
            <option value="tarjeta">Tarjeta</option>
          </select>
        </div>

        <div class="total">
          <span>Total de la venta</span>
          <strong>{{ formatoPrecio(total) }}</strong>
        </div>

        <button
          class="confirmar"
          type="button"
          @click="confirmarVenta"
          :disabled="guardando || carrito.length === 0"
        >
          {{ guardando ? 'Registrando venta...' : 'Confirmar venta' }}
        </button>
      </section>
    </div>
  </main>
</template>

<style scoped>
.ventas-page {
  min-height: 100vh;
  padding: 30px;
  background: #f4f7f2;
  color: #344334;
  font-family: Arial, Helvetica, sans-serif;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 25px;
}

h1 {
  color: #40563c;
  margin: 0 0 8px;
}

.encabezado p {
  color: #899587;
  margin: 0;
}

.volver {
  color: #587450;
  text-decoration: none;
  font-weight: bold;
}

.contenido {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 22px;
  align-items: start;
}

.panel {
  background: white;
  border: 1px solid #edf0e9;
  border-radius: 16px;
  padding: 22px;
  box-shadow: 0 4px 15px rgba(50, 70, 45, 0.04);
}

h2 {
  color: #526b4c;
  margin: 0 0 20px;
}

.productos {
  display: grid;
  gap: 12px;
}

.producto,
.item-carrito {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 1px solid #edf0e9;
  border-radius: 12px;
}

.producto h3 {
  margin: 0 0 6px;
  font-size: 15px;
}

.producto p {
  color: #587450;
  font-weight: bold;
  margin: 0 0 5px;
}

.producto small,
.item-carrito small {
  display: block;
  color: #929d8e;
  margin-top: 5px;
}

button {
  border: none;
  border-radius: 9px;
  padding: 10px 14px;
  background: #eaf1e5;
  color: #587450;
  font-weight: bold;
  cursor: pointer;
}

button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.item-carrito {
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.cantidad {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cantidad button {
  padding: 6px 11px;
}

.pago {
  display: grid;
  gap: 9px;
  margin-top: 22px;
}

.pago label {
  font-weight: bold;
}

.pago select {
  padding: 12px;
  border: 1px solid #d8e0da;
  border-radius: 9px;
  font: inherit;
}

.total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 25px 0;
  padding-top: 18px;
  border-top: 1px solid #edf0e9;
}

.total strong {
  color: #526b4c;
  font-size: 23px;
}

.confirmar {
  width: 100%;
  padding: 14px;
  background: #527b61;
  color: white;
  font-size: 15px;
}

.vacio {
  color: #929d8e;
  text-align: center;
  padding: 20px;
}

.mensaje {
  padding: 13px;
  border-radius: 9px;
  margin-bottom: 18px;
}

.error {
  background: #fdeaea;
  color: #a33333;
}

.correcto {
  background: #e7f4e9;
  color: #397348;
}

@media (max-width: 800px) {
  .contenido {
    grid-template-columns: 1fr;
  }

  .encabezado {
    flex-direction: column;
    align-items: flex-start;
  }

  .ventas-page {
    padding: 18px;
  }
}
</style>