import { Parser, type Node } from "commonmark";
import { fail } from "./errors.js";
import type { JsonObject, JsonValue } from "./json.js";
import { byteLength, type Limits } from "./limits.js";

export const VARIABLE_REFERENCE =
  /\{\{([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*)*)\}\}/g;

export interface ParsedTemplate {
  readonly root: Node;
  /** Property paths referenced by the template, in document order. */
  readonly references: readonly string[];
}

/**
 * Parses `markUp` as CommonMark (§7.7) and rejects content that the extension
 * prohibits. Interpolation is performed later, only on eligible text nodes.
 */
export function parseMarkup(markUp: string, limits: Limits): ParsedTemplate {
  if (byteLength(markUp) > limits.markUp) {
    fail("LIMIT_EXCEEDED", `markUp exceeds ${limits.markUp} bytes`);
  }

  const root = new Parser().parse(markUp);
  const references: string[] = [];
  let count = 0;

  for (let node: Node | null = root; node; node = nextNode(node)) {
    switch (node.type) {
      case "html_block":
      case "html_inline":
        fail("TEMPLATE_RAW_HTML", "raw HTML is not permitted in token page markup");
        break;
      case "custom_block":
      case "custom_inline":
        fail("TEMPLATE_INVALID", `unsupported node type ${node.type}`);
        break;
      case "text": {
        const literal = node.literal ?? "";
        for (const match of literal.matchAll(VARIABLE_REFERENCE)) {
          count += 1;
          if (count > limits.variableReferences) {
            fail("LIMIT_EXCEEDED", `template exceeds ${limits.variableReferences} variable references`);
          }
          if (match[1] !== undefined) references.push(match[1]);
        }
        break;
      }
      default:
        break;
    }
  }

  return { root, references };
}

/** Pre-order traversal that visits every node exactly once. */
function nextNode(node: Node): Node | null {
  if (node.firstChild) return node.firstChild;
  for (let current: Node | null = node; current; current = current.parent) {
    if (current.next) return current.next;
    if (!current.parent) return null;
  }
  return null;
}

/**
 * Renders a parsed template to HTML.
 *
 * Interpolated values are escaped and inserted as text only, after parsing, so
 * they can never become markup, links, code, or HTML (§7.7.6).
 */
export function renderMarkup(
  template: ParsedTemplate,
  data: JsonValue,
  limits: Limits,
): string {
  const renderer = new Renderer(data, limits);
  renderer.renderChildren(template.root);
  const html = renderer.output();
  if (byteLength(html) > limits.renderedText) {
    fail("LIMIT_EXCEEDED", `rendered page exceeds ${limits.renderedText} bytes`);
  }
  return html;
}

class Renderer {
  private readonly chunks: string[] = [];
  private remaining: number;

  constructor(
    private readonly data: JsonValue,
    limits: Limits,
  ) {
    this.remaining = limits.renderedText;
  }

  output(): string {
    return this.chunks.join("");
  }

  private push(chunk: string): void {
    // UTF-8 bytes are never fewer than UTF-16 code units; exact accounting
    // happens for interpolated values and at the end of rendering.
    this.remaining -= chunk.length;
    if (this.remaining < 0) {
      fail("LIMIT_EXCEEDED", "rendered page exceeds its size limit");
    }
    this.chunks.push(chunk);
  }

  renderChildren(node: Node): void {
    for (let child = node.firstChild; child; child = child.next) this.render(child);
  }

  private render(node: Node): void {
    switch (node.type) {
      case "document":
        this.renderChildren(node);
        return;
      case "paragraph":
        this.push("<p>");
        this.renderChildren(node);
        this.push("</p>\n");
        return;
      case "heading": {
        const level = Math.min(Math.max(node.level, 1), 6);
        this.push(`<h${level}>`);
        this.renderChildren(node);
        this.push(`</h${level}>\n`);
        return;
      }
      case "text":
        this.push(this.interpolate(node.literal ?? ""));
        return;
      case "softbreak":
        this.push("\n");
        return;
      case "linebreak":
        this.push("<br />\n");
        return;
      case "emph":
        this.push("<em>");
        this.renderChildren(node);
        this.push("</em>");
        return;
      case "strong":
        this.push("<strong>");
        this.renderChildren(node);
        this.push("</strong>");
        return;
      case "code":
        this.push(`<code>${escapeHtml(node.literal ?? "")}</code>`);
        return;
      case "code_block":
        this.push(`<pre><code>${escapeHtml(node.literal ?? "")}</code></pre>\n`);
        return;
      case "block_quote":
        this.push("<blockquote>\n");
        this.renderChildren(node);
        this.push("</blockquote>\n");
        return;
      case "list": {
        const ordered = node.listType === "ordered";
        const start = node.listStart;
        const open = ordered && start !== 1 ? `<ol start="${start}">` : ordered ? "<ol>" : "<ul>";
        this.push(`${open}\n`);
        this.renderChildren(node);
        this.push(ordered ? "</ol>\n" : "</ul>\n");
        return;
      }
      case "item":
        this.push("<li>");
        this.renderChildren(node);
        this.push("</li>\n");
        return;
      case "thematic_break":
        this.push("<hr />\n");
        return;
      case "link": {
        const destination = node.destination ?? "";
        if (isHttpsUrl(destination)) {
          this.push(`<a href="${escapeHtml(destination)}" rel="noopener noreferrer nofollow">`);
          this.renderChildren(node);
          this.push("</a>");
        } else {
          // §7.7.7: non-HTTPS destinations MUST NOT be activated.
          this.renderChildren(node);
        }
        return;
      }
      case "image":
        // §7.7.8: remote images are not retrieved; alternative text is shown.
        this.renderChildren(node);
        return;
      case "html_block":
      case "html_inline":
        fail("TEMPLATE_RAW_HTML", "raw HTML is not permitted in token page markup");
        return;
      default:
        fail("TEMPLATE_INVALID", `unsupported node type ${node.type}`);
    }
  }

  private interpolate(literal: string): string {
    let result = "";
    let cursor = 0;
    for (const match of literal.matchAll(VARIABLE_REFERENCE)) {
      const index = match.index ?? 0;
      result += escapeHtml(literal.slice(cursor, index));
      result += this.renderReference(match[1] ?? "");
      cursor = index + match[0].length;
    }
    result += escapeHtml(literal.slice(cursor));
    return result;
  }

  private renderReference(path: string): string {
    const value = resolvePath(this.data, path);
    if (value === undefined) return "—";
    if (value === null) return "—";
    if (typeof value === "object") {
      fail("INTERPOLATION_INVALID", `${path} resolves to an object or array`);
    }
    if (typeof value === "string") return escapeHtml(value);
    if (typeof value === "number") return String(value);
    return value ? "true" : "false";
  }
}

/** Resolves an own, explicitly present property path; `undefined` means absent. */
export function resolvePath(data: JsonValue, path: string): JsonValue | undefined {
  let current: JsonValue = data;
  for (const segment of path.split(".")) {
    if (typeof current !== "object" || current === null || Array.isArray(current)) {
      return undefined;
    }
    const object = current as JsonObject;
    if (!Object.prototype.hasOwnProperty.call(object, segment)) return undefined;
    current = object[segment] as JsonValue;
  }
  return current;
}

function isHttpsUrl(destination: string): boolean {
  try {
    return new URL(destination).protocol === "https:";
  } catch {
    return false;
  }
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}
