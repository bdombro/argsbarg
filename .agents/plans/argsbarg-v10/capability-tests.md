<!-- Defines the executable consumer test contract for each modern SDK capability. -->
# v10 SDK capability test matrix

> Use the [six-plan ownership map](../../epics/E1__argsbarg_v10/README.md#coverage-ownership) for scheduling. Slice references below identify the original recipes.

Source and live status: [SDK checklist](sdk-capabilities.md). Architecture and consumer examples: [interfaces](interfaces.md). Delivery order: [slices](delivery-spec.md#delivery-order-and-boundaries). These are **planned tests, not passing results**.

Under D8 the installed consumer uses Argsbarg entry points only, including its client, types, transports and extensions. Any direct SDK role in these recipes is a separate comparison fixture or peer, not the app under test. A case lacking an Argsbarg route remains open. Check the consumer examples and test app for direct SDK imports and calls as well as runtime behavior.

## What counts as done

Each row must have a passing named test or parameterized subtest that would fail if that capability were absent, narrowed or broken. One scenario can cover several rows only if it has separate observable assertions; identify the assertion or subtest per row. Split slash-separated variants into named cases where failure can diverge. There is no import-only, upstream-suite, broad smoke, or source-inspection substitute. Compile-only tests can confirm a type-only contract; operational variants need runtime observations. Legacy exclusions are inventoried, not required tests. T04 tests the approved behavior and reported exception, not conformance where the exception applies.

Use the existing TypeScript/`node --test` runner. `sdk.<row>.<variant>` below is the required test naming convention, not a new test runner. Use one fresh packed-consumer install per dependency/runtime configuration; reuse deterministic fixture apps and peer clients across rows. The final sweep reruns the same cases against the shipping tarball and resolved SDK graph, not workspace-only imports, SDK-only demos, or an earlier preview. Compare against direct native SDK behavior when this proves Argsbarg did not narrow a setting. Use the existing [built stdio smoke](../../../docs/developing.md#mcp-tasks-smoke-test) plus HTTP loopback and recorded frames where correlation or wire values matter. Cross-platform or conditional-export claims use the real applicable runtime/loader, not a stub that bypasses it.

- For SDK-only passthroughs, use the smallest runnable installed example that proves each in-scope variant works through its documented path. Parameterize adapters/providers and share the local issuer and fixtures; avoid recopying upstream branch suites. Type-only checks still count only for type-only contracts. Keep deeper failure, isolation and lifecycle tests at Argsbarg-owned or rewritten boundaries and keep all Tasks clauses.
- `H` = installed Argsbarg HTTP mount or its documented SDK handler composition with the **same app factory**; use loopback for claims about Node/framework integration. `S` = installed managed stdio (`serve mcp --stdio` or configured transport). `H+S` means independently named tests. `P` = installed package exports, compiler, applicable runtime, or a feature-specific native consumer fixture. `J` = local HTTP issuer/test endpoint with synthetic inputs; no external issuer, host account, or model.
- Use explicit barriers for acknowledgment, cancellation, progress, commit and teardown. Add an intentional failing control for each shared harness feature (e.g. filtered event leaked, wrong result, ignored cancel, absent cleanup). Tests must reach the relevant assertion; a broken setup is not a negative control.
- During implementation update the existing checklist row with test ID/variant, command, package/SDK identity and receipt **as evidence arrives**. Leave rows with missing, skipped, failing or stale required tests open. Reconcile package exports and modern wire methods again at the actual SDK pin; add tests for any newly discovered modern variants. This records implementation completion, not permission or a condition to publish.

## First packed-consumer fixture

Run Tasks cases for the adopted SDK's public capabilities. Record absent upstream variants separately and do not implement substitutes for the fixture. The [disposable mixed-registration probe](research.md#e1d-mixed-native-tool-registrations) only tested `tools/call`; it cannot close any installed-candidate row or mandate support for one tool returning both result kinds.

`sdk.T01.mixed-tool` (managed HTTP and managed stdio, separately where supported): start with an ordinary native tool and add a separate task-capable tool to that same app. Discover and invoke both; invalid ordinary input never dispatches. Test the documented no-start path and native handle creation where supported; immediate readback is a separate polling variant. Record whether adding Tasks changed the ordinary registration path. Reuse this fixture for the applicable variants below:

- `sdk.T03.client-ack-and-events`: the installed client sees the accepted IDs before correlated working and terminal updates, including a mixed core/Tasks filter.
- `sdk.T02.stop-while-working` / `disconnect-and-reconnect`: account separately for discarded stdio factory instances, live connection sinks and listen-owned resources. The discarded instance retains no sink; explicit stop leaves no listener-owned resources and does not stop a neighboring subscription; disconnect frees its connection sink. The original job finishes during the gap and reconnect reads it without creating another.
- `sdk.T02.push`: use the documented app-owned scope with overlapping clients. An out-of-scope requested ID appears in neither the wrong client's acknowledgment nor its events; the authorized client still receives updates, and tool/poll policy is not invoked by push. Include a negative control that exercises the denied scope, rather than only giving the clients disjoint ID inputs.

## Launch and transport foundation

| Checklist | Planned case(s) | Observable assertions |
| --- | --- | --- |
| S01 | `sdk.S01.discovery-direct` / `discovery-after-probe` (H+S) | Native info, instructions, revisions and configured versus absent capability flags are correct; advertised capabilities match installed handlers. Discovery does not accidentally register CLI commands or duplicate side effects on a discarded probe. |
| S15 | `sdk.S15.http-json` / `http-sse` / `http-auto` / `http-options` (H) | Auto uses JSON without related notices and SSE with them, explicit JSON drops mid-call notices only as documented, and listen stays SSE. Custom mount, raw fetch/parsed body/auth info, body limit at boundary, SSE keepalive, protocol routing checks, error hook and handler close reach the native paths. |
| S16 | `sdk.S16.stdio-process` / `stdio-injected` / `stdio-teardown` (S) | Real process stdio and injected transport work; stdout parses only as wire traffic; verify configured subscription limit, error reporting, EOF and idempotent close with zero owned resources; no HTTP bind. |
| CL01 | `sdk.CL01.explicit-pin` / `auto-probe` / `prior-discovery` (H+S) | SDK negotiates modern or rejects unsupported selection as expected; native metadata/capabilities and prior-discovery path behave as documented. Reopen after close without stale session state. |
| CL02 | `sdk.CL02.http-customization` / `http-abort` (H) | Distinct custom fetch/request options reach wire; SSE terminal and abort are correlated, another request still finishes; challenge options remain native. No legacy handshake required. |
| CL03 | `sdk.CL03.stdio-spawn` / `stdio-explicit-env` (S) | Launch installed executable with supplied args/cwd/env, expose stderr separately, complete a native exchange and reap the child. Deliberately missing sentinel env cannot be read; no real credentials. |
| S19 | `sdk.S19.public-types` / `wire-codecs` / `uri-and-transport` (P) | Supported import conditions and native type assignability; round-trip public message/framing utilities and URI template match; SDK in-memory/custom transport handles one real typed request and closed/error state. Invalid frame or mismatched URI fails. |
| S20 | `sdk.S20.standard-schema` / `json-schema` / `validator-runtime` / `preload` (P, H+S for registration) | Native Standard Schema validation and schema conversion preserve intended constraints; valid/invalid input prove selected validator paths, including Ajv and Cloudflare on supported conditions. Preload does not change validation or require startup in default imports. |

## Registration, result and catalog behavior

| Checklist | Planned case(s) | Observable assertions |
| --- | --- | --- |
| S02 | `sdk.S02.register-tool` / `tool-validation` (H+S) | Registered metadata, annotations and native schema show up in list; one valid call, no automatic publication of adjacent CLI command, invalid input never invokes handler. |
| S03 | `sdk.S03.result-families` (H+S); applicable task branch also `sdk.T01.handle` | Typed structured success, rich content variants, tool `isError` and protocol errors retain their shapes and discriminators; invalid ordinary output is rejected. Check any adopted public task result family without assuming that one schema-backed tool accepts both result kinds. |
| S04 | `sdk.S04.static-resources` (H+S) | Listed native metadata and URI match the actual read; text/base64 and MIME metadata pass unaltered; missing URI returns native not-found. |
| S05 | `sdk.S05.resource-templates` (H+S) | List and expand template, pass real variables into read, preserve per-template metadata; rejected URI doesn't match another resource. |
| S06 | `sdk.S06.prompt` (H+S) | List exposes prompt and argument schema; get returns exact native messages with validated arguments; invalid argument does not invoke callback. |
| S07 | `sdk.S07.prompt-completion` / `resource-completion` (H+S) | Each native reference/context reaches the right callback, exact completion values survive; wrong reference/args fail without routing to another callback. |
| S08 | `sdk.S08.catalog-change` (H+S; tools/prompts/resources independently) | Add/update/disable/enable/remove affect listing and dispatch. HTTP uses committed app state across fresh exchanges; stdio changes the pinned instance. The corresponding change event is observable through the subscribed catalog. |
| CL04 | `sdk.CL04.tools-paging-and-call` / `tool-output` (H+S) | Native client collects distinct pages, respects paging controls and preserves args/options/results; malformed output and native errors remain distinguishable; no relay projection. |
| CL05 | `sdk.CL05.prompts-paging-and-get` (H+S) | Cursor pages are consumed exactly once, selected prompt consumes arguments and returns full role/content, missing prompt is an error. |
| CL06 | `sdk.CL06.resources-and-templates` (H+S) | Page static/template listings distinctly and read the selected text/binary resource by URI; verify not-found path. |
| CL07 | `sdk.CL07.completion-context` (H+S) | Prompt and template completion calls send native reference and context, return distinct expected answers, and expose typed failure. |

## Events, extensions, and per-request options

| Checklist | Planned case(s) | Observable assertions |
| --- | --- | --- |
| S09 | `sdk.S09.listen-filter` / `listen-teardown` (H+S) | Ack lists only honored filters before any update; each of three catalog events and an exact URI update reach only matching streams; stop, reconnect and close release interest. |
| S10 | `sdk.S10.log` / `progress` / `cancel-isolation` (H+S) | Native metadata, selected log level and progress token belong to the correct request; cancel one blocked inline handler and prove its neighbor completes. Progress is not a subscription event. |
| S12 | `sdk.S12.custom-request` / `custom-notification` (H+S) | Register typed schemas and observe request context/options, native validation failure and response; removal stops just the selected handler. Notification reaches intended callback and sends no reply. |
| S13 | `sdk.S13.extension-capability` / `extension-listen` (H+S) | Discover declared extension, reject unmet capability with native error, deliver a non-Tasks custom result, honor subset and reject malformed filter; matching notification uses native correlation/stream. |
| CL08 | `sdk.CL08.listen-explicit` / `auto-refresh` / `close-reasons` (H+S) | Native handle reports honored filters; explicit callback and auto-refresh update only matching catalog state; differentiate local stop, graceful shutdown, and remote drop where the selected API exposes them. |
| CL09 | `sdk.CL09.request-and-callbacks` / `progress-abort-timeout` (H+S) | Custom typed responses, notification/fallback callbacks, and exact progress values survive; abort and timeout retain native error and cancel only their corresponding request. |
| S21 | `sdk.S21.options-and-trace` (H+S) | Native request/notification options and transport lifecycle callbacks are preserved; parent trace context links intended span without context leakage into neighboring work; repeat minimal path without instrumentation. |

## Multi-round-trip input and caching

| Checklist | Planned case(s) | Observable assertions |
| --- | --- | --- |
| S11 | `sdk.S11.form` / `url` / `sampling` / `roots` / `state-codec` (H+S) | Native input-required result and continuation preserve discriminators, keys and verified state. Cover tool, prompt and resource continuation as supported. Invalid/expired sealed state rejects, resumption commits once, no legacy reverse request. |
| CL10 | `sdk.CL10.auto-form` / `auto-url` / `manual` / `decline` (H+S) | Auto and manual client paths expose native inputs and outcomes; declined/malformed input and state cannot trigger an unintended repeat effect. |
| CL16 | `sdk.CL16.embedded-sampling` / `embedded-roots` (H+S) | Real SDK driver invokes the correct app callback and merges the answer into the intended continuation; no legacy server request, external model, or cwd change. |
| S14 | `sdk.S14.server-cache-hints` (H+S) | Per-method and per-resource choices reach wire metadata and applicable HTTP headers, with correct inherited/default/disabled behavior; app-private fixture never becomes shared due to Argsbarg. |
| CL11 | `sdk.CL11.client-cache` / `cache-partition` / `cache-invalidation` (H+S as applicable) | Request count shows actual misses/hits/refresh and TTL; differing server/app scopes are isolated. Invalidation refreshes the applicable entry; no stale data after event when mode promises refresh. |

## Auth, adapters, and Skills

| Checklist | Planned case(s) | Observable assertions |
| --- | --- | --- |
| S17 | `sdk.S17.no-policy` / `host-origin` / `bearer-metadata-scopes` (H) | Minimal app serves without custom policy. Opt-in native matching Host/Origin lets request through; denial happens before handler side effects. Verified bearer info reaches native handler; missing/invalid and insufficient scope are distinct responses with correct metadata/challenges. |
| S18 | `sdk.S18.node` / `express` / `fastify` / `hono` (H) | Each real native adapter serves the same Argsbarg app factory, keeps method/body/request context and streaming response, composes its supplied middleware, and closes cleanly. One adapter's success cannot satisfy another. |
| CL12 | `sdk.CL12.discovery-and-code` / `pkce-registration` / `refresh-and-errors` (H/J) | Local issuer confirms discovered endpoints/issuer, challenge and verifier pair, registration where selected, exchange, refresh, scope behavior and native typed errors. No ambient credentials or real sign-in host. |
| CL13 | `sdk.CL13.client-credentials` / `private-key-jwt` / `cross-app-grant` (H/J) | Each supported native provider/helper sends its intended grant and consumes the fixture token; wrong scope/issuer/target is a distinct rejected fixture. Use disposable keys only. |
| CL14 | `sdk.CL14.dpop-and-nonce` / `oauth-middleware` / `logging-middleware` (H/J) | Native proof binds the synthetic token and expected request; bounded retry on nonce challenge, native middleware preserves response behavior and configured fetch options; test log callback independently. |
| S22 | `sdk.S22.skills-memory` / `skills-node` / `skills-page-and-read` (H+S; Node for loader) | SDK capability advertises only when installed; memory and Node sources produce expected catalog, page and resource contents; missing/invalid entries yield native errors. No Argsbarg authoring skill required. |
| CL15 | `sdk.CL15.skills-catalog` / `skills-verification` (H+S) | Native `SkillsClient` lists/reads real content; variant with intentionally mismatched verification data is rejected with the SDK's error, rather than silently returning verified content. |

## Tasks and the known SDK gaps

| Checklist | Planned case(s) | Observable assertions |
| --- | --- | --- |
| T01 | `sdk.T01.mixed-tool` / `handle` / `poll-state` / `input-update` / `explicit-cancel` / `no-fallback` (H+S) | Use the [first fixture](#first-packed-consumer-fixture) for mixed registration. Capability gate before creation; one committed job and immediately resolvable handle; every pinned snapshot variant, valid/stale input, cancel vs terminal, and exact owner including equal local IDs. Poll-only providers still work. Track clause receipts independently. |
| T02 | `sdk.T02.push` / `stop-while-working` / `slow-observer` / `disconnect-and-reconnect` (H+S) | Ack before working/terminal snapshots; verify exact provider scope with concurrent observers, no poll driving delivery, and no push guard even when tool/poll policy is configured. Stop one observer without disturbing the other and leave zero resources owned by the stopped listen. Slow delivery stays bounded. Close releases connection-owned sources; disconnected work finishes exactly once, reconnect/get finds the same result, and stale read/event ordering cannot overwrite it. |
| T03 | `sdk.T03.client-ack-and-events` (H+S) | At the **client consumer boundary**, accepted `taskIds` and correlated `notifications/tasks` can be read through the documented parsed or public transport path. Test mixed and Tasks-only filters. A server frame or unverified cast cannot satisfy this row. |
| T04 | `sdk.T04.missing-tasks-capability` (H+S) | Send an otherwise valid undeclaring client; record actual listen error/status/ack and absence of Task data. Compare literally with the documented D5 exception; check required `get/update/cancel` errors separately. A core-only ack is not a conformance pass. |
