# Maintainer decisions (short, dated)

One line per decision the maintainer made, newest first. **Never re-flag these.** Details, sources and the reasoning live in `documentation-map.md`; record a new decision here *and* there.

## 2026-12-02
- Checklist phases (maintainer): `win-install-media` (installer download, unzip path without `(`, `)`, `!`) stays, in **prepare**; `mcp-install` becomes `mcp-settings:<platform>` — "MCP Server 3.1 settings decided (package … downloaded from CAST Extend)" — in **decide**.
- **Questionnaire answers survive a page reload** (maintainer): stored in this browser (`castImagingAnswers:v1`), restored at load; a share link `#a=…` takes precedence. Checklist ticks were already kept. A **Reset answers** button puts every question back to its default (ticks kept).
- **The checklist lists prerequisites, not installation steps** (maintainer): "MCP Server 3.1 + Gatekeeper MCP deployed" is removed; the MCP client authentication choice stays as `mcp-auth[:k8s]` (decide). Don't add "X deployed" items for what the installation itself does.
- Same rule (maintainer): the Docker / Podman **install plan** item (`dk-install-plan`: package download, `chmod`, script order, container count, log location) is removed — only its prerequisites stay, as `dk-hosts[:offline]` (prepare): `*_HOSTNAME` FQDN or static IP, images on every host when offline. **No mention of Docker on WSL 2** anywhere (maintainer). The MCP section no longer says "Deploy the MCP Server" or gives the Windows installer command; it describes the component and its prerequisites.
- **The tool targets the current release, CAST Imaging 3.6.9** (maintainer): no "(3.x.y or later)" qualifiers and no instructions for older releases (JDK ≤ 21 before 3.6.7, the Windows HTTPS variants for ≤ 3.6.8, `application.yml` before 3.6.2, the Application Gateway `cookie-rewrite` rule before 3.6.4, etc.). Kept: versions of other products (Gatekeeper 3.0.1, MCP Server 3.1, PostgreSQL, Helm chart 3.6.10 for `UseInternalLoadBalancer`) and the CHANGELOG history.
- **No "Points to confirm with CAST" box** in the generated document (maintainer). Inferences and unconfirmed statements stay marked inline (`.hint`); "How to read this document" says so. Do not re-add the box.
- **RHEL 10 is supported with Podman too** (maintainer). CAST's software page lists RHEL 10 for Docker only; the tool's Podman list now carries it (no maintainer mention in client-facing text).
- **CAST Operator workstation also needs MobaXterm, PuTTY and WinSCP** (maintainer). On Docker / Podman the ports table adds a conditional *Operator workstation → Linux hosts TCP 22 (SSH / SFTP)* row, labelled inference (the tools are named, not the port).
- **CAST Operator workstation OS: Windows** (maintainer), x64, physical machine or VDI.
- **CAST Operator environment** (CAST requirements text pasted by the maintainer, "Other software required (x64) – CAST Operator environment"): with analysis, the former "Delivery / analyst workstation" is the **CAST Operator workstation** — x64 physical machine or VDI; Console access; source code (folder or zip) and a read/write working directory; Chrome or Firefox; 7-Zip; Notepad++ or similar; DBeaver on the Analysis, Dashboard and Measurement schemas; Flat Python + Flat Eclipse for custom extensions; most tools in a CAST zip; e-mail (customer-domain account or access to CAST mail services); CAST Support portal `castsoftware.zendesk.com`. Tool: workstation row, DBeaver → PostgreSQL row (conditional; port-forward inference on Kubernetes with in-cluster PostgreSQL), Support portal row *recommended*, checklist `operator-workstation`, `operator-db`, `operator-support` (prepare), `operator-email` (decide). The CAST mail-service hosts are not stated — the tool says to ask CAST.

