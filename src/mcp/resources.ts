/*
Builds an immutable startup catalog of MCP text resources.
Both native reads and the tool fallback resolve exact addresses before path templates.
*/

import type { Resource, ResourceTemplateType } from "#mcp-server";
import type { InvocationBase } from "../core/invocation.ts";

/** A text resource published at an exact URI or a URI with named path segments. */
export interface McpResource<Locals extends object = object> {
  /** Exact URI or path pattern containing whole segments such as `:projectId`. */
  readonly uri: string;
  /** Short name shown in the resource catalog. */
  readonly name: string;
  /** Optional explanation of when to read the resource. */
  readonly description?: string;
  /** Optional media type, such as text/markdown. */
  readonly mimeType?: string;
  /** Loads the complete text each time an authorized client reads the resource. */
  readonly read: (context: McpResourceReadContext<Locals>) => Promise<string>;
}

/** Request context supplied to the reader after the MCP surface guard runs. */
export type McpResourceReadContext<Locals extends object = object> = InvocationBase<Locals> & {
  /** Exact concrete URI supplied by this client. */
  readonly uri: string;
  /** Decoded path parameter values, empty for an exact resource. */
  readonly params: Readonly<Record<string, string>>;
};

/** Discovery fields supplied by an exact resource declaration. */
type McpResourceView = Readonly<Pick<Resource, "uri" | "name" | "description" | "mimeType">>;

/** Discovery fields supplied by a parameterized resource declaration. */
type McpResourceTemplateView = Readonly<Pick<ResourceTemplateType, "uriTemplate" | "name" | "description" | "mimeType">>;

/** An app reader with the metadata needed to wrap its result. */
type McpResourceReader<Locals extends object> = Pick<McpResource<Locals>, "mimeType" | "read">;

/** A registered reader resolved for one concrete resource URI. */
interface McpResourceMatch<Locals extends object> extends McpResourceReader<Locals> {
  /** Exact URI that matched the registration. */
  readonly uri: string;
  /** Decoded values of any named path segments. */
  readonly params: McpResourceReadContext<Locals>["params"];
}

/** A literal path segment or a segment that captures one value. */
type ResourcePathSegment = string | {
  /** Name under which the decoded value is passed to the reader. */
  readonly param: string;
};

/** Raw address components used without URL normalization. */
interface ResourceAddress {
  /** Scheme and optional authority, including any port. */
  readonly prefix: string;
  /** Path segments split on literal slashes. */
  readonly path: readonly string[];
  /** Literal query and fragment, with their delimiters. */
  readonly suffix: string;
}

/** A validated resource pattern and the reader selected when it matches. */
interface CompiledResourceTemplate<Locals extends object> extends McpResourceReader<Locals> {
  /** Scheme and optional authority, including any port. */
  readonly prefix: string;
  /** Literal path segments and named captures in their declared order. */
  readonly path: readonly ResourcePathSegment[];
  /** Literal query and fragment, with their delimiters. */
  readonly suffix: string;
}

/** A startup snapshot shared by both resource access paths. */
export interface McpResources<Locals extends object = object> {
  /** Lists exact resource metadata in declaration order. */
  list(): readonly McpResourceView[];
  /** Lists standard URI templates in declaration order. */
  listTemplates(): readonly McpResourceTemplateView[];
  /** Resolves a concrete URI without loading its text. */
  lookup(
    /** Exact address supplied by the client. */
    uri: string,
  ): McpResourceMatch<Locals> | undefined;
}

