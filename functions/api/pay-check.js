// Cloudflare Pages Function: /api/pay-check?id=<Moyasar payment id>
// Looks the payment up at Moyasar with the SECRET key, which stays on Cloudflare and never reaches the browser.
// Set it in Cloudflare: Workers & Pages -> your project -> Settings -> Variables and secrets -> add MOYASAR_SECRET (type: Secret).
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'Invalid payment id.' }, 400);
  if (!env.MOYASAR_SECRET) return json({ error: 'Online payment is not set up yet (MOYASAR_SECRET missing in Cloudflare).' }, 501);
  const r = await fetch('https://api.moyasar.com/v1/payments/' + id, { headers: { Authorization: 'Basic ' + btoa(env.MOYASAR_SECRET + ':') } });
  let p = {}; try { p = await r.json(); } catch (e) {}
  if (!r.ok) return json({ error: p.message || ('Moyasar answered ' + r.status) }, r.status === 404 ? 404 : 502);
  return json({ id: p.id, status: p.status, amount: p.amount, currency: p.currency, metadata: p.metadata || {} });
}
