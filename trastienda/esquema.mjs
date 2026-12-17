// Codex Hobby Center — las tablas de la base de datos.
//
// Se crean solas la primera vez. Para cambiarlas, agrega un bloque nuevo al final de PASOS: cada base
// recuerda por cuál va y aplica solo los que le faltan. Nunca edites un paso que ya se publicó.
//
// Fechas: texto ISO en UTC. Dinero: pesos enteros. El SQL se limita a lo que entienden tanto SQLite
// como Turso.

const PASOS = [
  [
    // valores sueltos: versión de las tablas, versión del catálogo, sal de las huellas…
    `CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)`,

    // clientes y staff son la misma tabla; lo que cada quien puede hacer lo decide su rol
    `CREATE TABLE IF NOT EXISTS usuarios (
      id TEXT PRIMARY KEY,
      correo TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL,
      celular TEXT NOT NULL DEFAULT '',
      clave TEXT,
      rol TEXT NOT NULL DEFAULT 'cliente' CHECK (rol IN ('cliente', 'inventario', 'ventas', 'admin')),
      activo INTEGER NOT NULL DEFAULT 1,
      metodo TEXT NOT NULL DEFAULT '',
      direccion TEXT NOT NULL DEFAULT '',
      ciudad TEXT NOT NULL DEFAULT '',
      creado TEXT NOT NULL,
      ultimo_ingreso TEXT
    )`,
    // de la sesión solo se guarda la huella: con la base en la mano nadie puede entrar por otro
    `CREATE TABLE IF NOT EXISTS sesiones (
      id TEXT PRIMARY KEY,
      usuario TEXT NOT NULL,
      creada TEXT NOT NULL,
      vence TEXT NOT NULL,
      equipo TEXT NOT NULL DEFAULT ''
    )`,
    `CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones (usuario)`,
    // enlaces de un solo uso para elegir la clave: invitaciones al staff y claves olvidadas
    `CREATE TABLE IF NOT EXISTS enlaces (
      id TEXT PRIMARY KEY,
      usuario TEXT NOT NULL,
      creado TEXT NOT NULL,
      vence TEXT NOT NULL,
      creado_por TEXT
    )`,
    // para frenar a quien prueba claves o llena la tienda de pedidos falsos
    `CREATE TABLE IF NOT EXISTS intentos (id INTEGER PRIMARY KEY AUTOINCREMENT, quien TEXT NOT NULL, cuando INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS intentos_quien ON intentos (quien, cuando)`,

    // cada impresión, con los mismos datos que usa la tienda (data/inventario.js), y su precio en dólares
    `CREATE TABLE IF NOT EXISTS cartas (
      id TEXT PRIMARY KEY,
      oraculo TEXT,
      datos TEXT NOT NULL,
      usd REAL,
      usd_foil REAL,
      usd_grabada REAL,
      precios TEXT NOT NULL DEFAULT '',
      espanol TEXT NOT NULL DEFAULT ''
    )`,
    `CREATE INDEX IF NOT EXISTS cartas_oraculo ON cartas (oraculo)`,
    `CREATE TABLE IF NOT EXISTS ediciones (codigo TEXT PRIMARY KEY, datos TEXT NOT NULL)`,

    // lo que hay para vender: una fila por impresión, acabado, estado e idioma
    `CREATE TABLE IF NOT EXISTS productos (
      clave TEXT PRIMARY KEY,
      carta TEXT NOT NULL,
      acabado TEXT NOT NULL CHECK (acabado IN ('n', 'f', 'e')),
      estado TEXT NOT NULL,
      idioma TEXT NOT NULL,
      cantidad INTEGER NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
      precio_fijo INTEGER,
      agregado TEXT,
      actualizado TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS productos_carta ON productos (carta)`,
    // todo lo que cambia las existencias queda escrito: qué, cuánto, quién, cuándo y por qué
    `CREATE TABLE IF NOT EXISTS movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clave TEXT NOT NULL,
      tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'ajuste', 'venta', 'devolucion')),
      cantidad INTEGER NOT NULL,
      motivo TEXT NOT NULL DEFAULT '',
      usuario TEXT,
      pedido TEXT,
      lote TEXT,
      fecha TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS movimientos_fecha ON movimientos (fecha)`,
    `CREATE INDEX IF NOT EXISTS movimientos_lote ON movimientos (lote)`,
    // cada carga de cartas, para poder revisarla o deshacerla entera
    `CREATE TABLE IF NOT EXISTS lotes (
      id TEXT PRIMARY KEY,
      origen TEXT NOT NULL CHECK (origen IN ('inicial', 'archivo', 'manual', 'escaneo')),
      nombre TEXT NOT NULL,
      huella TEXT NOT NULL DEFAULT '',
      filas INTEGER NOT NULL,
      copias INTEGER NOT NULL,
      usuario TEXT,
      fecha TEXT NOT NULL,
      deshecho TEXT NOT NULL DEFAULT ''
    )`,

    `CREATE TABLE IF NOT EXISTS pedidos (
      id TEXT PRIMARY KEY,
      numero INTEGER NOT NULL UNIQUE,
      usuario TEXT,
      estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'pagado', 'preparando', 'enviado', 'listo', 'entregado', 'cancelado')),
      nombre TEXT NOT NULL,
      celular TEXT NOT NULL,
      correo TEXT NOT NULL DEFAULT '',
      metodo TEXT NOT NULL CHECK (metodo IN ('envio', 'personal')),
      direccion TEXT NOT NULL DEFAULT '',
      ciudad TEXT NOT NULL DEFAULT '',
      notas TEXT NOT NULL DEFAULT '',
      costo_envio INTEGER,
      subtotal INTEGER NOT NULL,
      copias INTEGER NOT NULL,
      canal TEXT NOT NULL DEFAULT '',
      guia TEXT NOT NULL DEFAULT '',
      creado TEXT NOT NULL,
      pagado TEXT,
      actualizado TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS pedidos_creado ON pedidos (creado)`,
    `CREATE INDEX IF NOT EXISTS pedidos_usuario ON pedidos (usuario)`,
    // el precio y el nombre quedan como estaban el día de la compra
    `CREATE TABLE IF NOT EXISTS lineas (
      pedido TEXT NOT NULL,
      orden INTEGER NOT NULL,
      clave TEXT NOT NULL,
      nombre TEXT NOT NULL,
      detalle TEXT NOT NULL,
      cantidad INTEGER NOT NULL CHECK (cantidad > 0),
      precio INTEGER NOT NULL,
      PRIMARY KEY (pedido, orden)
    )`,
    `CREATE TABLE IF NOT EXISTS historia (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido TEXT NOT NULL,
      estado TEXT NOT NULL,
      nota TEXT NOT NULL DEFAULT '',
      usuario TEXT,
      fecha TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS historia_pedido ON historia (pedido)`,

    // el CRM de la tienda: lo que el staff anota de cada cliente, tenga cuenta (u:…) o no (t:celular)
    `CREATE TABLE IF NOT EXISTS fichas (
      cliente TEXT PRIMARY KEY,
      notas TEXT NOT NULL DEFAULT '',
      etiquetas TEXT NOT NULL DEFAULT '',
      usuario TEXT,
      actualizado TEXT NOT NULL
    )`,

    `INSERT INTO ajustes (clave, valor) VALUES ('version', '1') ON CONFLICT (clave) DO NOTHING`,
  ],
]

