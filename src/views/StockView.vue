
<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/supabase'

const productos = ref([])
const movimientos = ref([])
const rol = ref('')
const cargando = ref(true)
const guardando = ref(false)
const mensaje = ref('')
const error = ref('')

const productoId = ref('')
const tipo = ref('entrada')
const cantidad = ref('')
const motivo = ref('')

const puedeModificar = computed(() =>
  ['administrador', 'admin', 'encargado'].includes(
    String(rol.value).trim().toLowerCase()
  )
)

const productosBajoStock = computed(() =>
  productos.value.filter(
    p => Number(p.stock) <= Number(p.stock_minimo)
  )
)

async function cargarDatos() {
  cargando.value = true
  error.value = ''
  rol.value = ''

  try {
    const { data: sesion, error: errorSesion } =
      await supabase.auth.getUser()

    const usuario = sesion?.user

    if (errorSesion || !usuario) {
      error.value = 'No hay una sesión activa.'
      return
    }

    const { data: perfil, error: errorPerfil } = await supabase
      .from('perfiles')
      .select('rol')
      .eq('correo', usuario.email)
      .maybeSingle()

    if (errorPerfil) {
      console.error('Error al consultar perfil:', errorPerfil)
    }

    rol.value = perfil?.rol
      ? String(perfil.rol).trim().toLowerCase()
      : ''

    const { data: lista, error: errorProductos } = await supabase
      .from('productos')
      .select('id, nombre, categoria, stock, stock_minimo, activo')
      .order('nombre')

    if (errorProductos) {
      console.error('Error al cargar productos:', errorProductos)
      error.value = `No se pudieron cargar los productos: ${errorProductos.message}`
      return
    }

    productos.value = lista || []

    const { data: historial, error: errorMovimientos } = await supabase
      .from('movimientos_stock')
      .select('id, producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, created_at')
      .order('created_at', { ascending: false })
      .limit(50)

    if (errorMovimientos) {
      console.error('Error al cargar movimientos:', errorMovimientos)
      error.value = `No se pudo cargar el historial: ${errorMovimientos.message}`
    } else {
      movimientos.value = historial || []
    }

  } catch (e) {
    console.error('Error inesperado:', e)
    error.value = 'Ocurrió un error al cargar la información.'
  } finally {
    cargando.value = false
  }
}

function nombreProducto(id) {
  return productos.value.find(p => p.id === id)?.nombre || 'Producto eliminado'
}

async function registrarMovimiento() {
  mensaje.value = ''
  error.value = ''

  if (!puedeModificar.value) {
    error.value = 'No tenés permisos para modificar el stock.'
    return
  }

  const producto = productos.value.find(
    p => p.id === Number(productoId.value)
  )

  const valor = Number(cantidad.value)

  if (!producto) {
    error.value = 'Seleccioná un producto.'
    return
  }

  if (!Number.isInteger(valor) || valor <= 0) {
    error.value = 'Ingresá una cantidad entera mayor a cero.'
    return
  }

  const anterior = Number(producto.stock)
  let nuevo = anterior

  if (tipo.value === 'entrada') nuevo = anterior + valor
  if (tipo.value === 'salida') nuevo = anterior - valor
  if (tipo.value === 'ajuste') nuevo = valor

  if (nuevo < 0) {
    error.value = 'No hay suficiente stock para realizar esa salida.'
    return
  }

  guardando.value = true

  try {
    const { data: sesion, error: errorSesion } =
      await supabase.auth.getUser()

    if (errorSesion || !sesion?.user) {
      error.value = 'No hay una sesión activa.'
      return
    }

    const { error: errorActualizar } = await supabase
      .from('productos')
      .update({ stock: nuevo })
      .eq('id', producto.id)

    if (errorActualizar) {
      console.error('Error al actualizar stock:', errorActualizar)
      error.value = `No se pudo actualizar el stock: ${errorActualizar.message}`
      return
    }

    const { error: errorRegistrar } = await supabase
      .from('movimientos_stock')
      .insert({
        producto_id: producto.id,
        tipo: tipo.value,
        cantidad: valor,
        stock_anterior: anterior,
        stock_nuevo: nuevo,
        motivo: motivo.value.trim() || null,
        usuario_id: sesion.user.id
      })

    if (errorRegistrar) {
      console.error('Error al registrar movimiento:', errorRegistrar)
      error.value = `El stock se actualizó, pero no se guardó el historial: ${errorRegistrar.message}`
      await cargarDatos()
      return
    }

    mensaje.value = 'Movimiento registrado correctamente.'
    productoId.value = ''
    cantidad.value = ''
    motivo.value = ''

    await cargarDatos()

  } catch (e) {
    console.error('Error inesperado:', e)
    error.value = 'Ocurrió un error al registrar el movimiento.'
  } finally {
    guardando.value = false
  }
}

onMounted(cargarDatos)
</script>

