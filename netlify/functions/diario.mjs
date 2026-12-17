// Netlify: una vez al día (6:37 a. m. de Colombia) pone al día los precios de las cartas que subió el
// staff, completa nombres en español y limpia sesiones vencidas. Ver tareasDelDia en trastienda/api.mjs.
import { laBase, tareasDelDia } from "../../trastienda/api.mjs"

export default async () => {
  if (!process.env.TURSO_DATABASE_URL) return console.log("Sin base de datos conectada: no hay nada que hacer.")
  console.log("Tareas del día:", JSON.stringify(await tareasDelDia(await laBase(process.env, { enNube: true }))))
}

export const config = { schedule: "37 11 * * *" }
