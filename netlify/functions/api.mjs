// Netlify: atiende /api/… en la página publicada. Todo el trabajo está en trastienda/api.mjs.
import { manejar } from "../../trastienda/api.mjs"

export default (pedido, contexto) => manejar(pedido, { ip: contexto.ip, enNube: true })

export const config = {
  path: "/api/*",
  // la propia red de Netlify frena a quien pida sin parar, antes de gastar créditos
  rateLimit: { windowLimit: 300, windowSize: 60, aggregateBy: ["ip", "domain"] },
}