/** Deja las tablas al día. Se puede llamar las veces que sea. */
export async function prepararTablas(bd) {
  let van = 0
  try {
    const f = await bd.una("SELECT valor FROM ajustes WHERE clave = 'esquema'")
    van = f ? Number(f.valor) : 0
  } catch (e) {
    if (!e.sinTabla) throw e
  }
  for (let i = van; i < PASOS.length; i++) {
    await bd.escribir([...PASOS[i].map((sql) => ({ sql })), guardarAjuste("esquema", i + 1)])
  }
}

/** Un valor suelto de la tabla de ajustes, o null. */
export async function ajuste(bd, clave) {
  const f = await bd.una("SELECT valor FROM ajustes WHERE clave = ?", [clave])
  return f ? f.valor : null
}

/** El cambio que guarda un ajuste, para meterlo en una transacción. */
export function guardarAjuste(clave, valor) {
  return { sql: "INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", args: [clave, String(valor)] }
}

/** Todo cambio de existencias, precios o cartas sube la versión: así se sabe cuándo rehacer el catálogo. */
export const SUBIR_VERSION = { sql: "UPDATE ajustes SET valor = CAST(CAST(valor AS INTEGER) + 1 AS TEXT) WHERE clave = 'version'" }

/** INSERT de muchas filas repartido en sentencias de tamaño razonable. */
export function insertarVarias(tabla, columnas, filas, final = "", porSentencia = 60) {
  const cambios = []
  for (let i = 0; i < filas.length; i += porSentencia) {
    const grupo = filas.slice(i, i + porSentencia)
    const una = "(" + columnas.map(() => "?").join(", ") + ")"
    cambios.push({
      sql: `INSERT INTO ${tabla} (${columnas.join(", ")}) VALUES ${grupo.map(() => una).join(", ")}${final ? " " + final : ""}`,
      args: grupo.flat(),
    })
  }
  return cambios
}