## 2026-11-30
- **Application Gateway load balancer (answer from CAST support, relayed by the maintainer):** with `UseApplicationGateway: true` the chart makes `console-gateway-service` (and `extendproxy`, if enabled) a LoadBalancer Service even with `CreateLoadBalancer: false` (template: `CreateLoadBalancer` OR `UseApplicationGateway`), so the values reference (`false`) and the PDF (backend = that Service's IP) agree. An **internal** load balancer is recommended: chart **3.6.10+** `CreateLoadBalancer: false` + `UseInternalLoadBalancer: true`; chart **≤ 3.6.9** (`UseInternalLoadBalancer` only applied with `CreateLoadBalancer: true`) `CreateLoadBalancer: true` + `UseInternalLoadBalancer: true` (allowed by the single-option check); the chart then adds `service.beta.kubernetes.io/azure-load-balancer-internal: "true"` to both Services. Network prerequisites: Application Gateway v2 in its own subnet, in the AKS VNet or a peered VNet; NSG of the AKS node subnet allows inbound from the Application Gateway subnet on 8090 (8085 for `extendproxy`) — `AllowVnetInBound` does unless custom deny rules; customer-provided VNet → AKS cluster identity needs Network Contributor on the subnet (else the internal IP stays `<pending>`). The tool targets chart 3.6.9, so values.yaml writes the 3.6.9 workaround and comments the 3.6.10 form; checklist item `appgw-internal-lb[:extend]` (prepare); no longer a page conflict.

## 2026-11-25
- **Istio on Kubernetes (answer from CAST support, relayed by the maintainer):** `UseIstioGateway: true` is the right setting for chart 3.6.9; `CreateIstioGateway` (still in the online Option C) is a leftover from chart 3.5.3 and older that the chart **ignores silently** (no error, no gateway); `ExistingIstioGatewayName` is optional (`<namespace>/<gateway-name>`, e.g. `asm-gateways/istio-gateway`; empty = the chart creates `castimaging-gateway` in the Imaging namespace); only one of `CreateIngress`, `UseIstioGateway`, `UseGatewayAPI`, `UseApplicationGateway` may be enabled; `CreateLoadBalancer` is not part of that check, defaults to `true`, and **`false` is recommended for production with Istio**; CAST R&D is correcting the online page.

- **CreateLoadBalancer (answer from CAST support, relayed by the maintainer):** it is **not part of the single-option check** (which covers only `CreateIngress`, `UseIstioGateway`, `UseGatewayAPI`, `UseApplicationGateway`); setting it alongside one of them does not fail the installation; default `true`; left on, CAST Imaging is also exposed through a separate load balancer next to the chosen option. The tool's Kubernetes callout no longer lists it among the exclusive options; values.yaml writes `false` with ingress/Gateway API/Istio. Application Gateway: settled 2026-11-30 (internal load balancer, see above).

- **Neo4j port and MCP health check (answer from CAST support, relayed by the maintainer — "expected behavior, not a defect"):** Neo4j Bolt default is **7697 on Windows** and **7687 on Docker/Linux** (use the port of the instance you run; the pages do not explain it). `/mcpserver/healthcheck` (current) and `/mcp/healthcheck` (older, still supported) are equivalent on any platform; `GET /mcp/status` returns 200 when all enabled MCP servers are healthy, 503 if one is degraded. Both removed from the "pages disagree" box and from the open questions.

- **Windows + HTTPS: the Gateway port is 443** (maintainer decision). Ports table, diagram, component list and tester row show 443/HTTPS when `platform = windows` and HTTPS is on (`gwPort(a)`); 8090/HTTP stays for plain HTTP. No longer listed in the "pages disagree" box or as an open question.

## 2026-11-24
- The Kubernetes topology that distributes nothing is labelled **"Shared nodes"** (was "Single node pool"; the other choice stays "Isolated nodes").
- No private-registry box in the diagram for air-gapped installs (the Section 6 image list covers it).
- Monthly freshness check of the CAST pages: a scheduled task (report only, 5th of each month) plus a non-blocking monthly link check in GitHub Actions.
- Windows PostgreSQL port is **2284**; Docker/Podman/Kubernetes keep 2285.
- Supported PostgreSQL range is **15.x–18.x** (was 14.x–18.x) — follow CAST's Windows scenario and database pages.
- Headless scenarios (analysis-only) **keep the browser path** to Console and Control Panel (conditional browser → IdP row, diagram entry "API client / Browser").
- The AI / MCP option is **hidden and ignored on every platform** when the scenario has no Viewer.
- CloudFront (EKS) and Application Gateway (AKS) combined with "No HTTPS" or a self-signed certificate **warn**; nothing is forced or ignored.
- Istio, Amazon CloudFront (EKS only) and Azure Application Gateway (AKS only) are offered in question 5.
- Provider-specific content never leaks across providers (no Azure text on GKE).
- The `k8s-etc-cast-imaging` item stays on every Kubernetes flavour; client-facing text never says "confirmed by the maintainer".
- OpenShift is Kubernetes + provider `openshift`; OKD included; Kubernetes ≥ 1.31 for the on-premises flavour.
- Highlight hosts: `rpa.casthighlight.com`, `cloud.casthighlight.com`, `auth.casthighlight.com`.
- Single-machine topology on VMs is called "single machine".
- Windows with HTTPS follows CAST's Windows procedure (TLS at the Gateway on 443).

- The shared-folder "only SMB" statement is attributed to *an earlier version* of CAST's documentation (not found on the current hardware page) until CAST answers; Windows stays SMB only.

## Still open (message to CAST support drafted 2026-11-25)
- Shared folder on Linux: SMB only (an earlier version of the documentation) or NAS/SAN / NFS (current Docker pages)? Does the NFS export need write access for the analysis-node container user 10001? (the tool shows both)
- Windows URL path: the examples use `https` for `PUBLIC_URL` but `http` for the two database updates — intended? (the tool flags it)
