
import { createRouter, createWebHistory } from 'vue-router'
import { supabase } from '../supabase'

import StockView from '@/views/StockView.vue'
import InicioView from '@/views/InicioView.vue'
import LoginView from '@/views/LoginView.vue'
import RegistroView from '@/views/RegistroView.vue'
import ProductosView from '@/views/ProductosView.vue'
import RecuperarContrasenaView from '@/views/RecuperarContrasenaView.vue'
import VentasView from '@/views/VentasView.vue'
import GastosView from '@/views/GastosView.vue'
import IngresosView from '@/views/IngresosView.vue'
import ReportesView from '@/views/ReportesView.vue'
import UsuariosView from '@/views/UsuariosView.vue'
import IndicadoresView from '@/views/Indicadores.vue'

const administrador = ['administrador']
const encargado = ['administrador', 'encargado']
const vendedor = ['administrador', 'encargado', 'vendedor']

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  routes: [
    { path: '/', redirect: '/login' },
    { path: '/login', name: 'login', component: LoginView },
    { path: '/registro', name: 'registro', component: RegistroView },

    {
      path: '/recuperar-contrasena',
      name: 'recuperar-contrasena',
      component: RecuperarContrasenaView,
    },
    {
      path: '/inicio',
      name: 'inicio',
      component: InicioView,
      meta: { requiereAutenticacion: true },
    },
    {
      path: '/productos',
      name: 'productos',
      component: ProductosView,
      meta: { requiereAutenticacion: true, rolesPermitidos: vendedor },
    },
    {
      path: '/stock',
      name: 'stock',
      component: StockView,
      meta: { requiereAutenticacion: true, rolesPermitidos: encargado },
    },
    {
      path: '/ventas',
      name: 'ventas',
      component: VentasView,
      meta: { requiereAutenticacion: true, rolesPermitidos: vendedor },
    },
    {
      path: '/gastos',
      name: 'gastos',
      component: GastosView,
      meta: { requiereAutenticacion: true, rolesPermitidos: encargado },
    },
    {
      path: '/ingresos',
      name: 'ingresos',
      component: IngresosView,
      meta: { requiereAutenticacion: true, rolesPermitidos: encargado },
    },
    {
      path: '/reportes',
      name: 'reportes',
      component: ReportesView,
      meta: { requiereAutenticacion: true, rolesPermitidos: encargado },
    },
    {
      path: '/indicadores',
      name: 'indicadores',
      component: IndicadoresView,
      meta: { requiereAutenticacion: true, rolesPermitidos: encargado },
    },
    {
      path: '/usuarios',
      name: 'usuarios',
      component: UsuariosView,
      meta: { requiereAutenticacion: true, rolesPermitidos: encargado },
    },
  ],
})

router.beforeEach(async (destino) => {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (destino.meta.requiereAutenticacion && !session) {
    return '/login'
  }

  if (
    session &&
    (destino.path === '/login' || destino.path === '/registro')
  ) {
    return '/inicio'
  }

  if (session && destino.meta.rolesPermitidos) {
    const { data: perfil, error } = await supabase
      .from('perfiles')
      .select('rol')
      .eq('id', session.user.id)
      .single()

    if (error || !perfil) {
      return '/login'
    }

    if (!destino.meta.rolesPermitidos.includes(perfil.rol)) {
      return '/inicio'
    }
  }

  return true
})

export default router