<template>
  <main class="pagina">

    <header class="encabezado">
      <div>
        <h1>Gestión de stock</h1>
        <p>Controlá las existencias y los movimientos de productos.</p>
      </div>

      <RouterLink to="/inicio" class="boton-volver">
        Volver al inicio
      </RouterLink>
    </header>

    <div v-if="cargando" class="cargando">
      Cargando información...
    </div>

    <p v-if="error" class="mensaje error">{{ error }}</p>
    <p v-if="mensaje" class="mensaje correcto">{{ mensaje }}</p>

    <template v-if="!cargando">

      <section class="resumen">
        <article class="tarjeta">
          <span>Productos registrados</span>
          <strong>{{ productos.length }}</strong>
        </article>

        <article class="tarjeta">
          <span>Productos con stock bajo</span>
          <strong>{{ productosBajoStock.length }}</strong>
        </article>

        <article class="tarjeta">
          <span>Movimientos recientes</span>
          <strong>{{ movimientos.length }}</strong>
        </article>
      </section>

      <section class="panel" v-if="puedeModificar">
        <div class="encabezado-panel">
          <div>
            <h2>Registrar movimiento</h2>
            <p>Ingresá los datos para actualizar las existencias.</p>
          </div>
        </div>

        <form @submit.prevent="registrarMovimiento">

          <div class="campo">
            <label>Producto</label>
            <select v-model="productoId" required>
              <option value="" disabled>Seleccioná un producto</option>
              <option
                v-for="producto in productos"
                :key="producto.id"
                :value="producto.id"
              >
                {{ producto.nombre }} — Stock: {{ producto.stock }}
              </option>
            </select>
          </div>

          <div class="campo">
            <label>Tipo de movimiento</label>
            <select v-model="tipo">
              <option value="entrada">Entrada de stock</option>
              <option value="salida">Salida de stock</option>
              <option value="ajuste">Ajuste de stock</option>
            </select>
          </div>

          <div class="campo">
            <label>
              {{ tipo === 'ajuste' ? 'Nuevo stock total' : 'Cantidad' }}
            </label>
            <input
              v-model="cantidad"
              type="number"
              min="1"
              step="1"
              required
              placeholder="Ingresá una cantidad"
            />
          </div>

          <div class="campo">
            <label>Motivo (opcional)</label>
            <input
              v-model="motivo"
              type="text"
              placeholder="Ej.: reposición, venta, pérdida..."
            />
          </div>

          <button type="submit" class="boton-principal" :disabled="guardando">
            {{ guardando ? 'Guardando...' : 'Registrar movimiento' }}
          </button>
        </form>
      </section>

      <section class="panel">
        <div class="encabezado-panel">
          <div>
            <h2>Inventario actual</h2>
            <p>Consultá las cantidades disponibles de cada producto.</p>
          </div>
        </div>

        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Stock actual</th>
                <th>Stock mínimo</th>
                <th>Estado</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="producto in productos" :key="producto.id">
                <td class="nombre-producto">{{ producto.nombre }}</td>
                <td>{{ producto.categoria || '-' }}</td>
                <td>{{ producto.stock }}</td>
                <td>{{ producto.stock_minimo }}</td>
                <td>
                  <span
                    :class="Number(producto.stock) <= Number(producto.stock_minimo)
                      ? 'estado bajo' : 'estado disponible'"
                  >
                    {{ Number(producto.stock) <= Number(producto.stock_minimo)
                      ? 'Stock bajo' : 'Disponible' }}
                  </span>
                </td>
              </tr>

              <tr v-if="productos.length === 0">
                <td colspan="5" class="vacio">
                  Todavía no hay productos registrados.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="encabezado-panel">
          <div>
            <h2>Historial de movimientos</h2>
            <p>Últimos 50 movimientos registrados en el inventario.</p>
          </div>
        </div>

        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Movimiento</th>
                <th>Cantidad</th>
                <th>Stock anterior</th>
                <th>Stock nuevo</th>
                <th>Motivo</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="movimiento in movimientos" :key="movimiento.id">
                <td>{{ new Date(movimiento.created_at).toLocaleString('es-AR') }}</td>
                <td class="nombre-producto">{{ nombreProducto(movimiento.producto_id) }}</td>
                <td>
                  <span :class="['estado-movimiento', movimiento.tipo]">
                    {{ movimiento.tipo }}
                  </span>
                </td>
                <td>{{ movimiento.cantidad }}</td>
                <td>{{ movimiento.stock_anterior }}</td>
                <td>{{ movimiento.stock_nuevo }}</td>
                <td>{{ movimiento.motivo || '-' }}</td>
              </tr>

              <tr v-if="movimientos.length === 0">
                <td colspan="7" class="vacio">
                  Todavía no hay movimientos registrados.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

    </template>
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
  grid-column: 1 / -1;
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

button:disabled {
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

.nombre-producto {
  font-weight: 600;
}

.estado,
.estado-movimiento {
  display: inline-block;
  padding: 6px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
}

.bajo {
  background: #fff0df;
  color: #a45d16;
}

.disponible,
.estado-movimiento.entrada {
  background: #e7f1e4;
  color: #4c7451;
}

.estado-movimiento.salida {
  background: #fff0df;
  color: #a45d16;
}

.estado-movimiento.ajuste {
  background: #eee9f5;
  color: #78628f;
}

.vacio {
  padding: 25px;
  text-align: center;
  color: #849082;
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

  form {
    grid-template-columns: 1fr;
  }

  .boton-principal {
    width: 100%;
  }
}
</style>
