const require_chunk = require('./chunk-Bnu9O96Y.cjs');
const require_src = require('./src-DKH-cFD5.cjs');
const require_modernOnlyExtensions = require('./modernOnlyExtensions-I6hQslkw.cjs');
let _modelcontextprotocol_core_internal = require("@modelcontextprotocol/core/internal");

//#region src/server/serverEventBus.ts
const CORE_FILTER_KEYS = new Set([
	"toolsListChanged",
	"promptsListChanged",
	"resourcesListChanged",
	"resourceSubscriptions"
]);
/** The core change notifications `subscriptions/listen` filters itself; no extension may declare one. */
const CORE_CHANGE_NOTIFICATION_METHODS = new Set([
	"notifications/tools/list_changed",
	"notifications/prompts/list_changed",
	"notifications/resources/list_changed",
	"notifications/resources/updated"
]);
/**
* Throws when an extension declares a core change notification, or two
* extensions declare the same method. Called when a router is built, so a
* misconfiguration fails at startup rather than per request.
* @internal
*/
function assertListenExtensions(extensions) {
	const declared = /* @__PURE__ */ new Map();
	for (const extension of extensions) for (const method of extension.methods) {
		if (CORE_CHANGE_NOTIFICATION_METHODS.has(method)) throw new Error(`listenExtensions: extension '${extension.name}' cannot declare the core notification ${method}`);
		const owner = declared.get(method);
		if (owner !== void 0) throw new Error(`listenExtensions: ${method} is declared by both '${owner}' and '${extension.name}'`);
		declared.set(method, extension.name);
	}
}
function toError(error) {
	return error instanceof Error ? error : new Error(String(error));
}
/**
* Check every extension's fields in a requested filter. Returns the first
* error message (the entry answers `-32602`), or `undefined`.
* @internal
*/
function validateListenExtensions(requested, extensions, onerror) {
	for (const extension of extensions) {
		if (extension.validate === void 0) continue;
		let message;
		try {
			message = extension.validate(requested);
		} catch (error) {
			if (error instanceof require_src.ProtocolError) throw error;
			onerror?.(/* @__PURE__ */ new Error(`subscriptions/listen: extension '${extension.name}' validate() threw: ${toError(error).message}`));
			continue;
		}
		if (message !== void 0) return message;
	}
}
/**
* Honor a requested filter: the core subset first (see
* {@linkcode honoredSubset}), then each extension's fields. See
* {@linkcode ListenExtension} for the rules.
* @internal
*/
async function honorListen(filter, requested, capabilities, extensions, context, onerror) {
	const producers = [];
	const core = honoredSubset(filter, capabilities);
	const ack = { ...core };
	const honoredExtensions = [];
	for (const extension of extensions) {
		if (context.signal.aborted) break;
		const starts = [];
		const lifetime = new AbortController();
		const signal = AbortSignal.any([context.signal, lifetime.signal]);
		let result;
		try {
			result = await extension.honor(requested, capabilities, {
				...context,
				signal,
				onStart: (callback) => starts.push(callback)
			});
		} catch (error) {
			lifetime.abort();
			if (error instanceof require_src.ProtocolError) throw error;
			const reason = toError(error).message;
			const message = `subscriptions/listen: extension '${extension.name}' honor() threw; its fields are not honored: ${reason}`;
			onerror?.(new Error(message));
			continue;
		}
		if (result === void 0 || signal.aborted) {
			lifetime.abort();
			continue;
		}
		const honored = {};
		for (const [key, value] of Object.entries(result)) {
			if (value === void 0) continue;
			if (CORE_FILTER_KEYS.has(key) || Object.hasOwn(ack, key)) {
				onerror?.(/* @__PURE__ */ new Error(`subscriptions/listen: extension '${extension.name}' cannot honor '${key}'; the field is dropped`));
				continue;
			}
			honored[key] = value;
			ack[key] = value;
		}
		if (Object.keys(honored).length === 0) {
			lifetime.abort();
			continue;
		}
		honoredExtensions.push({
			extension,
			honored
		});
		for (const start of starts) producers.push((send) => {
			if (signal.aborted) return;
			try {
				const stop = start((event) => {
					if (!signal.aborted && extension.methods.includes(event.method)) send(event);
				});
				if (!stop) return;
				const dispose = () => {
					try {
						stop();
					} catch (error) {
						onerror?.(toError(error));
					}
				};
				if (signal.aborted) dispose();
				else signal.addEventListener("abort", dispose, { once: true });
			} catch (error) {
				onerror?.(toError(error));
			}
		});
	}
	return {
		ack,
		core,
		extensions: honoredExtensions,
		start(send) {
			for (const produce of producers) produce(send);
		}
	};
}
/**
* Whether a subscription accepts an event: core events go through
* {@linkcode listenFilterAccepts}; extension events through the extensions
* that declare the event's method and honored fields on this subscription.
* @internal
*/
function honoredListenAccepts(listen, event, onerror) {
	if (event.kind !== "extension") return listenFilterAccepts(listen.core, event);
	for (const { extension, honored } of listen.extensions) {
		if (!extension.methods.includes(event.method)) continue;
		try {
			if (extension.accepts(honored, event)) return true;
		} catch (error) {
			onerror?.(/* @__PURE__ */ new Error(`subscriptions/listen: extension '${extension.name}' accepts() threw: ${toError(error).message}`));
		}
	}
	return false;
}
/**
* A `ServerEventBus` backed by an in-process listener set.
*
* `publish()` delivers synchronously to the live listener set (a listener
* unsubscribing itself mid-dispatch is safe; the entry's listen-router
* listeners never unsubscribe peers). A throwing listener does not stop
* delivery to the others.
*/
var InMemoryServerEventBus = class {
	_listeners = /* @__PURE__ */ new Set();
	/**
	* @param onerror - Optional callback for errors thrown by listeners
	*   during dispatch.
	*/
	constructor(onerror) {
		this.onerror = onerror;
	}
	publish(event) {
		for (const listener of this._listeners) try {
			listener(event);
		} catch (error) {
			this.onerror?.(error instanceof Error ? error : new Error(String(error)));
		}
	}
	subscribe(listener) {
		this._listeners.add(listener);
		let live = true;
		return () => {
			if (!live) return;
			live = false;
			this._listeners.delete(listener);
		};
	}
	/** The number of currently registered listeners (test/introspection only — the routers track capacity via their own open-subscription set). */
	get listenerCount() {
		return this._listeners.size;
	}
};
/** Build a {@linkcode ServerNotifier} over a bus. */
function createServerNotifier(bus) {
	return {
		toolsChanged: () => bus.publish({ kind: "tools_list_changed" }),
		promptsChanged: () => bus.publish({ kind: "prompts_list_changed" }),
		resourcesChanged: () => bus.publish({ kind: "resources_list_changed" }),
		resourceUpdated: (uri) => bus.publish({
			kind: "resource_updated",
			uri
		}),
		extension: (method, params) => bus.publish({
			kind: "extension",
			method,
			...params !== void 0 && { params }
		})
	};
}
/**
* Whether a `subscriptions/listen` filter accepts a given change event.
*
* Pure: no I/O, no mutation. The filter governs ONLY the four
* subscription-gated change types — non-gated notifications never reach the
* bus and are not modeled here. An `extension` event never matches the core
* filter; {@linkcode ListenExtension.accepts} decides those.
*
* `resource_updated` matches only when `resourceSubscriptions` is present and
* contains the event's URI exactly (per the spec: "for these resource URIs").
*/
function listenFilterAccepts(filter, event) {
	switch (event.kind) {
		case "tools_list_changed": return filter.toolsListChanged === true;
		case "prompts_list_changed": return filter.promptsListChanged === true;
		case "resources_list_changed": return filter.resourcesListChanged === true;
		case "resource_updated": return filter.resourceSubscriptions !== void 0 && filter.resourceSubscriptions.includes(event.uri);
		case "extension": return false;
	}
}
/**
* The honored subset of a requested filter: keeps only the fields the client
* explicitly opted in to (drops `false` and absent fields), narrowed against
* the server's declared capabilities when supplied. The serving entry sends
* this back in `notifications/subscriptions/acknowledged` so the ack reflects
* what the server can actually deliver.
*
* - `toolsListChanged` is honored only when `capabilities.tools.listChanged`
*   is advertised; likewise `promptsListChanged` / `resourcesListChanged`.
* - `resourceSubscriptions` is honored only when
*   `capabilities.resources.subscribe` is advertised.
*
* `capabilities` is optional on this pure helper for test convenience only —
* both wired routers REQUIRE capabilities at the call site (the HTTP router's
* `serve()` takes a required parameter; `StdioListenRouter.serve()` throws
* before `setServerCapabilities()` was called), so the fail-open
* `undefined → honor everything` branch is never reachable on a wired entry.
*/
function honoredSubset(requested, capabilities) {
	const honored = {};
	const allow = (bit) => capabilities === void 0 || bit === true;
	if (requested.toolsListChanged === true && allow(capabilities?.tools?.listChanged)) honored.toolsListChanged = true;
	if (requested.promptsListChanged === true && allow(capabilities?.prompts?.listChanged)) honored.promptsListChanged = true;
	if (requested.resourcesListChanged === true && allow(capabilities?.resources?.listChanged)) honored.resourcesListChanged = true;
	if (requested.resourceSubscriptions !== void 0 && requested.resourceSubscriptions.length > 0 && allow(capabilities?.resources?.subscribe)) honored.resourceSubscriptions = [...requested.resourceSubscriptions];
	return honored;
}
/** Map a {@linkcode ServerEvent} onto its wire notification `{method, params}`. */
function serverEventToNotification(event) {
	switch (event.kind) {
		case "tools_list_changed": return {
			method: "notifications/tools/list_changed",
			...event.params !== void 0 && { params: event.params }
		};
		case "prompts_list_changed": return {
			method: "notifications/prompts/list_changed",
			...event.params !== void 0 && { params: event.params }
		};
		case "resources_list_changed": return {
			method: "notifications/resources/list_changed",
			...event.params !== void 0 && { params: event.params }
		};
		case "resource_updated": return {
			method: "notifications/resources/updated",
			params: {
				...event.params,
				uri: event.uri
			}
		};
		case "extension": return {
			method: event.method,
			...event.params !== void 0 && { params: event.params }
		};
	}
}

