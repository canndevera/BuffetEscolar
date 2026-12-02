
<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/supabase'

const router = useRouter()

const correo = ref('')
const contrasena = ref('')
const repetirContrasena = ref('')
const error = ref('')
const mensaje = ref('')
const cargando = ref(false)

async function registrarse() {
  error.value = ''
  mensaje.value = ''

  if (contrasena.value.length < 6) {
    error.value = 'La contraseña debe tener al menos 6 caracteres.'
    return
  }

  if (contrasena.value !== repetirContrasena.value) {
    error.value = 'Las contraseñas no coinciden.'
    return
  }

  cargando.value = true

  const { error: registroError } = await supabase.auth.signUp({
    email: correo.value.trim().toLowerCase(),
    password: contrasena.value
  })

  cargando.value = false

  if (registroError) {
    error.value = registroError.message
    return
  }

  mensaje.value = 'Registro realizado correctamente. Ya podés iniciar sesión.'

  setTimeout(() => {
    router.push('/login')
  }, 1800)
}
</script>

<template>
  <main class="registro-page">
    <section class="registro-card">
      <div class="brand">
        <div class="brand-icon">
          <svg viewBox="0 0 48 48" fill="none">
            <path d="M24 39V17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M24 27C13 27 10 20 11 12C20 12 26 17 24 27Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <path d="M24 32C35 32 39 25 37 17C28 17 22 22 24 32Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          </svg>
        </div>

        <span>BUFFET ESCOLAR</span>
      </div>

      <div class="heading">
        <h1>Crear una cuenta</h1>
        <p>
          Registro exclusivo para integrantes del buffet escolar.
          Solo las personas autorizadas pueden formar parte del sistema.
        </p>
      </div>

      <form @submit.prevent="registrarse">
        <div class="form-group">
          <label for="correo">Correo electrónico</label>
          <input
            id="correo"
            v-model="correo"
            type="email"
            placeholder="Ingresá tu correo"
            required
          />
        </div>

        <div class="form-group">
          <label for="contrasena">Contraseña</label>
          <input
            id="contrasena"
            v-model="contrasena"
            type="password"
            placeholder="Mínimo 6 caracteres"
            required
          />
        </div>

        <div class="form-group">
          <label for="repetir">Repetir contraseña</label>
          <input
            id="repetir"
            v-model="repetirContrasena"
            type="password"
            placeholder="Volvé a ingresar la contraseña"
            required
          />
        </div>

        <button type="submit" :disabled="cargando">
          {{ cargando ? 'Creando cuenta...' : 'Crear cuenta' }}
        </button>
      </form>

      <p v-if="error" class="notice error">{{ error }}</p>
      <p v-if="mensaje" class="notice success">{{ mensaje }}</p>

      <div class="login-link">
        ¿Ya tenés una cuenta?
        <RouterLink to="/login">Iniciar sesión</RouterLink>
      </div>

      <footer>
        Acceso exclusivo para integrantes del Buffet Escolar
      </footer>
    </section>
  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

.registro-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px 16px;
  background: #f1f3ed;
  font-family: Arial, sans-serif;
  color: #343a34;
}

.registro-card {
  width: 100%;
  max-width: 440px;
  padding: 38px 38px 28px;
  background: #fff;
  border: 1px solid #e2e6dd;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(43, 58, 42, 0.07);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-bottom: 27px;
  color: #607b62;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 2px;
}

.brand-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #edf2e9;
  border-radius: 50%;
}

.brand-icon svg {
  width: 31px;
  height: 31px;
}

.heading {
  text-align: center;
  margin-bottom: 25px;
}

.heading h1 {
  margin: 0 0 9px;
  font-size: 25px;
  font-weight: 600;
  color: #343a34;
}

.heading p {
  margin: 0;
  color: #7b8278;
  font-size: 13px;
  line-height: 1.6;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #50594e;
}

.form-group input {
  width: 100%;
  height: 44px;
  padding: 0 13px;
  border: 1px solid #dce1d8;
  border-radius: 7px;
  outline: none;
  font-size: 14px;
  color: #343a34;
  background: #fff;
  transition: border-color 0.2s;
}

.form-group input:focus {
  border-color: #829b80;
}

.form-group input::placeholder {
  color: #a5aaa2;
}

form button {
  width: 100%;
  height: 46px;
  margin-top: 5px;
  border: none;
  border-radius: 7px;
  background: #607b62;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

form button:hover {
  background: #506b52;
}

form button:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.notice {
  margin: 16px 0 0;
  padding: 11px 12px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
}

.error {
  color: #a33d3d;
  background: #fbefef;
}

.success {
  color: #456b49;
  background: #edf5ed;
}

.login-link {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #edf0e9;
  text-align: center;
  color: #747b72;
  font-size: 13px;
}

.login-link a {
  display: inline-block;
  margin-left: 4px;
  color: #607b62;
  font-weight: 600;
  text-decoration: none;
}

.login-link a:hover {
  text-decoration: underline;
}

footer {
  margin-top: 24px;
  color: #969c92;
  font-size: 11px;
  text-align: center;
  line-height: 1.5;
}

@media (max-width: 480px) {
  .registro-card {
    padding: 32px 23px 25px;
  }
}
</style>
