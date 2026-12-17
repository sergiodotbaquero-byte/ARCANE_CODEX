// Codex Hobby Center — agregar cartas a mano: se escribe un código («FDN 212 x3 foil») o un nombre en
// inglés o en español, y se toca la versión que se tiene en la mano.

import { $, $$, M, cargando, cuantas, errorDe, esc, icono, imagen, numero, pausa, ventana } from "./ui.js"
import { leerLinea } from "./archivo.js"
import { cancelada, ediciones, sugerir, versiones } from "./scryfall.js"

/** Las opciones que valen para todo lo que se agrega (a mano o con la cámara). Se recuerdan en el equipo. */
export function opciones(conCantidad = true) {
  let o = { f: "n", cd: "NM", lg: "en" }
  try { o = { ...o, ...JSON.parse(localStorage.getItem("st-opciones")) } } catch {}
  o.q = 1
  const el = document.createElement("div")
  el.className = "st-opciones"
  el.innerHTML = `${conCantidad ? '<label>Copias<input type="number" class="st-mini" name="q" value="1" min="1" max="999" inputmode="numeric"></label>' : ""}
    <div><span id="acabadoDe">Acabado</span><div class="ac-seg ac-seg-mini" role="group" aria-labelledby="acabadoDe">${Object.entries(M.acabados).map(([v, t]) => `<button type="button" data-f="${v}">${t.replace("Foil grabado", "Grabado")}</button>`).join("")}</div></div>
    <label>Estado<select class="st-mini" name="cd">${Object.entries(M.condiciones).map(([v, t]) => `<option value="${v}">${v} · ${t}</option>`).join("")}</select></label>
    <label>Idioma<select class="st-mini" name="lg">${Object.entries(M.idiomas).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</select></label>`
  const pintar = () => {
    for (const b of $$("[data-f]", el)) b.setAttribute("aria-pressed", String(b.dataset.f === o.f))
    for (const n of ["cd", "lg"]) $(`[name=${n}]`, el).value = o[n]
  }
  const guardar = () => {
    try { localStorage.setItem("st-opciones", JSON.stringify({ f: o.f, cd: o.cd, lg: o.lg })) } catch {}
  }
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]")
    if (!b) return
    o.f = b.dataset.f
    guardar()
    pintar()
  })
  el.addEventListener("input", (e) => {
    const { name, value } = e.target
    if (name === "q") o.q = Math.min(999, Math.max(1, parseInt(value, 10) || 1))
    else o[name] = value
    guardar()
  })
  pintar()
  return {
    el,
    /** Lo elegido, con lo que diga un código encima («x3 foil»). */
    leer: () => ({ ...o }),
    unaCopia() {
      o.q = 1
      const q = $("[name=q]", el)
      if (q) q.value = 1
    },
  }
}

/**
 * Un buscador de cartas. Llama a alElegir({ id } o { s, cn }, loEscrito) cuando la persona escoge una
 * versión o escribe un código; loEscrito trae cantidad, acabado, estado e idioma si venían en el código.
 */
