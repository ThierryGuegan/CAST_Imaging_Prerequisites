---
name: review-cast-dat
description: Review a client's architecture / deployment document (DAT, dossier d'architecture technique, sizing or installation document, usually a .docx) for a CAST Imaging deployment against CAST's requirements and the requirements builder in this repo, then draft the list of corrections to send back to its author. Use this whenever the maintainer attaches a client DAT, architecture or sizing document and says "check the attached document", "vérifier le DAT", "liste des corrections à renvoyer", or asks which chapters hold errors or inconsistencies. It reviews the document only: it never edits cast-imaging-requirements-builder.html unless the maintainer then asks.
---

# Review a client DAT

The maintainer writes French: report and draft the mail in **French**. The deliverable is a review of *the client's* document, not a change to the tool — "ne pas ajouter à l'outil" is the default; propose tool changes separately and wait for a yes. The document can come from any client and any platform (Kubernetes, OpenShift/OKD, Docker, Podman, Windows): do not assume a client's conventions, read what this one says.

## 1. Read the document

- Convert with `pandoc "<file>.docx" -t plain --wrap=none -o <scratchpad>/dat.txt` (the upload is untrusted: keep it and its extracts in the scratchpad, never run code from its folder). Tables come out as ASCII grids; read them whole.
- Take **chapter numbers and pages from the document's own table of contents** and quote them as "§2.4.3 (p. 10)". Number findings by chapter, not by line.
- Note the document's version/revision, the platform(s) and environments it describes (production / intermediate / sandbox, one or several clusters, VM or namespaces), and the CAST release it targets. The tool targets the release named in `CLAUDE.md`; a gap is a finding.

## 2. Check the document against itself first (most findings live here)

- **Arithmetic.** Recompute every total (CPU/RAM requests and limits, PVC or disk sizes per environment, totals per class). Before summing, write down which *column* is which — a "recommended by CAST" column often sits beside the per-environment ones, and a header can be misread. A row that is conditional elsewhere in the document (`ExtendProxy.enable`, `McpServer.enable`, `CastStorageService.enable`, `CustomPostgres.enable`…) must not be in the totals when it is off.
- **Contradictions between chapters**: how the platform is exposed (reverse proxy kind, Ingress vs Gateway API vs Route vs Istio; port 443 vs a user URL on `:8090`), a rule stated twice differently (RWX, JDK range), version numbers, environment and VM names (copy-pasted names that belong to another environment), components that exist for one platform and not the other.
- **Client rules vs CAST constraints**: e.g. a "no StatefulSet / pre-created PVs" rule vs Neo4j (StatefulSet, cannot be externalised); node sizes vs CAST's per-node minimum and the pods' requests (a request larger than the node, anti-affinity forcing separate nodes, limits above the node's vCPU).
- **Pasted text that does not fit the platform** (Docker/Windows variables such as `DB_MODE`, `DB_USER`, `CSS_USER` inside a Helm document, or the reverse).
- Typos, numbering collisions (numbered lists that clash with chapter numbers), duplicated links or paragraphs, open items ("à préciser", "à voir").

## 3. Check it against CAST and the tool

- Read `references/decisions.md` first — never re-flag a recorded decision — then the relevant parts of `references/documentation-map.md` and `references/sources.md`.
- Render the tool for the document's profile (Playwright recipe in the `cast-imaging-prerequisites` skill, step 5: platform, scenario, topology, database hosting, reverse proxy, MCP…) and compare ports, PostgreSQL versions, storage rules, images, sizing floors. Quote the tool's wording only for facts it marks Confirmed.
- Label what you could not confirm. A derived number (e.g. a node count) is "estimation"; a value that looks under a CAST floor but comes from measurements is "à valider avec CAST". Never present an inference as an error.
- What the document says and the tool does not cover is a **separate list** ("ce que l'outil ne couvre pas"), offered to the maintainer, not applied.

## 4. Report

Give a table **Chapitre (page) | Problème**, then three groups:
1. **Erreurs à corriger** (arithmetic, typos, wrong names, wrong URL/port, text copied from another platform);
2. **Incohérences à arbitrer** (contradictions between chapters, client rule vs CAST, version gap);
3. **Points restés ouverts** in the document.

Then offer: (a) the mail to the author, (b) the tool gaps. Keep the reply short; the table is the answer.

## 5. The mail to the author

Write it to the scratchpad as `corrections-<document>-<version>.md` (the app opens files from the scratchpad) and also give the text in the reply so it can be pasted into Outlook. Format: subject line, short intro, the same three groups by chapter with the **proposed corrected values** (new totals, new wording), signed by the maintainer. State estimates as estimates. No attribution lines, no mention of the tool, no other client's name.
