/*
Immutable MCP tool catalog shared by discovery and dispatch.
It owns wire-schema copies, deterministic ordering, and exact name lookup.
*/

import type { CallToolResult } from "#mcp-server";
import { types } from "node:util";
import { z } from "zod";
import { AppError } from "../core/errors.ts";
import type {
  BoundDeclaration,
  CompiledGuard,
  Guard,
  InvocationBase,
  InvocationContext,
  InvocationOutcome,
  MaybePromise,
  OperationGuard,
} from "../core/invocation.ts";
import { toJsonSchema } from "../core/zod-schema.ts";
import { compileGuardPlan, composeGuardPlanSurface, invokeBound } from "../runtime/invoke.ts";
import { markMcpHandlerStarted } from "./progress.ts";
import type { McpResources } from "./resources.ts";
import {
  type McpTaskAccess,
  type McpTaskReference,
  type McpToolInvocationContext,
  unavailableMcpTaskAccess,
} from "./tasks.ts";

export { MCP_HANDLER_STARTED } from "./progress.ts";

/** Native content and structured output returned by a tool in MCP result mode. */
export type McpToolResult = CallToolResult;

/** Name reserved for the reader when the app registers resources. */
export const MCP_RESOURCE_READ = "mcp_resource_read";

/** One explicitly registered MCP tool and its native bound declaration. */
export interface McpToolEntry<
  InputSchema extends z.ZodType = z.ZodType,
  Result = unknown,
  Locals extends object = object,
  Seed extends object = Locals,
> {
  /** Unique wire name accepted by `tools/call`. */
  readonly name: string;
  /** Human-readable tool description emitted by `tools/list`. */
  readonly description: string;
  /** Object-rooted JSON Schema emitted for tool arguments. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** Optional object-rooted JSON Schema emitted for structured output. */
  readonly outputSchema?: Readonly<Record<string, unknown>>;
  /** Authored schema used to validate ordinary or rich structured output. */
  readonly authoredOutputSchema?: z.ZodType;
  /** Optional advisory MCP tool annotations. */
  readonly annotations?: Readonly<Record<string, unknown>>;
  /** Whether callers must put the authored input under the `input` object-root marker. */
  readonly inputWrapped?: boolean;
  /** Whether successful structured output is placed under the `result` marker. */
  readonly outputWrapped?: boolean;
  /** Explicit MCP content mode for tools that return native content. */
  readonly resultMode?: "mcp";
  /** Authored structured-content schema for a native result. */
  readonly richOutputSchema?: z.ZodType;
  /** Native declaration consumed exactly once by the invocation dispatcher. */
  readonly declaration: BoundDeclaration<
    InputSchema,
    Result | McpTaskReference,
    Locals,
    Seed,
    (context: InvocationContext<z.output<InputSchema>, Locals>) => MaybePromise<Result | McpTaskReference>
  >;
}

/** Common wire and declaration shape accepted from heterogeneous generic entries. */
export interface McpToolRegistration<Seed extends object = object> {
  /** Unique wire name accepted by `tools/call`. */
  readonly name: string;
  /** Human-readable tool description emitted by `tools/list`. */
  readonly description: string;
  /** Object-rooted JSON Schema emitted for tool arguments. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** Optional object-rooted JSON Schema emitted for structured output. */
  readonly outputSchema?: Readonly<Record<string, unknown>>;
  /** Authored input schema used by the SDK before guard and handler execution. */
  readonly authoredInputSchema?: z.ZodType;
  /** Authored schema used to validate ordinary or rich structured output. */
  readonly authoredOutputSchema?: z.ZodType;
  /** Optional advisory MCP tool annotations. */
  readonly annotations?: Readonly<Record<string, unknown>>;
  /** Whether callers must put the authored input under the `input` object-root marker. */
  readonly inputWrapped?: boolean;
  /** Whether successful structured output is placed under the `result` marker. */
  readonly outputWrapped?: boolean;
  /** Explicit MCP content mode for tools that return native content. */
  readonly resultMode?: "mcp";
  /** Authored structured-content schema for a native result. */
  readonly richOutputSchema?: z.ZodType;
  /** Typed closure that invokes the concrete declaration without exposing it to the heterogeneous registry. */
  invoke(
    /** Authored input before parsing, also used by invocation hooks. */
    rawInputs: unknown,
    /** Source, cancellation, and locals for this request. */
    base: InvocationBase<Seed>,
    /** Capability-aware task helper exposed to the MCP handler. */
    tasks?: McpTaskAccess,
    /** Inputs already validated by the SDK. */
    parsedInputs?: { readonly value: unknown },
  ): Promise<InvocationOutcome<unknown>>;
  /** Recompiles one public tool declaration with the accepted MCP surface guard. */
  withSurfaceGuard?(guard: Guard<unknown, Seed, object> | undefined): McpToolRegistration<Seed>;
}