export function buscador(el, { inicial = "", alElegir, codigos = true }) {
  el.innerHTML = `<form class="st-busca-carta" role="search"><div class="st-busca-caja">${icono("buscar", 17)}<input class="ac-field" id="carta" value="${esc(inicial)}" placeholder="${codigos ? "Nombre, o código como FDN 212 x3 foil" : "Nombre en inglés o español"}" aria-label="Carta" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-expanded="false" aria-controls="nombres" aria-autocomplete="list"><div class="st-nombres" id="nombres" role="listbox" aria-label="Cartas que se parecen" hidden></div></div><p class="st-pista" id="pista" role="status"></p></form><div class="st-versiones"></div>`
  const input = $("input", el), lista = $("#nombres", el), pista = $("#pista", el), caja = $(".st-versiones", el)
  let sets = {}, control = null, hallados = [], marcado = -1
  ediciones().then((s) => (sets = s), () => {})
  const codigoDe = (c) => (sets[c.toLowerCase()] ? c.toLowerCase() : "")
  const comoCodigo = () => {
    const x = codigos && leerLinea(input.value, codigoDe)
    return x && x.s && x.cn && !x.n ? x : null
  }
  const cerrar = () => {
    lista.hidden = true
    marcado = -1
    input.setAttribute("aria-expanded", "false")
    input.removeAttribute("aria-activedescendant")
  }
  const nueva = () => {
    control?.abort()
    return (control = new AbortController()).signal
  }

  const buscar = pausa(async () => {
    const q = input.value.trim(), x = comoCodigo()
    if (x || q.length < 3) return cerrar()
    const senal = nueva()
    pista.textContent = "Buscando…"
    try {
      await sugerir(q, senal, (l) => {
        if (senal.aborted) return
        hallados = l
        lista.innerHTML = l.map((c, i) => `<button type="button" role="option" id="nombre-${i}" aria-selected="false" tabindex="-1" data-i="${i}"><b>${esc(c.n)}</b>${c.es ? `<small>${esc(c.es)}</small>` : ""}</button>`).join("")
        lista.hidden = !l.length
        marcado = -1
        input.setAttribute("aria-expanded", String(!!l.length))
      })
      if (!senal.aborted) pista.textContent = hallados.length ? "" : `Ninguna carta se llama «${q}».`
    } catch (e) {
      if (!cancelada(e)) pista.textContent = e.message
    }
  }, 260)
  const decir = () => {
    const x = comoCodigo()
    pista.textContent = x ? [`${(sets[x.s] || {}).n || x.s.toUpperCase()}, número ${x.cn}`, cuantas(x.q, "copia", "copias"), x.f !== "n" && M.acabados[x.f], x.cd !== "NM" && M.condiciones[x.cd], x.lg !== "en" && M.idiomas[x.lg]].filter(Boolean).join(" · ") + ". Presiona Enter para agregarla." : ""
  }
  async function verVersiones(c) {
    cerrar()
    input.value = c.es && !c.n.toLowerCase().startsWith(input.value.trim().toLowerCase()) ? c.es : c.n
    pista.textContent = ""
    nueva()
    await pintarVersiones(caja, c, (v) => alElegir({ id: v.id }, null), sets)
  }

  input.addEventListener("input", () => {
    if (comoCodigo()) caja.innerHTML = ""
    decir()
    buscar()
  })
  input.addEventListener("keydown", (e) => {
    const op = $$("[role=option]", lista)
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && op.length) {
      e.preventDefault()
      marcado = (marcado + (e.key === "ArrowDown" ? 1 : marcado < 0 ? 0 : -1) + op.length) % op.length
      op.forEach((o, i) => o.setAttribute("aria-selected", String(i === marcado)))
      op[marcado].scrollIntoView({ block: "nearest" })
      input.setAttribute("aria-activedescendant", "nombre-" + marcado)
    } else if (e.key === "Escape" && !lista.hidden) {
      e.preventDefault()
      e.stopPropagation()
      cerrar()
    }
  })
  input.addEventListener("blur", () => setTimeout(cerrar, 150))
  lista.addEventListener("mousedown", (e) => e.preventDefault())
  lista.addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]")
    if (b) verVersiones(hallados[b.dataset.i])
  })
  $("form", el).addEventListener("submit", (e) => {
    e.preventDefault()
    const x = comoCodigo()
    if (x) {
      nueva()
      cerrar()
      alElegir({ s: x.s, cn: x.cn }, x)
    } else if (!lista.hidden && hallados.length) verVersiones(hallados[Math.max(0, marcado)])
    else buscar()
  })
  if (inicial) {
    input.focus()
    buscar()
  }
  return {
    input, pista,
    limpiar() {
      input.value = ""
      pista.textContent = ""
      caja.innerHTML = ""
      hallados = []
      cerrar()
    },
    cerrar: () => control?.abort(),
  }
}

