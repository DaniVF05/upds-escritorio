'use strict';

/* =========================================================
   UPDS Académico — Gestor de Rendimiento Estudiantil
   Backend: Supabase (Postgres + Auth), con Row Level Security
   por usuario. Cada tabla tiene una política que solo permite
   ver/editar las filas donde user_id = auth.uid().
   ========================================================= */

const NOTA_APROBACION = 51;

const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

/* ---------- Utilidades ---------- */
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('show'), 2200);
}

function formatFecha(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('es-BO', { day: '2-digit', month: 'short' });
}

/* =========================================================
   MODELO: Materias y Evaluaciones (tablas: materias, evaluaciones)
   ========================================================= */
class MateriaManager {
  constructor(client) {
    this.client = client;
    this.materias = [];
  }

  async cargar() {
    const { data, error } = await this.client
      .from('materias')
      .select('*, evaluaciones(*)')
      .order('created_at', { ascending: true });
    if (error) { console.error('Error cargando materias:', error); this.materias = []; return; }
    this.materias = data || [];
  }

  async agregar(nombre, creditos, userId) {
    const { error } = await this.client
      .from('materias')
      .insert({ nombre, creditos: Number(creditos), user_id: userId });
    if (error) throw error;
    await this.cargar();
  }

  async eliminar(id) {
    const { error } = await this.client.from('materias').delete().eq('id', id);
    if (error) throw error;
    await this.cargar();
  }

  async agregarEvaluacion(materiaId, nombre, nota, ponderacion, userId) {
    const { error } = await this.client.from('evaluaciones').insert({
      materia_id: materiaId, nombre, nota: Number(nota), ponderacion: Number(ponderacion), user_id: userId
    });
    if (error) throw error;
    await this.cargar();
  }

  async eliminarEvaluacion(evalId) {
    const { error } = await this.client.from('evaluaciones').delete().eq('id', evalId);
    if (error) throw error;
    await this.cargar();
  }

  notaMateria(materia) {
    if (!materia.evaluaciones || !materia.evaluaciones.length) return null;
    const sumaPond = materia.evaluaciones.reduce((s, e) => s + Number(e.ponderacion), 0);
    if (sumaPond === 0) return null;
    const nota = materia.evaluaciones.reduce((s, e) => s + (Number(e.nota) * Number(e.ponderacion)), 0) / sumaPond;
    return Math.round(nota * 10) / 10;
  }

  promedioGeneral() {
    const conNota = this.materias
      .map(m => ({ nota: this.notaMateria(m), creditos: m.creditos }))
      .filter(x => x.nota !== null);
    if (!conNota.length) return null;
    const sumaCred = conNota.reduce((s, x) => s + x.creditos, 0);
    const suma = conNota.reduce((s, x) => s + (x.nota * x.creditos), 0);
    return Math.round((suma / sumaCred) * 10) / 10;
  }

  materiasEnRiesgo() {
    return this.materias.filter(m => {
      const n = this.notaMateria(m);
      return n !== null && n < NOTA_APROBACION;
    }).length;
  }
}

/* =========================================================
   MODELO: Horario (tabla: horario_bloques)
   ========================================================= */
class HorarioManager {
  constructor(client) {
    this.client = client;
    this.dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    this.bloques = [];
  }

  async cargar() {
    const { data, error } = await this.client
      .from('horario_bloques')
      .select('*')
      .order('inicio', { ascending: true });
    if (error) { console.error('Error cargando horario:', error); this.bloques = []; return; }
    this.bloques = data || [];
  }

  async agregar(dia, inicio, fin, materia, userId) {
    const { error } = await this.client.from('horario_bloques').insert({
      dia, inicio, fin, materia, user_id: userId
    });
    if (error) throw error;
    await this.cargar();
  }

  async eliminar(id) {
    const { error } = await this.client.from('horario_bloques').delete().eq('id', id);
    if (error) throw error;
    await this.cargar();
  }

  porDia(dia) {
    return this.bloques.filter(b => b.dia === dia);
  }
}

/* =========================================================
   MODELO: Pendientes (tabla: pendientes)
   ========================================================= */