/** Runtime-erased registered entry retained behind the catalog boundary. */
export interface McpRegisteredTool<Seed extends object = object> {
  /** Unique wire name accepted by `tools/call`. */
  readonly name: string;
  /** Human-readable tool description emitted by `tools/list`. */
  readonly description: string;
  /** Frozen object-rooted JSON Schema for tool arguments. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** Frozen optional object-rooted JSON Schema for structured output. */
  readonly outputSchema?: Readonly<Record<string, unknown>>;
  /** Authored input schema used by the SDK before guard and handler execution. */
  readonly authoredInputSchema?: z.ZodType;
  /** Authored schema used to validate ordinary or rich structured output. */
  readonly authoredOutputSchema?: z.ZodType;
  /** Frozen optional advisory annotations. */
  readonly annotations?: Readonly<Record<string, unknown>>;
  /** Whether the dispatcher unwraps the `input` marker before invocation. */
  readonly inputWrapped: boolean;
  /** Whether the dispatcher wraps successful structured output under `result`. */
  readonly outputWrapped: boolean;
  /** Explicit MCP content mode for tools that return native content. */
  readonly resultMode?: "mcp";
  /** Authored structured-content schema for a native result. */
  readonly richOutputSchema?: z.ZodType;
  /** Typed invocation closure retaining the concrete declaration at its call site. */
  invoke(
    rawInputs: unknown,
    base: InvocationBase<Seed>,
    tasks?: McpTaskAccess,
  ): Promise<InvocationOutcome<unknown>>;
  /** Runs the underlying declaration after the SDK validates the authored input. */
  invokeUndecorated(
    rawInputs: unknown,
    base: InvocationBase<Seed>,
    tasks: McpTaskAccess,
    parsedInputs: { readonly value: unknown },
  ): Promise<InvocationOutcome<unknown>>;
  /** Wraps SDK input validation and invocation in the same runtime lifecycle as raw calls. */
  decorateInvoke?(
    invoke: () => Promise<InvocationOutcome<unknown>>,
    rawInputs: unknown,
    base: InvocationBase<Seed>,
    tasks: McpTaskAccess,
  ): Promise<InvocationOutcome<unknown>>;
}

/** Immutable wire-only tool definition returned to protocol discovery. */
export type McpToolView = Pick<McpRegisteredTool, "name" | "description" | "inputSchema" | "outputSchema" | "annotations">;

/** Fixed startup catalog used by both MCP discovery and invocation lookup. */
export class McpRegistry<Seed extends object = object> {
  /** Immutable deterministic wire listing. */
  readonly tools: readonly McpToolView[];

  /** Registered entries indexed by their exact names. */
  readonly #byName: ReadonlyMap<string, McpRegisteredTool<Seed>>;