/** Las impresiones de una carta, para tocar la que se tiene. c: { n } o { n, o }. */
async function pintarVersiones(caja, c, alTocar, sets) {
  caja.innerHTML = cargando("Buscando sus versiones…")
  let todas = [], faltan = 0
  const tarjeta = (v) => `<button type="button" class="st-version" data-id="${v.id}">${imagen(v.id, "small", v.img)}<b>${esc(v.sn)}</b><small>${esc(v.s.toUpperCase())} ${esc(v.cn)} · ${esc(v.y.slice(0, 4))}${v.fin.includes("nonfoil") ? "" : " · solo " + (v.fin.includes("foil") ? "foil" : "grabada")}</small></button>`
  const filtrar = (t) => {
    const q = t.trim().toLowerCase()
    return q ? todas.filter((v) => `${v.sn} ${v.s} ${v.cn} ${v.y.slice(0, 4)}`.toLowerCase().includes(q)) : todas
  }
  try {
    const r = await versiones(c)
    todas = r.lista
    faltan = r.faltan
  } catch (e) {
    caja.innerHTML = errorDe(e)
    const b = $("[data-reintentar]", caja)
    if (b) b.onclick = () => pintarVersiones(caja, c, alTocar, sets)
    return
  }
  if (!todas.length) return void (caja.innerHTML = '<p class="st-texto">Scryfall no tiene versiones en papel de esa carta.</p>')
  caja.innerHTML = `<div class="st-tarjeta-cab"><p class="st-texto"><b>${esc(c.n)}</b>: ${cuantas(todas.length + faltan, "versión", "versiones")}. Toca la que tienes.</p>${todas.length > 12 ? '<input class="ac-field st-filtra" type="search" placeholder="Filtrar por edición o número" aria-label="Filtrar versiones">' : ""}</div><div class="st-rejilla"></div>`
  const rejilla = $(".st-rejilla", caja), pintar = (l) => (rejilla.innerHTML = l.slice(0, 60).map(tarjeta).join("") + (l.length > 60 || faltan ? `<p class="st-texto">Se ven ${numero(Math.min(60, l.length))}. Escribe la edición para encontrar la tuya.</p>` : ""))
  pintar(todas)
  const f = $(".st-filtra", caja)
  if (f) f.addEventListener("input", pausa(async () => {
    const t = f.value.trim().toLowerCase()
    let l = filtrar(t)
    // tierras básicas y demás con cientos de versiones: la edición escrita se busca aparte
    if (faltan && l.length < 4 && t.length > 2) {
      const codigos = [t, ...Object.keys(sets).filter((k) => sets[k].n.toLowerCase().includes(t))].filter((k) => sets[k]).slice(0, 2)
      for (const k of codigos) {
        const r = await versiones(c, { edicion: k }).catch(() => null)
        for (const v of (r && r.lista) || []) if (!todas.some((x) => x.id === v.id)) todas.push(v)
      }
      l = filtrar(t)
    }
    pintar(l)
  }, 300))
  rejilla.addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]")
    if (b) alTocar(todas.find((v) => v.id === b.dataset.id))
  })
}

/** Ventana para cambiar la versión de una carta que ya está en la lista, o para buscar una que no se reconoció. */
export function elegirVersion({ carta, inicial, titulo }, alElegir) {
  const d = ventana({ titulo: esc(titulo), ancho: 860, cuerpo: "<div></div>" }), caja = $(".st-ventana-cuerpo > div", d)
  const listo = (v) => {
    d.close()
    alElegir(v)
  }
  if (carta) ediciones().catch(() => ({})).then((sets) => pintarVersiones(caja, carta, (v) => listo({ id: v.id }), sets))
  else buscador(caja, { inicial, alElegir: (v) => listo(v) }).input.focus()
}

/** La manera «A mano» de la sección de carga. */
export function montar(el, { agregar }) {
  const op = opciones()
  el.innerHTML = '<section class="st-tarjeta st-manual"><div class="st-tarjeta-cab"><div><h2>Agregar a mano</h2><p>Escribe el código que está abajo a la izquierda de la carta, o su nombre.</p></div></div><div id="busca"></div></section>'
  const caja = $("section", el)
  caja.insertBefore(op.el, $("#busca", el))
  const b = buscador($("#busca", el), {
    async alElegir(cual, escrito) {
      const o = op.leer()
      // lo que dice el código manda; lo que no dice sale de las opciones
      const x = { ...o, ...cual, q: escrito && escrito.q > 1 ? escrito.q : o.q, ...(escrito ? { f: escrito.f === "n" ? o.f : escrito.f, cd: escrito.cd === "NM" ? o.cd : escrito.cd, lg: escrito.lg === "en" ? o.lg : escrito.lg } : {}) }
      const antes = b.input.value
      if (escrito) b.input.value = ""
      b.pista.textContent = "Agregando…"
      try {
        const fila = await agregar("manual", x)
        b.limpiar()
        op.unaCopia()
        b.pista.textContent = `Agregada: ${fila.c.n}, ${fila.c.sn} ${fila.c.cn}${fila.q > 1 ? ` (van ${numero(fila.q)} copias)` : ""}.`
      } catch (e) {
        if (!b.input.value) b.input.value = antes
        b.pista.textContent = e.message
      }
      b.input.focus()
    },
  })
  b.input.focus()
  return { cerrar: b.cerrar }
}
