const http = require("node:http");
const test = require("node:test");
const strict = require("node:assert/strict");
const { createGateway, routeTarget, securityHeaders } = require("./server");

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

function origin(port) {
  return `http://127.0.0.1:${port}`;
}

test("routes keep the API, web app, and mobile install page on one origin", () => {
  strict.equal(routeTarget("/healthz"), "health");
  strict.equal(routeTarget("/api/healthz"), "api");
  strict.equal(routeTarget("/api/socket.io/"), "api");
  strict.equal(routeTarget("/mobile/"), "mobile");
  strict.equal(routeTarget("/feed/"), "web");
});

test("gateway proxies each prefix and answers its own health check", async () => {
  const seen = [];
  const upstream = (label) => http.createServer((req, res) => {
    seen.push(`${label} ${req.url?.split("?")[0]} ${req.headers["x-forwarded-host"]} ${req.headers["x-forwarded-proto"]}`);
    res.writeHead(200, { "content-type": "text/plain" });
    res.end(label);
  });
  const api = upstream("api");
  const web = upstream("web");
  const mobile = upstream("mobile");
  const apiPort = await listen(api);
  const webPort = await listen(web);
  const mobilePort = await listen(mobile);
  const gateway = createGateway({
    apiUpstream: origin(apiPort),
    webUpstream: origin(webPort),
    mobileUpstream: origin(mobilePort),
  });
  const port = await listen(gateway);
  const base = origin(port);

  const health = await fetch(`${base}/healthz`);
  strict.equal(health.status, 200);
  strict.equal((await health.json()).status, "ok");

  const apiResponse = await fetch(`${base}/api/healthz`, { headers: { "x-forwarded-proto": "https", "x-forwarded-host": "vastmind.example" } });
  strict.equal(await apiResponse.text(), "api");
  const page = await fetch(`${base}/feed/`, { headers: { "x-forwarded-host": "vastmind.example" } });
  strict.equal(await page.text(), "web");
  const install = await fetch(`${base}/mobile/`, { headers: { "x-forwarded-host": "vastmind.example" } });
  strict.equal(await install.text(), "mobile");

  strict.deepEqual(seen, [
    "api /api/healthz vastmind.example https",
    "web /feed/ vastmind.example http",
    "mobile /mobile/ vastmind.example http",
  ]);

  strict.equal(health.headers.get("x-content-type-options"), "nosniff");
  strict.equal(health.headers.get("strict-transport-security"), null);

  await new Promise((resolve) => gateway.close(resolve));
  await Promise.all([api, web, mobile].map((server) => new Promise((resolve) => server.close(resolve))));
});

test("sign-in and sign-up work with and without a trailing slash on the public host", async () => {
  const seen = [];
  const web = http.createServer((req, res) => {
    seen.push(req.url);
    if (req.url === "/internal-redirect") {
      res.writeHead(302, { location: `http://127.0.0.1:${web.address().port}/sign-up/` });
      res.end();
      return;
    }
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("web");
  });
  const webPort = await listen(web);
  const gateway = createGateway({
    apiUpstream: origin(webPort),
    webUpstream: origin(webPort),
    mobileUpstream: origin(webPort),
  });
  const port = await listen(gateway);
  const base = origin(port);
  const headers = { "x-forwarded-host": "vastmind-gateway-production.up.railway.app", "x-forwarded-proto": "https" };

  const bare = await fetch(`${base}/sign-up`, { redirect: "manual", headers });
  strict.equal(bare.status, 308);
  strict.equal(bare.headers.get("location"), "https://vastmind-gateway-production.up.railway.app/sign-up/");
  strict.match(bare.headers.get("strict-transport-security") || "", /max-age=/);
  strict.match(bare.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);

  const slashed = await fetch(`${base}/sign-in/?from=mobile`, { headers });
  strict.equal(slashed.status, 200);
  strict.equal(await slashed.text(), "web");

  const legacy = await fetch(`${base}/sign-in/legacy?migrate=1`, { redirect: "manual", headers });
  strict.equal(legacy.headers.get("location"), "https://vastmind-gateway-production.up.railway.app/sign-in/legacy/?migrate=1");

  const mobileBare = await fetch(`${base}/mobile`, { headers });
  strict.equal(mobileBare.status, 200);
  const mobileSlash = await fetch(`${base}/mobile/`, { headers });
  strict.equal(mobileSlash.status, 200);

  const rewritten = await fetch(`${base}/internal-redirect`, { redirect: "manual", headers });
  strict.equal(rewritten.status, 302);
  strict.equal(rewritten.headers.get("location"), "https://vastmind-gateway-production.up.railway.app/sign-up/");

  const httpsHeaders = securityHeaders({ headers: { "x-forwarded-proto": "https" }, socket: {} });
  strict.match(httpsHeaders["strict-transport-security"], /includeSubDomains/);

  strict.deepEqual(seen.filter((url) => url.startsWith("/sign-in")), ["/sign-in/?from=mobile"]);

  await new Promise((resolve) => gateway.close(resolve));
  await new Promise((resolve) => web.close(resolve));
});
