import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import { TpeError, fail } from "./errors.js";
import { parseJsonStrict, type JsonValue } from "./json.js";
import { byteLength, type Limits } from "./limits.js";

export const JSON_SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema";

export interface CompiledDataSchema {
  validate(data: JsonValue): boolean;
  /** Short, consumer-safe description of the first validation failure. */
  error(): string | null;
}

/**
 * Decodes and compiles the `dataTypes` property (§7.6).
 *
 * The schema is parsed with the strict JSON parser (depth bounded), checked for
 * externally resolvable references, and compiled with JSON Schema Draft
 * 2020-12. Nothing in this step may cause network access.
 */
export function compileDataSchema(dataTypes: string, limits: Limits): CompiledDataSchema {
  if (byteLength(dataTypes) > limits.jsonSchema) {
    fail("LIMIT_EXCEEDED", `schema exceeds ${limits.jsonSchema} bytes`);
  }

  let schema: JsonValue;
  try {
    schema = parseJsonStrict(dataTypes, { maxDepth: limits.jsonDepth });
  } catch (error) {
    if (error instanceof TpeError) throw error;
    fail("SCHEMA_INVALID", "dataTypes is not valid JSON");
  }

  if (typeof schema !== "object" || schema === null || Array.isArray(schema)) {
    fail("SCHEMA_INVALID", "schema root must be an object");
  }
  if (schema["type"] !== "object") {
    fail("SCHEMA_INVALID", 'schema root must specify "type": "object"');
  }
  const declaredDialect = schema["$schema"];
  if (declaredDialect !== undefined && declaredDialect !== JSON_SCHEMA_DIALECT) {
    fail("SCHEMA_INVALID", `unsupported $schema ${JSON.stringify(declaredDialect)}`);
  }
  assertNoRemoteReferences(schema);

  const ajv = new Ajv2020({
    strict: false,
    allErrors: false,
    validateFormats: false,
    allowUnionTypes: true,
    logger: false,
  });

  let validate: ValidateFunction;
  try {
    validate = ajv.compile(schema);
  } catch (error) {
    fail("SCHEMA_INVALID", error instanceof Error ? error.message : "schema does not compile");
  }

  return {
    validate: (data) => validate(data),
    error: () => {
      const first = validate.errors?.[0];
      if (!first) return null;
      return `${first.instancePath || "/"} ${first.message ?? "failed validation"}`.trim();
    },
  };
}

/**
 * §7.6.5: consumers MAY resolve fragments inside the supplied document and MUST
 * NOT retrieve remote schemas. `$ref`/`$dynamicRef` values that are not local
 * JSON pointers are rejected before compilation, so no validator can fetch them.
 */
function assertNoRemoteReferences(schema: JsonValue): void {
  const stack: JsonValue[] = [schema];
  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      stack.push(...value);
      continue;
    }
    if (typeof value !== "object" || value === null) continue;
    for (const keyword of ["$ref", "$dynamicRef"] as const) {
      const reference = value[keyword];
      if (reference === undefined) continue;
      if (typeof reference !== "string" || !reference.startsWith("#")) {
        fail("SCHEMA_REMOTE_REF", `${keyword} ${JSON.stringify(reference)} is not a local reference`);
      }
    }
    stack.push(...Object.values(value));
  }
}