  /** Builds one validated immutable catalog snapshot from explicitly supplied tools. */
  constructor(
    /** Explicit startup entries; order is not relied on for wire output. */
    entries: readonly McpToolRegistration<Seed>[],
    /** Optional surface guard and registry-owned invocation decoration. */
    options: McpRegistryOptions<Seed> = {},
  ) {
    const byName = new Map<string, McpRegisteredTool<Seed>>();
    const resources = options.resources;
    const decorate = options.decorateInvoke;
    const exampleUri = resources?.list()[0]?.uri ?? resources?.listTemplates()[0]?.uriTemplate;
    const registrations = exampleUri === undefined || resources === undefined
      ? entries
      : [...entries, tool<Seed>()({
          name: MCP_RESOURCE_READ,
          description: `Read an MCP resource by concrete URI. A registered URI or template is ${exampleUri}.`,
          inputSchema: z.strictObject({ uri: z.string() }),
          outputSchema: z.strictObject({ uri: z.string(), text: z.string(), mimeType: z.string().optional() }),
          annotations: { readOnlyHint: true },
          /** Loads text with the current request context after the MCP surface guard. */
          handler: async ({ inputs, mcp: _mcp, ...base }) => {
            const resource = resources.lookup(inputs.uri);
            if (resource === undefined) {
              throw new AppError("MCP resource not found", { code: "MCP_RESOURCE_NOT_FOUND" });
            }
            const { read, uri, params, mimeType } = resource;
            const pending = read({ ...base, uri, params });
            if (!types.isPromise(pending)) {
              throw new TypeError("MCP resource read must return a Promise<string>");
            }
            const text = await pending;
            if (typeof text !== "string") {
              throw new TypeError("MCP resource read must resolve to a string");
            }
            return {
              uri,
              text,
              ...(mimeType === undefined ? {} : { mimeType }),
            };
          },
        })];
    for (const original of registrations) {
      if (options.guard !== undefined && original.withSurfaceGuard === undefined) {
        throw new TypeError(
          `MCP tool ${JSON.stringify(original.name)} cannot compose the configured surface guard`,
        );
      }
      const entry = original.withSurfaceGuard?.(options.guard) ?? original;
      if (entry.name.length === 0) throw new TypeError("MCP tool name must not be empty");
      if (byName.has(entry.name)) throw new TypeError(`Duplicate MCP tool name: ${entry.name}`);
      const registered = Object.freeze<McpRegisteredTool<Seed>>({
        name: entry.name,
        description: entry.description,
        inputSchema: cloneWireValue(entry.inputSchema),
        ...(entry.outputSchema === undefined ? {} : { outputSchema: cloneWireValue(entry.outputSchema) }),
        ...(entry.authoredInputSchema === undefined ? {} : { authoredInputSchema: entry.authoredInputSchema }),
        ...(entry.authoredOutputSchema === undefined ? {} : { authoredOutputSchema: entry.authoredOutputSchema }),
        ...(entry.annotations === undefined ? {} : { annotations: cloneWireValue(entry.annotations) }),
        inputWrapped: entry.inputWrapped ?? false,
        outputWrapped: entry.outputWrapped ?? false,
        ...(entry.resultMode === undefined ? {} : { resultMode: entry.resultMode }),
        ...(entry.richOutputSchema === undefined ? {} : { richOutputSchema: entry.richOutputSchema }),
        /** Runs an invocation whose entry point supplies raw input. */
        invoke: (rawInputs: unknown, base: InvocationBase<Seed>, tasks?: McpTaskAccess) =>
          decorate === undefined
            ? entry.invoke(rawInputs, base, tasks)
            : decorate(entry.name, entry.invoke, rawInputs, base, tasks),
        /** Runs the underlying declaration using SDK-validated inputs. */
        invokeUndecorated: (rawInputs, base, tasks, parsedInputs) => entry.invoke(rawInputs, base, tasks, parsedInputs),
        ...(decorate === undefined ? {} : {
          /** Supplies the same invocation decorator before the SDK validates raw input. */
          decorateInvoke: (invoke, rawInputs, base, tasks) =>
            decorate(entry.name, invoke, rawInputs, base, tasks),
        }),
      });
      byName.set(entry.name, registered);
    }

    const sorted = [...byName.values()].sort((left, right) => compareCodePoints(left.name, right.name));
    this.#byName = new Map(sorted.map((entry) => [entry.name, entry]));
    this.tools = Object.freeze(
      sorted.map((entry) =>
        Object.freeze({
          name: entry.name,
          description: entry.description,
          inputSchema: entry.inputSchema,
          ...(entry.outputSchema === undefined ? {} : { outputSchema: entry.outputSchema }),
          ...(entry.annotations === undefined ? {} : { annotations: entry.annotations }),
        }),
      ),
    );
    Object.freeze(this);
  }

