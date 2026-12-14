import { fail } from "./errors.js";

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | JsonObject;

export interface JsonObject {
  [key: string]: JsonValue;
}

export interface ParseJsonOptions {
  /** Maximum nesting depth of objects and arrays (RFC 8259 §9 has no limit). */
  maxDepth: number;
}

const NUMBER = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;

/**
 * Strict RFC 8259 parser.
 *
 * `JSON.parse` is unsuitable for untrusted token page data because it silently
 * keeps the last of two duplicate member names, which the specification
 * requires consumers to reject (§7.5.3, test 15.19). Objects are created with a
 * null prototype so `__proto__` and friends remain ordinary own properties.
 */
export function parseJsonStrict(text: string, options: ParseJsonOptions): JsonValue {
  let index = 0;
  let depth = 0;

  const error = (message: string): never =>
    fail("JSON_INVALID", `${message} at offset ${index}`);

  const skipWhitespace = (): void => {
    while (index < text.length) {
      const ch = text.charCodeAt(index);
      if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d) index += 1;
      else break;
    }
  };

  const parseString = (): string => {
    // Caller guarantees text[index] === '"'.
    index += 1;
    let out = "";
    let chunkStart = index;
    while (index < text.length) {
      const ch = text.charCodeAt(index);
      if (ch === 0x22) {
        out += text.slice(chunkStart, index);
        index += 1;
        return out;
      }
      if (ch < 0x20) error("unescaped control character in string");
      if (ch !== 0x5c) {
        index += 1;
        continue;
      }
      out += text.slice(chunkStart, index);
      index += 1;
      const escape = text[index];
      if (escape === undefined) error("unterminated escape sequence");
      switch (escape) {
        case '"':
          out += '"';
          break;
        case "\\":
          out += "\\";
          break;
        case "/":
          out += "/";
          break;
        case "b":
          out += "\b";
          break;
        case "f":
          out += "\f";
          break;
        case "n":
          out += "\n";
          break;
        case "r":
          out += "\r";
          break;
        case "t":
          out += "\t";
          break;
        case "u": {
          const hex = text.slice(index + 1, index + 5);
          if (!/^[0-9A-Fa-f]{4}$/.test(hex)) error("invalid unicode escape");
          out += String.fromCharCode(Number.parseInt(hex, 16));
          index += 4;
          break;
        }
        default:
          error(`invalid escape sequence \\${escape}`);
      }
      index += 1;
      chunkStart = index;
    }
    return error("unterminated string");
  };

  const parseNumber = (): number => {
    NUMBER.lastIndex = index;
    const match = NUMBER.exec(text);
    if (!match) return error("invalid number");
    index = NUMBER.lastIndex;
    return Number(match[0]);
  };

  const parseValue = (): JsonValue => {
    skipWhitespace();
    const ch = text[index];
    if (ch === undefined) return error("unexpected end of input");
    switch (ch) {
      case "{":
        return parseObject();
      case "[":
        return parseArray();
      case '"':
        return parseString();
      case "t":
        if (text.startsWith("true", index)) {
          index += 4;
          return true;
        }
        return error("invalid literal");
      case "f":
        if (text.startsWith("false", index)) {
          index += 5;
          return false;
        }
        return error("invalid literal");
      case "n":
        if (text.startsWith("null", index)) {
          index += 4;
          return null;
        }
        return error("invalid literal");
      default:
        if (ch === "-" || (ch >= "0" && ch <= "9")) return parseNumber();
        return error(`unexpected character ${JSON.stringify(ch)}`);
    }
  };

  const enter = (): void => {
    depth += 1;
    if (depth > options.maxDepth) {
      fail("LIMIT_EXCEEDED", `JSON nesting exceeds ${options.maxDepth} levels`);
    }
  };

  const parseObject = (): JsonObject => {
    enter();
    index += 1;
    const object: JsonObject = Object.create(null) as JsonObject;
    const seen = new Set<string>();
    skipWhitespace();
    if (text[index] === "}") {
      index += 1;
      depth -= 1;
      return object;
    }
    for (;;) {
      skipWhitespace();
      if (text[index] !== '"') error("expected object member name");
      const key = parseString();
      if (seen.has(key)) fail("JSON_DUPLICATE_KEY", `duplicate object member ${JSON.stringify(key)}`);
      seen.add(key);
      skipWhitespace();
      if (text[index] !== ":") error("expected ':'");
      index += 1;
      object[key] = parseValue();
      skipWhitespace();
      const ch = text[index];
      if (ch === ",") {
        index += 1;
        continue;
      }
      if (ch === "}") {
        index += 1;
        depth -= 1;
        return object;
      }
      error("expected ',' or '}'");
    }
  };

  const parseArray = (): JsonValue[] => {
    enter();
    index += 1;
    const array: JsonValue[] = [];
    skipWhitespace();
    if (text[index] === "]") {
      index += 1;
      depth -= 1;
      return array;
    }
    for (;;) {
      array.push(parseValue());
      skipWhitespace();
      const ch = text[index];
      if (ch === ",") {
        index += 1;
        continue;
      }
      if (ch === "]") {
        index += 1;
        depth -= 1;
        return array;
      }
      error("expected ',' or ']'");
    }
  };

  const value = parseValue();
  skipWhitespace();
  if (index !== text.length) error("trailing content");
  return value;
}