//#endregion
//#region src/server/listenRouter.ts
/** Default capacity guard: refuse a new subscription when this many are already open. */
const DEFAULT_MAX_SUBSCRIPTIONS = 1024;
function jsonRpcError(id, code, message) {
	return Response.json({
		jsonrpc: "2.0",
		error: {
			code,
			message
		},
		id
	}, { status: 200 });
}
/** Stamp the subscription id onto a notification's `_meta`. Non-mutating. */
function stampSubscriptionId(notification, subscriptionId) {
	return {
		method: notification.method,
		params: {
			...notification.params,
			_meta: {
				...notification.params?._meta,
				[_modelcontextprotocol_core_internal.SUBSCRIPTION_ID_META_KEY]: subscriptionId
			}
		}
	};
}
/**
* Read the requested filter off a `subscriptions/listen` request body.
* Returns the validated filter, or `undefined` when `params.notifications`
* is absent or fails the schema (the caller answers `-32602` — the spec
* marks `notifications` REQUIRED on the listen request).
*/
function parseListenFilter(message) {
	const outcome = require_src.codecForVersion(require_src.MODERN_WIRE_REVISION).validateRequest("subscriptions/listen", message);
	return outcome.ok ? outcome.value.params?.notifications : void 0;
}
/**
* The raw `params.notifications` object of a listen request, unknown fields
* included. The wire schema strips fields outside the core filter; this is
* what {@linkcode ListenExtension} hooks read their own fields from.
*/
function rawListenFilter(message) {
	const notifications = message.params?.notifications;
	return typeof notifications === "object" && notifications !== null && !Array.isArray(notifications) ? notifications : {};
}
const INVALID_FILTER_MESSAGE = "Invalid params: 'notifications' is required and must be a valid SubscriptionFilter";
/**
* Parse, validate and honor a listen request's filter, shared by the HTTP and
* stdio routers so both entries apply the same rules. Returns the honored
* listen, or the `-32602` message to answer with.
*/
async function honorListenRequest(message, capabilities, extensions, onerror, signal, requestInfo) {
	const filter = parseListenFilter(message);
	if (filter === void 0) return { invalid: INVALID_FILTER_MESSAGE };
	const requested = rawListenFilter(message);
	try {
		const invalid = validateListenExtensions(requested, extensions, onerror);
		if (invalid !== void 0) return { invalid: `Invalid params: ${invalid}` };
		return await honorListen(filter, requested, capabilities, extensions, {
			request: message,
			signal,
			...requestInfo && { requestInfo }
		}, onerror);
	} catch (error) {
		if (error instanceof require_src.ProtocolError) return error;
		throw error;
	}
}
function createListenRouter(options) {
	const { bus, onerror } = options;
	const extensions = options.extensions ?? [];
	assertListenExtensions(extensions);
	const maxSubscriptions = options.maxSubscriptions ?? DEFAULT_MAX_SUBSCRIPTIONS;
	const keepAliveMs = options.keepAliveMs ?? require_modernOnlyExtensions.DEFAULT_SSE_KEEP_ALIVE_MS;
	const open = /* @__PURE__ */ new Set();
	async function serve(message, request, capabilities, serverInfo) {
		if (open.size >= maxSubscriptions) {
			onerror?.(/* @__PURE__ */ new Error(`subscriptions/listen refused: subscription limit reached (${maxSubscriptions})`));
			return jsonRpcError(message.id, -32603, "Subscription limit reached");
		}
		const lifetime = new AbortController();
		const subscriptionId = message.id;
		const encoder = new TextEncoder();
		let controller;
		let closed = false;
		let unsubscribe;
		let keepAliveTimer;
		const onAbort = () => teardown("silent");
		const writeFrame = (frame) => {
			if (closed) return;
			try {
				controller.enqueue(encoder.encode(frame));
			} catch (error) {
				onerror?.(error instanceof Error ? error : new Error(String(error)));
			}
		};
		const writeNotification = (method, params) => {
			writeFrame(`event: message\ndata: ${JSON.stringify({
				jsonrpc: "2.0",
				method,
				params
			})}\n\n`);
		};
		const teardown = (reason) => {
			if (closed) return;
			if (controller && reason !== "silent") {
				if (reason === "shutdown") writeFrame(`event: message\ndata: ${JSON.stringify(listenCancellation(subscriptionId))}\n\n`);
				writeFrame(`event: message\ndata: ${JSON.stringify(listenCompletion(subscriptionId, serverInfo))}\n\n`);
			}
			closed = true;
			try {
				unsubscribe?.();
			} catch (error) {
				onerror?.(error instanceof Error ? error : new Error(String(error)));
			}
			if (keepAliveTimer !== void 0) clearInterval(keepAliveTimer);
			request.signal.removeEventListener("abort", onAbort);
			lifetime.abort();
			open.delete(teardown);
			try {
				controller?.close();
			} catch {}
		};
		open.add(teardown);
		request.signal.addEventListener("abort", onAbort, { once: true });
		if (request.signal.aborted) onAbort();
		let honored;
		try {
			honored = await honorListenRequest(message, capabilities, extensions, onerror, lifetime.signal, request);
		} catch (error) {
			teardown("silent");
			throw error;
		}
		if (closed) return new Response(null, { status: 204 });
		if (honored instanceof require_src.ProtocolError) {
			teardown("silent");
			const { code, message: reason, data } = honored;
			return Response.json({
				jsonrpc: "2.0",
				id: message.id,
				error: {
					code,
					message: reason,
					data
				}
			}, { status: 400 });
		}
		if ("invalid" in honored) {
			teardown("silent");
			return jsonRpcError(message.id, -32602, honored.invalid);
		}
		try {
			const readable = new ReadableStream({
				start(streamController) {
					controller = streamController;
					const ack = stampSubscriptionId({
						method: "notifications/subscriptions/acknowledged",
						params: { notifications: honored.ack }
					}, subscriptionId);
					writeNotification(ack.method, ack.params);
					if (Object.keys(honored.ack).length === 0) {
						teardown("complete");
						return;
					}
					const deliver = (event) => {
						if (closed || !honoredListenAccepts(honored, event, onerror)) return;
						const note = stampSubscriptionId(serverEventToNotification(event), subscriptionId);
						writeNotification(note.method, note.params);
					};
					unsubscribe = bus.subscribe(deliver);
					keepAliveTimer = require_modernOnlyExtensions.armSseKeepAlive(keepAliveMs, () => writeFrame(": keepalive\n\n"));
					honored.start(deliver);
				},
				cancel() {
					teardown("silent");
				}
			});
			return new Response(readable, {
				status: 200,
				headers: {
					"Content-Type": "text/event-stream",
					"Cache-Control": "no-cache, no-transform",
					Connection: "keep-alive",
					"X-Accel-Buffering": "no"
				}
			});
		} catch (error) {
			teardown("silent");
			throw error;
		}
	}
	return {
		serve,
		closeAll() {
			for (const teardown of open) teardown("shutdown");
		},
		get openCount() {
			return open.size;
		}
	};
}
/** Cancellation must name the still-active request before its terminal result. */
function listenCancellation(id) {
	return {
		jsonrpc: "2.0",
		method: "notifications/cancelled",
		params: {
			requestId: id,
			_meta: { [_modelcontextprotocol_core_internal.SUBSCRIPTION_ID_META_KEY]: id }
		}
	};
}
function listenCompletion(id, serverInfo) {
	return {
		jsonrpc: "2.0",
		id,
		result: {
			resultType: "complete",
			_meta: {
				[_modelcontextprotocol_core_internal.SUBSCRIPTION_ID_META_KEY]: id,
				...serverInfo !== void 0 && { [_modelcontextprotocol_core_internal.SERVER_INFO_META_KEY]: serverInfo }
			}
		}
	};
}
/**
* Per-connection listen state for the stdio entry. One instance is held by
* `serveStdio` for the connection lifetime; it routes inbound
* `subscriptions/listen` / `notifications/cancelled` and rewrites outbound
* change notifications onto the active subscriptions. No bus — the long-lived
* pinned instance's existing `send*ListChanged()` calls feed straight into
* `routeOutbound()`.
*/
var StdioListenRouter = class {
	/** Active subscriptions, keyed by the listen request's JSON-RPC id verbatim. */
	_subs = /* @__PURE__ */ new Map();
	/** Notification methods some extension delivers through listen subscriptions. */
	_extensionMethods;
	/**
	* The serving instance's declared capabilities. Filled in by the entry
	* once the modern instance is constructed (the router is created before
	* the instance exists), so the acknowledged filter is narrowed against
	* what the server can actually deliver.
	*/
	_serverCapabilities;
	/**
	* The serving instance's identity, stamped onto the graceful-close
	* results' `_meta` (the spec's `SubscriptionsListenResultMetaObject` extends
	* `ResultMetaObject`). Handed over together with the capabilities.
	*/
	_serverInfo;
	constructor(_maxSubscriptions = DEFAULT_MAX_SUBSCRIPTIONS, serverCapabilities, serverInfo, _extensions = [], _onerror) {
		this._maxSubscriptions = _maxSubscriptions;
		this._extensions = _extensions;
		this._onerror = _onerror;
		this._serverCapabilities = serverCapabilities;
		this._serverInfo = serverInfo;
		assertListenExtensions(_extensions);
		this._extensionMethods = new Set(_extensions.flatMap((extension) => extension.methods));
	}
	/**
	* Record the serving instance's declared capabilities and identity once
	* it has been constructed. Called by `serveStdio`'s connect path;
	* subsequent `serve()` calls narrow the honored filter against the
	* capabilities, and `teardownAll()` stamps the identity.
	*/
	setServerCapabilities(capabilities, serverInfo) {
		this._serverCapabilities = capabilities;
		if (serverInfo !== void 0) this._serverInfo = serverInfo;
	}
	/** Whether `id` is an active listen subscription on this connection. */
	has(id) {
		return this._subs.has(id);
	}
	/**
	* Serve one inbound `subscriptions/listen` request: registers the
	* subscription and sends the stamped acknowledgment. Returns a terminal
	* result for an empty extension listen, or the JSON-RPC error on rejection.
	*
	* @throws when called before {@linkcode setServerCapabilities} (or the
	* constructor) has supplied the serving instance's capabilities. Honoring a
	* filter without knowing the server's advertised capabilities would fail
	* open (deliver unadvertised types); the entry guarantees capabilities are
	* set before any listen request is routed here.
	*/
	async serve(message, send) {
		if (this._serverCapabilities === void 0) throw new Error("StdioListenRouter.serve() called before setServerCapabilities(); refusing to honor a filter without capabilities");
		if (this._subs.size >= this._maxSubscriptions) return {
			jsonrpc: "2.0",
			id: message.id,
			error: {
				code: -32603,
				message: "Subscription limit reached"
			}
		};
		const id = message.id;
		if (this._subs.has(id)) return {
			jsonrpc: "2.0",
			id,
			error: {
				code: -32600,
				message: "Duplicate subscription id"
			}
		};
		const lifetime = new AbortController();
		const subscription = { lifetime };
		this._subs.set(id, subscription);
		try {
			const honored = await honorListenRequest(message, this._serverCapabilities, this._extensions, this._onerror, lifetime.signal);
			if (lifetime.signal.aborted) return;
			if (honored instanceof require_src.ProtocolError) {
				const { code, message: reason, data } = honored;
				return {
					jsonrpc: "2.0",
					id,
					error: {
						code,
						message: reason,
						...data !== void 0 && { data }
					}
				};
			}
			if ("invalid" in honored) return {
				jsonrpc: "2.0",
				id,
				error: {
					code: -32602,
					message: honored.invalid
				}
			};
			subscription.ack = this._extensions.length > 0 && Object.keys(honored.ack).length === 0 ? "empty" : "live";
			await send(stampSubscriptionId({
				method: "notifications/subscriptions/acknowledged",
				params: { notifications: honored.ack }
			}, id));
			if (lifetime.signal.aborted) return;
			if (subscription.ack === "empty") return listenCompletion(id, this._serverInfo);
			subscription.listen = honored;
			honored.start((event) => {
				if (!honoredListenAccepts(honored, event, this._onerror)) return;
				send(stampSubscriptionId(serverEventToNotification(event), id)).catch((error) => {
					if (!lifetime.signal.aborted) this.cancel(id);
					this._onerror?.(error instanceof Error ? error : new Error(String(error)));
				});
			});
			return;
		} finally {
			if (!subscription.listen && !lifetime.signal.aborted) this.cancel(id);
		}
	}
	/**
	* Tear down one subscription (inbound `notifications/cancelled`). Returns
	* `true` when a subscription was removed. After this call NOTHING further
	* is delivered for that subscription id (the post-cancel hardening).
	*/
	cancel(id) {
		const subscription = this._subs.get(id);
		if (!subscription) return false;
		this._subs.delete(id);
		subscription.lifetime.abort();
		return true;
	}
	/**
	* Route an outbound notification through the active subscriptions.
	*
	* - For a subscription-gated change notification, or a notification whose
	*   method a {@linkcode ListenExtension} declares, returns one stamped copy
	*   per subscription that opted in to it (an empty array means it is
	*   dropped — the modern era never delivers an un-requested change type).
	* - For any other outbound message, returns `'passthrough'` (the entry
	*   forwards it as-is).
	*/
	routeOutbound(message) {
		let event;
		if (CORE_CHANGE_NOTIFICATION_METHODS.has(message.method)) {
			const uriParam = message.params?.["uri"];
			const uri = typeof uriParam === "string" ? uriParam : void 0;
			event = notificationToServerEvent(message.method, uri);
		} else if (this._extensionMethods.has(message.method)) event = {
			kind: "extension",
			method: message.method,
			...message.params !== void 0 && { params: message.params }
		};
		else return "passthrough";
		const out = [];
		for (const [subscriptionId, { listen }] of this._subs) if (listen && honoredListenAccepts(listen, event, this._onerror)) out.push(stampSubscriptionId({
			method: message.method,
			params: message.params ?? {}
		}, subscriptionId));
		return out;
	}
	/** Stop producers and return each live subscription's cancellation followed by its completion. */
	teardownAll() {
		const out = [];
		for (const [id, subscription] of this._subs) {
			this.cancel(id);
			if (!subscription.ack) continue;
			if (subscription.ack === "live") out.push(listenCancellation(id));
			out.push(listenCompletion(id, this._serverInfo));
		}
		this._subs.clear();
		return out;
	}
};
function notificationToServerEvent(method, uri) {
	switch (method) {
		case "notifications/tools/list_changed": return { kind: "tools_list_changed" };
		case "notifications/prompts/list_changed": return { kind: "prompts_list_changed" };
		case "notifications/resources/list_changed": return { kind: "resources_list_changed" };
		default: return {
			kind: "resource_updated",
			uri: uri ?? ""
		};
	}
}

//#endregion
Object.defineProperty(exports, 'DEFAULT_MAX_SUBSCRIPTIONS', {
  enumerable: true,
  get: function () {
    return DEFAULT_MAX_SUBSCRIPTIONS;
  }
});
Object.defineProperty(exports, 'InMemoryServerEventBus', {
  enumerable: true,
  get: function () {
    return InMemoryServerEventBus;
  }
});
Object.defineProperty(exports, 'StdioListenRouter', {
  enumerable: true,
  get: function () {
    return StdioListenRouter;
  }
});
Object.defineProperty(exports, 'createListenRouter', {
  enumerable: true,
  get: function () {
    return createListenRouter;
  }
});
Object.defineProperty(exports, 'createServerNotifier', {
  enumerable: true,
  get: function () {
    return createServerNotifier;
  }
});
//# sourceMappingURL=listenRouter-Dga_BCnS.cjs.map