  /** Returns the exact registered tool, or `undefined` when the name is unknown. */
  lookup(
    /** Wire name supplied by `tools/call`. */
    name: string,
  ): McpRegisteredTool<Seed> | undefined {
    return this.#byName.get(name);
  }

  /** Returns a frozen snapshot suitable for `tools/list`. */
  list(): readonly McpToolView[] {
    return this.tools;
  }
}

/** Constructs a registry while preserving the generic entry call-site checks. */
export function createMcpRegistry<Seed extends object>(
  /** Explicit startup tool entries. */
  entries: readonly McpToolRegistration<Seed>[],
  /** MCP surface guard and optional runtime hook wrapper. */
  options: McpRegistryOptions<Seed> = {},
): McpRegistry<Seed> {
  return new McpRegistry<Seed>(entries, options);
}

/** Options applied once while constructing one immutable MCP registry. */
export interface McpRegistryOptions<Seed extends object> {
  /** Optional resource catalog that supplies the standard fallback tool. */
  readonly resources?: McpResources<Seed>;
  /** MCP surface guard compiled before each authored tool operation guard. */
  readonly guard?: Guard<unknown, Seed, object>;
  /** Optional package-runtime wrapper applied to the concrete registry invocation. */
  readonly decorateInvoke?: (
    /** Exact tool name selected from the registry. */
    name: string,
    /** Already compiled concrete registry invocation. */
    invoke: McpToolRegistration<Seed>["invoke"],
    /** Raw native MCP inputs. */
    rawInputs: unknown,
    /** Exact request-owned invocation base. */
    base: InvocationBase<Seed>,
    /** Capability-aware task helper exposed only to the MCP handler. */
    tasks: McpTaskAccess | undefined,
  ) => Promise<InvocationOutcome<unknown>>;
}

/** Converts one concrete bound tool into a heterogeneous registry-safe typed invocation closure. */
export function registerMcpTool<InputSchema extends z.ZodType, Result, Locals extends object, Seed extends object>(
  entry: McpToolEntry<InputSchema, Result, Locals, Seed>,
): McpToolRegistration<Seed> {
  const declaration: typeof entry.declaration = {
    ...entry.declaration,
    /** Arms progress delivery when guard work reaches the application handler. */
    handler: (context: InvocationContext<z.output<InputSchema>, Locals>) => {
      markMcpHandlerStarted(context.locals);
      return entry.declaration.handler(context);
    },
  };
  /** Binds the tool and any surface guard with a common raw or already validated invocation. */
  const register = (surfaceGuard: Guard<unknown, Seed, object> | undefined): McpToolRegistration<Seed> => {
    const surfacedDeclaration = {
      ...declaration,
      guardPlan: composeGuardPlanSurface(
        declaration.guardPlan,
        surfaceGuard as Guard<z.output<InputSchema>, Seed, object> | undefined,
      ),
    };
    return {
      name: entry.name,
      description: entry.description,
      inputSchema: entry.inputSchema,
      ...(entry.outputSchema === undefined ? {} : { outputSchema: entry.outputSchema }),
      authoredInputSchema: declaration.inputSchema,
      ...(entry.authoredOutputSchema === undefined ? {} : { authoredOutputSchema: entry.authoredOutputSchema }),
      ...(entry.annotations === undefined ? {} : { annotations: entry.annotations }),
      ...(entry.inputWrapped === undefined ? {} : { inputWrapped: entry.inputWrapped }),
      ...(entry.outputWrapped === undefined ? {} : { outputWrapped: entry.outputWrapped }),
      ...(entry.resultMode === undefined ? {} : { resultMode: entry.resultMode }),
      ...(entry.richOutputSchema === undefined ? {} : { richOutputSchema: entry.richOutputSchema }),
      /** Runs the authored declaration, parsing only when the caller supplied raw input. */
      invoke: (rawInputs, base, tasks, parsedInputs) => {
        const mcpBase = {
          ...base,
          mcp: { tasks: tasks ?? unavailableMcpTaskAccess() },
        } as InvocationBase<Seed> & {
          readonly mcp: { readonly tasks: McpTaskAccess };
        };
        return invokeBound({
          declaration: surfacedDeclaration,
          rawInputs,
          base: mcpBase,
          forbidChdir: true,
          ...(parsedInputs === undefined ? {} : { parsedInputs: parsedInputs as { value: z.output<InputSchema> } }),
        });
      },
      withSurfaceGuard: register,
    };
  };
  return register(undefined);
}

