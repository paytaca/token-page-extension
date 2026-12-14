import { useMemo, useState, type ReactNode } from "react";
import { DEFAULT_LIMITS, parseJsonStrict } from "chip-2026-12-tpe";
import { EXTENSION_VERSION, analyze, type Check, type CompositionInput } from "./analyze";
import { PRESETS, type Preset } from "./examples";

const STATUS_LABEL = { pass: "Pass", fail: "Fail", skip: "Skip" } as const;

function inputFromPreset(preset: Preset): CompositionInput {
  return {
    dataSource: preset.extension.dataSource,
    dataTypes: preset.extension.dataTypes,
    markUp: preset.extension.markUp,
    category: preset.category,
    commitment: preset.commitment,
    sampleData: preset.sampleData,
  };
}

const [initialPreset] = PRESETS;
if (!initialPreset) throw new Error("No example presets are configured");
const defaultPreset: Preset = initialPreset;
const defaultInput = inputFromPreset(defaultPreset);

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

function CheckRow({ check }: { check: Check }) {
  return (
    <li className={`check check-${check.status}`}>
      <span className="check-status">{STATUS_LABEL[check.status]}</span>
      <div className="check-body">
        <span className="check-label">{check.label}</span>
        {check.detail ? <code className="check-detail">{check.detail}</code> : null}
      </div>
    </li>
  );
}

