
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { supabase } from '@/supabase'

const productos = ref([])
const cargando = ref(false)
const guardando = ref(false)
const editando = ref(false)
const productoId = ref(null)
const mensaje = ref('')
const errorMensaje = ref('')
const archivoImagen = ref(null)
const vistaPrevia = ref('')
const imagenUrlExistente = ref('')
const imagenRutaExistente = ref('')
const inputImagen = ref(null)

const formulario = ref({
  nombre: '',
  descripcion: '',
  precio: '',
  costo: '',
  categoria: '',
  stock: 0,
  stock_minimo: 5,
  activo: true
})

async function cargarProductos() {
  cargando.value = true
  errorMensaje.value = ''

  const { data, error } = await supabase
    .from('productos')
    .select('*')
    .order('id', { ascending: false })

  if (error) errorMensaje.value = error.message
  else productos.value = data || []

  cargando.value = false
}

function seleccionarImagen(evento) {
  errorMensaje.value = ''
  const archivo = evento.target.files?.[0]

  if (!archivo) {
    archivoImagen.value = null
    liberarVistaPrevia()
    return
  }

  const tiposPermitidos = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ]

  if (!tiposPermitidos.includes(archivo.type)) {
    errorMensaje.value = 'La imagen debe ser JPG, PNG o WEBP.'
    evento.target.value = ''
    return
  }

  if (archivo.size > 5 * 1024 * 1024) {
    errorMensaje.value = 'La imagen no puede superar los 5 MB.'
    evento.target.value = ''
    return
  }

  liberarVistaPrevia()
  archivoImagen.value = archivo
  vistaPrevia.value = URL.createObjectURL(archivo)
}

function liberarVistaPrevia() {
  if (vistaPrevia.value) {
    URL.revokeObjectURL(vistaPrevia.value)
  }

  vistaPrevia.value = ''
}