/** Author-facing MCP declaration accepted by the public tool builder. */
export type McpToolSpec<
  Seed extends object,
  InputSchema extends z.ZodType,
  Result,
  Added extends object = Record<never, never>,
> = {
  /** Exact case-sensitive wire tool name. */
  readonly name: string;
  /** Human-readable discovery description. */
  readonly description: string;
  /** Input schema parsed before the handler. */
  readonly inputSchema: InputSchema;
  /** Optional output schema emitted in discovery and used for inference. */
  readonly outputSchema?: z.ZodType<Result>;
  /** Optional advisory MCP annotations. */
  readonly annotations?: Readonly<Record<string, unknown>>;
  /** Optional tool-owned supplement, replacement, or public marker. */
  readonly guard?: McpToolBuilderGuard<z.output<InputSchema>, Seed, Added>;
} & (
  | {
      /** Uses the ordinary Argsbarg conversion from an app value to an MCP result. */
      readonly resultMode?: undefined;
      /** Handles parsed inputs with fresh per-call locals. */
      handler(
        context: McpToolInvocationContext<z.output<InputSchema>, MergeMcpLocals<Seed, Added>>,
      ): MaybePromise<Result | McpTaskReference>;
    }
  | {
      /** Returns MCP content directly and applies the output schema to structuredContent. */
      readonly resultMode: "mcp";
      /** Handles parsed inputs and returns a native MCP tool result. */
      handler(
        context: McpToolInvocationContext<z.output<InputSchema>, MergeMcpLocals<Seed, Added>>,
      ): MaybePromise<McpToolResult>;
    }
);

/** Builds one public MCP registration with direct Zod inference and no generated CLI argv. */
export function tool<Seed extends object = object>(): <
  const InputSchema extends z.ZodType,
  const Result = unknown,
  const Added extends object = Record<never, never>,