class PendienteManager {
  constructor(client) {
    this.client = client;
    this.pendientes = [];
  }

  async cargar() {
    const { data, error } = await this.client
      .from('pendientes')
      .select('*')
      .order('fecha', { ascending: true });
    if (error) { console.error('Error cargando pendientes:', error); this.pendientes = []; return; }
    this.pendientes = data || [];
  }

  async agregar(titulo, materiaId, materiaNombre, fecha, prioridad, userId) {
    const { error } = await this.client.from('pendientes').insert({
      titulo, materia_id: materiaId || null, materia_nombre: materiaNombre, fecha, prioridad, user_id: userId
    });
    if (error) throw error;
    await this.cargar();
  }

  async toggle(id, hechoActual) {
    const { error } = await this.client.from('pendientes').update({ hecho: !hechoActual }).eq('id', id);
    if (error) throw error;
    await this.cargar();
  }

  async eliminar(id) {
    const { error } = await this.client.from('pendientes').delete().eq('id', id);
    if (error) throw error;
    await this.cargar();
  }

  activos() {
    return this.pendientes.filter(p => !p.hecho);
  }
}

/* =========================================================
   AUTENTICACIÓN
   ========================================================= */
class AuthManager {
  constructor(client) {
    this.client = client;
    this.session = null;
  }

  async init() {
    const { data } = await this.client.auth.getSession();
    this.session = data.session;
    return this.session;
  }

  onChange(callback) {
    this.client.auth.onAuthStateChange((_event, session) => {
      this.session = session;
      callback(session);
    });
  }

  async signIn(email, password) {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async signUp(email, password) {
    const { error } = await this.client.auth.signUp({ email, password });
    if (error) throw error;
  }

  async signOut() {
    await this.client.auth.signOut();
  }
}

/* =========================================================
   CONTROLADOR PRINCIPAL
   ========================================================= */
class App {
  constructor(client, userId) {
    this.userId = userId;
    this.materiaMgr = new MateriaManager(client);
    this.horarioMgr = new HorarioManager(client);
    this.pendienteMgr = new PendienteManager(client);

    this.initNav();
    this.initFormMateria();
    this.initFormHorario();
    this.initFormPendiente();
  }

  async iniciar() {
    await Promise.all([
      this.materiaMgr.cargar(),
      this.horarioMgr.cargar(),
      this.pendienteMgr.cargar()
    ]);
    this.renderAll();
  }

  initNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`view-${btn.dataset.view}`).classList.add('active');
        if (btn.dataset.view === 'dashboard') this.renderDashboard();
      });
    });
  }

  renderAll() {
    this.renderDashboard();
    this.renderMaterias();
    this.renderHorario();
    this.renderPendientes();
    this.refreshMateriaSelect();
  }

  /* ===== DASHBOARD ===== */
  renderDashboard() {
    const promedio = this.materiaMgr.promedioGeneral();
    const statPromedio = document.getElementById('statPromedio');
    const statEstado = document.getElementById('statPromedioEstado');

    if (promedio === null) {
      statPromedio.textContent = '--';
      statEstado.textContent = 'Sin evaluaciones registradas';
    } else {
      statPromedio.textContent = promedio;
      const aprobado = promedio >= NOTA_APROBACION;
      statEstado.textContent = aprobado ? 'Por encima de la nota mínima' : 'Bajo la nota mínima (51)';
      statEstado.style.color = aprobado ? 'var(--green)' : 'var(--red)';
    }

    document.getElementById('statMaterias').textContent = this.materiaMgr.materias.length;

    const activos = this.pendienteMgr.activos();
    document.getElementById('statPendientes').textContent = activos.length;
    const hoy = new Date().toISOString().slice(0, 10);
    const urgentes = activos.filter(p => p.fecha <= hoy).length;
    document.getElementById('statPendientesUrgentes').textContent =
      urgentes > 0 ? `${urgentes} vencido(s) o para hoy` : 'sin urgencias';

    document.getElementById('statRiesgo').textContent = this.materiaMgr.materiasEnRiesgo();

    const bars = document.getElementById('dashBars');
    bars.innerHTML = '';
    if (!this.materiaMgr.materias.length) {
      bars.innerHTML = '<p class="mini-list empty">Aún no registraste materias</p>';
    } else {
      this.materiaMgr.materias.forEach(m => {
        const nota = this.materiaMgr.notaMateria(m);
        const pct = nota === null ? 0 : Math.min(100, nota);
        const color = nota === null ? '#3a4b70' : (nota >= NOTA_APROBACION ? 'var(--green)' : 'var(--red)');
        const row = document.createElement('div');
        row.className = 'bar-row';
        row.innerHTML = `
          <div class="label"><span>${m.nombre}</span><span>${nota === null ? 'Sin nota' : nota}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%; background:${color}"></div></div>
        `;
        bars.appendChild(row);
      });
    }

    const dashPend = document.getElementById('dashPendientes');
    dashPend.innerHTML = '';
    const proximos = this.pendienteMgr.activos().slice(0, 5);
    if (!proximos.length) {
      dashPend.innerHTML = '<li class="empty">No hay pendientes activos 🎉</li>';
    } else {
      proximos.forEach(p => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${p.titulo}</span><span>${formatFecha(p.fecha)}</span>`;
        dashPend.appendChild(li);
      });
    }
  }

  /* ===== MATERIAS ===== */
  initFormMateria() {
    document.getElementById('formMateria').addEventListener('submit', async e => {
      e.preventDefault();
      const nombre = document.getElementById('mNombre').value.trim();
      const creditos = document.getElementById('mCreditos').value;
      if (!nombre || !creditos) return;
      try {
        await this.materiaMgr.agregar(nombre, creditos, this.userId);
        e.target.reset();
        this.renderMaterias();
        this.refreshMateriaSelect();
        this.renderDashboard();
        showToast(`Materia "${nombre}" agregada`);
      } catch (err) {
        showToast('Error al guardar: ' + err.message);
      }
    });
  }

  renderMaterias() {
    const cont = document.getElementById('listaMaterias');
    cont.innerHTML = '';

    if (!this.materiaMgr.materias.length) {
      cont.innerHTML = '<p class="empty-state">Registra tu primera materia para empezar a calcular tu promedio.</p>';
      return;
    }

    this.materiaMgr.materias.forEach(materia => {
      const nota = this.materiaMgr.notaMateria(materia);
      const card = document.createElement('div');
      card.className = 'materia-card';
      const notaClass = nota === null ? '' : (nota >= NOTA_APROBACION ? 'aprobado' : 'riesgo');
      const evaluaciones = materia.evaluaciones || [];

      card.innerHTML = `
        <div class="top">
          <div>
            <h4>${materia.nombre}</h4>
            <span class="cred">${materia.creditos} créditos</span>
          </div>
          <button class="btn-icon" data-action="del-materia" data-id="${materia.id}">✕</button>
        </div>
        <div class="materia-nota ${notaClass}">${nota === null ? '—' : nota}</div>
        <div class="eval-list">
          ${evaluaciones.map(ev => `
            <div class="eval-row">
              <span style="flex:1.4">${ev.nombre}</span>
              <span>${ev.nota} pts</span>
              <span>${ev.ponderacion}%</span>
              <button class="btn-icon" data-action="del-eval" data-eval="${ev.id}">✕</button>
            </div>
          `).join('')}
        </div>
        <form class="eval-row form-eval" data-materia="${materia.id}">
          <input type="text" name="nombre" placeholder="Evaluación" required>
          <input type="number" name="nota" placeholder="Nota" min="0" max="100" required>
          <input type="number" name="ponderacion" placeholder="%" min="1" max="100" required>
          <button type="submit" class="link-btn">+ añadir</button>
        </form>
      `;
      cont.appendChild(card);
    });

    cont.querySelectorAll('[data-action="del-materia"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await this.materiaMgr.eliminar(btn.dataset.id);
          this.renderMaterias();
          this.refreshMateriaSelect();
          this.renderDashboard();
        } catch (err) { showToast('Error al eliminar: ' + err.message); }
      });
    });

    cont.querySelectorAll('[data-action="del-eval"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await this.materiaMgr.eliminarEvaluacion(btn.dataset.eval);
          this.renderMaterias();
          this.renderDashboard();
        } catch (err) { showToast('Error al eliminar: ' + err.message); }
      });
    });

    cont.querySelectorAll('.form-eval').forEach(form => {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const materiaId = form.dataset.materia;
        const nombre = form.nombre.value.trim();
        const nota = form.nota.value;
        const ponderacion = form.ponderacion.value;
        if (!nombre || nota === '' || ponderacion === '') return;
        try {
          await this.materiaMgr.agregarEvaluacion(materiaId, nombre, nota, ponderacion, this.userId);
          this.renderMaterias();
          this.renderDashboard();
        } catch (err) { showToast('Error al guardar: ' + err.message); }
      });
    });
  }

  refreshMateriaSelect() {
    const select = document.getElementById('pMateria');
    const current = select.value;
    select.innerHTML = this.materiaMgr.materias
      .map(m => `<option value="${m.id}">${m.nombre}</option>`)
      .join('') || '<option value="">Sin materias</option>';
    if (current) select.value = current;
  }

  /* ===== HORARIO ===== */
  initFormHorario() {
    document.getElementById('formHorario').addEventListener('submit', async e => {
      e.preventDefault();
      const dia = document.getElementById('hDia').value;
      const inicio = document.getElementById('hInicio').value;
      const fin = document.getElementById('hFin').value;
      const materia = document.getElementById('hMateria').value.trim();
      if (!dia || !inicio || !fin || !materia) return;
      if (inicio >= fin) { showToast('La hora de inicio debe ser antes que la de fin'); return; }
      try {
        await this.horarioMgr.agregar(dia, inicio, fin, materia, this.userId);
        e.target.reset();
        this.renderHorario();
        showToast('Bloque agregado al horario');
      } catch (err) { showToast('Error al guardar: ' + err.message); }
    });
  }

  renderHorario() {
    const grid = document.getElementById('horarioGrid');
    grid.innerHTML = '';
    this.horarioMgr.dias.forEach(dia => {
      const col = document.createElement('div');
      col.className = 'horario-day';
      const bloques = this.horarioMgr.porDia(dia);
      col.innerHTML = `
        <h4>${dia}</h4>
        ${bloques.length ? bloques.map(b => `
          <div class="horario-block">
            <div class="time">${b.inicio.slice(0,5)} – ${b.fin.slice(0,5)}</div>
            <div>${b.materia}</div>
            <div class="actions"><button class="btn-icon" data-id="${b.id}">✕</button></div>
          </div>
        `).join('') : '<p style="font-size:11.5px;color:var(--text-dim)">Sin clases</p>'}
      `;
      grid.appendChild(col);
    });

    grid.querySelectorAll('.btn-icon').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await this.horarioMgr.eliminar(btn.dataset.id);
          this.renderHorario();
        } catch (err) { showToast('Error al eliminar: ' + err.message); }
      });
    });
  }

  /* ===== PENDIENTES ===== */
  initFormPendiente() {
    document.getElementById('formPendiente').addEventListener('submit', async e => {
      e.preventDefault();
      const titulo = document.getElementById('pTitulo').value.trim();
      const select = document.getElementById('pMateria');
      const materiaId = select.value || null;
      const materiaNombre = select.options[select.selectedIndex]?.textContent || 'General';
      const fecha = document.getElementById('pFecha').value;
      const prioridad = document.getElementById('pPrioridad').value;
      if (!titulo || !fecha) return;
      try {
        await this.pendienteMgr.agregar(titulo, materiaId, materiaNombre, fecha, prioridad, this.userId);
        e.target.reset();
        this.renderPendientes();
        this.renderDashboard();
        showToast('Pendiente agregado');
      } catch (err) { showToast('Error al guardar: ' + err.message); }
    });
  }

  renderPendientes() {
    const cont = document.getElementById('listaPendientes');
    cont.innerHTML = '';

    if (!this.pendienteMgr.pendientes.length) {
      cont.innerHTML = '<p class="empty-state">No tienes pendientes registrados.</p>';
      return;
    }

    const hoy = new Date().toISOString().slice(0, 10);

    this.pendienteMgr.pendientes.forEach(p => {
      const item = document.createElement('div');
      item.className = 'pendiente-item' + (p.hecho ? ' done' : '');
      const vencido = !p.hecho && p.fecha < hoy;
      item.innerHTML = `
        <input type="checkbox" ${p.hecho ? 'checked' : ''} data-action="toggle" data-id="${p.id}" data-hecho="${p.hecho}">
        <span class="prio prio-${p.prioridad}"></span>
        <div class="pendiente-info">
          <div class="t">${p.titulo}</div>
          <div class="m">${p.materia_nombre || 'General'}</div>
        </div>
        <span class="pendiente-fecha ${vencido ? 'vencido' : ''}">${formatFecha(p.fecha)}</span>
        <button class="btn-icon" data-action="del-pendiente" data-id="${p.id}">✕</button>
      `;
      cont.appendChild(item);
    });

    cont.querySelectorAll('[data-action="toggle"]').forEach(chk => {
      chk.addEventListener('change', async () => {
        try {
          await this.pendienteMgr.toggle(chk.dataset.id, chk.dataset.hecho === 'true');
          this.renderPendientes();
          this.renderDashboard();
        } catch (err) { showToast('Error al actualizar: ' + err.message); }
      });
    });

    cont.querySelectorAll('[data-action="del-pendiente"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await this.pendienteMgr.eliminar(btn.dataset.id);
          this.renderPendientes();
          this.renderDashboard();
        } catch (err) { showToast('Error al eliminar: ' + err.message); }
      });
    });
  }
}

/* =========================================================
   ARRANQUE: pantalla de login <-> app
   ========================================================= */
function initSysBadge() {
  if (!window.sistema) return;
  const badge = document.getElementById('sysBadge');
  const text = document.getElementById('sysBadgeText');
  text.textContent = `Escritorio · Node ${window.sistema.versiones.node} · ${window.sistema.plataforma}`;
  badge.hidden = false;
}

function showAuthMsg(msg, ok = false) {
  const el = document.getElementById('authMsg');
  el.textContent = msg;
  el.hidden = false;
  el.classList.toggle('ok', ok);
}

document.addEventListener('DOMContentLoaded', () => {
  const auth = new AuthManager(sb);
  const authScreen = document.getElementById('authScreen');
  const appRoot = document.getElementById('appRoot');
  const form = document.getElementById('formAuth');
  const toggleBtn = document.getElementById('authToggleBtn');
  const toggleLabel = document.getElementById('authToggleLabel');
  const submitBtn = document.getElementById('authSubmitBtn');
  const btnLogout = document.getElementById('btnLogout');
  const userEmailEl = document.getElementById('userEmail');

  let modo = 'login'; // 'login' | 'registro'
  let appInstance = null;

  toggleBtn.addEventListener('click', () => {
    modo = modo === 'login' ? 'registro' : 'login';
    submitBtn.textContent = modo === 'login' ? 'Ingresar' : 'Crear cuenta';
    toggleLabel.textContent = modo === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?';
    toggleBtn.textContent = modo === 'login' ? 'Regístrate' : 'Inicia sesión';
    document.getElementById('authMsg').hidden = true;
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    submitBtn.disabled = true;
    try {
      if (modo === 'login') {
        await auth.signIn(email, password);
      } else {
        await auth.signUp(email, password);
        showAuthMsg('Cuenta creada. Si tu proyecto pide confirmación por correo, revisa tu bandeja antes de ingresar.', true);
      }
    } catch (err) {
      showAuthMsg(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  btnLogout.addEventListener('click', async () => {
    await auth.signOut();
  });

  async function entrarConSesion(session) {
    appRoot.hidden = false;
    authScreen.style.display = 'none';
    userEmailEl.textContent = session.user.email;
    if (!appInstance) {
      appInstance = new App(sb, session.user.id);
    }
    await appInstance.iniciar();
    initSysBadge();
  }

  function salirSinSesion() {
    appRoot.hidden = true;
    authScreen.style.display = 'flex';
    appInstance = null;
  }

  auth.onChange(session => {
    if (session) entrarConSesion(session);
    else salirSinSesion();
  });

  auth.init().then(session => {
    if (session) entrarConSesion(session);
  });
});
