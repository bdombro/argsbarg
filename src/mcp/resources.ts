/*
Builds the immutable catalog of explicitly declared MCP guides.
Both native reads and the tool fallback use exact registrations.
*/

/** A text guide published at an app-chosen MCP resource URI. */
export interface McpResource {
  /** Exact URI clients use to read this guide. */
  readonly uri: string;
  /** Short name shown in the resource catalog. */
  readonly name: string;
  /** Optional explanation of when to read the guide. */
  readonly description?: string;
  /** Optional media type, such as text/markdown. */
  readonly mimeType?: string;
  /** Complete guide text, supplied by the app. */
  readonly text: string;
}

/** A startup snapshot shared by both resource access paths. */
export interface McpResources {
  /** Lists resource metadata without materializing guide bodies on the wire. */
  list(): readonly Omit<McpResource, "text">[];
  /** Finds an explicitly registered guide by exact URI. */
  lookup(uri: string): McpResource | undefined;
}

/** Copies and validates app-supplied resources without reading from the URI. */
export function createMcpResources(
  /** Static guide declarations supplied by the app. */
  entries: readonly McpResource[],
): McpResources {
  const byUri = new Map<string, McpResource>();
  const metadata: Omit<McpResource, "text">[] = [];
  for (const entry of entries) {
    if (
      typeof entry?.uri !== "string" ||
      typeof entry.name !== "string" || entry.name.length === 0 ||
      typeof entry.text !== "string" ||
      (entry.description !== undefined && typeof entry.description !== "string") ||
      (entry.mimeType !== undefined && typeof entry.mimeType !== "string")
    ) {
      throw new TypeError("MCP resources require a URI, name, and text");
    }
    new URL(entry.uri);
    if (byUri.has(entry.uri)) throw new TypeError(`Duplicate MCP resource URI: ${entry.uri}`);
    const { uri, name, text, description, mimeType } = entry;
    const info = Object.freeze({
      uri,
      name,
      ...(description === undefined ? {} : { description }),
      ...(mimeType === undefined ? {} : { mimeType }),
    });
    metadata.push(info);
    byUri.set(uri, Object.freeze({ ...info, text }));
  }
  const listing = Object.freeze(metadata);
  return Object.freeze({
    /** Returns the metadata snapshot in declaration order. */
    list: () => listing,
    /** Reads one guide from the exact URI map. */
    lookup: (uri: string) => byUri.get(uri),
  });
}
