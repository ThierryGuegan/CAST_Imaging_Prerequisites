// Feature checks for the exports and helpers: ports CSV, values.yaml starting point, comparison, clickable chips,
// absence of the removed "points to confirm" list. Usage: node tests/features.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const L = require('./lib');

(async () => {
  const { browser, page, errors } = await L.open();
  const ctx = page.context();
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); };
  async function download(click) {
    const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
    const file = path.join(os.tmpdir(), 'dl-' + Date.now() + '-' + dl.suggestedFilename());
    await dl.saveAs(file);
    return { name: dl.suggestedFilename(), text: fs.readFileSync(file, 'utf8') };
  }

  // no points-to-confirm box; chips
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'aks', reverseProxy: 'appgw', scenario: 'full', egress: 'airgapped' });
  ok(!(await page.$('#confirm-box')) && !/Points to confirm with CAST/.test(await L.resultsText(page)), 'points-to-confirm box should be gone (maintainer, 2026-12-02)');
  await page.click('.chip[data-q="reverseProxy"]');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.name === 'reverseProxy'), 'chip did not focus its question');

  // headless scenario keeps the browser path (Console / Control Panel) incl. the identity-provider redirect
  await L.set(page, { platform: 'docker', scenario: 'analysis-only', auth: 'saml' });
  const hl = await L.resultsText(page);
  ok(/End-user browser\s+SAML Identity Provider/.test(hl) && /Headless scenario — only if staff sign in/.test(hl), 'headless SAML browser -> IdP row missing');
  await L.set(page, { scenario: 'full', auth: 'local' });

  // MCP is hidden without a Viewer on every platform
  await L.set(page, { platform: 'docker', scenario: 'analysis-only' });
  ok(await page.evaluate(() => document.getElementById('mcp').closest('label').style.display === 'none'), 'MCP option still offered on Docker without a Viewer');
  await L.set(page, { platform: 'windows', scenario: 'full' });
  ok(await page.evaluate(() => document.getElementById('mcp').closest('label').style.display !== 'none'), 'MCP option hidden on Windows with a Viewer');
  await L.set(page, { platform: 'docker', scenario: 'full', auth: 'local' });

  // CloudFront / Application Gateway with a certificate answer that doesn't fit: warn
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'eks', reverseProxy: 'cloudfront', certSource: 'none' });
  ok(/does not describe this setup/.test(await L.resultsText(page)), 'no warning for CloudFront + No HTTPS');
  await L.set(page, { k8sProvider: 'aks', reverseProxy: 'appgw', certSource: 'self-signed' });
  ok(/POC only/.test(await L.resultsText(page)), 'no warning for Application Gateway + self-signed');
  await L.set(page, { certSource: 'ca-issued' });
  ok(!/does not describe this setup|POC only/.test(await L.resultsText(page)), 'warning shown with a CA-issued certificate');
  await L.set(page, { platform: 'docker', scenario: 'full', auth: 'local', reverseProxy: 'nginx' });

  // Kubernetes: the entry option's prerequisites live in the k8s-prep item, not in duplicate rp-* items
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'gke', reverseProxy: 'gatewayapi', certSource: 'ca-issued' });
  let keys = await L.checkKeys(page);
  ok(!keys.some(k => /^rp-deployed|^rp-tls/.test(k)) && keys.some(k => /^k8s-prep/.test(k)), 'duplicate rp-* items on Kubernetes with Gateway API');
  await L.set(page, { reverseProxy: 'nginx' });
  keys = await L.checkKeys(page);
  ok(keys.some(k => /^rp-deployed/.test(k)), 'rp-deployed missing for an external reverse proxy on Kubernetes');
  await L.set(page, { k8sProvider: 'aks', reverseProxy: 'appgw' });
  keys = await L.checkKeys(page);
  ok(keys.some(k => /^rp-tls/.test(k)), 'rp-tls missing for Application Gateway');
  // Windows install items
  await L.set(page, { platform: 'windows', scenario: 'dashboards-only', reverseProxy: 'nginx' });
  keys = await L.checkKeys(page);
  ok(keys.includes('win-dashboards-standalone') && keys.includes('win-install-media'), 'Windows dashboards-only items missing');
  await L.set(page, { platform: 'docker', scenario: 'full', auth: 'local', reverseProxy: 'nginx' });

  // Windows service count per scenario, Kubernetes backup item
  await L.set(page, { platform: 'windows', scenario: 'full', topology: 'single' });
  ok((await L.checkKeys(page)).includes('win-services:full') && /14<\/b> services|14 services/.test(await page.evaluate(() => document.querySelector('[data-check-key="win-services:full"]').closest('li,label,div').innerText)) , 'Windows services count item');
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'gke', scenario: 'full' });
  ok((await L.checkKeys(page)).some(k => /^k8s-backup:k8s/.test(k)), 'Kubernetes backup item missing');
  await L.set(page, { platform: 'docker', scenario: 'full', topology: 'single' });

  // Windows items from the remaining install pages
  await L.set(page, { platform: 'windows', scenario: 'full', topology: 'multi', dbHosting: 'dedicated' });
  keys = await L.checkKeys(page);
  ok(keys.includes('win-imaging-core') && keys.includes('win-prechecks') && keys.includes('win-config-variables') && keys.includes('win-multi-install') && keys.includes('pg-config:self'), 'Windows multi-machine items missing');
  const cfg = await page.evaluate(() => document.querySelector('[data-check-key="win-config-variables"]').closest('li,label,div').innerText);
  ok(/2284/.test(cfg) && !/2285/.test(cfg), 'Windows CSS_INFOS port not translated');
  await L.set(page, { scenario: 'dashboards-only', topology: 'single', dbHosting: 'colocated' });
  keys = await L.checkKeys(page);
  ok(!keys.includes('win-imaging-core') && keys.includes('win-readonly-source:dashboards-only'), 'Core item shown without analysis, or read-only item missing');
  await L.set(page, { platform: 'docker', scenario: 'full', topology: 'single', dbHosting: 'colocated' });

  // Firewall / NAT, startup checker, Windows HTTPS port note
  await L.set(page, { platform: 'docker', scenario: 'full' });
  ok((await L.checkKeys(page)).includes('fw-docker-nat'), 'Docker NAT firewall item missing');
  await L.set(page, { platform: 'windows', certSource: 'ca-issued', reverseProxy: 'nginx' });
  const winTxt = await L.resultsText(page);
  ok(/Gateway itself listens on 443/.test(winTxt) && /Gateway\s+443/.test(winTxt) && !/Gateway\s+8090/.test(winTxt) && !/undefined/.test(winTxt), 'Windows HTTPS: Gateway port should be 443 everywhere');
  await L.set(page, { platform: 'windows', certSource: 'none' });
  ok(/Gateway\s+8090/.test(await L.resultsText(page)), 'Windows plain HTTP: Gateway port should stay 8090');
  await L.set(page, { certSource: 'ca-issued' });
  ok(/CAST-Imaging-sync-all-services-on-startup\.bat/.test(await L.resultsText(page)), 'startup checker path');
  await L.set(page, { platform: 'docker', scenario: 'full', auth: 'local', reverseProxy: 'nginx' });

  // Docker items, installer variables worksheet, share link
  await L.set(page, { platform: 'docker', scenario: 'dashboards-only', topology: 'single', dbHosting: 'colocated' });
  keys = await L.checkKeys(page);
  ok(keys.some(k => /^dk-hosts/.test(k)) && keys.includes('dk-config') && keys.includes('dk-prechecks') && keys.includes('dk-dashboards-standalone'), 'Docker items missing');
  const dk = await download(() => page.click('#export-conf'));
  ok(/DB_MODE=embedded/.test(dk.text) && /DASHBOARD_STANDALONE_ENABLED=true/.test(dk.text) && !/undefined/.test(dk.text), 'Docker worksheet');
  await L.set(page, { platform: 'windows', scenario: 'full', topology: 'multi', dbHosting: 'dedicated' });
  const wn = await download(() => page.click('#export-conf'));
  ok(/CSS_INFOS=<database host>:2284/.test(wn.text) && /SHARED_FOLDER=/.test(wn.text) && /config-imaging-viewer\.conf/.test(wn.text), 'Windows worksheet');
  ok(await page.evaluate(() => document.getElementById('export-conf').hidden === false), 'worksheet button hidden on Windows');
  await L.set(page, { platform: 'kubernetes' });
  ok(await page.evaluate(() => document.getElementById('export-conf').hidden === true), 'worksheet button shown on Kubernetes');
  // share link: build in the page, reload with the fragment, answers come back
  await L.set(page, { platform: 'podman', scenario: 'viewer-readonly', clientProject: 'ACME – test' });
  await page.check('#share-with-name');
  const link = await page.evaluate(() => { let u = ''; const orig = window.prompt; window.prompt = (m, v) => { u = v; return null; }; Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); document.getElementById('share-link').click(); window.prompt = orig; return u; });
  ok(/#a=/.test(link), 'share link not produced');
  await page.goto(link); await page.reload();
  const back = await page.evaluate(() => ({ p: document.querySelector('input[name=platform]:checked').value, s: document.querySelector('input[name=scenario]:checked').value, n: document.getElementById('clientProject').value }));
  ok(back.p === 'podman' && back.s === 'viewer-readonly' && back.n === 'ACME – test', 'share link did not restore the answers: ' + JSON.stringify(back));
  await L.set(page, { platform: 'docker', scenario: 'full', auth: 'local', reverseProxy: 'nginx' });

  // answers survive a reload without a share link (maintainer, 2026-12-02)
  await L.set(page, { platform: 'windows', scenario: 'analysis-dashboards', mcp: false, highlight: true });
  await page.goto(page.url().split('#')[0]); await page.reload();
  const kept = await page.evaluate(() => ({ p: document.querySelector('input[name=platform]:checked').value, s: document.querySelector('input[name=scenario]:checked').value, h: document.getElementById('highlight').checked }));
  ok(kept.p === 'windows' && kept.s === 'analysis-dashboards' && kept.h === true, 'answers not kept after a reload: ' + JSON.stringify(kept));
  // Reset answers: back to the page defaults, checklist ticks kept, reload keeps the reset
  await page.evaluate(() => { window.confirm = () => true; document.getElementById('reset-answers').click(); });
  const def = await page.evaluate(() => ({ p: document.querySelector('input[name=platform]:checked').value, s: document.querySelector('input[name=scenario]:checked').value, h: document.getElementById('highlight').checked, dp: document.querySelector('input[name=platform][checked]').value, ds: document.querySelector('input[name=scenario][checked]').value }));
  ok(def.p === def.dp && def.s === def.ds && def.h === false, 'reset did not restore the defaults: ' + JSON.stringify(def));
  await page.reload();
  ok(await page.evaluate(() => document.querySelector('input[name=platform]:checked').value === document.querySelector('input[name=platform][checked]').value), 'reset not kept after a reload');
  await L.set(page, { platform: 'docker', scenario: 'full', auth: 'local', reverseProxy: 'nginx', highlight: false });

  // Advanced options: URL path and certificate-based database connections
  await L.set(page, { platform: 'docker', scenario: 'full', dbHosting: 'dedicated', ctxUrl: true, dbTls: true });
  keys = await L.checkKeys(page);
  ok(keys.includes('ctx-url:vm') && keys.includes('db-tls'), 'advanced option items missing on Docker with an external database');
  await L.set(page, { dbHosting: 'colocated' });
  ok(!(await L.checkKeys(page)).includes('db-tls'), 'database TLS item shown with the bundled database');
  await L.set(page, { platform: 'windows', dbHosting: 'colocated' });
  ok((await L.checkKeys(page)).includes('db-tls') && (await L.checkKeys(page)).includes('ctx-url:win'), 'database TLS / URL path missing on Windows');
  await L.set(page, { platform: 'docker', ctxUrl: false, dbTls: false, dbHosting: 'colocated' });
  // authentication sources
  await L.set(page, { auth: 'ldap' });
  ok(/5,000/.test(await L.resultsText(page)), 'LDAP size limit missing');
  await L.set(page, { auth: 'saml', certSource: 'ca-issued' });
  ok(/Advanced Attribute to Group/.test(await L.resultsText(page)) && (await L.checkKeys(page)).includes('kc-accounts'), 'SAML group mapper or Keycloak accounts item missing');
  await L.set(page, { auth: 'local' });

  // mandatory-only filter on the ports table
  await L.set(page, { platform: 'docker', scenario: 'full', topology: 'multi' });
  await page.check('#ports-mandatory');
  const vis = await page.evaluate(() => [...document.querySelectorAll('#results-content tr[data-tag]')].filter(tr => tr.style.display !== 'none').map(tr => tr.getAttribute('data-tag')));
  ok(vis.length > 0 && vis.every(t => t === 'mandatory'), 'mandatory-only filter shows other rows: ' + [...new Set(vis)].join(','));
  await page.uncheck('#ports-mandatory');

  // checklist export keeps the right tick (keyed by item id) with the ports filter and the view switch present in the page
  await L.set(page, { platform: 'docker', scenario: 'full', topology: 'single' });
  await page.evaluate(() => { try { Object.keys(localStorage).filter(k => /checklist/i.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {} });
  await L.set(page, { scale: 'poc' });
  await page.evaluate(() => { const b = document.querySelector('[data-check-key="tmp-exec"]'); b.click(); });
  const exp = await download(() => page.click('#export-html'));
  const tickedKeys = [...exp.text.matchAll(/<input type="checkbox"[^>]*data-check-key="([^"]+)"[^>]*checked/g)].map(m => m[1]);
  ok(tickedKeys.length === 1 && tickedKeys[0] === 'tmp-exec', 'checklist export ticks: ' + tickedKeys.join(','));
  ok(!/ports-mandatory|name="checklist-view"/.test(exp.text), 'interactive controls left in the export');
  // phase view
  await page.check('input[name=checklist-view][value=phase]');
  ok(await page.evaluate(() => [...document.querySelectorAll('#checklist-section h4')].map(h => h.textContent).join('|').includes('Decide with your teams') && document.querySelector('[data-check-key="tmp-exec"]').checked), 'phase view missing or tick lost');
  await page.check('input[name=checklist-view][value=role]');

  // At a glance, conflicts box, MCP install item, install-fixed item
  await L.set(page, { platform: 'docker', scenario: 'full', topology: 'multi', ctxUrl: true, mcp: true, certSource: 'ca-issued', reverseProxy: 'nginx' });
  ok(await page.evaluate(() => !!document.getElementById('at-a-glance') && /to decide/.test(document.getElementById('at-a-glance').textContent)), 'at a glance missing');
  ok(await page.evaluate(() => !!document.getElementById('disagree-box') && /Shared folder protocol/.test(document.getElementById('disagree-box').textContent)), 'conflicts box missing');
  keys = await L.checkKeys(page);
  ok(keys.includes('mcp-settings:docker') && keys.includes('install-fixed:docker'), 'MCP settings / install-fixed items missing');
  await L.set(page, { platform: 'docker', ctxUrl: false, mcp: false, topology: 'single' });
  ok(await page.evaluate(() => !document.getElementById('disagree-box')), 'conflicts box shown without a conflict');

  // collapsible sections: fold all, the state survives a re-render, exports show every section
  await L.set(page, { platform: 'docker', scenario: 'full', topology: 'single' });
  await page.click('#collapse-all');
  ok(await page.evaluate(() => [...document.querySelectorAll('details.section-box')].every(d => !d.open) && document.querySelectorAll('details.section-box').length >= 6), 'collapse all');
  await L.set(page, { scale: 'enterprise' });
  ok(await page.evaluate(() => [...document.querySelectorAll('details.section-box')].every(d => !d.open)), 'folded state lost on re-render');
  const full = await download(() => page.click('#save-html'));
  ok(!/<details class="section-box"(?![^>]*\bopen)/.test(full.text), 'a section is folded in the exported file');
  ok(/docker-full-\d{4}-/.test(full.name), 'export file name lacks the profile: ' + full.name);
  await page.click('#expand-all');
  ok(await page.evaluate(() => [...document.querySelectorAll('details.section-box')].every(d => d.open)), 'expand all');
  await L.set(page, { scale: 'poc' });

  // Highlight, e-mail, proxy and source-folder items from CAST's administration pages
  await L.set(page, { platform: 'windows', scenario: 'full', egress: 'proxy', highlight: true, email: true, repoSmb: true });
  keys = await L.checkKeys(page);
  ok(['highlight:v2', 'smtp:v2', 'proxy-settings', 'source-folder:win'].every(k => keys.includes(k)), 'administration items missing: ' + keys.filter(k => /highlight|smtp|proxy|source-folder/.test(k)).join(','));
  await L.set(page, { platform: 'docker', egress: 'direct', highlight: false, email: false, repoSmb: false });

  // MCP health check and Neo4j port are no longer listed as page conflicts (CAST support: equivalent paths, per-platform default ports)
  await L.set(page, { platform: 'windows', scenario: 'full', topology: 'single', mcp: true, certSource: 'none' });
  const dis = await page.evaluate(() => { const b = document.getElementById('disagree-box'); return b ? b.textContent : ''; });
  ok(!/MCP health check|7687|7697/.test(dis), 'MCP health check or Neo4j port still listed as a conflict on Windows');
  await L.set(page, { platform: 'docker', mcp: true });
    await L.set(page, { platform: 'docker', mcp: false });

  // Istio: CAST support's answer (UseIstioGateway, CreateIstioGateway ignored, CreateLoadBalancer false for production)
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'gke', reverseProxy: 'istio', certSource: 'ca-issued' });
  const ist = await L.resultsText(page);
  ok(/UseIstioGateway: true/.test(ist) && /ignores silently|ignored silently/.test(ist) && /castimaging-gateway/.test(ist) && /CreateLoadBalancer: false/.test(ist), 'Istio callout does not carry the support answer');
  ok(!(await page.evaluate(() => { const b = document.getElementById('disagree-box'); return b ? /Istio setting name/.test(b.textContent) : false; })), 'Istio conflict still listed');
  // CAST Operator workstation (maintainer-supplied CAST requirements): only with analysis
  await L.set(page, { platform: 'docker', scenario: 'full', reverseProxy: 'nginx' });
  const opTxt = await L.resultsText(page);
  const opKeys = await L.checkKeys(page);
  ok(/CAST Operator workstation/.test(opTxt) && /7-Zip/.test(opTxt) && /DBeaver/.test(opTxt) && /Flat Eclipse/.test(opTxt) && /MobaXterm/.test(opTxt) && /WinSCP/.test(opTxt) && ['operator-workstation', 'operator-db', 'operator-email', 'operator-support'].every(k => opKeys.includes(k)), 'CAST Operator workstation content missing');
  await L.set(page, { scenario: 'viewer-readonly' });
  ok(!/CAST Operator/.test(await L.resultsText(page)), 'CAST Operator content shown without analysis');
  await L.set(page, { scenario: 'full' });

  // Application Gateway: CAST support's answer (internal load balancer, NSG / VNet prerequisites)
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'aks', reverseProxy: 'appgw', certSource: 'ca-issued' });
  const agw = await L.resultsText(page);
  ok(/UseInternalLoadBalancer: true/.test(agw) && /3\.6\.10/.test(agw) && /Network Contributor/.test(agw) && (await L.checkKeys(page)).some(k => k.indexOf('appgw-internal-lb') === 0), 'Application Gateway callout / checklist do not carry the support answer');
  ok(!(await page.evaluate(() => { const b = document.getElementById('disagree-box'); return b ? /Application Gateway/.test(b.textContent) : false; })), 'Application Gateway conflict still listed');
  await L.set(page, { platform: 'docker', reverseProxy: 'nginx' });

  // CSV
  let d = await download(() => page.click('#export-ports-csv'));
  ok(/^﻿?"Source","Destination","Port"/.test(d.text), 'CSV header');
  ok(d.text.split('\r\n').length > 5, 'CSV has too few rows');
  await L.set(page, { platform: 'windows' });
  d = await download(() => page.click('#export-ports-csv'));
  ok(!/"2285[ "]|"8089[ "]|"8083[ "]|"9001[ "]/.test(d.text) && /"2284 \(default/.test(d.text), 'Windows ports not translated in the CSV');

  // values.yaml: visible on Kubernetes/OpenShift only
  ok(await page.evaluate(() => document.getElementById('export-values').hidden), 'values button visible on Windows');
  await L.set(page, { platform: 'kubernetes', k8sProvider: 'eks', reverseProxy: 'gatewayapi', egress: 'airgapped', mcp: true });
  ok(!(await page.evaluate(() => document.getElementById('export-values').hidden)), 'values button hidden on Kubernetes');
  d = await download(() => page.click('#export-values'));
  ok(/K8SProvider: EKS/.test(d.text) && /UseGatewayAPI: true/.test(d.text) && /ExtendProxy:/.test(d.text) && /McpServer:/.test(d.text), 'values.yaml content (EKS, Gateway API, air-gapped, MCP)');
  ok(!/Azure|AKS|UseApplicationGateway: true/.test(d.text), 'provider leak in values.yaml');
  await L.set(page, { k8sProvider: 'openshift', reverseProxy: 'route' });
  d = await download(() => page.click('#export-values'));
  ok(/Routes:/.test(d.text) && !/K8SProvider/.test(d.text), 'OpenShift values.yaml');

  // comparison with a saved file
  const saved = await download(() => page.click('#save-json'));
  const file = path.join(os.tmpdir(), 'cmp-' + Date.now() + '.json');
  fs.writeFileSync(file, saved.text);
  await L.set(page, { scale: 'enterprise' });
  await page.setInputFiles('#compare-json-file', file);
  await page.waitForTimeout(300);
  const cmp = await page.evaluate(() => document.getElementById('compare-result').innerText);
  ok(/difference/.test(cmp) && /scale/.test(cmp), 'comparison did not list the changed answer: ' + cmp.slice(0, 80));

  errors.forEach(e => fails.push(e));
  console.log('feature checks', fails.length ? 'FAILED' : 'passed');
  fails.forEach(f => console.log(' -', f));
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})();