>(
  /** MCP tool declaration. */
  spec: McpToolSpec<Seed, InputSchema, Result, Added>,
) => McpToolRegistration<Seed> {
  function build<
    const InputSchema extends z.ZodType,
    const Result = unknown,
    const Added extends object = Record<never, never>,
  >(
    /** MCP tool declaration preserving schema inference. */
    spec: McpToolSpec<Seed, InputSchema, Result, Added>,
  ): McpToolRegistration<Seed> {
    /** Rebuilds only the concrete guard plan and native declaration at registry construction. */
    const registration = (surfaceGuard: Guard<unknown, Seed, object> | undefined): McpToolRegistration<Seed> => {
    const input = toJsonSchema(spec.inputSchema, "input");
    const output = spec.outputSchema === undefined ? undefined : toJsonSchema(spec.outputSchema, "output");
    if (spec.resultMode === "mcp" && output !== undefined && output.type !== "object") {
      throw new TypeError("MCP structuredContent requires an object output schema");
    }
    const inputWrapped = input.type !== "object";
    const outputWrapped = output?.type !== "object" && output !== undefined;
    const inputSchema =
      inputWrapped
        ? {
            type: "object",
            properties: { input },
            required: ["input"],
            additionalProperties: false,
          }
        : input;
    const outputSchema =
      output === undefined
        ? undefined
        : outputWrapped
          ? {
              type: "object",
              properties: { result: output },
              required: ["result"],
              additionalProperties: false,
            }
          : output;
    const compile = compileGuardPlan<z.output<InputSchema>, Seed>();
    const operation = spec.guard as
      | Guard<z.output<InputSchema>, Seed, Added>
      | {
          readonly mode: "override";
          readonly run: Guard<z.output<InputSchema>, Seed, Added>;
        }
      | "public"
      | undefined;
    const runtimeSurface = surfaceGuard as Guard<z.output<InputSchema>, Seed, object> | undefined;
    const guardPlan =
      operation === undefined
        ? compile({ surface: runtimeSurface })
        : operation === "public" || typeof operation === "object"
          ? compile({ surface: runtimeSurface, operation: operation as never })
          : compile({ surface: runtimeSurface, operation: operation as never });
    const registration = registerMcpTool({
      name: spec.name,
      description: spec.description,
      inputSchema,
      ...(outputSchema === undefined ? {} : { outputSchema }),
      ...(spec.outputSchema === undefined ? {} : { authoredOutputSchema: spec.outputSchema }),
      ...(spec.annotations === undefined ? {} : { annotations: spec.annotations }),
      inputWrapped,
      outputWrapped,
      ...(spec.resultMode === undefined ? {} : {
        resultMode: spec.resultMode,
        ...(spec.outputSchema === undefined ? {} : { richOutputSchema: spec.outputSchema }),
      }),
      declaration: {
        inputSchema: spec.inputSchema,
        guardPlan: guardPlan as CompiledGuard<
          z.output<InputSchema>,
          Seed,
          MergeMcpLocals<Seed, Added>
        >,
        handler: spec.handler as unknown as (
          context: InvocationContext<z.output<InputSchema>, MergeMcpLocals<Seed, Added>>,
        ) => MaybePromise<Result | McpTaskReference>,
      },
    });
    return registration;
    };
    return {
      ...registration(undefined),
      withSurfaceGuard: (surfaceGuard) => registration(surfaceGuard),
    };
  }
  return build;
}

/** Contextually typed operation guard accepted by the MCP tool builder. */
type McpToolBuilderGuard<Input, Seed extends object, Added extends object> =
  | Guard<Input, Seed, Added>
  | {
      /** Selects tool-owned replacement of the MCP surface guard. */
      readonly mode: "override";
      /** Replacement guard evaluated from the MCP seed. */
      readonly run: Guard<Input, Seed, Added>;
    }
  | "public";

/** Shallow merge preserving tool operation-guard additions. */
type MergeMcpLocals<Seed extends object, Added extends object> = keyof Added extends never
  ? Seed
  : {
      [Key in keyof Seed | keyof Added]: Key extends keyof Added
        ? Added[Key]
        : Key extends keyof Seed
          ? Seed[Key]
          : never;
    };

/** Deep-clones and freezes JSON-shaped wire metadata without retaining caller-owned objects. */
function cloneWireValue<T>(value: T): Readonly<T> {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item) => cloneWireValue(item))) as unknown as Readonly<T>;
  }
  const copy = Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, cloneWireValue(item)]),
  );
  return Object.freeze(copy) as Readonly<T>;
}

/** Compares strings by UTF-16 code point order without locale-dependent collation. */
function compareCodePoints(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
