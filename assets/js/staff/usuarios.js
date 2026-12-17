// Codex Hobby Center — usuarios y roles: invitar al equipo, decidir qué puede hacer cada quien y
// ayudar a quien olvidó su clave. Solo lo ve administración.

import { $, $$, CFG, aviso, campo, cargando, confirmar, copiar, cuantas, errorDe, esc, fallo, formulario, hace, icono, pausa, pedir, pieFormulario, vacio, ventana, whatsapp } from "./ui.js"

const PUEDE = { resumen: "ver el resumen de ventas", pedidos: "atender pedidos", clientes: "ver los clientes y sus notas", inventario: "mover copias y precios", cargar: "cargar cartas", usuarios: "manejar usuarios y roles" }

export function montar(el, { usuario }) {
  let ver = "staff", q = "", r = null, vuelta = 0
  el.innerHTML = `<header class="st-titulo"><div><h1>Usuarios y roles</h1><p>Quién entra al panel y qué puede hacer. Los cambios valen de inmediato.</p></div><div class="st-titulo-fin"><button type="button" class="ac-btn ac-btn-solid ac-btn-sm" data-invitar>${icono("mas", 15)}Invitar a alguien</button></div></header>
    <div class="st-cifras" id="roles" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))"></div>
    <div class="st-filtros"><div class="st-pestanas" role="group" aria-label="Qué cuentas"><button type="button" data-ver="staff">Equipo<small></small></button><button type="button" data-ver="clientes">Clientes con cuenta<small></small></button></div>
      <input class="ac-field" type="search" id="q" placeholder="Nombre o correo" aria-label="Buscar cuentas"></div>
    <div id="lista">${cargando()}</div>`
  const lista = $("#lista", el)

  async function traer() {
    const mio = ++vuelta
    try {
      const nuevo = await pedir("GET", "staff/usuarios?" + new URLSearchParams({ ver, q }))
      if (mio !== vuelta) return
      r = nuevo
      pintar()
    } catch (e) {
      if (mio === vuelta) lista.innerHTML = errorDe(e)
    }
  }
  function pintar() {
    $("#roles", el).innerHTML = r.roles.filter((x) => x.id !== "cliente").map((x) => `<article class="st-tarjeta"><h2>${esc(x.nombre)}</h2><p class="st-texto" style="margin-top:6px;font-size:13px">Puede ${esc(x.puede.map((p) => PUEDE[p]).join(", ").replace(/, ([^,]*)$/, " y $1"))}.</p></article>`).join("")
    for (const b of $$("[data-ver]", el)) {
      b.setAttribute("aria-pressed", String(b.dataset.ver === ver))
      $("small", b).textContent = r.cuenta[b.dataset.ver] || ""
    }
    lista.innerHTML = r.usuarios.length
      ? `<div class="st-tabla-caja"><table class="st-tabla st-plegable"><thead><tr><th scope="col">Persona</th><th scope="col">Rol</th><th scope="col">Entró</th><th scope="col"><span class="ac-sr">Acciones</span></th></tr></thead><tbody>
        ${r.usuarios.map((u) => `<tr data-id="${u.id}"${u.activo ? "" : ' class="st-cansada"'}><td><b>${esc(u.nombre)}</b>${u.id === usuario.id ? " (tú)" : ""}<small>${esc(u.correo)}${u.celular ? " · " + esc(u.celular) : ""}</small></td>
          <td><span class="ac-select"><select data-rol aria-label="Rol de ${esc(u.nombre)}"${u.activo ? "" : " disabled"}>${r.roles.map((x) => `<option value="${x.id}"${x.id === u.rol ? " selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select></span></td>
          <td>${!u.activo ? "Desactivada" : u.pendiente ? "Falta que abra su enlace" : u.entro ? hace(u.entro) : "Nunca"}</td>
          <td class="der"><span class="st-fila-acciones" style="flex-wrap:wrap">${u.activo ? `<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-enlace>${icono("enlace", 14)}${u.pendiente ? "Enlace de invitación" : "Enlace para la clave"}</button>` : ""}${u.id === usuario.id ? "" : `<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-activo="${u.activo ? "" : "1"}">${u.activo ? "Desactivar" : "Activar"}</button>`}</span></td></tr>`).join("")}</tbody></table></div>${r.total > r.usuarios.length ? `<p class="st-pie-lista" style="margin-top:12px">Se ven ${r.usuarios.length} de ${cuantas(r.total, "cuenta", "cuentas")}: escribe un nombre para encontrar las demás.</p>` : ""}`
      : vacio("No hay cuentas así.", ver === "clientes" && !q ? "Cuando alguien cree su cuenta en la tienda, aparece aquí." : "Prueba con otro nombre.")
  }

  const cambiar = async (id, cuerpo, listo) => {
    try {
      const { usuario: u } = await pedir("PATCH", "staff/usuarios/" + id, cuerpo)
      aviso(listo(u))
    } catch (e) {
      fallo(e)
    }
    traer()
  }
  el.addEventListener("change", async (e) => {
    if (!e.target.matches("[data-rol]")) return
    const id = e.target.closest("tr").dataset.id, u = r.usuarios.find((x) => x.id === id), rol = r.roles.find((x) => x.id === e.target.value)
    const avisos = id === usuario.id && rol.id !== "admin" ? "Vas a dejar de ser administración: ya no podrás volver a esta página." : rol.id === "admin" ? `${u.nombre} va a poder hacer todo, incluso quitarte el acceso.` : u.rol === "cliente" ? `${u.nombre} va a entrar al panel como ${rol.nombre}.` : rol.id === "cliente" ? `${u.nombre} ya no va a poder entrar al panel.` : ""
    if (avisos && !(await confirmar({ titulo: "¿Cambiar el rol?", texto: esc(avisos), si: "Sí, cambiar" }))) return void (e.target.value = u.rol)
    await cambiar(id, { rol: rol.id }, () => `${u.nombre} ahora es ${rol.nombre}.`)
    if (id === usuario.id) location.reload()
  })
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button")
    if (!b) return
    const id = b.closest("tr")?.dataset.id, u = id && r.usuarios.find((x) => x.id === id)
    if (b.dataset.ver) {
      ver = b.dataset.ver
      traer()
    } else if (b.matches("[data-reintentar]")) traer()
    else if (b.matches("[data-invitar]")) invitar()
    else if (b.matches("[data-enlace]")) {
      b.disabled = true
      try {
        verEnlace(u, await pedir("POST", `staff/usuarios/${id}/enlace`))
      } catch (er) {
        fallo(er)
      }
      b.disabled = false
    } else if (b.dataset.activo !== undefined) {
      const si = b.dataset.activo === "1"
      if (!si && !(await confirmar({ titulo: "¿Desactivar la cuenta?", texto: `${esc(u.nombre)} sale de inmediato y no puede volver a entrar hasta que la actives. Sus movimientos y pedidos se conservan.`, si: "Sí, desactivar" }))) return
      cambiar(id, { activo: si }, (x) => `La cuenta de ${x.nombre} quedó ${si ? "activa" : "desactivada"}.`)
    }
  })
  $("#q", el).addEventListener("input", pausa((e) => {
    q = e.target.value.trim()
    traer()
  }))

  function invitar() {
    const d = ventana({
      titulo: "Invitar a alguien", etiqueta: "Equipo", ancho: 500,
      cuerpo: `<form><p class="st-texto">Te damos un enlace para que se lo mandes: la persona lo abre y elige su clave. Nadie más la conoce, ni tú.</p>${campo("nombre", "Nombre", { extra: 'maxlength="60" autocomplete="off"', pre: "inv" })}${campo("correo", "Correo", { tipo: "email", nota: "Con este correo va a entrar.", extra: 'autocomplete="off"', pre: "inv" })}${campo("celular", "Celular", { tipo: "tel", opcional: true, extra: 'maxlength="24" autocomplete="off"', pre: "inv" })}
        ${campo("rol", "Rol", { valor: "inventario", opciones: r ? r.roles.filter((x) => x.id !== "cliente").map((x) => [x.id, x.nombre]) : [["inventario", "Inventario"]], pre: "inv" })}${pieFormulario("Crear el enlace", '<button type="button" class="ac-btn ac-btn-line" data-cerrar>Cancelar</button>')}</form>`,
    })
    formulario($("form", d), async (v) => {
      const x = await pedir("POST", "staff/usuarios", v)
      d.close()
      ver = "staff"
      traer()
      verEnlace(x.usuario, { ...x, staff: true })
    })
  }
  function verEnlace(u, { enlace, dias, staff = true }) {
    const url = new URL((staff ? "#" : "../#") + "enlace=" + enlace, location.href.split("#")[0]).href
    const texto = u.pendiente ? `Hola ${u.nombre.split(" ")[0]}, este es tu enlace para entrar al panel de ${CFG.tienda}. Ábrelo y elige tu clave: ${url}` : `Hola ${u.nombre.split(" ")[0]}, con este enlace eliges una clave nueva para tu cuenta de ${CFG.tienda}: ${url}`
    const d = ventana({
      titulo: u.pendiente ? "Mándale su invitación" : "Mándale el enlace", etiqueta: esc(u.nombre), ancho: 540,
      cuerpo: `<p class="st-texto">Sirve una sola vez y vence en ${dias} días. Mándaselo solo a ${esc(u.nombre.split(" ")[0])}: quien lo abra elige la clave de su cuenta.</p><input class="ac-field" readonly value="${esc(url)}" aria-label="Enlace"><div class="st-acciones">${u.celular ? `<a class="ac-btn ac-btn-line" href="${esc(whatsapp(u.celular, texto))}" target="_blank" rel="noopener">${icono("chat", 16)}Mandar por WhatsApp</a>` : ""}<button type="button" class="ac-btn ac-btn-solid" data-copiar>${icono("copiar", 16)}Copiar el mensaje</button></div>`,
    })
    $("input", d).onfocus = (e) => e.target.select()
    $("[data-copiar]", d).onclick = () => copiar(texto, "Mensaje copiado. Pégalo en el chat de la persona.")
  }
  traer()
  return {}
}
