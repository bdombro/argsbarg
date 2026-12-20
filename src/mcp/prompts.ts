/*
Builds typed MCP prompt declarations and compiles the startup prompt catalog.
Prompt retrieval uses the same invocation context and surface guard as MCP tools.
*/

import type { GetPromptResult } from "#mcp-server";
import type { z } from "zod";
import type {
  CompiledGuard,
  Guard,
  InvocationBase,
  InvocationContext,
  InvocationOutcome,
  MaybePromise,
} from "../core/invocation.ts";
import { toJsonSchema } from "../core/zod-schema.ts";
import { compileGuardPlan, invokeBound } from "../runtime/invoke.ts";
import { markMcpHandlerStarted } from "./progress.ts";

/** MCP prompt messages and optional response description returned to the client. */
export type McpPromptResult = GetPromptResult;

/** App-authored prompt metadata, input schema, and handler. */
export interface McpPromptSpec<Seed extends object, InputSchema extends z.ZodType> {
  /** Exact name a client sends to `prompts/get`. */
  readonly name: string;
  /** Optional display title for clients that show a prompt picker. */
  readonly title?: string;
  /** Optional description of when to select this prompt. */
  readonly description?: string;
  /** Zod schema for the named MCP arguments supplied by the client. */
  readonly inputSchema: InputSchema;
  /** Builds messages with parsed inputs and fresh invocation locals. */
  handler(
    /** Parsed inputs and request context, after the MCP surface guard runs. */
    context: InvocationContext<z.output<InputSchema>, Seed>,
  ): MaybePromise<McpPromptResult>;
}

/** Runs a selected prompt with its authored Zod inputs and compiled guard. */
type McpPromptInvocation<Seed extends object> = (
  /** Raw MCP arguments before schema defaults and transforms. */
  rawInputs: unknown,
  /** Request-owned source, cancellation, and locals. */
  base: InvocationBase<Seed>,
) => Promise<InvocationOutcome<McpPromptResult>>;

/** Heterogeneous prompt declaration returned by the public builder. */
export interface McpPromptRegistration<Seed extends object = object> {
  /** Exact name returned by `prompts/list`. */
  readonly name: string;
  /** Optional client-facing title. */
  readonly title?: string;
  /** Optional client-facing description. */
  readonly description?: string;
  /** JSON Schema used by the SDK to describe named prompt arguments. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** Compiles the app's MCP surface guard for this declaration. */
  bind(
    /** Surface guard supplied when the app assembles the MCP catalog. */
    guard: Guard<unknown, Seed, object> | undefined,
  ): McpPromptInvocation<Seed>;
}

/** Prompt snapshot shared by both managed MCP transports. */
export type McpPrompts<Seed extends object> = readonly McpRegisteredPrompt<Seed>[];

/** One native prompt registered with startup-only access policy. */
type McpRegisteredPrompt<Seed extends object> = Omit<McpPromptRegistration<Seed>, "bind"> & {
  /** SDK key, which may be an alias when the exact name collides with an inherited property. */
  readonly sdkName: string;
  /** Runs the prompt through the compiled guard and app invocation hooks. */
  readonly invoke: McpPromptInvocation<Seed>;
};

/** App-owned guard and hook configuration applied at startup. */
interface McpPromptCatalogOptions<Seed extends object> {
  /** MCP surface guard used for each prompt retrieval. */
  readonly guard?: Guard<unknown, Seed, object>;
  /** Runs the app's standard invocation hooks around one prompt. */
  readonly decorateInvoke?: (
    /** Selected public prompt name. */
    name: string,
    /** Compiled prompt invocation. */
    invoke: McpPromptInvocation<Seed>,
    /** MCP arguments in their original wire form. */
    rawInputs: unknown,
    /** Source, signal, and locals for this request. */
    base: InvocationBase<Seed>,
  ) => Promise<InvocationOutcome<McpPromptResult>>;
}

/** Builds one prompt while inferring handler inputs from its Zod schema. */
export function prompt<Seed extends object = object>(): <const InputSchema extends z.ZodType>(
  /** App's prompt declaration. */
  spec: McpPromptSpec<Seed, InputSchema>,
) => McpPromptRegistration<Seed> {
  /** Keeps the concrete schema and handler together at the heterogeneous catalog boundary. */
  function build<const InputSchema extends z.ZodType>(
    /** Declaration supplying the input and message types. */
    spec: McpPromptSpec<Seed, InputSchema>,
  ): McpPromptRegistration<Seed> {
    const { name, title, description, inputSchema, handler } = spec;
    const wire = toJsonSchema(inputSchema, "input");
    if (wire.type !== "object") throw new TypeError("MCP prompt inputSchema must describe an object");
    return Object.freeze<McpPromptRegistration<Seed>>({
      name,
      title,
      description,
      inputSchema: wire,
      /** Compiles the app's guard and captures output from the authored invocation. */
      bind: (guard) => {
        const declaration = {
          inputSchema,
          guardPlan: compileGuardPlan<z.output<InputSchema>, Seed>()({ surface: guard }) as CompiledGuard<
            z.output<InputSchema>, Seed, Seed
          >,
          /** Arms the progress reporter when guard evaluation permits the handler. */
          handler: (context: InvocationContext<z.output<InputSchema>, Seed>) => {
            markMcpHandlerStarted(context.locals);
            return handler(context);
          },
        };
        return (rawInputs, base) => invokeBound({ declaration, rawInputs, base, forbidChdir: true });
      },
    });
  }
  return build;
}

/** Snapshots and compiles the prompts once for the lifetime of the app. */
export function createMcpPrompts<Seed extends object>(
  /** Explicit declarations from the app's MCP configuration. */
  entries: readonly McpPromptRegistration<Seed>[],
  /** Optional surface guard and invocation hooks. */
  { guard, decorateInvoke }: McpPromptCatalogOptions<Seed> = {},
): McpPrompts<Seed> {
  const names = new Set<string>();
  for (const { name } of entries) {
    if (typeof name !== "string" || name.length === 0) throw new TypeError("MCP prompt name must not be empty");
    if (names.has(name)) throw new TypeError(`Duplicate MCP prompt name: ${name}`);
    names.add(name);
  }
  return Object.freeze(entries.map((entry) => {
    const { name, title, description, inputSchema } = entry;
    let sdkName = name;
    // SDK 2.6.0 stores registered prompts in an ordinary object.
    if (Object.hasOwn(Object.prototype, name)) {
      sdkName = `argsbarg.${name}`;
      while (names.has(sdkName)) sdkName = `argsbarg.${sdkName}`;
      names.add(sdkName);
    }
    const invoke = entry.bind(guard);
    return Object.freeze<McpRegisteredPrompt<Seed>>({
      name,
      sdkName,
      title,
      description,
      inputSchema: Object.freeze(structuredClone(inputSchema)),
      /** Applies the app invocation lifecycle to the one bound prompt call. */
      invoke: (rawInputs, base) => decorateInvoke === undefined
        ? invoke(rawInputs, base)
        : decorateInvoke(name, invoke, rawInputs, base),
    });
  }));
}
