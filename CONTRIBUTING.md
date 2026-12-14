# Contributing

## Specification

The normative text is [`CHIP-2026-12-TPE.md`](CHIP-2026-12-TPE.md). Substantive changes should:

- Keep requirement keywords (`MUST`, `SHOULD`, `MAY`) consistent with RFC 2119 / RFC 8174.
- Add a version history entry describing the change and its rationale.
- Note any effect on existing implementations, including whether a change is breaking for a pre-1.0 draft.
- Update affected conformance cases in the same change.

Editorial fixes (typos, formatting, link repair) do not need a version history entry.

## Reference implementation

```sh
npm ci
npm run check   # typecheck, build, unit tests, conformance cases
```

Guidelines:

- The implementation follows the specification, not the reverse. If behavior and text disagree, treat the specification as authoritative and fix both in one change.
- Preserve the security invariants: no request before extension, schema, template, destination, and authorization checks; no interpolation into code, HTML, or link destinations; no remote schema resolution; strict JSON parsing; bounded work.
- Do not add transaction construction, signing, or arbitrary code execution. Those are outside version 0.1.0 by design.
- New dependencies must be justified against §11.6 and §12.2; prefer libraries that can be configured to meet the security requirements.

## Conformance cases

See [`conformance/README.md`](conformance/README.md). Cases must be implementation-independent and cite the specification section they enforce.

## Reporting issues

Open an issue with the specification version, the affected section, and — for implementation reports — the case identifier and observed result.