export default function App() {
  const [input, setInput] = useState<CompositionInput>(() => defaultInput);
  const [selectedPresetId, setSelectedPresetId] = useState(defaultPreset.id);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [schemaNotice, setSchemaNotice] = useState<string | null>(null);

  const analysis = useMemo(() => analyze(input), [input]);
  const selectedPreset = PRESETS.find((preset) => preset.id === selectedPresetId) ?? defaultPreset;

  function update(patch: Partial<CompositionInput>) {
    setInput((current) => ({ ...current, ...patch }));
  }

  function loadPreset(preset: Preset) {
    setSelectedPresetId(preset.id);
    setInput(inputFromPreset(preset));
    setCopyState("idle");
    setSchemaNotice(null);
  }

  function formatSchema() {
    try {
      const parsed = parseJsonStrict(input.dataTypes, { maxDepth: DEFAULT_LIMITS.jsonDepth });
      update({ dataTypes: JSON.stringify(parsed, null, 2) });
      setSchemaNotice(null);
    } catch (error) {
      setSchemaNotice(error instanceof Error ? error.message : "Schema is not valid JSON");
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(analysis.extensionSnippet);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    window.setTimeout(() => setCopyState("idle"), 1800);
  }

  const failing = analysis.failing;
  const copyLabel =
    copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy JSON";

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead-copy">
          <p className="eyebrow">CHIP-2026-12-TPE · Token Page Extension</p>
          <h1>Token Page Composer</h1>
          <p className="lede">
            Compose a <code>token-page</code> BCMR extension, validate it with the reference
            implementation, and preview the rendered markup. Every check runs in this tab; the data
            source is never contacted.
          </p>
        </div>
        <div className={failing === 0 ? "verdict verdict-good" : "verdict verdict-bad"}>
          <strong>{failing === 0 ? "Extension valid" : `${failing} check${failing === 1 ? "" : "s"} failing`}</strong>
          <span>
            {failing === 0
              ? "Schema, template, URI, and sample data agree."
              : "Fix the failing stages before publishing."}
          </span>
        </div>
      </header>

      <main className="workspace">
        <section className="column" aria-label="Extension editor">
          <div className="card">
            <div className="card-head">
              <h2>Extension</h2>
              <div className="preset-picker">
                <label htmlFor="example-select">Example</label>
                <select
                  id="example-select"
                  aria-label="Example page"
                  value={selectedPresetId}
                  onChange={(event) => {
                    const preset = PRESETS.find((candidate) => candidate.id === event.target.value);
                    if (preset) loadPreset(preset);
                  }}
                >
                  {(["Starter", "Complex"] as const).map((group) => (
                    <optgroup key={group} label={group}>
                      {PRESETS.filter((preset) => preset.group === group).map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
            <p className="preset-description">{selectedPreset.description}</p>
            <div className="fields">
              <div className="field">
                <span className="field-label">Version</span>
                <div className="fixed-value">
                  <code>{EXTENSION_VERSION}</code>
                  <span className="badge">Fixed</span>
                </div>
                <span className="field-hint">
                  Chosen by this composer; the extension version is not editable.
                </span>
              </div>
              <Field label="Data source URI template" hint="HTTPS only; {category} and {commitment} are context variables.">
                <input
                  aria-label="Data source URI template"
                  className="mono"
                  value={input.dataSource}
                  onChange={(event) => update({ dataSource: event.target.value })}
                  spellCheck={false}
                />
              </Field>
              <div className="two-up">
                <Field label="Category">
                  <input
                    aria-label="Category"
                    className="mono"
                    value={input.category}
                    onChange={(event) => update({ category: event.target.value })}
                    spellCheck={false}
                  />
                </Field>
                <Field label="Commitment" hint="Optional; required by NFT type pages.">
                  <input
                    aria-label="Commitment"
                    className="mono"
                    value={input.commitment}
                    onChange={(event) => update({ commitment: event.target.value })}
                    spellCheck={false}
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>JSON Schema</h2>
              <button type="button" className="ghost" onClick={formatSchema}>
                Format
              </button>
            </div>
            <textarea
              className="code tall"
              value={input.dataTypes}
              onChange={(event) => update({ dataTypes: event.target.value })}
              spellCheck={false}
              aria-label="dataTypes JSON Schema"
            />
            {schemaNotice ? <p className="notice-bad">{schemaNotice}</p> : null}
            <p className="note">
              Stored as the <code>dataTypes</code> string; external <code>$ref</code> values are
              rejected.
            </p>
          </div>

          <div className="card">
            <h2>Markup</h2>
            <textarea
              className="code tall"
              value={input.markUp}
              onChange={(event) => update({ markUp: event.target.value })}
              spellCheck={false}
              aria-label="markUp CommonMark template"
            />
            <p className="note">
              CommonMark 0.31.2. Raw HTML is rejected; variable values are interpolated as literal
              text.
            </p>
          </div>

          <div className="card">
            <h2>Sample response</h2>
            <textarea
              className="code"
              value={input.sampleData}
              onChange={(event) => update({ sampleData: event.target.value })}
              spellCheck={false}
              aria-label="Sample data source response"
            />
            <p className="note">
              Authored data used for validation and preview. The browser never fetches the data
              source.
            </p>
          </div>
        </section>

        <section className="column" aria-label="Validation and preview">
          <div className="card">
            <div className="card-head">
              <h2>Validation</h2>
              <span className={failing === 0 ? "badge badge-good" : "badge badge-bad"}>
                {failing === 0 ? "All checks pass" : `${failing} failing`}
              </span>
            </div>
            <ol className="checks" aria-live="polite">
              {analysis.checks.map((check) => (
                <CheckRow key={check.key} check={check} />
              ))}
            </ol>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Preview</h2>
              <span className="badge">Sample data</span>
            </div>
            {analysis.resolvedDataSource ? (
              <p className={analysis.destinationAllowed ? "resolved" : "resolved resolved-bad"}>
                <span>Resolved source</span>
                {analysis.destinationAllowed ? (
                  <a href={analysis.resolvedDataSource} target="_blank" rel="noreferrer">
                    {analysis.resolvedDataSource}
                  </a>
                ) : (
                  <code>{analysis.resolvedDataSource}</code>
                )}
              </p>
            ) : null}
            {analysis.html !== null ? (
              // The reference renderer rejects raw HTML and escapes every interpolated value.
              <div className="preview-surface" dangerouslySetInnerHTML={{ __html: analysis.html }} />
            ) : (
              <p className="empty">The page renders once the template and sample response pass.</p>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h2>BCMR snippet</h2>
              <button type="button" className="ghost" onClick={copySnippet}>
                {copyLabel}
              </button>
            </div>
            <pre className="snippet">{analysis.extensionSnippet}</pre>
            <p className="note">
              Place this inside an identity snapshot or NFT type <code>extensions</code> object,
              then sign the registry.
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>
          Reference implementation checks · 64 KiB schema and template · 256 KiB response · 10 s
          fetch timeout
        </span>
        <span>
          Preview only. Live retrieval, consent, caching, and rendering belong to the consuming
          wallet.
        </span>
      </footer>
    </div>
  );
}
