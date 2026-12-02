
<script setup>
import { ref } from 'vue'
import { supabase } from '@/supabase'

const contrasena = ref('')
const repetirContrasena = ref('')
const mensaje = ref('')
const cargando = ref(false)

async function cambiarContrasena() {
  mensaje.value = ''

  if (contrasena.value.length < 6) {
    mensaje.value = 'La contraseña debe tener al menos 6 caracteres.'
    return
  }

  if (contrasena.value !== repetirContrasena.value) {
    mensaje.value = 'Las contraseñas no coinciden.'
    return
  }

  try {
    cargando.value = true

    const { error } = await supabase.auth.updateUser({
      password: contrasena.value
    })

    if (error) throw error

    mensaje.value = '¡Contraseña actualizada! Ya podés iniciar sesión.'
    contrasena.value = ''
    repetirContrasena.value = ''
  } catch (error) {
    mensaje.value = error.message
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <main class="pagina-registro">
    <section class="tarjeta-registro">
      <h1>Nueva contraseña</h1>
      <p class="descripcion">Elegí una contraseña nueva para tu cuenta.</p>

      <form @submit.prevent="cambiarContrasena">
        <div class="campo">
          <label>Nueva contraseña</label>
          <input v-model="contrasena" type="password" required minlength="6">
        </div>

        <div class="campo">
          <label>Repetir contraseña</label>
          <input v-model="repetirContrasena" type="password" required minlength="6">
        </div>

        <button type="submit" :disabled="cargando">
          {{ cargando ? 'Guardando...' : 'Cambiar contraseña' }}
        </button>
      </form>

      <p v-if="mensaje" class="mensaje">{{ mensaje }}</p>
    </section>
  </main>
</template>
