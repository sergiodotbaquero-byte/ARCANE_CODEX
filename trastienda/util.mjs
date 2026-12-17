// Codex Hobby Center — piezas sueltas del servidor: errores que se le explican a la persona y la
// limpieza de lo que llega de los formularios.

/** Un problema que la persona puede entender o resolver. Todo lo demás se responde como error interno. */
export class Fallo extends Error {
  constructor(estado, codigo, mensaje, datos = {}) {
    super(mensaje)
    this.estado = estado
    this.codigo = codigo
    this.datos = datos
  }
}

// caracteres de control y marcas invisibles que cambian el orden del texto: no aportan nada y engañan
const INVISIBLES = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g

/** Texto de una línea: sin caracteres invisibles ni espacios de sobra, con un largo máximo. */
export function linea(v, max = 120) {
  return typeof v === "string" ? v.replace(INVISIBLES, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : ""
}
/** Texto de varias líneas. */
export function parrafo(v, max = 1000) {
  return typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(INVISIBLES, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max).trim() : ""
}
/** Un entero entre min y max, o null. */
export function entero(v, min, max) {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}
export function correo(v) {
  const t = linea(v, 160).toLowerCase()
  return /^[^\s@<>"(),:;\\[\]]+@[^\s@<>"(),:;\\[\]]+\.[^\s@<>"(),:;\\[\].]{2,}$/.test(t) && t.length <= 120 ? t : ""
}
/** El celular como lo escribieron; "" si no tiene entre 7 y 15 números. */
export function celular(v) {
  const t = linea(v, 24), n = t.replace(/\D/g, "").length
  return /^[+()\d\s.-]+$/.test(t) && n >= 7 && n <= 15 ? t : ""
}
/** Solo los números del celular y sin el indicativo de Colombia, para reconocer el mismo escrito distinto. */
export function soloNumeros(v) {
  const n = String(v || "").replace(/\D/g, "")
  return n.length === 12 && n.startsWith("57") ? n.slice(2) : n
}
/** Sin tildes ni mayúsculas, para buscar. */
export function plano(v) {
  return String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}
export const esUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(v))