async function subirImagen() {
  if (!archivoImagen.value) return null

  const {
    data: { user },
    error: errorUsuario
  } = await supabase.auth.getUser()

  if (errorUsuario || !user) {
    throw new Error('No hay un usuario autenticado.')
  }

  const extension = archivoImagen.value.name
    .split('.')
    .pop()
    .toLowerCase()

  const ruta = `${user.id}/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from('productos')
    .upload(ruta, archivoImagen.value, {
      cacheControl: '3600',
      upsert: false
    })

  if (error) throw error

  const { data } = supabase.storage
    .from('productos')
    .getPublicUrl(ruta)

  return {
    url: data.publicUrl,
    ruta
  }
}

function limpiarFormulario() {
  liberarVistaPrevia()

  formulario.value = {
    nombre: '',
    descripcion: '',
    precio: '',
    costo: '',
    categoria: '',
    stock: 0,
    stock_minimo: 5,
    activo: true
  }

  archivoImagen.value = null
  imagenUrlExistente.value = ''
  imagenRutaExistente.value = ''
  productoId.value = null
  editando.value = false

  if (inputImagen.value) {
    inputImagen.value.value = ''
  }
}

async function guardarProducto() {
  mensaje.value = ''
  errorMensaje.value = ''

  const precio = Number(formulario.value.precio)
  const costo = Number(formulario.value.costo)
  const stock = Number(formulario.value.stock)
  const stockMinimo = Number(formulario.value.stock_minimo)

  if (
    !formulario.value.nombre.trim() ||
    formulario.value.precio === '' ||
    formulario.value.costo === '' ||
    !Number.isFinite(precio) ||
    !Number.isFinite(costo) ||
    precio < 0 ||
    costo < 0 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isInteger(stockMinimo) ||
    stockMinimo < 0
  ) {
    errorMensaje.value =
      'Completá el nombre y los valores correctamente. Los precios no pueden ser negativos y el stock debe ser un número entero.'
    return
  }

  if (!editando.value && !archivoImagen.value) {
    errorMensaje.value =
      'Seleccioná una imagen para el producto.'
    return
  }

  guardando.value = true
  let nuevaImagen = null

  try {
    nuevaImagen = await subirImagen()

    const datos = {
      nombre: formulario.value.nombre.trim(),
      descripcion: formulario.value.descripcion.trim() || null,
      precio,
      costo,
      categoria: formulario.value.categoria.trim() || null,
      stock,
      stock_minimo: stockMinimo,
      activo: formulario.value.activo,
      imagen_url: (nuevaImagen?.url ?? imagenUrlExistente.value) || null,
      imagen_ruta: (nuevaImagen?.ruta ?? imagenRutaExistente.value) || null
    }

    let resultado

    if (editando.value) {
      resultado = await supabase
        .from('productos')
        .update(datos)
        .eq('id', productoId.value)
    } else {
      resultado = await supabase
        .from('productos')
        .insert([datos])
    }

    if (resultado.error) throw resultado.error

    if (nuevaImagen?.ruta && imagenRutaExistente.value) {
      const { error: errorBorrado } = await supabase.storage
        .from('productos')
        .remove([imagenRutaExistente.value])

      if (errorBorrado) {
        mensaje.value =
          'Producto guardado, pero no se pudo borrar la imagen anterior.'
      }
    }

    if (!mensaje.value) {
      mensaje.value = editando.value
        ? 'Producto actualizado correctamente.'
        : 'Producto agregado correctamente.'
    }

    limpiarFormulario()
    await cargarProductos()

  } catch (error) {
    if (nuevaImagen?.ruta) {
      await supabase.storage
        .from('productos')
        .remove([nuevaImagen.ruta])
    }

    errorMensaje.value =
      error.message || 'Ocurrió un error al guardar el producto.'

  } finally {
    guardando.value = false
  }
}

function editarProducto(producto) {
  liberarVistaPrevia()

  formulario.value = {
    nombre: producto.nombre || '',
    descripcion: producto.descripcion || '',
    precio: producto.precio ?? '',
    costo: producto.costo ?? 0,
    categoria: producto.categoria || '',
    stock: producto.stock ?? 0,
    stock_minimo: producto.stock_minimo ?? 5,
    activo: producto.activo ?? true
  }

  productoId.value = producto.id
  imagenUrlExistente.value = producto.imagen_url || ''
  imagenRutaExistente.value = producto.imagen_ruta || ''
  archivoImagen.value = null

  if (inputImagen.value) {
    inputImagen.value.value = ''
  }

  editando.value = true
  mensaje.value = ''
  errorMensaje.value = ''

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

async function eliminarProducto(producto) {
  if (
    !confirm(
      `¿Estás segura de que querés eliminar "${producto.nombre}"?`
    )
  ) return

  cargando.value = true
  mensaje.value = ''
  errorMensaje.value = ''

  const { error } = await supabase
    .from('productos')
    .delete()
    .eq('id', producto.id)

  if (error) {
    errorMensaje.value = error.message
    cargando.value = false
    return
  }

  if (producto.imagen_ruta) {
    const { error: errorImagen } = await supabase.storage
      .from('productos')
      .remove([producto.imagen_ruta])

    if (errorImagen) {
      errorMensaje.value =
        'El producto se eliminó, pero no se pudo borrar su imagen.'
    }
  }

  if (productoId.value === producto.id) {
    limpiarFormulario()
  }

  if (!errorMensaje.value) {
    mensaje.value = 'Producto eliminado correctamente.'
  }

  await cargarProductos()
}

function formatoPrecio(valor) {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

onMounted(cargarProductos)
onBeforeUnmount(liberarVistaPrevia)
</script>

<template>
  <main class="pagina-productos">

    <header class="encabezado">
      <div>
        <h1>📦 Gestión de productos</h1>
        <p>Administrá los productos del buffet escolar.</p>
      </div>

      <RouterLink to="/inicio" class="volver">
        ← Volver al inicio
      </RouterLink>
    </header>

    <section class="formulario">
      <h2>
        {{ editando ? 'Editar producto' : 'Agregar producto' }}
      </h2>

      <form @submit.prevent="guardarProducto">

        <div class="campos">

          <label>
            Nombre del producto *
            <input
              v-model="formulario.nombre"
              type="text"
              maxlength="120"
              placeholder="Ej: Alfajor"
              required
            >
          </label>

          <label>
            Categoría
            <input
              v-model="formulario.categoria"
              type="text"
              placeholder="Ej: Golosinas"
            >
          </label>

          <label>
            Precio de venta *
            <input
              v-model="formulario.precio"
              type="number"
              min="0"
              step="0.01"
              placeholder="Ej: 1500"
              required
            >
          </label>

          <label>
            Costo de compra *
            <input
              v-model="formulario.costo"
              type="number"
              min="0"
              step="0.01"
              placeholder="Ej: 900"
              required
            >
          </label>

          <label>
            Stock actual *
            <input
              v-model="formulario.stock"
              type="number"
              min="0"
              step="1"
              required
            >
          </label>

          <label>
            Stock mínimo *
            <input
              v-model="formulario.stock_minimo"
              type="number"
              min="0"
              step="1"
              required
            >
          </label>

          <label class="descripcion">
            Descripción
            <textarea
              v-model="formulario.descripcion"
              placeholder="Descripción del producto..."
              rows="3"
            ></textarea>
          </label>

          <label class="descripcion">
            Imagen del producto *
            <input
              ref="inputImagen"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              @change="seleccionarImagen"
            >
            <small>
              Formatos JPG, PNG o WEBP. Máximo 5 MB.
              Al editar, podés conservar la imagen actual.
            </small>
          </label>

          <div
            v-if="vistaPrevia || imagenUrlExistente"
            class="vista-imagen"
          >
            <img
              :src="vistaPrevia || imagenUrlExistente"
              alt="Vista previa del producto"
            >

            <span>
              {{ vistaPrevia ? 'Nueva imagen seleccionada' : 'Imagen actual' }}
            </span>
          </div>

          <label class="check-activo">
            <input
              v-model="formulario.activo"
              type="checkbox"
            >
            Producto activo
          </label>

        </div>

        <div class="acciones">

          <button type="submit" :disabled="guardando">
            {{
              guardando
                ? 'Guardando...'
                : editando
                  ? 'Guardar cambios'
                  : 'Agregar producto'
            }}
          </button>

          <button
            v-if="editando"
            type="button"
            class="cancelar"
            @click="limpiarFormulario"
          >
            Cancelar
          </button>

        </div>

      </form>

      <p v-if="mensaje" class="exito">
        {{ mensaje }}
      </p>

      <p v-if="errorMensaje" class="error">
        {{ errorMensaje }}
      </p>

    </section>

    <section class="listado">

      <div class="titulo-listado">
        <h2>Productos registrados</h2>
        <span>{{ productos.length }} productos</span>
      </div>

      <p v-if="cargando" class="vacio">
        Cargando productos...
      </p>

      <div
        v-else-if="productos.length === 0"
        class="vacio"
      >
        Todavía no hay productos registrados.
      </div>

      <div v-else class="tabla-contenedor">

        <table>

          <thead>
            <tr>
              <th>Imagen</th>
              <th>Nombre</th>
              <th>Categoría</th>
              <th>Precio venta</th>
              <th>Costo</th>
              <th>Stock</th>
              <th>Stock mínimo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>

            <tr
              v-for="producto in productos"
              :key="producto.id"
            >

              <td>
                <img
                  v-if="producto.imagen_url"
                  :src="producto.imagen_url"
                  :alt="producto.nombre"
                  class="miniatura"
                >

                <span v-else>Sin imagen</span>
              </td>

              <td>
                <strong>{{ producto.nombre }}</strong>
                <small>
                  {{ producto.descripcion || 'Sin descripción' }}
                </small>
              </td>

              <td>
                {{ producto.categoria || 'Sin categoría' }}
              </td>

              <td>
                ${{ formatoPrecio(producto.precio) }}
              </td>

              <td>
                ${{ formatoPrecio(producto.costo) }}
              </td>

              <td>{{ producto.stock }}</td>

              <td>{{ producto.stock_minimo }}</td>

              <td>
                <span
                  :class="producto.activo ? 'estado-ok' : 'estado-inactivo'"
                >
                  {{ producto.activo ? 'Activo' : 'Inactivo' }}
                </span>

                <small
                  v-if="Number(producto.stock) <= Number(producto.stock_minimo)"
                  class="aviso-stock"
                >
                  Stock bajo
                </small>
              </td>

              <td class="botones-tabla">
                <button
                  class="editar"
                  type="button"
                  @click="editarProducto(producto)"
                >
                  Editar
                </button>

                <button
                  class="eliminar"
                  type="button"
                  @click="eliminarProducto(producto)"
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
}

.pagina-productos {
  min-height: 100vh;
  padding: 35px;
  background: #f5f7f4;
  color: #34443a;
  font-family: Arial, sans-serif;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 30px;
}

.encabezado h1 {
  margin: 0 0 8px;
  font-size: 27px;
}

.encabezado p {
  color: #89958a;
}

.volver {
  text-decoration: none;
  color: #587453;
  background: #e9f1e6;
  padding: 12px 17px;
  border-radius: 10px;
}

.formulario,
.listado {
  background: white;
  padding: 27px;
  border-radius: 16px;
  margin-bottom: 25px;
  border: 1px solid #edf0eb;
}

.formulario h2,
.listado h2 {
  font-size: 19px;
  margin-top: 0;
  margin-bottom: 22px;
}

.campos {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 18px;
}

.campos label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  font-weight: bold;
}

.campos input:not([type="checkbox"]),
.campos textarea {
  width: 100%;
  padding: 12px;
  border: 1px solid #dfe5dc;
  border-radius: 9px;
  font: inherit;
  font-weight: normal;
  outline: none;
}

.campos input:focus,
.campos textarea:focus {
  border-color: #8da887;
}

.descripcion {
  grid-column: 1 / -1;
}

.campos small {
  color: #89958a;
  font-weight: normal;
}

.check-activo {
  flex-direction: row !important;
  align-items: center;
  grid-column: 1 / -1;
}

.check-activo input {
  width: 17px;
  height: 17px;
}

.vista-imagen {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #718d69;
  font-size: 13px;
}

.vista-imagen img {
  width: 100px;
  height: 100px;
  object-fit: cover;
  border-radius: 10px;
}

.acciones {
  display: flex;
  gap: 10px;
  margin-top: 22px;
}

.acciones button {
  border: none;
  background: #718d69;
  color: white;
  padding: 12px 20px;
  border-radius: 9px;
  cursor: pointer;
}

.acciones button:disabled {
  opacity: .6;
  cursor: wait;
}

.acciones .cancelar {
  background: #e9ece8;
  color: #536052;
}

.exito {
  color: #4d8051;
  margin-bottom: 0;
}

.error {
  color: #b94e4e;
  margin-bottom: 0;
  overflow-wrap: anywhere;
}

.titulo-listado {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.titulo-listado span {
  background: #e9f1e6;
  color: #587453;
  padding: 8px 12px;
  border-radius: 20px;
  font-size: 12px;
}

.tabla-contenedor {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

th,
td {
  padding: 15px 12px;
  text-align: left;
  border-bottom: 1px solid #edf0eb;
}

th {
  color: #879286;
}

td small {
  display: block;
  color: #9ba59b;
  margin-top: 5px;
}

.miniatura {
  width: 55px;
  height: 55px;
  object-fit: cover;
  border-radius: 8px;
}

.botones-tabla {
  display: flex;
  gap: 7px;
}

.botones-tabla button {
  border: none;
  padding: 8px 10px;
  border-radius: 7px;
  cursor: pointer;
}

.editar {
  background: #e9f1e6;
  color: #587453;
}

.eliminar {
  background: #f9e9e7;
  color: #a65e54;
}

.estado-ok,
.estado-inactivo,
.aviso-stock {
  display: inline-block;
  padding: 6px 9px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: bold;
}

.estado-ok {
  background: #e9f1e6;
  color: #587453;
}

.estado-inactivo {
  background: #eeeeee;
  color: #666666;
}

.aviso-stock {
  background: #fff2d6;
  color: #946c20;
  margin-top: 5px;
}

.vacio {
  text-align: center;
  color: #89958a;
  padding: 30px;
}

@media (max-width: 650px) {
  .pagina-productos {
    padding: 18px;
  }

  .encabezado {
    flex-direction: column;
    align-items: flex-start;
  }

  .campos {
    grid-template-columns: 1fr;
  }

  .descripcion {
    grid-column: auto;
  }
}
</style>