/** Copies and validates app-supplied resources without invoking app readers. */
export function createMcpResources<Locals extends object = object>(
  /** Exact and parameterized resource declarations supplied by the app. */
  entries: readonly McpResource<Locals>[],
): McpResources<Locals> {
  const byUri = new Map<string, McpResourceReader<Locals>>();
  const resources: McpResourceView[] = [];
  const templates: McpResourceTemplateView[] = [];
  const routes: CompiledResourceTemplate<Locals>[] = [];
  const declaredUris = new Set<string>();
  const routeShapes = new Set<string>();
  for (const entry of entries) {
    if (
      typeof entry?.uri !== "string" ||
      typeof entry.name !== "string" || entry.name.length === 0 ||
      typeof entry.read !== "function" || "text" in entry ||
      (entry.description !== undefined && typeof entry.description !== "string") ||
      (entry.mimeType !== undefined && typeof entry.mimeType !== "string")
    ) {
      throw new TypeError("MCP resources require a URI, name, and async read callback. Replace text with read.");
    }
    new URL(entry.uri);
    if (declaredUris.has(entry.uri)) throw new TypeError(`Duplicate MCP resource URI: ${entry.uri}`);
    declaredUris.add(entry.uri);
    const { uri, name, read, description, mimeType } = entry;
    const media = mimeType === undefined ? {} : { mimeType };
    const info = { name, ...(description === undefined ? {} : { description }), ...media };
    const address = splitResourceAddress(uri);
    if (address === undefined || !address.path.some((segment) => segment.startsWith(":"))) {
      resources.push(Object.freeze({ uri, ...info }));
      byUri.set(uri, { read, ...media });
      continue;
    }

    if (/[{}\s\\]/u.test(uri)) throw new TypeError(`Invalid MCP resource template URI: ${uri}`);
    const names = new Set<string>();
    const path = address.path.map((segment): ResourcePathSegment => {
      if (!segment.startsWith(":")) return segment;
      const param = segment.slice(1);
      if (!/^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)*$/u.test(param) || names.has(param)) {
        throw new TypeError(`Invalid or repeated MCP resource path parameter ${JSON.stringify(segment)}: ${uri}`);
      }
      names.add(param);
      return { param };
    });
    const { prefix, suffix } = address;
    const routeShape = `${prefix}${path.map((segment) => typeof segment === "string" ? segment : "{}").join("/")}${suffix}`;
    if (routeShapes.has(routeShape)) throw new TypeError(`Duplicate MCP resource template path: ${uri}`);
    routeShapes.add(routeShape);
    const uriTemplate = `${prefix}${path.map((segment) => typeof segment === "string" ? segment : `{${segment.param}}`).join("/")}${suffix}`;
    templates.push(Object.freeze({ uriTemplate, ...info }));
    routes.push({ prefix, path, suffix, read, ...media });
  }
  Object.freeze(resources);
  Object.freeze(templates);
  return Object.freeze({
    /** Returns the exact resource metadata snapshot. */
    list: () => resources,
    /** Returns the URI template metadata snapshot. */
    listTemplates: () => templates,
    /** Prefers exact resources, then checks templates in declaration order. */
    lookup: (uri: string) => {
      const exact = byUri.get(uri);
      if (exact !== undefined) return { ...exact, uri, params: Object.freeze({}) };
      if (routes.length === 0 || /[\s\\]/u.test(uri)) return undefined;
      const address = splitResourceAddress(uri);
      if (address === undefined) return undefined;
      for (const route of routes) {
        if (route.prefix !== address.prefix || route.suffix !== address.suffix) continue;
        const params = matchResourcePath(route.path, address.path);
        if (params !== undefined) {
          return { uri, params, mimeType: route.mimeType, read: route.read };
        }
      }
      return undefined;
    },
  });
}

/** Splits the original URI so matching keeps authority and suffix separate from path parameters. */
function splitResourceAddress(
  /** URI as it was declared or sent on the wire. */
  uri: string,
): ResourceAddress | undefined {
  const parts = /^([a-zA-Z][a-zA-Z0-9+.-]*:(?:\/\/[^/?#]*)?)([^?#]*)([?#][\s\S]*)?$/u.exec(uri);
  if (parts === null) return undefined;
  return { prefix: parts[1], path: parts[2].split("/"), suffix: parts[3] ?? "" };
}

/** Matches complete path segments and decodes each captured value exactly once. */
function matchResourcePath(
  /** Declared literal segments and parameters. */
  pattern: readonly ResourcePathSegment[],
  /** URI path split before any percent decoding. */
  path: readonly string[],
): Readonly<Record<string, string>> | undefined {
  if (pattern.length !== path.length) return undefined;
  const params: Record<string, string> = Object.create(null);
  for (const [index, segment] of pattern.entries()) {
    const value = path[index];
    if (typeof segment === "string") {
      if (segment !== value) return undefined;
      continue;
    }
    if (value.length === 0) return undefined;
    try {
      params[segment.param] = decodeURIComponent(value);
    } catch {
      return undefined;
    }
  }
  return Object.freeze(params);
}
