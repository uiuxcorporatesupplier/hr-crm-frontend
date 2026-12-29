// Run after npm run build. A private loopback upstream makes origin hit counts observable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

test('production Next route caches only public reads and expires them on authorized edits', {timeout:60000}, async t => {
  let reads = 0, writes = 0;
  const requests = [];
  const data = { companyName:'Test company', logo:null, internal:'excluded' };
  const upstream = createServer(async (req,res) => {
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    if (req.method === 'GET' && req.url === '/api/v1/settings/public') {
      requests.push(req.headers);
      if (++reads === 1) { res.statusCode = 503; return res.end('{}'); }
      return res.end(JSON.stringify({success:true,data}));
    }
    if (req.headers.authorization !== 'Bearer fixture' || !(
      req.url === '/api/v1/settings' && req.method === 'PATCH' ||
      req.url === '/api/v1/settings/logo' && req.method === 'PUT'
    )) { res.statusCode = 403; return res.end('{}'); }
    let body = '';
    for await (const chunk of req) body += chunk;
    Object.assign(data,JSON.parse(body));
    writes++;
    res.end(JSON.stringify({success:true,data}));
  });
  const apiPort = await listen(upstream);
  t.after(() => upstream.close());
  const tmp = createServer();
  const port = await listen(tmp);
  await new Promise(resolve => tmp.close(resolve));
  const next = spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p',String(port),'-H','127.0.0.1'], {
    windowsHide:true, stdio:'ignore',
    env:{...process.env, API_INTERNAL_URL:`http://127.0.0.1:${apiPort}/api/v1`, NEXT_TELEMETRY_DISABLED:'1'},
  });
  t.after(() => next.kill());
  const base = `http://127.0.0.1:${port}`;
  for (let i=0; i<100; i++) {
    assert.equal(next.exitCode, null, 'Next exited. Run npm run build first.');
    if (await fetch(base + '/login').then(r=>r.ok,()=>false)) break;
    await sleep(150);
  }
  const url = base + '/api/branding';
  const failed = await fetch(url);
  assert.equal(failed.status,502);
  assert.match(failed.headers.get('cache-control'),/no-store/);
  assert.equal(reads,1,'writes are only tested against our loopback upstream');
  const response = await fetch(url,{headers:{authorization:'Bearer confidential',cookie:'session=test'}});
  assert.deepEqual(await response.json(),{success:true,data:{companyName:data.companyName,logo:null}});
  const etag = response.headers.get('etag');
  assert.ok(etag);
  assert.equal((await fetch(url)).status,200);
  assert.equal((await fetch(url,{headers:{'If-None-Match':etag}})).status,304);
  assert.equal(reads,2);
  assert.ok(requests.every(h=>!h.authorization && !h.cookie));
  const write = (method, body, token = 'fixture') => fetch(url, {
    method, headers:{'content-type':'application/json',authorization:'Bearer ' + token}, body:JSON.stringify(body),
  });
  assert.equal((await fetch(url,{method:'PATCH'})).status,401);
  assert.equal((await write('PATCH',{},'denied')).status,403);
  assert.equal((await write('PUT',{logo:'x'.repeat(525000)})).status,413);
  await fetch(url);
  assert.equal(reads,2);
  const edit = await write('PATCH',{companyName:'Renamed'});
  assert.equal(edit.status,200);
  assert.match(edit.headers.get('cache-control'),/no-store/);
  const updated = await fetch(url);
  assert.notEqual(updated.headers.get('etag'),etag);
  assert.equal((await updated.json()).data.companyName,'Renamed');
  assert.equal(reads,3);
  const logo = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal((await write('PUT',{logo})).status,200);
  assert.equal((await (await fetch(url)).json()).data.logo,logo);
  assert.equal(writes,2);
  assert.equal(reads,4);
});
