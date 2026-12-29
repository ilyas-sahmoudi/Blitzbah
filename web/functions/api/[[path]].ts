// Relais Cloudflare Pages : /api/* du site est transmis au Worker des comptes
// (liaison de service « API »). Le site et l'API ont ainsi la même adresse,
// ce qui permet au cookie de session HttpOnly de marcher dans tous les navigateurs.
// Les WebSocket (salon, parties) passent aussi par ici.
interface Env { API: { fetch(req: Request): Promise<Response> } }

export const onRequest = ({ request, env }: { request: Request; env: Env }) => env.API.fetch(request);
