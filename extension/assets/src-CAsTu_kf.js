// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
			desc = __getOwnPropDesc(from, key);
			__defProp(to, key, {
				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
				enumerable: !desc || desc.enumerable
			});
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
// \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
// node_modules/scheduler/cjs/scheduler.production.js
/**
* @license React
* scheduler.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_scheduler_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	function push(heap, node) {
		var index = heap.length;
		heap.push(node);
		a: for (; 0 < index;) {
			var parentIndex = index - 1 >>> 1, parent = heap[parentIndex];
			if (0 < compare(parent, node)) heap[parentIndex] = node, heap[index] = parent, index = parentIndex;
			else break a;
		}
	}
	function peek(heap) {
		return 0 === heap.length ? null : heap[0];
	}
	function pop(heap) {
		if (0 === heap.length) return null;
		var first = heap[0], last = heap.pop();
		if (last !== first) {
			heap[0] = last;
			a: for (var index = 0, length = heap.length, halfLength = length >>> 1; index < halfLength;) {
				var leftIndex = 2 * (index + 1) - 1, left = heap[leftIndex], rightIndex = leftIndex + 1, right = heap[rightIndex];
				if (0 > compare(left, last)) rightIndex < length && 0 > compare(right, left) ? (heap[index] = right, heap[rightIndex] = last, index = rightIndex) : (heap[index] = left, heap[leftIndex] = last, index = leftIndex);
				else if (rightIndex < length && 0 > compare(right, last)) heap[index] = right, heap[rightIndex] = last, index = rightIndex;
				else break a;
			}
		}
		return first;
	}
	function compare(a, b) {
		var diff = a.sortIndex - b.sortIndex;
		return 0 !== diff ? diff : a.id - b.id;
	}
	exports.unstable_now = void 0;
	if ("object" === typeof performance && "function" === typeof performance.now) {
		var localPerformance = performance;
		exports.unstable_now = function() {
			return localPerformance.now();
		};
	} else {
		var localDate = Date, initialTime = localDate.now();
		exports.unstable_now = function() {
			return localDate.now() - initialTime;
		};
	}
	var taskQueue = [];
	var timerQueue = [];
	var taskIdCounter = 1;
	var currentTask = null;
	var currentPriorityLevel = 3;
	var isPerformingWork = !1;
	var isHostCallbackScheduled = !1;
	var isHostTimeoutScheduled = !1;
	var needsPaint = !1;
	var localSetTimeout = "function" === typeof setTimeout ? setTimeout : null;
	var localClearTimeout = "function" === typeof clearTimeout ? clearTimeout : null;
	var localSetImmediate = "undefined" !== typeof setImmediate ? setImmediate : null;
	function advanceTimers(currentTime) {
		for (var timer = peek(timerQueue); null !== timer;) {
			if (null === timer.callback) pop(timerQueue);
			else if (timer.startTime <= currentTime) pop(timerQueue), timer.sortIndex = timer.expirationTime, push(taskQueue, timer);
			else break;
			timer = peek(timerQueue);
		}
	}
	function handleTimeout(currentTime) {
		isHostTimeoutScheduled = !1;
		advanceTimers(currentTime);
		if (!isHostCallbackScheduled) if (null !== peek(taskQueue)) isHostCallbackScheduled = !0, isMessageLoopRunning || (isMessageLoopRunning = !0, schedulePerformWorkUntilDeadline());
		else {
			var firstTimer = peek(timerQueue);
			null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
		}
	}
	var isMessageLoopRunning = !1;
	var taskTimeoutID = -1;
	var frameInterval = 5;
	var startTime = -1;
	function shouldYieldToHost() {
		return needsPaint ? !0 : exports.unstable_now() - startTime < frameInterval ? !1 : !0;
	}
	function performWorkUntilDeadline() {
		needsPaint = !1;
		if (isMessageLoopRunning) {
			var currentTime = exports.unstable_now();
			startTime = currentTime;
			var hasMoreWork = !0;
			try {
				a: {
					isHostCallbackScheduled = !1;
					isHostTimeoutScheduled && (isHostTimeoutScheduled = !1, localClearTimeout(taskTimeoutID), taskTimeoutID = -1);
					isPerformingWork = !0;
					var previousPriorityLevel = currentPriorityLevel;
					try {
						b: {
							advanceTimers(currentTime);
							for (currentTask = peek(taskQueue); null !== currentTask && !(currentTask.expirationTime > currentTime && shouldYieldToHost());) {
								var callback = currentTask.callback;
								if ("function" === typeof callback) {
									currentTask.callback = null;
									currentPriorityLevel = currentTask.priorityLevel;
									var continuationCallback = callback(currentTask.expirationTime <= currentTime);
									currentTime = exports.unstable_now();
									if ("function" === typeof continuationCallback) {
										currentTask.callback = continuationCallback;
										advanceTimers(currentTime);
										hasMoreWork = !0;
										break b;
									}
									currentTask === peek(taskQueue) && pop(taskQueue);
									advanceTimers(currentTime);
								} else pop(taskQueue);
								currentTask = peek(taskQueue);
							}
							if (null !== currentTask) hasMoreWork = !0;
							else {
								var firstTimer = peek(timerQueue);
								null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
								hasMoreWork = !1;
							}
						}
						break a;
					} finally {
						currentTask = null, currentPriorityLevel = previousPriorityLevel, isPerformingWork = !1;
					}
					hasMoreWork = void 0;
				}
			} finally {
				hasMoreWork ? schedulePerformWorkUntilDeadline() : isMessageLoopRunning = !1;
			}
		}
	}
	var schedulePerformWorkUntilDeadline;
	if ("function" === typeof localSetImmediate) schedulePerformWorkUntilDeadline = function() {
		localSetImmediate(performWorkUntilDeadline);
	};
	else if ("undefined" !== typeof MessageChannel) {
		var channel = new MessageChannel(), port = channel.port2;
		channel.port1.onmessage = performWorkUntilDeadline;
		schedulePerformWorkUntilDeadline = function() {
			port.postMessage(null);
		};
	} else schedulePerformWorkUntilDeadline = function() {
		localSetTimeout(performWorkUntilDeadline, 0);
	};
	function requestHostTimeout(callback, ms) {
		taskTimeoutID = localSetTimeout(function() {
			callback(exports.unstable_now());
		}, ms);
	}
	exports.unstable_IdlePriority = 5;
	exports.unstable_ImmediatePriority = 1;
	exports.unstable_LowPriority = 4;
	exports.unstable_NormalPriority = 3;
	exports.unstable_Profiling = null;
	exports.unstable_UserBlockingPriority = 2;
	exports.unstable_cancelCallback = function(task) {
		task.callback = null;
	};
	exports.unstable_forceFrameRate = function(fps) {
		0 > fps || 125 < fps ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : frameInterval = 0 < fps ? Math.floor(1e3 / fps) : 5;
	};
	exports.unstable_getCurrentPriorityLevel = function() {
		return currentPriorityLevel;
	};
	exports.unstable_next = function(eventHandler) {
		switch (currentPriorityLevel) {
			case 1:
			case 2:
			case 3:
				var priorityLevel = 3;
				break;
			default: priorityLevel = currentPriorityLevel;
		}
		var previousPriorityLevel = currentPriorityLevel;
		currentPriorityLevel = priorityLevel;
		try {
			return eventHandler();
		} finally {
			currentPriorityLevel = previousPriorityLevel;
		}
	};
	exports.unstable_requestPaint = function() {
		needsPaint = !0;
	};
	exports.unstable_runWithPriority = function(priorityLevel, eventHandler) {
		switch (priorityLevel) {
			case 1:
			case 2:
			case 3:
			case 4:
			case 5: break;
			default: priorityLevel = 3;
		}
		var previousPriorityLevel = currentPriorityLevel;
		currentPriorityLevel = priorityLevel;
		try {
			return eventHandler();
		} finally {
			currentPriorityLevel = previousPriorityLevel;
		}
	};
	exports.unstable_scheduleCallback = function(priorityLevel, callback, options) {
		var currentTime = exports.unstable_now();
		"object" === typeof options && null !== options ? (options = options.delay, options = "number" === typeof options && 0 < options ? currentTime + options : currentTime) : options = currentTime;
		switch (priorityLevel) {
			case 1:
				var timeout = -1;
				break;
			case 2:
				timeout = 250;
				break;
			case 5:
				timeout = 0x3fffffff;
				break;
			case 4:
				timeout = 1e4;
				break;
			default: timeout = 5e3;
		}
		timeout = options + timeout;
		priorityLevel = {
			id: taskIdCounter++,
			callback,
			priorityLevel,
			startTime: options,
			expirationTime: timeout,
			sortIndex: -1
		};
		options > currentTime ? (priorityLevel.sortIndex = options, push(timerQueue, priorityLevel), null === peek(taskQueue) && priorityLevel === peek(timerQueue) && (isHostTimeoutScheduled ? (localClearTimeout(taskTimeoutID), taskTimeoutID = -1) : isHostTimeoutScheduled = !0, requestHostTimeout(handleTimeout, options - currentTime))) : (priorityLevel.sortIndex = timeout, push(taskQueue, priorityLevel), isHostCallbackScheduled || isPerformingWork || (isHostCallbackScheduled = !0, isMessageLoopRunning || (isMessageLoopRunning = !0, schedulePerformWorkUntilDeadline())));
		return priorityLevel;
	};
	exports.unstable_shouldYield = shouldYieldToHost;
	exports.unstable_wrapCallback = function(callback) {
		var parentPriorityLevel = currentPriorityLevel;
		return function() {
			var previousPriorityLevel = currentPriorityLevel;
			currentPriorityLevel = parentPriorityLevel;
			try {
				return callback.apply(this, arguments);
			} finally {
				currentPriorityLevel = previousPriorityLevel;
			}
		};
	};
}));
// node_modules/scheduler/index.js
var require_scheduler = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = require_scheduler_production();
}));
// node_modules/react/cjs/react.production.js
/**
* @license React
* react.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
	var REACT_PORTAL_TYPE = Symbol.for("react.portal");
	var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
	var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
	var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
	var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
	var REACT_CONTEXT_TYPE = Symbol.for("react.context");
	var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
	var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
	var REACT_MEMO_TYPE = Symbol.for("react.memo");
	var REACT_LAZY_TYPE = Symbol.for("react.lazy");
	var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
	var REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition");
	var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
	function getIteratorFn(maybeIterable) {
		if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
		maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
		return "function" === typeof maybeIterable ? maybeIterable : null;
	}
	var ReactNoopUpdateQueue = {
		isMounted: function() {
			return !1;
		},
		enqueueForceUpdate: function() {},
		enqueueReplaceState: function() {},
		enqueueSetState: function() {}
	};
	var assign = Object.assign;
	var emptyObject = {};
	function Component(props, context, updater) {
		this.props = props;
		this.context = context;
		this.refs = emptyObject;
		this.updater = updater || ReactNoopUpdateQueue;
	}
	Component.prototype.isReactComponent = {};
	Component.prototype.setState = function(partialState, callback) {
		if ("object" !== typeof partialState && "function" !== typeof partialState && null != partialState) throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
		this.updater.enqueueSetState(this, partialState, callback, "setState");
	};
	Component.prototype.forceUpdate = function(callback) {
		this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
	};
	function ComponentDummy() {}
	ComponentDummy.prototype = Component.prototype;
	function PureComponent(props, context, updater) {
		this.props = props;
		this.context = context;
		this.refs = emptyObject;
		this.updater = updater || ReactNoopUpdateQueue;
	}
	var pureComponentPrototype = PureComponent.prototype = new ComponentDummy();
	pureComponentPrototype.constructor = PureComponent;
	assign(pureComponentPrototype, Component.prototype);
	pureComponentPrototype.isPureReactComponent = !0;
	var isArrayImpl = Array.isArray;
	function noop() {}
	var ReactSharedInternals = {
		H: null,
		A: null,
		T: null,
		S: null
	};
	var hasOwnProperty = Object.prototype.hasOwnProperty;
	function ReactElement(type, key, props) {
		var refProp = props.ref;
		return {
			$$typeof: REACT_ELEMENT_TYPE,
			type,
			key,
			ref: void 0 !== refProp ? refProp : null,
			props
		};
	}
	function cloneAndReplaceKey(oldElement, newKey) {
		return ReactElement(oldElement.type, newKey, oldElement.props);
	}
	function isValidElement(object) {
		return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
	}
	function escape(key) {
		var escaperLookup = {
			"=": "=0",
			":": "=2"
		};
		return "$" + key.replace(/[=:]/g, function(match) {
			return escaperLookup[match];
		});
	}
	var userProvidedKeyEscapeRegex = /\/+/g;
	function getElementKey(element, index) {
		return "object" === typeof element && null !== element && null != element.key ? escape("" + element.key) : index.toString(36);
	}
	function resolveThenable(thenable) {
		switch (thenable.status) {
			case "fulfilled": return thenable.value;
			case "rejected": throw thenable.reason;
			default: switch ("string" === typeof thenable.status ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(function(fulfilledValue) {
				"pending" === thenable.status && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
			}, function(error) {
				"pending" === thenable.status && (thenable.status = "rejected", thenable.reason = error);
			})), thenable.status) {
				case "fulfilled": return thenable.value;
				case "rejected": throw thenable.reason;
			}
		}
		throw thenable;
	}
	function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
		var type = typeof children;
		if ("undefined" === type || "boolean" === type) children = null;
		var invokeCallback = !1;
		if (null === children) invokeCallback = !0;
		else switch (type) {
			case "bigint":
			case "string":
			case "number":
				invokeCallback = !0;
				break;
			case "object": switch (children.$$typeof) {
				case REACT_ELEMENT_TYPE:
				case REACT_PORTAL_TYPE:
					invokeCallback = !0;
					break;
				case REACT_LAZY_TYPE: return invokeCallback = children._init, mapIntoArray(invokeCallback(children._payload), array, escapedPrefix, nameSoFar, callback);
			}
		}
		if (invokeCallback) return callback = callback(children), invokeCallback = "" === nameSoFar ? "." + getElementKey(children, 0) : nameSoFar, isArrayImpl(callback) ? (escapedPrefix = "", null != invokeCallback && (escapedPrefix = invokeCallback.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
			return c;
		})) : null != callback && (isValidElement(callback) && (callback = cloneAndReplaceKey(callback, escapedPrefix + (null == callback.key || children && children.key === callback.key ? "" : ("" + callback.key).replace(userProvidedKeyEscapeRegex, "$&/") + "/") + invokeCallback)), array.push(callback)), 1;
		invokeCallback = 0;
		var nextNamePrefix = "" === nameSoFar ? "." : nameSoFar + ":";
		if (isArrayImpl(children)) for (var i = 0; i < children.length; i++) nameSoFar = children[i], type = nextNamePrefix + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
		else if (i = getIteratorFn(children), "function" === typeof i) for (children = i.call(children), i = 0; !(nameSoFar = children.next()).done;) nameSoFar = nameSoFar.value, type = nextNamePrefix + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
		else if ("object" === type) {
			if ("function" === typeof children.then) return mapIntoArray(resolveThenable(children), array, escapedPrefix, nameSoFar, callback);
			array = String(children);
			throw Error("Objects are not valid as a React child (found: " + ("[object Object]" === array ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead.");
		}
		return invokeCallback;
	}
	function mapChildren(children, func, context) {
		if (null == children) return children;
		var result = [], count = 0;
		mapIntoArray(children, result, "", "", function(child) {
			return func.call(context, child, count++);
		});
		return result;
	}
	function lazyInitializer(payload) {
		if (-1 === payload._status) {
			var thenable = (0, payload._result)();
			thenable.then(function(moduleObject) {
				if (0 === payload._status || -1 === payload._status) payload._status = 1, payload._result = moduleObject, void 0 === thenable.status && (thenable.status = "fulfilled", thenable.value = moduleObject);
			}, function(error) {
				if (0 === payload._status || -1 === payload._status) payload._status = 2, payload._result = error, void 0 === thenable.status && (thenable.status = "rejected", thenable.reason = error);
			});
			-1 === payload._status && (payload._status = 0, payload._result = thenable);
		}
		if (1 === payload._status) return payload._result.default;
		throw payload._result;
	}
	var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
		if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
			var event = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
				error
			});
			if (!window.dispatchEvent(event)) return;
		} else if ("object" === typeof process && "function" === typeof process.emit) {
			process.emit("uncaughtException", error);
			return;
		}
		console.error(error);
	};
	function startTransition(scope) {
		var prevTransition = ReactSharedInternals.T, currentTransition = {};
		currentTransition.types = null !== prevTransition ? prevTransition.types : null;
		ReactSharedInternals.T = currentTransition;
		try {
			var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
			null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
			"object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && returnValue.then(noop, reportGlobalError);
		} catch (error) {
			reportGlobalError(error);
		} finally {
			null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
		}
	}
	function addTransitionType(type) {
		var transition = ReactSharedInternals.T;
		if (null !== transition) {
			var transitionTypes = transition.types;
			null === transitionTypes ? transition.types = [type] : -1 === transitionTypes.indexOf(type) && transitionTypes.push(type);
		} else startTransition(addTransitionType.bind(null, type));
	}
	var Children = {
		map: mapChildren,
		forEach: function(children, forEachFunc, forEachContext) {
			mapChildren(children, function() {
				forEachFunc.apply(this, arguments);
			}, forEachContext);
		},
		count: function(children) {
			var n = 0;
			mapChildren(children, function() {
				n++;
			});
			return n;
		},
		toArray: function(children) {
			return mapChildren(children, function(child) {
				return child;
			}) || [];
		},
		only: function(children) {
			if (!isValidElement(children)) throw Error("React.Children.only expected to receive a single React element child.");
			return children;
		}
	};
	exports.Activity = REACT_ACTIVITY_TYPE;
	exports.Children = Children;
	exports.Component = Component;
	exports.Fragment = REACT_FRAGMENT_TYPE;
	exports.Profiler = REACT_PROFILER_TYPE;
	exports.PureComponent = PureComponent;
	exports.StrictMode = REACT_STRICT_MODE_TYPE;
	exports.Suspense = REACT_SUSPENSE_TYPE;
	exports.ViewTransition = REACT_VIEW_TRANSITION_TYPE;
	exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
	exports.__COMPILER_RUNTIME = {
		__proto__: null,
		c: function(size) {
			return ReactSharedInternals.H.useMemoCache(size);
		}
	};
	exports.addTransitionType = addTransitionType;
	exports.cache = function(fn) {
		return function() {
			return fn.apply(null, arguments);
		};
	};
	exports.cacheSignal = function() {
		return null;
	};
	exports.cloneElement = function(element, config, children) {
		if (null === element || void 0 === element) throw Error("The argument must be a React element, but you passed " + element + ".");
		var props = assign({}, element.props), key = element.key;
		if (null != config) for (propName in void 0 !== config.key && (key = "" + config.key), config) !hasOwnProperty.call(config, propName) || "key" === propName || "__self" === propName || "__source" === propName || "ref" === propName && void 0 === config.ref || (props[propName] = config[propName]);
		var propName = arguments.length - 2;
		if (1 === propName) props.children = children;
		else if (1 < propName) {
			for (var childArray = Array(propName), i = 0; i < propName; i++) childArray[i] = arguments[i + 2];
			props.children = childArray;
		}
		return ReactElement(element.type, key, props);
	};
	exports.createContext = function(defaultValue) {
		defaultValue = {
			$$typeof: REACT_CONTEXT_TYPE,
			_currentValue: defaultValue,
			_currentValue2: defaultValue,
			_threadCount: 0,
			Provider: null,
			Consumer: null
		};
		defaultValue.Provider = defaultValue;
		defaultValue.Consumer = {
			$$typeof: REACT_CONSUMER_TYPE,
			_context: defaultValue
		};
		return defaultValue;
	};
	exports.createElement = function(type, config, children) {
		var propName, props = {}, key = null;
		if (null != config) for (propName in void 0 !== config.key && (key = "" + config.key), config) hasOwnProperty.call(config, propName) && "key" !== propName && "__self" !== propName && "__source" !== propName && (props[propName] = config[propName]);
		var childrenLength = arguments.length - 2;
		if (1 === childrenLength) props.children = children;
		else if (1 < childrenLength) {
			for (var childArray = Array(childrenLength), i = 0; i < childrenLength; i++) childArray[i] = arguments[i + 2];
			props.children = childArray;
		}
		if (type && type.defaultProps) for (propName in childrenLength = type.defaultProps, childrenLength) void 0 === props[propName] && (props[propName] = childrenLength[propName]);
		return ReactElement(type, key, props);
	};
	exports.createRef = function() {
		return { current: null };
	};
	exports.forwardRef = function(render) {
		return {
			$$typeof: REACT_FORWARD_REF_TYPE,
			render
		};
	};
	exports.isValidElement = isValidElement;
	exports.lazy = function(ctor) {
		return {
			$$typeof: REACT_LAZY_TYPE,
			_payload: {
				_status: -1,
				_result: ctor
			},
			_init: lazyInitializer
		};
	};
	exports.memo = function(type, compare) {
		return {
			$$typeof: REACT_MEMO_TYPE,
			type,
			compare: void 0 === compare ? null : compare
		};
	};
	exports.startTransition = startTransition;
	exports.unstable_useCacheRefresh = function() {
		return ReactSharedInternals.H.useCacheRefresh();
	};
	exports.use = function(usable) {
		return ReactSharedInternals.H.use(usable);
	};
	exports.useActionState = function(action, initialState, permalink) {
		return ReactSharedInternals.H.useActionState(action, initialState, permalink);
	};
	exports.useCallback = function(callback, deps) {
		return ReactSharedInternals.H.useCallback(callback, deps);
	};
	exports.useContext = function(Context) {
		return ReactSharedInternals.H.useContext(Context);
	};
	exports.useDebugValue = function() {};
	exports.useDeferredValue = function(value, initialValue) {
		return ReactSharedInternals.H.useDeferredValue(value, initialValue);
	};
	exports.useEffect = function(create, deps) {
		return ReactSharedInternals.H.useEffect(create, deps);
	};
	exports.useEffectEvent = function(callback) {
		return ReactSharedInternals.H.useEffectEvent(callback);
	};
	exports.useId = function() {
		return ReactSharedInternals.H.useId();
	};
	exports.useImperativeHandle = function(ref, create, deps) {
		return ReactSharedInternals.H.useImperativeHandle(ref, create, deps);
	};
	exports.useInsertionEffect = function(create, deps) {
		return ReactSharedInternals.H.useInsertionEffect(create, deps);
	};
	exports.useLayoutEffect = function(create, deps) {
		return ReactSharedInternals.H.useLayoutEffect(create, deps);
	};
	exports.useMemo = function(create, deps) {
		return ReactSharedInternals.H.useMemo(create, deps);
	};
	exports.useOptimistic = function(passthrough, reducer) {
		return ReactSharedInternals.H.useOptimistic(passthrough, reducer);
	};
	exports.useReducer = function(reducer, initialArg, init) {
		return ReactSharedInternals.H.useReducer(reducer, initialArg, init);
	};
	exports.useRef = function(initialValue) {
		return ReactSharedInternals.H.useRef(initialValue);
	};
	exports.useState = function(initialState) {
		return ReactSharedInternals.H.useState(initialState);
	};
	exports.useSyncExternalStore = function(subscribe, getSnapshot, getServerSnapshot) {
		return ReactSharedInternals.H.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
	};
	exports.useTransition = function() {
		return ReactSharedInternals.H.useTransition();
	};
	exports.version = "19.3.1";
}));
// node_modules/react/index.js
var require_react = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = require_react_production();
}));
// node_modules/react-dom/cjs/react-dom.production.js
/**
* @license React
* react-dom.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_dom_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var React = require_react();
	function formatProdErrorMessage(code) {
		var url = "https://react.dev/errors/" + code;
		if (1 < arguments.length) {
			url += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
		}
		return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function noop() {}
	var Internals = {
		d: {
			f: noop,
			r: function() {
				throw Error(formatProdErrorMessage(522));
			},
			D: noop,
			C: noop,
			L: noop,
			m: noop,
			X: noop,
			S: noop,
			M: noop
		},
		p: 0,
		findDOMNode: null
	};
	var REACT_PORTAL_TYPE = Symbol.for("react.portal");
	var REACT_RECOVERABLE_TYPE = Symbol.for("react.recoverable");
	var REACT_OPTIMISTIC_KEY = Symbol.for("react.optimistic_key");
	function createPortal$1(children, containerInfo, implementation) {
		var key = 3 < arguments.length && void 0 !== arguments[3] ? arguments[3] : null;
		return {
			$$typeof: REACT_PORTAL_TYPE,
			key: null == key ? null : key === REACT_OPTIMISTIC_KEY ? REACT_OPTIMISTIC_KEY : "" + key,
			children,
			containerInfo,
			implementation
		};
	}
	var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	function getCrossOriginStringAs(as, input) {
		if ("font" === as) return "";
		if ("string" === typeof input) return "use-credentials" === input ? input : "";
	}
	exports.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Internals;
	exports.browser = function(reason) {
		return {
			$$typeof: REACT_RECOVERABLE_TYPE,
			_reason: reason
		};
	};
	exports.createPortal = function(children, container) {
		var key = 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null;
		if (!container || 1 !== container.nodeType && 9 !== container.nodeType && 11 !== container.nodeType) throw Error(formatProdErrorMessage(299));
		return createPortal$1(children, container, null, key);
	};
	exports.flushSync = function(fn) {
		var previousTransition = ReactSharedInternals.T, previousUpdatePriority = Internals.p;
		try {
			if (ReactSharedInternals.T = null, Internals.p = 2, fn) return fn();
		} finally {
			ReactSharedInternals.T = previousTransition, Internals.p = previousUpdatePriority, Internals.d.f();
		}
	};
	exports.preconnect = function(href, options) {
		"string" === typeof href && (options ? (options = options.crossOrigin, options = "string" === typeof options ? "use-credentials" === options ? options : "" : void 0) : options = null, Internals.d.C(href, options));
	};
	exports.prefetchDNS = function(href) {
		"string" === typeof href && Internals.d.D(href);
	};
	exports.preinit = function(href, options) {
		if ("string" === typeof href && options && "string" === typeof options.as) {
			var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin), integrity = "string" === typeof options.integrity ? options.integrity : void 0, fetchPriority = "string" === typeof options.fetchPriority ? options.fetchPriority : void 0;
			"style" === as ? Internals.d.S(href, "string" === typeof options.precedence ? options.precedence : void 0, {
				crossOrigin,
				integrity,
				fetchPriority
			}) : "script" === as && Internals.d.X(href, {
				crossOrigin,
				integrity,
				fetchPriority,
				nonce: "string" === typeof options.nonce ? options.nonce : void 0
			});
		}
	};
	exports.preinitModule = function(href, options) {
		if ("string" === typeof href) if ("object" === typeof options && null !== options) {
			if (null == options.as || "script" === options.as) {
				var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
				Internals.d.M(href, {
					crossOrigin,
					integrity: "string" === typeof options.integrity ? options.integrity : void 0,
					nonce: "string" === typeof options.nonce ? options.nonce : void 0,
					fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0
				});
			}
		} else options ?? Internals.d.M(href);
	};
	exports.preload = function(href, options) {
		if ("string" === typeof href && "object" === typeof options && null !== options && "string" === typeof options.as) {
			var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
			Internals.d.L(href, as, {
				crossOrigin,
				integrity: "string" === typeof options.integrity ? options.integrity : void 0,
				nonce: "string" === typeof options.nonce ? options.nonce : void 0,
				type: "string" === typeof options.type ? options.type : void 0,
				fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0,
				referrerPolicy: "string" === typeof options.referrerPolicy ? options.referrerPolicy : void 0,
				imageSrcSet: "string" === typeof options.imageSrcSet ? options.imageSrcSet : void 0,
				imageSizes: "string" === typeof options.imageSizes ? options.imageSizes : void 0,
				media: "string" === typeof options.media ? options.media : void 0
			});
		}
	};
	exports.preloadModule = function(href, options) {
		if ("string" === typeof href) if (options) {
			var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
			Internals.d.m(href, {
				as: "string" === typeof options.as && "script" !== options.as ? options.as : void 0,
				crossOrigin,
				integrity: "string" === typeof options.integrity ? options.integrity : void 0,
				nonce: "string" === typeof options.nonce ? options.nonce : void 0,
				fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0
			});
		} else Internals.d.m(href);
	};
	exports.requestFormReset = function(form) {
		Internals.d.r(form);
	};
	exports.unstable_batchedUpdates = function(fn, a) {
		return fn(a);
	};
	exports.useFormState = function(action, initialState, permalink) {
		return ReactSharedInternals.H.useFormState(action, initialState, permalink);
	};
	exports.useFormStatus = function() {
		return ReactSharedInternals.H.useHostTransitionStatus();
	};
	exports.version = "19.3.1";
}));
// node_modules/react-dom/index.js
var require_react_dom = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	function checkDCE() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
		try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
		} catch (err) {
			console.error(err);
		}
	}
	checkDCE();
	module.exports = require_react_dom_production();
}));
// node_modules/react-dom/cjs/react-dom-client.production.js
/**
* @license React
* react-dom-client.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_dom_client_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scheduler = require_scheduler();
	var React = require_react();
	var ReactDOM = require_react_dom();
	function formatProdErrorMessage(code) {
		var url = "https://react.dev/errors/" + code;
		if (1 < arguments.length) {
			url += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
		}
		return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function isValidContainer(node) {
		return !(!node || 1 !== node.nodeType && 9 !== node.nodeType && 11 !== node.nodeType);
	}
	function getNearestMountedFiber(fiber) {
		for (var node = fiber, nextNode = node; nextNode && !nextNode.alternate;) node = nextNode, 0 !== (node.flags & 4098) && (fiber = node.return), nextNode = node.return;
		for (; node.return;) node = node.return;
		return 3 === node.tag ? fiber : null;
	}
	function getSuspenseInstanceFromFiber(fiber) {
		if (13 === fiber.tag) {
			var suspenseState = fiber.memoizedState;
			null === suspenseState && (fiber = fiber.alternate, null !== fiber && (suspenseState = fiber.memoizedState));
			if (null !== suspenseState) return suspenseState.dehydrated;
		}
		return null;
	}
	function getActivityInstanceFromFiber(fiber) {
		if (31 === fiber.tag) {
			var activityState = fiber.memoizedState;
			null === activityState && (fiber = fiber.alternate, null !== fiber && (activityState = fiber.memoizedState));
			if (null !== activityState) return activityState.dehydrated;
		}
		return null;
	}
	function assertIsMounted(fiber) {
		if (getNearestMountedFiber(fiber) !== fiber) throw Error(formatProdErrorMessage(188));
	}
	function findCurrentFiberUsingSlowPath(fiber) {
		var alternate = fiber.alternate;
		if (!alternate) {
			alternate = getNearestMountedFiber(fiber);
			if (null === alternate) throw Error(formatProdErrorMessage(188));
			return alternate !== fiber ? null : fiber;
		}
		for (var a = fiber, b = alternate;;) {
			var parentA = a.return;
			if (null === parentA) break;
			var parentB = parentA.alternate;
			if (null === parentB) {
				b = parentA.return;
				if (null !== b) {
					a = b;
					continue;
				}
				break;
			}
			if (parentA.child === parentB.child) {
				for (parentB = parentA.child; parentB;) {
					if (parentB === a) return assertIsMounted(parentA), fiber;
					if (parentB === b) return assertIsMounted(parentA), alternate;
					parentB = parentB.sibling;
				}
				throw Error(formatProdErrorMessage(188));
			}
			if (a.return !== b.return) a = parentA, b = parentB;
			else {
				for (var didFindChild = !1, child$0 = parentA.child; child$0;) {
					if (child$0 === a) {
						didFindChild = !0;
						a = parentA;
						b = parentB;
						break;
					}
					if (child$0 === b) {
						didFindChild = !0;
						b = parentA;
						a = parentB;
						break;
					}
					child$0 = child$0.sibling;
				}
				if (!didFindChild) {
					for (child$0 = parentB.child; child$0;) {
						if (child$0 === a) {
							didFindChild = !0;
							a = parentB;
							b = parentA;
							break;
						}
						if (child$0 === b) {
							didFindChild = !0;
							b = parentB;
							a = parentA;
							break;
						}
						child$0 = child$0.sibling;
					}
					if (!didFindChild) throw Error(formatProdErrorMessage(189));
				}
			}
			if (a.alternate !== b) throw Error(formatProdErrorMessage(190));
		}
		if (3 !== a.tag) throw Error(formatProdErrorMessage(188));
		return a.stateNode.current === a ? fiber : alternate;
	}
	function findCurrentHostFiberImpl(node) {
		var tag = node.tag;
		if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return node;
		for (node = node.child; null !== node;) {
			tag = findCurrentHostFiberImpl(node);
			if (null !== tag) return tag;
			node = node.sibling;
		}
		return null;
	}
	function traverseVisibleInstancesAndTextInstances(child, searchWithinHosts, fn, a, b, c) {
		for (; null !== child;) {
			if ((5 === child.tag || 27 === child.tag || 6 === child.tag) && fn(child, a, b, c) || (22 !== child.tag || null === child.memoizedState) && (searchWithinHosts || 5 !== child.tag && 27 !== child.tag) && traverseVisibleInstancesAndTextInstances(child.child, searchWithinHosts, fn, a, b, c)) return !0;
			child = child.sibling;
		}
		return !1;
	}
	function getFragmentParentInstanceOrContainerFiber(fiber) {
		for (fiber = fiber.return; null !== fiber;) {
			if (3 === fiber.tag || 5 === fiber.tag || 27 === fiber.tag) return fiber;
			fiber = fiber.return;
		}
		return null;
	}
	function fiberIsPortaledIntoHost(fiber) {
		var foundPortalParent = !1;
		for (fiber = fiber.return; null !== fiber;) {
			4 === fiber.tag && (foundPortalParent = !0);
			if (3 === fiber.tag || 5 === fiber.tag || 27 === fiber.tag) break;
			fiber = fiber.return;
		}
		return foundPortalParent;
	}
	function getFragmentInstanceOrTextInstanceSiblings(fiber) {
		var result = [null, null], parentHostFiber = getFragmentParentInstanceOrContainerFiber(fiber);
		if (null === parentHostFiber) return result;
		findFragmentInstanceOrTextInstanceSiblings(result, fiber, parentHostFiber.child, { foundSelf: !1 });
		return result;
	}
	function findFragmentInstanceOrTextInstanceSiblings(result, self, child, state) {
		for (; null !== child;) {
			if (child === self) state.foundSelf = !0;
			else if (5 === child.tag || 27 === child.tag || 6 === child.tag) {
				if (state.foundSelf) return result[1] = child, !0;
				result[0] = child;
			} else if ((22 !== child.tag || null === child.memoizedState) && findFragmentInstanceOrTextInstanceSiblings(result, self, child.child, state)) return !0;
			child = child.sibling;
		}
		return !1;
	}
	function getInstanceFromHostFiber(fiber) {
		switch (fiber.tag) {
			case 5:
			case 27:
			case 6: return fiber.stateNode;
			case 3: return fiber.stateNode.containerInfo;
			default: throw Error(formatProdErrorMessage(559));
		}
	}
	var searchTarget = null;
	var searchBoundary = null;
	function isFiberPrecedingCheck(child, target, boundary) {
		return child === boundary ? !0 : child === target ? (searchTarget = child, !0) : !1;
	}
	function isFiberFollowingCheck(child, target, boundary) {
		return child === boundary ? (searchBoundary = child, !1) : child === target ? (null !== searchBoundary && (searchTarget = child), !0) : !1;
	}
	function getParentForFragmentAncestors(inst) {
		if (null === inst) return null;
		do
			inst = null === inst ? null : inst.return;
		while (inst && 5 !== inst.tag && 27 !== inst.tag && 3 !== inst.tag);
		return inst ? inst : null;
	}
	function getLowestCommonAncestor(instA, instB, getParent) {
		for (var depthA = 0, tempA = instA; tempA; tempA = getParent(tempA)) depthA++;
		tempA = 0;
		for (var tempB = instB; tempB; tempB = getParent(tempB)) tempA++;
		for (; 0 < depthA - tempA;) instA = getParent(instA), depthA--;
		for (; 0 < tempA - depthA;) instB = getParent(instB), tempA--;
		for (; depthA--;) {
			if (instA === instB || null !== instB && instA === instB.alternate) return instA;
			instA = getParent(instA);
			instB = getParent(instB);
		}
		return null;
	}
	var assign = Object.assign;
	var REACT_LEGACY_ELEMENT_TYPE = Symbol.for("react.element");
	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
	var REACT_PORTAL_TYPE = Symbol.for("react.portal");
	var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
	var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
	var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
	var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
	var REACT_CONTEXT_TYPE = Symbol.for("react.context");
	var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
	var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
	var REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list");
	var REACT_MEMO_TYPE = Symbol.for("react.memo");
	var REACT_LAZY_TYPE = Symbol.for("react.lazy");
	var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
	var REACT_LEGACY_HIDDEN_TYPE = Symbol.for("react.legacy_hidden");
	var REACT_MEMO_CACHE_SENTINEL = Symbol.for("react.memo_cache_sentinel");
	var REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition");
	var REACT_RECOVERABLE_TYPE = Symbol.for("react.recoverable");
	var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
	function getIteratorFn(maybeIterable) {
		if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
		maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
		return "function" === typeof maybeIterable ? maybeIterable : null;
	}
	var REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference");
	function getComponentNameFromType(type) {
		if (null == type) return null;
		if ("function" === typeof type) return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
		if ("string" === typeof type) return type;
		switch (type) {
			case REACT_FRAGMENT_TYPE: return "Fragment";
			case REACT_PROFILER_TYPE: return "Profiler";
			case REACT_STRICT_MODE_TYPE: return "StrictMode";
			case REACT_SUSPENSE_TYPE: return "Suspense";
			case REACT_SUSPENSE_LIST_TYPE: return "SuspenseList";
			case REACT_ACTIVITY_TYPE: return "Activity";
			case REACT_VIEW_TRANSITION_TYPE: return "ViewTransition";
		}
		if ("object" === typeof type) switch (type.$$typeof) {
			case REACT_PORTAL_TYPE: return "Portal";
			case REACT_CONTEXT_TYPE: return type.displayName || "Context";
			case REACT_CONSUMER_TYPE: return (type._context.displayName || "Context") + ".Consumer";
			case REACT_FORWARD_REF_TYPE:
				var innerType = type.render;
				type = type.displayName;
				type || (type = innerType.displayName || innerType.name || "", type = "" !== type ? "ForwardRef(" + type + ")" : "ForwardRef");
				return type;
			case REACT_MEMO_TYPE: return innerType = type.displayName || null, null !== innerType ? innerType : getComponentNameFromType(type.type) || "Memo";
			case REACT_LAZY_TYPE:
				innerType = type._payload;
				type = type._init;
				try {
					return getComponentNameFromType(type(innerType));
				} catch (x) {}
		}
		return null;
	}
	var isArrayImpl = Array.isArray;
	var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	var ReactDOMSharedInternals = ReactDOM.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	var sharedNotPendingObject = {
		pending: !1,
		data: null,
		method: null,
		action: null
	};
	var valueStack = [];
	var index = -1;
	function createCursor(defaultValue) {
		return { current: defaultValue };
	}
	function pop(cursor) {
		0 > index || (cursor.current = valueStack[index], valueStack[index] = null, index--);
	}
	function push(cursor, value) {
		index++;
		valueStack[index] = cursor.current;
		cursor.current = value;
	}
	var contextStackCursor = createCursor(null);
	var contextFiberStackCursor = createCursor(null);
	var rootInstanceStackCursor = createCursor(null);
	var hostTransitionProviderCursor = createCursor(null);
	function pushHostContainer(fiber, nextRootInstance) {
		push(rootInstanceStackCursor, nextRootInstance);
		push(contextFiberStackCursor, fiber);
		push(contextStackCursor, null);
		switch (nextRootInstance.nodeType) {
			case 9:
			case 11:
				fiber = (fiber = nextRootInstance.documentElement) ? (fiber = fiber.namespaceURI) ? getOwnHostContext(fiber) : 0 : 0;
				break;
			default: if (fiber = nextRootInstance.tagName, nextRootInstance = nextRootInstance.namespaceURI) nextRootInstance = getOwnHostContext(nextRootInstance), fiber = getChildHostContextProd(nextRootInstance, fiber);
			else switch (fiber) {
				case "svg":
					fiber = 1;
					break;
				case "math":
					fiber = 2;
					break;
				default: fiber = 0;
			}
		}
		pop(contextStackCursor);
		push(contextStackCursor, fiber);
	}
	function popHostContainer() {
		pop(contextStackCursor);
		pop(contextFiberStackCursor);
		pop(rootInstanceStackCursor);
	}
	function pushHostContext(fiber) {
		var stateHook = fiber.memoizedState;
		null !== stateHook && (HostTransitionContext._currentValue = stateHook.memoizedState, push(hostTransitionProviderCursor, fiber));
		stateHook = contextStackCursor.current;
		var JSCompiler_inline_result = getChildHostContextProd(stateHook, fiber.type);
		stateHook !== JSCompiler_inline_result && (push(contextFiberStackCursor, fiber), push(contextStackCursor, JSCompiler_inline_result));
	}
	function popHostContext(fiber) {
		contextFiberStackCursor.current === fiber && (pop(contextStackCursor), pop(contextFiberStackCursor));
		hostTransitionProviderCursor.current === fiber && (pop(hostTransitionProviderCursor), HostTransitionContext._currentValue = sharedNotPendingObject);
	}
	var prefix;
	var suffix;
	function describeBuiltInComponentFrame(name) {
		if (void 0 === prefix) try {
			throw Error();
		} catch (x) {
			var match = x.stack.trim().match(/\n( *(at )?)/);
			prefix = match && match[1] || "";
			suffix = -1 < x.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < x.stack.indexOf("@") ? "@unknown:0:0" : "";
		}
		return "\n" + prefix + name + suffix;
	}
	var reentry = !1;
	function describeNativeComponentFrame(fn, construct) {
		if (!fn || reentry) return "";
		reentry = !0;
		var previousPrepareStackTrace = Error.prepareStackTrace;
		Error.prepareStackTrace = void 0;
		try {
			var RunInRootFrame = { DetermineComponentFrameRoot: function() {
				try {
					if (construct) {
						var Fake = function() {
							throw Error();
						};
						Object.defineProperty(Fake.prototype, "props", { set: function() {
							throw Error();
						} });
						if ("object" === typeof Reflect && Reflect.construct) {
							try {
								Reflect.construct(Fake, []);
							} catch (x) {
								var control = x;
							}
							Reflect.construct(fn, [], Fake);
						} else {
							try {
								Fake.call();
							} catch (x$1) {
								control = x$1;
							}
							Fake = !1;
							try {
								var prevProps = Object.getOwnPropertyDescriptor(fn.prototype, "props");
								Object.defineProperty(fn.prototype, "props", {
									configurable: !0,
									set: function() {
										throw Error();
									}
								});
								Fake = !0;
								new fn();
							} finally {
								Fake && (void 0 !== prevProps ? Object.defineProperty(fn.prototype, "props", prevProps) : delete fn.prototype.props);
							}
						}
					} else {
						try {
							throw Error();
						} catch (x$2) {
							control = x$2;
						}
						(Fake = fn()) && "function" === typeof Fake.catch && Fake.catch(function() {});
					}
				} catch (sample) {
					if (sample && control && "string" === typeof sample.stack) return [sample.stack, control.stack];
				}
				return [null, null];
			} };
			RunInRootFrame.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
			var namePropDescriptor = Object.getOwnPropertyDescriptor(RunInRootFrame.DetermineComponentFrameRoot, "name");
			namePropDescriptor && namePropDescriptor.configurable && Object.defineProperty(RunInRootFrame.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
			var _RunInRootFrame$Deter = RunInRootFrame.DetermineComponentFrameRoot(), sampleStack = _RunInRootFrame$Deter[0], controlStack = _RunInRootFrame$Deter[1];
			if (sampleStack && controlStack) {
				var sampleLines = sampleStack.split("\n"), controlLines = controlStack.split("\n");
				for (namePropDescriptor = RunInRootFrame = 0; RunInRootFrame < sampleLines.length && !sampleLines[RunInRootFrame].includes("DetermineComponentFrameRoot");) RunInRootFrame++;
				for (; namePropDescriptor < controlLines.length && !controlLines[namePropDescriptor].includes("DetermineComponentFrameRoot");) namePropDescriptor++;
				if (RunInRootFrame === sampleLines.length || namePropDescriptor === controlLines.length) for (RunInRootFrame = sampleLines.length - 1, namePropDescriptor = controlLines.length - 1; 1 <= RunInRootFrame && 0 <= namePropDescriptor && sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor];) namePropDescriptor--;
				for (; 1 <= RunInRootFrame && 0 <= namePropDescriptor; RunInRootFrame--, namePropDescriptor--) if (sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
					if (1 !== RunInRootFrame || 1 !== namePropDescriptor) do
						if (RunInRootFrame--, namePropDescriptor--, 0 > namePropDescriptor || sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
							var frame = "\n" + sampleLines[RunInRootFrame].replace(" at new ", " at ");
							fn.displayName && frame.includes("<anonymous>") && (frame = frame.replace("<anonymous>", fn.displayName));
							return frame;
						}
					while (1 <= RunInRootFrame && 0 <= namePropDescriptor);
					break;
				}
			}
		} finally {
			reentry = !1, Error.prepareStackTrace = previousPrepareStackTrace;
		}
		return (previousPrepareStackTrace = fn ? fn.displayName || fn.name : "") ? describeBuiltInComponentFrame(previousPrepareStackTrace) : "";
	}
	function describeFiber(fiber, childFiber) {
		switch (fiber.tag) {
			case 26:
			case 27:
			case 5: return describeBuiltInComponentFrame(fiber.type);
			case 16: return describeBuiltInComponentFrame("Lazy");
			case 13: return fiber.child !== childFiber && null !== childFiber ? describeBuiltInComponentFrame("Suspense Fallback") : describeBuiltInComponentFrame("Suspense");
			case 19: return describeBuiltInComponentFrame("SuspenseList");
			case 0:
			case 15: return describeNativeComponentFrame(fiber.type, !1);
			case 11: return describeNativeComponentFrame(fiber.type.render, !1);
			case 1: return describeNativeComponentFrame(fiber.type, !0);
			case 31: return describeBuiltInComponentFrame("Activity");
			case 30: return describeBuiltInComponentFrame("ViewTransition");
			default: return "";
		}
	}
	function getStackByFiberInDevAndProd(workInProgress) {
		try {
			var info = "", previous = null;
			do
				info += describeFiber(workInProgress, previous), previous = workInProgress, workInProgress = workInProgress.return;
			while (workInProgress);
			return info;
		} catch (x) {
			return "\nError generating stack: " + x.message + "\n" + x.stack;
		}
	}
	var hasOwnProperty = Object.prototype.hasOwnProperty;
	var scheduleCallback$3 = Scheduler.unstable_scheduleCallback;
	var cancelCallback$1 = Scheduler.unstable_cancelCallback;
	var shouldYield = Scheduler.unstable_shouldYield;
	var requestPaint = Scheduler.unstable_requestPaint;
	var now = Scheduler.unstable_now;
	var getCurrentPriorityLevel = Scheduler.unstable_getCurrentPriorityLevel;
	var ImmediatePriority = Scheduler.unstable_ImmediatePriority;
	var UserBlockingPriority = Scheduler.unstable_UserBlockingPriority;
	var NormalPriority$1 = Scheduler.unstable_NormalPriority;
	var LowPriority = Scheduler.unstable_LowPriority;
	var IdlePriority = Scheduler.unstable_IdlePriority;
	var log$1 = Scheduler.log;
	var unstable_setDisableYieldValue = Scheduler.unstable_setDisableYieldValue;
	var rendererID = null;
	var injectedHook = null;
	function setIsStrictModeForDevtools(newIsStrictMode) {
		"function" === typeof log$1 && unstable_setDisableYieldValue(newIsStrictMode);
		if (injectedHook && "function" === typeof injectedHook.setStrictMode) try {
			injectedHook.setStrictMode(rendererID, newIsStrictMode);
		} catch (err) {}
	}
	var clz32 = Math.clz32 ? Math.clz32 : clz32Fallback;
	var log = Math.log;
	var LN2 = Math.LN2;
	function clz32Fallback(x) {
		x >>>= 0;
		return 0 === x ? 32 : 31 - (log(x) / LN2 | 0) | 0;
	}
	var nextTransitionUpdateLane = 256;
	var nextTransitionDeferredLane = 262144;
	var nextRetryLane = 4194304;
	function getHighestPriorityLanes(lanes) {
		var pendingSyncLanes = lanes & 42;
		if (0 !== pendingSyncLanes) return pendingSyncLanes;
		switch (lanes & -lanes) {
			case 1: return 1;
			case 2: return 2;
			case 4: return 4;
			case 8: return 8;
			case 16: return 16;
			case 32: return 32;
			case 64: return 64;
			case 128: return 128;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072: return lanes & -lanes;
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return lanes & 3932160;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return lanes & 62914560;
			case 67108864: return 67108864;
			case 0x8000000: return 0x8000000;
			case 268435456: return 268435456;
			case 536870912: return 536870912;
			case 0x40000000: return 0;
			default: return lanes;
		}
	}
	function getNextLanes(root, wipLanes, rootHasPendingCommit) {
		var pendingLanes = root.pendingLanes;
		if (0 === pendingLanes) return 0;
		var nextLanes = 0, suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes;
		root = root.warmLanes;
		var nonIdlePendingLanes = pendingLanes & 0x7ffffff;
		0 !== nonIdlePendingLanes ? (pendingLanes = nonIdlePendingLanes & ~suspendedLanes, 0 !== pendingLanes ? nextLanes = getHighestPriorityLanes(pendingLanes) : (pingedLanes &= nonIdlePendingLanes, 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = nonIdlePendingLanes & ~root, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))))) : (nonIdlePendingLanes = pendingLanes & ~suspendedLanes, 0 !== nonIdlePendingLanes ? nextLanes = getHighestPriorityLanes(nonIdlePendingLanes) : 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = pendingLanes & ~root, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))));
		return 0 === nextLanes ? 0 : 0 !== wipLanes && wipLanes !== nextLanes && 0 === (wipLanes & suspendedLanes) && (suspendedLanes = nextLanes & -nextLanes, rootHasPendingCommit = wipLanes & -wipLanes, suspendedLanes >= rootHasPendingCommit || 32 === suspendedLanes && 0 !== (rootHasPendingCommit & 4194048)) ? wipLanes : nextLanes;
	}
	function checkIfRootIsPrerendering(root, renderLanes) {
		return 0 === (root.pendingLanes & ~(root.suspendedLanes & ~root.pingedLanes) & renderLanes);
	}
	function getEntangledLanes(root, renderLanes) {
		0 !== (renderLanes & 8) && (renderLanes |= renderLanes & 32);
		var allEntangledLanes = root.entangledLanes;
		if (0 !== allEntangledLanes) for (root = root.entanglements, allEntangledLanes &= renderLanes; 0 < allEntangledLanes;) {
			var index$4 = 31 - clz32(allEntangledLanes), lane = 1 << index$4;
			renderLanes |= root[index$4];
			allEntangledLanes &= ~lane;
		}
		return renderLanes;
	}
	function computeExpirationTime(lane, currentTime) {
		switch (lane) {
			case 1:
			case 2:
			case 4:
			case 8:
			case 64: return currentTime + 250;
			case 16:
			case 32:
			case 128:
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return currentTime + 5e3;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return -1;
			case 67108864:
			case 0x8000000:
			case 268435456:
			case 536870912:
			case 0x40000000: return -1;
			default: return -1;
		}
	}
	function claimNextRetryLane() {
		var lane = nextRetryLane;
		nextRetryLane <<= 1;
		0 === (nextRetryLane & 62914560) && (nextRetryLane = 4194304);
		return lane;
	}
	function createLaneMap(initial) {
		for (var laneMap = [], i = 0; 31 > i; i++) laneMap.push(initial);
		return laneMap;
	}
	function markRootUpdated$1(root, updateLane) {
		root.pendingLanes |= updateLane;
		268435456 !== updateLane && (root.suspendedLanes = 0, root.pingedLanes = 0, root.warmLanes = 0);
	}
	function markRootFinished(root, finishedLanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes) {
		var previouslyPendingLanes = root.pendingLanes;
		root.pendingLanes = remainingLanes;
		root.suspendedLanes = 0;
		root.pingedLanes = 0;
		root.warmLanes = 0;
		root.expiredLanes &= remainingLanes;
		root.entangledLanes &= remainingLanes;
		root.errorRecoveryDisabledLanes &= remainingLanes;
		root.shellSuspendCounter = 0;
		var entanglements = root.entanglements, expirationTimes = root.expirationTimes, hiddenUpdates = root.hiddenUpdates;
		for (remainingLanes = previouslyPendingLanes & ~remainingLanes; 0 < remainingLanes;) {
			var index$7 = 31 - clz32(remainingLanes), lane = 1 << index$7;
			entanglements[index$7] = 0;
			expirationTimes[index$7] = -1;
			var hiddenUpdatesForLane = hiddenUpdates[index$7];
			if (null !== hiddenUpdatesForLane) for (hiddenUpdates[index$7] = null, index$7 = 0; index$7 < hiddenUpdatesForLane.length; index$7++) {
				var update = hiddenUpdatesForLane[index$7];
				null !== update && (update.lane &= -536870913);
			}
			remainingLanes &= ~lane;
		}
		0 !== spawnedLane && markSpawnedDeferredLane(root, spawnedLane, 0);
		0 !== suspendedRetryLanes && 0 === updatedLanes && 0 !== root.tag && (root.suspendedLanes |= suspendedRetryLanes & ~(previouslyPendingLanes & ~finishedLanes));
	}
	function markSpawnedDeferredLane(root, spawnedLane, entangledLanes) {
		root.pendingLanes |= spawnedLane;
		root.suspendedLanes &= ~spawnedLane;
		var spawnedLaneIndex = 31 - clz32(spawnedLane);
		root.entangledLanes |= spawnedLane;
		root.entanglements[spawnedLaneIndex] = root.entanglements[spawnedLaneIndex] | 0x40000000 | entangledLanes & 261930;
	}
	function markRootEntangled(root, entangledLanes) {
		var rootEntangledLanes = root.entangledLanes |= entangledLanes;
		for (root = root.entanglements; rootEntangledLanes;) {
			var index$8 = 31 - clz32(rootEntangledLanes), lane = 1 << index$8;
			lane & entangledLanes | root[index$8] & entangledLanes && (root[index$8] |= entangledLanes);
			rootEntangledLanes &= ~lane;
		}
	}
	function getBumpedLaneForHydration(root, renderLanes) {
		var renderLane = renderLanes & -renderLanes;
		renderLane = 0 !== (renderLane & 42) ? 1 : getBumpedLaneForHydrationByLane(renderLane);
		return 0 !== (renderLane & (root.suspendedLanes | renderLanes)) ? 0 : renderLane;
	}
	function getBumpedLaneForHydrationByLane(lane) {
		switch (lane) {
			case 2:
				lane = 1;
				break;
			case 8:
				lane = 4;
				break;
			case 32:
				lane = 16;
				break;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152:
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432:
				lane = 128;
				break;
			case 268435456:
				lane = 0x8000000;
				break;
			default: lane = 0;
		}
		return lane;
	}
	function lanesToEventPriority(lanes) {
		lanes &= -lanes;
		return 2 < lanes ? 8 < lanes ? 0 !== (lanes & 0x7ffffff) ? 32 : 268435456 : 8 : 2;
	}
	function resolveUpdatePriority() {
		var updatePriority = ReactDOMSharedInternals.p;
		if (0 !== updatePriority) return updatePriority;
		updatePriority = window.event;
		return void 0 === updatePriority ? 32 : getEventPriority(updatePriority.type);
	}
	function runWithPriority(priority, fn) {
		var previousPriority = ReactDOMSharedInternals.p;
		try {
			return ReactDOMSharedInternals.p = priority, fn();
		} finally {
			ReactDOMSharedInternals.p = previousPriority;
		}
	}
	var randomKey = Math.random().toString(36).slice(2);
	var internalInstanceKey = "__reactFiber$" + randomKey;
	var internalPropsKey = "__reactProps$" + randomKey;
	var internalContainerInstanceKey = "__reactContainer$" + randomKey;
	var internalEventHandlersKey = "__reactEvents$" + randomKey;
	var internalEventHandlerListenersKey = "__reactListeners$" + randomKey;
	var internalEventHandlesSetKey = "__reactHandles$" + randomKey;
	var internalRootNodeResourcesKey = "__reactResources$" + randomKey;
	var internalHoistableMarker = "__reactMarker$" + randomKey;
	var internalLoadPendingKey = "__reactLoad$" + randomKey;
	function detachDeletedInstance(node) {
		delete node[internalInstanceKey];
		delete node[internalPropsKey];
		delete node[internalEventHandlerListenersKey];
		delete node[internalEventHandlesSetKey];
	}
	function getClosestInstanceFromNode(targetNode) {
		var targetInst;
		if (targetInst = targetNode[internalInstanceKey]) return targetInst;
		for (var parentNode = targetNode.parentNode; parentNode;) {
			if (targetInst = parentNode[internalContainerInstanceKey] || parentNode[internalInstanceKey]) {
				parentNode = targetInst.alternate;
				if (null !== targetInst.child || null !== parentNode && null !== parentNode.child) for (targetNode = getParentHydrationBoundary(targetNode); null !== targetNode;) {
					if (parentNode = targetNode[internalInstanceKey]) return parentNode;
					targetNode = getParentHydrationBoundary(targetNode);
				}
				return targetInst;
			}
			targetNode = parentNode;
			parentNode = targetNode.parentNode;
		}
		return null;
	}
	function getInstanceFromNode(node) {
		if (node = node[internalInstanceKey] || node[internalContainerInstanceKey]) {
			var tag = node.tag;
			if (5 === tag || 6 === tag || 13 === tag || 31 === tag || 26 === tag || 27 === tag || 3 === tag) return node;
		}
		return null;
	}
	function getNodeFromInstance(inst) {
		var tag = inst.tag;
		if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return inst.stateNode;
		throw Error(formatProdErrorMessage(33));
	}
	function getResourcesFromRoot(root) {
		var resources = root[internalRootNodeResourcesKey];
		resources || (resources = root[internalRootNodeResourcesKey] = {
			hoistableStyles: /* @__PURE__ */ new Map(),
			hoistableScripts: /* @__PURE__ */ new Map()
		});
		return resources;
	}
	function markNodeAsHoistable(node) {
		node[internalHoistableMarker] = !0;
	}
	function clearPendingLoadOnNode(node) {
		node[internalLoadPendingKey] = void 0;
	}
	var allNativeEvents = /* @__PURE__ */ new Set();
	var registrationNameDependencies = {};
	function registerTwoPhaseEvent(registrationName, dependencies) {
		registerDirectEvent(registrationName, dependencies);
		registerDirectEvent(registrationName + "Capture", dependencies);
	}
	function registerDirectEvent(registrationName, dependencies) {
		registrationNameDependencies[registrationName] = dependencies;
		for (registrationName = 0; registrationName < dependencies.length; registrationName++) allNativeEvents.add(dependencies[registrationName]);
	}
	var VALID_ATTRIBUTE_NAME_REGEX = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$");
	var illegalAttributeNameCache = {};
	var validatedAttributeNameCache = {};
	function isAttributeNameSafe(attributeName) {
		if (hasOwnProperty.call(validatedAttributeNameCache, attributeName)) return !0;
		if (hasOwnProperty.call(illegalAttributeNameCache, attributeName)) return !1;
		if (VALID_ATTRIBUTE_NAME_REGEX.test(attributeName)) return validatedAttributeNameCache[attributeName] = !0;
		illegalAttributeNameCache[attributeName] = !0;
		return !1;
	}
	var viewTransitionMutationContext = !1;
	function pushMutationContext() {
		var prev = viewTransitionMutationContext;
		viewTransitionMutationContext = !1;
		return prev;
	}
	function setValueForAttribute(node, name, value) {
		if (isAttributeNameSafe(name)) if (null === value) node.removeAttribute(name);
		else {
			switch (typeof value) {
				case "undefined":
				case "function":
				case "symbol":
					node.removeAttribute(name);
					return;
				case "boolean":
					var prefix$10 = name.toLowerCase().slice(0, 5);
					if ("data-" !== prefix$10 && "aria-" !== prefix$10) {
						node.removeAttribute(name);
						return;
					}
			}
			node.setAttribute(name, value);
		}
	}
	function setValueForKnownAttribute(node, name, value) {
		if (null === value) node.removeAttribute(name);
		else {
			switch (typeof value) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					node.removeAttribute(name);
					return;
			}
			node.setAttribute(name, value);
		}
	}
	function setValueForNamespacedAttribute(node, namespace, name, value) {
		if (null === value) node.removeAttribute(name);
		else {
			switch (typeof value) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					node.removeAttribute(name);
					return;
			}
			node.setAttributeNS(namespace, name, value);
		}
	}
	function getToStringValue(value) {
		switch (typeof value) {
			case "bigint":
			case "boolean":
			case "number":
			case "string":
			case "undefined": return value;
			case "object": return value;
			default: return "";
		}
	}
	function isCheckable(elem) {
		var type = elem.type;
		return (elem = elem.nodeName) && "input" === elem.toLowerCase() && ("checkbox" === type || "radio" === type);
	}
	function trackValueOnNode(node, valueField, currentValue) {
		var descriptor = Object.getOwnPropertyDescriptor(node.constructor.prototype, valueField);
		if (!node.hasOwnProperty(valueField) && "undefined" !== typeof descriptor && "function" === typeof descriptor.get && "function" === typeof descriptor.set) {
			var get = descriptor.get, set = descriptor.set;
			Object.defineProperty(node, valueField, {
				configurable: !0,
				get: function() {
					return get.call(this);
				},
				set: function(value) {
					currentValue = "" + value;
					set.call(this, value);
				}
			});
			Object.defineProperty(node, valueField, { enumerable: descriptor.enumerable });
			return {
				getValue: function() {
					return currentValue;
				},
				setValue: function(value) {
					currentValue = "" + value;
				},
				stopTracking: function() {
					node._valueTracker = null;
					delete node[valueField];
				}
			};
		}
	}
	function track(node) {
		if (!node._valueTracker) {
			var valueField = isCheckable(node) ? "checked" : "value";
			node._valueTracker = trackValueOnNode(node, valueField, "" + node[valueField]);
		}
	}
	function updateValueIfChanged(node) {
		if (!node) return !1;
		var tracker = node._valueTracker;
		if (!tracker) return !0;
		var lastValue = tracker.getValue();
		var value = "";
		node && (value = isCheckable(node) ? node.checked ? "true" : "false" : node.value);
		node = value;
		return node !== lastValue ? (tracker.setValue(node), !0) : !1;
	}
	var escapeSelectorAttributeValueInsideDoubleQuotesRegex = /[\n"\\]/g;
	function escapeSelectorAttributeValueInsideDoubleQuotes(value) {
		return value.replace(escapeSelectorAttributeValueInsideDoubleQuotesRegex, function(ch) {
			return "\\" + ch.charCodeAt(0).toString(16) + " ";
		});
	}
	function updateInput(element, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name) {
		element.name = "";
		null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type ? element.type = type : element.removeAttribute("type");
		if (null != value) if ("number" === type) {
			if (0 === value && "" === element.value || element.value != value) element.value = "" + getToStringValue(value);
		} else element.value !== "" + getToStringValue(value) && (element.value = "" + getToStringValue(value));
		else "submit" !== type && "reset" !== type || element.removeAttribute("value");
		null != value ? "number" === type && element.value == value ? setDefaultValue(element, getToStringValue(element.value)) : setDefaultValue(element, getToStringValue(value)) : null != defaultValue ? setDefaultValue(element, getToStringValue(defaultValue)) : null != lastDefaultValue && element.removeAttribute("value");
		null == checked && null != defaultChecked && (element.defaultChecked = !!defaultChecked);
		null != checked && (element.checked = checked && "function" !== typeof checked && "symbol" !== typeof checked);
		null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name ? element.name = "" + getToStringValue(name) : element.removeAttribute("name");
	}
	function initInput(element, value, defaultValue, checked, defaultChecked, type, name, isHydrating) {
		null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type && (element.type = type);
		if (null != value || null != defaultValue) {
			if (!("submit" !== type && "reset" !== type || void 0 !== value && null !== value)) {
				track(element);
				return;
			}
			defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
			value = null != value ? "" + getToStringValue(value) : defaultValue;
			isHydrating || value === element.value || (element.value = value);
			element.defaultValue = value;
		}
		checked = null != checked ? checked : defaultChecked;
		checked = "function" !== typeof checked && "symbol" !== typeof checked && !!checked;
		element.checked = isHydrating ? element.checked : !!checked;
		element.defaultChecked = !!checked;
		null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name && (element.name = name);
		track(element);
	}
	function setDefaultValue(node, value) {
		node.defaultValue !== "" + value && (node.defaultValue = "" + value);
	}
	function updateOptions(node, multiple, propValue, setDefaultSelected) {
		node = node.options;
		if (multiple) {
			multiple = {};
			for (var i = 0; i < propValue.length; i++) multiple["$" + propValue[i]] = !0;
			for (propValue = 0; propValue < node.length; propValue++) i = multiple.hasOwnProperty("$" + node[propValue].value), node[propValue].selected !== i && (node[propValue].selected = i), i && setDefaultSelected && (node[propValue].defaultSelected = !0);
		} else {
			propValue = "" + getToStringValue(propValue);
			multiple = null;
			for (i = 0; i < node.length; i++) {
				if (node[i].value === propValue) {
					node[i].selected = !0;
					setDefaultSelected && (node[i].defaultSelected = !0);
					return;
				}
				null !== multiple || node[i].disabled || (multiple = node[i]);
			}
			null !== multiple && (multiple.selected = !0);
		}
	}
	function updateTextarea(element, value, defaultValue) {
		if (null != value && (value = "" + getToStringValue(value), value !== element.value && (element.value = value), null == defaultValue)) {
			element.defaultValue !== value && (element.defaultValue = value);
			return;
		}
		element.defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
	}
	function initTextarea(element, value, defaultValue, children) {
		if (null == value) {
			if (null != children) {
				if (null != defaultValue) throw Error(formatProdErrorMessage(92));
				if (isArrayImpl(children)) {
					if (1 < children.length) throw Error(formatProdErrorMessage(93));
					children = children[0];
				}
				defaultValue = children;
			}
			defaultValue ??= "";
			value = defaultValue;
		}
		defaultValue = getToStringValue(value);
		element.defaultValue = defaultValue;
		children = element.textContent;
		children === defaultValue && "" !== children && null !== children && (element.value = children);
		track(element);
	}
	function setTextContent(node, text) {
		if (text) {
			var firstChild = node.firstChild;
			if (firstChild && firstChild === node.lastChild && 3 === firstChild.nodeType) {
				firstChild.nodeValue = text;
				return;
			}
		}
		node.textContent = text;
	}
	var unitlessNumbers = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
	function setValueForStyle(style, styleName, value) {
		var isCustomProperty = 0 === styleName.indexOf("--");
		null == value || "boolean" === typeof value || "" === value ? isCustomProperty ? style.setProperty(styleName, "") : "float" === styleName ? style.cssFloat = "" : style[styleName] = "" : isCustomProperty ? style.setProperty(styleName, value) : "number" !== typeof value || 0 === value || unitlessNumbers.has(styleName) ? "float" === styleName ? style.cssFloat = value : style[styleName] = ("" + value).trim() : style[styleName] = value + "px";
	}
	function setValueForStyles(node, styles, prevStyles) {
		if (null != styles && "object" !== typeof styles) throw Error(formatProdErrorMessage(62));
		node = node.style;
		if (null != prevStyles) {
			for (var styleName in prevStyles) !prevStyles.hasOwnProperty(styleName) || null != styles && styles.hasOwnProperty(styleName) || (0 === styleName.indexOf("--") ? node.setProperty(styleName, "") : "float" === styleName ? node.cssFloat = "" : node[styleName] = "", viewTransitionMutationContext = !0);
			for (var styleName$16 in styles) styleName = styles[styleName$16], styles.hasOwnProperty(styleName$16) && prevStyles[styleName$16] !== styleName && (setValueForStyle(node, styleName$16, styleName), viewTransitionMutationContext = !0);
		} else for (var styleName$17 in styles) styles.hasOwnProperty(styleName$17) && setValueForStyle(node, styleName$17, styles[styleName$17]);
	}
	function isCustomElement(tagName) {
		if (-1 === tagName.indexOf("-")) return !1;
		switch (tagName) {
			case "annotation-xml":
			case "color-profile":
			case "font-face":
			case "font-face-src":
			case "font-face-uri":
			case "font-face-format":
			case "font-face-name":
			case "missing-glyph": return !1;
			default: return !0;
		}
	}
	var aliases = /* @__PURE__ */ new Map([
		["acceptCharset", "accept-charset"],
		["htmlFor", "for"],
		["httpEquiv", "http-equiv"],
		["crossOrigin", "crossorigin"],
		["accentHeight", "accent-height"],
		["alignmentBaseline", "alignment-baseline"],
		["arabicForm", "arabic-form"],
		["baselineShift", "baseline-shift"],
		["capHeight", "cap-height"],
		["clipPath", "clip-path"],
		["clipRule", "clip-rule"],
		["colorInterpolation", "color-interpolation"],
		["colorInterpolationFilters", "color-interpolation-filters"],
		["colorProfile", "color-profile"],
		["colorRendering", "color-rendering"],
		["dominantBaseline", "dominant-baseline"],
		["enableBackground", "enable-background"],
		["fillOpacity", "fill-opacity"],
		["fillRule", "fill-rule"],
		["floodColor", "flood-color"],
		["floodOpacity", "flood-opacity"],
		["fontFamily", "font-family"],
		["fontSize", "font-size"],
		["fontSizeAdjust", "font-size-adjust"],
		["fontStretch", "font-stretch"],
		["fontStyle", "font-style"],
		["fontVariant", "font-variant"],
		["fontWeight", "font-weight"],
		["glyphName", "glyph-name"],
		["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
		["glyphOrientationVertical", "glyph-orientation-vertical"],
		["horizAdvX", "horiz-adv-x"],
		["horizOriginX", "horiz-origin-x"],
		["imageRendering", "image-rendering"],
		["letterSpacing", "letter-spacing"],
		["lightingColor", "lighting-color"],
		["markerEnd", "marker-end"],
		["markerMid", "marker-mid"],
		["markerStart", "marker-start"],
		["maskType", "mask-type"],
		["overlinePosition", "overline-position"],
		["overlineThickness", "overline-thickness"],
		["paintOrder", "paint-order"],
		["panose-1", "panose-1"],
		["pointerEvents", "pointer-events"],
		["renderingIntent", "rendering-intent"],
		["shapeRendering", "shape-rendering"],
		["stopColor", "stop-color"],
		["stopOpacity", "stop-opacity"],
		["strikethroughPosition", "strikethrough-position"],
		["strikethroughThickness", "strikethrough-thickness"],
		["strokeDasharray", "stroke-dasharray"],
		["strokeDashoffset", "stroke-dashoffset"],
		["strokeLinecap", "stroke-linecap"],
		["strokeLinejoin", "stroke-linejoin"],
		["strokeMiterlimit", "stroke-miterlimit"],
		["strokeOpacity", "stroke-opacity"],
		["strokeWidth", "stroke-width"],
		["textAnchor", "text-anchor"],
		["textDecoration", "text-decoration"],
		["textRendering", "text-rendering"],
		["transformOrigin", "transform-origin"],
		["underlinePosition", "underline-position"],
		["underlineThickness", "underline-thickness"],
		["unicodeBidi", "unicode-bidi"],
		["unicodeRange", "unicode-range"],
		["unitsPerEm", "units-per-em"],
		["vAlphabetic", "v-alphabetic"],
		["vHanging", "v-hanging"],
		["vIdeographic", "v-ideographic"],
		["vMathematical", "v-mathematical"],
		["vectorEffect", "vector-effect"],
		["vertAdvY", "vert-adv-y"],
		["vertOriginX", "vert-origin-x"],
		["vertOriginY", "vert-origin-y"],
		["wordSpacing", "word-spacing"],
		["writingMode", "writing-mode"],
		["xmlnsXlink", "xmlns:xlink"],
		["xHeight", "x-height"]
	]);
	var isJavaScriptProtocol = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
	function sanitizeURL(url) {
		return isJavaScriptProtocol.test("" + url) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : url;
	}
	function noop$1() {}
	var currentReplayingEvent = null;
	function getEventTarget(nativeEvent) {
		nativeEvent = nativeEvent.target || nativeEvent.srcElement || window;
		nativeEvent.correspondingUseElement && (nativeEvent = nativeEvent.correspondingUseElement);
		return 3 === nativeEvent.nodeType ? nativeEvent.parentNode : nativeEvent;
	}
	var restoreTarget = null;
	var restoreQueue = null;
	function restoreStateOfTarget(target) {
		var internalInstance = getInstanceFromNode(target);
		if (internalInstance && (target = internalInstance.stateNode)) {
			var props = target[internalPropsKey] || null;
			a: switch (target = internalInstance.stateNode, internalInstance.type) {
				case "input":
					updateInput(target, props.value, props.defaultValue, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name);
					internalInstance = props.name;
					if ("radio" === props.type && null != internalInstance) {
						for (props = target; props.parentNode;) props = props.parentNode;
						props = props.querySelectorAll("input[name=\"" + escapeSelectorAttributeValueInsideDoubleQuotes("" + internalInstance) + "\"][type=\"radio\"]");
						for (internalInstance = 0; internalInstance < props.length; internalInstance++) {
							var otherNode = props[internalInstance];
							if (otherNode !== target && otherNode.form === target.form) {
								var otherProps = otherNode[internalPropsKey] || null;
								if (!otherProps) throw Error(formatProdErrorMessage(90));
								updateInput(otherNode, otherProps.value, otherProps.defaultValue, otherProps.defaultValue, otherProps.checked, otherProps.defaultChecked, otherProps.type, otherProps.name);
							}
						}
						for (internalInstance = 0; internalInstance < props.length; internalInstance++) otherNode = props[internalInstance], otherNode.form === target.form && updateValueIfChanged(otherNode);
					}
					break a;
				case "textarea":
					updateTextarea(target, props.value, props.defaultValue);
					break a;
				case "select": internalInstance = props.value, null != internalInstance && updateOptions(target, !!props.multiple, internalInstance, !1);
			}
		}
	}
	var isInsideEventHandler = !1;
	function batchedUpdates$1(fn, a, b) {
		if (isInsideEventHandler) return fn(a, b);
		isInsideEventHandler = !0;
		try {
			return fn(a);
		} finally {
			if (isInsideEventHandler = !1, null !== restoreTarget || null !== restoreQueue) {
				if (flushSyncWork$1(), restoreTarget && (a = restoreTarget, fn = restoreQueue, restoreQueue = restoreTarget = null, restoreStateOfTarget(a), fn)) for (a = 0; a < fn.length; a++) restoreStateOfTarget(fn[a]);
			}
		}
	}
	function getListener(inst, registrationName) {
		var stateNode = inst.stateNode;
		if (null === stateNode) return null;
		var props = stateNode[internalPropsKey] || null;
		if (null === props) return null;
		stateNode = props[registrationName];
		a: switch (registrationName) {
			case "onClick":
			case "onClickCapture":
			case "onDoubleClick":
			case "onDoubleClickCapture":
			case "onMouseDown":
			case "onMouseDownCapture":
			case "onMouseMove":
			case "onMouseMoveCapture":
			case "onMouseUp":
			case "onMouseUpCapture":
			case "onMouseEnter":
				(props = !props.disabled) || (inst = inst.type, props = !("button" === inst || "input" === inst || "select" === inst || "textarea" === inst));
				inst = !props;
				break a;
			default: inst = !1;
		}
		if (inst) return null;
		if (stateNode && "function" !== typeof stateNode) throw Error(formatProdErrorMessage(231, registrationName, typeof stateNode));
		return stateNode;
	}
	var canUseDOM = !("undefined" === typeof window || "undefined" === typeof window.document || "undefined" === typeof window.document.createElement);
	var passiveBrowserEventsSupported = !1;
	if (canUseDOM) try {
		var options = {};
		Object.defineProperty(options, "passive", { get: function() {
			passiveBrowserEventsSupported = !0;
		} });
		window.addEventListener("test", options, options);
		window.removeEventListener("test", options, options);
	} catch (e) {
		passiveBrowserEventsSupported = !1;
	}
	var root = null;
	var startText = null;
	var fallbackText = null;
	function getData() {
		if (fallbackText) return fallbackText;
		var start, startValue = startText, startLength = startValue.length, end, endValue = "value" in root ? root.value : root.textContent, endLength = endValue.length;
		for (start = 0; start < startLength && startValue[start] === endValue[start]; start++);
		var minEnd = startLength - start;
		for (end = 1; end <= minEnd && startValue[startLength - end] === endValue[endLength - end]; end++);
		return fallbackText = endValue.slice(start, 1 < end ? 1 - end : void 0);
	}
	function getEventCharCode(nativeEvent) {
		var keyCode = nativeEvent.keyCode;
		"charCode" in nativeEvent ? (nativeEvent = nativeEvent.charCode, 0 === nativeEvent && 13 === keyCode && (nativeEvent = 13)) : nativeEvent = keyCode;
		10 === nativeEvent && (nativeEvent = 13);
		return 32 <= nativeEvent || 13 === nativeEvent ? nativeEvent : 0;
	}
	function functionThatReturnsTrue() {
		return !0;
	}
	function functionThatReturnsFalse() {
		return !1;
	}
	function createSyntheticEvent(Interface) {
		function SyntheticBaseEvent(reactName, reactEventType, targetInst, nativeEvent, nativeEventTarget) {
			this._reactName = reactName;
			this._targetInst = targetInst;
			this.type = reactEventType;
			this.nativeEvent = nativeEvent;
			this.target = nativeEventTarget;
			this.currentTarget = null;
			for (var propName in Interface) Interface.hasOwnProperty(propName) && (reactName = Interface[propName], this[propName] = reactName ? reactName(nativeEvent) : nativeEvent[propName]);
			this.isDefaultPrevented = (null != nativeEvent.defaultPrevented ? nativeEvent.defaultPrevented : !1 === nativeEvent.returnValue) ? functionThatReturnsTrue : functionThatReturnsFalse;
			this.isPropagationStopped = functionThatReturnsFalse;
			return this;
		}
		assign(SyntheticBaseEvent.prototype, {
			preventDefault: function() {
				this.defaultPrevented = !0;
				var event = this.nativeEvent;
				event && (event.preventDefault ? event.preventDefault() : "unknown" !== typeof event.returnValue && (event.returnValue = !1), this.isDefaultPrevented = functionThatReturnsTrue);
			},
			stopPropagation: function() {
				var event = this.nativeEvent;
				event && (event.stopPropagation ? event.stopPropagation() : "unknown" !== typeof event.cancelBubble && (event.cancelBubble = !0), this.isPropagationStopped = functionThatReturnsTrue);
			},
			persist: function() {},
			isPersistent: functionThatReturnsTrue
		});
		return SyntheticBaseEvent;
	}
	var EventInterface = {
		eventPhase: 0,
		bubbles: 0,
		cancelable: 0,
		timeStamp: function(event) {
			return event.timeStamp || Date.now();
		},
		defaultPrevented: 0,
		isTrusted: 0
	};
	var SyntheticEvent = createSyntheticEvent(EventInterface);
	var UIEventInterface = assign({}, EventInterface, {
		view: 0,
		detail: 0
	});
	var SyntheticUIEvent = createSyntheticEvent(UIEventInterface);
	var lastMovementX;
	var lastMovementY;
	var lastMouseEvent;
	var MouseEventInterface = assign({}, UIEventInterface, {
		screenX: 0,
		screenY: 0,
		clientX: 0,
		clientY: 0,
		pageX: 0,
		pageY: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		getModifierState: getEventModifierState,
		button: 0,
		buttons: 0,
		relatedTarget: function(event) {
			return void 0 === event.relatedTarget ? event.fromElement === event.srcElement ? event.toElement : event.fromElement : event.relatedTarget;
		},
		movementX: function(event) {
			if ("movementX" in event) return event.movementX;
			event !== lastMouseEvent && (lastMouseEvent && "mousemove" === event.type ? (lastMovementX = event.screenX - lastMouseEvent.screenX, lastMovementY = event.screenY - lastMouseEvent.screenY) : lastMovementY = lastMovementX = 0, lastMouseEvent = event);
			return lastMovementX;
		},
		movementY: function(event) {
			return "movementY" in event ? event.movementY : lastMovementY;
		}
	});
	var SyntheticMouseEvent = createSyntheticEvent(MouseEventInterface);
	var SyntheticDragEvent = createSyntheticEvent(assign({}, MouseEventInterface, { dataTransfer: 0 }));
	var SyntheticFocusEvent = createSyntheticEvent(assign({}, UIEventInterface, { relatedTarget: 0 }));
	var SyntheticAnimationEvent = createSyntheticEvent(assign({}, EventInterface, {
		animationName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	}));
	var SyntheticClipboardEvent = createSyntheticEvent(assign({}, EventInterface, { clipboardData: function(event) {
		return "clipboardData" in event ? event.clipboardData : window.clipboardData;
	} }));
	var SyntheticCompositionEvent = createSyntheticEvent(assign({}, EventInterface, { data: 0 }));
	var normalizeKey = {
		Esc: "Escape",
		Spacebar: " ",
		Left: "ArrowLeft",
		Up: "ArrowUp",
		Right: "ArrowRight",
		Down: "ArrowDown",
		Del: "Delete",
		Win: "OS",
		Menu: "ContextMenu",
		Apps: "ContextMenu",
		Scroll: "ScrollLock",
		MozPrintableKey: "Unidentified"
	};
	var translateToKey = {
		8: "Backspace",
		9: "Tab",
		12: "Clear",
		13: "Enter",
		16: "Shift",
		17: "Control",
		18: "Alt",
		19: "Pause",
		20: "CapsLock",
		27: "Escape",
		32: " ",
		33: "PageUp",
		34: "PageDown",
		35: "End",
		36: "Home",
		37: "ArrowLeft",
		38: "ArrowUp",
		39: "ArrowRight",
		40: "ArrowDown",
		45: "Insert",
		46: "Delete",
		112: "F1",
		113: "F2",
		114: "F3",
		115: "F4",
		116: "F5",
		117: "F6",
		118: "F7",
		119: "F8",
		120: "F9",
		121: "F10",
		122: "F11",
		123: "F12",
		144: "NumLock",
		145: "ScrollLock",
		224: "Meta"
	};
	var modifierKeyToProp = {
		Alt: "altKey",
		Control: "ctrlKey",
		Meta: "metaKey",
		Shift: "shiftKey"
	};
	function modifierStateGetter(keyArg) {
		var nativeEvent = this.nativeEvent;
		return nativeEvent.getModifierState ? nativeEvent.getModifierState(keyArg) : (keyArg = modifierKeyToProp[keyArg]) ? !!nativeEvent[keyArg] : !1;
	}
	function getEventModifierState() {
		return modifierStateGetter;
	}
	var SyntheticKeyboardEvent = createSyntheticEvent(assign({}, UIEventInterface, {
		key: function(nativeEvent) {
			if (nativeEvent.key) {
				var key = normalizeKey[nativeEvent.key] || nativeEvent.key;
				if ("Unidentified" !== key) return key;
			}
			return "keypress" === nativeEvent.type ? (nativeEvent = getEventCharCode(nativeEvent), 13 === nativeEvent ? "Enter" : String.fromCharCode(nativeEvent)) : "keydown" === nativeEvent.type || "keyup" === nativeEvent.type ? translateToKey[nativeEvent.keyCode] || "Unidentified" : "";
		},
		code: 0,
		location: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		repeat: 0,
		locale: 0,
		getModifierState: getEventModifierState,
		charCode: function(event) {
			return "keypress" === event.type ? getEventCharCode(event) : 0;
		},
		keyCode: function(event) {
			return "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
		},
		which: function(event) {
			return "keypress" === event.type ? getEventCharCode(event) : "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
		}
	}));
	var SyntheticPointerEvent = createSyntheticEvent(assign({}, MouseEventInterface, {
		pointerId: 0,
		width: 0,
		height: 0,
		pressure: 0,
		tangentialPressure: 0,
		tiltX: 0,
		tiltY: 0,
		twist: 0,
		pointerType: 0,
		isPrimary: 0
	}));
	var SyntheticSubmitEvent = createSyntheticEvent(assign({}, EventInterface, { submitter: 0 }));
	var SyntheticTouchEvent = createSyntheticEvent(assign({}, UIEventInterface, {
		touches: 0,
		targetTouches: 0,
		changedTouches: 0,
		altKey: 0,
		metaKey: 0,
		ctrlKey: 0,
		shiftKey: 0,
		getModifierState: getEventModifierState
	}));
	var SyntheticTransitionEvent = createSyntheticEvent(assign({}, EventInterface, {
		propertyName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	}));
	var SyntheticWheelEvent = createSyntheticEvent(assign({}, MouseEventInterface, {
		deltaX: function(event) {
			return "deltaX" in event ? event.deltaX : "wheelDeltaX" in event ? -event.wheelDeltaX : 0;
		},
		deltaY: function(event) {
			return "deltaY" in event ? event.deltaY : "wheelDeltaY" in event ? -event.wheelDeltaY : "wheelDelta" in event ? -event.wheelDelta : 0;
		},
		deltaZ: 0,
		deltaMode: 0
	}));
	var SyntheticToggleEvent = createSyntheticEvent(assign({}, EventInterface, {
		newState: 0,
		oldState: 0,
		source: 0
	}));
	var END_KEYCODES = [
		9,
		13,
		27,
		32
	];
	var canUseCompositionEvent = canUseDOM && "CompositionEvent" in window;
	var documentMode = null;
	canUseDOM && "documentMode" in document && (documentMode = document.documentMode);
	var canUseTextInputEvent = canUseDOM && "TextEvent" in window && !documentMode;
	var useFallbackCompositionData = canUseDOM && (!canUseCompositionEvent || documentMode && 8 < documentMode && 11 >= documentMode);
	var SPACEBAR_CHAR = String.fromCharCode(32);
	var hasSpaceKeypress = !1;
	function isFallbackCompositionEnd(domEventName, nativeEvent) {
		switch (domEventName) {
			case "keyup": return -1 !== END_KEYCODES.indexOf(nativeEvent.keyCode);
			case "keydown": return 229 !== nativeEvent.keyCode;
			case "keypress":
			case "mousedown":
			case "focusout": return !0;
			default: return !1;
		}
	}
	function getDataFromCustomEvent(nativeEvent) {
		nativeEvent = nativeEvent.detail;
		return "object" === typeof nativeEvent && "data" in nativeEvent ? nativeEvent.data : null;
	}
	var isComposing = !1;
	function getNativeBeforeInputChars(domEventName, nativeEvent) {
		switch (domEventName) {
			case "compositionend": return getDataFromCustomEvent(nativeEvent);
			case "keypress":
				if (32 !== nativeEvent.which) return null;
				hasSpaceKeypress = !0;
				return SPACEBAR_CHAR;
			case "textInput": return domEventName = nativeEvent.data, domEventName === SPACEBAR_CHAR && hasSpaceKeypress ? null : domEventName;
			default: return null;
		}
	}
	function getFallbackBeforeInputChars(domEventName, nativeEvent) {
		if (isComposing) return "compositionend" === domEventName || !canUseCompositionEvent && isFallbackCompositionEnd(domEventName, nativeEvent) ? (domEventName = getData(), fallbackText = startText = root = null, isComposing = !1, domEventName) : null;
		switch (domEventName) {
			case "paste": return null;
			case "keypress":
				if (!(nativeEvent.ctrlKey || nativeEvent.altKey || nativeEvent.metaKey) || nativeEvent.ctrlKey && nativeEvent.altKey) {
					if (nativeEvent.char && 1 < nativeEvent.char.length) return nativeEvent.char;
					if (nativeEvent.which) return String.fromCharCode(nativeEvent.which);
				}
				return null;
			case "compositionend": return useFallbackCompositionData && "ko" !== nativeEvent.locale ? null : nativeEvent.data;
			default: return null;
		}
	}
	var supportedInputTypes = {
		color: !0,
		date: !0,
		datetime: !0,
		"datetime-local": !0,
		email: !0,
		month: !0,
		number: !0,
		password: !0,
		range: !0,
		search: !0,
		tel: !0,
		text: !0,
		time: !0,
		url: !0,
		week: !0
	};
	function isTextInputElement(elem) {
		var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
		return "input" === nodeName ? !!supportedInputTypes[elem.type] : "textarea" === nodeName ? !0 : !1;
	}
	function createAndAccumulateChangeEvent(dispatchQueue, inst, nativeEvent, target) {
		restoreTarget ? restoreQueue ? restoreQueue.push(target) : restoreQueue = [target] : restoreTarget = target;
		inst = accumulateTwoPhaseListeners(inst, "onChange");
		0 < inst.length && (nativeEvent = new SyntheticEvent("onChange", "change", null, nativeEvent, target), dispatchQueue.push({
			event: nativeEvent,
			listeners: inst
		}));
	}
	var activeElement$1 = null;
	var activeElementInst$1 = null;
	function runEventInBatch(dispatchQueue) {
		processDispatchQueue(dispatchQueue, 0);
	}
	function getInstIfValueChanged(targetInst) {
		if (updateValueIfChanged(getNodeFromInstance(targetInst))) return targetInst;
	}
	function getTargetInstForChangeEvent(domEventName, targetInst) {
		if ("change" === domEventName) return targetInst;
	}
	var isInputEventSupported = !1;
	if (canUseDOM) {
		var JSCompiler_inline_result$jscomp$318;
		if (canUseDOM) {
			var isSupported$jscomp$inline_474 = "oninput" in document;
			if (!isSupported$jscomp$inline_474) {
				var element$jscomp$inline_475 = document.createElement("div");
				element$jscomp$inline_475.setAttribute("oninput", "return;");
				isSupported$jscomp$inline_474 = "function" === typeof element$jscomp$inline_475.oninput;
			}
			JSCompiler_inline_result$jscomp$318 = isSupported$jscomp$inline_474;
		} else JSCompiler_inline_result$jscomp$318 = !1;
		isInputEventSupported = JSCompiler_inline_result$jscomp$318 && (!document.documentMode || 9 < document.documentMode);
	}
	function stopWatchingForValueChange() {
		activeElement$1 && (activeElement$1.detachEvent("onpropertychange", handlePropertyChange), activeElementInst$1 = activeElement$1 = null);
	}
	function handlePropertyChange(nativeEvent) {
		if ("value" === nativeEvent.propertyName && getInstIfValueChanged(activeElementInst$1)) {
			var dispatchQueue = [];
			createAndAccumulateChangeEvent(dispatchQueue, activeElementInst$1, nativeEvent, getEventTarget(nativeEvent));
			batchedUpdates$1(runEventInBatch, dispatchQueue);
		}
	}
	function handleEventsForInputEventPolyfill(domEventName, target, targetInst) {
		"focusin" === domEventName ? (stopWatchingForValueChange(), activeElement$1 = target, activeElementInst$1 = targetInst, activeElement$1.attachEvent("onpropertychange", handlePropertyChange)) : "focusout" === domEventName && stopWatchingForValueChange();
	}
	function getTargetInstForInputEventPolyfill(domEventName) {
		if ("selectionchange" === domEventName || "keyup" === domEventName || "keydown" === domEventName) return getInstIfValueChanged(activeElementInst$1);
	}
	function getTargetInstForClickEvent(domEventName, targetInst) {
		if ("click" === domEventName) return getInstIfValueChanged(targetInst);
	}
	function getTargetInstForInputOrChangeEvent(domEventName, targetInst) {
		if ("input" === domEventName || "change" === domEventName) return getInstIfValueChanged(targetInst);
	}
	function is(x, y) {
		return x === y && (0 !== x || 1 / x === 1 / y) || x !== x && y !== y;
	}
	var objectIs = "function" === typeof Object.is ? Object.is : is;
	function shallowEqual(objA, objB) {
		if (objectIs(objA, objB)) return !0;
		if ("object" !== typeof objA || null === objA || "object" !== typeof objB || null === objB) return !1;
		var keysA = Object.keys(objA), keysB = Object.keys(objB);
		if (keysA.length !== keysB.length) return !1;
		for (keysB = 0; keysB < keysA.length; keysB++) {
			var currentKey = keysA[keysB];
			if (!hasOwnProperty.call(objB, currentKey) || !objectIs(objA[currentKey], objB[currentKey])) return !1;
		}
		return !0;
	}
	function getActiveElement(doc) {
		doc = doc || ("undefined" !== typeof document ? document : void 0);
		if ("undefined" === typeof doc) return null;
		try {
			return doc.activeElement || doc.body;
		} catch (e$20) {
			return doc.body;
		}
	}
	function getLeafNode(node) {
		for (; node && node.firstChild;) node = node.firstChild;
		return node;
	}
	function getNodeForCharacterOffset(root, offset) {
		var node = getLeafNode(root);
		root = 0;
		for (var nodeEnd; node;) {
			if (3 === node.nodeType) {
				nodeEnd = root + node.textContent.length;
				if (root <= offset && nodeEnd >= offset) return {
					node,
					offset: offset - root
				};
				root = nodeEnd;
			}
			a: {
				for (; node;) {
					if (node.nextSibling) {
						node = node.nextSibling;
						break a;
					}
					node = node.parentNode;
				}
				node = void 0;
			}
			node = getLeafNode(node);
		}
	}
	function containsNode(outerNode, innerNode) {
		return outerNode && innerNode ? outerNode === innerNode ? !0 : outerNode && 3 === outerNode.nodeType ? !1 : innerNode && 3 === innerNode.nodeType ? containsNode(outerNode, innerNode.parentNode) : "contains" in outerNode ? outerNode.contains(innerNode) : outerNode.compareDocumentPosition ? !!(outerNode.compareDocumentPosition(innerNode) & 16) : !1 : !1;
	}
	function getActiveElementDeep(containerInfo) {
		containerInfo = null != containerInfo && null != containerInfo.ownerDocument && null != containerInfo.ownerDocument.defaultView ? containerInfo.ownerDocument.defaultView : window;
		for (var element = getActiveElement(containerInfo.document); element instanceof containerInfo.HTMLIFrameElement;) {
			try {
				var JSCompiler_inline_result = "string" === typeof element.contentWindow.location.href;
			} catch (err) {
				JSCompiler_inline_result = !1;
			}
			if (JSCompiler_inline_result) containerInfo = element.contentWindow;
			else break;
			element = getActiveElement(containerInfo.document);
		}
		return element;
	}
	function hasSelectionCapabilities(elem) {
		var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
		return nodeName && ("input" === nodeName && ("text" === elem.type || "search" === elem.type || "tel" === elem.type || "url" === elem.type || "password" === elem.type) || "textarea" === nodeName || "true" === elem.contentEditable);
	}
	var skipSelectionChangeEvent = canUseDOM && "documentMode" in document && 11 >= document.documentMode;
	var activeElement = null;
	var activeElementInst = null;
	var lastSelection = null;
	var mouseDown = !1;
	function constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget) {
		var doc = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget.document : 9 === nativeEventTarget.nodeType ? nativeEventTarget : nativeEventTarget.ownerDocument;
		mouseDown || null == activeElement || activeElement !== getActiveElement(doc) || (doc = activeElement, "selectionStart" in doc && hasSelectionCapabilities(doc) ? doc = {
			start: doc.selectionStart,
			end: doc.selectionEnd
		} : (doc = (doc.ownerDocument && doc.ownerDocument.defaultView || window).getSelection(), doc = {
			anchorNode: doc.anchorNode,
			anchorOffset: doc.anchorOffset,
			focusNode: doc.focusNode,
			focusOffset: doc.focusOffset
		}), lastSelection && shallowEqual(lastSelection, doc) || (lastSelection = doc, doc = accumulateTwoPhaseListeners(activeElementInst, "onSelect"), 0 < doc.length && (nativeEvent = new SyntheticEvent("onSelect", "select", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
			event: nativeEvent,
			listeners: doc
		}), nativeEvent.target = activeElement)));
	}
	function makePrefixMap(styleProp, eventName) {
		var prefixes = {};
		prefixes[styleProp.toLowerCase()] = eventName.toLowerCase();
		prefixes["Webkit" + styleProp] = "webkit" + eventName;
		prefixes["Moz" + styleProp] = "moz" + eventName;
		return prefixes;
	}
	var vendorPrefixes = {
		animationend: makePrefixMap("Animation", "AnimationEnd"),
		animationiteration: makePrefixMap("Animation", "AnimationIteration"),
		animationstart: makePrefixMap("Animation", "AnimationStart"),
		transitionrun: makePrefixMap("Transition", "TransitionRun"),
		transitionstart: makePrefixMap("Transition", "TransitionStart"),
		transitioncancel: makePrefixMap("Transition", "TransitionCancel"),
		transitionend: makePrefixMap("Transition", "TransitionEnd")
	};
	var prefixedEventNames = {};
	var style = {};
	canUseDOM && (style = document.createElement("div").style, "AnimationEvent" in window || (delete vendorPrefixes.animationend.animation, delete vendorPrefixes.animationiteration.animation, delete vendorPrefixes.animationstart.animation), "TransitionEvent" in window || delete vendorPrefixes.transitionend.transition);
	function getVendorPrefixedEventName(eventName) {
		if (prefixedEventNames[eventName]) return prefixedEventNames[eventName];
		if (!vendorPrefixes[eventName]) return eventName;
		var prefixMap = vendorPrefixes[eventName], styleProp;
		for (styleProp in prefixMap) if (prefixMap.hasOwnProperty(styleProp) && styleProp in style) return prefixedEventNames[eventName] = prefixMap[styleProp];
		return eventName;
	}
	var ANIMATION_END = getVendorPrefixedEventName("animationend");
	var ANIMATION_ITERATION = getVendorPrefixedEventName("animationiteration");
	var ANIMATION_START = getVendorPrefixedEventName("animationstart");
	var TRANSITION_RUN = getVendorPrefixedEventName("transitionrun");
	var TRANSITION_START = getVendorPrefixedEventName("transitionstart");
	var TRANSITION_CANCEL = getVendorPrefixedEventName("transitioncancel");
	var TRANSITION_END = getVendorPrefixedEventName("transitionend");
	var topLevelEventsToReactNames = /* @__PURE__ */ new Map();
	var simpleEventPluginEvents = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
	simpleEventPluginEvents.push("scrollEnd");
	function registerSimpleEvent(domEventName, reactName) {
		topLevelEventsToReactNames.set(domEventName, reactName);
		registerTwoPhaseEvent(reactName, [domEventName]);
	}
	var globalClientIdCounter$1 = 0;
	function getViewTransitionName(props, instance) {
		if (null != props.name && "auto" !== props.name) return props.name;
		if (null !== instance.autoName) return instance.autoName;
		props = pendingEffectsRoot.identifierPrefix;
		var globalClientId = globalClientIdCounter$1++;
		props = "_" + props + "t_" + globalClientId.toString(32) + "_";
		return instance.autoName = props;
	}
	function getClassNameByType(classByType) {
		if (null == classByType || "string" === typeof classByType) return classByType;
		var className = null, activeTypes = pendingTransitionTypes;
		if (null !== activeTypes) for (var i = 0; i < activeTypes.length; i++) {
			var match = classByType[activeTypes[i]];
			if (null != match) {
				if ("none" === match) return "none";
				className = null == className ? match : className + (" " + match);
			}
		}
		return null == className ? classByType.default : className;
	}
	function getViewTransitionClassName(defaultClass, eventClass) {
		defaultClass = getClassNameByType(defaultClass);
		eventClass = getClassNameByType(eventClass);
		return null == eventClass ? "auto" === defaultClass ? null : defaultClass : "auto" === eventClass ? null : eventClass;
	}
	var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
		if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
			var event = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
				error
			});
			if (!window.dispatchEvent(event)) return;
		} else if ("object" === typeof process && "function" === typeof process.emit) {
			process.emit("uncaughtException", error);
			return;
		}
		console.error(error);
	};
	var concurrentQueues = [];
	var concurrentQueuesIndex = 0;
	var concurrentlyUpdatedLanes = 0;
	function finishQueueingConcurrentUpdates() {
		for (var endIndex = concurrentQueuesIndex, i = concurrentlyUpdatedLanes = concurrentQueuesIndex = 0; i < endIndex;) {
			var fiber = concurrentQueues[i];
			concurrentQueues[i++] = null;
			var queue = concurrentQueues[i];
			concurrentQueues[i++] = null;
			var update = concurrentQueues[i];
			concurrentQueues[i++] = null;
			var lane = concurrentQueues[i];
			concurrentQueues[i++] = null;
			if (null !== queue && null !== update) {
				var pending = queue.pending;
				null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
				queue.pending = update;
			}
			0 !== lane && markUpdateLaneFromFiberToRoot(fiber, update, lane);
		}
	}
	function enqueueUpdate$1(fiber, queue, update, lane) {
		concurrentQueues[concurrentQueuesIndex++] = fiber;
		concurrentQueues[concurrentQueuesIndex++] = queue;
		concurrentQueues[concurrentQueuesIndex++] = update;
		concurrentQueues[concurrentQueuesIndex++] = lane;
		concurrentlyUpdatedLanes |= lane;
		fiber.lanes |= lane;
		fiber = fiber.alternate;
		null !== fiber && (fiber.lanes |= lane);
	}
	function enqueueConcurrentHookUpdate(fiber, queue, update, lane) {
		enqueueUpdate$1(fiber, queue, update, lane);
		return getRootForUpdatedFiber(fiber);
	}
	function enqueueConcurrentRenderForLane(fiber, lane) {
		enqueueUpdate$1(fiber, null, null, lane);
		return getRootForUpdatedFiber(fiber);
	}
	function markUpdateLaneFromFiberToRoot(sourceFiber, update, lane) {
		sourceFiber.lanes |= lane;
		var alternate = sourceFiber.alternate;
		null !== alternate && (alternate.lanes |= lane);
		for (var isHidden = !1, parent = sourceFiber.return; null !== parent;) parent.childLanes |= lane, alternate = parent.alternate, null !== alternate && (alternate.childLanes |= lane), 22 === parent.tag && (sourceFiber = parent.stateNode, null === sourceFiber || sourceFiber._visibility & 1 || (isHidden = !0)), sourceFiber = parent, parent = parent.return;
		return 3 === sourceFiber.tag ? (parent = sourceFiber.stateNode, isHidden && null !== update && (isHidden = 31 - clz32(lane), sourceFiber = parent.hiddenUpdates, alternate = sourceFiber[isHidden], null === alternate ? sourceFiber[isHidden] = [update] : alternate.push(update), update.lane = lane | 536870912), parent) : null;
	}
	function getRootForUpdatedFiber(sourceFiber) {
		if (50 < nestedUpdateCount) throw nestedUpdateCount = 0, rootWithNestedUpdates = null, Error(formatProdErrorMessage(185));
		for (var parent = sourceFiber.return; null !== parent;) sourceFiber = parent, parent = sourceFiber.return;
		return 3 === sourceFiber.tag ? sourceFiber.stateNode : null;
	}
	var emptyContextObject = {};
	function FiberNode(tag, pendingProps, key, mode) {
		this.tag = tag;
		this.key = key;
		this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null;
		this.index = 0;
		this.refCleanup = this.ref = null;
		this.pendingProps = pendingProps;
		this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null;
		this.mode = mode;
		this.subtreeFlags = this.flags = 0;
		this.deletions = null;
		this.childLanes = this.lanes = 0;
		this.alternate = null;
	}
	function createFiberImplClass(tag, pendingProps, key, mode) {
		return new FiberNode(tag, pendingProps, key, mode);
	}
	function shouldConstruct(Component) {
		Component = Component.prototype;
		return !(!Component || !Component.isReactComponent);
	}
	function createWorkInProgress(current, pendingProps) {
		var workInProgress = current.alternate;
		null === workInProgress ? (workInProgress = createFiberImplClass(current.tag, pendingProps, current.key, current.mode), workInProgress.elementType = current.elementType, workInProgress.type = current.type, workInProgress.stateNode = current.stateNode, workInProgress.alternate = current, current.alternate = workInProgress) : (workInProgress.pendingProps = pendingProps, workInProgress.type = current.type, workInProgress.flags = 0, workInProgress.subtreeFlags = 0, workInProgress.deletions = null);
		workInProgress.flags = current.flags & 0x47f00000;
		workInProgress.childLanes = current.childLanes;
		workInProgress.lanes = current.lanes;
		workInProgress.child = current.child;
		workInProgress.memoizedProps = current.memoizedProps;
		workInProgress.memoizedState = current.memoizedState;
		workInProgress.updateQueue = current.updateQueue;
		pendingProps = current.dependencies;
		workInProgress.dependencies = null === pendingProps ? null : {
			lanes: pendingProps.lanes,
			firstContext: pendingProps.firstContext
		};
		workInProgress.sibling = current.sibling;
		workInProgress.index = current.index;
		workInProgress.ref = current.ref;
		workInProgress.refCleanup = current.refCleanup;
		return workInProgress;
	}
	function resetWorkInProgress(workInProgress, renderLanes) {
		workInProgress.flags &= 0x47f00002;
		var current = workInProgress.alternate;
		null === current ? (workInProgress.childLanes = 0, workInProgress.lanes = renderLanes, workInProgress.child = null, workInProgress.subtreeFlags = 0, workInProgress.memoizedProps = null, workInProgress.memoizedState = null, workInProgress.updateQueue = null, workInProgress.dependencies = null, workInProgress.stateNode = null) : (workInProgress.childLanes = current.childLanes, workInProgress.lanes = current.lanes, workInProgress.child = current.child, workInProgress.subtreeFlags = 0, workInProgress.deletions = null, workInProgress.memoizedProps = current.memoizedProps, workInProgress.memoizedState = current.memoizedState, workInProgress.updateQueue = current.updateQueue, workInProgress.type = current.type, renderLanes = current.dependencies, workInProgress.dependencies = null === renderLanes ? null : {
			lanes: renderLanes.lanes,
			firstContext: renderLanes.firstContext
		});
		return workInProgress;
	}
	function createFiberFromTypeAndProps(type, key, pendingProps, owner, mode, lanes) {
		var fiberTag = 0;
		owner = type;
		if ("function" === typeof owner) shouldConstruct(owner) && (fiberTag = 1);
		else if ("string" === typeof owner) fiberTag = isHostHoistableType(type, pendingProps, contextStackCursor.current) ? 26 : "html" === type || "head" === type || "body" === type ? 27 : 5;
		else a: switch (owner) {
			case REACT_ACTIVITY_TYPE: return type = createFiberImplClass(31, pendingProps, key, mode), type.elementType = REACT_ACTIVITY_TYPE, type.lanes = lanes, type;
			case REACT_FRAGMENT_TYPE: return createFiberFromFragment(pendingProps.children, mode, lanes, key);
			case REACT_STRICT_MODE_TYPE:
				fiberTag = 8;
				mode |= 24;
				break;
			case REACT_PROFILER_TYPE: return type = createFiberImplClass(12, pendingProps, key, mode | 2), type.elementType = REACT_PROFILER_TYPE, type.lanes = lanes, type;
			case REACT_SUSPENSE_TYPE: return type = createFiberImplClass(13, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_TYPE, type.lanes = lanes, type;
			case REACT_SUSPENSE_LIST_TYPE: return type = createFiberImplClass(19, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_LIST_TYPE, type.lanes = lanes, type;
			case REACT_LEGACY_HIDDEN_TYPE:
			case REACT_VIEW_TRANSITION_TYPE: return type = mode | 32, type = createFiberImplClass(30, pendingProps, key, type), type.elementType = REACT_VIEW_TRANSITION_TYPE, type.lanes = lanes, type.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}, type;
			default:
				if ("object" === typeof owner && null !== owner) switch (owner.$$typeof) {
					case REACT_CONTEXT_TYPE:
						fiberTag = 10;
						break a;
					case REACT_CONSUMER_TYPE:
						fiberTag = 9;
						break a;
					case REACT_FORWARD_REF_TYPE:
						fiberTag = 11;
						break a;
					case REACT_MEMO_TYPE:
						fiberTag = 14;
						break a;
					case REACT_LAZY_TYPE:
						fiberTag = 16;
						owner = null;
						break a;
				}
				fiberTag = 29;
				pendingProps = Error(formatProdErrorMessage(130, null === type ? "null" : typeof type, ""));
				owner = null;
		}
		key = createFiberImplClass(fiberTag, pendingProps, key, mode);
		key.elementType = type;
		key.type = owner;
		key.lanes = lanes;
		return key;
	}
	function createFiberFromFragment(elements, mode, lanes, key) {
		elements = createFiberImplClass(7, elements, key, mode);
		elements.lanes = lanes;
		return elements;
	}
	function createFiberFromText(content, mode, lanes) {
		content = createFiberImplClass(6, content, null, mode);
		content.lanes = lanes;
		return content;
	}
	function createFiberFromDehydratedFragment(dehydratedNode) {
		var fiber = createFiberImplClass(18, null, null, 0);
		fiber.stateNode = dehydratedNode;
		return fiber;
	}
	function createFiberFromPortal(portal, mode, lanes) {
		mode = createFiberImplClass(4, null !== portal.children ? portal.children : [], portal.key, mode);
		mode.lanes = lanes;
		mode.stateNode = {
			containerInfo: portal.containerInfo,
			pendingChildren: null,
			implementation: portal.implementation
		};
		return mode;
	}
	var CapturedStacks = /* @__PURE__ */ new WeakMap();
	function createCapturedValueAtFiber(value, source) {
		if ("object" === typeof value && null !== value) {
			var existing = CapturedStacks.get(value);
			if (void 0 !== existing) return existing;
			source = {
				value,
				source,
				stack: getStackByFiberInDevAndProd(source)
			};
			CapturedStacks.set(value, source);
			return source;
		}
		return {
			value,
			source,
			stack: getStackByFiberInDevAndProd(source)
		};
	}
	var forkStack = [];
	var forkStackIndex = 0;
	var treeForkProvider = null;
	var treeForkCount = 0;
	var idStack = [];
	var idStackIndex = 0;
	var treeContextProvider = null;
	var treeContextId = 1;
	var treeContextOverflow = "";
	function pushTreeFork(workInProgress, totalChildren) {
		forkStack[forkStackIndex++] = treeForkCount;
		forkStack[forkStackIndex++] = treeForkProvider;
		treeForkProvider = workInProgress;
		treeForkCount = totalChildren;
	}
	function pushTreeId(workInProgress, totalChildren, index) {
		idStack[idStackIndex++] = treeContextId;
		idStack[idStackIndex++] = treeContextOverflow;
		idStack[idStackIndex++] = treeContextProvider;
		treeContextProvider = workInProgress;
		var baseIdWithLeadingBit = treeContextId;
		workInProgress = treeContextOverflow;
		var baseLength = 32 - clz32(baseIdWithLeadingBit) - 1;
		baseIdWithLeadingBit &= ~(1 << baseLength);
		index += 1;
		var length = 32 - clz32(totalChildren) + baseLength;
		if (30 < length) {
			var numberOfOverflowBits = baseLength - baseLength % 5;
			length = (baseIdWithLeadingBit & (1 << numberOfOverflowBits) - 1).toString(32);
			baseIdWithLeadingBit >>= numberOfOverflowBits;
			baseLength -= numberOfOverflowBits;
			treeContextId = 1 << 32 - clz32(totalChildren) + baseLength | index << baseLength | baseIdWithLeadingBit;
			treeContextOverflow = length + workInProgress;
		} else treeContextId = 1 << length | index << baseLength | baseIdWithLeadingBit, treeContextOverflow = workInProgress;
	}
	function pushMaterializedTreeId(workInProgress) {
		null !== workInProgress.return && (pushTreeFork(workInProgress, 1), pushTreeId(workInProgress, 1, 0));
	}
	function popTreeContext(workInProgress) {
		for (; workInProgress === treeForkProvider;) treeForkProvider = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null, treeForkCount = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null;
		for (; workInProgress === treeContextProvider;) treeContextProvider = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextOverflow = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextId = idStack[--idStackIndex], idStack[idStackIndex] = null;
	}
	function restoreSuspendedTreeContext(workInProgress, suspendedContext) {
		idStack[idStackIndex++] = treeContextId;
		idStack[idStackIndex++] = treeContextOverflow;
		idStack[idStackIndex++] = treeContextProvider;
		treeContextId = suspendedContext.id;
		treeContextOverflow = suspendedContext.overflow;
		treeContextProvider = workInProgress;
	}
	var hydrationParentFiber = null;
	var nextHydratableInstance = null;
	var isHydrating = !1;
	var hydrationErrors = null;
	var rootOrSingletonContext = !1;
	var HydrationMismatchException = Error(formatProdErrorMessage(519));
	function throwOnHydrationMismatch(fiber) {
		queueHydrationError(createCapturedValueAtFiber(Error(formatProdErrorMessage(418, 1 < arguments.length && void 0 !== arguments[1] && arguments[1] ? "text" : "HTML", "")), fiber));
		throw HydrationMismatchException;
	}
	function prepareToHydrateHostInstance(fiber) {
		var instance = fiber.stateNode, type = fiber.type, props = fiber.memoizedProps;
		instance[internalInstanceKey] = fiber;
		instance[internalPropsKey] = props;
		switch (type) {
			case "dialog":
				listenToNonDelegatedEvent("cancel", instance);
				listenToNonDelegatedEvent("close", instance);
				break;
			case "iframe":
			case "object":
			case "embed":
				listenToNonDelegatedEvent("load", instance);
				break;
			case "video":
			case "audio":
				for (type = 0; type < mediaEventTypes.length; type++) listenToNonDelegatedEvent(mediaEventTypes[type], instance);
				break;
			case "source":
				listenToNonDelegatedEvent("error", instance);
				break;
			case "img":
			case "image":
			case "link":
				listenToNonDelegatedEvent("error", instance);
				listenToNonDelegatedEvent("load", instance);
				break;
			case "details":
				listenToNonDelegatedEvent("toggle", instance);
				break;
			case "input":
				listenToNonDelegatedEvent("invalid", instance);
				initInput(instance, props.value, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name, !0);
				break;
			case "select":
				listenToNonDelegatedEvent("invalid", instance);
				break;
			case "textarea": listenToNonDelegatedEvent("invalid", instance), initTextarea(instance, props.value, props.defaultValue, props.children);
		}
		type = props.children;
		"string" !== typeof type && "number" !== typeof type && "bigint" !== typeof type || instance.textContent === "" + type || !0 === props.suppressHydrationWarning || checkForUnmatchedText(instance.textContent, type) ? (null != props.popover && (listenToNonDelegatedEvent("beforetoggle", instance), listenToNonDelegatedEvent("toggle", instance)), null != props.onScroll && listenToNonDelegatedEvent("scroll", instance), null != props.onScrollEnd && listenToNonDelegatedEvent("scrollend", instance), null != props.onClick && (instance.onclick = noop$1), instance = !0) : instance = !1;
		instance || throwOnHydrationMismatch(fiber, !0);
	}
	function popToNextHostParent(fiber) {
		for (hydrationParentFiber = fiber.return; hydrationParentFiber;) switch (hydrationParentFiber.tag) {
			case 5:
			case 31:
			case 13:
				rootOrSingletonContext = !1;
				return;
			case 27:
			case 3:
				rootOrSingletonContext = !0;
				return;
			default: hydrationParentFiber = hydrationParentFiber.return;
		}
	}
	function popHydrationState(fiber) {
		if (fiber !== hydrationParentFiber) return !1;
		if (!isHydrating) return popToNextHostParent(fiber), isHydrating = !0, !1;
		var tag = fiber.tag, JSCompiler_temp;
		if (JSCompiler_temp = 3 !== tag && 27 !== tag) {
			if (JSCompiler_temp = 5 === tag) JSCompiler_temp = fiber.type, JSCompiler_temp = !("form" !== JSCompiler_temp && "button" !== JSCompiler_temp) || shouldSetTextContent(fiber.type, fiber.memoizedProps);
			JSCompiler_temp = !JSCompiler_temp;
		}
		JSCompiler_temp && nextHydratableInstance && throwOnHydrationMismatch(fiber);
		popToNextHostParent(fiber);
		if (13 === tag) {
			fiber = fiber.memoizedState;
			fiber = null !== fiber ? fiber.dehydrated : null;
			if (!fiber) throw Error(formatProdErrorMessage(317));
			nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
		} else if (31 === tag) {
			fiber = fiber.memoizedState;
			fiber = null !== fiber ? fiber.dehydrated : null;
			if (!fiber) throw Error(formatProdErrorMessage(317));
			nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
		} else 27 === tag ? (tag = nextHydratableInstance, isSingletonScope(fiber.type) ? (fiber = previousHydratableOnEnteringScopedSingleton, previousHydratableOnEnteringScopedSingleton = null, nextHydratableInstance = fiber) : nextHydratableInstance = tag) : nextHydratableInstance = hydrationParentFiber ? getNextHydratable(fiber.stateNode.nextSibling) : null;
		return !0;
	}
	function resetHydrationState() {
		nextHydratableInstance = hydrationParentFiber = null;
		isHydrating = !1;
	}
	function upgradeHydrationErrorsToRecoverable() {
		var queuedErrors = hydrationErrors;
		null !== queuedErrors && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = queuedErrors : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, queuedErrors), hydrationErrors = null);
		return queuedErrors;
	}
	function queueHydrationError(error) {
		null === hydrationErrors ? hydrationErrors = [error] : hydrationErrors.push(error);
	}
	var valueCursor = createCursor(null);
	var currentlyRenderingFiber$1 = null;
	var lastContextDependency = null;
	function pushProvider(providerFiber, context, nextValue) {
		push(valueCursor, context._currentValue);
		context._currentValue = nextValue;
	}
	function popProvider(context) {
		context._currentValue = valueCursor.current;
		pop(valueCursor);
	}
	function scheduleContextWorkOnParentPath(parent, renderLanes, propagationRoot) {
		for (; null !== parent;) {
			var alternate = parent.alternate;
			(parent.childLanes & renderLanes) !== renderLanes ? (parent.childLanes |= renderLanes, null !== alternate && (alternate.childLanes |= renderLanes)) : null !== alternate && (alternate.childLanes & renderLanes) !== renderLanes && (alternate.childLanes |= renderLanes);
			if (parent === propagationRoot) break;
			parent = parent.return;
		}
	}
	function propagateContextChanges(workInProgress, contexts, renderLanes, forcePropagateEntireTree) {
		var fiber = workInProgress.child;
		null !== fiber && (fiber.return = workInProgress);
		for (; null !== fiber;) {
			var list = fiber.dependencies;
			if (null !== list) {
				var nextFiber = fiber.child;
				list = list.firstContext;
				a: for (; null !== list;) {
					var dependency = list;
					list = fiber;
					for (var i = 0; i < contexts.length; i++) if (dependency.context === contexts[i]) {
						list.lanes |= renderLanes;
						dependency = list.alternate;
						null !== dependency && (dependency.lanes |= renderLanes);
						scheduleContextWorkOnParentPath(list.return, renderLanes, workInProgress);
						forcePropagateEntireTree || (nextFiber = null);
						break a;
					}
					list = dependency.next;
				}
			} else if (18 === fiber.tag) {
				nextFiber = fiber.return;
				if (null === nextFiber) throw Error(formatProdErrorMessage(341));
				nextFiber.lanes |= renderLanes;
				list = nextFiber.alternate;
				null !== list && (list.lanes |= renderLanes);
				scheduleContextWorkOnParentPath(nextFiber, renderLanes, workInProgress);
				nextFiber = null;
			} else 13 === fiber.tag && null !== fiber.memoizedState && null === fiber.memoizedState.dehydrated ? (fiber.lanes |= renderLanes, nextFiber = fiber.alternate, null !== nextFiber && (nextFiber.lanes |= renderLanes), scheduleContextWorkOnParentPath(fiber.return, renderLanes, workInProgress), nextFiber = fiber.child, nextFiber = null !== nextFiber ? nextFiber.sibling : null) : nextFiber = fiber.child;
			if (null !== nextFiber) nextFiber.return = fiber;
			else for (nextFiber = fiber; null !== nextFiber;) {
				if (nextFiber === workInProgress) {
					nextFiber = null;
					break;
				}
				fiber = nextFiber.sibling;
				if (null !== fiber) {
					fiber.return = nextFiber.return;
					nextFiber = fiber;
					break;
				}
				nextFiber = nextFiber.return;
			}
			fiber = nextFiber;
		}
	}
	function propagateParentContextChanges(current, workInProgress, renderLanes, forcePropagateEntireTree) {
		current = null;
		for (var parent = workInProgress, isInsidePropagationBailout = !1; null !== parent;) {
			if (!isInsidePropagationBailout) {
				if (0 !== (parent.flags & 524288)) isInsidePropagationBailout = !0;
				else if (0 !== (parent.flags & 262144)) break;
			}
			if (10 === parent.tag) {
				var currentParent = parent.alternate;
				if (null === currentParent) throw Error(formatProdErrorMessage(387));
				currentParent = currentParent.memoizedProps;
				if (null !== currentParent) {
					var context = parent.type;
					objectIs(parent.pendingProps.value, currentParent.value) || (null !== current ? current.push(context) : current = [context]);
				}
			} else if (parent === hostTransitionProviderCursor.current) {
				currentParent = parent.alternate;
				if (null === currentParent) throw Error(formatProdErrorMessage(387));
				currentParent.memoizedState.memoizedState !== parent.memoizedState.memoizedState && (null !== current ? current.push(HostTransitionContext) : current = [HostTransitionContext]);
			}
			parent = parent.return;
		}
		null !== current && propagateContextChanges(workInProgress, current, renderLanes, forcePropagateEntireTree);
		workInProgress.flags |= 262144;
		return null !== current;
	}
	function checkIfContextChanged(currentDependencies) {
		for (currentDependencies = currentDependencies.firstContext; null !== currentDependencies;) {
			if (!objectIs(currentDependencies.context._currentValue, currentDependencies.memoizedValue)) return !0;
			currentDependencies = currentDependencies.next;
		}
		return !1;
	}
	function prepareToReadContext(workInProgress) {
		currentlyRenderingFiber$1 = workInProgress;
		lastContextDependency = null;
		workInProgress = workInProgress.dependencies;
		null !== workInProgress && (workInProgress.firstContext = null);
	}
	function readContext(context) {
		return readContextForConsumer(currentlyRenderingFiber$1, context);
	}
	function readContextDuringReconciliation(consumer, context) {
		null === currentlyRenderingFiber$1 && prepareToReadContext(consumer);
		return readContextForConsumer(consumer, context);
	}
	function readContextForConsumer(consumer, context) {
		var value = context._currentValue;
		context = {
			context,
			memoizedValue: value,
			next: null
		};
		if (null === lastContextDependency) {
			if (null === consumer) throw Error(formatProdErrorMessage(308));
			lastContextDependency = context;
			consumer.dependencies = {
				lanes: 0,
				firstContext: context
			};
			consumer.flags |= 524288;
		} else lastContextDependency = lastContextDependency.next = context;
		return value;
	}
	var AbortControllerLocal = "undefined" !== typeof AbortController ? AbortController : function() {
		var listeners = [], signal = this.signal = {
			aborted: !1,
			addEventListener: function(type, listener) {
				listeners.push(listener);
			}
		};
		this.abort = function() {
			signal.aborted = !0;
			listeners.forEach(function(listener) {
				return listener();
			});
		};
	};
	var scheduleCallback$2 = Scheduler.unstable_scheduleCallback;
	var NormalPriority = Scheduler.unstable_NormalPriority;
	var CacheContext = {
		$$typeof: REACT_CONTEXT_TYPE,
		Consumer: null,
		Provider: null,
		_currentValue: null,
		_currentValue2: null,
		_threadCount: 0
	};
	function createCache() {
		return {
			controller: new AbortControllerLocal(),
			data: /* @__PURE__ */ new Map(),
			refCount: 0
		};
	}
	function releaseCache(cache) {
		cache.refCount--;
		0 === cache.refCount && scheduleCallback$2(NormalPriority, function() {
			cache.controller.abort();
		});
	}
	function queueTransitionTypes(root, transitionTypes) {
		if (0 !== (root.pendingLanes & 4194048)) {
			var queued = root.transitionTypes;
			null === queued && (queued = root.transitionTypes = []);
			for (root = 0; root < transitionTypes.length; root++) {
				var transitionType = transitionTypes[root];
				-1 === queued.indexOf(transitionType) && queued.push(transitionType);
			}
		}
	}
	var entangledTransitionTypes = null;
	function claimQueuedTransitionTypes(root) {
		var claimed = root.transitionTypes;
		root.transitionTypes = null;
		return claimed;
	}
	var currentEntangledListeners = null;
	var currentEntangledPendingCount = 0;
	var currentEntangledLane = 0;
	var currentEntangledActionThenable = null;
	function entangleAsyncAction(transition, thenable) {
		if (null === currentEntangledListeners) {
			var entangledListeners = currentEntangledListeners = [];
			currentEntangledPendingCount = 0;
			currentEntangledLane = requestTransitionLane();
			currentEntangledActionThenable = {
				status: "pending",
				value: void 0,
				then: function(resolve) {
					entangledListeners.push(resolve);
				}
			};
		}
		currentEntangledPendingCount++;
		thenable.then(pingEngtangledActionScope, pingEngtangledActionScope);
		return thenable;
	}
	function pingEngtangledActionScope() {
		if (0 === --currentEntangledPendingCount && (entangledTransitionTypes = null, null !== currentEntangledListeners)) {
			null !== currentEntangledActionThenable && (currentEntangledActionThenable.status = "fulfilled");
			var listeners = currentEntangledListeners;
			currentEntangledListeners = null;
			currentEntangledLane = 0;
			currentEntangledActionThenable = null;
			for (var i = 0; i < listeners.length; i++) (0, listeners[i])();
		}
	}
	function chainThenableValue(thenable, result) {
		var listeners = [], thenableWithOverride = {
			status: "pending",
			value: null,
			reason: null,
			then: function(resolve) {
				listeners.push(resolve);
			}
		};
		thenable.then(function() {
			thenableWithOverride.status = "fulfilled";
			thenableWithOverride.value = result;
			for (var i = 0; i < listeners.length; i++) (0, listeners[i])(result);
		}, function(error) {
			thenableWithOverride.status = "rejected";
			thenableWithOverride.reason = error;
			for (error = 0; error < listeners.length; error++) (0, listeners[error])(void 0);
		});
		return thenableWithOverride;
	}
	var prevOnStartTransitionFinish = ReactSharedInternals.S;
	ReactSharedInternals.S = function(transition, returnValue) {
		globalMostRecentTransitionTime = now();
		"object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && entangleAsyncAction(transition, returnValue);
		if (null !== entangledTransitionTypes) for (var root$28 = firstScheduledRoot; null !== root$28;) queueTransitionTypes(root$28, entangledTransitionTypes), root$28 = root$28.next;
		root$28 = transition.types;
		if (null !== root$28) {
			for (var root$29 = firstScheduledRoot; null !== root$29;) queueTransitionTypes(root$29, root$28), root$29 = root$29.next;
			if (0 !== currentEntangledLane) {
				root$29 = entangledTransitionTypes;
				null === root$29 && (root$29 = entangledTransitionTypes = []);
				for (var i = 0; i < root$28.length; i++) {
					var transitionType = root$28[i];
					-1 === root$29.indexOf(transitionType) && root$29.push(transitionType);
				}
			}
		}
		null !== prevOnStartTransitionFinish && prevOnStartTransitionFinish(transition, returnValue);
	};
	var resumedCache = createCursor(null);
	function peekCacheFromPool() {
		var cacheResumedFromPreviousRender = resumedCache.current;
		return null !== cacheResumedFromPreviousRender ? cacheResumedFromPreviousRender : workInProgressRoot.pooledCache;
	}
	function pushTransition(offscreenWorkInProgress, prevCachePool) {
		null === prevCachePool ? push(resumedCache, resumedCache.current) : push(resumedCache, prevCachePool.pool);
	}
	function getSuspendedCache() {
		var cacheFromPool = peekCacheFromPool();
		return null === cacheFromPool ? null : {
			parent: CacheContext._currentValue,
			pool: cacheFromPool
		};
	}
	var SuspenseException = Error(formatProdErrorMessage(460));
	var SuspenseyCommitException = Error(formatProdErrorMessage(474));
	var SuspenseActionException = Error(formatProdErrorMessage(542));
	var noopSuspenseyCommitThenable = { then: function() {} };
	function isThenableResolved(thenable) {
		thenable = thenable.status;
		return "fulfilled" === thenable || "rejected" === thenable;
	}
	function trackUsedThenable(thenableState, thenable, index) {
		index = thenableState[index];
		void 0 === index ? thenableState.push(thenable) : index !== thenable && (thenable.then(noop$1, noop$1), thenable = index);
		switch (thenable.status) {
			case "fulfilled": return thenable.value;
			case "rejected":
				thenableState = thenable.reason;
				checkIfUseWrappedInAsyncCatch(thenableState);
				if (void 0 === thenableState && !("reason" in thenable)) throw Error(formatProdErrorMessage(600));
				throw thenableState;
			default:
				if ("string" === typeof thenable.status) thenable.then(noop$1, noop$1);
				else {
					thenableState = workInProgressRoot;
					if (null !== thenableState && 100 < thenableState.shellSuspendCounter) throw Error(formatProdErrorMessage(482));
					thenableState = thenable;
					thenableState.status = "pending";
					thenableState.then(function(fulfilledValue) {
						if ("pending" === thenable.status) {
							var fulfilledThenable = thenable;
							fulfilledThenable.status = "fulfilled";
							fulfilledThenable.value = fulfilledValue;
						}
					}, function(error) {
						if ("pending" === thenable.status) {
							var rejectedThenable = thenable;
							rejectedThenable.status = "rejected";
							rejectedThenable.reason = error;
						}
					});
				}
				switch (thenable.status) {
					case "fulfilled": return thenable.value;
					case "rejected": throw thenableState = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState), thenableState;
				}
				suspendedThenable = thenable;
				throw SuspenseException;
		}
	}
	function resolveLazy(lazyType) {
		try {
			return (0, lazyType._init)(lazyType._payload);
		} catch (x) {
			if (null !== x && "object" === typeof x && "function" === typeof x.then) throw suspendedThenable = x, SuspenseException;
			throw x;
		}
	}
	var suspendedThenable = null;
	function getSuspendedThenable() {
		if (null === suspendedThenable) throw Error(formatProdErrorMessage(459));
		var thenable = suspendedThenable;
		suspendedThenable = null;
		return thenable;
	}
	function checkIfUseWrappedInAsyncCatch(rejectedReason) {
		if (rejectedReason === SuspenseException || rejectedReason === SuspenseActionException) throw Error(formatProdErrorMessage(483));
	}
	var thenableState$1 = null;
	var thenableIndexCounter$1 = 0;
	function unwrapThenable(thenable) {
		var index = thenableIndexCounter$1;
		thenableIndexCounter$1 += 1;
		null === thenableState$1 && (thenableState$1 = []);
		return trackUsedThenable(thenableState$1, thenable, index);
	}
	function coerceRef(workInProgress, element) {
		element = element.props.ref;
		workInProgress.ref = void 0 !== element ? element : null;
	}
	function throwOnInvalidObjectTypeImpl(returnFiber, newChild) {
		if (newChild.$$typeof === REACT_LEGACY_ELEMENT_TYPE) throw Error(formatProdErrorMessage(525));
		returnFiber = Object.prototype.toString.call(newChild);
		throw Error(formatProdErrorMessage(31, "[object Object]" === returnFiber ? "object with keys {" + Object.keys(newChild).join(", ") + "}" : returnFiber));
	}
	function createChildReconciler(shouldTrackSideEffects) {
		function deleteChild(returnFiber, childToDelete) {
			if (shouldTrackSideEffects) {
				var deletions = returnFiber.deletions;
				null === deletions ? (returnFiber.deletions = [childToDelete], returnFiber.flags |= 16) : deletions.push(childToDelete);
			}
		}
		function deleteRemainingChildren(returnFiber, currentFirstChild) {
			if (!shouldTrackSideEffects) return null;
			for (; null !== currentFirstChild;) deleteChild(returnFiber, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
			return null;
		}
		function mapRemainingChildren(currentFirstChild) {
			for (var existingChildren = /* @__PURE__ */ new Map(); null !== currentFirstChild;) null === currentFirstChild.key ? existingChildren.set(currentFirstChild.index, currentFirstChild) : existingChildren.set(currentFirstChild.key, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
			return existingChildren;
		}
		function useFiber(fiber, pendingProps) {
			fiber = createWorkInProgress(fiber, pendingProps);
			fiber.index = 0;
			fiber.sibling = null;
			return fiber;
		}
		function placeChild(newFiber, lastPlacedIndex, newIndex) {
			newFiber.index = newIndex;
			if (!shouldTrackSideEffects) return newFiber.flags |= 1048576, lastPlacedIndex;
			newIndex = newFiber.alternate;
			if (null !== newIndex) return newIndex = newIndex.index, newIndex < lastPlacedIndex ? (newFiber.flags |= 2, lastPlacedIndex) : newIndex;
			newFiber.flags |= 0x8000002;
			return lastPlacedIndex;
		}
		function placeSingleChild(newFiber) {
			shouldTrackSideEffects && null === newFiber.alternate && (newFiber.flags |= 0x8000002);
			return newFiber;
		}
		function updateTextNode(returnFiber, current, textContent, lanes) {
			if (null === current || 6 !== current.tag) return current = createFiberFromText(textContent, returnFiber.mode, lanes), current.return = returnFiber, current;
			current = useFiber(current, textContent);
			current.return = returnFiber;
			return current;
		}
		function updateElement(returnFiber, current, element, lanes) {
			var elementType = element.type;
			if (elementType === REACT_FRAGMENT_TYPE) return returnFiber = updateFragment(returnFiber, current, element.props.children, lanes, element.key), coerceRef(returnFiber, element), returnFiber;
			if (null !== current && (current.elementType === elementType || "object" === typeof elementType && null !== elementType && elementType.$$typeof === REACT_LAZY_TYPE && resolveLazy(elementType) === current.type)) return current = useFiber(current, element.props), coerceRef(current, element), current.return = returnFiber, current;
			current = createFiberFromTypeAndProps(element.type, element.key, element.props, null, returnFiber.mode, lanes);
			coerceRef(current, element);
			current.return = returnFiber;
			return current;
		}
		function updatePortal(returnFiber, current, portal, lanes) {
			if (null === current || 4 !== current.tag || current.stateNode.containerInfo !== portal.containerInfo || current.stateNode.implementation !== portal.implementation) return current = createFiberFromPortal(portal, returnFiber.mode, lanes), current.return = returnFiber, current;
			current = useFiber(current, portal.children || []);
			current.return = returnFiber;
			return current;
		}
		function updateFragment(returnFiber, current, fragment, lanes, key) {
			if (null === current || 7 !== current.tag) return current = createFiberFromFragment(fragment, returnFiber.mode, lanes, key), current.return = returnFiber, current;
			current = useFiber(current, fragment);
			current.return = returnFiber;
			return current;
		}
		function createChild(returnFiber, newChild, lanes) {
			if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return newChild = createFiberFromText("" + newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE: return lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, lanes;
					case REACT_PORTAL_TYPE: return newChild = createFiberFromPortal(newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), createChild(returnFiber, newChild, lanes);
				}
				if (isArrayImpl(newChild) || getIteratorFn(newChild)) return newChild = createFiberFromFragment(newChild, returnFiber.mode, lanes, null), newChild.return = returnFiber, newChild;
				if ("function" === typeof newChild.then) return createChild(returnFiber, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return createChild(returnFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return null;
		}
		function updateSlot(returnFiber, oldFiber, newChild, lanes) {
			var key = null !== oldFiber ? oldFiber.key : null;
			if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return null !== key ? null : updateTextNode(returnFiber, oldFiber, "" + newChild, lanes);
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE: return newChild.key === key ? updateElement(returnFiber, oldFiber, newChild, lanes) : null;
					case REACT_PORTAL_TYPE: return newChild.key === key ? updatePortal(returnFiber, oldFiber, newChild, lanes) : null;
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), updateSlot(returnFiber, oldFiber, newChild, lanes);
				}
				if (isArrayImpl(newChild) || getIteratorFn(newChild)) return null !== key ? null : updateFragment(returnFiber, oldFiber, newChild, lanes, null);
				if ("function" === typeof newChild.then) return updateSlot(returnFiber, oldFiber, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return updateSlot(returnFiber, oldFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return null;
		}
		function updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes) {
			if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return existingChildren = existingChildren.get(newIdx) || null, updateTextNode(returnFiber, existingChildren, "" + newChild, lanes);
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE: return existingChildren = existingChildren.get(null === newChild.key ? newIdx : newChild.key) || null, updateElement(returnFiber, existingChildren, newChild, lanes);
					case REACT_PORTAL_TYPE: return existingChildren = existingChildren.get(null === newChild.key ? newIdx : newChild.key) || null, updatePortal(returnFiber, existingChildren, newChild, lanes);
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes);
				}
				if (isArrayImpl(newChild) || getIteratorFn(newChild)) return existingChildren = existingChildren.get(newIdx) || null, updateFragment(returnFiber, existingChildren, newChild, lanes, null);
				if ("function" === typeof newChild.then) return updateFromMap(existingChildren, returnFiber, newIdx, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return updateFromMap(existingChildren, returnFiber, newIdx, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return null;
		}
		function reconcileChildrenArray(returnFiber, currentFirstChild, newChildren, lanes) {
			for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null; null !== oldFiber && newIdx < newChildren.length; newIdx++) {
				oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
				var newFiber = updateSlot(returnFiber, oldFiber, newChildren[newIdx], lanes);
				if (null === newFiber) {
					null === oldFiber && (oldFiber = nextOldFiber);
					break;
				}
				shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
				currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
				null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
				previousNewFiber = newFiber;
				oldFiber = nextOldFiber;
			}
			if (newIdx === newChildren.length) return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
			if (null === oldFiber) {
				for (; newIdx < newChildren.length; newIdx++) oldFiber = createChild(returnFiber, newChildren[newIdx], lanes), null !== oldFiber && (currentFirstChild = placeChild(oldFiber, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = oldFiber : previousNewFiber.sibling = oldFiber, previousNewFiber = oldFiber);
				isHydrating && pushTreeFork(returnFiber, newIdx);
				return resultingFirstChild;
			}
			for (oldFiber = mapRemainingChildren(oldFiber); newIdx < newChildren.length; newIdx++) nextOldFiber = updateFromMap(oldFiber, returnFiber, newIdx, newChildren[newIdx], lanes), null !== nextOldFiber && (shouldTrackSideEffects && (newFiber = nextOldFiber.alternate, null !== newFiber && oldFiber.delete(null === newFiber.key ? newIdx : newFiber.key)), currentFirstChild = placeChild(nextOldFiber, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = nextOldFiber : previousNewFiber.sibling = nextOldFiber, previousNewFiber = nextOldFiber);
			shouldTrackSideEffects && oldFiber.forEach(function(child) {
				return deleteChild(returnFiber, child);
			});
			isHydrating && pushTreeFork(returnFiber, newIdx);
			return resultingFirstChild;
		}
		function reconcileChildrenIterator(returnFiber, currentFirstChild, newChildren, lanes) {
			if (null == newChildren) throw Error(formatProdErrorMessage(151));
			for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null, step = newChildren.next(); null !== oldFiber && !step.done; newIdx++, step = newChildren.next()) {
				oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
				var newFiber = updateSlot(returnFiber, oldFiber, step.value, lanes);
				if (null === newFiber) {
					null === oldFiber && (oldFiber = nextOldFiber);
					break;
				}
				shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
				currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
				null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
				previousNewFiber = newFiber;
				oldFiber = nextOldFiber;
			}
			if (step.done) return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
			if (null === oldFiber) {
				for (; !step.done; newIdx++, step = newChildren.next()) step = createChild(returnFiber, step.value, lanes), null !== step && (currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
				isHydrating && pushTreeFork(returnFiber, newIdx);
				return resultingFirstChild;
			}
			for (oldFiber = mapRemainingChildren(oldFiber); !step.done; newIdx++, step = newChildren.next()) step = updateFromMap(oldFiber, returnFiber, newIdx, step.value, lanes), null !== step && (shouldTrackSideEffects && (nextOldFiber = step.alternate, null !== nextOldFiber && oldFiber.delete(null === nextOldFiber.key ? newIdx : nextOldFiber.key)), currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
			shouldTrackSideEffects && oldFiber.forEach(function(child) {
				return deleteChild(returnFiber, child);
			});
			isHydrating && pushTreeFork(returnFiber, newIdx);
			return resultingFirstChild;
		}
		function reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes) {
			"object" === typeof newChild && null !== newChild && newChild.type === REACT_FRAGMENT_TYPE && null === newChild.key && void 0 === newChild.props.ref && (newChild = newChild.props.children);
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE:
						a: {
							for (var key = newChild.key; null !== currentFirstChild;) {
								if (currentFirstChild.key === key) {
									key = newChild.type;
									if (key === REACT_FRAGMENT_TYPE) {
										if (7 === currentFirstChild.tag) {
											deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
											lanes = useFiber(currentFirstChild, newChild.props.children);
											coerceRef(lanes, newChild);
											lanes.return = returnFiber;
											returnFiber = lanes;
											break a;
										}
									} else if (currentFirstChild.elementType === key || "object" === typeof key && null !== key && key.$$typeof === REACT_LAZY_TYPE && resolveLazy(key) === currentFirstChild.type) {
										deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
										lanes = useFiber(currentFirstChild, newChild.props);
										coerceRef(lanes, newChild);
										lanes.return = returnFiber;
										returnFiber = lanes;
										break a;
									}
									deleteRemainingChildren(returnFiber, currentFirstChild);
									break;
								} else deleteChild(returnFiber, currentFirstChild);
								currentFirstChild = currentFirstChild.sibling;
							}
							newChild.type === REACT_FRAGMENT_TYPE ? (lanes = createFiberFromFragment(newChild.props.children, returnFiber.mode, lanes, newChild.key), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes) : (lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes);
						}
						return placeSingleChild(returnFiber);
					case REACT_PORTAL_TYPE:
						a: {
							for (key = newChild.key; null !== currentFirstChild;) {
								if (currentFirstChild.key === key) if (4 === currentFirstChild.tag && currentFirstChild.stateNode.containerInfo === newChild.containerInfo && currentFirstChild.stateNode.implementation === newChild.implementation) {
									deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
									lanes = useFiber(currentFirstChild, newChild.children || []);
									lanes.return = returnFiber;
									returnFiber = lanes;
									break a;
								} else {
									deleteRemainingChildren(returnFiber, currentFirstChild);
									break;
								}
								else deleteChild(returnFiber, currentFirstChild);
								currentFirstChild = currentFirstChild.sibling;
							}
							lanes = createFiberFromPortal(newChild, returnFiber.mode, lanes);
							lanes.return = returnFiber;
							returnFiber = lanes;
						}
						return placeSingleChild(returnFiber);
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
				}
				if (isArrayImpl(newChild)) return reconcileChildrenArray(returnFiber, currentFirstChild, newChild, lanes);
				if (getIteratorFn(newChild)) {
					key = getIteratorFn(newChild);
					if ("function" !== typeof key) throw Error(formatProdErrorMessage(150));
					newChild = key.call(newChild);
					return reconcileChildrenIterator(returnFiber, currentFirstChild, newChild, lanes);
				}
				if ("function" === typeof newChild.then) return reconcileChildFibersImpl(returnFiber, currentFirstChild, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return reconcileChildFibersImpl(returnFiber, currentFirstChild, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return "string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild ? (newChild = "" + newChild, null !== currentFirstChild && 6 === currentFirstChild.tag ? (deleteRemainingChildren(returnFiber, currentFirstChild.sibling), lanes = useFiber(currentFirstChild, newChild), lanes.return = returnFiber, returnFiber = lanes) : (deleteRemainingChildren(returnFiber, currentFirstChild), lanes = createFiberFromText(newChild, returnFiber.mode, lanes), lanes.return = returnFiber, returnFiber = lanes), placeSingleChild(returnFiber)) : deleteRemainingChildren(returnFiber, currentFirstChild);
		}
		return function(returnFiber, currentFirstChild, newChild, lanes) {
			try {
				thenableIndexCounter$1 = 0;
				var firstChildFiber = reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
				thenableState$1 = null;
				return firstChildFiber;
			} catch (x) {
				if (x === SuspenseException || x === SuspenseActionException) throw x;
				var fiber = createFiberImplClass(29, x, null, returnFiber.mode);
				fiber.lanes = lanes;
				fiber.return = returnFiber;
				return fiber;
			}
		};
	}
	var reconcileChildFibers = createChildReconciler(!0);
	var mountChildFibers = createChildReconciler(!1);
	var hasForceUpdate = !1;
	function initializeUpdateQueue(fiber) {
		fiber.updateQueue = {
			baseState: fiber.memoizedState,
			firstBaseUpdate: null,
			lastBaseUpdate: null,
			shared: {
				pending: null,
				lanes: 0,
				hiddenCallbacks: null
			},
			callbacks: null
		};
	}
	function cloneUpdateQueue(current, workInProgress) {
		current = current.updateQueue;
		workInProgress.updateQueue === current && (workInProgress.updateQueue = {
			baseState: current.baseState,
			firstBaseUpdate: current.firstBaseUpdate,
			lastBaseUpdate: current.lastBaseUpdate,
			shared: current.shared,
			callbacks: null
		});
	}
	function createUpdate(lane) {
		return {
			lane,
			tag: 0,
			payload: null,
			callback: null,
			next: null
		};
	}
	function enqueueUpdate(fiber, update, lane) {
		var updateQueue = fiber.updateQueue;
		if (null === updateQueue) return null;
		updateQueue = updateQueue.shared;
		if (0 !== (executionContext & 2)) {
			var pending = updateQueue.pending;
			null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
			updateQueue.pending = update;
			update = getRootForUpdatedFiber(fiber);
			markUpdateLaneFromFiberToRoot(fiber, null, lane);
			return update;
		}
		enqueueUpdate$1(fiber, updateQueue, update, lane);
		return getRootForUpdatedFiber(fiber);
	}
	function entangleTransitions(root, fiber, lane) {
		fiber = fiber.updateQueue;
		if (null !== fiber && (fiber = fiber.shared, 0 !== (lane & 4194048))) {
			var queueLanes = fiber.lanes;
			queueLanes &= root.pendingLanes;
			lane |= queueLanes;
			fiber.lanes = lane;
			markRootEntangled(root, lane);
		}
	}
	function enqueueCapturedUpdate(workInProgress, capturedUpdate) {
		var queue = workInProgress.updateQueue, current = workInProgress.alternate;
		if (null !== current && (current = current.updateQueue, queue === current)) {
			var newFirst = null, newLast = null;
			queue = queue.firstBaseUpdate;
			if (null !== queue) {
				do {
					var clone = {
						lane: queue.lane,
						tag: queue.tag,
						payload: queue.payload,
						callback: null,
						next: null
					};
					null === newLast ? newFirst = newLast = clone : newLast = newLast.next = clone;
					queue = queue.next;
				} while (null !== queue);
				null === newLast ? newFirst = newLast = capturedUpdate : newLast = newLast.next = capturedUpdate;
			} else newFirst = newLast = capturedUpdate;
			queue = {
				baseState: current.baseState,
				firstBaseUpdate: newFirst,
				lastBaseUpdate: newLast,
				shared: current.shared,
				callbacks: current.callbacks
			};
			workInProgress.updateQueue = queue;
			return;
		}
		workInProgress = queue.lastBaseUpdate;
		null === workInProgress ? queue.firstBaseUpdate = capturedUpdate : workInProgress.next = capturedUpdate;
		queue.lastBaseUpdate = capturedUpdate;
	}
	var didReadFromEntangledAsyncAction = !1;
	function suspendIfUpdateReadFromEntangledAsyncAction() {
		if (didReadFromEntangledAsyncAction) {
			var entangledActionThenable = currentEntangledActionThenable;
			if (null !== entangledActionThenable) throw entangledActionThenable;
		}
	}
	function processUpdateQueue(workInProgress$jscomp$0, props, instance$jscomp$0, renderLanes) {
		didReadFromEntangledAsyncAction = !1;
		var queue = workInProgress$jscomp$0.updateQueue;
		hasForceUpdate = !1;
		var firstBaseUpdate = queue.firstBaseUpdate, lastBaseUpdate = queue.lastBaseUpdate, pendingQueue = queue.shared.pending;
		if (null !== pendingQueue) {
			queue.shared.pending = null;
			var lastPendingUpdate = pendingQueue, firstPendingUpdate = lastPendingUpdate.next;
			lastPendingUpdate.next = null;
			null === lastBaseUpdate ? firstBaseUpdate = firstPendingUpdate : lastBaseUpdate.next = firstPendingUpdate;
			lastBaseUpdate = lastPendingUpdate;
			var current = workInProgress$jscomp$0.alternate;
			null !== current && (current = current.updateQueue, pendingQueue = current.lastBaseUpdate, pendingQueue !== lastBaseUpdate && (null === pendingQueue ? current.firstBaseUpdate = firstPendingUpdate : pendingQueue.next = firstPendingUpdate, current.lastBaseUpdate = lastPendingUpdate));
		}
		if (null !== firstBaseUpdate) {
			var newState = queue.baseState;
			lastBaseUpdate = 0;
			current = firstPendingUpdate = lastPendingUpdate = null;
			pendingQueue = firstBaseUpdate;
			do {
				var updateLane = pendingQueue.lane & -536870913, isHiddenUpdate = updateLane !== pendingQueue.lane;
				if (isHiddenUpdate ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
					0 !== updateLane && updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction = !0);
					null !== current && (current = current.next = {
						lane: 0,
						tag: pendingQueue.tag,
						payload: pendingQueue.payload,
						callback: null,
						next: null
					});
					a: {
						var workInProgress = workInProgress$jscomp$0, update = pendingQueue;
						updateLane = props;
						var instance = instance$jscomp$0;
						switch (update.tag) {
							case 1:
								workInProgress = update.payload;
								if ("function" === typeof workInProgress) {
									newState = workInProgress.call(instance, newState, updateLane);
									break a;
								}
								newState = workInProgress;
								break a;
							case 3: workInProgress.flags = workInProgress.flags & -65537 | 128;
							case 0:
								workInProgress = update.payload;
								updateLane = "function" === typeof workInProgress ? workInProgress.call(instance, newState, updateLane) : workInProgress;
								if (null === updateLane || void 0 === updateLane) break a;
								newState = assign({}, newState, updateLane);
								break a;
							case 2: hasForceUpdate = !0;
						}
					}
					updateLane = pendingQueue.callback;
					null !== updateLane && (workInProgress$jscomp$0.flags |= 64, isHiddenUpdate && (workInProgress$jscomp$0.flags |= 8192), isHiddenUpdate = queue.callbacks, null === isHiddenUpdate ? queue.callbacks = [updateLane] : isHiddenUpdate.push(updateLane));
				} else isHiddenUpdate = {
					lane: updateLane,
					tag: pendingQueue.tag,
					payload: pendingQueue.payload,
					callback: pendingQueue.callback,
					next: null
				}, null === current ? (firstPendingUpdate = current = isHiddenUpdate, lastPendingUpdate = newState) : current = current.next = isHiddenUpdate, lastBaseUpdate |= updateLane;
				pendingQueue = pendingQueue.next;
				if (null === pendingQueue) if (pendingQueue = queue.shared.pending, null === pendingQueue) break;
				else isHiddenUpdate = pendingQueue, pendingQueue = isHiddenUpdate.next, isHiddenUpdate.next = null, queue.lastBaseUpdate = isHiddenUpdate, queue.shared.pending = null;
			} while (1);
			null === current && (lastPendingUpdate = newState);
			queue.baseState = lastPendingUpdate;
			queue.firstBaseUpdate = firstPendingUpdate;
			queue.lastBaseUpdate = current;
			null === firstBaseUpdate && (queue.shared.lanes = 0);
			workInProgressRootSkippedLanes |= lastBaseUpdate;
			workInProgress$jscomp$0.lanes = lastBaseUpdate;
			workInProgress$jscomp$0.memoizedState = newState;
		}
	}
	function callCallback(callback, context) {
		if ("function" !== typeof callback) throw Error(formatProdErrorMessage(191, callback));
		callback.call(context);
	}
	function commitCallbacks(updateQueue, context) {
		var callbacks = updateQueue.callbacks;
		if (null !== callbacks) for (updateQueue.callbacks = null, updateQueue = 0; updateQueue < callbacks.length; updateQueue++) callCallback(callbacks[updateQueue], context);
	}
	var currentTreeHiddenStackCursor = createCursor(null);
	var prevEntangledRenderLanesCursor = createCursor(0);
	function pushHiddenContext(fiber, context) {
		fiber = entangledRenderLanes;
		push(prevEntangledRenderLanesCursor, fiber);
		push(currentTreeHiddenStackCursor, context);
		entangledRenderLanes = fiber | context.baseLanes;
	}
	function reuseHiddenContextOnStack() {
		push(prevEntangledRenderLanesCursor, entangledRenderLanes);
		push(currentTreeHiddenStackCursor, currentTreeHiddenStackCursor.current);
	}
	function popHiddenContext() {
		entangledRenderLanes = prevEntangledRenderLanesCursor.current;
		pop(currentTreeHiddenStackCursor);
		pop(prevEntangledRenderLanesCursor);
	}
	var suspenseHandlerStackCursor = createCursor(null);
	var shellBoundary = null;
	function pushPrimaryTreeSuspenseHandler(handler) {
		var current = handler.alternate;
		push(suspenseStackCursor, suspenseStackCursor.current & 1);
		push(suspenseHandlerStackCursor, handler);
		null === shellBoundary && (null === current || null !== currentTreeHiddenStackCursor.current ? shellBoundary = handler : null !== current.memoizedState && (shellBoundary = handler));
	}
	function pushDehydratedActivitySuspenseHandler(fiber) {
		push(suspenseStackCursor, suspenseStackCursor.current);
		push(suspenseHandlerStackCursor, fiber);
		null === shellBoundary && (shellBoundary = fiber);
	}
	function pushOffscreenSuspenseHandler(fiber) {
		22 === fiber.tag ? (push(suspenseStackCursor, suspenseStackCursor.current), push(suspenseHandlerStackCursor, fiber), null === shellBoundary && (shellBoundary = fiber)) : reuseSuspenseHandlerOnStack();
	}
	function reuseSuspenseHandlerOnStack() {
		push(suspenseStackCursor, suspenseStackCursor.current);
		push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
	}
	function popSuspenseHandler(fiber) {
		pop(suspenseHandlerStackCursor);
		shellBoundary === fiber && (shellBoundary = null);
		pop(suspenseStackCursor);
	}
	var suspenseStackCursor = createCursor(0);
	function pushSuspenseListContext(fiber, newContext) {
		push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
		push(suspenseStackCursor, newContext);
	}
	function popSuspenseListContext(fiber) {
		pop(suspenseStackCursor);
		pop(suspenseHandlerStackCursor);
		shellBoundary === fiber && (shellBoundary = null);
	}
	function findFirstSuspended(row) {
		for (var node = row; null !== node;) {
			if (13 === node.tag) {
				var state = node.memoizedState;
				if (null !== state && (state = state.dehydrated, null === state || isSuspenseInstancePending(state) || isSuspenseInstanceFallback(state))) return node;
			} else if (19 === node.tag && "independent" !== node.memoizedProps.revealOrder) {
				if (0 !== (node.flags & 128)) return node;
			} else if (null !== node.child) {
				node.child.return = node;
				node = node.child;
				continue;
			}
			if (node === row) break;
			for (; null === node.sibling;) {
				if (null === node.return || node.return === row) return null;
				node = node.return;
			}
			node.sibling.return = node.return;
			node = node.sibling;
		}
		return null;
	}
	var renderLanes = 0;
	var currentlyRenderingFiber = null;
	var currentHook = null;
	var workInProgressHook = null;
	var didScheduleRenderPhaseUpdate = !1;
	var didScheduleRenderPhaseUpdateDuringThisPass = !1;
	var shouldDoubleInvokeUserFnsInHooksDEV = !1;
	var localIdCounter = 0;
	var thenableIndexCounter = 0;
	var thenableState = null;
	var globalClientIdCounter = 0;
	function throwInvalidHookError() {
		throw Error(formatProdErrorMessage(321));
	}
	function areHookInputsEqual(nextDeps, prevDeps) {
		if (null === prevDeps) return !1;
		for (var i = 0; i < prevDeps.length && i < nextDeps.length; i++) if (!objectIs(nextDeps[i], prevDeps[i])) return !1;
		return !0;
	}
	function renderWithHooks(current, workInProgress, Component, props, secondArg, nextRenderLanes) {
		renderLanes = nextRenderLanes;
		currentlyRenderingFiber = workInProgress;
		workInProgress.memoizedState = null;
		workInProgress.updateQueue = null;
		workInProgress.lanes = 0;
		ReactSharedInternals.H = null === current || null === current.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate;
		shouldDoubleInvokeUserFnsInHooksDEV = !1;
		nextRenderLanes = Component(props, secondArg);
		shouldDoubleInvokeUserFnsInHooksDEV = !1;
		didScheduleRenderPhaseUpdateDuringThisPass && (nextRenderLanes = renderWithHooksAgain(workInProgress, Component, props, secondArg));
		finishRenderingHooks(current);
		return nextRenderLanes;
	}
	function finishRenderingHooks(current) {
		ReactSharedInternals.H = ContextOnlyDispatcher;
		var didRenderTooFewHooks = null !== currentHook && null !== currentHook.next;
		renderLanes = 0;
		workInProgressHook = currentHook = currentlyRenderingFiber = null;
		didScheduleRenderPhaseUpdate = !1;
		thenableIndexCounter = 0;
		thenableState = null;
		if (didRenderTooFewHooks) throw Error(formatProdErrorMessage(300));
		null === current || didReceiveUpdate || (current = current.dependencies, null !== current && checkIfContextChanged(current) && (didReceiveUpdate = !0));
	}
	function renderWithHooksAgain(workInProgress, Component, props, secondArg) {
		currentlyRenderingFiber = workInProgress;
		var numberOfReRenders = 0;
		do {
			didScheduleRenderPhaseUpdateDuringThisPass && (thenableState = null);
			thenableIndexCounter = 0;
			didScheduleRenderPhaseUpdateDuringThisPass = !1;
			if (25 <= numberOfReRenders) throw Error(formatProdErrorMessage(301));
			numberOfReRenders += 1;
			workInProgressHook = currentHook = null;
			if (null != workInProgress.updateQueue) {
				var children = workInProgress.updateQueue;
				children.lastEffect = null;
				children.events = null;
				children.stores = null;
				null != children.memoCache && (children.memoCache.index = 0);
			}
			ReactSharedInternals.H = HooksDispatcherOnRerender;
			children = Component(props, secondArg);
		} while (didScheduleRenderPhaseUpdateDuringThisPass);
		return children;
	}
	function TransitionAwareHostComponent() {
		var dispatcher = ReactSharedInternals.H, maybeThenable = dispatcher.useState()[0];
		maybeThenable = "function" === typeof maybeThenable.then ? useThenable(maybeThenable) : maybeThenable;
		dispatcher = dispatcher.useState()[0];
		(null !== currentHook ? currentHook.memoizedState : null) !== dispatcher && (currentlyRenderingFiber.flags |= 1024);
		return maybeThenable;
	}
	function checkDidRenderIdHook() {
		var didRenderIdHook = 0 !== localIdCounter;
		localIdCounter = 0;
		return didRenderIdHook;
	}
	function bailoutHooks(current, workInProgress, lanes) {
		workInProgress.updateQueue = current.updateQueue;
		workInProgress.flags &= -2053;
		current.lanes &= ~lanes;
	}
	function resetHooksOnUnwind(workInProgress) {
		if (didScheduleRenderPhaseUpdate) {
			for (workInProgress = workInProgress.memoizedState; null !== workInProgress;) {
				var queue = workInProgress.queue;
				null !== queue && (queue.pending = null);
				workInProgress = workInProgress.next;
			}
			didScheduleRenderPhaseUpdate = !1;
		}
		renderLanes = 0;
		workInProgressHook = currentHook = currentlyRenderingFiber = null;
		didScheduleRenderPhaseUpdateDuringThisPass = !1;
		thenableIndexCounter = localIdCounter = 0;
		thenableState = null;
	}
	function mountWorkInProgressHook() {
		var hook = {
			memoizedState: null,
			baseState: null,
			baseQueue: null,
			queue: null,
			next: null
		};
		null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = hook : workInProgressHook = workInProgressHook.next = hook;
		return workInProgressHook;
	}
	function updateWorkInProgressHook() {
		if (null === currentHook) {
			var nextCurrentHook = currentlyRenderingFiber.alternate;
			nextCurrentHook = null !== nextCurrentHook ? nextCurrentHook.memoizedState : null;
		} else nextCurrentHook = currentHook.next;
		var nextWorkInProgressHook = null === workInProgressHook ? currentlyRenderingFiber.memoizedState : workInProgressHook.next;
		if (null !== nextWorkInProgressHook) workInProgressHook = nextWorkInProgressHook, currentHook = nextCurrentHook;
		else {
			if (null === nextCurrentHook) {
				if (null === currentlyRenderingFiber.alternate) throw Error(formatProdErrorMessage(467));
				throw Error(formatProdErrorMessage(310));
			}
			currentHook = nextCurrentHook;
			nextCurrentHook = {
				memoizedState: currentHook.memoizedState,
				baseState: currentHook.baseState,
				baseQueue: currentHook.baseQueue,
				queue: currentHook.queue,
				next: null
			};
			null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = nextCurrentHook : workInProgressHook = workInProgressHook.next = nextCurrentHook;
		}
		return workInProgressHook;
	}
	function createFunctionComponentUpdateQueue() {
		return {
			lastEffect: null,
			events: null,
			stores: null,
			memoCache: null
		};
	}
	function useThenable(thenable) {
		var index = thenableIndexCounter;
		thenableIndexCounter += 1;
		null === thenableState && (thenableState = []);
		thenable = trackUsedThenable(thenableState, thenable, index);
		index = currentlyRenderingFiber;
		null === (null === workInProgressHook ? index.memoizedState : workInProgressHook.next) && (index = index.alternate, ReactSharedInternals.H = null === index || null === index.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate);
		return thenable;
	}
	function use(usable) {
		if (null !== usable && "object" === typeof usable) {
			if ("function" === typeof usable.then) return useThenable(usable);
			if (usable.$$typeof === REACT_RECOVERABLE_TYPE) return;
			if (usable.$$typeof === REACT_CONTEXT_TYPE) return readContext(usable);
		}
		throw Error(formatProdErrorMessage(438, String(usable)));
	}
	function useMemoCache(size) {
		var memoCache = null, updateQueue = currentlyRenderingFiber.updateQueue;
		null !== updateQueue && (memoCache = updateQueue.memoCache);
		if (null == memoCache) {
			var current = currentlyRenderingFiber.alternate;
			null !== current && (current = current.updateQueue, null !== current && (current = current.memoCache, null != current && (memoCache = {
				data: current.data.map(function(array) {
					return array.slice();
				}),
				index: 0
			})));
		}
		memoCache ??= {
			data: [],
			index: 0
		};
		null === updateQueue && (updateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = updateQueue);
		updateQueue.memoCache = memoCache;
		updateQueue = memoCache.data[memoCache.index];
		if (void 0 === updateQueue) for (updateQueue = memoCache.data[memoCache.index] = Array(size), current = 0; current < size; current++) updateQueue[current] = REACT_MEMO_CACHE_SENTINEL;
		memoCache.index++;
		return updateQueue;
	}
	function basicStateReducer(state, action) {
		return "function" === typeof action ? action(state) : action;
	}
	function updateReducer(reducer) {
		return updateReducerImpl(updateWorkInProgressHook(), currentHook, reducer);
	}
	function updateReducerImpl(hook, current, reducer) {
		var queue = hook.queue;
		if (null === queue) throw Error(formatProdErrorMessage(311));
		queue.lastRenderedReducer = reducer;
		var baseQueue = hook.baseQueue, pendingQueue = queue.pending;
		if (null !== pendingQueue) {
			if (null !== baseQueue) {
				var baseFirst = baseQueue.next;
				baseQueue.next = pendingQueue.next;
				pendingQueue.next = baseFirst;
			}
			current.baseQueue = baseQueue = pendingQueue;
			queue.pending = null;
		}
		pendingQueue = hook.baseState;
		if (null === baseQueue) hook.memoizedState = pendingQueue;
		else {
			current = baseQueue.next;
			var newBaseQueueFirst = baseFirst = null, newBaseQueueLast = null, update = current, didReadFromEntangledAsyncAction$64 = !1;
			do {
				var updateLane = update.lane & -536870913;
				if (updateLane !== update.lane ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
					var revertLane = update.revertLane;
					if (0 === revertLane) null !== newBaseQueueLast && (newBaseQueueLast = newBaseQueueLast.next = {
						lane: 0,
						revertLane: 0,
						gesture: null,
						action: update.action,
						hasEagerState: update.hasEagerState,
						eagerState: update.eagerState,
						next: null
					}), updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction$64 = !0);
					else if ((renderLanes & revertLane) === revertLane) {
						update = update.next;
						revertLane === currentEntangledLane && (didReadFromEntangledAsyncAction$64 = !0);
						continue;
					} else updateLane = {
						lane: 0,
						revertLane: update.revertLane,
						gesture: null,
						action: update.action,
						hasEagerState: update.hasEagerState,
						eagerState: update.eagerState,
						next: null
					}, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = updateLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = updateLane, currentlyRenderingFiber.lanes |= revertLane, workInProgressRootSkippedLanes |= revertLane;
					updateLane = update.action;
					shouldDoubleInvokeUserFnsInHooksDEV && reducer(pendingQueue, updateLane);
					pendingQueue = update.hasEagerState ? update.eagerState : reducer(pendingQueue, updateLane);
				} else revertLane = {
					lane: updateLane,
					revertLane: update.revertLane,
					gesture: update.gesture,
					action: update.action,
					hasEagerState: update.hasEagerState,
					eagerState: update.eagerState,
					next: null
				}, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = revertLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = revertLane, currentlyRenderingFiber.lanes |= updateLane, workInProgressRootSkippedLanes |= updateLane;
				update = update.next;
			} while (null !== update && update !== current);
			null === newBaseQueueLast ? baseFirst = pendingQueue : newBaseQueueLast.next = newBaseQueueFirst;
			if (!objectIs(pendingQueue, hook.memoizedState) && (didReceiveUpdate = !0, didReadFromEntangledAsyncAction$64 && (reducer = currentEntangledActionThenable, null !== reducer))) throw reducer;
			hook.memoizedState = pendingQueue;
			hook.baseState = baseFirst;
			hook.baseQueue = newBaseQueueLast;
			queue.lastRenderedState = pendingQueue;
		}
		null === baseQueue && (queue.lanes = 0);
		return [hook.memoizedState, queue.dispatch];
	}
	function rerenderReducer(reducer) {
		var hook = updateWorkInProgressHook(), queue = hook.queue;
		if (null === queue) throw Error(formatProdErrorMessage(311));
		queue.lastRenderedReducer = reducer;
		var dispatch = queue.dispatch, lastRenderPhaseUpdate = queue.pending, newState = hook.memoizedState;
		if (null !== lastRenderPhaseUpdate) {
			queue.pending = null;
			var update = lastRenderPhaseUpdate = lastRenderPhaseUpdate.next;
			do
				newState = reducer(newState, update.action), update = update.next;
			while (update !== lastRenderPhaseUpdate);
			objectIs(newState, hook.memoizedState) || (didReceiveUpdate = !0);
			hook.memoizedState = newState;
			null === hook.baseQueue && (hook.baseState = newState);
			queue.lastRenderedState = newState;
		}
		return [newState, dispatch];
	}
	function updateSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) {
		var fiber = currentlyRenderingFiber, hook = updateWorkInProgressHook(), isHydrating$jscomp$0 = isHydrating;
		if (isHydrating$jscomp$0) {
			if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
			getServerSnapshot = getServerSnapshot();
		} else getServerSnapshot = getSnapshot();
		var snapshotChanged = !objectIs((currentHook || hook).memoizedState, getServerSnapshot);
		snapshotChanged && (hook.memoizedState = getServerSnapshot, didReceiveUpdate = !0);
		hook = hook.queue;
		updateEffect(subscribeToStore.bind(null, fiber, hook, subscribe), [subscribe]);
		subscribe = hook.getSnapshot !== getSnapshot || snapshotChanged || null !== workInProgressHook && 0 !== (workInProgressHook.memoizedState.tag & 1);
		pushSimpleEffect(subscribe ? 9 : 8, { destroy: void 0 }, updateStoreInstance.bind(null, fiber, hook, getServerSnapshot, getSnapshot), null);
		if (subscribe) {
			fiber.flags |= 2048;
			if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
			isHydrating$jscomp$0 || 0 !== (renderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
		}
		return getServerSnapshot;
	}
	function pushStoreConsistencyCheck(fiber, getSnapshot, renderedSnapshot) {
		fiber.flags |= 16384;
		fiber = {
			getSnapshot,
			value: renderedSnapshot
		};
		getSnapshot = currentlyRenderingFiber.updateQueue;
		null === getSnapshot ? (getSnapshot = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = getSnapshot, getSnapshot.stores = [fiber]) : (renderedSnapshot = getSnapshot.stores, null === renderedSnapshot ? getSnapshot.stores = [fiber] : renderedSnapshot.push(fiber));
	}
	function updateStoreInstance(fiber, inst, nextSnapshot, getSnapshot) {
		inst.value = nextSnapshot;
		inst.getSnapshot = getSnapshot;
		checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
	}
	function subscribeToStore(fiber, inst, subscribe) {
		return subscribe(function() {
			checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
		});
	}
	function checkIfSnapshotChanged(inst) {
		var latestGetSnapshot = inst.getSnapshot;
		inst = inst.value;
		try {
			var nextValue = latestGetSnapshot();
			return !objectIs(inst, nextValue);
		} catch (error) {
			return !0;
		}
	}
	function forceStoreRerender(fiber) {
		var root = enqueueConcurrentRenderForLane(fiber, 2);
		null !== root && scheduleUpdateOnFiber(root, fiber, 2);
	}
	function mountStateImpl(initialState) {
		var hook = mountWorkInProgressHook();
		if ("function" === typeof initialState) {
			var initialStateInitializer = initialState;
			initialState = initialStateInitializer();
			if (shouldDoubleInvokeUserFnsInHooksDEV) {
				setIsStrictModeForDevtools(!0);
				try {
					initialStateInitializer();
				} finally {
					setIsStrictModeForDevtools(!1);
				}
			}
		}
		hook.memoizedState = hook.baseState = initialState;
		hook.queue = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: basicStateReducer,
			lastRenderedState: initialState
		};
		return hook;
	}
	function updateOptimisticImpl(hook, current, passthrough, reducer) {
		hook.baseState = passthrough;
		return updateReducerImpl(hook, currentHook, "function" === typeof reducer ? reducer : basicStateReducer);
	}
	function dispatchActionState(fiber, actionQueue, setPendingState, setState, payload) {
		if (isRenderPhaseUpdate(fiber)) throw Error(formatProdErrorMessage(485));
		fiber = actionQueue.action;
		if (null !== fiber) {
			var actionNode = {
				payload,
				action: fiber,
				next: null,
				isTransition: !0,
				status: "pending",
				value: null,
				reason: null,
				listeners: [],
				then: function(listener) {
					actionNode.listeners.push(listener);
				}
			};
			null !== ReactSharedInternals.T ? setPendingState(!0) : actionNode.isTransition = !1;
			setState(actionNode);
			setPendingState = actionQueue.pending;
			null === setPendingState ? (actionNode.next = actionQueue.pending = actionNode, runActionStateAction(actionQueue, actionNode)) : (actionNode.next = setPendingState.next, actionQueue.pending = setPendingState.next = actionNode);
		}
	}
	function runActionStateAction(actionQueue, node) {
		var action = node.action, payload = node.payload, prevState = actionQueue.state;
		if (node.isTransition) {
			var prevTransition = ReactSharedInternals.T, currentTransition = {};
			currentTransition.types = null !== prevTransition ? prevTransition.types : null;
			ReactSharedInternals.T = currentTransition;
			try {
				var returnValue = action(prevState, payload), onStartTransitionFinish = ReactSharedInternals.S;
				null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
				handleActionReturnValue(actionQueue, node, returnValue);
			} catch (error) {
				onActionError(actionQueue, node, error);
			} finally {
				null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
			}
		} else try {
			prevTransition = action(prevState, payload), handleActionReturnValue(actionQueue, node, prevTransition);
		} catch (error$70) {
			onActionError(actionQueue, node, error$70);
		}
	}
	function handleActionReturnValue(actionQueue, node, returnValue) {
		null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then ? returnValue.then(function(nextState) {
			onActionSuccess(actionQueue, node, nextState);
		}, function(error) {
			return onActionError(actionQueue, node, error);
		}) : onActionSuccess(actionQueue, node, returnValue);
	}
	function onActionSuccess(actionQueue, actionNode, nextState) {
		actionNode.status = "fulfilled";
		actionNode.value = nextState;
		notifyActionListeners(actionNode);
		actionQueue.state = nextState;
		actionNode = actionQueue.pending;
		null !== actionNode && (nextState = actionNode.next, nextState === actionNode ? actionQueue.pending = null : (nextState = nextState.next, actionNode.next = nextState, runActionStateAction(actionQueue, nextState)));
	}
	function onActionError(actionQueue, actionNode, error) {
		var last = actionQueue.pending;
		actionQueue.pending = null;
		if (null !== last) {
			last = last.next;
			do
				actionNode.status = "rejected", actionNode.reason = error, notifyActionListeners(actionNode), actionNode = actionNode.next;
			while (actionNode !== last);
		}
		actionQueue.action = null;
	}
	function notifyActionListeners(actionNode) {
		actionNode = actionNode.listeners;
		for (var i = 0; i < actionNode.length; i++) (0, actionNode[i])();
	}
	function actionStateReducer(oldState, newState) {
		return newState;
	}
	function mountActionState(action, initialStateProp) {
		if (isHydrating) {
			var ssrFormState = workInProgressRoot.formState;
			if (null !== ssrFormState) {
				a: {
					var JSCompiler_inline_result = currentlyRenderingFiber;
					if (isHydrating) {
						if (nextHydratableInstance) {
							b: {
								var JSCompiler_inline_result$jscomp$0 = nextHydratableInstance;
								for (var inRootOrSingleton = rootOrSingletonContext; 8 !== JSCompiler_inline_result$jscomp$0.nodeType;) {
									if (!inRootOrSingleton) {
										JSCompiler_inline_result$jscomp$0 = null;
										break b;
									}
									JSCompiler_inline_result$jscomp$0 = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
									if (null === JSCompiler_inline_result$jscomp$0) {
										JSCompiler_inline_result$jscomp$0 = null;
										break b;
									}
								}
								inRootOrSingleton = JSCompiler_inline_result$jscomp$0.data;
								JSCompiler_inline_result$jscomp$0 = "F!" === inRootOrSingleton || "F" === inRootOrSingleton ? JSCompiler_inline_result$jscomp$0 : null;
							}
							if (JSCompiler_inline_result$jscomp$0) {
								nextHydratableInstance = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
								JSCompiler_inline_result = "F!" === JSCompiler_inline_result$jscomp$0.data;
								break a;
							}
						}
						throwOnHydrationMismatch(JSCompiler_inline_result);
					}
					JSCompiler_inline_result = !1;
				}
				JSCompiler_inline_result && (initialStateProp = ssrFormState[0]);
			}
		}
		ssrFormState = mountWorkInProgressHook();
		ssrFormState.memoizedState = ssrFormState.baseState = initialStateProp;
		JSCompiler_inline_result = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: actionStateReducer,
			lastRenderedState: initialStateProp
		};
		ssrFormState.queue = JSCompiler_inline_result;
		ssrFormState = dispatchSetState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result);
		JSCompiler_inline_result.dispatch = ssrFormState;
		JSCompiler_inline_result = mountStateImpl(!1);
		inRootOrSingleton = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, !1, JSCompiler_inline_result.queue);
		JSCompiler_inline_result = mountWorkInProgressHook();
		JSCompiler_inline_result$jscomp$0 = {
			state: initialStateProp,
			dispatch: null,
			action,
			pending: null
		};
		JSCompiler_inline_result.queue = JSCompiler_inline_result$jscomp$0;
		ssrFormState = dispatchActionState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result$jscomp$0, inRootOrSingleton, ssrFormState);
		JSCompiler_inline_result$jscomp$0.dispatch = ssrFormState;
		JSCompiler_inline_result.memoizedState = action;
		return [
			initialStateProp,
			ssrFormState,
			!1
		];
	}
	function updateActionState(action) {
		return updateActionStateImpl(updateWorkInProgressHook(), currentHook, action);
	}
	function updateActionStateImpl(stateHook, currentStateHook, action) {
		currentStateHook = updateReducerImpl(stateHook, currentStateHook, actionStateReducer)[0];
		stateHook = updateReducer(basicStateReducer)[0];
		if ("object" === typeof currentStateHook && null !== currentStateHook && "function" === typeof currentStateHook.then) try {
			var state = useThenable(currentStateHook);
		} catch (x) {
			if (x === SuspenseException) throw SuspenseActionException;
			throw x;
		}
		else state = currentStateHook;
		currentStateHook = updateWorkInProgressHook();
		var actionQueue = currentStateHook.queue, dispatch = actionQueue.dispatch;
		action !== currentStateHook.memoizedState && (currentlyRenderingFiber.flags |= 2048, pushSimpleEffect(9, { destroy: void 0 }, actionStateActionEffect.bind(null, actionQueue, action), null));
		return [
			state,
			dispatch,
			stateHook
		];
	}
	function actionStateActionEffect(actionQueue, action) {
		actionQueue.action = action;
	}
	function rerenderActionState(action) {
		var stateHook = updateWorkInProgressHook(), currentStateHook = currentHook;
		if (null !== currentStateHook) return updateActionStateImpl(stateHook, currentStateHook, action);
		updateWorkInProgressHook();
		stateHook = stateHook.memoizedState;
		currentStateHook = updateWorkInProgressHook();
		var dispatch = currentStateHook.queue.dispatch;
		currentStateHook.memoizedState = action;
		return [
			stateHook,
			dispatch,
			!1
		];
	}
	function pushSimpleEffect(tag, inst, create, deps) {
		tag = {
			tag,
			create,
			deps,
			inst,
			next: null
		};
		inst = currentlyRenderingFiber.updateQueue;
		null === inst && (inst = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = inst);
		create = inst.lastEffect;
		null === create ? inst.lastEffect = tag.next = tag : (deps = create.next, create.next = tag, tag.next = deps, inst.lastEffect = tag);
		return tag;
	}
	function updateRef() {
		return updateWorkInProgressHook().memoizedState;
	}
	function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
		var hook = mountWorkInProgressHook();
		currentlyRenderingFiber.flags |= fiberFlags;
		hook.memoizedState = pushSimpleEffect(1 | hookFlags, { destroy: void 0 }, create, void 0 === deps ? null : deps);
	}
	function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
		var hook = updateWorkInProgressHook();
		deps = void 0 === deps ? null : deps;
		var inst = hook.memoizedState.inst;
		null !== currentHook && null !== deps && areHookInputsEqual(deps, currentHook.memoizedState.deps) ? hook.memoizedState = pushSimpleEffect(hookFlags, inst, create, deps) : (currentlyRenderingFiber.flags |= fiberFlags, hook.memoizedState = pushSimpleEffect(1 | hookFlags, inst, create, deps));
	}
	function mountEffect(create, deps) {
		mountEffectImpl(8390656, 8, create, deps);
	}
	function updateEffect(create, deps) {
		updateEffectImpl(2048, 8, create, deps);
	}
	function useEffectEventImpl(payload) {
		currentlyRenderingFiber.flags |= 4;
		var componentUpdateQueue = currentlyRenderingFiber.updateQueue;
		if (null === componentUpdateQueue) componentUpdateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = componentUpdateQueue, componentUpdateQueue.events = [payload];
		else {
			var events = componentUpdateQueue.events;
			null === events ? componentUpdateQueue.events = [payload] : events.push(payload);
		}
	}
	function updateEvent(callback) {
		var ref = updateWorkInProgressHook().memoizedState;
		useEffectEventImpl({
			ref,
			nextImpl: callback
		});
		return function() {
			if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
			return ref.impl.apply(void 0, arguments);
		};
	}
	function updateInsertionEffect(create, deps) {
		return updateEffectImpl(4, 2, create, deps);
	}
	function updateLayoutEffect(create, deps) {
		return updateEffectImpl(4, 4, create, deps);
	}
	function imperativeHandleEffect(create, ref) {
		if ("function" === typeof ref) {
			create = create();
			var refCleanup = ref(create);
			return function() {
				"function" === typeof refCleanup ? refCleanup() : ref(null);
			};
		}
		if (null !== ref && void 0 !== ref) return create = create(), ref.current = create, function() {
			ref.current = null;
		};
	}
	function updateImperativeHandle(ref, create, deps) {
		deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
		updateEffectImpl(4, 4, imperativeHandleEffect.bind(null, create, ref), deps);
	}
	function mountDebugValue() {}
	function updateCallback(callback, deps) {
		var hook = updateWorkInProgressHook();
		deps = void 0 === deps ? null : deps;
		var prevState = hook.memoizedState;
		if (null !== deps && areHookInputsEqual(deps, prevState[1])) return prevState[0];
		hook.memoizedState = [callback, deps];
		return callback;
	}
	function updateMemo(nextCreate, deps) {
		var hook = updateWorkInProgressHook();
		deps = void 0 === deps ? null : deps;
		var prevState = hook.memoizedState;
		if (null !== deps && areHookInputsEqual(deps, prevState[1])) return prevState[0];
		prevState = nextCreate();
		if (shouldDoubleInvokeUserFnsInHooksDEV) {
			setIsStrictModeForDevtools(!0);
			try {
				nextCreate();
			} finally {
				setIsStrictModeForDevtools(!1);
			}
		}
		hook.memoizedState = [prevState, deps];
		return prevState;
	}
	function mountDeferredValueImpl(hook, value, initialValue) {
		if (void 0 === initialValue || 0 !== (renderLanes & 0x40000000) && 0 === (workInProgressRootRenderLanes & 261930)) return hook.memoizedState = value;
		hook.memoizedState = initialValue;
		hook = requestDeferredLane();
		currentlyRenderingFiber.lanes |= hook;
		workInProgressRootSkippedLanes |= hook;
		return initialValue;
	}
	function updateDeferredValueImpl(hook, prevValue, value, initialValue) {
		if (objectIs(value, prevValue)) return value;
		if (null !== currentTreeHiddenStackCursor.current) return hook = mountDeferredValueImpl(hook, value, initialValue), objectIs(hook, prevValue) || (didReceiveUpdate = !0), hook;
		if (0 === (renderLanes & 106) || 0 !== (renderLanes & 0x40000000) && 0 === (workInProgressRootRenderLanes & 261930)) return didReceiveUpdate = !0, hook.memoizedState = value;
		hook = requestDeferredLane();
		currentlyRenderingFiber.lanes |= hook;
		workInProgressRootSkippedLanes |= hook;
		return prevValue;
	}
	function startTransition(fiber, queue, pendingState, finishedState, callback) {
		var previousPriority = ReactDOMSharedInternals.p;
		ReactDOMSharedInternals.p = 0 !== previousPriority && 8 > previousPriority ? previousPriority : 8;
		var prevTransition = ReactSharedInternals.T, currentTransition = {};
		currentTransition.types = null !== prevTransition ? prevTransition.types : null;
		ReactSharedInternals.T = currentTransition;
		dispatchOptimisticSetState(fiber, !1, queue, pendingState);
		try {
			var returnValue = callback(), onStartTransitionFinish = ReactSharedInternals.S;
			null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
			if (null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then) dispatchSetStateInternal(fiber, queue, chainThenableValue(returnValue, finishedState), requestUpdateLane(fiber));
			else dispatchSetStateInternal(fiber, queue, finishedState, requestUpdateLane(fiber));
		} catch (error) {
			dispatchSetStateInternal(fiber, queue, {
				then: function() {},
				status: "rejected",
				reason: error
			}, requestUpdateLane());
		} finally {
			ReactDOMSharedInternals.p = previousPriority, null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
		}
	}
	function noop() {}
	function startHostTransition(formFiber, pendingState, action, formData) {
		if (5 !== formFiber.tag) throw Error(formatProdErrorMessage(476));
		startTransition(formFiber, ensureFormComponentIsStateful(formFiber).queue, pendingState, sharedNotPendingObject, null === action ? noop : function() {
			requestFormReset$1(formFiber);
			return action(formData);
		});
	}
	function ensureFormComponentIsStateful(formFiber) {
		var existingStateHook = formFiber.memoizedState;
		if (null !== existingStateHook) return existingStateHook;
		existingStateHook = {
			memoizedState: sharedNotPendingObject,
			baseState: sharedNotPendingObject,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: basicStateReducer,
				lastRenderedState: sharedNotPendingObject
			},
			next: null
		};
		var initialResetState = {};
		existingStateHook.next = {
			memoizedState: initialResetState,
			baseState: initialResetState,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: basicStateReducer,
				lastRenderedState: initialResetState
			},
			next: null
		};
		formFiber.memoizedState = existingStateHook;
		formFiber = formFiber.alternate;
		null !== formFiber && (formFiber.memoizedState = existingStateHook);
		return existingStateHook;
	}
	function requestFormReset$1(formFiber) {
		var stateHook = ensureFormComponentIsStateful(formFiber);
		null === stateHook.next && (stateHook = formFiber.alternate.memoizedState);
		dispatchSetStateInternal(formFiber, stateHook.next.queue, {}, requestUpdateLane());
	}
	function useHostTransitionStatus() {
		return readContext(HostTransitionContext);
	}
	function updateId() {
		return updateWorkInProgressHook().memoizedState;
	}
	function updateRefresh() {
		return updateWorkInProgressHook().memoizedState;
	}
	function refreshCache(fiber) {
		for (var provider = fiber.return; null !== provider;) {
			switch (provider.tag) {
				case 24:
				case 3:
					var lane = requestUpdateLane();
					fiber = createUpdate(lane);
					var root$73 = enqueueUpdate(provider, fiber, lane);
					null !== root$73 && (scheduleUpdateOnFiber(root$73, provider, lane), entangleTransitions(root$73, provider, lane));
					provider = { cache: createCache() };
					fiber.payload = provider;
					return;
			}
			provider = provider.return;
		}
	}
	function dispatchReducerAction(fiber, queue, action) {
		var lane = requestUpdateLane();
		action = {
			lane,
			revertLane: 0,
			gesture: null,
			action,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		isRenderPhaseUpdate(fiber) ? enqueueRenderPhaseUpdate(queue, action) : (action = enqueueConcurrentHookUpdate(fiber, queue, action, lane), null !== action && (scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane)));
	}
	function dispatchSetState(fiber, queue, action) {
		dispatchSetStateInternal(fiber, queue, action, requestUpdateLane());
	}
	function dispatchSetStateInternal(fiber, queue, action, lane) {
		var update = {
			lane,
			revertLane: 0,
			gesture: null,
			action,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (isRenderPhaseUpdate(fiber)) enqueueRenderPhaseUpdate(queue, update);
		else {
			var alternate = fiber.alternate;
			if (0 === fiber.lanes && (null === alternate || 0 === alternate.lanes) && (alternate = queue.lastRenderedReducer, null !== alternate)) try {
				var currentState = queue.lastRenderedState, eagerState = alternate(currentState, action);
				update.hasEagerState = !0;
				update.eagerState = eagerState;
				if (objectIs(eagerState, currentState)) return enqueueUpdate$1(fiber, queue, update, 0), null === workInProgressRoot && finishQueueingConcurrentUpdates(), !1;
			} catch (error) {}
			action = enqueueConcurrentHookUpdate(fiber, queue, update, lane);
			if (null !== action) return scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane), !0;
		}
		return !1;
	}
	function dispatchOptimisticSetState(fiber, throwIfDuringRender, queue, action) {
		action = {
			lane: 2,
			revertLane: requestTransitionLane(),
			gesture: null,
			action,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (isRenderPhaseUpdate(fiber)) {
			if (throwIfDuringRender) throw Error(formatProdErrorMessage(479));
		} else throwIfDuringRender = enqueueConcurrentHookUpdate(fiber, queue, action, 2), null !== throwIfDuringRender && scheduleUpdateOnFiber(throwIfDuringRender, fiber, 2);
	}
	function isRenderPhaseUpdate(fiber) {
		var alternate = fiber.alternate;
		return fiber === currentlyRenderingFiber || null !== alternate && alternate === currentlyRenderingFiber;
	}
	function enqueueRenderPhaseUpdate(queue, update) {
		didScheduleRenderPhaseUpdateDuringThisPass = didScheduleRenderPhaseUpdate = !0;
		var pending = queue.pending;
		null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
		queue.pending = update;
	}
	function entangleTransitionUpdate(root, queue, lane) {
		if (0 !== (lane & 4194048)) {
			var queueLanes = queue.lanes;
			queueLanes &= root.pendingLanes;
			lane |= queueLanes;
			queue.lanes = lane;
			markRootEntangled(root, lane);
		}
	}
	var ContextOnlyDispatcher = {
		readContext,
		use,
		useCallback: throwInvalidHookError,
		useContext: throwInvalidHookError,
		useEffect: throwInvalidHookError,
		useImperativeHandle: throwInvalidHookError,
		useLayoutEffect: throwInvalidHookError,
		useInsertionEffect: throwInvalidHookError,
		useMemo: throwInvalidHookError,
		useReducer: throwInvalidHookError,
		useRef: throwInvalidHookError,
		useState: throwInvalidHookError,
		useDebugValue: throwInvalidHookError,
		useDeferredValue: throwInvalidHookError,
		useTransition: throwInvalidHookError,
		useSyncExternalStore: throwInvalidHookError,
		useId: throwInvalidHookError,
		useHostTransitionStatus: throwInvalidHookError,
		useFormState: throwInvalidHookError,
		useActionState: throwInvalidHookError,
		useOptimistic: throwInvalidHookError,
		useMemoCache: throwInvalidHookError,
		useCacheRefresh: throwInvalidHookError,
		useEffectEvent: throwInvalidHookError
	};
	var HooksDispatcherOnMount = {
		readContext,
		use,
		useCallback: function(callback, deps) {
			mountWorkInProgressHook().memoizedState = [callback, void 0 === deps ? null : deps];
			return callback;
		},
		useContext: readContext,
		useEffect: mountEffect,
		useImperativeHandle: function(ref, create, deps) {
			deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
			mountEffectImpl(4194308, 4, imperativeHandleEffect.bind(null, create, ref), deps);
		},
		useLayoutEffect: function(create, deps) {
			return mountEffectImpl(4194308, 4, create, deps);
		},
		useInsertionEffect: function(create, deps) {
			mountEffectImpl(4, 2, create, deps);
		},
		useMemo: function(nextCreate, deps) {
			var hook = mountWorkInProgressHook();
			deps = void 0 === deps ? null : deps;
			var nextValue = nextCreate();
			if (shouldDoubleInvokeUserFnsInHooksDEV) {
				setIsStrictModeForDevtools(!0);
				try {
					nextCreate();
				} finally {
					setIsStrictModeForDevtools(!1);
				}
			}
			hook.memoizedState = [nextValue, deps];
			return nextValue;
		},
		useReducer: function(reducer, initialArg, init) {
			var hook = mountWorkInProgressHook();
			if (void 0 !== init) {
				var initialState = init(initialArg);
				if (shouldDoubleInvokeUserFnsInHooksDEV) {
					setIsStrictModeForDevtools(!0);
					try {
						init(initialArg);
					} finally {
						setIsStrictModeForDevtools(!1);
					}
				}
			} else initialState = initialArg;
			hook.memoizedState = hook.baseState = initialState;
			reducer = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: reducer,
				lastRenderedState: initialState
			};
			hook.queue = reducer;
			reducer = reducer.dispatch = dispatchReducerAction.bind(null, currentlyRenderingFiber, reducer);
			return [hook.memoizedState, reducer];
		},
		useRef: function(initialValue) {
			var hook = mountWorkInProgressHook();
			initialValue = { current: initialValue };
			return hook.memoizedState = initialValue;
		},
		useState: function(initialState) {
			initialState = mountStateImpl(initialState);
			var queue = initialState.queue, dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue);
			queue.dispatch = dispatch;
			return [initialState.memoizedState, dispatch];
		},
		useDebugValue: mountDebugValue,
		useDeferredValue: function(value, initialValue) {
			return mountDeferredValueImpl(mountWorkInProgressHook(), value, initialValue);
		},
		useTransition: function() {
			var stateHook = mountStateImpl(!1);
			stateHook = startTransition.bind(null, currentlyRenderingFiber, stateHook.queue, !0, !1);
			mountWorkInProgressHook().memoizedState = stateHook;
			return [!1, stateHook];
		},
		useSyncExternalStore: function(subscribe, getSnapshot, getServerSnapshot) {
			var fiber = currentlyRenderingFiber, hook = mountWorkInProgressHook();
			if (isHydrating) {
				if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
				getServerSnapshot = getServerSnapshot();
			} else {
				getServerSnapshot = getSnapshot();
				if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
				0 !== (workInProgressRootRenderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
			}
			hook.memoizedState = getServerSnapshot;
			var inst = {
				value: getServerSnapshot,
				getSnapshot
			};
			hook.queue = inst;
			mountEffect(subscribeToStore.bind(null, fiber, inst, subscribe), [subscribe]);
			fiber.flags |= 2048;
			pushSimpleEffect(9, { destroy: void 0 }, updateStoreInstance.bind(null, fiber, inst, getServerSnapshot, getSnapshot), null);
			return getServerSnapshot;
		},
		useId: function() {
			var hook = mountWorkInProgressHook(), identifierPrefix = workInProgressRoot.identifierPrefix;
			if (isHydrating) {
				var JSCompiler_inline_result = treeContextOverflow;
				var idWithLeadingBit = treeContextId;
				JSCompiler_inline_result = (idWithLeadingBit & ~(1 << 32 - clz32(idWithLeadingBit) - 1)).toString(32) + JSCompiler_inline_result;
				identifierPrefix = "_" + identifierPrefix + "R_" + JSCompiler_inline_result;
				JSCompiler_inline_result = localIdCounter++;
				0 < JSCompiler_inline_result && (identifierPrefix += "H" + JSCompiler_inline_result.toString(32));
				identifierPrefix += "_";
			} else JSCompiler_inline_result = globalClientIdCounter++, identifierPrefix = "_" + identifierPrefix + "r_" + JSCompiler_inline_result.toString(32) + "_";
			return hook.memoizedState = identifierPrefix;
		},
		useHostTransitionStatus,
		useFormState: mountActionState,
		useActionState: mountActionState,
		useOptimistic: function(passthrough) {
			var hook = mountWorkInProgressHook();
			hook.memoizedState = hook.baseState = passthrough;
			var queue = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: null,
				lastRenderedState: null
			};
			hook.queue = queue;
			hook = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, !0, queue);
			queue.dispatch = hook;
			return [passthrough, hook];
		},
		useMemoCache,
		useCacheRefresh: function() {
			return mountWorkInProgressHook().memoizedState = refreshCache.bind(null, currentlyRenderingFiber);
		},
		useEffectEvent: function(callback) {
			var hook = mountWorkInProgressHook(), ref = { impl: callback };
			hook.memoizedState = ref;
			return function() {
				if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
				return ref.impl.apply(void 0, arguments);
			};
		}
	};
	var HooksDispatcherOnUpdate = {
		readContext,
		use,
		useCallback: updateCallback,
		useContext: readContext,
		useEffect: updateEffect,
		useImperativeHandle: updateImperativeHandle,
		useInsertionEffect: updateInsertionEffect,
		useLayoutEffect: updateLayoutEffect,
		useMemo: updateMemo,
		useReducer: updateReducer,
		useRef: updateRef,
		useState: function() {
			return updateReducer(basicStateReducer);
		},
		useDebugValue: mountDebugValue,
		useDeferredValue: function(value, initialValue) {
			return updateDeferredValueImpl(updateWorkInProgressHook(), currentHook.memoizedState, value, initialValue);
		},
		useTransition: function() {
			var booleanOrThenable = updateReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
			return ["boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable), start];
		},
		useSyncExternalStore: updateSyncExternalStore,
		useId: updateId,
		useHostTransitionStatus,
		useFormState: updateActionState,
		useActionState: updateActionState,
		useOptimistic: function(passthrough, reducer) {
			return updateOptimisticImpl(updateWorkInProgressHook(), currentHook, passthrough, reducer);
		},
		useMemoCache,
		useCacheRefresh: updateRefresh,
		useEffectEvent: updateEvent
	};
	var HooksDispatcherOnRerender = {
		readContext,
		use,
		useCallback: updateCallback,
		useContext: readContext,
		useEffect: updateEffect,
		useImperativeHandle: updateImperativeHandle,
		useInsertionEffect: updateInsertionEffect,
		useLayoutEffect: updateLayoutEffect,
		useMemo: updateMemo,
		useReducer: rerenderReducer,
		useRef: updateRef,
		useState: function() {
			return rerenderReducer(basicStateReducer);
		},
		useDebugValue: mountDebugValue,
		useDeferredValue: function(value, initialValue) {
			var hook = updateWorkInProgressHook();
			return null === currentHook ? mountDeferredValueImpl(hook, value, initialValue) : updateDeferredValueImpl(hook, currentHook.memoizedState, value, initialValue);
		},
		useTransition: function() {
			var booleanOrThenable = rerenderReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
			return ["boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable), start];
		},
		useSyncExternalStore: updateSyncExternalStore,
		useId: updateId,
		useHostTransitionStatus,
		useFormState: rerenderActionState,
		useActionState: rerenderActionState,
		useOptimistic: function(passthrough, reducer) {
			var hook = updateWorkInProgressHook();
			if (null !== currentHook) return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
			hook.baseState = passthrough;
			return [passthrough, hook.queue.dispatch];
		},
		useMemoCache,
		useCacheRefresh: updateRefresh,
		useEffectEvent: updateEvent
	};
	function applyDerivedStateFromProps(workInProgress, ctor, getDerivedStateFromProps, nextProps) {
		ctor = workInProgress.memoizedState;
		getDerivedStateFromProps = getDerivedStateFromProps(nextProps, ctor);
		getDerivedStateFromProps = null === getDerivedStateFromProps || void 0 === getDerivedStateFromProps ? ctor : assign({}, ctor, getDerivedStateFromProps);
		workInProgress.memoizedState = getDerivedStateFromProps;
		0 === workInProgress.lanes && (workInProgress.updateQueue.baseState = getDerivedStateFromProps);
	}
	var classComponentUpdater = {
		enqueueSetState: function(inst, payload, callback) {
			inst = inst._reactInternals;
			var lane = requestUpdateLane(), update = createUpdate(lane);
			update.payload = payload;
			void 0 !== callback && null !== callback && (update.callback = callback);
			payload = enqueueUpdate(inst, update, lane);
			null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
		},
		enqueueReplaceState: function(inst, payload, callback) {
			inst = inst._reactInternals;
			var lane = requestUpdateLane(), update = createUpdate(lane);
			update.tag = 1;
			update.payload = payload;
			void 0 !== callback && null !== callback && (update.callback = callback);
			payload = enqueueUpdate(inst, update, lane);
			null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
		},
		enqueueForceUpdate: function(inst, callback) {
			inst = inst._reactInternals;
			var lane = requestUpdateLane(), update = createUpdate(lane);
			update.tag = 2;
			void 0 !== callback && null !== callback && (update.callback = callback);
			callback = enqueueUpdate(inst, update, lane);
			null !== callback && (scheduleUpdateOnFiber(callback, inst, lane), entangleTransitions(callback, inst, lane));
		}
	};
	function checkShouldComponentUpdate(workInProgress, ctor, oldProps, newProps, oldState, newState, nextContext) {
		workInProgress = workInProgress.stateNode;
		return "function" === typeof workInProgress.shouldComponentUpdate ? workInProgress.shouldComponentUpdate(newProps, newState, nextContext) : ctor.prototype && ctor.prototype.isPureReactComponent ? !shallowEqual(oldProps, newProps) || !shallowEqual(oldState, newState) : !0;
	}
	function callComponentWillReceiveProps(workInProgress, instance, newProps, nextContext) {
		workInProgress = instance.state;
		"function" === typeof instance.componentWillReceiveProps && instance.componentWillReceiveProps(newProps, nextContext);
		"function" === typeof instance.UNSAFE_componentWillReceiveProps && instance.UNSAFE_componentWillReceiveProps(newProps, nextContext);
		instance.state !== workInProgress && classComponentUpdater.enqueueReplaceState(instance, instance.state, null);
	}
	function resolveClassComponentProps(Component, baseProps) {
		var newProps = baseProps;
		if ("ref" in baseProps) {
			newProps = {};
			for (var propName in baseProps) "ref" !== propName && (newProps[propName] = baseProps[propName]);
		}
		if (Component = Component.defaultProps) {
			newProps === baseProps && (newProps = assign({}, newProps));
			for (var propName$77 in Component) void 0 === newProps[propName$77] && (newProps[propName$77] = Component[propName$77]);
		}
		return newProps;
	}
	function defaultOnUncaughtError(error) {
		reportGlobalError(error);
	}
	function defaultOnCaughtError(error) {
		console.error(error);
	}
	function defaultOnRecoverableError(error) {
		reportGlobalError(error);
	}
	function logUncaughtError(root, errorInfo) {
		try {
			(0, root.onUncaughtError)(errorInfo.value, { componentStack: errorInfo.stack });
		} catch (e$78) {
			setTimeout(function() {
				throw e$78;
			});
		}
	}
	function logCaughtError(root, boundary, errorInfo) {
		try {
			(0, root.onCaughtError)(errorInfo.value, {
				componentStack: errorInfo.stack,
				errorBoundary: 1 === boundary.tag ? boundary.stateNode : null
			});
		} catch (e$79) {
			setTimeout(function() {
				throw e$79;
			});
		}
	}
	function createRootErrorUpdate(root, errorInfo, lane) {
		lane = createUpdate(lane);
		lane.tag = 3;
		lane.payload = { element: null };
		lane.callback = function() {
			logUncaughtError(root, errorInfo);
		};
		return lane;
	}
	function createClassErrorUpdate(lane) {
		lane = createUpdate(lane);
		lane.tag = 3;
		return lane;
	}
	function initializeClassErrorUpdate(update, root, fiber, errorInfo) {
		var getDerivedStateFromError = fiber.type.getDerivedStateFromError;
		if ("function" === typeof getDerivedStateFromError) {
			var error = errorInfo.value;
			update.payload = function() {
				return getDerivedStateFromError(error);
			};
			update.callback = function() {
				logCaughtError(root, fiber, errorInfo);
			};
		}
		var inst = fiber.stateNode;
		null !== inst && "function" === typeof inst.componentDidCatch && (update.callback = function() {
			logCaughtError(root, fiber, errorInfo);
			"function" !== typeof getDerivedStateFromError && (null === legacyErrorBoundariesThatAlreadyFailed ? legacyErrorBoundariesThatAlreadyFailed = /* @__PURE__ */ new Set([this]) : legacyErrorBoundariesThatAlreadyFailed.add(this));
			var stack = errorInfo.stack;
			this.componentDidCatch(errorInfo.value, { componentStack: null !== stack ? stack : "" });
		});
	}
	function throwException(root, returnFiber, sourceFiber, value, rootRenderLanes) {
		sourceFiber.flags |= 32768;
		if (null !== value && "object" === typeof value && "function" === typeof value.then) {
			returnFiber = sourceFiber.alternate;
			null !== returnFiber && propagateParentContextChanges(returnFiber, sourceFiber, rootRenderLanes, !0);
			sourceFiber = suspenseHandlerStackCursor.current;
			if (null !== sourceFiber) {
				switch (sourceFiber.tag) {
					case 31:
					case 13:
					case 19: return null === shellBoundary ? renderDidSuspendDelayIfPossible() : null === sourceFiber.alternate && 0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 3), sourceFiber.flags &= -257, sourceFiber.flags |= 65536, sourceFiber.lanes = rootRenderLanes, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? sourceFiber.updateQueue = /* @__PURE__ */ new Set([value]) : returnFiber.add(value), attachPingListener(root, value, rootRenderLanes)), !1;
					case 22: return sourceFiber.flags |= 65536, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? (returnFiber = {
						transitions: null,
						markerInstances: null,
						retryQueue: /* @__PURE__ */ new Set([value])
					}, sourceFiber.updateQueue = returnFiber) : (sourceFiber = returnFiber.retryQueue, null === sourceFiber ? returnFiber.retryQueue = /* @__PURE__ */ new Set([value]) : sourceFiber.add(value)), attachPingListener(root, value, rootRenderLanes)), !1;
				}
				throw Error(formatProdErrorMessage(435, sourceFiber.tag));
			}
			attachPingListener(root, value, rootRenderLanes);
			renderDidSuspendDelayIfPossible();
			return !1;
		}
		if (isHydrating) return returnFiber = suspenseHandlerStackCursor.current, null !== returnFiber ? (0 === (returnFiber.flags & 65536) && (returnFiber.flags |= 256), returnFiber.flags |= 65536, returnFiber.lanes = rootRenderLanes, value !== HydrationMismatchException && (root = Error(formatProdErrorMessage(422), { cause: value }), queueHydrationError(createCapturedValueAtFiber(root, sourceFiber)))) : (value !== HydrationMismatchException && (returnFiber = Error(formatProdErrorMessage(423), { cause: value }), queueHydrationError(createCapturedValueAtFiber(returnFiber, sourceFiber))), root = root.current.alternate, root.flags |= 65536, rootRenderLanes &= -rootRenderLanes, root.lanes |= rootRenderLanes, value = createCapturedValueAtFiber(value, sourceFiber), rootRenderLanes = createRootErrorUpdate(root.stateNode, value, rootRenderLanes), enqueueCapturedUpdate(root, rootRenderLanes), 4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2)), !1;
		var wrapperError = Error(formatProdErrorMessage(520), { cause: value });
		wrapperError = createCapturedValueAtFiber(wrapperError, sourceFiber);
		null === workInProgressRootConcurrentErrors ? workInProgressRootConcurrentErrors = [wrapperError] : workInProgressRootConcurrentErrors.push(wrapperError);
		4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2);
		if (null === returnFiber) return !0;
		value = createCapturedValueAtFiber(value, sourceFiber);
		sourceFiber = returnFiber;
		do {
			switch (sourceFiber.tag) {
				case 3: return sourceFiber.flags |= 65536, root = rootRenderLanes & -rootRenderLanes, sourceFiber.lanes |= root, root = createRootErrorUpdate(sourceFiber.stateNode, value, root), enqueueCapturedUpdate(sourceFiber, root), !1;
				case 1:
					returnFiber = sourceFiber.type;
					wrapperError = sourceFiber.stateNode;
					if (0 === (sourceFiber.flags & 128) && ("function" === typeof returnFiber.getDerivedStateFromError || null !== wrapperError && "function" === typeof wrapperError.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(wrapperError)))) return sourceFiber.flags |= 65536, rootRenderLanes &= -rootRenderLanes, sourceFiber.lanes |= rootRenderLanes, rootRenderLanes = createClassErrorUpdate(rootRenderLanes), initializeClassErrorUpdate(rootRenderLanes, root, sourceFiber, value), enqueueCapturedUpdate(sourceFiber, rootRenderLanes), !1;
					break;
				case 22: if (null !== sourceFiber.memoizedState) return sourceFiber.flags |= 65536, !1;
			}
			sourceFiber = sourceFiber.return;
		} while (null !== sourceFiber);
		return !1;
	}
	var SelectiveHydrationException = Error(formatProdErrorMessage(461));
	var didReceiveUpdate = !1;
	function reconcileChildren(current, workInProgress, nextChildren, renderLanes) {
		workInProgress.child = null === current ? mountChildFibers(workInProgress, null, nextChildren, renderLanes) : reconcileChildFibers(workInProgress, current.child, nextChildren, renderLanes);
	}
	function updateForwardRef(current, workInProgress, Component, nextProps, renderLanes) {
		Component = Component.render;
		var ref = workInProgress.ref;
		if ("ref" in nextProps) {
			var propsWithoutRef = {};
			for (var key in nextProps) "ref" !== key && (propsWithoutRef[key] = nextProps[key]);
		} else propsWithoutRef = nextProps;
		prepareToReadContext(workInProgress);
		nextProps = renderWithHooks(current, workInProgress, Component, propsWithoutRef, ref, renderLanes);
		key = checkDidRenderIdHook();
		if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		isHydrating && key && pushMaterializedTreeId(workInProgress);
		workInProgress.flags |= 1;
		reconcileChildren(current, workInProgress, nextProps, renderLanes);
		return workInProgress.child;
	}
	function updateMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
		if (null === current) {
			var type = Component.type;
			if ("function" === typeof type && !shouldConstruct(type) && void 0 === type.defaultProps && null === Component.compare) return workInProgress.tag = 15, workInProgress.type = type, updateSimpleMemoComponent(current, workInProgress, type, nextProps, renderLanes);
			current = createFiberFromTypeAndProps(Component.type, null, nextProps, workInProgress, workInProgress.mode, renderLanes);
			current.ref = workInProgress.ref;
			current.return = workInProgress;
			return workInProgress.child = current;
		}
		type = current.child;
		if (!checkScheduledUpdateOrContext(current, renderLanes)) {
			var prevProps = type.memoizedProps;
			Component = Component.compare;
			Component = null !== Component ? Component : shallowEqual;
			if (Component(prevProps, nextProps) && current.ref === workInProgress.ref) return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		}
		workInProgress.flags |= 1;
		current = createWorkInProgress(type, nextProps);
		current.ref = workInProgress.ref;
		current.return = workInProgress;
		return workInProgress.child = current;
	}
	function updateSimpleMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
		if (null !== current) {
			var prevProps = current.memoizedProps;
			if (shallowEqual(prevProps, nextProps) && current.ref === workInProgress.ref) if (didReceiveUpdate = !1, workInProgress.pendingProps = nextProps = prevProps, checkScheduledUpdateOrContext(current, renderLanes)) 0 !== (current.flags & 131072) && (didReceiveUpdate = !0);
			else return workInProgress.lanes = current.lanes, bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		}
		return updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes);
	}
	function updateOffscreenComponent(current, workInProgress, renderLanes, nextProps) {
		var nextChildren = nextProps.children, prevState = null !== current ? current.memoizedState : null;
		null === current && null === workInProgress.stateNode && (workInProgress.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		});
		if ("hidden" === nextProps.mode) {
			if (0 !== (workInProgress.flags & 128)) {
				prevState = null !== prevState ? prevState.baseLanes | renderLanes : renderLanes;
				if (null !== current) {
					nextProps = workInProgress.child = current.child;
					for (nextChildren = 0; null !== nextProps;) nextChildren = nextChildren | nextProps.lanes | nextProps.childLanes, nextProps = nextProps.sibling;
					nextProps = nextChildren & ~prevState;
				} else nextProps = 0, workInProgress.child = null;
				return deferHiddenOffscreenComponent(current, workInProgress, prevState, renderLanes, nextProps);
			}
			if (0 !== (renderLanes & 536870912)) workInProgress.memoizedState = {
				baseLanes: 0,
				cachePool: null
			}, null !== current && pushTransition(workInProgress, null !== prevState ? prevState.cachePool : null), null !== prevState ? pushHiddenContext(workInProgress, prevState) : reuseHiddenContextOnStack(), pushOffscreenSuspenseHandler(workInProgress);
			else return nextProps = workInProgress.lanes = 536870912, deferHiddenOffscreenComponent(current, workInProgress, null !== prevState ? prevState.baseLanes | renderLanes : renderLanes, renderLanes, nextProps);
		} else null !== prevState ? (pushTransition(workInProgress, prevState.cachePool), pushHiddenContext(workInProgress, prevState), reuseSuspenseHandlerOnStack(), workInProgress.memoizedState = null) : (null !== current && pushTransition(workInProgress, null), reuseHiddenContextOnStack(), reuseSuspenseHandlerOnStack());
		reconcileChildren(current, workInProgress, nextChildren, renderLanes);
		return workInProgress.child;
	}
	function bailoutOffscreenComponent(current, workInProgress) {
		null !== current && 22 === current.tag || null !== workInProgress.stateNode || (workInProgress.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		});
		return workInProgress.sibling;
	}
	function deferHiddenOffscreenComponent(current, workInProgress, nextBaseLanes, renderLanes, remainingChildLanes) {
		var JSCompiler_inline_result = peekCacheFromPool();
		JSCompiler_inline_result = null === JSCompiler_inline_result ? null : {
			parent: CacheContext._currentValue,
			pool: JSCompiler_inline_result
		};
		workInProgress.memoizedState = {
			baseLanes: nextBaseLanes,
			cachePool: JSCompiler_inline_result
		};
		null !== current && pushTransition(workInProgress, null);
		reuseHiddenContextOnStack();
		pushOffscreenSuspenseHandler(workInProgress);
		null !== current && propagateParentContextChanges(current, workInProgress, renderLanes, !0);
		workInProgress.childLanes = remainingChildLanes;
		return null;
	}
	function mountActivityChildren(workInProgress, nextProps) {
		nextProps = mountWorkInProgressOffscreenFiber({
			mode: nextProps.mode,
			children: nextProps.children
		}, workInProgress.mode);
		nextProps.ref = workInProgress.ref;
		workInProgress.child = nextProps;
		nextProps.return = workInProgress;
		return nextProps;
	}
	function retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes) {
		reconcileChildFibers(workInProgress, current.child, null, renderLanes);
		current = mountActivityChildren(workInProgress, workInProgress.pendingProps);
		current.flags |= 2;
		popSuspenseHandler(workInProgress);
		workInProgress.memoizedState = null;
		return current;
	}
	function updateActivityComponent(current, workInProgress, renderLanes) {
		var nextProps = workInProgress.pendingProps, didSuspend = 0 !== (workInProgress.flags & 128);
		workInProgress.flags &= -129;
		if (null === current) {
			if (isHydrating) {
				if ("hidden" === nextProps.mode) return current = mountActivityChildren(workInProgress, nextProps), workInProgress.lanes = 536870912, current.memoizedState = {
					baseLanes: 0,
					cachePool: null
				}, bailoutOffscreenComponent(null, current);
				pushDehydratedActivitySuspenseHandler(workInProgress);
				(current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = null !== current && "&" === current.data ? current : null, null !== current && (workInProgress.memoizedState = {
					dehydrated: current,
					treeContext: null !== treeContextProvider ? {
						id: treeContextId,
						overflow: treeContextOverflow
					} : null,
					retryLane: 536870912,
					hydrationErrors: null
				}, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
				if (null === current) throw throwOnHydrationMismatch(workInProgress);
				workInProgress.lanes = 536870912;
				return null;
			}
			return mountActivityChildren(workInProgress, nextProps);
		}
		var prevState = current.memoizedState;
		if (null !== prevState) {
			var dehydrated = prevState.dehydrated;
			pushDehydratedActivitySuspenseHandler(workInProgress);
			if (didSuspend) if (workInProgress.flags & 256) workInProgress.flags &= -257, workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
			else if (null !== workInProgress.memoizedState) workInProgress.child = current.child, workInProgress.flags |= 128, workInProgress = null;
			else throw Error(formatProdErrorMessage(558));
			else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, !1), didSuspend = 0 !== (renderLanes & current.childLanes), didReceiveUpdate || didSuspend) {
				if (null === currentTreeHiddenStackCursor.current) {
					nextProps = workInProgressRoot;
					if (null !== nextProps && (dehydrated = getBumpedLaneForHydration(nextProps, renderLanes), 0 !== dehydrated && dehydrated !== prevState.retryLane)) throw prevState.retryLane = dehydrated, enqueueConcurrentRenderForLane(current, dehydrated), scheduleUpdateOnFiber(nextProps, current, dehydrated), SelectiveHydrationException;
					renderDidSuspendDelayIfPossible();
				}
				workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
			} else current = prevState.treeContext, nextHydratableInstance = getNextHydratable(dehydrated.nextSibling), hydrationParentFiber = workInProgress, isHydrating = !0, hydrationErrors = null, rootOrSingletonContext = !1, null !== current && restoreSuspendedTreeContext(workInProgress, current), workInProgress = mountActivityChildren(workInProgress, nextProps), workInProgress.flags |= 0x8001000;
			return workInProgress;
		}
		current = createWorkInProgress(current.child, {
			mode: nextProps.mode,
			children: nextProps.children
		});
		current.ref = workInProgress.ref;
		workInProgress.child = current;
		current.return = workInProgress;
		return current;
	}
	function markRef(current, workInProgress) {
		var ref = workInProgress.ref;
		if (null === ref) null !== current && null !== current.ref && (workInProgress.flags |= 4194816);
		else {
			if ("function" !== typeof ref && "object" !== typeof ref) throw Error(formatProdErrorMessage(284));
			if (null === current || current.ref !== ref) workInProgress.flags |= 4194816;
		}
	}
	function updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes) {
		prepareToReadContext(workInProgress);
		Component = renderWithHooks(current, workInProgress, Component, nextProps, void 0, renderLanes);
		nextProps = checkDidRenderIdHook();
		if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		isHydrating && nextProps && pushMaterializedTreeId(workInProgress);
		workInProgress.flags |= 1;
		reconcileChildren(current, workInProgress, Component, renderLanes);
		return workInProgress.child;
	}
	function replayFunctionComponent(current, workInProgress, nextProps, Component, secondArg, renderLanes) {
		prepareToReadContext(workInProgress);
		workInProgress.updateQueue = null;
		nextProps = renderWithHooksAgain(workInProgress, Component, nextProps, secondArg);
		finishRenderingHooks(current);
		Component = checkDidRenderIdHook();
		if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		isHydrating && Component && pushMaterializedTreeId(workInProgress);
		workInProgress.flags |= 1;
		reconcileChildren(current, workInProgress, nextProps, renderLanes);
		return workInProgress.child;
	}
	function updateClassComponent(current, workInProgress, Component, nextProps, renderLanes) {
		prepareToReadContext(workInProgress);
		if (null === workInProgress.stateNode) {
			var context = emptyContextObject, contextType = Component.contextType;
			"object" === typeof contextType && null !== contextType && (context = readContext(contextType));
			context = new Component(nextProps, context);
			workInProgress.memoizedState = null !== context.state && void 0 !== context.state ? context.state : null;
			context.updater = classComponentUpdater;
			workInProgress.stateNode = context;
			context._reactInternals = workInProgress;
			context = workInProgress.stateNode;
			context.props = nextProps;
			context.state = workInProgress.memoizedState;
			context.refs = {};
			initializeUpdateQueue(workInProgress);
			contextType = Component.contextType;
			context.context = "object" === typeof contextType && null !== contextType ? readContext(contextType) : emptyContextObject;
			context.state = workInProgress.memoizedState;
			contextType = Component.getDerivedStateFromProps;
			"function" === typeof contextType && (applyDerivedStateFromProps(workInProgress, Component, contextType, nextProps), context.state = workInProgress.memoizedState);
			"function" === typeof Component.getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || (contextType = context.state, "function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount(), contextType !== context.state && classComponentUpdater.enqueueReplaceState(context, context.state, null), processUpdateQueue(workInProgress, nextProps, context, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction(), context.state = workInProgress.memoizedState);
			"function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308);
			nextProps = !0;
		} else if (null === current) {
			context = workInProgress.stateNode;
			var unresolvedOldProps = workInProgress.memoizedProps, oldProps = resolveClassComponentProps(Component, unresolvedOldProps);
			context.props = oldProps;
			var oldContext = context.context, contextType$jscomp$0 = Component.contextType;
			contextType = emptyContextObject;
			"object" === typeof contextType$jscomp$0 && null !== contextType$jscomp$0 && (contextType = readContext(contextType$jscomp$0));
			var getDerivedStateFromProps = Component.getDerivedStateFromProps;
			contextType$jscomp$0 = "function" === typeof getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate;
			unresolvedOldProps = workInProgress.pendingProps !== unresolvedOldProps;
			contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (unresolvedOldProps || oldContext !== contextType) && callComponentWillReceiveProps(workInProgress, context, nextProps, contextType);
			hasForceUpdate = !1;
			var oldState = workInProgress.memoizedState;
			context.state = oldState;
			processUpdateQueue(workInProgress, nextProps, context, renderLanes);
			suspendIfUpdateReadFromEntangledAsyncAction();
			oldContext = workInProgress.memoizedState;
			unresolvedOldProps || oldState !== oldContext || hasForceUpdate ? ("function" === typeof getDerivedStateFromProps && (applyDerivedStateFromProps(workInProgress, Component, getDerivedStateFromProps, nextProps), oldContext = workInProgress.memoizedState), (oldProps = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, oldProps, nextProps, oldState, oldContext, contextType)) ? (contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || ("function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount()), "function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308)) : ("function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = oldContext), context.props = nextProps, context.state = oldContext, context.context = contextType, nextProps = oldProps) : ("function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308), nextProps = !1);
		} else {
			context = workInProgress.stateNode;
			cloneUpdateQueue(current, workInProgress);
			contextType = workInProgress.memoizedProps;
			contextType$jscomp$0 = resolveClassComponentProps(Component, contextType);
			context.props = contextType$jscomp$0;
			getDerivedStateFromProps = workInProgress.pendingProps;
			oldState = context.context;
			oldContext = Component.contextType;
			oldProps = emptyContextObject;
			"object" === typeof oldContext && null !== oldContext && (oldProps = readContext(oldContext));
			unresolvedOldProps = Component.getDerivedStateFromProps;
			(oldContext = "function" === typeof unresolvedOldProps || "function" === typeof context.getSnapshotBeforeUpdate) || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (contextType !== getDerivedStateFromProps || oldState !== oldProps) && callComponentWillReceiveProps(workInProgress, context, nextProps, oldProps);
			hasForceUpdate = !1;
			oldState = workInProgress.memoizedState;
			context.state = oldState;
			processUpdateQueue(workInProgress, nextProps, context, renderLanes);
			suspendIfUpdateReadFromEntangledAsyncAction();
			var newState = workInProgress.memoizedState;
			contextType !== getDerivedStateFromProps || oldState !== newState || hasForceUpdate || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies) ? ("function" === typeof unresolvedOldProps && (applyDerivedStateFromProps(workInProgress, Component, unresolvedOldProps, nextProps), newState = workInProgress.memoizedState), (contextType$jscomp$0 = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, contextType$jscomp$0, nextProps, oldState, newState, oldProps) || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies)) ? (oldContext || "function" !== typeof context.UNSAFE_componentWillUpdate && "function" !== typeof context.componentWillUpdate || ("function" === typeof context.componentWillUpdate && context.componentWillUpdate(nextProps, newState, oldProps), "function" === typeof context.UNSAFE_componentWillUpdate && context.UNSAFE_componentWillUpdate(nextProps, newState, oldProps)), "function" === typeof context.componentDidUpdate && (workInProgress.flags |= 4), "function" === typeof context.getSnapshotBeforeUpdate && (workInProgress.flags |= 1024)) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = newState), context.props = nextProps, context.state = newState, context.context = oldProps, nextProps = contextType$jscomp$0) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), nextProps = !1);
		}
		context = nextProps;
		markRef(current, workInProgress);
		nextProps = 0 !== (workInProgress.flags & 128);
		context || nextProps ? (context = workInProgress.stateNode, Component = nextProps && "function" !== typeof Component.getDerivedStateFromError ? null : context.render(), workInProgress.flags |= 1, null !== current && nextProps ? (workInProgress.child = reconcileChildFibers(workInProgress, current.child, null, renderLanes), workInProgress.child = reconcileChildFibers(workInProgress, null, Component, renderLanes)) : reconcileChildren(current, workInProgress, Component, renderLanes), workInProgress.memoizedState = context.state, current = workInProgress.child) : current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		return current;
	}
	function mountHostRootWithoutHydrating(current, workInProgress, nextChildren, renderLanes) {
		resetHydrationState();
		workInProgress.flags |= 256;
		reconcileChildren(current, workInProgress, nextChildren, renderLanes);
		return workInProgress.child;
	}
	var SUSPENDED_MARKER = {
		dehydrated: null,
		treeContext: null,
		retryLane: 0,
		hydrationErrors: null
	};
	function mountSuspenseOffscreenState(renderLanes) {
		return {
			baseLanes: renderLanes,
			cachePool: getSuspendedCache()
		};
	}
	function getRemainingWorkInPrimaryTree(current, primaryTreeDidDefer, renderLanes) {
		current = null !== current ? current.childLanes & ~renderLanes : 0;
		primaryTreeDidDefer && (current |= workInProgressDeferredLane);
		return current;
	}
	function updateSuspenseComponent(current, workInProgress, renderLanes) {
		var nextProps = workInProgress.pendingProps, showFallback = !1, didSuspend = 0 !== (workInProgress.flags & 128), JSCompiler_temp;
		(JSCompiler_temp = didSuspend) || (JSCompiler_temp = null !== current && null === current.memoizedState ? !1 : 0 !== (suspenseStackCursor.current & 2));
		JSCompiler_temp && (showFallback = !0, workInProgress.flags &= -129);
		JSCompiler_temp = 0 !== (workInProgress.flags & 32);
		workInProgress.flags &= -33;
		if (null === current) {
			if (isHydrating) {
				showFallback ? pushPrimaryTreeSuspenseHandler(workInProgress) : reuseSuspenseHandlerOnStack();
				(current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = null !== current && "&" !== current.data ? current : null, null !== current && (workInProgress.memoizedState = {
					dehydrated: current,
					treeContext: null !== treeContextProvider ? {
						id: treeContextId,
						overflow: treeContextOverflow
					} : null,
					retryLane: 536870912,
					hydrationErrors: null
				}, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
				if (null === current) throw throwOnHydrationMismatch(workInProgress);
				isSuspenseInstanceFallback(current) ? workInProgress.lanes = 32 : workInProgress.lanes = 536870912;
				return null;
			}
			didSuspend = nextProps.children;
			nextProps = nextProps.fallback;
			if (showFallback) return reuseSuspenseHandlerOnStack(), showFallback = workInProgress.mode, didSuspend = mountWorkInProgressOffscreenFiber({
				mode: "hidden",
				children: didSuspend
			}, showFallback), nextProps = createFiberFromFragment(nextProps, showFallback, renderLanes, null), didSuspend.return = workInProgress, nextProps.return = workInProgress, didSuspend.sibling = nextProps, workInProgress.child = didSuspend, nextProps = workInProgress.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes), nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(null, nextProps);
			pushPrimaryTreeSuspenseHandler(workInProgress);
			return mountSuspensePrimaryChildren(workInProgress, didSuspend);
		}
		var prevState = current.memoizedState;
		if (null !== prevState) {
			var dehydrated$96 = prevState.dehydrated;
			if (null !== dehydrated$96) return updateDehydratedSuspenseComponent(current, workInProgress, didSuspend, JSCompiler_temp, nextProps, dehydrated$96, prevState, renderLanes);
		}
		if (showFallback) return reuseSuspenseHandlerOnStack(), showFallback = nextProps.fallback, didSuspend = workInProgress.mode, prevState = current.child, dehydrated$96 = prevState.sibling, nextProps = createWorkInProgress(prevState, {
			mode: "hidden",
			children: nextProps.children
		}), nextProps.subtreeFlags = prevState.subtreeFlags & 0x47f00000, null !== dehydrated$96 ? showFallback = createWorkInProgress(dehydrated$96, showFallback) : (showFallback = createFiberFromFragment(showFallback, didSuspend, renderLanes, null), showFallback.flags |= 2), showFallback.return = workInProgress, nextProps.return = workInProgress, nextProps.sibling = showFallback, workInProgress.child = nextProps, bailoutOffscreenComponent(null, nextProps), nextProps = workInProgress.child, showFallback = current.child.memoizedState, null === showFallback ? showFallback = mountSuspenseOffscreenState(renderLanes) : (didSuspend = showFallback.cachePool, null !== didSuspend ? (prevState = CacheContext._currentValue, didSuspend = didSuspend.parent !== prevState ? {
			parent: prevState,
			pool: prevState
		} : didSuspend) : didSuspend = getSuspendedCache(), showFallback = {
			baseLanes: showFallback.baseLanes | renderLanes,
			cachePool: didSuspend
		}), nextProps.memoizedState = showFallback, nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(current.child, nextProps);
		pushPrimaryTreeSuspenseHandler(workInProgress);
		renderLanes = current.child;
		current = renderLanes.sibling;
		renderLanes = createWorkInProgress(renderLanes, {
			mode: "visible",
			children: nextProps.children
		});
		renderLanes.return = workInProgress;
		renderLanes.sibling = null;
		null !== current && (JSCompiler_temp = workInProgress.deletions, null === JSCompiler_temp ? (workInProgress.deletions = [current], workInProgress.flags |= 16) : JSCompiler_temp.push(current));
		workInProgress.child = renderLanes;
		workInProgress.memoizedState = null;
		return renderLanes;
	}
	function mountSuspensePrimaryChildren(workInProgress, primaryChildren) {
		primaryChildren = mountWorkInProgressOffscreenFiber({
			mode: "visible",
			children: primaryChildren
		}, workInProgress.mode);
		primaryChildren.return = workInProgress;
		return workInProgress.child = primaryChildren;
	}
	function mountWorkInProgressOffscreenFiber(offscreenProps, mode) {
		offscreenProps = createFiberImplClass(22, offscreenProps, null, mode);
		offscreenProps.lanes = 0;
		return offscreenProps;
	}
	function retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes) {
		reconcileChildFibers(workInProgress, current.child, null, renderLanes);
		current = mountSuspensePrimaryChildren(workInProgress, workInProgress.pendingProps.children);
		current.flags |= 2;
		workInProgress.memoizedState = null;
		return current;
	}
	function updateDehydratedSuspenseComponent(current, workInProgress, didSuspend, didPrimaryChildrenDefer, nextProps, suspenseInstance, suspenseState, renderLanes) {
		if (didSuspend) {
			if (workInProgress.flags & 256) return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags &= -257, retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
			if (null !== workInProgress.memoizedState) return reuseSuspenseHandlerOnStack(), workInProgress.child = current.child, workInProgress.flags |= 128, null;
			reuseSuspenseHandlerOnStack();
			suspenseInstance = nextProps.fallback;
			suspenseState = workInProgress.mode;
			nextProps = mountWorkInProgressOffscreenFiber({
				mode: "visible",
				children: nextProps.children
			}, suspenseState);
			suspenseInstance = createFiberFromFragment(suspenseInstance, suspenseState, renderLanes, null);
			suspenseInstance.flags |= 2;
			nextProps.return = workInProgress;
			suspenseInstance.return = workInProgress;
			nextProps.sibling = suspenseInstance;
			workInProgress.child = nextProps;
			reconcileChildFibers(workInProgress, current.child, null, renderLanes);
			nextProps = workInProgress.child;
			nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes);
			nextProps.childLanes = getRemainingWorkInPrimaryTree(current, didPrimaryChildrenDefer, renderLanes);
			workInProgress.memoizedState = SUSPENDED_MARKER;
			return bailoutOffscreenComponent(null, nextProps);
		}
		pushPrimaryTreeSuspenseHandler(workInProgress);
		if (isSuspenseInstanceFallback(suspenseInstance)) {
			didPrimaryChildrenDefer = suspenseInstance.nextSibling && suspenseInstance.nextSibling.dataset;
			if (didPrimaryChildrenDefer) var digest = didPrimaryChildrenDefer.dgst;
			didPrimaryChildrenDefer = digest;
			"" !== didPrimaryChildrenDefer && (nextProps = Error(formatProdErrorMessage(419)), nextProps.stack = "", nextProps.digest = didPrimaryChildrenDefer, queueHydrationError({
				value: nextProps,
				source: null,
				stack: null
			}));
			return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
		}
		didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, !1);
		didPrimaryChildrenDefer = 0 !== (renderLanes & current.childLanes);
		if (didReceiveUpdate || didPrimaryChildrenDefer) {
			if (null !== currentTreeHiddenStackCursor.current) return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
			didPrimaryChildrenDefer = workInProgressRoot;
			if (null !== didPrimaryChildrenDefer && (nextProps = getBumpedLaneForHydration(didPrimaryChildrenDefer, renderLanes), 0 !== nextProps && nextProps !== suspenseState.retryLane)) throw suspenseState.retryLane = nextProps, enqueueConcurrentRenderForLane(current, nextProps), scheduleUpdateOnFiber(didPrimaryChildrenDefer, current, nextProps), SelectiveHydrationException;
			isSuspenseInstancePending(suspenseInstance) || renderDidSuspendDelayIfPossible();
			return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
		}
		if (isSuspenseInstancePending(suspenseInstance)) return workInProgress.flags |= 192, workInProgress.child = current.child, null;
		current = suspenseState.treeContext;
		nextHydratableInstance = getNextHydratable(suspenseInstance.nextSibling);
		hydrationParentFiber = workInProgress;
		isHydrating = !0;
		hydrationErrors = null;
		rootOrSingletonContext = !1;
		null !== current && restoreSuspendedTreeContext(workInProgress, current);
		workInProgress = mountSuspensePrimaryChildren(workInProgress, nextProps.children);
		workInProgress.flags |= 0x8001000;
		return workInProgress;
	}
	function scheduleSuspenseWorkOnFiber(fiber, renderLanes, propagationRoot) {
		fiber.lanes |= renderLanes;
		var alternate = fiber.alternate;
		null !== alternate && (alternate.lanes |= renderLanes);
		scheduleContextWorkOnParentPath(fiber.return, renderLanes, propagationRoot);
	}
	function findLastContentRow(firstChild) {
		for (var lastContentRow = null; null !== firstChild;) {
			var currentRow = firstChild.alternate;
			null !== currentRow && null === findFirstSuspended(currentRow) && (lastContentRow = firstChild);
			firstChild = firstChild.sibling;
		}
		return lastContentRow;
	}
	function initSuspenseListRenderState(workInProgress, isBackwards, tail, lastContentRow, tailMode, treeForkCount) {
		var renderState = workInProgress.memoizedState;
		null === renderState ? workInProgress.memoizedState = {
			isBackwards,
			rendering: null,
			renderingStartTime: 0,
			last: lastContentRow,
			tail,
			tailMode,
			treeForkCount
		} : (renderState.isBackwards = isBackwards, renderState.rendering = null, renderState.renderingStartTime = 0, renderState.last = lastContentRow, renderState.tail = tail, renderState.tailMode = tailMode, renderState.treeForkCount = treeForkCount);
	}
	function reverseChildren(fiber) {
		var row = fiber.child;
		for (fiber.child = null; null !== row;) {
			var nextRow = row.sibling;
			row.sibling = fiber.child;
			fiber.child = row;
			row = nextRow;
		}
	}
	function updateSuspenseListComponent(current, workInProgress, renderLanes) {
		var nextProps = workInProgress.pendingProps, revealOrder = nextProps.revealOrder, tailMode = nextProps.tail;
		nextProps = nextProps.children;
		var suspenseContext = suspenseStackCursor.current;
		if (workInProgress.flags & 128) return pushSuspenseListContext(workInProgress, suspenseContext), null;
		var shouldForceFallback = 0 !== (suspenseContext & 2);
		shouldForceFallback ? (suspenseContext = suspenseContext & 1 | 2, workInProgress.flags |= 128) : suspenseContext &= 1;
		pushSuspenseListContext(workInProgress, suspenseContext);
		"backwards" === revealOrder && null !== current ? (reverseChildren(current), reconcileChildren(current, workInProgress, nextProps, renderLanes), reverseChildren(current)) : reconcileChildren(current, workInProgress, nextProps, renderLanes);
		nextProps = isHydrating ? treeForkCount : 0;
		if (!shouldForceFallback && null !== current && 0 !== (current.flags & 128)) a: for (current = workInProgress.child; null !== current;) {
			if (13 === current.tag) null !== current.memoizedState && scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
			else if (19 === current.tag) scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
			else if (null !== current.child) {
				current.child.return = current;
				current = current.child;
				continue;
			}
			if (current === workInProgress) break a;
			for (; null === current.sibling;) {
				if (null === current.return || current.return === workInProgress) break a;
				current = current.return;
			}
			current.sibling.return = current.return;
			current = current.sibling;
		}
		switch (revealOrder) {
			case "backwards":
				renderLanes = findLastContentRow(workInProgress.child);
				null === renderLanes ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null, reverseChildren(workInProgress));
				initSuspenseListRenderState(workInProgress, !0, revealOrder, null, tailMode, nextProps);
				break;
			case "unstable_legacy-backwards":
				renderLanes = null;
				revealOrder = workInProgress.child;
				for (workInProgress.child = null; null !== revealOrder;) {
					current = revealOrder.alternate;
					if (null !== current && null === findFirstSuspended(current)) {
						workInProgress.child = revealOrder;
						break;
					}
					current = revealOrder.sibling;
					revealOrder.sibling = renderLanes;
					renderLanes = revealOrder;
					revealOrder = current;
				}
				initSuspenseListRenderState(workInProgress, !0, renderLanes, null, tailMode, nextProps);
				break;
			case "together":
				initSuspenseListRenderState(workInProgress, !1, null, null, void 0, nextProps);
				break;
			case "independent":
				workInProgress.memoizedState = null;
				break;
			default: renderLanes = findLastContentRow(workInProgress.child), null === renderLanes ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null), initSuspenseListRenderState(workInProgress, !1, revealOrder, renderLanes, tailMode, nextProps);
		}
		return workInProgress.child;
	}
	function updateContextProvider(current, workInProgress, renderLanes) {
		var newProps = workInProgress.pendingProps;
		pushProvider(workInProgress, workInProgress.type, newProps.value);
		reconcileChildren(current, workInProgress, newProps.children, renderLanes);
		return workInProgress.child;
	}
	function bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes) {
		null !== current && (workInProgress.dependencies = current.dependencies);
		workInProgressRootSkippedLanes |= workInProgress.lanes;
		if (0 === (renderLanes & workInProgress.childLanes)) if (null !== current) {
			if (propagateParentContextChanges(current, workInProgress, renderLanes, !1), 0 === (renderLanes & workInProgress.childLanes)) return null;
		} else return null;
		if (null !== current && workInProgress.child !== current.child) throw Error(formatProdErrorMessage(153));
		if (null !== workInProgress.child) {
			current = workInProgress.child;
			renderLanes = createWorkInProgress(current, current.pendingProps);
			workInProgress.child = renderLanes;
			for (renderLanes.return = workInProgress; null !== current.sibling;) current = current.sibling, renderLanes = renderLanes.sibling = createWorkInProgress(current, current.pendingProps), renderLanes.return = workInProgress;
			renderLanes.sibling = null;
		}
		return workInProgress.child;
	}
	function checkScheduledUpdateOrContext(current, renderLanes) {
		if (0 !== (current.lanes & renderLanes)) return !0;
		current = current.dependencies;
		return null !== current && checkIfContextChanged(current) ? !0 : !1;
	}
	function attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes) {
		switch (workInProgress.tag) {
			case 3:
				pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
				pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
				resetHydrationState();
				break;
			case 27:
			case 5:
				pushHostContext(workInProgress);
				break;
			case 4:
				pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
				break;
			case 10:
				pushProvider(workInProgress, workInProgress.type, workInProgress.memoizedProps.value);
				break;
			case 31:
				if (null !== workInProgress.memoizedState) return workInProgress.flags |= 128, pushDehydratedActivitySuspenseHandler(workInProgress), null;
				break;
			case 13:
				var state$108 = workInProgress.memoizedState;
				if (null !== state$108) {
					if (null !== state$108.dehydrated) return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags |= 128, null;
					state$108 = propagateParentContextChanges(current, workInProgress, renderLanes, !1);
					var primaryChildLanes = workInProgress.child.childLanes;
					if (state$108 || 0 !== (renderLanes & primaryChildLanes)) return updateSuspenseComponent(current, workInProgress, renderLanes);
					pushPrimaryTreeSuspenseHandler(workInProgress);
					current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
					return null !== current ? current.sibling : null;
				}
				pushPrimaryTreeSuspenseHandler(workInProgress);
				break;
			case 19:
				if (workInProgress.flags & 128) return updateSuspenseListComponent(current, workInProgress, renderLanes);
				primaryChildLanes = 0 !== (current.flags & 128);
				state$108 = 0 !== (renderLanes & workInProgress.childLanes);
				state$108 || (propagateParentContextChanges(current, workInProgress, renderLanes, !1), state$108 = 0 !== (renderLanes & workInProgress.childLanes));
				if (primaryChildLanes) {
					if (state$108) return updateSuspenseListComponent(current, workInProgress, renderLanes);
					workInProgress.flags |= 128;
				}
				primaryChildLanes = workInProgress.memoizedState;
				null !== primaryChildLanes && (primaryChildLanes.rendering = null, primaryChildLanes.tail = null, primaryChildLanes.lastEffect = null);
				pushSuspenseListContext(workInProgress, suspenseStackCursor.current);
				if (state$108) break;
				else return null;
			case 22: return workInProgress.lanes = 0, updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
			case 24: pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
		}
		return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
	}
	function beginWork(current, workInProgress, renderLanes) {
		if (null !== current) if (current.memoizedProps !== workInProgress.pendingProps) didReceiveUpdate = !0;
		else {
			if (!checkScheduledUpdateOrContext(current, renderLanes) && 0 === (workInProgress.flags & 128)) return didReceiveUpdate = !1, attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes);
			didReceiveUpdate = 0 !== (current.flags & 131072) ? !0 : !1;
		}
		else didReceiveUpdate = !1, isHydrating && 0 !== (workInProgress.flags & 1048576) && pushTreeId(workInProgress, treeForkCount, workInProgress.index);
		workInProgress.lanes = 0;
		switch (workInProgress.tag) {
			case 16:
				a: {
					var props = workInProgress.pendingProps;
					current = resolveLazy(workInProgress.elementType);
					workInProgress.type = current;
					if ("function" === typeof current) shouldConstruct(current) ? (props = resolveClassComponentProps(current, props), workInProgress.tag = 1, workInProgress = updateClassComponent(null, workInProgress, current, props, renderLanes)) : (workInProgress.tag = 0, workInProgress = updateFunctionComponent(null, workInProgress, current, props, renderLanes));
					else {
						if (void 0 !== current && null !== current) {
							var $$typeof = current.$$typeof;
							if ($$typeof === REACT_FORWARD_REF_TYPE) {
								workInProgress.tag = 11;
								workInProgress = updateForwardRef(null, workInProgress, current, props, renderLanes);
								break a;
							} else if ($$typeof === REACT_MEMO_TYPE) {
								workInProgress.tag = 14;
								workInProgress = updateMemoComponent(null, workInProgress, current, props, renderLanes);
								break a;
							} else if ($$typeof === REACT_CONTEXT_TYPE) {
								workInProgress.tag = 10;
								workInProgress.type = current;
								workInProgress = updateContextProvider(null, workInProgress, renderLanes);
								break a;
							}
						}
						workInProgress = getComponentNameFromType(current) || current;
						throw Error(formatProdErrorMessage(306, workInProgress, ""));
					}
				}
				return workInProgress;
			case 0: return updateFunctionComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 1: return props = workInProgress.type, $$typeof = resolveClassComponentProps(props, workInProgress.pendingProps), updateClassComponent(current, workInProgress, props, $$typeof, renderLanes);
			case 3:
				a: {
					pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
					if (null === current) throw Error(formatProdErrorMessage(387));
					props = workInProgress.pendingProps;
					var prevState = workInProgress.memoizedState;
					$$typeof = prevState.element;
					cloneUpdateQueue(current, workInProgress);
					processUpdateQueue(workInProgress, props, null, renderLanes);
					var nextState = workInProgress.memoizedState;
					props = nextState.cache;
					pushProvider(workInProgress, CacheContext, props);
					props !== prevState.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, !0);
					suspendIfUpdateReadFromEntangledAsyncAction();
					props = nextState.element;
					if (prevState.isDehydrated) if (prevState = {
						element: props,
						isDehydrated: !1,
						cache: nextState.cache
					}, workInProgress.updateQueue.baseState = prevState, workInProgress.memoizedState = prevState, workInProgress.flags & 256) {
						workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
						break a;
					} else if (props !== $$typeof) {
						$$typeof = createCapturedValueAtFiber(Error(formatProdErrorMessage(424)), workInProgress);
						queueHydrationError($$typeof);
						workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
						break a;
					} else {
						current = workInProgress.stateNode.containerInfo;
						switch (current.nodeType) {
							case 9:
								current = current.body;
								break;
							default: current = "HTML" === current.nodeName ? current.ownerDocument.body : current;
						}
						nextHydratableInstance = getNextHydratable(current.firstChild);
						hydrationParentFiber = workInProgress;
						isHydrating = !0;
						hydrationErrors = null;
						rootOrSingletonContext = !0;
						renderLanes = mountChildFibers(workInProgress, null, props, renderLanes);
						for (workInProgress.child = renderLanes; renderLanes;) renderLanes.flags = renderLanes.flags & -3 | 0x8001000, renderLanes = renderLanes.sibling;
					}
					else {
						resetHydrationState();
						if (props === $$typeof) {
							workInProgress = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
							break a;
						}
						reconcileChildren(current, workInProgress, props, renderLanes);
					}
					workInProgress = workInProgress.child;
				}
				return workInProgress;
			case 26: return markRef(current, workInProgress), null === current ? (renderLanes = getResource(workInProgress.type, null, workInProgress.pendingProps, null)) ? workInProgress.memoizedState = renderLanes : isHydrating || (workInProgress.stateNode = createHoistableInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current, workInProgress)) : workInProgress.memoizedState = getResource(workInProgress.type, current.memoizedProps, workInProgress.pendingProps, current.memoizedState), null;
			case 27: return pushHostContext(workInProgress), null === current && isHydrating && (props = workInProgress.stateNode = resolveSingletonInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current), hydrationParentFiber = workInProgress, rootOrSingletonContext = !0, $$typeof = nextHydratableInstance, isSingletonScope(workInProgress.type) ? (previousHydratableOnEnteringScopedSingleton = $$typeof, nextHydratableInstance = getNextHydratable(props.firstChild)) : nextHydratableInstance = $$typeof), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), markRef(current, workInProgress), null === current && (workInProgress.flags |= 4194304), workInProgress.child;
			case 5:
				if (null === current && isHydrating) {
					if ($$typeof = props = nextHydratableInstance) props = canHydrateInstance(props, workInProgress.type, workInProgress.pendingProps, rootOrSingletonContext), null !== props ? (workInProgress.stateNode = props, hydrationParentFiber = workInProgress, nextHydratableInstance = getNextHydratable(props.firstChild), rootOrSingletonContext = !1, $$typeof = !0) : $$typeof = !1;
					$$typeof || throwOnHydrationMismatch(workInProgress);
				}
				pushHostContext(workInProgress);
				$$typeof = workInProgress.type;
				prevState = workInProgress.pendingProps;
				nextState = null !== current ? current.memoizedProps : null;
				props = prevState.children;
				shouldSetTextContent($$typeof, prevState) ? props = null : null !== nextState && shouldSetTextContent($$typeof, nextState) && (workInProgress.flags |= 32);
				null !== workInProgress.memoizedState && ($$typeof = renderWithHooks(current, workInProgress, TransitionAwareHostComponent, null, null, renderLanes), HostTransitionContext._currentValue = $$typeof);
				markRef(current, workInProgress);
				reconcileChildren(current, workInProgress, props, renderLanes);
				return workInProgress.child;
			case 6:
				if (null === current && isHydrating) {
					if (current = renderLanes = nextHydratableInstance) renderLanes = canHydrateTextInstance(renderLanes, workInProgress.pendingProps, rootOrSingletonContext), null !== renderLanes ? (workInProgress.stateNode = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null, current = !0) : current = !1;
					current || throwOnHydrationMismatch(workInProgress);
				}
				return null;
			case 13: return updateSuspenseComponent(current, workInProgress, renderLanes);
			case 4: return pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo), props = workInProgress.pendingProps, null === current ? workInProgress.child = reconcileChildFibers(workInProgress, null, props, renderLanes) : reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
			case 11: return updateForwardRef(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 7: return props = workInProgress.pendingProps, markRef(current, workInProgress), reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
			case 8: return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
			case 12: return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
			case 10: return updateContextProvider(current, workInProgress, renderLanes);
			case 9: return $$typeof = workInProgress.type._context, props = workInProgress.pendingProps.children, prepareToReadContext(workInProgress), $$typeof = readContext($$typeof), props = props($$typeof), workInProgress.flags |= 1, reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
			case 14: return updateMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 15: return updateSimpleMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 19: return updateSuspenseListComponent(current, workInProgress, renderLanes);
			case 31: return updateActivityComponent(current, workInProgress, renderLanes);
			case 22: return updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
			case 24: return prepareToReadContext(workInProgress), props = readContext(CacheContext), null === current ? ($$typeof = peekCacheFromPool(), null === $$typeof && ($$typeof = workInProgressRoot, prevState = createCache(), $$typeof.pooledCache = prevState, prevState.refCount++, null !== prevState && ($$typeof.pooledCacheLanes |= renderLanes), $$typeof = prevState), workInProgress.memoizedState = {
				parent: props,
				cache: $$typeof
			}, initializeUpdateQueue(workInProgress), pushProvider(workInProgress, CacheContext, $$typeof)) : (0 !== (current.lanes & renderLanes) && (cloneUpdateQueue(current, workInProgress), processUpdateQueue(workInProgress, null, null, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction()), $$typeof = current.memoizedState, prevState = workInProgress.memoizedState, $$typeof.parent !== props ? ($$typeof = {
				parent: props,
				cache: props
			}, workInProgress.memoizedState = $$typeof, 0 === workInProgress.lanes && (workInProgress.memoizedState = workInProgress.updateQueue.baseState = $$typeof), pushProvider(workInProgress, CacheContext, props)) : (props = prevState.cache, pushProvider(workInProgress, CacheContext, props), props !== $$typeof.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, !0))), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
			case 30: return null === workInProgress.stateNode && (workInProgress.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}), props = workInProgress.pendingProps, null != props.name && "auto" !== props.name ? workInProgress.flags |= null === current ? 18882560 : 18874368 : isHydrating && pushMaterializedTreeId(workInProgress), null !== current && current.memoizedProps.name !== props.name ? workInProgress.flags |= 4194816 : markRef(current, workInProgress), reconcileChildren(current, workInProgress, props.children, renderLanes), workInProgress.child;
			case 29: throw workInProgress.pendingProps;
		}
		throw Error(formatProdErrorMessage(156, workInProgress.tag));
	}
	function markUpdate(workInProgress) {
		workInProgress.flags |= 4;
	}
	function preloadInstanceAndSuspendIfNeeded(workInProgress, type, oldProps, newProps, renderLanes) {
		var JSCompiler_temp;
		if (JSCompiler_temp = 0 !== (workInProgress.mode & 32)) JSCompiler_temp = null === oldProps ? maySuspendCommit(type, newProps) : maySuspendCommit(type, newProps) && (newProps.src !== oldProps.src || newProps.srcSet !== oldProps.srcSet);
		if (JSCompiler_temp) {
			if (workInProgress.flags |= 16777216, (renderLanes & 335544128) === renderLanes) if (workInProgress.stateNode.complete) workInProgress.flags |= 8192;
			else if (shouldRemainOnPreviousScreen()) workInProgress.flags |= 8192;
			else throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
		} else workInProgress.flags &= -16777217;
	}
	function preloadResourceAndSuspendIfNeeded(workInProgress, resource) {
		if ("stylesheet" !== resource.type || 0 !== (resource.state.loading & 4)) workInProgress.flags &= -16777217;
		else if (workInProgress.flags |= 16777216, !preloadResource(resource)) if (shouldRemainOnPreviousScreen()) workInProgress.flags |= 8192;
		else throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
	}
	function scheduleRetryEffect(workInProgress, retryQueue) {
		null !== retryQueue && (workInProgress.flags |= 4);
		workInProgress.flags & 16384 && (retryQueue = 22 !== workInProgress.tag ? claimNextRetryLane() : 536870912, workInProgress.lanes |= retryQueue, workInProgressSuspendedRetryLanes |= retryQueue);
	}
	function cutOffTailIfNeeded(renderState, hasRenderedATailFallback) {
		if (!isHydrating) switch (renderState.tailMode) {
			case "visible": break;
			case "collapsed":
				for (var tailNode = renderState.tail, lastTailNode = null; null !== tailNode;) null !== tailNode.alternate && (lastTailNode = tailNode), tailNode = tailNode.sibling;
				null === lastTailNode ? hasRenderedATailFallback || null === renderState.tail ? renderState.tail = null : renderState.tail.sibling = null : lastTailNode.sibling = null;
				break;
			default:
				hasRenderedATailFallback = renderState.tail;
				for (tailNode = null; null !== hasRenderedATailFallback;) null !== hasRenderedATailFallback.alternate && (tailNode = hasRenderedATailFallback), hasRenderedATailFallback = hasRenderedATailFallback.sibling;
				null === tailNode ? renderState.tail = null : tailNode.sibling = null;
		}
	}
	function bubbleProperties(completedWork) {
		var didBailout = null !== completedWork.alternate && completedWork.alternate.child === completedWork.child, newChildLanes = 0, subtreeFlags = 0;
		if (didBailout) for (var child$113 = completedWork.child; null !== child$113;) newChildLanes |= child$113.lanes | child$113.childLanes, subtreeFlags |= child$113.subtreeFlags & 0x47f00000, subtreeFlags |= child$113.flags & 0x47f00000, child$113.return = completedWork, child$113 = child$113.sibling;
		else for (child$113 = completedWork.child; null !== child$113;) newChildLanes |= child$113.lanes | child$113.childLanes, subtreeFlags |= child$113.subtreeFlags, subtreeFlags |= child$113.flags, child$113.return = completedWork, child$113 = child$113.sibling;
		completedWork.subtreeFlags |= subtreeFlags;
		completedWork.childLanes = newChildLanes;
		return didBailout;
	}
	function completeWork(current, workInProgress, renderLanes) {
		var newProps = workInProgress.pendingProps;
		popTreeContext(workInProgress);
		switch (workInProgress.tag) {
			case 16:
			case 15:
			case 0:
			case 11:
			case 7:
			case 8:
			case 12:
			case 9:
			case 14: return bubbleProperties(workInProgress), null;
			case 1: return bubbleProperties(workInProgress), null;
			case 3:
				renderLanes = workInProgress.stateNode;
				newProps = null;
				null !== current && (newProps = current.memoizedState.cache);
				workInProgress.memoizedState.cache !== newProps && (workInProgress.flags |= 2048);
				popProvider(CacheContext);
				popHostContainer();
				renderLanes.pendingContext && (renderLanes.context = renderLanes.pendingContext, renderLanes.pendingContext = null);
				if (null === current || null === current.child) popHydrationState(workInProgress) ? markUpdate(workInProgress) : null === current || current.memoizedState.isDehydrated && 0 === (workInProgress.flags & 256) || (workInProgress.flags |= 1024, upgradeHydrationErrorsToRecoverable());
				bubbleProperties(workInProgress);
				return null;
			case 26:
				var type = workInProgress.type, nextResource = workInProgress.memoizedState;
				null === current ? (markUpdate(workInProgress), null !== nextResource ? (bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, null, newProps, renderLanes))) : nextResource ? nextResource !== current.memoizedState ? (markUpdate(workInProgress), bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), workInProgress.flags &= -16777217) : (current = current.memoizedProps, current !== newProps && markUpdate(workInProgress), bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, current, newProps, renderLanes));
				return null;
			case 27:
				popHostContext(workInProgress);
				renderLanes = rootInstanceStackCursor.current;
				type = workInProgress.type;
				if (null !== current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
				else {
					if (!newProps) {
						if (null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
						bubbleProperties(workInProgress);
						workInProgress.subtreeFlags &= -33554433;
						return null;
					}
					current = contextStackCursor.current;
					popHydrationState(workInProgress) ? prepareToHydrateHostInstance(workInProgress, current) : (current = resolveSingletonInstance(type, newProps, renderLanes), workInProgress.stateNode = current, markUpdate(workInProgress));
				}
				bubbleProperties(workInProgress);
				workInProgress.subtreeFlags &= -33554433;
				return null;
			case 5:
				popHostContext(workInProgress);
				type = workInProgress.type;
				if (null !== current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
				else {
					if (!newProps) {
						if (null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
						bubbleProperties(workInProgress);
						workInProgress.subtreeFlags &= -33554433;
						return null;
					}
					nextResource = contextStackCursor.current;
					if (popHydrationState(workInProgress)) prepareToHydrateHostInstance(workInProgress, nextResource);
					else {
						var ownerDocument = getOwnerDocumentFromRootContainer(rootInstanceStackCursor.current);
						switch (nextResource) {
							case 1:
								nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
								break;
							case 2:
								nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
								break;
							default: switch (type) {
								case "svg":
									nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
									break;
								case "math":
									nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
									break;
								case "script":
									nextResource = ownerDocument.createElement("div");
									nextResource.innerHTML = "<script><\/script>";
									nextResource = nextResource.removeChild(nextResource.firstChild);
									break;
								case "select":
									nextResource = "string" === typeof newProps.is ? ownerDocument.createElement("select", { is: newProps.is }) : ownerDocument.createElement("select");
									newProps.multiple ? nextResource.multiple = !0 : newProps.size && (nextResource.size = newProps.size);
									break;
								default: nextResource = "string" === typeof newProps.is ? ownerDocument.createElement(type, { is: newProps.is }) : ownerDocument.createElement(type);
							}
						}
						nextResource[internalInstanceKey] = workInProgress;
						nextResource[internalPropsKey] = newProps;
						a: for (ownerDocument = workInProgress.child; null !== ownerDocument;) {
							if (5 === ownerDocument.tag || 6 === ownerDocument.tag) nextResource.appendChild(ownerDocument.stateNode);
							else if (4 !== ownerDocument.tag && 27 !== ownerDocument.tag && null !== ownerDocument.child) {
								ownerDocument.child.return = ownerDocument;
								ownerDocument = ownerDocument.child;
								continue;
							}
							if (ownerDocument === workInProgress) break a;
							for (; null === ownerDocument.sibling;) {
								if (null === ownerDocument.return || ownerDocument.return === workInProgress) break a;
								ownerDocument = ownerDocument.return;
							}
							ownerDocument.sibling.return = ownerDocument.return;
							ownerDocument = ownerDocument.sibling;
						}
						workInProgress.stateNode = nextResource;
						a: switch (setInitialProperties(nextResource, type, newProps), type) {
							case "button":
							case "input":
							case "select":
							case "textarea":
								newProps = !!newProps.autoFocus;
								break a;
							case "img":
								newProps = !0;
								break a;
							default: newProps = !1;
						}
						newProps && markUpdate(workInProgress);
					}
				}
				bubbleProperties(workInProgress);
				workInProgress.subtreeFlags &= -33554433;
				preloadInstanceAndSuspendIfNeeded(workInProgress, workInProgress.type, null === current ? null : current.memoizedProps, workInProgress.pendingProps, renderLanes);
				return null;
			case 6:
				if (current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
				else {
					if ("string" !== typeof newProps && null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
					current = rootInstanceStackCursor.current;
					if (popHydrationState(workInProgress)) {
						current = workInProgress.stateNode;
						renderLanes = workInProgress.memoizedProps;
						newProps = null;
						type = hydrationParentFiber;
						if (null !== type) switch (type.tag) {
							case 27:
							case 5: newProps = type.memoizedProps;
						}
						current[internalInstanceKey] = workInProgress;
						current = current.nodeValue === renderLanes || null !== newProps && !0 === newProps.suppressHydrationWarning || checkForUnmatchedText(current.nodeValue, renderLanes) ? !0 : !1;
						current || throwOnHydrationMismatch(workInProgress, !0);
					} else current = getOwnerDocumentFromRootContainer(current).createTextNode(newProps), current[internalInstanceKey] = workInProgress, workInProgress.stateNode = current;
				}
				bubbleProperties(workInProgress);
				return null;
			case 31:
				renderLanes = workInProgress.memoizedState;
				if (null === current || null !== current.memoizedState) {
					newProps = popHydrationState(workInProgress);
					if (null !== renderLanes) {
						if (null === current) {
							if (!newProps) throw Error(formatProdErrorMessage(318));
							current = workInProgress.memoizedState;
							current = null !== current ? current.dehydrated : null;
							if (!current) throw Error(formatProdErrorMessage(557));
							current[internalInstanceKey] = workInProgress;
						} else resetHydrationState(), 0 === (workInProgress.flags & 128) && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
						bubbleProperties(workInProgress);
						current = !1;
					} else renderLanes = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = renderLanes), current = !0;
					if (!current) {
						if (workInProgress.flags & 256) return popSuspenseHandler(workInProgress), workInProgress;
						popSuspenseHandler(workInProgress);
						return null;
					}
					if (0 !== (workInProgress.flags & 128)) throw Error(formatProdErrorMessage(558));
				}
				bubbleProperties(workInProgress);
				return null;
			case 13:
				newProps = workInProgress.memoizedState;
				if (null === current || null !== current.memoizedState && null !== current.memoizedState.dehydrated) {
					type = popHydrationState(workInProgress);
					if (null !== newProps && null !== newProps.dehydrated) {
						if (null === current) {
							if (!type) throw Error(formatProdErrorMessage(318));
							type = workInProgress.memoizedState;
							type = null !== type ? type.dehydrated : null;
							if (!type) throw Error(formatProdErrorMessage(317));
							type[internalInstanceKey] = workInProgress;
						} else resetHydrationState(), 0 === (workInProgress.flags & 128) && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
						bubbleProperties(workInProgress);
						type = !1;
					} else type = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = type), type = !0;
					if (!type) {
						if (workInProgress.flags & 256) return popSuspenseHandler(workInProgress), workInProgress;
						popSuspenseHandler(workInProgress);
						return null;
					}
				}
				popSuspenseHandler(workInProgress);
				if (0 !== (workInProgress.flags & 128)) return workInProgress.lanes = renderLanes, workInProgress;
				renderLanes = null !== newProps;
				current = null !== current && null !== current.memoizedState;
				renderLanes && (newProps = workInProgress.child, type = null, null !== newProps.alternate && null !== newProps.alternate.memoizedState && null !== newProps.alternate.memoizedState.cachePool && (type = newProps.alternate.memoizedState.cachePool.pool), nextResource = null, null !== newProps.memoizedState && null !== newProps.memoizedState.cachePool && (nextResource = newProps.memoizedState.cachePool.pool), nextResource !== type && (newProps.flags |= 2048));
				renderLanes !== current && renderLanes && (workInProgress.child.flags |= 8192);
				scheduleRetryEffect(workInProgress, workInProgress.updateQueue);
				bubbleProperties(workInProgress);
				return null;
			case 4: return popHostContainer(), null === current && listenToAllSupportedEvents(workInProgress.stateNode.containerInfo), workInProgress.flags |= 67108864, bubbleProperties(workInProgress), null;
			case 10: return popProvider(workInProgress.type), bubbleProperties(workInProgress), null;
			case 19:
				popSuspenseListContext(workInProgress);
				newProps = workInProgress.memoizedState;
				if (null === newProps) return bubbleProperties(workInProgress), null;
				type = 0 !== (workInProgress.flags & 128);
				nextResource = newProps.rendering;
				if (null === nextResource) if (type) cutOffTailIfNeeded(newProps, !1);
				else {
					if (0 !== workInProgressRootExitStatus || null !== current && 0 !== (current.flags & 128)) for (current = workInProgress.child; null !== current;) {
						nextResource = findFirstSuspended(current);
						if (null !== nextResource) {
							workInProgress.flags |= 128;
							cutOffTailIfNeeded(newProps, !1);
							current = nextResource.updateQueue;
							workInProgress.updateQueue = current;
							scheduleRetryEffect(workInProgress, current);
							workInProgress.subtreeFlags = 0;
							current = renderLanes;
							for (renderLanes = workInProgress.child; null !== renderLanes;) resetWorkInProgress(renderLanes, current), renderLanes = renderLanes.sibling;
							pushSuspenseListContext(workInProgress, suspenseStackCursor.current & 1 | 2);
							isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
							return workInProgress.child;
						}
						current = current.sibling;
					}
					null !== newProps.tail && now() > workInProgressRootRenderTargetTime && (workInProgress.flags |= 128, type = !0, cutOffTailIfNeeded(newProps, !1), workInProgress.lanes = 4194304);
				}
				else {
					if (!type) if (current = findFirstSuspended(nextResource), null !== current) {
						if (workInProgress.flags |= 128, type = !0, current = current.updateQueue, workInProgress.updateQueue = current, scheduleRetryEffect(workInProgress, current), cutOffTailIfNeeded(newProps, !0), null === newProps.tail && "collapsed" !== newProps.tailMode && "visible" !== newProps.tailMode && !nextResource.alternate && !isHydrating) return bubbleProperties(workInProgress), null;
					} else 2 * now() - newProps.renderingStartTime > workInProgressRootRenderTargetTime && 536870912 !== renderLanes && (workInProgress.flags |= 128, type = !0, cutOffTailIfNeeded(newProps, !1), workInProgress.lanes = 4194304);
					newProps.isBackwards ? (nextResource.sibling = workInProgress.child, workInProgress.child = nextResource) : (current = newProps.last, null !== current ? current.sibling = nextResource : workInProgress.child = nextResource, newProps.last = nextResource);
				}
				if (null !== newProps.tail) {
					current = newProps.tail;
					a: {
						for (renderLanes = current; null !== renderLanes;) {
							if (null !== renderLanes.alternate) {
								renderLanes = !1;
								break a;
							}
							renderLanes = renderLanes.sibling;
						}
						renderLanes = !0;
					}
					newProps.rendering = current;
					newProps.tail = current.sibling;
					newProps.renderingStartTime = now();
					current.sibling = null;
					nextResource = suspenseStackCursor.current;
					nextResource = type ? nextResource & 1 | 2 : nextResource & 1;
					"visible" === newProps.tailMode || "collapsed" === newProps.tailMode || !renderLanes || isHydrating ? pushSuspenseListContext(workInProgress, nextResource) : (renderLanes = nextResource, push(suspenseHandlerStackCursor, workInProgress), push(suspenseStackCursor, renderLanes), null === shellBoundary && (shellBoundary = workInProgress));
					isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
					return current;
				}
				bubbleProperties(workInProgress);
				return null;
			case 22:
			case 23: return popSuspenseHandler(workInProgress), popHiddenContext(), newProps = null !== workInProgress.memoizedState, null !== current ? null !== current.memoizedState !== newProps && (workInProgress.flags |= 8192) : newProps && (workInProgress.flags |= 8192), newProps ? 0 !== (renderLanes & 536870912) && 0 === (workInProgress.flags & 128) && (bubbleProperties(workInProgress), workInProgress.subtreeFlags & 6 && (workInProgress.flags |= 8192)) : bubbleProperties(workInProgress), renderLanes = workInProgress.updateQueue, null !== renderLanes && scheduleRetryEffect(workInProgress, renderLanes.retryQueue), renderLanes = null, null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (renderLanes = current.memoizedState.cachePool.pool), newProps = null, null !== workInProgress.memoizedState && null !== workInProgress.memoizedState.cachePool && (newProps = workInProgress.memoizedState.cachePool.pool), newProps !== renderLanes && (workInProgress.flags |= 2048), null !== current && pop(resumedCache), null;
			case 24: return renderLanes = null, null !== current && (renderLanes = current.memoizedState.cache), workInProgress.memoizedState.cache !== renderLanes && (workInProgress.flags |= 2048), popProvider(CacheContext), bubbleProperties(workInProgress), null;
			case 25: return null;
			case 30: return workInProgress.flags |= 33554432, bubbleProperties(workInProgress), null;
		}
		throw Error(formatProdErrorMessage(156, workInProgress.tag));
	}
	function unwindWork(current, workInProgress) {
		popTreeContext(workInProgress);
		switch (workInProgress.tag) {
			case 1: return current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 3: return popProvider(CacheContext), popHostContainer(), current = workInProgress.flags, 0 !== (current & 65536) && 0 === (current & 128) ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 26:
			case 27:
			case 5: return popHostContext(workInProgress), null;
			case 31:
				if (null !== workInProgress.memoizedState) {
					popSuspenseHandler(workInProgress);
					if (null === workInProgress.alternate) throw Error(formatProdErrorMessage(340));
					resetHydrationState();
				}
				current = workInProgress.flags;
				return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 13:
				popSuspenseHandler(workInProgress);
				current = workInProgress.memoizedState;
				if (null !== current && null !== current.dehydrated) {
					if (null === workInProgress.alternate) throw Error(formatProdErrorMessage(340));
					resetHydrationState();
				}
				current = workInProgress.flags;
				return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 19: return popSuspenseListContext(workInProgress), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, current = workInProgress.memoizedState, null !== current && (current.rendering = null, current.tail = null), workInProgress.flags |= 4, workInProgress) : null;
			case 4: return popHostContainer(), null;
			case 10: return popProvider(workInProgress.type), null;
			case 22:
			case 23: return popSuspenseHandler(workInProgress), popHiddenContext(), null !== current && pop(resumedCache), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 24: return popProvider(CacheContext), null;
			case 25: return null;
			default: return null;
		}
	}
	function unwindInterruptedWork(current, interruptedWork) {
		popTreeContext(interruptedWork);
		switch (interruptedWork.tag) {
			case 3:
				popProvider(CacheContext);
				popHostContainer();
				break;
			case 26:
			case 27:
			case 5:
				popHostContext(interruptedWork);
				break;
			case 4:
				popHostContainer();
				break;
			case 31:
				null !== interruptedWork.memoizedState && popSuspenseHandler(interruptedWork);
				break;
			case 13:
				popSuspenseHandler(interruptedWork);
				break;
			case 19:
				popSuspenseListContext(interruptedWork);
				break;
			case 10:
				popProvider(interruptedWork.type);
				break;
			case 22:
			case 23:
				popSuspenseHandler(interruptedWork);
				popHiddenContext();
				null !== current && pop(resumedCache);
				break;
			case 24: popProvider(CacheContext);
		}
	}
	function commitHookEffectListMount(flags, finishedWork) {
		try {
			var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
			if (null !== lastEffect) {
				var firstEffect = lastEffect.next;
				updateQueue = firstEffect;
				do {
					if ((updateQueue.tag & flags) === flags) {
						lastEffect = void 0;
						var create = updateQueue.create, inst = updateQueue.inst;
						lastEffect = create();
						inst.destroy = lastEffect;
					}
					updateQueue = updateQueue.next;
				} while (updateQueue !== firstEffect);
			}
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function commitHookEffectListUnmount(flags, finishedWork, nearestMountedAncestor$jscomp$0) {
		try {
			var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
			if (null !== lastEffect) {
				var firstEffect = lastEffect.next;
				updateQueue = firstEffect;
				do {
					if ((updateQueue.tag & flags) === flags) {
						var inst = updateQueue.inst, destroy = inst.destroy;
						if (void 0 !== destroy) {
							inst.destroy = void 0;
							lastEffect = finishedWork;
							var nearestMountedAncestor = nearestMountedAncestor$jscomp$0, destroy_ = destroy;
							try {
								destroy_();
							} catch (error) {
								captureCommitPhaseError(lastEffect, nearestMountedAncestor, error);
							}
						}
					}
					updateQueue = updateQueue.next;
				} while (updateQueue !== firstEffect);
			}
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function commitClassCallbacks(finishedWork) {
		var updateQueue = finishedWork.updateQueue;
		if (null !== updateQueue) {
			var instance = finishedWork.stateNode;
			try {
				commitCallbacks(updateQueue, instance);
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
	}
	function safelyCallComponentWillUnmount(current, nearestMountedAncestor, instance) {
		instance.props = resolveClassComponentProps(current.type, current.memoizedProps);
		instance.state = current.memoizedState;
		try {
			instance.componentWillUnmount();
		} catch (error) {
			captureCommitPhaseError(current, nearestMountedAncestor, error);
		}
	}
	function safelyAttachRef(current, nearestMountedAncestor) {
		try {
			var ref = current.ref;
			if (null !== ref) {
				switch (current.tag) {
					case 26:
					case 27:
					case 5:
						var instanceToUse = current.stateNode;
						break;
					case 30:
						var instance = current.stateNode, name = getViewTransitionName(current.memoizedProps, instance);
						if (null === instance.ref || instance.ref.name !== name) instance.ref = createViewTransitionInstance(name);
						instanceToUse = instance.ref;
						break;
					case 7:
						if (null === current.stateNode) {
							var fragmentInstance = new FragmentInstance(current);
							traverseVisibleInstancesAndTextInstances(current.child, !1, addFragmentHandleToFiber, fragmentInstance, void 0, void 0);
							current.stateNode = fragmentInstance;
						}
						instanceToUse = current.stateNode;
						break;
					default: instanceToUse = current.stateNode;
				}
				"function" === typeof ref ? current.refCleanup = ref(instanceToUse) : ref.current = instanceToUse;
			}
		} catch (error) {
			captureCommitPhaseError(current, nearestMountedAncestor, error);
		}
	}
	function safelyDetachRef(current, nearestMountedAncestor) {
		var ref = current.ref, refCleanup = current.refCleanup;
		if (null !== ref) if ("function" === typeof refCleanup) try {
			refCleanup();
		} catch (error) {
			captureCommitPhaseError(current, nearestMountedAncestor, error);
		} finally {
			current.refCleanup = null, current = current.alternate, null != current && (current.refCleanup = null);
		}
		else if ("function" === typeof ref) try {
			ref(null);
		} catch (error$148) {
			captureCommitPhaseError(current, nearestMountedAncestor, error$148);
		}
		else ref.current = null;
	}
	function commitNewChildToFragmentInstances(fiber, parentFragmentInstances) {
		if ((5 === fiber.tag || 27 === fiber.tag || 6 === fiber.tag) && null === fiber.alternate && null !== parentFragmentInstances) for (var i = 0; i < parentFragmentInstances.length; i++) commitNewChildToFragmentInstance(fiber.stateNode, parentFragmentInstances[i]);
	}
	function commitFragmentInstanceInsertionEffects(fiber) {
		for (var parent = fiber.return; null !== parent;) {
			isFragmentInstanceParent(parent) && commitNewChildToFragmentInstance(fiber.stateNode, parent.stateNode);
			if (isFragmentInstanceHostBoundary(parent)) break;
			parent = parent.return;
		}
	}
	function commitFragmentInstanceDeletionEffects(fiber) {
		for (var parent = fiber.return; null !== parent;) {
			isFragmentInstanceParent(parent) && deleteChildFromFragmentInstance(fiber.stateNode, parent.stateNode);
			if (isFragmentInstanceHostBoundary(parent)) break;
			parent = parent.return;
		}
	}
	function isFragmentInstanceHostBoundary(fiber) {
		return 5 === fiber.tag || 3 === fiber.tag || 27 === fiber.tag;
	}
	function isFragmentInstanceParent(fiber) {
		return fiber && 7 === fiber.tag && null !== fiber.stateNode;
	}
	function commitHostMount(finishedWork) {
		var type = finishedWork.type, props = finishedWork.memoizedProps, instance = finishedWork.stateNode;
		try {
			a: switch (type) {
				case "button":
				case "input":
				case "select":
				case "textarea":
					props.autoFocus && instance.focus();
					break a;
				case "img": props.src ? instance.src = props.src : props.srcSet && (instance.srcset = props.srcSet);
			}
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function commitHostUpdate(finishedWork, newProps, oldProps) {
		try {
			var domElement = finishedWork.stateNode;
			updateProperties(domElement, finishedWork.type, oldProps, newProps);
			domElement[internalPropsKey] = newProps;
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function isHostParent(fiber) {
		return 5 === fiber.tag || 3 === fiber.tag || 26 === fiber.tag || 27 === fiber.tag && isSingletonScope(fiber.type) || 4 === fiber.tag;
	}
	function getHostSibling(fiber) {
		a: for (;;) {
			for (; null === fiber.sibling;) {
				if (null === fiber.return || isHostParent(fiber.return)) return null;
				fiber = fiber.return;
			}
			fiber.sibling.return = fiber.return;
			for (fiber = fiber.sibling; 5 !== fiber.tag && 6 !== fiber.tag && 18 !== fiber.tag;) {
				if (27 === fiber.tag && isSingletonScope(fiber.type)) continue a;
				if (fiber.flags & 2) continue a;
				if (null === fiber.child || 4 === fiber.tag) continue a;
				else fiber.child.return = fiber, fiber = fiber.child;
			}
			if (!(fiber.flags & 2)) return fiber.stateNode;
		}
	}
	function insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances) {
		var tag = node.tag;
		if (5 === tag || 6 === tag) tag = node.stateNode, before ? (9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent).insertBefore(tag, before) : (before = 9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent, before.appendChild(tag), parent = parent._reactRootContainer, null !== parent && void 0 !== parent || null !== before.onclick || (before.onclick = noop$1)), commitNewChildToFragmentInstances(node, parentFragmentInstances), viewTransitionMutationContext = !0;
		else if (4 !== tag && (27 === tag && (commitNewChildToFragmentInstances(node, parentFragmentInstances), parentFragmentInstances = null, isSingletonScope(node.type) && (parent = node.stateNode, before = null)), node = node.child, null !== node)) for (insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances), node = node.sibling; null !== node;) insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances), node = node.sibling;
	}
	function insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances) {
		var tag = node.tag;
		if (5 === tag || 6 === tag) tag = node.stateNode, before ? parent.insertBefore(tag, before) : parent.appendChild(tag), commitNewChildToFragmentInstances(node, parentFragmentInstances), viewTransitionMutationContext = !0;
		else if (4 !== tag && (27 === tag && (commitNewChildToFragmentInstances(node, parentFragmentInstances), parentFragmentInstances = null, isSingletonScope(node.type) && (parent = node.stateNode)), node = node.child, null !== node)) for (insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances), node = node.sibling; null !== node;) insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances), node = node.sibling;
	}
	function commitHostSingletonAcquisition(finishedWork) {
		var singleton = finishedWork.stateNode, props = finishedWork.memoizedProps;
		try {
			for (var type = finishedWork.type, attributes = singleton.attributes; attributes.length;) singleton.removeAttributeNode(attributes[0]);
			setInitialProperties(singleton, type, props);
			singleton[internalInstanceKey] = finishedWork;
			singleton[internalPropsKey] = props;
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	var shouldStartViewTransition = !1;
	var appearingViewTransitions = null;
	function trackEnterViewTransitions(placement) {
		if (30 === placement.tag || 0 !== (placement.subtreeFlags & 33554432)) shouldStartViewTransition = !0;
	}
	var viewTransitionCancelableChildren = null;
	function pushViewTransitionCancelableScope() {
		var prevChildren = viewTransitionCancelableChildren;
		viewTransitionCancelableChildren = null;
		return prevChildren;
	}
	var viewTransitionHostInstanceIdx = 0;
	function applyViewTransitionToHostInstances(fiber, name, className, collectMeasurements, stopAtNestedViewTransitions) {
		viewTransitionHostInstanceIdx = 0;
		return applyViewTransitionToHostInstancesRecursive(fiber.child, name, className, collectMeasurements, stopAtNestedViewTransitions);
	}
	function applyViewTransitionToHostInstancesRecursive(child, name, className, collectMeasurements, stopAtNestedViewTransitions) {
		for (var inViewport = !1; null !== child;) {
			if (5 === child.tag) {
				var instance = child.stateNode;
				if (null !== collectMeasurements) {
					var measurement = measureInstance(instance);
					collectMeasurements.push(measurement);
					measurement.view && (inViewport = !0);
				} else inViewport || measureInstance(instance).view && (inViewport = !0);
				shouldStartViewTransition = !0;
				applyViewTransitionName(instance, 0 === viewTransitionHostInstanceIdx ? name : name + "_" + viewTransitionHostInstanceIdx, className);
				viewTransitionHostInstanceIdx++;
			} else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions || applyViewTransitionToHostInstancesRecursive(child.child, name, className, collectMeasurements, stopAtNestedViewTransitions) && (inViewport = !0);
			child = child.sibling;
		}
		return inViewport;
	}
	function restoreViewTransitionOnHostInstances(child, stopAtNestedViewTransitions) {
		for (; null !== child;) {
			if (5 === child.tag) restoreViewTransitionName(child.stateNode, child.memoizedProps);
			else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions || restoreViewTransitionOnHostInstances(child.child, stopAtNestedViewTransitions);
			child = child.sibling;
		}
	}
	function commitAppearingPairViewTransitions(placement) {
		if (0 !== (placement.subtreeFlags & 18874368)) for (placement = placement.child; null !== placement;) {
			if (22 !== placement.tag || null === placement.memoizedState) {
				if (commitAppearingPairViewTransitions(placement), 30 === placement.tag && 0 !== (placement.flags & 18874368) && placement.stateNode.paired) {
					var props = placement.memoizedProps;
					if (null == props.name || "auto" === props.name) throw Error(formatProdErrorMessage(544));
					var name = props.name;
					props = getViewTransitionClassName(props.default, props.share);
					"none" !== props && (applyViewTransitionToHostInstances(placement, name, props, null, !1) || restoreViewTransitionOnHostInstances(placement.child, !1));
				}
			}
			placement = placement.sibling;
		}
	}
	function commitEnterViewTransitions(placement, gesture) {
		if (30 === placement.tag) {
			var state = placement.stateNode, props = placement.memoizedProps, name = getViewTransitionName(props, state), className = getViewTransitionClassName(props.default, state.paired ? props.share : props.enter);
			"none" !== className ? applyViewTransitionToHostInstances(placement, name, className, null, !1) ? (commitAppearingPairViewTransitions(placement), state.paired || gesture || scheduleViewTransitionEvent(placement, props.onEnter)) : restoreViewTransitionOnHostInstances(placement.child, !1) : commitAppearingPairViewTransitions(placement);
		} else if (0 !== (placement.subtreeFlags & 33554432)) for (placement = placement.child; null !== placement;) commitEnterViewTransitions(placement, gesture), placement = placement.sibling;
		else commitAppearingPairViewTransitions(placement);
	}
	function commitDeletedPairViewTransitions(deletion) {
		if (null !== appearingViewTransitions && 0 !== appearingViewTransitions.size) {
			var pairs = appearingViewTransitions;
			if (0 !== (deletion.subtreeFlags & 18874368)) for (deletion = deletion.child; null !== deletion;) {
				if (22 !== deletion.tag || null === deletion.memoizedState) {
					if (30 === deletion.tag && 0 !== (deletion.flags & 18874368)) {
						var props = deletion.memoizedProps, name = props.name;
						if (null != name && "auto" !== name) {
							var pair = pairs.get(name);
							if (void 0 !== pair) {
								var className = getViewTransitionClassName(props.default, props.share);
								"none" !== className && (applyViewTransitionToHostInstances(deletion, name, className, null, !1) ? (className = deletion.stateNode, pair.paired = className, className.paired = pair, scheduleViewTransitionEvent(deletion, props.onShare)) : restoreViewTransitionOnHostInstances(deletion.child, !1));
								pairs.delete(name);
								if (0 === pairs.size) break;
							}
						}
					}
					commitDeletedPairViewTransitions(deletion);
				}
				deletion = deletion.sibling;
			}
		}
	}
	function commitExitViewTransitions(deletion) {
		if (30 === deletion.tag) {
			var props = deletion.memoizedProps, name = getViewTransitionName(props, deletion.stateNode), pair = null !== appearingViewTransitions ? appearingViewTransitions.get(name) : void 0, className = getViewTransitionClassName(props.default, void 0 !== pair ? props.share : props.exit);
			"none" !== className && (applyViewTransitionToHostInstances(deletion, name, className, null, !1) ? void 0 !== pair ? (className = deletion.stateNode, pair.paired = className, className.paired = pair, appearingViewTransitions.delete(name), scheduleViewTransitionEvent(deletion, props.onShare)) : scheduleViewTransitionEvent(deletion, props.onExit) : restoreViewTransitionOnHostInstances(deletion.child, !1));
			null !== appearingViewTransitions && commitDeletedPairViewTransitions(deletion);
		} else if (0 !== (deletion.subtreeFlags & 33554432)) for (deletion = deletion.child; null !== deletion;) commitExitViewTransitions(deletion), deletion = deletion.sibling;
		else null !== appearingViewTransitions && commitDeletedPairViewTransitions(deletion);
	}
	function commitNestedViewTransitions(changedParent) {
		for (changedParent = changedParent.child; null !== changedParent;) {
			if (30 === changedParent.tag) {
				var props = changedParent.memoizedProps, name = getViewTransitionName(props, changedParent.stateNode);
				props = getViewTransitionClassName(props.default, props.update);
				changedParent.flags &= -5;
				"none" !== props && applyViewTransitionToHostInstances(changedParent, name, props, changedParent.memoizedState = [], !1);
			} else 0 !== (changedParent.subtreeFlags & 33554432) && commitNestedViewTransitions(changedParent);
			changedParent = changedParent.sibling;
		}
	}
	function restorePairedViewTransitions(parent) {
		if (0 !== (parent.subtreeFlags & 18874368)) for (parent = parent.child; null !== parent;) {
			if (22 !== parent.tag || null === parent.memoizedState) {
				if (30 === parent.tag && 0 !== (parent.flags & 18874368)) {
					var instance = parent.stateNode;
					null !== instance.paired && (instance.paired = null, restoreViewTransitionOnHostInstances(parent.child, !1));
				}
				restorePairedViewTransitions(parent);
			}
			parent = parent.sibling;
		}
	}
	function restoreEnterOrExitViewTransitions(fiber) {
		if (30 === fiber.tag) fiber.stateNode.paired = null, restoreViewTransitionOnHostInstances(fiber.child, !1), restorePairedViewTransitions(fiber);
		else if (0 !== (fiber.subtreeFlags & 33554432)) for (fiber = fiber.child; null !== fiber;) restoreEnterOrExitViewTransitions(fiber), fiber = fiber.sibling;
		else restorePairedViewTransitions(fiber);
	}
	function restoreNestedViewTransitions(changedParent) {
		for (changedParent = changedParent.child; null !== changedParent;) 30 === changedParent.tag ? restoreViewTransitionOnHostInstances(changedParent.child, !1) : 0 !== (changedParent.subtreeFlags & 33554432) && restoreNestedViewTransitions(changedParent), changedParent = changedParent.sibling;
	}
	function measureViewTransitionHostInstancesRecursive(parentViewTransition, child, newName, oldName, className, previousMeasurements, stopAtNestedViewTransitions) {
		for (var inViewport = !1; null !== child;) {
			if (5 === child.tag) {
				var instance = child.stateNode;
				if (null !== previousMeasurements && viewTransitionHostInstanceIdx < previousMeasurements.length) {
					var previousMeasurement = previousMeasurements[viewTransitionHostInstanceIdx], nextMeasurement = measureInstance(instance);
					if (previousMeasurement.view || nextMeasurement.view) inViewport = !0;
					var JSCompiler_temp;
					if (JSCompiler_temp = 0 === (parentViewTransition.flags & 4)) if (nextMeasurement.clip) JSCompiler_temp = !0;
					else {
						JSCompiler_temp = previousMeasurement.rect;
						var newRect = nextMeasurement.rect;
						JSCompiler_temp = JSCompiler_temp.y !== newRect.y || JSCompiler_temp.x !== newRect.x || JSCompiler_temp.height !== newRect.height || JSCompiler_temp.width !== newRect.width;
					}
					JSCompiler_temp && (parentViewTransition.flags |= 4);
					nextMeasurement.abs ? nextMeasurement = !previousMeasurement.abs : (previousMeasurement = previousMeasurement.rect, nextMeasurement = nextMeasurement.rect, nextMeasurement = previousMeasurement.height !== nextMeasurement.height || previousMeasurement.width !== nextMeasurement.width);
					nextMeasurement && (parentViewTransition.flags |= 32);
				} else parentViewTransition.flags |= 32;
				0 !== (parentViewTransition.flags & 4) && applyViewTransitionName(instance, 0 === viewTransitionHostInstanceIdx ? newName : newName + "_" + viewTransitionHostInstanceIdx, className);
				inViewport && 0 !== (parentViewTransition.flags & 4) || (null === viewTransitionCancelableChildren && (viewTransitionCancelableChildren = []), viewTransitionCancelableChildren.push(instance, 0 === viewTransitionHostInstanceIdx ? oldName : oldName + "_" + viewTransitionHostInstanceIdx, child.memoizedProps));
				viewTransitionHostInstanceIdx++;
			} else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions ? parentViewTransition.flags |= child.flags & 32 : measureViewTransitionHostInstancesRecursive(parentViewTransition, child.child, newName, oldName, className, previousMeasurements, stopAtNestedViewTransitions) && (inViewport = !0);
			child = child.sibling;
		}
		return inViewport;
	}
	function measureNestedViewTransitions(changedParent, gesture) {
		for (changedParent = changedParent.child; null !== changedParent;) {
			if (30 === changedParent.tag) {
				var props = changedParent.memoizedProps, state = changedParent.stateNode, name = getViewTransitionName(props, state), className = getViewTransitionClassName(props.default, props.update);
				if (gesture) {
					state = state.clones;
					var previousMeasurements = null === state ? null : state.map(measureClonedInstance);
				} else previousMeasurements = changedParent.memoizedState, changedParent.memoizedState = null;
				state = changedParent;
				var child = changedParent.child;
				viewTransitionHostInstanceIdx = 0;
				name = measureViewTransitionHostInstancesRecursive(state, child, name, name, className, previousMeasurements, !1);
				0 !== (changedParent.flags & 4) && name && (gesture || scheduleViewTransitionEvent(changedParent, props.onUpdate));
			} else 0 !== (changedParent.subtreeFlags & 33554432) && measureNestedViewTransitions(changedParent, gesture);
			changedParent = changedParent.sibling;
		}
	}
	var offscreenSubtreeIsHidden = !1;
	var offscreenSubtreeWasHidden = !1;
	var offscreenDirectParentIsHidden = !1;
	var needsFormReset = !1;
	var PossiblyWeakSet = "function" === typeof WeakSet ? WeakSet : Set;
	var nextEffect = null;
	var viewTransitionContextChanged = !1;
	var inUpdateViewTransition = !1;
	var rootViewTransitionAffected = !1;
	var rootViewTransitionNameCanceled = !1;
	function commitBeforeMutationEffects(root, firstChild, committedLanes) {
		root = root.containerInfo;
		eventsEnabled = _enabled;
		root = getActiveElementDeep(root);
		if (hasSelectionCapabilities(root)) {
			if ("selectionStart" in root) var JSCompiler_temp = {
				start: root.selectionStart,
				end: root.selectionEnd
			};
			else a: {
				JSCompiler_temp = (JSCompiler_temp = root.ownerDocument) && JSCompiler_temp.defaultView || window;
				var selection = JSCompiler_temp.getSelection && JSCompiler_temp.getSelection();
				if (selection && 0 !== selection.rangeCount) {
					JSCompiler_temp = selection.anchorNode;
					var anchorOffset = selection.anchorOffset, focusNode = selection.focusNode;
					selection = selection.focusOffset;
					try {
						JSCompiler_temp.nodeType, focusNode.nodeType;
					} catch (e$21) {
						JSCompiler_temp = null;
						break a;
					}
					var length = 0, start = -1, end = -1, indexWithinAnchor = 0, indexWithinFocus = 0, node = root, parentNode = null;
					b: for (;;) {
						for (var next;;) {
							node !== JSCompiler_temp || 0 !== anchorOffset && 3 !== node.nodeType || (start = length + anchorOffset);
							node !== focusNode || 0 !== selection && 3 !== node.nodeType || (end = length + selection);
							3 === node.nodeType && (length += node.nodeValue.length);
							if (null === (next = node.firstChild)) break;
							parentNode = node;
							node = next;
						}
						for (;;) {
							if (node === root) break b;
							parentNode === JSCompiler_temp && ++indexWithinAnchor === anchorOffset && (start = length);
							parentNode === focusNode && ++indexWithinFocus === selection && (end = length);
							if (null !== (next = node.nextSibling)) break;
							node = parentNode;
							parentNode = node.parentNode;
						}
						node = next;
					}
					JSCompiler_temp = -1 === start || -1 === end ? null : {
						start,
						end
					};
				} else JSCompiler_temp = null;
			}
			JSCompiler_temp = JSCompiler_temp || {
				start: 0,
				end: 0
			};
		} else JSCompiler_temp = null;
		selectionInformation = {
			focusedElem: root,
			selectionRange: JSCompiler_temp
		};
		_enabled = !1;
		committedLanes = (committedLanes & 335544064) === committedLanes;
		nextEffect = firstChild;
		for (firstChild = committedLanes ? 9270 : 1024; null !== nextEffect;) {
			root = nextEffect;
			if (committedLanes && (JSCompiler_temp = root.deletions, null !== JSCompiler_temp)) for (anchorOffset = 0; anchorOffset < JSCompiler_temp.length; anchorOffset++) committedLanes && commitExitViewTransitions(JSCompiler_temp[anchorOffset]);
			if (null === root.alternate && 0 !== (root.flags & 2)) committedLanes && trackEnterViewTransitions(root), commitBeforeMutationEffects_complete(committedLanes);
			else {
				if (22 === root.tag) {
					if (JSCompiler_temp = root.alternate, null !== root.memoizedState) {
						null !== JSCompiler_temp && null === JSCompiler_temp.memoizedState && committedLanes && commitExitViewTransitions(JSCompiler_temp);
						commitBeforeMutationEffects_complete(committedLanes);
						continue;
					} else if (null !== JSCompiler_temp && null !== JSCompiler_temp.memoizedState) {
						committedLanes && trackEnterViewTransitions(root);
						commitBeforeMutationEffects_complete(committedLanes);
						continue;
					}
				}
				JSCompiler_temp = root.child;
				0 !== (root.subtreeFlags & firstChild) && null !== JSCompiler_temp ? (JSCompiler_temp.return = root, nextEffect = JSCompiler_temp) : (committedLanes && commitNestedViewTransitions(root), commitBeforeMutationEffects_complete(committedLanes));
			}
		}
		appearingViewTransitions = null;
	}
	function commitBeforeMutationEffects_complete(isViewTransitionEligible$jscomp$0) {
		for (; null !== nextEffect;) {
			var fiber = nextEffect, isViewTransitionEligible = isViewTransitionEligible$jscomp$0, current = fiber.alternate, flags = fiber.flags;
			switch (fiber.tag) {
				case 0:
				case 11:
				case 15: break;
				case 1:
					if (0 !== (flags & 1024) && null !== current) {
						isViewTransitionEligible = void 0;
						flags = current.memoizedProps;
						current = current.memoizedState;
						var instance = fiber.stateNode;
						try {
							var resolvedPrevProps = resolveClassComponentProps(fiber.type, flags);
							isViewTransitionEligible = instance.getSnapshotBeforeUpdate(resolvedPrevProps, current);
							instance.__reactInternalSnapshotBeforeUpdate = isViewTransitionEligible;
						} catch (error) {
							captureCommitPhaseError(fiber, fiber.return, error);
						}
					}
					break;
				case 3:
					if (0 !== (flags & 1024)) {
						if (current = fiber.stateNode.containerInfo, isViewTransitionEligible = current.nodeType, 9 === isViewTransitionEligible) clearContainerSparingly(current);
						else if (1 === isViewTransitionEligible) switch (current.nodeName) {
							case "HEAD":
							case "HTML":
							case "BODY":
								clearContainerSparingly(current);
								break;
							default: current.textContent = "";
						}
					}
					break;
				case 5:
				case 26:
				case 27:
				case 6:
				case 4:
				case 17: break;
				case 30:
					isViewTransitionEligible && null !== current && (isViewTransitionEligible = getViewTransitionName(current.memoizedProps, current.stateNode), flags = fiber.memoizedProps, flags = getViewTransitionClassName(flags.default, flags.update), "none" !== flags && applyViewTransitionToHostInstances(current, isViewTransitionEligible, flags, current.memoizedState = [], !0));
					break;
				default: if (0 !== (flags & 1024)) throw Error(formatProdErrorMessage(163));
			}
			current = fiber.sibling;
			if (null !== current) {
				current.return = fiber.return;
				nextEffect = current;
				break;
			}
			nextEffect = fiber.return;
		}
	}
	function commitLayoutEffectOnFiber(finishedRoot, current, finishedWork) {
		var flags = finishedWork.flags;
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 15:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 4 && commitHookEffectListMount(5, finishedWork);
				break;
			case 1:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				if (flags & 4) if (finishedRoot = finishedWork.stateNode, null === current) try {
					finishedRoot.componentDidMount();
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
				else {
					var prevProps = resolveClassComponentProps(finishedWork.type, current.memoizedProps);
					current = current.memoizedState;
					try {
						finishedRoot.componentDidUpdate(prevProps, current, finishedRoot.__reactInternalSnapshotBeforeUpdate);
					} catch (error$146) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error$146);
					}
				}
				flags & 64 && commitClassCallbacks(finishedWork);
				flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				break;
			case 3:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				if (flags & 64 && (finishedRoot = finishedWork.updateQueue, null !== finishedRoot)) {
					current = null;
					if (null !== finishedWork.child) switch (finishedWork.child.tag) {
						case 27:
						case 5:
							current = finishedWork.child.stateNode;
							break;
						case 1: current = finishedWork.child.stateNode;
					}
					try {
						commitCallbacks(finishedRoot, current);
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				}
				break;
			case 27: null === current && flags & 4 && commitHostSingletonAcquisition(finishedWork);
			case 26:
			case 5:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				null === current && flags & 4 && commitHostMount(finishedWork);
				flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				break;
			case 12:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				break;
			case 31:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
				break;
			case 13:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
				flags & 64 && (finishedRoot = finishedWork.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot && (finishedWork = retryDehydratedSuspenseBoundary.bind(null, finishedWork), registerSuspenseInstanceRetry(finishedRoot, finishedWork))));
				break;
			case 22:
				flags = null !== finishedWork.memoizedState || offscreenSubtreeIsHidden;
				if (!flags) {
					var newOffscreenSubtreeWasHidden = null !== current && null !== current.memoizedState || offscreenSubtreeWasHidden;
					current = offscreenSubtreeIsHidden;
					prevProps = offscreenSubtreeWasHidden;
					offscreenSubtreeIsHidden = flags;
					(offscreenSubtreeWasHidden = newOffscreenSubtreeWasHidden) && !prevProps ? (flags = 2, 0 !== (finishedWork.subtreeFlags & 8772) && (flags |= 1), recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, flags)) : recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					offscreenSubtreeIsHidden = current;
					offscreenSubtreeWasHidden = prevProps;
				}
				break;
			case 30:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				break;
			case 7: flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
			default: recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
		}
	}
	function hideOrUnhideAllChildren(parentFiber, isHidden) {
		for (parentFiber = parentFiber.child; null !== parentFiber;) hideOrUnhideAllChildrenOnFiber(parentFiber, isHidden), parentFiber = parentFiber.sibling;
	}
	function hideOrUnhideAllChildrenOnFiber(fiber, isHidden) {
		switch (fiber.tag) {
			case 5:
			case 26:
				try {
					var instance = fiber.stateNode;
					if (isHidden) {
						var style = instance.style;
						"function" === typeof style.setProperty ? style.setProperty("display", "none", "important") : style.display = "none";
					} else {
						var instance$jscomp$0 = fiber.stateNode, styleProp = fiber.memoizedProps.style, display = void 0 !== styleProp && null !== styleProp && styleProp.hasOwnProperty("display") ? styleProp.display : null;
						instance$jscomp$0.style.display = null == display || "boolean" === typeof display ? "" : ("" + display).trim();
					}
				} catch (error) {
					captureCommitPhaseError(fiber, fiber.return, error);
				}
				hideOrUnhideNearestPortals(fiber, isHidden);
				break;
			case 6:
				try {
					fiber.stateNode.nodeValue = isHidden ? "" : fiber.memoizedProps, viewTransitionMutationContext = !0;
				} catch (error) {
					captureCommitPhaseError(fiber, fiber.return, error);
				}
				break;
			case 18:
				try {
					var instance$jscomp$1 = fiber.stateNode;
					isHidden ? hideOrUnhideDehydratedBoundary(instance$jscomp$1, !0) : hideOrUnhideDehydratedBoundary(fiber.stateNode, !1);
				} catch (error) {
					captureCommitPhaseError(fiber, fiber.return, error);
				}
				break;
			case 22:
			case 23:
				null === fiber.memoizedState && hideOrUnhideAllChildren(fiber, isHidden);
				break;
			default: hideOrUnhideAllChildren(fiber, isHidden);
		}
	}
	function hideOrUnhideNearestPortals(parentFiber, isHidden$jscomp$0) {
		if (parentFiber.subtreeFlags & 67108864) for (parentFiber = parentFiber.child; null !== parentFiber;) {
			a: {
				var fiber = parentFiber, isHidden = isHidden$jscomp$0;
				switch (fiber.tag) {
					case 4:
						hideOrUnhideAllChildrenOnFiber(fiber, isHidden);
						break a;
					case 22:
						null === fiber.memoizedState && hideOrUnhideNearestPortals(fiber, isHidden);
						break a;
					default: hideOrUnhideNearestPortals(fiber, isHidden);
				}
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function detachFiberAfterEffects(fiber) {
		var alternate = fiber.alternate;
		null !== alternate && (fiber.alternate = null, detachFiberAfterEffects(alternate));
		fiber.child = null;
		fiber.deletions = null;
		fiber.sibling = null;
		5 === fiber.tag && (alternate = fiber.stateNode, null !== alternate && detachDeletedInstance(alternate));
		fiber.stateNode = null;
		fiber.return = null;
		fiber.dependencies = null;
		fiber.memoizedProps = null;
		fiber.memoizedState = null;
		fiber.pendingProps = null;
		fiber.stateNode = null;
		fiber.updateQueue = null;
	}
	var hostParent = null;
	var hostParentIsContainer = !1;
	function recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, parent) {
		for (parent = parent.child; null !== parent;) commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, parent), parent = parent.sibling;
	}
	function commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, deletedFiber) {
		if (injectedHook && "function" === typeof injectedHook.onCommitFiberUnmount) try {
			injectedHook.onCommitFiberUnmount(rendererID, deletedFiber);
		} catch (err) {}
		switch (deletedFiber.tag) {
			case 26:
				offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				deletedFiber.memoizedState ? deletedFiber.memoizedState.count-- : deletedFiber.stateNode && !offscreenSubtreeWasHidden && (deletedFiber = deletedFiber.stateNode, deletedFiber.parentNode.removeChild(deletedFiber));
				break;
			case 27:
				offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
				commitFragmentInstanceDeletionEffects(deletedFiber);
				var prevHostParent = hostParent, prevHostParentIsContainer = hostParentIsContainer;
				isSingletonScope(deletedFiber.type) && (hostParent = deletedFiber.stateNode, hostParentIsContainer = !1);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				releaseSingletonInstance(deletedFiber.stateNode, deletedFiber.type, deletedFiber.memoizedProps);
				hostParent = prevHostParent;
				hostParentIsContainer = prevHostParentIsContainer;
				break;
			case 5: offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor), commitFragmentInstanceDeletionEffects(deletedFiber);
			case 6:
				6 === deletedFiber.tag && commitFragmentInstanceDeletionEffects(deletedFiber);
				prevHostParent = hostParent;
				prevHostParentIsContainer = hostParentIsContainer;
				hostParent = null;
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				hostParent = prevHostParent;
				hostParentIsContainer = prevHostParentIsContainer;
				if (null !== hostParent) if (hostParentIsContainer) try {
					(9 === hostParent.nodeType ? hostParent.body : "HTML" === hostParent.nodeName ? hostParent.ownerDocument.body : hostParent).removeChild(deletedFiber.stateNode), viewTransitionMutationContext = !0;
				} catch (error) {
					captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
				}
				else try {
					hostParent.removeChild(deletedFiber.stateNode), viewTransitionMutationContext = !0;
				} catch (error) {
					captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
				}
				break;
			case 18:
				null !== hostParent && (hostParentIsContainer ? (finishedRoot = hostParent, clearHydrationBoundary(9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot, deletedFiber.stateNode), retryIfBlockedOn(finishedRoot)) : clearHydrationBoundary(hostParent, deletedFiber.stateNode));
				break;
			case 4:
				prevHostParent = hostParent;
				prevHostParentIsContainer = hostParentIsContainer;
				hostParent = deletedFiber.stateNode.containerInfo;
				hostParentIsContainer = !0;
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				hostParent = prevHostParent;
				hostParentIsContainer = prevHostParentIsContainer;
				break;
			case 0:
			case 11:
			case 14:
			case 15:
				commitHookEffectListUnmount(2, deletedFiber, nearestMountedAncestor);
				offscreenSubtreeWasHidden || commitHookEffectListUnmount(4, deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 1:
				offscreenSubtreeWasHidden || (safelyDetachRef(deletedFiber, nearestMountedAncestor), prevHostParent = deletedFiber.stateNode, "function" === typeof prevHostParent.componentWillUnmount && safelyCallComponentWillUnmount(deletedFiber, nearestMountedAncestor, prevHostParent));
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 21:
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 22:
				offscreenSubtreeWasHidden = (prevHostParent = offscreenSubtreeWasHidden) || null !== deletedFiber.memoizedState;
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				offscreenSubtreeWasHidden = prevHostParent;
				break;
			case 30:
				safelyDetachRef(deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 7:
				offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			default: recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
		}
	}
	function commitActivityHydrationCallbacks(finishedRoot, finishedWork) {
		if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot))) {
			finishedRoot = finishedRoot.dehydrated;
			try {
				retryIfBlockedOn(finishedRoot);
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
	}
	function commitSuspenseHydrationCallbacks(finishedRoot, finishedWork) {
		if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot)))) try {
			retryIfBlockedOn(finishedRoot);
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function getRetryCache(finishedWork) {
		switch (finishedWork.tag) {
			case 31:
			case 13:
			case 19:
				var retryCache = finishedWork.stateNode;
				null === retryCache && (retryCache = finishedWork.stateNode = new PossiblyWeakSet());
				return retryCache;
			case 22: return finishedWork = finishedWork.stateNode, retryCache = finishedWork._retryCache, null === retryCache && (retryCache = finishedWork._retryCache = new PossiblyWeakSet()), retryCache;
			default: throw Error(formatProdErrorMessage(435, finishedWork.tag));
		}
	}
	function attachSuspenseRetryListeners(finishedWork, wakeables) {
		var retryCache = getRetryCache(finishedWork);
		wakeables.forEach(function(wakeable) {
			if (!retryCache.has(wakeable)) {
				retryCache.add(wakeable);
				var retry = resolveRetryWakeable.bind(null, finishedWork, wakeable);
				wakeable.then(retry, retry);
			}
		});
	}
	function recursivelyTraverseMutationEffects(root$jscomp$0, parentFiber, lanes) {
		var deletions = parentFiber.deletions;
		if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
			var childToDelete = deletions[i], root = root$jscomp$0, returnFiber = parentFiber, parent = returnFiber;
			a: for (; null !== parent;) {
				switch (parent.tag) {
					case 27:
						if (isSingletonScope(parent.type)) {
							hostParent = parent.stateNode;
							hostParentIsContainer = !1;
							break a;
						}
						break;
					case 5:
						hostParent = parent.stateNode;
						hostParentIsContainer = !1;
						break a;
					case 3:
					case 4:
						hostParent = parent.stateNode.containerInfo;
						hostParentIsContainer = !0;
						break a;
				}
				parent = parent.return;
			}
			if (null === hostParent) throw Error(formatProdErrorMessage(160));
			commitDeletionEffectsOnFiber(root, returnFiber, childToDelete);
			hostParent = null;
			hostParentIsContainer = !1;
			root = childToDelete.alternate;
			null !== root && (root.return = null);
			childToDelete.return = null;
		}
		if (parentFiber.subtreeFlags & 13886) for (parentFiber = parentFiber.child; null !== parentFiber;) commitMutationEffectsOnFiber(parentFiber, root$jscomp$0, lanes), parentFiber = parentFiber.sibling;
	}
	var currentHoistableRoot = null;
	function commitMutationEffectsOnFiber(finishedWork, root, lanes) {
		var current = finishedWork.alternate, flags = finishedWork.flags;
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 14:
			case 15:
				if (flags & 4 && (current = finishedWork.updateQueue, current = null !== current ? current.events : null, null !== current)) for (var ii = 0; ii < current.length; ii++) {
					var _eventPayloads$ii2 = current[ii];
					_eventPayloads$ii2.ref.impl = _eventPayloads$ii2.nextImpl;
				}
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 4 && (commitHookEffectListUnmount(3, finishedWork, finishedWork.return), commitHookEffectListMount(3, finishedWork), commitHookEffectListUnmount(5, finishedWork, finishedWork.return));
				break;
			case 1:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				flags & 64 && offscreenSubtreeIsHidden && (finishedWork = finishedWork.updateQueue, null !== finishedWork && (root = finishedWork.callbacks, null !== root && (lanes = finishedWork.shared.hiddenCallbacks, finishedWork.shared.hiddenCallbacks = null === lanes ? root : lanes.concat(root))));
				break;
			case 26:
				ii = currentHoistableRoot;
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				if (flags & 4) if (flags = null !== current ? current.memoizedState : null, lanes = finishedWork.memoizedState, null === current) if (null === lanes) if (null === finishedWork.stateNode) if (offscreenSubtreeIsHidden) finishedWork.stateNode = createHoistableInstance(finishedWork.type, finishedWork.memoizedProps, root.containerInfo, finishedWork);
				else {
					a: {
						root = finishedWork.type;
						lanes = finishedWork.memoizedProps;
						flags = ii.ownerDocument || ii;
						b: switch (root) {
							case "title":
								current = flags.getElementsByTagName("title")[0];
								if (!current || current[internalHoistableMarker] || current[internalInstanceKey] || "http://www.w3.org/2000/svg" === current.namespaceURI || current.hasAttribute("itemprop")) current = flags.createElement(root), flags.head.insertBefore(current, flags.querySelector("head > title"));
								setInitialProperties(current, root, lanes);
								current[internalInstanceKey] = finishedWork;
								markNodeAsHoistable(current);
								root = current;
								break a;
							case "link":
								if (ii = getHydratableHoistableCache("link", "href", flags).get(root + (lanes.href || ""))) {
									for (_eventPayloads$ii2 = 0; _eventPayloads$ii2 < ii.length; _eventPayloads$ii2++) if (current = ii[_eventPayloads$ii2], current.getAttribute("href") === (null == lanes.href || "" === lanes.href ? null : lanes.href) && current.getAttribute("rel") === (null == lanes.rel ? null : lanes.rel) && current.getAttribute("title") === (null == lanes.title ? null : lanes.title) && current.getAttribute("crossorigin") === (null == lanes.crossOrigin ? null : lanes.crossOrigin)) {
										ii.splice(_eventPayloads$ii2, 1);
										break b;
									}
								}
								current = flags.createElement(root);
								setInitialProperties(current, root, lanes);
								flags.head.appendChild(current);
								break;
							case "meta":
								if (ii = getHydratableHoistableCache("meta", "content", flags).get(root + (lanes.content || ""))) {
									for (_eventPayloads$ii2 = 0; _eventPayloads$ii2 < ii.length; _eventPayloads$ii2++) if (current = ii[_eventPayloads$ii2], current.getAttribute("content") === (null == lanes.content ? null : "" + lanes.content) && current.getAttribute("name") === (null == lanes.name ? null : lanes.name) && current.getAttribute("property") === (null == lanes.property ? null : lanes.property) && current.getAttribute("http-equiv") === (null == lanes.httpEquiv ? null : lanes.httpEquiv) && current.getAttribute("charset") === (null == lanes.charSet ? null : lanes.charSet)) {
										ii.splice(_eventPayloads$ii2, 1);
										break b;
									}
								}
								current = flags.createElement(root);
								setInitialProperties(current, root, lanes);
								flags.head.appendChild(current);
								break;
							default: throw Error(formatProdErrorMessage(468, root));
						}
						current[internalInstanceKey] = finishedWork;
						markNodeAsHoistable(current);
						root = current;
					}
					finishedWork.stateNode = root;
				}
				else offscreenSubtreeIsHidden || mountHoistable(ii, finishedWork.type, finishedWork.stateNode);
				else finishedWork.stateNode = acquireResource(ii, lanes, finishedWork.memoizedProps);
				else flags !== lanes ? (null === flags ? (root = current.stateNode, null === root || offscreenSubtreeWasHidden || root.parentNode.removeChild(root)) : flags.count--, null === lanes ? offscreenSubtreeIsHidden || mountHoistable(ii, finishedWork.type, finishedWork.stateNode) : acquireResource(ii, lanes, finishedWork.memoizedProps)) : null === lanes && null !== finishedWork.stateNode && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
				break;
			case 27:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				null !== current && flags & 4 && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
				break;
			case 5:
				ii = offscreenDirectParentIsHidden;
				offscreenDirectParentIsHidden = !1;
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				offscreenDirectParentIsHidden = ii;
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				if (finishedWork.flags & 32) {
					root = finishedWork.stateNode;
					try {
						setTextContent(root, ""), viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				}
				flags & 4 && null != finishedWork.stateNode && (root = finishedWork.memoizedProps, commitHostUpdate(finishedWork, root, null !== current ? current.memoizedProps : root));
				flags & 1024 && (needsFormReset = !0);
				break;
			case 6:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				if (flags & 4) {
					if (null === finishedWork.stateNode) throw Error(formatProdErrorMessage(162));
					root = finishedWork.memoizedProps;
					lanes = finishedWork.stateNode;
					try {
						lanes.nodeValue = root, viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				}
				break;
			case 3:
				viewTransitionMutationContext = !1;
				tagCaches = null;
				ii = currentHoistableRoot;
				currentHoistableRoot = getHoistableRoot(root.containerInfo);
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				currentHoistableRoot = ii;
				commitReconciliationEffects(finishedWork);
				if (flags & 4 && null !== current && current.memoizedState.isDehydrated) try {
					retryIfBlockedOn(root.containerInfo);
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
				needsFormReset && (needsFormReset = !1, recursivelyResetForms(finishedWork));
				viewTransitionMutationContext = !1;
				break;
			case 4:
				flags = offscreenDirectParentIsHidden;
				offscreenDirectParentIsHidden = offscreenSubtreeIsHidden;
				current = pushMutationContext();
				ii = currentHoistableRoot;
				currentHoistableRoot = getHoistableRoot(finishedWork.stateNode.containerInfo);
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				currentHoistableRoot = ii;
				viewTransitionMutationContext && inUpdateViewTransition && (rootViewTransitionAffected = !0);
				viewTransitionMutationContext = current;
				offscreenDirectParentIsHidden = flags;
				break;
			case 12:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				break;
			case 31:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
				break;
			case 13:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				finishedWork.child.flags & 8192 && null !== finishedWork.memoizedState !== (null !== current && null !== current.memoizedState) && (globalMostRecentFallbackTime = now());
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
				break;
			case 22:
				ii = null !== finishedWork.memoizedState;
				_eventPayloads$ii2 = null !== current && null !== current.memoizedState;
				var prevOffscreenSubtreeIsHidden = offscreenSubtreeIsHidden, prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden, prevOffscreenDirectParentIsHidden$166 = offscreenDirectParentIsHidden;
				offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden || ii;
				offscreenDirectParentIsHidden = prevOffscreenDirectParentIsHidden$166 || ii;
				offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden || _eventPayloads$ii2;
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
				offscreenDirectParentIsHidden = prevOffscreenDirectParentIsHidden$166;
				offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden;
				commitReconciliationEffects(finishedWork);
				flags & 8192 && (root = finishedWork.stateNode, root._visibility = ii ? root._visibility & -2 : root._visibility | 1, !ii || null === current || _eventPayloads$ii2 || offscreenSubtreeIsHidden || offscreenSubtreeWasHidden || (root = _eventPayloads$ii2 || offscreenSubtreeWasHidden, lanes = offscreenSubtreeIsHidden, current = offscreenSubtreeWasHidden, offscreenSubtreeIsHidden = ii || offscreenSubtreeIsHidden, offscreenSubtreeWasHidden = root, recursivelyTraverseDisappearLayoutEffects(finishedWork, 2), offscreenSubtreeIsHidden = lanes, offscreenSubtreeWasHidden = current), !ii && offscreenDirectParentIsHidden || hideOrUnhideAllChildren(finishedWork, ii));
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (lanes = root.retryQueue, null !== lanes && (root.retryQueue = null, attachSuspenseRetryListeners(finishedWork, lanes))));
				break;
			case 19:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
				break;
			case 30:
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				flags = pushMutationContext();
				ii = inUpdateViewTransition;
				_eventPayloads$ii2 = (lanes & 335544064) === lanes;
				prevOffscreenSubtreeIsHidden = finishedWork.memoizedProps;
				inUpdateViewTransition = _eventPayloads$ii2 && "none" !== getViewTransitionClassName(prevOffscreenSubtreeIsHidden.default, prevOffscreenSubtreeIsHidden.update);
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				_eventPayloads$ii2 && null !== current && viewTransitionMutationContext && (finishedWork.flags |= 4);
				inUpdateViewTransition = ii;
				viewTransitionMutationContext = flags;
				break;
			case 21: break;
			case 7: flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return)), current && null !== current.stateNode && (current.stateNode._fragmentFiber = finishedWork);
			default: recursivelyTraverseMutationEffects(root, finishedWork, lanes), commitReconciliationEffects(finishedWork);
		}
	}
	function commitReconciliationEffects(finishedWork) {
		var flags = finishedWork.flags;
		if (flags & 2) {
			try {
				for (var hostParentFiber, parentFiber = finishedWork.return; null !== parentFiber;) {
					if (isHostParent(parentFiber)) {
						hostParentFiber = parentFiber;
						break;
					}
					parentFiber = parentFiber.return;
				}
				parentFiber = null;
				for (var parent = finishedWork.return; null !== parent;) {
					if (isFragmentInstanceParent(parent)) {
						var fragmentInstance = parent.stateNode;
						null === parentFiber ? parentFiber = [fragmentInstance] : parentFiber.push(fragmentInstance);
					}
					if (isFragmentInstanceHostBoundary(parent)) break;
					parent = parent.return;
				}
				var JSCompiler_inline_result = parentFiber;
				if (null == hostParentFiber) throw Error(formatProdErrorMessage(160));
				switch (hostParentFiber.tag) {
					case 27:
						var parent$jscomp$0 = hostParentFiber.stateNode;
						insertOrAppendPlacementNode(finishedWork, getHostSibling(finishedWork), parent$jscomp$0, JSCompiler_inline_result);
						break;
					case 5:
						var parent$149 = hostParentFiber.stateNode;
						hostParentFiber.flags & 32 && (setTextContent(parent$149, ""), hostParentFiber.flags &= -33);
						insertOrAppendPlacementNode(finishedWork, getHostSibling(finishedWork), parent$149, JSCompiler_inline_result);
						break;
					case 3:
					case 4:
						var parent$151 = hostParentFiber.stateNode.containerInfo;
						insertOrAppendPlacementNodeIntoContainer(finishedWork, getHostSibling(finishedWork), parent$151, JSCompiler_inline_result);
						break;
					default: throw Error(formatProdErrorMessage(161));
				}
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
			finishedWork.flags &= -3;
		}
		flags & 4096 && (finishedWork.flags &= -4097);
	}
	function recursivelyResetForms(parentFiber) {
		if (parentFiber.subtreeFlags & 1024) for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var fiber = parentFiber;
			recursivelyResetForms(fiber);
			5 === fiber.tag && fiber.flags & 1024 && (fiber = fiber.stateNode, _enabled = !0, fiber.reset(), _enabled = !1);
			parentFiber = parentFiber.sibling;
		}
	}
	function recursivelyTraverseAfterMutationEffects(root, parentFiber) {
		if (parentFiber.subtreeFlags & 9270) for (parentFiber = parentFiber.child; null !== parentFiber;) commitAfterMutationEffectsOnFiber(parentFiber, root), parentFiber = parentFiber.sibling;
		else measureNestedViewTransitions(parentFiber, !1);
	}
	function commitAfterMutationEffectsOnFiber(finishedWork, root) {
		var current = finishedWork.alternate;
		if (null === current) commitEnterViewTransitions(finishedWork, !1);
		else switch (finishedWork.tag) {
			case 3:
				rootViewTransitionNameCanceled = viewTransitionContextChanged = !1;
				pushViewTransitionCancelableScope();
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				if (!viewTransitionContextChanged && !rootViewTransitionAffected) {
					finishedWork = viewTransitionCancelableChildren;
					if (null !== finishedWork) for (var i = 0; i < finishedWork.length; i += 3) {
						current = finishedWork[i];
						var oldName = finishedWork[i + 1];
						restoreViewTransitionName(current, finishedWork[i + 2]);
						current = current.ownerDocument.documentElement;
						null !== current && current.animate({
							opacity: [0, 0],
							pointerEvents: ["none", "none"]
						}, {
							duration: 0,
							fill: "forwards",
							pseudoElement: "::view-transition-group(" + oldName + ")"
						});
					}
					finishedWork = root.containerInfo;
					finishedWork = 9 === finishedWork.nodeType ? finishedWork.documentElement : finishedWork.ownerDocument.documentElement;
					null !== finishedWork && "" === finishedWork.style.viewTransitionName && (finishedWork.style.viewTransitionName = "none", finishedWork.animate({
						opacity: [0, 0],
						pointerEvents: ["none", "none"]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition-group(root)"
					}), finishedWork.animate({
						width: [0, 0],
						height: [0, 0]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition"
					}));
					rootViewTransitionNameCanceled = !0;
				}
				viewTransitionCancelableChildren = null;
				break;
			case 5:
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				break;
			case 4:
				i = viewTransitionContextChanged;
				viewTransitionContextChanged = !1;
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				viewTransitionContextChanged && (rootViewTransitionAffected = !0);
				viewTransitionContextChanged = i;
				break;
			case 22:
				null === finishedWork.memoizedState && (null !== current.memoizedState ? commitEnterViewTransitions(finishedWork, !1) : recursivelyTraverseAfterMutationEffects(root, finishedWork));
				break;
			case 30:
				i = viewTransitionContextChanged;
				oldName = pushViewTransitionCancelableScope();
				viewTransitionContextChanged = !1;
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				viewTransitionContextChanged && (finishedWork.flags |= 4);
				var props = finishedWork.memoizedProps, state = finishedWork.stateNode;
				root = getViewTransitionName(props, state);
				state = getViewTransitionName(current.memoizedProps, state);
				var className = getViewTransitionClassName(props.default, props.update);
				"none" === className ? root = !1 : (props = current.memoizedState, current.memoizedState = null, current = finishedWork.child, viewTransitionHostInstanceIdx = 0, root = measureViewTransitionHostInstancesRecursive(finishedWork, current, root, state, className, props, !0), viewTransitionHostInstanceIdx !== (null === props ? 0 : props.length) && (finishedWork.flags |= 32));
				0 !== (finishedWork.flags & 4) && root ? (scheduleViewTransitionEvent(finishedWork, finishedWork.memoizedProps.onUpdate), viewTransitionCancelableChildren = oldName) : null !== oldName && (oldName.push.apply(oldName, viewTransitionCancelableChildren), viewTransitionCancelableChildren = oldName);
				viewTransitionContextChanged = 0 !== (finishedWork.flags & 32) ? !0 : i;
				break;
			default: recursivelyTraverseAfterMutationEffects(root, finishedWork);
		}
	}
	function recursivelyTraverseLayoutEffects(root, parentFiber) {
		if (parentFiber.subtreeFlags & 8772) for (parentFiber = parentFiber.child; null !== parentFiber;) commitLayoutEffectOnFiber(root, parentFiber.alternate, parentFiber), parentFiber = parentFiber.sibling;
	}
	function recursivelyTraverseDisappearLayoutEffects(parentFiber, layoutEffectTraversalFlags$jscomp$0) {
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var finishedWork = parentFiber, layoutEffectTraversalFlags = layoutEffectTraversalFlags$jscomp$0;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 14:
				case 15:
					commitHookEffectListUnmount(4, finishedWork, finishedWork.return);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 1:
					safelyDetachRef(finishedWork, finishedWork.return);
					var instance = finishedWork.stateNode;
					"function" === typeof instance.componentWillUnmount && safelyCallComponentWillUnmount(finishedWork, finishedWork.return, instance);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 27: 0 !== (layoutEffectTraversalFlags & 2) && releaseSingletonInstance(finishedWork.stateNode, finishedWork.type, finishedWork.memoizedProps);
				case 5:
					safelyDetachRef(finishedWork, finishedWork.return);
					5 !== finishedWork.tag && 27 !== finishedWork.tag || commitFragmentInstanceDeletionEffects(finishedWork);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 6:
					commitFragmentInstanceDeletionEffects(finishedWork);
					break;
				case 26:
					safelyDetachRef(finishedWork, finishedWork.return);
					instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState || null === instance || offscreenSubtreeWasHidden || instance.parentNode.removeChild(instance);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 22:
					null === finishedWork.memoizedState && recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 30:
					safelyDetachRef(finishedWork, finishedWork.return);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 7: safelyDetachRef(finishedWork, finishedWork.return);
				default: recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function recursivelyTraverseReappearLayoutEffects(finishedRoot$jscomp$0, parentFiber, layoutEffectTraversalFlags) {
		layoutEffectTraversalFlags = 0 !== (parentFiber.subtreeFlags & 8772) ? layoutEffectTraversalFlags : layoutEffectTraversalFlags & -2;
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var current = parentFiber.alternate, finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags, includeWorkInProgressEffects = 0 !== (layoutEffectTraversalFlags & 1);
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					commitHookEffectListMount(4, finishedWork);
					break;
				case 1:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					current = finishedWork;
					finishedRoot = current.stateNode;
					if ("function" === typeof finishedRoot.componentDidMount) try {
						finishedRoot.componentDidMount();
					} catch (error) {
						captureCommitPhaseError(current, current.return, error);
					}
					current = finishedWork;
					finishedRoot = current.updateQueue;
					if (null !== finishedRoot) {
						var instance = current.stateNode;
						try {
							var hiddenCallbacks = finishedRoot.shared.hiddenCallbacks;
							if (null !== hiddenCallbacks) for (finishedRoot.shared.hiddenCallbacks = null, finishedRoot = 0; finishedRoot < hiddenCallbacks.length; finishedRoot++) callCallback(hiddenCallbacks[finishedRoot], instance);
						} catch (error) {
							captureCommitPhaseError(current, current.return, error);
						}
					}
					includeWorkInProgressEffects && flags & 64 && commitClassCallbacks(finishedWork);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 27: 0 !== (layoutEffectTraversalFlags & 2) && commitHostSingletonAcquisition(finishedWork);
				case 5:
					5 !== finishedWork.tag && 27 !== finishedWork.tag || commitFragmentInstanceInsertionEffects(finishedWork);
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 6:
					commitFragmentInstanceInsertionEffects(finishedWork);
					break;
				case 26:
					instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState || null === instance || offscreenSubtreeIsHidden || mountHoistable(getHoistableRoot(instance.ownerDocument), finishedWork.type, instance);
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 12:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					break;
				case 31:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
					break;
				case 13:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
					break;
				case 22:
					null === finishedWork.memoizedState && recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 30:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 7: safelyAttachRef(finishedWork, finishedWork.return);
				default: recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function commitOffscreenPassiveMountEffects(current, finishedWork) {
		var previousCache = null;
		null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (previousCache = current.memoizedState.cachePool.pool);
		current = null;
		null !== finishedWork.memoizedState && null !== finishedWork.memoizedState.cachePool && (current = finishedWork.memoizedState.cachePool.pool);
		current !== previousCache && (null != current && current.refCount++, null != previousCache && releaseCache(previousCache));
	}
	function commitCachePassiveMountEffect(current, finishedWork) {
		current = null;
		null !== finishedWork.alternate && (current = finishedWork.alternate.memoizedState.cache);
		finishedWork = finishedWork.memoizedState.cache;
		finishedWork !== current && (finishedWork.refCount++, null != current && releaseCache(current));
	}
	function recursivelyTraversePassiveMountEffects(root, parentFiber, committedLanes, committedTransitions) {
		var isViewTransitionEligible = (committedLanes & 335544064) === committedLanes;
		if (parentFiber.subtreeFlags & (isViewTransitionEligible ? 10262 : 10256)) for (parentFiber = parentFiber.child; null !== parentFiber;) commitPassiveMountOnFiber(root, parentFiber, committedLanes, committedTransitions), parentFiber = parentFiber.sibling;
		else isViewTransitionEligible && restoreNestedViewTransitions(parentFiber);
	}
	function commitPassiveMountOnFiber(finishedRoot, finishedWork, committedLanes, committedTransitions) {
		var isViewTransitionEligible = (committedLanes & 335544064) === committedLanes;
		isViewTransitionEligible && null === finishedWork.alternate && null !== finishedWork.return && null !== finishedWork.return.alternate && restoreEnterOrExitViewTransitions(finishedWork);
		var flags = finishedWork.flags;
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 15:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				flags & 2048 && commitHookEffectListMount(9, finishedWork);
				break;
			case 1:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 3:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				isViewTransitionEligible && rootViewTransitionNameCanceled && (finishedRoot = finishedRoot.containerInfo, finishedRoot = 9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot, "root" === finishedRoot.style.viewTransitionName && (finishedRoot.style.viewTransitionName = ""), finishedRoot = finishedRoot.ownerDocument.documentElement, null !== finishedRoot && "none" === finishedRoot.style.viewTransitionName && (finishedRoot.style.viewTransitionName = ""));
				flags & 2048 && (flags = null, null !== finishedWork.alternate && (flags = finishedWork.alternate.memoizedState.cache), finishedWork = finishedWork.memoizedState.cache, finishedWork !== flags && (finishedWork.refCount++, null != flags && releaseCache(flags)));
				break;
			case 12:
				if (flags & 2048) {
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					flags = finishedWork.stateNode;
					try {
						var _finishedWork$memoize2 = finishedWork.memoizedProps, id = _finishedWork$memoize2.id, onPostCommit = _finishedWork$memoize2.onPostCommit;
						"function" === typeof onPostCommit && onPostCommit(id, null === finishedWork.alternate ? "mount" : "update", flags.passiveEffectDuration, -0);
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				} else recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 31:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 13:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 23: break;
			case 22:
				_finishedWork$memoize2 = finishedWork.stateNode;
				id = finishedWork.alternate;
				null !== finishedWork.memoizedState ? (isViewTransitionEligible && null !== id && null === id.memoizedState && restoreEnterOrExitViewTransitions(id), _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork)) : (isViewTransitionEligible && null !== id && null !== id.memoizedState && restoreEnterOrExitViewTransitions(finishedWork), _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : (_finishedWork$memoize2._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, 0 !== (finishedWork.subtreeFlags & 10256) || !1)));
				flags & 2048 && commitOffscreenPassiveMountEffects(id, finishedWork);
				break;
			case 24:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
				break;
			case 30:
				isViewTransitionEligible && (flags = finishedWork.alternate, null !== flags && (restoreViewTransitionOnHostInstances(flags.child, !0), restoreViewTransitionOnHostInstances(finishedWork.child, !0)));
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			default: recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
		}
	}
	function recursivelyTraverseReconnectPassiveEffects(finishedRoot$jscomp$0, parentFiber, committedLanes$jscomp$0, committedTransitions$jscomp$0, includeWorkInProgressEffects) {
		includeWorkInProgressEffects = includeWorkInProgressEffects && (0 !== (parentFiber.subtreeFlags & 10256) || !1);
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, committedLanes = committedLanes$jscomp$0, committedTransitions = committedTransitions$jscomp$0, flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
					commitHookEffectListMount(8, finishedWork);
					break;
				case 23: break;
				case 22:
					var instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState ? instance._visibility & 2 ? recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork) : (instance._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects));
					includeWorkInProgressEffects && flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
					break;
				case 24:
					recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
					includeWorkInProgressEffects && flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
					break;
				default: recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function recursivelyTraverseAtomicPassiveEffects(finishedRoot$jscomp$0, parentFiber) {
		if (parentFiber.subtreeFlags & 10256) for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 22:
					recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
					flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
					break;
				case 24:
					recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
					flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
					break;
				default: recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	var suspenseyCommitFlag = 8192;
	function recursivelyAccumulateSuspenseyCommit(parentFiber, committedLanes, suspendedState) {
		if (parentFiber.subtreeFlags & suspenseyCommitFlag) for (parentFiber = parentFiber.child; null !== parentFiber;) accumulateSuspenseyCommitOnFiber(parentFiber, committedLanes, suspendedState), parentFiber = parentFiber.sibling;
	}
	function accumulateSuspenseyCommitOnFiber(fiber, committedLanes, suspendedState) {
		switch (fiber.tag) {
			case 26:
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				fiber.flags & suspenseyCommitFlag && (null !== fiber.memoizedState ? suspendResource(suspendedState, currentHoistableRoot, fiber.memoizedState, fiber.memoizedProps) : (fiber = fiber.stateNode, (committedLanes & 335544128) === committedLanes && suspendInstance(suspendedState, fiber)));
				break;
			case 5:
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				fiber.flags & suspenseyCommitFlag && (fiber = fiber.stateNode, (committedLanes & 335544128) === committedLanes && suspendInstance(suspendedState, fiber));
				break;
			case 3:
			case 4:
				var previousHoistableRoot = currentHoistableRoot;
				currentHoistableRoot = getHoistableRoot(fiber.stateNode.containerInfo);
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				currentHoistableRoot = previousHoistableRoot;
				break;
			case 22:
				null === fiber.memoizedState && (previousHoistableRoot = fiber.alternate, null !== previousHoistableRoot && null !== previousHoistableRoot.memoizedState ? (previousHoistableRoot = suspenseyCommitFlag, suspenseyCommitFlag = 16777216, recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState), suspenseyCommitFlag = previousHoistableRoot) : recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState));
				break;
			case 30:
				if (0 !== (fiber.flags & suspenseyCommitFlag) && (previousHoistableRoot = fiber.memoizedProps.name, null != previousHoistableRoot && "auto" !== previousHoistableRoot)) {
					var state = fiber.stateNode;
					state.paired = null;
					null === appearingViewTransitions && (appearingViewTransitions = /* @__PURE__ */ new Map());
					appearingViewTransitions.set(previousHoistableRoot, state);
				}
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				break;
			default: recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
		}
	}
	function detachAlternateSiblings(parentFiber) {
		var previousFiber = parentFiber.alternate;
		if (null !== previousFiber && (parentFiber = previousFiber.child, null !== parentFiber)) {
			previousFiber.child = null;
			do
				previousFiber = parentFiber.sibling, parentFiber.sibling = null, parentFiber = previousFiber;
			while (null !== parentFiber);
		}
	}
	function recursivelyTraversePassiveUnmountEffects(parentFiber) {
		var deletions = parentFiber.deletions;
		if (0 !== (parentFiber.flags & 16)) {
			if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
				var childToDelete = deletions[i];
				nextEffect = childToDelete;
				commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
			}
			detachAlternateSiblings(parentFiber);
		}
		if (parentFiber.subtreeFlags & 10256) for (parentFiber = parentFiber.child; null !== parentFiber;) commitPassiveUnmountOnFiber(parentFiber), parentFiber = parentFiber.sibling;
	}
	function commitPassiveUnmountOnFiber(finishedWork) {
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 15:
				recursivelyTraversePassiveUnmountEffects(finishedWork);
				finishedWork.flags & 2048 && commitHookEffectListUnmount(9, finishedWork, finishedWork.return);
				break;
			case 3:
				recursivelyTraversePassiveUnmountEffects(finishedWork);
				break;
			case 12:
				recursivelyTraversePassiveUnmountEffects(finishedWork);
				break;
			case 22:
				var instance = finishedWork.stateNode;
				null !== finishedWork.memoizedState && instance._visibility & 2 && (null === finishedWork.return || 13 !== finishedWork.return.tag) ? (instance._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(finishedWork)) : recursivelyTraversePassiveUnmountEffects(finishedWork);
				break;
			default: recursivelyTraversePassiveUnmountEffects(finishedWork);
		}
	}
	function recursivelyTraverseDisconnectPassiveEffects(parentFiber) {
		var deletions = parentFiber.deletions;
		if (0 !== (parentFiber.flags & 16)) {
			if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
				var childToDelete = deletions[i];
				nextEffect = childToDelete;
				commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
			}
			detachAlternateSiblings(parentFiber);
		}
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			deletions = parentFiber;
			switch (deletions.tag) {
				case 0:
				case 11:
				case 15:
					commitHookEffectListUnmount(8, deletions, deletions.return);
					recursivelyTraverseDisconnectPassiveEffects(deletions);
					break;
				case 22:
					i = deletions.stateNode;
					i._visibility & 2 && (i._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(deletions));
					break;
				default: recursivelyTraverseDisconnectPassiveEffects(deletions);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function commitPassiveUnmountEffectsInsideOfDeletedTree_begin(deletedSubtreeRoot, nearestMountedAncestor) {
		for (; null !== nextEffect;) {
			var fiber = nextEffect;
			switch (fiber.tag) {
				case 0:
				case 11:
				case 15:
					commitHookEffectListUnmount(8, fiber, nearestMountedAncestor);
					break;
				case 23:
				case 22:
					if (null !== fiber.memoizedState && null !== fiber.memoizedState.cachePool) {
						var cache = fiber.memoizedState.cachePool.pool;
						null != cache && cache.refCount++;
					}
					break;
				case 24: releaseCache(fiber.memoizedState.cache);
			}
			cache = fiber.child;
			if (null !== cache) cache.return = fiber, nextEffect = cache;
			else a: for (fiber = deletedSubtreeRoot; null !== nextEffect;) {
				cache = nextEffect;
				var sibling = cache.sibling, returnFiber = cache.return;
				detachFiberAfterEffects(cache);
				if (cache === fiber) {
					nextEffect = null;
					break a;
				}
				if (null !== sibling) {
					sibling.return = returnFiber;
					nextEffect = sibling;
					break a;
				}
				nextEffect = returnFiber;
			}
		}
	}
	var DefaultAsyncDispatcher = {
		getCacheForType: function(resourceType) {
			var cache = readContext(CacheContext), cacheForType = cache.data.get(resourceType);
			void 0 === cacheForType && (cacheForType = resourceType(), cache.data.set(resourceType, cacheForType));
			return cacheForType;
		},
		cacheSignal: function() {
			return readContext(CacheContext).controller.signal;
		}
	};
	var PossiblyWeakMap = "function" === typeof WeakMap ? WeakMap : Map;
	var executionContext = 0;
	var workInProgressRoot = null;
	var workInProgress = null;
	var workInProgressRootRenderLanes = 0;
	var workInProgressSuspendedReason = 0;
	var workInProgressThrownValue = null;
	var workInProgressRootDidSkipSuspendedSiblings = !1;
	var workInProgressRootIsPrerendering = !1;
	var workInProgressRootDidAttachPingListener = !1;
	var entangledRenderLanes = 0;
	var workInProgressRootExitStatus = 0;
	var workInProgressRootSkippedLanes = 0;
	var workInProgressRootInterleavedUpdatedLanes = 0;
	var workInProgressRootPingedLanes = 0;
	var workInProgressDeferredLane = 0;
	var workInProgressSuspendedRetryLanes = 0;
	var workInProgressRootConcurrentErrors = null;
	var workInProgressRootRecoverableErrors = null;
	var workInProgressRootDidIncludeRecursiveRenderUpdate = !1;
	var globalMostRecentFallbackTime = 0;
	var globalMostRecentTransitionTime = 0;
	var workInProgressRootRenderTargetTime = 1e400;
	var workInProgressTransitions = null;
	var legacyErrorBoundariesThatAlreadyFailed = null;
	var pendingEffectsStatus = 0;
	var pendingEffectsRoot = null;
	var pendingFinishedWork = null;
	var pendingEffectsLanes = 0;
	var pendingEffectsRemainingLanes = 0;
	var pendingPassiveTransitions = null;
	var pendingRecoverableErrors = null;
	var pendingViewTransition = null;
	var pendingViewTransitionEvents = null;
	var pendingTransitionTypes = null;
	var nestedUpdateCount = 0;
	var rootWithNestedUpdates = null;
	function requestUpdateLane() {
		return 0 !== (executionContext & 2) && 0 !== workInProgressRootRenderLanes ? workInProgressRootRenderLanes & -workInProgressRootRenderLanes : null !== ReactSharedInternals.T ? requestTransitionLane() : resolveUpdatePriority();
	}
	function requestDeferredLane() {
		if (0 === workInProgressDeferredLane) if (0 === (workInProgressRootRenderLanes & 536870912) || isHydrating) {
			var lane = nextTransitionDeferredLane;
			nextTransitionDeferredLane <<= 1;
			0 === (nextTransitionDeferredLane & 3932160) && (nextTransitionDeferredLane = 262144);
			workInProgressDeferredLane = lane;
		} else workInProgressDeferredLane = 536870912;
		lane = suspenseHandlerStackCursor.current;
		null !== lane && (lane.flags |= 32);
		return workInProgressDeferredLane;
	}
	function scheduleViewTransitionEvent(fiber, callback) {
		if (null != callback) {
			var state = fiber.stateNode, instance = state.ref;
			null === instance && (instance = state.ref = createViewTransitionInstance(getViewTransitionName(fiber.memoizedProps, state)));
			null === pendingViewTransitionEvents && (pendingViewTransitionEvents = []);
			pendingViewTransitionEvents.push(callback.bind(null, instance));
		}
	}
	function scheduleUpdateOnFiber(root, fiber, lane) {
		if (root === workInProgressRoot && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root.cancelPendingCommit) prepareFreshStack(root, 0), markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, !1);
		markRootUpdated$1(root, lane);
		if (0 === (executionContext & 2) || root !== workInProgressRoot) root === workInProgressRoot && (0 === (executionContext & 2) && (workInProgressRootInterleavedUpdatedLanes |= lane), 4 === workInProgressRootExitStatus && markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, !1)), ensureRootIsScheduled(root);
	}
	function performWorkOnRoot(root$jscomp$0, lanes, forceSync) {
		if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
		var shouldTimeSlice = !forceSync && 0 === (lanes & 127) && 0 === (lanes & root$jscomp$0.expiredLanes) || checkIfRootIsPrerendering(root$jscomp$0, lanes), exitStatus = shouldTimeSlice ? renderRootConcurrent(root$jscomp$0, lanes) : renderRootSync(root$jscomp$0, lanes, !0), renderWasConcurrent = shouldTimeSlice;
		do {
			if (0 === exitStatus) {
				workInProgressRootIsPrerendering && !shouldTimeSlice && markRootSuspended(root$jscomp$0, lanes, 0, !1);
				break;
			} else {
				forceSync = root$jscomp$0.current.alternate;
				if (renderWasConcurrent && !isRenderConsistentWithExternalStores(forceSync)) {
					exitStatus = renderRootSync(root$jscomp$0, lanes, !1);
					renderWasConcurrent = !1;
					continue;
				}
				if (2 === exitStatus) {
					renderWasConcurrent = lanes;
					if (root$jscomp$0.errorRecoveryDisabledLanes & renderWasConcurrent) var JSCompiler_inline_result = 0;
					else JSCompiler_inline_result = root$jscomp$0.pendingLanes & -536870913, JSCompiler_inline_result = 0 !== JSCompiler_inline_result ? JSCompiler_inline_result : JSCompiler_inline_result & 536870912 ? 536870912 : 0;
					if (0 !== JSCompiler_inline_result) {
						lanes = JSCompiler_inline_result;
						a: {
							var root = root$jscomp$0;
							exitStatus = workInProgressRootConcurrentErrors;
							var wasRootDehydrated = root.current.memoizedState.isDehydrated;
							wasRootDehydrated && (prepareFreshStack(root, JSCompiler_inline_result).flags |= 256);
							JSCompiler_inline_result = renderRootSync(root, JSCompiler_inline_result, !1);
							if (2 !== JSCompiler_inline_result && 6 !== JSCompiler_inline_result) {
								if (workInProgressRootDidAttachPingListener && !wasRootDehydrated) {
									root.errorRecoveryDisabledLanes |= renderWasConcurrent;
									workInProgressRootInterleavedUpdatedLanes |= renderWasConcurrent;
									exitStatus = 4;
									break a;
								}
								renderWasConcurrent = workInProgressRootRecoverableErrors;
								workInProgressRootRecoverableErrors = exitStatus;
								null !== renderWasConcurrent && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = renderWasConcurrent : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, renderWasConcurrent));
							}
							exitStatus = JSCompiler_inline_result;
						}
						renderWasConcurrent = !1;
						if (2 !== exitStatus) continue;
					}
				}
				if (1 === exitStatus) {
					prepareFreshStack(root$jscomp$0, 0);
					markRootSuspended(root$jscomp$0, lanes, 0, !0);
					break;
				}
				a: {
					shouldTimeSlice = root$jscomp$0;
					renderWasConcurrent = exitStatus;
					switch (renderWasConcurrent) {
						case 0:
						case 1: throw Error(formatProdErrorMessage(345));
						case 4: if ((lanes & 4194048) !== lanes && (lanes & 62914560) !== lanes) break;
						case 6:
							markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
							break a;
						case 2:
							workInProgressRootRecoverableErrors = null;
							break;
						case 3:
						case 5: break;
						default: throw Error(formatProdErrorMessage(329));
					}
					if ((lanes & 62914560) === lanes && (exitStatus = globalMostRecentFallbackTime + 300 - now(), 10 < exitStatus)) {
						markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
						if (0 !== getNextLanes(shouldTimeSlice, 0, !0)) break a;
						pendingEffectsLanes = lanes;
						shouldTimeSlice.timeoutHandle = scheduleTimeout(completeRootWhenReady.bind(null, shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, "Throttled", -0, 0), exitStatus);
						break a;
					}
					completeRootWhenReady(shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, null, -0, 0);
				}
			}
			break;
		} while (1);
		ensureRootIsScheduled(root$jscomp$0);
	}
	function completeRootWhenReady(root, finishedWork, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, completedRenderStartTime, completedRenderEndTime) {
		root.timeoutHandle = -1;
		var subtreeFlags = finishedWork.subtreeFlags, isViewTransitionEligible = (lanes & 335544064) === lanes;
		suspendedCommitReason = null;
		if (isViewTransitionEligible || subtreeFlags & 8192 || 16785408 === (subtreeFlags & 16785408)) {
			if (suspendedCommitReason = {
				stylesheets: null,
				count: 0,
				imgCount: 0,
				imgBytes: 0,
				suspenseyImages: [],
				waitingForImages: !0,
				waitingForViewTransition: !1,
				unsuspend: noop$1
			}, appearingViewTransitions = null, accumulateSuspenseyCommitOnFiber(finishedWork, lanes, suspendedCommitReason), isViewTransitionEligible && (subtreeFlags = suspendedCommitReason, isViewTransitionEligible = root.containerInfo, isViewTransitionEligible = (9 === isViewTransitionEligible.nodeType ? isViewTransitionEligible : isViewTransitionEligible.ownerDocument).__reactViewTransition, null != isViewTransitionEligible && (subtreeFlags.count++, subtreeFlags.waitingForViewTransition = !0, subtreeFlags = onUnsuspend.bind(subtreeFlags), isViewTransitionEligible.finished.then(subtreeFlags, subtreeFlags))), subtreeFlags = (lanes & 62914560) === lanes ? globalMostRecentFallbackTime - now() : (lanes & 4194048) === lanes ? globalMostRecentTransitionTime - now() : 0, subtreeFlags = waitForCommitToBeReady(suspendedCommitReason, subtreeFlags), null !== subtreeFlags) {
				pendingEffectsLanes = lanes;
				root.cancelPendingCommit = subtreeFlags(completeRoot.bind(null, root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, null, completedRenderStartTime, completedRenderEndTime));
				markRootSuspended(root, lanes, spawnedLane, !didSkipSuspendedSiblings);
				return;
			}
		}
		completeRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason);
	}
	function isRenderConsistentWithExternalStores(finishedWork) {
		for (var node = finishedWork;;) {
			var tag = node.tag;
			if ((0 === tag || 11 === tag || 15 === tag) && node.flags & 16384 && (tag = node.updateQueue, null !== tag && (tag = tag.stores, null !== tag))) for (var i = 0; i < tag.length; i++) {
				var check = tag[i], getSnapshot = check.getSnapshot;
				check = check.value;
				try {
					if (!objectIs(getSnapshot(), check)) return !1;
				} catch (error) {
					return !1;
				}
			}
			tag = node.child;
			if (node.subtreeFlags & 16384 && null !== tag) tag.return = node, node = tag;
			else {
				if (node === finishedWork) break;
				for (; null === node.sibling;) {
					if (null === node.return || node.return === finishedWork) return !0;
					node = node.return;
				}
				node.sibling.return = node.return;
				node = node.sibling;
			}
		}
		return !0;
	}
	function markRootSuspended(root, suspendedLanes, spawnedLane, didAttemptEntireTree) {
		suspendedLanes = getEntangledLanes(root, suspendedLanes);
		suspendedLanes &= ~workInProgressRootPingedLanes;
		suspendedLanes &= ~workInProgressRootInterleavedUpdatedLanes;
		root.suspendedLanes |= suspendedLanes;
		root.pingedLanes &= ~suspendedLanes;
		didAttemptEntireTree && (root.warmLanes |= suspendedLanes);
		didAttemptEntireTree = root.expirationTimes;
		for (var lanes = suspendedLanes; 0 < lanes;) {
			var index$6 = 31 - clz32(lanes), lane = 1 << index$6;
			didAttemptEntireTree[index$6] = -1;
			lanes &= ~lane;
		}
		0 !== spawnedLane && markSpawnedDeferredLane(root, spawnedLane, suspendedLanes);
	}
	function flushSyncWork$1() {
		return 0 === (executionContext & 6) ? (flushSyncWorkAcrossRoots_impl(0, !1), !1) : !0;
	}
	function resetWorkInProgressStack() {
		if (null !== workInProgress) {
			if (0 === workInProgressSuspendedReason) var interruptedWork = workInProgress.return;
			else interruptedWork = workInProgress, lastContextDependency = currentlyRenderingFiber$1 = null, resetHooksOnUnwind(interruptedWork), thenableState$1 = null, thenableIndexCounter$1 = 0, interruptedWork = workInProgress;
			for (; null !== interruptedWork;) unwindInterruptedWork(interruptedWork.alternate, interruptedWork), interruptedWork = interruptedWork.return;
			workInProgress = null;
		}
	}
	function prepareFreshStack(root, lanes) {
		var timeoutHandle = root.timeoutHandle;
		-1 !== timeoutHandle && (root.timeoutHandle = -1, cancelTimeout(timeoutHandle));
		timeoutHandle = root.cancelPendingCommit;
		null !== timeoutHandle && (root.cancelPendingCommit = null, timeoutHandle());
		pendingEffectsLanes = 0;
		resetWorkInProgressStack();
		workInProgressRoot = root;
		workInProgress = timeoutHandle = createWorkInProgress(root.current, null);
		workInProgressRootRenderLanes = lanes;
		workInProgressSuspendedReason = 0;
		workInProgressThrownValue = null;
		workInProgressRootDidSkipSuspendedSiblings = !1;
		workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
		workInProgressRootDidAttachPingListener = !1;
		workInProgressSuspendedRetryLanes = workInProgressDeferredLane = workInProgressRootPingedLanes = workInProgressRootInterleavedUpdatedLanes = workInProgressRootSkippedLanes = workInProgressRootExitStatus = 0;
		workInProgressRootRecoverableErrors = workInProgressRootConcurrentErrors = null;
		workInProgressRootDidIncludeRecursiveRenderUpdate = !1;
		entangledRenderLanes = getEntangledLanes(root, lanes);
		finishQueueingConcurrentUpdates();
		return timeoutHandle;
	}
	function handleThrow(root, thrownValue) {
		currentlyRenderingFiber = null;
		ReactSharedInternals.H = ContextOnlyDispatcher;
		thrownValue === SuspenseException || thrownValue === SuspenseActionException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 3) : thrownValue === SuspenseyCommitException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 4) : workInProgressSuspendedReason = thrownValue === SelectiveHydrationException ? 8 : null !== thrownValue && "object" === typeof thrownValue && "function" === typeof thrownValue.then ? 6 : 1;
		workInProgressThrownValue = thrownValue;
		null === workInProgress && (workInProgressRootExitStatus = 1, logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current)));
	}
	function shouldRemainOnPreviousScreen() {
		var handler = suspenseHandlerStackCursor.current;
		return null === handler ? !0 : (workInProgressRootRenderLanes & 4194048) === workInProgressRootRenderLanes ? null === shellBoundary ? !0 : !1 : (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes || 0 !== (workInProgressRootRenderLanes & 536870912) ? handler === shellBoundary : !1;
	}
	function pushDispatcher() {
		var prevDispatcher = ReactSharedInternals.H;
		ReactSharedInternals.H = ContextOnlyDispatcher;
		return null === prevDispatcher ? ContextOnlyDispatcher : prevDispatcher;
	}
	function pushAsyncDispatcher() {
		var prevAsyncDispatcher = ReactSharedInternals.A;
		ReactSharedInternals.A = DefaultAsyncDispatcher;
		return prevAsyncDispatcher;
	}
	function renderDidSuspendDelayIfPossible() {
		workInProgressRootExitStatus = 4;
		workInProgressRootDidSkipSuspendedSiblings || (workInProgressRootRenderLanes & 4194048) !== workInProgressRootRenderLanes && null !== suspenseHandlerStackCursor.current || (workInProgressRootIsPrerendering = !0);
		0 === (workInProgressRootSkippedLanes & 0x7ffffff) && 0 === (workInProgressRootInterleavedUpdatedLanes & 0x7ffffff) || null === workInProgressRoot || markRootSuspended(workInProgressRoot, workInProgressRootRenderLanes, workInProgressDeferredLane, !1);
	}
	function renderRootSync(root, lanes, shouldYieldForPrerendering) {
		var prevExecutionContext = executionContext;
		executionContext |= 2;
		var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
		if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) workInProgressTransitions = null, prepareFreshStack(root, lanes);
		lanes = !1;
		var exitStatus = workInProgressRootExitStatus;
		a: do
			try {
				if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
					var unitOfWork = workInProgress, thrownValue = workInProgressThrownValue;
					switch (workInProgressSuspendedReason) {
						case 8:
							resetWorkInProgressStack();
							exitStatus = 6;
							break a;
						case 3:
						case 2:
						case 9:
						case 6:
							null === suspenseHandlerStackCursor.current && (lanes = !0);
							var reason = workInProgressSuspendedReason;
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
							if (shouldYieldForPrerendering && workInProgressRootIsPrerendering) {
								exitStatus = 0;
								break a;
							}
							break;
						default: reason = workInProgressSuspendedReason, workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
					}
				}
				workLoopSync();
				exitStatus = workInProgressRootExitStatus;
				break;
			} catch (thrownValue$184) {
				handleThrow(root, thrownValue$184);
			}
		while (1);
		lanes && root.shellSuspendCounter++;
		lastContextDependency = currentlyRenderingFiber$1 = null;
		executionContext = prevExecutionContext;
		ReactSharedInternals.H = prevDispatcher;
		ReactSharedInternals.A = prevAsyncDispatcher;
		null === workInProgress && (workInProgressRoot = null, workInProgressRootRenderLanes = 0, finishQueueingConcurrentUpdates());
		return exitStatus;
	}
	function workLoopSync() {
		for (; null !== workInProgress;) performUnitOfWork(workInProgress);
	}
	function renderRootConcurrent(root, lanes) {
		var prevExecutionContext = executionContext;
		executionContext |= 2;
		var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
		workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes ? (workInProgressTransitions = null, workInProgressRootRenderTargetTime = now() + 500, prepareFreshStack(root, lanes)) : workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
		a: do
			try {
				if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
					lanes = workInProgress;
					var thrownValue = workInProgressThrownValue;
					b: switch (workInProgressSuspendedReason) {
						case 1:
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, lanes, thrownValue, 1);
							break;
						case 2:
						case 9:
							if (isThenableResolved(thrownValue)) {
								workInProgressSuspendedReason = 0;
								workInProgressThrownValue = null;
								replaySuspendedUnitOfWork(lanes);
								break;
							}
							lanes = function() {
								2 !== workInProgressSuspendedReason && 9 !== workInProgressSuspendedReason || workInProgressRoot !== root || (workInProgressSuspendedReason = 7);
								ensureRootIsScheduled(root);
							};
							thrownValue.then(lanes, lanes);
							break a;
						case 3:
							workInProgressSuspendedReason = 7;
							break a;
						case 4:
							workInProgressSuspendedReason = 5;
							break a;
						case 7:
							isThenableResolved(thrownValue) ? (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, replaySuspendedUnitOfWork(lanes)) : (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, lanes, thrownValue, 7));
							break;
						case 5:
							var resource = null;
							switch (workInProgress.tag) {
								case 26: resource = workInProgress.memoizedState;
								case 5:
								case 27:
									var hostFiber = workInProgress;
									if (resource ? preloadResource(resource) : hostFiber.stateNode.complete) {
										workInProgressSuspendedReason = 0;
										workInProgressThrownValue = null;
										var sibling = hostFiber.sibling;
										if (null !== sibling) workInProgress = sibling;
										else {
											var returnFiber = hostFiber.return;
											null !== returnFiber ? (workInProgress = returnFiber, completeUnitOfWork(returnFiber)) : workInProgress = null;
										}
										break b;
									}
							}
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, lanes, thrownValue, 5);
							break;
						case 6:
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, lanes, thrownValue, 6);
							break;
						case 8:
							resetWorkInProgressStack();
							workInProgressRootExitStatus = 6;
							break a;
						default: throw Error(formatProdErrorMessage(462));
					}
				}
				workLoopConcurrentByScheduler();
				break;
			} catch (thrownValue$186) {
				handleThrow(root, thrownValue$186);
			}
		while (1);
		lastContextDependency = currentlyRenderingFiber$1 = null;
		ReactSharedInternals.H = prevDispatcher;
		ReactSharedInternals.A = prevAsyncDispatcher;
		executionContext = prevExecutionContext;
		if (null !== workInProgress) return 0;
		workInProgressRoot = null;
		workInProgressRootRenderLanes = 0;
		finishQueueingConcurrentUpdates();
		return workInProgressRootExitStatus;
	}
	function workLoopConcurrentByScheduler() {
		for (; null !== workInProgress && !shouldYield();) performUnitOfWork(workInProgress);
	}
	function performUnitOfWork(unitOfWork) {
		var next = beginWork(unitOfWork.alternate, unitOfWork, entangledRenderLanes);
		unitOfWork.memoizedProps = unitOfWork.pendingProps;
		null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
	}
	function replaySuspendedUnitOfWork(unitOfWork) {
		var next = unitOfWork;
		var current = next.alternate;
		switch (next.tag) {
			case 15:
			case 0:
				next = replayFunctionComponent(current, next, next.pendingProps, next.type, void 0, workInProgressRootRenderLanes);
				break;
			case 11:
				next = replayFunctionComponent(current, next, next.pendingProps, next.type.render, next.ref, workInProgressRootRenderLanes);
				break;
			case 5:
				resetHooksOnUnwind(next);
				var fiber = next;
				fiber === hydrationParentFiber && (isHydrating ? (popToNextHostParent(fiber), 5 === fiber.tag && null != fiber.stateNode && (nextHydratableInstance = fiber.stateNode)) : (popToNextHostParent(fiber), isHydrating = !0));
			default: unwindInterruptedWork(current, next), next = workInProgress = resetWorkInProgress(next, entangledRenderLanes), next = beginWork(current, next, entangledRenderLanes);
		}
		unitOfWork.memoizedProps = unitOfWork.pendingProps;
		null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
	}
	function throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, suspendedReason) {
		lastContextDependency = currentlyRenderingFiber$1 = null;
		resetHooksOnUnwind(unitOfWork);
		thenableState$1 = null;
		thenableIndexCounter$1 = 0;
		var returnFiber = unitOfWork.return;
		try {
			if (throwException(root, returnFiber, unitOfWork, thrownValue, workInProgressRootRenderLanes)) {
				workInProgressRootExitStatus = 1;
				logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
				workInProgress = null;
				return;
			}
		} catch (error) {
			if (null !== returnFiber) throw workInProgress = returnFiber, error;
			workInProgressRootExitStatus = 1;
			logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
			workInProgress = null;
			return;
		}
		if (unitOfWork.flags & 32768) {
			if (isHydrating || 1 === suspendedReason) root = !0;
			else if (workInProgressRootIsPrerendering || 0 !== (workInProgressRootRenderLanes & 536870912)) root = !1;
			else if (workInProgressRootDidSkipSuspendedSiblings = root = !0, 2 === suspendedReason || 9 === suspendedReason || 3 === suspendedReason || 6 === suspendedReason) suspendedReason = suspenseHandlerStackCursor.current, null !== suspendedReason && 13 === suspendedReason.tag && (suspendedReason.flags |= 16384);
			unwindUnitOfWork(unitOfWork, root);
		} else completeUnitOfWork(unitOfWork);
	}
	function completeUnitOfWork(unitOfWork) {
		var completedWork = unitOfWork;
		do {
			if (0 !== (completedWork.flags & 32768)) {
				unwindUnitOfWork(completedWork, workInProgressRootDidSkipSuspendedSiblings);
				return;
			}
			unitOfWork = completedWork.return;
			var next = completeWork(completedWork.alternate, completedWork, entangledRenderLanes);
			if (null !== next) {
				workInProgress = next;
				return;
			}
			completedWork = completedWork.sibling;
			if (null !== completedWork) {
				workInProgress = completedWork;
				return;
			}
			workInProgress = completedWork = unitOfWork;
		} while (null !== completedWork);
		0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 5);
	}
	function unwindUnitOfWork(unitOfWork, skipSiblings) {
		do {
			var next = unwindWork(unitOfWork.alternate, unitOfWork);
			if (null !== next) {
				next.flags &= 32767;
				workInProgress = next;
				return;
			}
			next = unitOfWork.return;
			null !== next && (next.flags |= 32768, next.subtreeFlags = 0, next.deletions = null);
			if (!skipSiblings && (unitOfWork = unitOfWork.sibling, null !== unitOfWork)) {
				workInProgress = unitOfWork;
				return;
			}
			workInProgress = unitOfWork = next;
		} while (null !== unitOfWork);
		workInProgressRootExitStatus = 6;
		workInProgress = null;
	}
	function completeRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedState) {
		root.cancelPendingCommit = null;
		do
			flushPendingEffects();
		while (0 !== pendingEffectsStatus);
		if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
		if (null !== finishedWork) {
			if (finishedWork === root.current) throw Error(formatProdErrorMessage(177));
			root === workInProgressRoot && (workInProgress = workInProgressRoot = null, workInProgressRootRenderLanes = 0);
			pendingFinishedWork = finishedWork;
			pendingEffectsRoot = root;
			pendingEffectsLanes = lanes;
			pendingPassiveTransitions = transitions;
			pendingRecoverableErrors = recoverableErrors;
			commitRoot(root, finishedWork, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, suspendedState);
		}
	}
	function commitRoot(root, finishedWork, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, suspendedState) {
		var remainingLanes = finishedWork.lanes | finishedWork.childLanes;
		pendingEffectsRemainingLanes = remainingLanes;
		remainingLanes |= concurrentlyUpdatedLanes;
		markRootFinished(root, lanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes);
		pendingViewTransitionEvents = null;
		(lanes & 335544064) === lanes ? (pendingTransitionTypes = claimQueuedTransitionTypes(root), spawnedLane = 10262) : (pendingTransitionTypes = null, spawnedLane = 10256);
		0 !== (finishedWork.subtreeFlags & spawnedLane) || 0 !== (finishedWork.flags & spawnedLane) ? (root.callbackNode = null, root.callbackPriority = 0, scheduleCallback$1(NormalPriority$1, function() {
			flushPassiveEffects();
			return null;
		})) : (root.callbackNode = null, root.callbackPriority = 0);
		shouldStartViewTransition = !1;
		spawnedLane = 0 !== (finishedWork.flags & 13878);
		if (0 !== (finishedWork.subtreeFlags & 13878) || spawnedLane) {
			spawnedLane = ReactSharedInternals.T;
			ReactSharedInternals.T = null;
			updatedLanes = ReactDOMSharedInternals.p;
			ReactDOMSharedInternals.p = 2;
			suspendedRetryLanes = executionContext;
			executionContext |= 4;
			try {
				commitBeforeMutationEffects(root, finishedWork, lanes);
			} finally {
				executionContext = suspendedRetryLanes, ReactDOMSharedInternals.p = updatedLanes, ReactSharedInternals.T = spawnedLane;
			}
		}
		pendingEffectsStatus = 1;
		shouldStartViewTransition ? pendingViewTransition = startViewTransition(suspendedState, root.containerInfo, pendingTransitionTypes, flushMutationEffects, flushLayoutEffects, flushAfterMutationEffects, flushSpawnedWork, flushPassiveEffects, reportViewTransitionError, null, null) : (flushMutationEffects(), flushLayoutEffects(), flushSpawnedWork());
	}
	function reportViewTransitionError(error) {
		if (0 !== pendingEffectsStatus) (0, pendingEffectsRoot.onRecoverableError)(error, { componentStack: null });
	}
	function flushAfterMutationEffects() {
		3 === pendingEffectsStatus && (pendingEffectsStatus = 0, commitAfterMutationEffectsOnFiber(pendingFinishedWork, pendingEffectsRoot), pendingEffectsStatus = 4);
	}
	function flushMutationEffects() {
		if (1 === pendingEffectsStatus) {
			pendingEffectsStatus = 0;
			var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, rootMutationHasEffect = 0 !== (finishedWork.flags & 13878);
			if (0 !== (finishedWork.subtreeFlags & 13878) || rootMutationHasEffect) {
				rootMutationHasEffect = ReactSharedInternals.T;
				ReactSharedInternals.T = null;
				var previousPriority = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				var prevExecutionContext = executionContext;
				executionContext |= 4;
				try {
					inUpdateViewTransition = rootViewTransitionAffected = !1;
					commitMutationEffectsOnFiber(finishedWork, root, lanes);
					lanes = selectionInformation;
					var curFocusedElem = getActiveElementDeep(root.containerInfo), priorFocusedElem = lanes.focusedElem, priorSelectionRange = lanes.selectionRange;
					if (curFocusedElem !== priorFocusedElem && priorFocusedElem && priorFocusedElem.ownerDocument && containsNode(priorFocusedElem.ownerDocument.documentElement, priorFocusedElem)) {
						if (null !== priorSelectionRange && hasSelectionCapabilities(priorFocusedElem)) {
							var start = priorSelectionRange.start, end = priorSelectionRange.end;
							void 0 === end && (end = start);
							if ("selectionStart" in priorFocusedElem) priorFocusedElem.selectionStart = start, priorFocusedElem.selectionEnd = Math.min(end, priorFocusedElem.value.length);
							else {
								var doc = priorFocusedElem.ownerDocument || document, win = doc && doc.defaultView || window;
								if (win.getSelection) {
									var selection = win.getSelection(), length = priorFocusedElem.textContent.length, start$jscomp$0 = Math.min(priorSelectionRange.start, length), end$jscomp$0 = void 0 === priorSelectionRange.end ? start$jscomp$0 : Math.min(priorSelectionRange.end, length);
									!selection.extend && start$jscomp$0 > end$jscomp$0 && (curFocusedElem = end$jscomp$0, end$jscomp$0 = start$jscomp$0, start$jscomp$0 = curFocusedElem);
									var startMarker = getNodeForCharacterOffset(priorFocusedElem, start$jscomp$0), endMarker = getNodeForCharacterOffset(priorFocusedElem, end$jscomp$0);
									if (startMarker && endMarker && (1 !== selection.rangeCount || selection.anchorNode !== startMarker.node || selection.anchorOffset !== startMarker.offset || selection.focusNode !== endMarker.node || selection.focusOffset !== endMarker.offset)) {
										var range = doc.createRange();
										range.setStart(startMarker.node, startMarker.offset);
										selection.removeAllRanges();
										start$jscomp$0 > end$jscomp$0 ? (selection.addRange(range), selection.extend(endMarker.node, endMarker.offset)) : (range.setEnd(endMarker.node, endMarker.offset), selection.addRange(range));
									}
								}
							}
						}
						doc = [];
						for (selection = priorFocusedElem; selection = selection.parentNode;) 1 === selection.nodeType && doc.push({
							element: selection,
							left: selection.scrollLeft,
							top: selection.scrollTop
						});
						"function" === typeof priorFocusedElem.focus && priorFocusedElem.focus();
						for (priorFocusedElem = 0; priorFocusedElem < doc.length; priorFocusedElem++) {
							var info = doc[priorFocusedElem];
							info.element.scrollLeft = info.left;
							info.element.scrollTop = info.top;
						}
					}
					_enabled = !!eventsEnabled;
					selectionInformation = eventsEnabled = null;
				} finally {
					executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootMutationHasEffect;
				}
			}
			root.current = finishedWork;
			pendingEffectsStatus = 2;
		}
	}
	function flushLayoutEffects() {
		if (2 === pendingEffectsStatus) {
			pendingEffectsStatus = 0;
			var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootHasLayoutEffect = 0 !== (finishedWork.flags & 8772);
			if (0 !== (finishedWork.subtreeFlags & 8772) || rootHasLayoutEffect) {
				rootHasLayoutEffect = ReactSharedInternals.T;
				ReactSharedInternals.T = null;
				var previousPriority = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				var prevExecutionContext = executionContext;
				executionContext |= 4;
				try {
					commitLayoutEffectOnFiber(root, finishedWork.alternate, finishedWork);
				} finally {
					executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootHasLayoutEffect;
				}
			}
			pendingEffectsStatus = 3;
		}
	}
	function flushSpawnedWork() {
		if (4 === pendingEffectsStatus || 3 === pendingEffectsStatus) {
			pendingEffectsStatus = 0;
			var committedViewTransition = pendingViewTransition;
			pendingViewTransition = null;
			requestPaint();
			var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, recoverableErrors = pendingRecoverableErrors, passiveSubtreeMask = (lanes & 335544064) === lanes ? 10262 : 10256;
			0 !== (finishedWork.subtreeFlags & passiveSubtreeMask) || 0 !== (finishedWork.flags & passiveSubtreeMask) ? pendingEffectsStatus = 5 : (pendingEffectsStatus = 0, pendingFinishedWork = pendingEffectsRoot = null, releaseRootPooledCache(root, root.pendingLanes));
			passiveSubtreeMask = root.pendingLanes;
			0 === passiveSubtreeMask && (legacyErrorBoundariesThatAlreadyFailed = null);
			lanesToEventPriority(lanes);
			finishedWork = finishedWork.stateNode;
			if (injectedHook && "function" === typeof injectedHook.onCommitFiberRoot) try {
				injectedHook.onCommitFiberRoot(rendererID, finishedWork, void 0, 128 === (finishedWork.current.flags & 128));
			} catch (err) {}
			if (null !== recoverableErrors) {
				finishedWork = ReactSharedInternals.T;
				passiveSubtreeMask = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				ReactSharedInternals.T = null;
				try {
					for (var onRecoverableError = root.onRecoverableError, i = 0; i < recoverableErrors.length; i++) {
						var recoverableError = recoverableErrors[i];
						onRecoverableError(recoverableError.value, { componentStack: recoverableError.stack });
					}
				} finally {
					ReactSharedInternals.T = finishedWork, ReactDOMSharedInternals.p = passiveSubtreeMask;
				}
			}
			recoverableErrors = pendingViewTransitionEvents;
			onRecoverableError = pendingTransitionTypes;
			pendingTransitionTypes = null;
			if (null !== recoverableErrors && (pendingViewTransitionEvents = null, null === onRecoverableError && (onRecoverableError = []), null !== committedViewTransition)) for (recoverableError = 0; recoverableError < recoverableErrors.length; recoverableError++) finishedWork = (0, recoverableErrors[recoverableError])(onRecoverableError), void 0 !== finishedWork && committedViewTransition.finished.finally(finishedWork);
			0 !== (pendingEffectsLanes & 3) && flushPendingEffects();
			ensureRootIsScheduled(root);
			passiveSubtreeMask = root.pendingLanes;
			0 !== (lanes & 261930) && 0 !== (passiveSubtreeMask & 42) ? root === rootWithNestedUpdates ? nestedUpdateCount++ : (nestedUpdateCount = 0, rootWithNestedUpdates = root) : (nestedUpdateCount = 0, rootWithNestedUpdates = null);
			flushSyncWorkAcrossRoots_impl(0, !1);
		}
	}
	function releaseRootPooledCache(root, remainingLanes) {
		0 === (root.pooledCacheLanes &= remainingLanes) && (remainingLanes = root.pooledCache, null != remainingLanes && (root.pooledCache = null, releaseCache(remainingLanes)));
	}
	function flushPendingEffects() {
		null !== pendingViewTransition && (pendingViewTransition.skipTransition(), pendingViewTransition = null);
		flushMutationEffects();
		flushLayoutEffects();
		flushSpawnedWork();
		return flushPassiveEffects();
	}
	function flushPassiveEffects() {
		if (5 !== pendingEffectsStatus) return !1;
		var root = pendingEffectsRoot, remainingLanes = pendingEffectsRemainingLanes;
		pendingEffectsRemainingLanes = 0;
		var renderPriority = lanesToEventPriority(pendingEffectsLanes), prevTransition = ReactSharedInternals.T, previousPriority = ReactDOMSharedInternals.p;
		try {
			ReactDOMSharedInternals.p = 32 > renderPriority ? 32 : renderPriority;
			ReactSharedInternals.T = null;
			renderPriority = pendingPassiveTransitions;
			pendingPassiveTransitions = null;
			var root$jscomp$0 = pendingEffectsRoot, lanes = pendingEffectsLanes;
			pendingEffectsStatus = 0;
			pendingFinishedWork = pendingEffectsRoot = null;
			pendingEffectsLanes = 0;
			if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(331));
			var prevExecutionContext = executionContext;
			executionContext |= 4;
			commitPassiveUnmountOnFiber(root$jscomp$0.current);
			commitPassiveMountOnFiber(root$jscomp$0, root$jscomp$0.current, lanes, renderPriority);
			executionContext = prevExecutionContext;
			flushSyncWorkAcrossRoots_impl(0, !1);
			if (injectedHook && "function" === typeof injectedHook.onPostCommitFiberRoot) try {
				injectedHook.onPostCommitFiberRoot(rendererID, root$jscomp$0);
			} catch (err) {}
			return !0;
		} finally {
			ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition, releaseRootPooledCache(root, remainingLanes);
		}
	}
	function captureCommitPhaseErrorOnRoot(rootFiber, sourceFiber, error) {
		sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
		sourceFiber = createRootErrorUpdate(rootFiber.stateNode, sourceFiber, 2);
		rootFiber = enqueueUpdate(rootFiber, sourceFiber, 2);
		null !== rootFiber && (markRootUpdated$1(rootFiber, 2), ensureRootIsScheduled(rootFiber));
	}
	function captureCommitPhaseError(sourceFiber, nearestMountedAncestor, error) {
		if (3 === sourceFiber.tag) captureCommitPhaseErrorOnRoot(sourceFiber, sourceFiber, error);
		else for (; null !== nearestMountedAncestor;) {
			if (3 === nearestMountedAncestor.tag) {
				captureCommitPhaseErrorOnRoot(nearestMountedAncestor, sourceFiber, error);
				break;
			} else if (1 === nearestMountedAncestor.tag) {
				var instance = nearestMountedAncestor.stateNode;
				if ("function" === typeof nearestMountedAncestor.type.getDerivedStateFromError || "function" === typeof instance.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(instance))) {
					sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
					error = createClassErrorUpdate(2);
					instance = enqueueUpdate(nearestMountedAncestor, error, 2);
					null !== instance && (initializeClassErrorUpdate(error, instance, nearestMountedAncestor, sourceFiber), markRootUpdated$1(instance, 2), ensureRootIsScheduled(instance));
					break;
				}
			}
			nearestMountedAncestor = nearestMountedAncestor.return;
		}
	}
	function attachPingListener(root, wakeable, lanes) {
		var pingCache = root.pingCache;
		if (null === pingCache) {
			pingCache = root.pingCache = new PossiblyWeakMap();
			var threadIDs = /* @__PURE__ */ new Set();
			pingCache.set(wakeable, threadIDs);
		} else threadIDs = pingCache.get(wakeable), void 0 === threadIDs && (threadIDs = /* @__PURE__ */ new Set(), pingCache.set(wakeable, threadIDs));
		threadIDs.has(lanes) || (workInProgressRootDidAttachPingListener = !0, threadIDs.add(lanes), root = pingSuspendedRoot.bind(null, root, wakeable, lanes), wakeable.then(root, root));
	}
	function pingSuspendedRoot(root, wakeable, pingedLanes) {
		var pingCache = root.pingCache;
		null !== pingCache && pingCache.delete(wakeable);
		root.pingedLanes |= root.suspendedLanes & pingedLanes;
		root.warmLanes &= ~pingedLanes;
		workInProgressRoot === root && (workInProgressRootRenderLanes & pingedLanes) === pingedLanes && (4 === workInProgressRootExitStatus || 3 === workInProgressRootExitStatus && (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes && 300 > now() - globalMostRecentFallbackTime ? 0 === (executionContext & 2) ? prepareFreshStack(root, 0) : workInProgressRootPingedLanes |= pingedLanes : workInProgressRootPingedLanes |= pingedLanes, workInProgressSuspendedRetryLanes === workInProgressRootRenderLanes && (workInProgressSuspendedRetryLanes = 0));
		ensureRootIsScheduled(root);
	}
	function retryTimedOutBoundary(boundaryFiber, retryLane) {
		0 === retryLane && (retryLane = claimNextRetryLane());
		boundaryFiber = enqueueConcurrentRenderForLane(boundaryFiber, retryLane);
		null !== boundaryFiber && (markRootUpdated$1(boundaryFiber, retryLane), ensureRootIsScheduled(boundaryFiber));
	}
	function retryDehydratedSuspenseBoundary(boundaryFiber) {
		var suspenseState = boundaryFiber.memoizedState, retryLane = 0;
		null !== suspenseState && (retryLane = suspenseState.retryLane);
		retryTimedOutBoundary(boundaryFiber, retryLane);
	}
	function resolveRetryWakeable(boundaryFiber, wakeable) {
		var retryLane = 0;
		switch (boundaryFiber.tag) {
			case 31:
			case 13:
				var retryCache = boundaryFiber.stateNode;
				var suspenseState = boundaryFiber.memoizedState;
				null !== suspenseState && (retryLane = suspenseState.retryLane);
				break;
			case 19:
				retryCache = boundaryFiber.stateNode;
				break;
			case 22:
				retryCache = boundaryFiber.stateNode._retryCache;
				break;
			default: throw Error(formatProdErrorMessage(314));
		}
		null !== retryCache && retryCache.delete(wakeable);
		retryTimedOutBoundary(boundaryFiber, retryLane);
	}
	function scheduleCallback$1(priorityLevel, callback) {
		return scheduleCallback$3(priorityLevel, callback);
	}
	var firstScheduledRoot = null;
	var lastScheduledRoot = null;
	var didScheduleMicrotask = !1;
	var mightHavePendingSyncWork = !1;
	var isFlushingWork = !1;
	var currentEventTransitionLane = 0;
	function ensureRootIsScheduled(root) {
		root !== lastScheduledRoot && null === root.next && (null === lastScheduledRoot ? firstScheduledRoot = lastScheduledRoot = root : lastScheduledRoot = lastScheduledRoot.next = root);
		mightHavePendingSyncWork = !0;
		didScheduleMicrotask || (didScheduleMicrotask = !0, scheduleImmediateRootScheduleTask());
	}
	function flushSyncWorkAcrossRoots_impl(syncTransitionLanes, onlyLegacy) {
		if (!isFlushingWork && mightHavePendingSyncWork) {
			isFlushingWork = !0;
			do {
				var didPerformSomeWork = !1;
				for (var root$190 = firstScheduledRoot; null !== root$190;) {
					if (!onlyLegacy) if (0 !== syncTransitionLanes) {
						var pendingLanes = root$190.pendingLanes;
						if (0 === pendingLanes) var JSCompiler_inline_result = 0;
						else {
							var suspendedLanes = root$190.suspendedLanes, pingedLanes = root$190.pingedLanes;
							JSCompiler_inline_result = (1 << 31 - clz32(42 | syncTransitionLanes) + 1) - 1;
							JSCompiler_inline_result &= pendingLanes & ~(suspendedLanes & ~pingedLanes);
							JSCompiler_inline_result = JSCompiler_inline_result & 0xc000095 ? JSCompiler_inline_result & 0xc000095 | 1 : JSCompiler_inline_result ? JSCompiler_inline_result | 2 : 0;
						}
						0 !== JSCompiler_inline_result && (didPerformSomeWork = !0, performSyncWorkOnRoot(root$190, JSCompiler_inline_result));
					} else JSCompiler_inline_result = workInProgressRootRenderLanes, JSCompiler_inline_result = getNextLanes(root$190, root$190 === workInProgressRoot ? JSCompiler_inline_result : 0, null !== root$190.cancelPendingCommit || -1 !== root$190.timeoutHandle), 0 === (JSCompiler_inline_result & 3) || checkIfRootIsPrerendering(root$190, JSCompiler_inline_result) || (didPerformSomeWork = !0, performSyncWorkOnRoot(root$190, JSCompiler_inline_result));
					root$190 = root$190.next;
				}
			} while (didPerformSomeWork);
			isFlushingWork = !1;
		}
	}
	function processRootScheduleInImmediateTask() {
		processRootScheduleInMicrotask();
	}
	function processRootScheduleInMicrotask() {
		mightHavePendingSyncWork = didScheduleMicrotask = !1;
		var syncTransitionLanes = 0;
		0 !== currentEventTransitionLane && shouldAttemptEagerTransition() && (syncTransitionLanes = currentEventTransitionLane);
		for (var currentTime = now(), prev = null, root = firstScheduledRoot; null !== root;) {
			var next = root.next, nextLanes = scheduleTaskForRootDuringMicrotask(root, currentTime);
			if (0 === nextLanes) root.next = null, null === prev ? firstScheduledRoot = next : prev.next = next, null === next && (lastScheduledRoot = prev);
			else if (prev = root, 0 !== syncTransitionLanes || 0 !== (nextLanes & 3)) mightHavePendingSyncWork = !0;
			root = next;
		}
		0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus || flushSyncWorkAcrossRoots_impl(syncTransitionLanes, !1);
		0 !== currentEventTransitionLane && (currentEventTransitionLane = 0);
	}
	function scheduleTaskForRootDuringMicrotask(root, currentTime) {
		for (var suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes, expirationTimes = root.expirationTimes, lanes = root.pendingLanes & -62914561; 0 < lanes;) {
			var index$5 = 31 - clz32(lanes), lane = 1 << index$5, expirationTime = expirationTimes[index$5];
			if (-1 === expirationTime) {
				if (0 === (lane & suspendedLanes) || 0 !== (lane & pingedLanes)) expirationTimes[index$5] = computeExpirationTime(lane, currentTime);
			} else expirationTime <= currentTime && (root.expiredLanes |= lane);
			lanes &= ~lane;
		}
		currentTime = workInProgressRoot;
		suspendedLanes = workInProgressRootRenderLanes;
		suspendedLanes = getNextLanes(root, root === currentTime ? suspendedLanes : 0, null !== root.cancelPendingCommit || -1 !== root.timeoutHandle);
		pingedLanes = root.callbackNode;
		if (0 === suspendedLanes || root === currentTime && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root.cancelPendingCommit) return null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes), root.callbackNode = null, root.callbackPriority = 0;
		if (0 === (suspendedLanes & 3) || checkIfRootIsPrerendering(root, suspendedLanes)) {
			currentTime = suspendedLanes & -suspendedLanes;
			if (currentTime === root.callbackPriority) return currentTime;
			null !== pingedLanes && cancelCallback$1(pingedLanes);
			switch (lanesToEventPriority(suspendedLanes)) {
				case 2:
				case 8:
					suspendedLanes = UserBlockingPriority;
					break;
				case 32:
					suspendedLanes = NormalPriority$1;
					break;
				case 268435456:
					suspendedLanes = IdlePriority;
					break;
				default: suspendedLanes = NormalPriority$1;
			}
			pingedLanes = performWorkOnRootViaSchedulerTask.bind(null, root);
			suspendedLanes = scheduleCallback$3(suspendedLanes, pingedLanes);
			root.callbackPriority = currentTime;
			root.callbackNode = suspendedLanes;
			return currentTime;
		}
		null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes);
		root.callbackPriority = 2;
		root.callbackNode = null;
		return 2;
	}
	function performWorkOnRootViaSchedulerTask(root, didTimeout) {
		if (0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus) return root.callbackNode = null, root.callbackPriority = 0, null;
		var originalCallbackNode = root.callbackNode;
		if (flushPendingEffects() && root.callbackNode !== originalCallbackNode) return null;
		var workInProgressRootRenderLanes$jscomp$0 = workInProgressRootRenderLanes;
		workInProgressRootRenderLanes$jscomp$0 = getNextLanes(root, root === workInProgressRoot ? workInProgressRootRenderLanes$jscomp$0 : 0, null !== root.cancelPendingCommit || -1 !== root.timeoutHandle);
		if (0 === workInProgressRootRenderLanes$jscomp$0) return null;
		performWorkOnRoot(root, workInProgressRootRenderLanes$jscomp$0, didTimeout);
		scheduleTaskForRootDuringMicrotask(root, now());
		return null != root.callbackNode && root.callbackNode === originalCallbackNode ? performWorkOnRootViaSchedulerTask.bind(null, root) : null;
	}
	function performSyncWorkOnRoot(root, lanes) {
		if (flushPendingEffects()) return null;
		performWorkOnRoot(root, lanes, !0);
	}
	function scheduleImmediateRootScheduleTask() {
		scheduleMicrotask(function() {
			0 !== (executionContext & 6) ? scheduleCallback$3(ImmediatePriority, processRootScheduleInImmediateTask) : processRootScheduleInMicrotask();
		});
	}
	function requestTransitionLane() {
		if (0 === currentEventTransitionLane) {
			var actionScopeLane = currentEntangledLane;
			0 === actionScopeLane && (actionScopeLane = nextTransitionUpdateLane, nextTransitionUpdateLane <<= 1, 0 === (nextTransitionUpdateLane & 261888) && (nextTransitionUpdateLane = 256));
			currentEventTransitionLane = actionScopeLane;
		}
		return currentEventTransitionLane;
	}
	function coerceFormActionProp(actionProp) {
		return null == actionProp || "symbol" === typeof actionProp || "boolean" === typeof actionProp ? null : "function" === typeof actionProp ? actionProp : sanitizeURL(actionProp);
	}
	function extractEvents$1(dispatchQueue, domEventName, maybeTargetInst, nativeEvent, nativeEventTarget) {
		if ("submit" === domEventName && maybeTargetInst && maybeTargetInst.stateNode === nativeEventTarget) {
			var action = coerceFormActionProp((nativeEventTarget[internalPropsKey] || null).action), submitter = nativeEvent.submitter;
			submitter && (domEventName = (domEventName = submitter[internalPropsKey] || null) ? coerceFormActionProp(domEventName.formAction) : submitter.getAttribute("formAction"), null !== domEventName && (action = domEventName, submitter = null));
			var event = new SyntheticEvent("action", "action", null, nativeEvent, nativeEventTarget);
			dispatchQueue.push({
				event,
				listeners: [{
					instance: null,
					listener: function() {
						if (nativeEvent.defaultPrevented) {
							if (0 !== currentEventTransitionLane) {
								var formData = new FormData(nativeEventTarget, submitter);
								startHostTransition(maybeTargetInst, {
									pending: !0,
									data: formData,
									method: nativeEventTarget.method,
									action
								}, null, formData);
							}
						} else "function" === typeof action && (event.preventDefault(), formData = new FormData(nativeEventTarget, submitter), startHostTransition(maybeTargetInst, {
							pending: !0,
							data: formData,
							method: nativeEventTarget.method,
							action
						}, action, formData));
					},
					currentTarget: nativeEventTarget
				}]
			});
		}
	}
	for (var i$jscomp$inline_1667 = 0; i$jscomp$inline_1667 < simpleEventPluginEvents.length; i$jscomp$inline_1667++) {
		var eventName$jscomp$inline_1668 = simpleEventPluginEvents[i$jscomp$inline_1667];
		registerSimpleEvent(eventName$jscomp$inline_1668.toLowerCase(), "on" + (eventName$jscomp$inline_1668[0].toUpperCase() + eventName$jscomp$inline_1668.slice(1)));
	}
	registerSimpleEvent(ANIMATION_END, "onAnimationEnd");
	registerSimpleEvent(ANIMATION_ITERATION, "onAnimationIteration");
	registerSimpleEvent(ANIMATION_START, "onAnimationStart");
	registerSimpleEvent("dblclick", "onDoubleClick");
	registerSimpleEvent("focusin", "onFocus");
	registerSimpleEvent("focusout", "onBlur");
	registerSimpleEvent(TRANSITION_RUN, "onTransitionRun");
	registerSimpleEvent(TRANSITION_START, "onTransitionStart");
	registerSimpleEvent(TRANSITION_CANCEL, "onTransitionCancel");
	registerSimpleEvent(TRANSITION_END, "onTransitionEnd");
	registerDirectEvent("onMouseEnter", ["mouseout", "mouseover"]);
	registerDirectEvent("onMouseLeave", ["mouseout", "mouseover"]);
	registerDirectEvent("onPointerEnter", ["pointerout", "pointerover"]);
	registerDirectEvent("onPointerLeave", ["pointerout", "pointerover"]);
	registerTwoPhaseEvent("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" "));
	registerTwoPhaseEvent("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));
	registerTwoPhaseEvent("onBeforeInput", [
		"compositionend",
		"keypress",
		"textInput",
		"paste"
	]);
	registerTwoPhaseEvent("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" "));
	registerTwoPhaseEvent("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" "));
	registerTwoPhaseEvent("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
	var mediaEventTypes = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" ");
	var nonDelegatedEvents = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(mediaEventTypes));
	function processDispatchQueue(dispatchQueue, eventSystemFlags) {
		eventSystemFlags = 0 !== (eventSystemFlags & 4);
		for (var i = 0; i < dispatchQueue.length; i++) {
			var _dispatchQueue$i = dispatchQueue[i], event = _dispatchQueue$i.event;
			_dispatchQueue$i = _dispatchQueue$i.listeners;
			a: {
				var previousInstance = void 0;
				if (eventSystemFlags) for (var i$jscomp$0 = _dispatchQueue$i.length - 1; 0 <= i$jscomp$0; i$jscomp$0--) {
					var _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0], instance = _dispatchListeners$i.instance, currentTarget = _dispatchListeners$i.currentTarget;
					_dispatchListeners$i = _dispatchListeners$i.listener;
					if (instance !== previousInstance && event.isPropagationStopped()) break a;
					previousInstance = _dispatchListeners$i;
					event.currentTarget = currentTarget;
					try {
						previousInstance(event);
					} catch (error) {
						reportGlobalError(error);
					}
					event.currentTarget = null;
					previousInstance = instance;
				}
				else for (i$jscomp$0 = 0; i$jscomp$0 < _dispatchQueue$i.length; i$jscomp$0++) {
					_dispatchListeners$i = _dispatchQueue$i[i$jscomp$0];
					instance = _dispatchListeners$i.instance;
					currentTarget = _dispatchListeners$i.currentTarget;
					_dispatchListeners$i = _dispatchListeners$i.listener;
					if (instance !== previousInstance && event.isPropagationStopped()) break a;
					previousInstance = _dispatchListeners$i;
					event.currentTarget = currentTarget;
					try {
						previousInstance(event);
					} catch (error) {
						reportGlobalError(error);
					}
					event.currentTarget = null;
					previousInstance = instance;
				}
			}
		}
	}
	function listenToNonDelegatedEvent(domEventName, targetElement) {
		var JSCompiler_inline_result = targetElement[internalEventHandlersKey];
		void 0 === JSCompiler_inline_result && (JSCompiler_inline_result = targetElement[internalEventHandlersKey] = /* @__PURE__ */ new Set());
		var listenerSetKey = domEventName + "__bubble";
		JSCompiler_inline_result.has(listenerSetKey) || (addTrappedEventListener(targetElement, domEventName, 2, !1), JSCompiler_inline_result.add(listenerSetKey));
	}
	function listenToNativeEvent(domEventName, isCapturePhaseListener, target) {
		var eventSystemFlags = 0;
		isCapturePhaseListener && (eventSystemFlags |= 4);
		addTrappedEventListener(target, domEventName, eventSystemFlags, isCapturePhaseListener);
	}
	var listeningMarker = "_reactListening" + Math.random().toString(36).slice(2);
	function listenToAllSupportedEvents(rootContainerElement) {
		if (!rootContainerElement[listeningMarker]) {
			rootContainerElement[listeningMarker] = !0;
			allNativeEvents.forEach(function(domEventName) {
				"selectionchange" !== domEventName && (nonDelegatedEvents.has(domEventName) || listenToNativeEvent(domEventName, !1, rootContainerElement), listenToNativeEvent(domEventName, !0, rootContainerElement));
			});
			var ownerDocument = 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
			null === ownerDocument || ownerDocument[listeningMarker] || (ownerDocument[listeningMarker] = !0, listenToNativeEvent("selectionchange", !1, ownerDocument));
		}
	}
	function addTrappedEventListener(targetContainer, domEventName, eventSystemFlags, isCapturePhaseListener) {
		switch (getEventPriority(domEventName)) {
			case 2:
				var listenerWrapper = dispatchDiscreteEvent;
				break;
			case 8:
				listenerWrapper = dispatchContinuousEvent;
				break;
			default: listenerWrapper = dispatchEvent;
		}
		eventSystemFlags = listenerWrapper.bind(null, domEventName, eventSystemFlags, targetContainer);
		listenerWrapper = void 0;
		!passiveBrowserEventsSupported || "touchstart" !== domEventName && "touchmove" !== domEventName && "wheel" !== domEventName || (listenerWrapper = !0);
		isCapturePhaseListener ? void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
			capture: !0,
			passive: listenerWrapper
		}) : targetContainer.addEventListener(domEventName, eventSystemFlags, !0) : void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, { passive: listenerWrapper }) : targetContainer.addEventListener(domEventName, eventSystemFlags, !1);
	}
	function dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, targetInst$jscomp$0, targetContainer) {
		var ancestorInst = targetInst$jscomp$0;
		if (0 === (eventSystemFlags & 1) && 0 === (eventSystemFlags & 2) && null !== targetInst$jscomp$0) a: for (;;) {
			if (null === targetInst$jscomp$0) return;
			var nodeTag = targetInst$jscomp$0.tag;
			if (3 === nodeTag || 4 === nodeTag) {
				var container = targetInst$jscomp$0.stateNode.containerInfo;
				if (container === targetContainer) break;
				if (4 === nodeTag) for (nodeTag = targetInst$jscomp$0.return; null !== nodeTag;) {
					var grandTag = nodeTag.tag;
					if ((3 === grandTag || 4 === grandTag) && nodeTag.stateNode.containerInfo === targetContainer) return;
					nodeTag = nodeTag.return;
				}
				for (; null !== container;) {
					nodeTag = getClosestInstanceFromNode(container);
					if (null === nodeTag) return;
					grandTag = nodeTag.tag;
					if (5 === grandTag || 6 === grandTag || 26 === grandTag || 27 === grandTag) {
						targetInst$jscomp$0 = ancestorInst = nodeTag;
						continue a;
					}
					container = container.parentNode;
				}
			}
			targetInst$jscomp$0 = targetInst$jscomp$0.return;
		}
		batchedUpdates$1(function() {
			var targetInst = ancestorInst, nativeEventTarget = getEventTarget(nativeEvent), dispatchQueue = [];
			a: {
				var reactName = topLevelEventsToReactNames.get(domEventName);
				if (void 0 !== reactName) {
					var SyntheticEventCtor = SyntheticEvent, reactEventType = domEventName;
					switch (domEventName) {
						case "keypress": if (0 === getEventCharCode(nativeEvent)) break a;
						case "keydown":
						case "keyup":
							SyntheticEventCtor = SyntheticKeyboardEvent;
							break;
						case "focusin":
							reactEventType = "focus";
							SyntheticEventCtor = SyntheticFocusEvent;
							break;
						case "focusout":
							reactEventType = "blur";
							SyntheticEventCtor = SyntheticFocusEvent;
							break;
						case "beforeblur":
						case "afterblur":
							SyntheticEventCtor = SyntheticFocusEvent;
							break;
						case "click": if (2 === nativeEvent.button) break a;
						case "auxclick":
						case "dblclick":
						case "mousedown":
						case "mousemove":
						case "mouseup":
						case "mouseout":
						case "mouseover":
						case "contextmenu":
							SyntheticEventCtor = SyntheticMouseEvent;
							break;
						case "drag":
						case "dragend":
						case "dragenter":
						case "dragexit":
						case "dragleave":
						case "dragover":
						case "dragstart":
						case "drop":
							SyntheticEventCtor = SyntheticDragEvent;
							break;
						case "touchcancel":
						case "touchend":
						case "touchmove":
						case "touchstart":
							SyntheticEventCtor = SyntheticTouchEvent;
							break;
						case ANIMATION_END:
						case ANIMATION_ITERATION:
						case ANIMATION_START:
							SyntheticEventCtor = SyntheticAnimationEvent;
							break;
						case TRANSITION_END:
							SyntheticEventCtor = SyntheticTransitionEvent;
							break;
						case "scroll":
						case "scrollend":
							SyntheticEventCtor = SyntheticUIEvent;
							break;
						case "wheel":
							SyntheticEventCtor = SyntheticWheelEvent;
							break;
						case "copy":
						case "cut":
						case "paste":
							SyntheticEventCtor = SyntheticClipboardEvent;
							break;
						case "gotpointercapture":
						case "lostpointercapture":
						case "pointercancel":
						case "pointerdown":
						case "pointermove":
						case "pointerout":
						case "pointerover":
						case "pointerup":
							SyntheticEventCtor = SyntheticPointerEvent;
							break;
						case "submit":
							SyntheticEventCtor = SyntheticSubmitEvent;
							break;
						case "toggle":
						case "beforetoggle": SyntheticEventCtor = SyntheticToggleEvent;
					}
					var inCapturePhase = 0 !== (eventSystemFlags & 4), accumulateTargetOnly = !inCapturePhase && ("scroll" === domEventName || "scrollend" === domEventName), reactEventName = inCapturePhase ? null !== reactName ? reactName + "Capture" : null : reactName;
					inCapturePhase = [];
					for (var instance = targetInst, lastHostComponent; null !== instance;) {
						var _instance = instance;
						lastHostComponent = _instance.stateNode;
						_instance = _instance.tag;
						5 !== _instance && 26 !== _instance && 27 !== _instance || null === lastHostComponent || null === reactEventName || (_instance = getListener(instance, reactEventName), null != _instance && inCapturePhase.push(createDispatchListener(instance, _instance, lastHostComponent)));
						if (accumulateTargetOnly) break;
						instance = instance.return;
					}
					0 < inCapturePhase.length && (reactName = new SyntheticEventCtor(reactName, reactEventType, null, nativeEvent, nativeEventTarget), dispatchQueue.push({
						event: reactName,
						listeners: inCapturePhase
					}));
				}
			}
			if (0 === (eventSystemFlags & 7)) {
				a: {
					SyntheticEventCtor = "mouseover" === domEventName || "pointerover" === domEventName;
					reactName = "mouseout" === domEventName || "pointerout" === domEventName;
					if (SyntheticEventCtor && nativeEvent !== currentReplayingEvent && (reactEventType = nativeEvent.relatedTarget || nativeEvent.fromElement) && (getClosestInstanceFromNode(reactEventType) || reactEventType[internalContainerInstanceKey])) break a;
					if (reactName || SyntheticEventCtor) {
						reactEventType = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget : (SyntheticEventCtor = nativeEventTarget.ownerDocument) ? SyntheticEventCtor.defaultView || SyntheticEventCtor.parentWindow : window;
						if (reactName) {
							if (SyntheticEventCtor = nativeEvent.relatedTarget || nativeEvent.toElement, reactName = targetInst, SyntheticEventCtor = SyntheticEventCtor ? getClosestInstanceFromNode(SyntheticEventCtor) : null, null !== SyntheticEventCtor && (accumulateTargetOnly = getNearestMountedFiber(SyntheticEventCtor), inCapturePhase = SyntheticEventCtor.tag, SyntheticEventCtor !== accumulateTargetOnly || 5 !== inCapturePhase && 27 !== inCapturePhase && 6 !== inCapturePhase)) SyntheticEventCtor = null;
						} else reactName = null, SyntheticEventCtor = targetInst;
						if (reactName !== SyntheticEventCtor) {
							inCapturePhase = SyntheticMouseEvent;
							_instance = "onMouseLeave";
							reactEventName = "onMouseEnter";
							instance = "mouse";
							if ("pointerout" === domEventName || "pointerover" === domEventName) inCapturePhase = SyntheticPointerEvent, _instance = "onPointerLeave", reactEventName = "onPointerEnter", instance = "pointer";
							accumulateTargetOnly = null == reactName ? reactEventType : getNodeFromInstance(reactName);
							lastHostComponent = null == SyntheticEventCtor ? reactEventType : getNodeFromInstance(SyntheticEventCtor);
							reactEventType = new inCapturePhase(_instance, instance + "leave", reactName, nativeEvent, nativeEventTarget);
							reactEventType.target = accumulateTargetOnly;
							reactEventType.relatedTarget = lastHostComponent;
							_instance = null;
							getClosestInstanceFromNode(nativeEventTarget) === targetInst && (inCapturePhase = new inCapturePhase(reactEventName, instance + "enter", SyntheticEventCtor, nativeEvent, nativeEventTarget), inCapturePhase.target = lastHostComponent, inCapturePhase.relatedTarget = accumulateTargetOnly, _instance = inCapturePhase);
							accumulateTargetOnly = _instance;
							inCapturePhase = reactName && SyntheticEventCtor ? getLowestCommonAncestor(reactName, SyntheticEventCtor, getParent) : null;
							null !== reactName && accumulateEnterLeaveListenersForEvent(dispatchQueue, reactEventType, reactName, inCapturePhase, !1);
							null !== SyntheticEventCtor && null !== accumulateTargetOnly && accumulateEnterLeaveListenersForEvent(dispatchQueue, accumulateTargetOnly, SyntheticEventCtor, inCapturePhase, !0);
						}
					}
				}
				a: {
					reactName = targetInst ? getNodeFromInstance(targetInst) : window;
					SyntheticEventCtor = reactName.nodeName && reactName.nodeName.toLowerCase();
					if ("select" === SyntheticEventCtor || "input" === SyntheticEventCtor && "file" === reactName.type) var getTargetInstFunc = getTargetInstForChangeEvent;
					else if (isTextInputElement(reactName)) if (isInputEventSupported) getTargetInstFunc = getTargetInstForInputOrChangeEvent;
					else {
						getTargetInstFunc = getTargetInstForInputEventPolyfill;
						var handleEventFunc = handleEventsForInputEventPolyfill;
					}
					else SyntheticEventCtor = reactName.nodeName, !SyntheticEventCtor || "input" !== SyntheticEventCtor.toLowerCase() || "checkbox" !== reactName.type && "radio" !== reactName.type ? targetInst && isCustomElement(targetInst.elementType) && (getTargetInstFunc = getTargetInstForChangeEvent) : getTargetInstFunc = getTargetInstForClickEvent;
					if (getTargetInstFunc && (getTargetInstFunc = getTargetInstFunc(domEventName, targetInst))) {
						createAndAccumulateChangeEvent(dispatchQueue, getTargetInstFunc, nativeEvent, nativeEventTarget);
						break a;
					}
					handleEventFunc && handleEventFunc(domEventName, reactName, targetInst);
				}
				handleEventFunc = targetInst ? getNodeFromInstance(targetInst) : window;
				switch (domEventName) {
					case "focusin":
						if (isTextInputElement(handleEventFunc) || "true" === handleEventFunc.contentEditable) activeElement = handleEventFunc, activeElementInst = targetInst, lastSelection = null;
						break;
					case "focusout":
						lastSelection = activeElementInst = activeElement = null;
						break;
					case "mousedown":
						mouseDown = !0;
						break;
					case "contextmenu":
					case "mouseup":
					case "dragend":
						mouseDown = !1;
						constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
						break;
					case "selectionchange": if (skipSelectionChangeEvent) break;
					case "keydown":
					case "keyup": constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
				}
				var fallbackData;
				if (canUseCompositionEvent) b: {
					switch (domEventName) {
						case "compositionstart":
							var eventType = "onCompositionStart";
							break b;
						case "compositionend":
							eventType = "onCompositionEnd";
							break b;
						case "compositionupdate":
							eventType = "onCompositionUpdate";
							break b;
					}
					eventType = void 0;
				}
				else isComposing ? isFallbackCompositionEnd(domEventName, nativeEvent) && (eventType = "onCompositionEnd") : "keydown" === domEventName && 229 === nativeEvent.keyCode && (eventType = "onCompositionStart");
				eventType && (useFallbackCompositionData && "ko" !== nativeEvent.locale && (isComposing || "onCompositionStart" !== eventType ? "onCompositionEnd" === eventType && isComposing && (fallbackData = getData()) : (root = nativeEventTarget, startText = "value" in root ? root.value : root.textContent, isComposing = !0)), handleEventFunc = accumulateTwoPhaseListeners(targetInst, eventType), 0 < handleEventFunc.length && (eventType = new SyntheticCompositionEvent(eventType, domEventName, null, nativeEvent, nativeEventTarget), dispatchQueue.push({
					event: eventType,
					listeners: handleEventFunc
				}), fallbackData ? eventType.data = fallbackData : (fallbackData = getDataFromCustomEvent(nativeEvent), null !== fallbackData && (eventType.data = fallbackData))));
				if (fallbackData = canUseTextInputEvent ? getNativeBeforeInputChars(domEventName, nativeEvent) : getFallbackBeforeInputChars(domEventName, nativeEvent)) eventType = accumulateTwoPhaseListeners(targetInst, "onBeforeInput"), 0 < eventType.length && (handleEventFunc = new SyntheticCompositionEvent("onBeforeInput", "beforeinput", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
					event: handleEventFunc,
					listeners: eventType
				}), handleEventFunc.data = fallbackData);
				extractEvents$1(dispatchQueue, domEventName, targetInst, nativeEvent, nativeEventTarget);
			}
			processDispatchQueue(dispatchQueue, eventSystemFlags);
		});
	}
	function createDispatchListener(instance, listener, currentTarget) {
		return {
			instance,
			listener,
			currentTarget
		};
	}
	function accumulateTwoPhaseListeners(targetFiber, reactName) {
		for (var captureName = reactName + "Capture", listeners = []; null !== targetFiber;) {
			var _instance2 = targetFiber, stateNode = _instance2.stateNode;
			_instance2 = _instance2.tag;
			5 !== _instance2 && 26 !== _instance2 && 27 !== _instance2 || null === stateNode || (_instance2 = getListener(targetFiber, captureName), null != _instance2 && listeners.unshift(createDispatchListener(targetFiber, _instance2, stateNode)), _instance2 = getListener(targetFiber, reactName), null != _instance2 && listeners.push(createDispatchListener(targetFiber, _instance2, stateNode)));
			if (3 === targetFiber.tag) return listeners;
			targetFiber = targetFiber.return;
		}
		return [];
	}
	function getParent(inst) {
		if (null === inst) return null;
		do
			inst = inst.return;
		while (inst && 5 !== inst.tag && 27 !== inst.tag);
		return inst ? inst : null;
	}
	function accumulateEnterLeaveListenersForEvent(dispatchQueue, event, target, common, inCapturePhase) {
		for (var registrationName = event._reactName, listeners = []; null !== target && target !== common;) {
			var _instance3 = target, alternate = _instance3.alternate, stateNode = _instance3.stateNode;
			_instance3 = _instance3.tag;
			if (null !== alternate && alternate === common) break;
			5 !== _instance3 && 26 !== _instance3 && 27 !== _instance3 || null === stateNode || (alternate = stateNode, inCapturePhase ? (stateNode = getListener(target, registrationName), null != stateNode && listeners.unshift(createDispatchListener(target, stateNode, alternate))) : inCapturePhase || (stateNode = getListener(target, registrationName), null != stateNode && listeners.push(createDispatchListener(target, stateNode, alternate))));
			target = target.return;
		}
		0 !== listeners.length && dispatchQueue.push({
			event,
			listeners
		});
	}
	var NORMALIZE_NEWLINES_REGEX = /\r\n?/g;
	var NORMALIZE_NULL_AND_REPLACEMENT_REGEX = /\u0000|\uFFFD/g;
	function normalizeMarkupForTextOrAttribute(markup) {
		return ("string" === typeof markup ? markup : "" + markup).replace(NORMALIZE_NEWLINES_REGEX, "\n").replace(NORMALIZE_NULL_AND_REPLACEMENT_REGEX, "");
	}
	function checkForUnmatchedText(serverText, clientText) {
		clientText = normalizeMarkupForTextOrAttribute(clientText);
		return normalizeMarkupForTextOrAttribute(serverText) === clientText ? !0 : !1;
	}
	function setProp(domElement, tag, key, value, props, prevValue) {
		switch (key) {
			case "children":
				if ("string" === typeof value) "body" === tag || "textarea" === tag && "" === value || setTextContent(domElement, value);
				else if ("number" === typeof value || "bigint" === typeof value) "body" !== tag && setTextContent(domElement, "" + value);
				else return;
				break;
			case "className":
				setValueForKnownAttribute(domElement, "class", value);
				break;
			case "tabIndex":
				setValueForKnownAttribute(domElement, "tabindex", value);
				break;
			case "dir":
			case "role":
			case "viewBox":
			case "width":
			case "height":
				setValueForKnownAttribute(domElement, key, value);
				break;
			case "style":
				setValueForStyles(domElement, value, prevValue);
				return;
			case "data": if ("object" !== tag) {
				setValueForKnownAttribute(domElement, "data", value);
				break;
			}
			case "src":
			case "href":
				if ("" === value && ("a" !== tag || "href" !== key)) {
					domElement.removeAttribute(key);
					break;
				}
				if (null == value || "function" === typeof value || "symbol" === typeof value || "boolean" === typeof value) {
					domElement.removeAttribute(key);
					break;
				}
				value = sanitizeURL(value);
				domElement.setAttribute(key, value);
				break;
			case "action":
			case "formAction":
				if ("function" === typeof value) {
					domElement.setAttribute(key, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
					break;
				} else "function" === typeof prevValue && ("formAction" === key ? ("input" !== tag && setProp(domElement, tag, "name", props.name, props, null), setProp(domElement, tag, "formEncType", props.formEncType, props, null), setProp(domElement, tag, "formMethod", props.formMethod, props, null), setProp(domElement, tag, "formTarget", props.formTarget, props, null)) : (setProp(domElement, tag, "encType", props.encType, props, null), setProp(domElement, tag, "method", props.method, props, null), setProp(domElement, tag, "target", props.target, props, null)));
				if (null == value || "symbol" === typeof value || "boolean" === typeof value) {
					domElement.removeAttribute(key);
					break;
				}
				value = sanitizeURL(value);
				domElement.setAttribute(key, value);
				break;
			case "onClick":
				null != value && (domElement.onclick = noop$1);
				return;
			case "onScroll":
				null != value && listenToNonDelegatedEvent("scroll", domElement);
				return;
			case "onScrollEnd":
				null != value && listenToNonDelegatedEvent("scrollend", domElement);
				return;
			case "dangerouslySetInnerHTML":
				if (null != value) {
					if ("object" !== typeof value || !("__html" in value)) throw Error(formatProdErrorMessage(61));
					key = value.__html;
					if (null != key) {
						if (null != props.children) throw Error(formatProdErrorMessage(60));
						(null != prevValue ? prevValue.__html : void 0) !== key && (domElement.innerHTML = key);
					}
				}
				break;
			case "multiple":
				domElement.multiple = value && "function" !== typeof value && "symbol" !== typeof value;
				break;
			case "muted":
				domElement.muted = value && "function" !== typeof value && "symbol" !== typeof value;
				break;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "defaultValue":
			case "defaultChecked":
			case "innerHTML":
			case "ref": break;
			case "autoFocus": break;
			case "xlinkHref":
				if (null == value || "function" === typeof value || "boolean" === typeof value || "symbol" === typeof value) {
					domElement.removeAttribute("xlink:href");
					break;
				}
				key = sanitizeURL(value);
				domElement.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", key);
				break;
			case "contentEditable":
			case "spellCheck":
			case "draggable":
			case "value":
			case "autoReverse":
			case "externalResourcesRequired":
			case "focusable":
			case "preserveAlpha":
				null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
				break;
			case "inert":
			case "allowFullScreen":
			case "async":
			case "autoPlay":
			case "controls":
			case "credentialless":
			case "default":
			case "defer":
			case "disabled":
			case "disablePictureInPicture":
			case "disableRemotePlayback":
			case "formNoValidate":
			case "hidden":
			case "loop":
			case "noModule":
			case "noValidate":
			case "open":
			case "playsInline":
			case "readOnly":
			case "required":
			case "reversed":
			case "scoped":
			case "seamless":
			case "itemScope":
				value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, "") : domElement.removeAttribute(key);
				break;
			case "capture":
			case "download":
				!0 === value ? domElement.setAttribute(key, "") : !1 !== value && null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
				break;
			case "cols":
			case "rows":
			case "size":
			case "span":
				null != value && "function" !== typeof value && "symbol" !== typeof value && !isNaN(value) && 1 <= value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
				break;
			case "rowSpan":
			case "start":
				null == value || "function" === typeof value || "symbol" === typeof value || isNaN(value) ? domElement.removeAttribute(key) : domElement.setAttribute(key, value);
				break;
			case "popover":
				listenToNonDelegatedEvent("beforetoggle", domElement);
				listenToNonDelegatedEvent("toggle", domElement);
				setValueForAttribute(domElement, "popover", value);
				break;
			case "xlinkActuate":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:actuate", value);
				break;
			case "xlinkArcrole":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:arcrole", value);
				break;
			case "xlinkRole":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:role", value);
				break;
			case "xlinkShow":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:show", value);
				break;
			case "xlinkTitle":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:title", value);
				break;
			case "xlinkType":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:type", value);
				break;
			case "xmlBase":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:base", value);
				break;
			case "xmlLang":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:lang", value);
				break;
			case "xmlSpace":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:space", value);
				break;
			case "is":
				setValueForAttribute(domElement, "is", value);
				break;
			case "innerText":
			case "textContent": return;
			default: if (!(2 < key.length) || "o" !== key[0] && "O" !== key[0] || "n" !== key[1] && "N" !== key[1]) key = aliases.get(key) || key, setValueForAttribute(domElement, key, value);
			else return;
		}
		viewTransitionMutationContext = !0;
	}
	function setPropOnCustomElement(domElement, tag, key, value, props, prevValue) {
		switch (key) {
			case "style":
				setValueForStyles(domElement, value, prevValue);
				return;
			case "dangerouslySetInnerHTML":
				if (null != value) {
					if ("object" !== typeof value || !("__html" in value)) throw Error(formatProdErrorMessage(61));
					key = value.__html;
					if (null != key) {
						if (null != props.children) throw Error(formatProdErrorMessage(60));
						(null != prevValue ? prevValue.__html : void 0) !== key && (domElement.innerHTML = key);
					}
				}
				break;
			case "children":
				if ("string" === typeof value) setTextContent(domElement, value);
				else if ("number" === typeof value || "bigint" === typeof value) setTextContent(domElement, "" + value);
				else return;
				break;
			case "onScroll":
				null != value && listenToNonDelegatedEvent("scroll", domElement);
				return;
			case "onScrollEnd":
				null != value && listenToNonDelegatedEvent("scrollend", domElement);
				return;
			case "onClick":
				null != value && (domElement.onclick = noop$1);
				return;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "innerHTML":
			case "ref": return;
			case "innerText":
			case "textContent": return;
			default:
				if (!registrationNameDependencies.hasOwnProperty(key)) a: {
					if ("o" === key[0] && "n" === key[1] && (props = key.endsWith("Capture"), prevValue = key.slice(2, props ? key.length - 7 : void 0), tag = domElement[internalPropsKey] || null, tag = null != tag ? tag[key] : null, "function" === typeof tag && domElement.removeEventListener(prevValue, tag, props), "function" === typeof value)) {
						"function" !== typeof tag && null !== tag && (key in domElement ? domElement[key] = null : domElement.hasAttribute(key) && domElement.removeAttribute(key));
						domElement.addEventListener(prevValue, value, props);
						break a;
					}
					viewTransitionMutationContext = !0;
					key in domElement ? domElement[key] = value : !0 === value ? domElement.setAttribute(key, "") : setValueForAttribute(domElement, key, value);
				}
				return;
		}
		viewTransitionMutationContext = !0;
	}
	function setInitialProperties(domElement, tag, props) {
		switch (tag) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "img":
				listenToNonDelegatedEvent("error", domElement);
				listenToNonDelegatedEvent("load", domElement);
				var hasSrc = !1, hasSrcSet = !1, propKey;
				for (propKey in props) if (props.hasOwnProperty(propKey)) {
					var propValue = props[propKey];
					if (null != propValue) switch (propKey) {
						case "src":
							hasSrc = !0;
							break;
						case "srcSet":
							hasSrcSet = !0;
							break;
						case "children":
						case "dangerouslySetInnerHTML": throw Error(formatProdErrorMessage(137, tag));
						default: setProp(domElement, tag, propKey, propValue, props, null);
					}
				}
				hasSrcSet && setProp(domElement, tag, "srcSet", props.srcSet, props, null);
				hasSrc && setProp(domElement, tag, "src", props.src, props, null);
				return;
			case "input":
				listenToNonDelegatedEvent("invalid", domElement);
				var defaultValue = propKey = propValue = hasSrcSet = null, checked = null, defaultChecked = null;
				for (hasSrc in props) if (props.hasOwnProperty(hasSrc)) {
					var propValue$204 = props[hasSrc];
					if (null != propValue$204) switch (hasSrc) {
						case "name":
							hasSrcSet = propValue$204;
							break;
						case "type":
							propValue = propValue$204;
							break;
						case "checked":
							checked = propValue$204;
							break;
						case "defaultChecked":
							defaultChecked = propValue$204;
							break;
						case "value":
							propKey = propValue$204;
							break;
						case "defaultValue":
							defaultValue = propValue$204;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (null != propValue$204) throw Error(formatProdErrorMessage(137, tag));
							break;
						default: setProp(domElement, tag, hasSrc, propValue$204, props, null);
					}
				}
				initInput(domElement, propKey, defaultValue, checked, defaultChecked, propValue, hasSrcSet, !1);
				return;
			case "select":
				listenToNonDelegatedEvent("invalid", domElement);
				hasSrc = propValue = propKey = null;
				for (hasSrcSet in props) if (props.hasOwnProperty(hasSrcSet) && (defaultValue = props[hasSrcSet], null != defaultValue)) switch (hasSrcSet) {
					case "value":
						propKey = defaultValue;
						break;
					case "defaultValue":
						propValue = defaultValue;
						break;
					case "multiple": hasSrc = defaultValue;
					default: setProp(domElement, tag, hasSrcSet, defaultValue, props, null);
				}
				tag = propKey;
				props = propValue;
				domElement.multiple = !!hasSrc;
				null != tag ? updateOptions(domElement, !!hasSrc, tag, !1) : null != props && updateOptions(domElement, !!hasSrc, props, !0);
				return;
			case "textarea":
				listenToNonDelegatedEvent("invalid", domElement);
				propKey = hasSrcSet = hasSrc = null;
				for (propValue in props) if (props.hasOwnProperty(propValue) && (defaultValue = props[propValue], null != defaultValue)) switch (propValue) {
					case "value":
						hasSrc = defaultValue;
						break;
					case "defaultValue":
						hasSrcSet = defaultValue;
						break;
					case "children":
						propKey = defaultValue;
						break;
					case "dangerouslySetInnerHTML":
						if (null != defaultValue) throw Error(formatProdErrorMessage(91));
						break;
					default: setProp(domElement, tag, propValue, defaultValue, props, null);
				}
				initTextarea(domElement, hasSrc, hasSrcSet, propKey);
				return;
			case "option":
				for (checked in props) if (props.hasOwnProperty(checked) && (hasSrc = props[checked], null != hasSrc)) switch (checked) {
					case "selected":
						domElement.selected = hasSrc && "function" !== typeof hasSrc && "symbol" !== typeof hasSrc;
						break;
					default: setProp(domElement, tag, checked, hasSrc, props, null);
				}
				return;
			case "dialog":
				listenToNonDelegatedEvent("beforetoggle", domElement);
				listenToNonDelegatedEvent("toggle", domElement);
				listenToNonDelegatedEvent("cancel", domElement);
				listenToNonDelegatedEvent("close", domElement);
				break;
			case "iframe":
			case "object":
				listenToNonDelegatedEvent("load", domElement);
				break;
			case "video":
			case "audio":
				for (hasSrc = 0; hasSrc < mediaEventTypes.length; hasSrc++) listenToNonDelegatedEvent(mediaEventTypes[hasSrc], domElement);
				break;
			case "image":
				listenToNonDelegatedEvent("error", domElement);
				listenToNonDelegatedEvent("load", domElement);
				break;
			case "details":
				listenToNonDelegatedEvent("toggle", domElement);
				break;
			case "embed":
			case "source":
			case "link": listenToNonDelegatedEvent("error", domElement), listenToNonDelegatedEvent("load", domElement);
			case "area":
			case "base":
			case "br":
			case "col":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "track":
			case "wbr":
			case "menuitem":
				for (defaultChecked in props) if (props.hasOwnProperty(defaultChecked) && (hasSrc = props[defaultChecked], null != hasSrc)) switch (defaultChecked) {
					case "children":
					case "dangerouslySetInnerHTML": throw Error(formatProdErrorMessage(137, tag));
					default: setProp(domElement, tag, defaultChecked, hasSrc, props, null);
				}
				return;
			default: if (isCustomElement(tag)) {
				for (propValue$204 in props) props.hasOwnProperty(propValue$204) && (hasSrc = props[propValue$204], void 0 !== hasSrc && setPropOnCustomElement(domElement, tag, propValue$204, hasSrc, props, void 0));
				return;
			}
		}
		for (defaultValue in props) props.hasOwnProperty(defaultValue) && (hasSrc = props[defaultValue], null != hasSrc && setProp(domElement, tag, defaultValue, hasSrc, props, null));
	}
	var emptyProps = {};
	function updateProperties(domElement, tag, lastProps, nextProps) {
		switch (tag) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "input":
				var name = null, type = null, value = null, defaultValue = null, lastDefaultValue = null, checked = null, defaultChecked = null;
				for (propKey in lastProps) {
					var lastProp = lastProps[propKey];
					if (lastProps.hasOwnProperty(propKey) && null != lastProp) switch (propKey) {
						case "checked": break;
						case "value": break;
						case "defaultValue": lastDefaultValue = lastProp;
						default: nextProps.hasOwnProperty(propKey) || setProp(domElement, tag, propKey, null, nextProps, lastProp);
					}
				}
				for (var propKey$221 in nextProps) {
					var propKey = nextProps[propKey$221];
					lastProp = lastProps[propKey$221];
					if (nextProps.hasOwnProperty(propKey$221) && (null != propKey || null != lastProp)) switch (propKey$221) {
						case "type":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							type = propKey;
							break;
						case "name":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							name = propKey;
							break;
						case "checked":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							checked = propKey;
							break;
						case "defaultChecked":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							defaultChecked = propKey;
							break;
						case "value":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							value = propKey;
							break;
						case "defaultValue":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							defaultValue = propKey;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (null != propKey) throw Error(formatProdErrorMessage(137, tag));
							break;
						default: propKey !== lastProp && setProp(domElement, tag, propKey$221, propKey, nextProps, lastProp);
					}
				}
				updateInput(domElement, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name);
				return;
			case "select":
				propKey = value = defaultValue = propKey$221 = null;
				for (type in lastProps) if (lastDefaultValue = lastProps[type], lastProps.hasOwnProperty(type) && null != lastDefaultValue) switch (type) {
					case "value": break;
					case "multiple": propKey = lastDefaultValue;
					default: nextProps.hasOwnProperty(type) || setProp(domElement, tag, type, null, nextProps, lastDefaultValue);
				}
				for (name in nextProps) if (type = nextProps[name], lastDefaultValue = lastProps[name], nextProps.hasOwnProperty(name) && (null != type || null != lastDefaultValue)) switch (name) {
					case "value":
						type !== lastDefaultValue && (viewTransitionMutationContext = !0);
						propKey$221 = type;
						break;
					case "defaultValue":
						type !== lastDefaultValue && (viewTransitionMutationContext = !0);
						defaultValue = type;
						break;
					case "multiple": type !== lastDefaultValue && (viewTransitionMutationContext = !0), value = type;
					default: type !== lastDefaultValue && setProp(domElement, tag, name, type, nextProps, lastDefaultValue);
				}
				tag = defaultValue;
				lastProps = value;
				nextProps = propKey;
				null != propKey$221 ? updateOptions(domElement, !!lastProps, propKey$221, !1) : !!nextProps !== !!lastProps && (null != tag ? updateOptions(domElement, !!lastProps, tag, !0) : updateOptions(domElement, !!lastProps, lastProps ? [] : "", !1));
				return;
			case "textarea":
				propKey = propKey$221 = null;
				for (defaultValue in lastProps) if (name = lastProps[defaultValue], lastProps.hasOwnProperty(defaultValue) && null != name && !nextProps.hasOwnProperty(defaultValue)) switch (defaultValue) {
					case "value": break;
					case "children": break;
					default: setProp(domElement, tag, defaultValue, null, nextProps, name);
				}
				for (value in nextProps) if (name = nextProps[value], type = lastProps[value], nextProps.hasOwnProperty(value) && (null != name || null != type)) switch (value) {
					case "value":
						name !== type && (viewTransitionMutationContext = !0);
						propKey$221 = name;
						break;
					case "defaultValue":
						name !== type && (viewTransitionMutationContext = !0);
						propKey = name;
						break;
					case "children": break;
					case "dangerouslySetInnerHTML":
						if (null != name) throw Error(formatProdErrorMessage(91));
						break;
					default: name !== type && setProp(domElement, tag, value, name, nextProps, type);
				}
				updateTextarea(domElement, propKey$221, propKey);
				return;
			case "option":
				for (var propKey$237 in lastProps) if (propKey$221 = lastProps[propKey$237], lastProps.hasOwnProperty(propKey$237) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$237)) switch (propKey$237) {
					case "selected":
						domElement.selected = !1;
						break;
					default: setProp(domElement, tag, propKey$237, null, nextProps, propKey$221);
				}
				for (lastDefaultValue in nextProps) if (propKey$221 = nextProps[lastDefaultValue], propKey = lastProps[lastDefaultValue], nextProps.hasOwnProperty(lastDefaultValue) && propKey$221 !== propKey && (null != propKey$221 || null != propKey)) switch (lastDefaultValue) {
					case "selected":
						propKey$221 !== propKey && (viewTransitionMutationContext = !0);
						domElement.selected = propKey$221 && "function" !== typeof propKey$221 && "symbol" !== typeof propKey$221;
						break;
					default: setProp(domElement, tag, lastDefaultValue, propKey$221, nextProps, propKey);
				}
				return;
			case "img":
			case "link":
			case "area":
			case "base":
			case "br":
			case "col":
			case "embed":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "source":
			case "track":
			case "wbr":
			case "menuitem":
				for (var propKey$242 in lastProps) propKey$221 = lastProps[propKey$242], lastProps.hasOwnProperty(propKey$242) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$242) && setProp(domElement, tag, propKey$242, null, nextProps, propKey$221);
				for (checked in nextProps) if (propKey$221 = nextProps[checked], propKey = lastProps[checked], nextProps.hasOwnProperty(checked) && propKey$221 !== propKey && (null != propKey$221 || null != propKey)) switch (checked) {
					case "children":
					case "dangerouslySetInnerHTML":
						if (null != propKey$221) throw Error(formatProdErrorMessage(137, tag));
						break;
					default: setProp(domElement, tag, checked, propKey$221, nextProps, propKey);
				}
				return;
			default: if (isCustomElement(tag)) {
				for (var propKey$247 in lastProps) propKey$221 = lastProps[propKey$247], lastProps.hasOwnProperty(propKey$247) && void 0 !== propKey$221 && !nextProps.hasOwnProperty(propKey$247) && setPropOnCustomElement(domElement, tag, propKey$247, void 0, nextProps, propKey$221);
				for (defaultChecked in nextProps) propKey$221 = nextProps[defaultChecked], propKey = lastProps[defaultChecked], !nextProps.hasOwnProperty(defaultChecked) || propKey$221 === propKey || void 0 === propKey$221 && void 0 === propKey || setPropOnCustomElement(domElement, tag, defaultChecked, propKey$221, nextProps, propKey);
				return;
			}
		}
		for (var propKey$252 in lastProps) propKey$221 = lastProps[propKey$252], lastProps.hasOwnProperty(propKey$252) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$252) && setProp(domElement, tag, propKey$252, null, nextProps, propKey$221);
		for (lastProp in nextProps) propKey$221 = nextProps[lastProp], propKey = lastProps[lastProp], !nextProps.hasOwnProperty(lastProp) || propKey$221 === propKey || null == propKey$221 && null == propKey || setProp(domElement, tag, lastProp, propKey$221, nextProps, propKey);
	}
	function isLikelyStaticResource(initiatorType) {
		switch (initiatorType) {
			case "css":
			case "script":
			case "font":
			case "img":
			case "image":
			case "input":
			case "link": return !0;
			default: return !1;
		}
	}
	function estimateBandwidth() {
		if ("function" === typeof performance.getEntriesByType) {
			for (var count = 0, bits = 0, resourceEntries = performance.getEntriesByType("resource"), i = 0; i < resourceEntries.length; i++) {
				var entry = resourceEntries[i], transferSize = entry.transferSize, initiatorType = entry.initiatorType, duration = entry.duration;
				if (transferSize && duration && isLikelyStaticResource(initiatorType)) {
					initiatorType = 0;
					duration = entry.responseEnd;
					for (i += 1; i < resourceEntries.length; i++) {
						var overlapEntry = resourceEntries[i], overlapStartTime = overlapEntry.startTime;
						if (overlapStartTime > duration) break;
						var overlapTransferSize = overlapEntry.transferSize, overlapInitiatorType = overlapEntry.initiatorType;
						overlapTransferSize && isLikelyStaticResource(overlapInitiatorType) && (overlapEntry = overlapEntry.responseEnd, initiatorType += overlapTransferSize * (overlapEntry < duration ? 1 : (duration - overlapStartTime) / (overlapEntry - overlapStartTime)));
					}
					--i;
					bits += 8 * (transferSize + initiatorType) / (entry.duration / 1e3);
					count++;
					if (10 < count) break;
				}
			}
			if (0 < count) return bits / count / 1e6;
		}
		return navigator.connection && (count = navigator.connection.downlink, "number" === typeof count) ? count : 5;
	}
	var eventsEnabled = null;
	var selectionInformation = null;
	function getOwnerDocumentFromRootContainer(rootContainerElement) {
		return 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
	}
	function getOwnHostContext(namespaceURI) {
		switch (namespaceURI) {
			case "http://www.w3.org/2000/svg": return 1;
			case "http://www.w3.org/1998/Math/MathML": return 2;
			default: return 0;
		}
	}
	function getChildHostContextProd(parentNamespace, type) {
		if (0 === parentNamespace) switch (type) {
			case "svg": return 1;
			case "math": return 2;
			default: return 0;
		}
		return 1 === parentNamespace && "foreignObject" === type ? 0 : parentNamespace;
	}
	function createHoistableInstance(type, props, rootContainerInstance, internalInstanceHandle) {
		rootContainerInstance = getOwnerDocumentFromRootContainer(rootContainerInstance).createElement(type);
		rootContainerInstance[internalInstanceKey] = internalInstanceHandle;
		rootContainerInstance[internalPropsKey] = props;
		setInitialProperties(rootContainerInstance, type, props);
		markNodeAsHoistable(rootContainerInstance);
		return rootContainerInstance;
	}
	function shouldSetTextContent(type, props) {
		return "textarea" === type || "noscript" === type || "string" === typeof props.children || "number" === typeof props.children || "bigint" === typeof props.children || "object" === typeof props.dangerouslySetInnerHTML && null !== props.dangerouslySetInnerHTML && null != props.dangerouslySetInnerHTML.__html;
	}
	var currentPopstateTransitionEvent = null;
	function shouldAttemptEagerTransition() {
		var event = window.event;
		if (event && "popstate" === event.type) {
			if (event === currentPopstateTransitionEvent) return !1;
			currentPopstateTransitionEvent = event;
			return !0;
		}
		currentPopstateTransitionEvent = null;
		return !1;
	}
	var scheduleTimeout = "function" === typeof setTimeout ? setTimeout : void 0;
	var cancelTimeout = "function" === typeof clearTimeout ? clearTimeout : void 0;
	var localPromise = "function" === typeof Promise ? Promise : void 0;
	var localRequestAnimationFrame = "function" === typeof requestAnimationFrame ? requestAnimationFrame : scheduleTimeout;
	var scheduleMicrotask = "function" === typeof queueMicrotask ? queueMicrotask : "undefined" !== typeof localPromise ? function(callback) {
		return localPromise.resolve(null).then(callback).catch(handleErrorInNextTick);
	} : scheduleTimeout;
	function handleErrorInNextTick(error) {
		setTimeout(function() {
			throw error;
		});
	}
	function isSingletonScope(type) {
		return "head" === type;
	}
	function clearHydrationBoundary(parentInstance, hydrationInstance) {
		var node = hydrationInstance, depth = 0;
		do {
			var nextNode = node.nextSibling;
			parentInstance.removeChild(node);
			if (nextNode && 8 === nextNode.nodeType) if (node = nextNode.data, "/$" === node || "/&" === node) {
				if (0 === depth) {
					parentInstance.removeChild(nextNode);
					retryIfBlockedOn(hydrationInstance);
					return;
				}
				depth--;
			} else if ("$" === node || "$?" === node || "$~" === node || "$!" === node || "&" === node) depth++;
			else if ("html" === node) clearSingletonPreambleContribution(parentInstance.ownerDocument.documentElement);
			else if ("head" === node) {
				node = parentInstance.ownerDocument.head;
				clearSingletonPreambleContribution(node);
				for (var node$jscomp$0 = node.firstChild; node$jscomp$0;) {
					var nextNode$jscomp$0 = node$jscomp$0.nextSibling, nodeName = node$jscomp$0.nodeName;
					node$jscomp$0[internalHoistableMarker] || "SCRIPT" === nodeName || "STYLE" === nodeName || "LINK" === nodeName && "stylesheet" === node$jscomp$0.rel.toLowerCase() || node.removeChild(node$jscomp$0);
					node$jscomp$0 = nextNode$jscomp$0;
				}
			} else "body" === node && clearSingletonPreambleContribution(parentInstance.ownerDocument.body);
			node = nextNode;
		} while (node);
		retryIfBlockedOn(hydrationInstance);
	}
	function hideOrUnhideDehydratedBoundary(suspenseInstance, isHidden) {
		var node = suspenseInstance;
		suspenseInstance = 0;
		do {
			var nextNode = node.nextSibling;
			1 === node.nodeType ? isHidden ? (node._stashedDisplay = node.style.display, node.style.display = "none") : (node.style.display = node._stashedDisplay || "", "" === node.getAttribute("style") && node.removeAttribute("style")) : 3 === node.nodeType && (isHidden ? (node._stashedText = node.nodeValue, node.nodeValue = "") : node.nodeValue = node._stashedText || "");
			if (nextNode && 8 === nextNode.nodeType) if (node = nextNode.data, "/$" === node) if (0 === suspenseInstance) break;
			else suspenseInstance--;
			else "$" !== node && "$?" !== node && "$~" !== node && "$!" !== node || suspenseInstance++;
			node = nextNode;
		} while (node);
	}
	function applyViewTransitionName(instance, name, className) {
		name = CSS.escape(name) !== name ? "r-" + btoa(name).replace(/=/g, "") : name;
		instance.style.viewTransitionName = name;
		null != className && (instance.style.viewTransitionClass = className);
		className = getComputedStyle(instance);
		if ("inline" === className.display) {
			name = instance.getClientRects();
			if (1 === name.length) var JSCompiler_inline_result = 1;
			else for (var i = JSCompiler_inline_result = 0; i < name.length; i++) {
				var rect = name[i];
				0 < rect.width && 0 < rect.height && JSCompiler_inline_result++;
			}
			1 === JSCompiler_inline_result && (instance = instance.style, instance.display = 1 === name.length ? "inline-block" : "block", instance.marginTop = "-" + className.paddingTop, instance.marginBottom = "-" + className.paddingBottom);
		}
	}
	function restoreViewTransitionName(instance, props) {
		instance = instance.style;
		props = props.style;
		var viewTransitionName = null != props ? props.hasOwnProperty("viewTransitionName") ? props.viewTransitionName : props.hasOwnProperty("view-transition-name") ? props["view-transition-name"] : null : null;
		instance.viewTransitionName = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : ("" + viewTransitionName).trim();
		viewTransitionName = null != props ? props.hasOwnProperty("viewTransitionClass") ? props.viewTransitionClass : props.hasOwnProperty("view-transition-class") ? props["view-transition-class"] : null : null;
		instance.viewTransitionClass = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : ("" + viewTransitionName).trim();
		"inline-block" === instance.display && (null == props ? instance.display = instance.margin = "" : (viewTransitionName = props.display, instance.display = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : viewTransitionName, viewTransitionName = props.margin, null != viewTransitionName ? instance.margin = viewTransitionName : (viewTransitionName = props.hasOwnProperty("marginTop") ? props.marginTop : props["margin-top"], instance.marginTop = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : viewTransitionName, props = props.hasOwnProperty("marginBottom") ? props.marginBottom : props["margin-bottom"], instance.marginBottom = null == props || "boolean" === typeof props ? "" : props)));
	}
	function createMeasurement(rect, computedStyle, element) {
		element = element.ownerDocument.defaultView;
		return {
			rect,
			abs: "absolute" === computedStyle.position || "fixed" === computedStyle.position,
			clip: "none" !== computedStyle.clipPath || "visible" !== computedStyle.overflow || "none" !== computedStyle.filter || "none" !== computedStyle.mask || "none" !== computedStyle.mask || "0px" !== computedStyle.borderRadius,
			view: 0 <= rect.bottom && 0 <= rect.right && rect.top <= element.innerHeight && rect.left <= element.innerWidth
		};
	}
	function measureInstance(instance) {
		return createMeasurement(instance.getBoundingClientRect(), getComputedStyle(instance), instance);
	}
	function measureClonedInstance(instance) {
		var measuredRect = instance.getBoundingClientRect();
		measuredRect = new DOMRect(measuredRect.x + 2e4, measuredRect.y + 2e4, measuredRect.width, measuredRect.height);
		var computedStyle = getComputedStyle(instance);
		return createMeasurement(measuredRect, computedStyle, instance);
	}
	function forceLayout(ownerDocument) {
		return ownerDocument.documentElement.clientHeight;
	}
	function waitForImageToLoad(resolve) {
		this.addEventListener("load", resolve);
		this.addEventListener("error", resolve);
	}
	function startViewTransition(suspendedState, rootContainer, transitionTypes, mutationCallback, layoutCallback, afterMutationCallback, spawnedWorkCallback, passiveCallback, errorCallback) {
		var ownerDocument = 9 === rootContainer.nodeType ? rootContainer : rootContainer.ownerDocument;
		try {
			var transition = ownerDocument.startViewTransition({
				update: function() {
					var ownerWindow = ownerDocument.defaultView, pendingNavigation = ownerWindow.navigation && ownerWindow.navigation.transition, previousFontLoadingStatus = ownerDocument.fonts.status;
					mutationCallback();
					var blockingPromises = [];
					"loaded" === previousFontLoadingStatus && (forceLayout(ownerDocument), "loading" === ownerDocument.fonts.status && blockingPromises.push(ownerDocument.fonts.ready));
					previousFontLoadingStatus = blockingPromises.length;
					if (null !== suspendedState) for (var suspenseyImages = suspendedState.suspenseyImages, imgBytes = 0, i = 0; i < suspenseyImages.length; i++) {
						var suspenseyImage = suspenseyImages[i];
						if (!suspenseyImage.complete) {
							var rect = suspenseyImage.getBoundingClientRect();
							if (0 < rect.bottom && 0 < rect.right && rect.top < ownerWindow.innerHeight && rect.left < ownerWindow.innerWidth) {
								imgBytes += estimateImageBytes(suspenseyImage);
								if (imgBytes > estimatedBytesWithinLimit) {
									blockingPromises.length = previousFontLoadingStatus;
									break;
								}
								suspenseyImage = new Promise(waitForImageToLoad.bind(suspenseyImage));
								blockingPromises.push(suspenseyImage);
							}
						}
					}
					if (0 < blockingPromises.length) return ownerWindow = Promise.race([Promise.all(blockingPromises), new Promise(function(resolve) {
						return setTimeout(resolve, 500);
					})]).then(layoutCallback, layoutCallback), (pendingNavigation ? Promise.allSettled([pendingNavigation.finished, ownerWindow]) : ownerWindow).then(afterMutationCallback, afterMutationCallback);
					layoutCallback();
					if (pendingNavigation) return pendingNavigation.finished.then(afterMutationCallback, afterMutationCallback);
					afterMutationCallback();
				},
				types: transitionTypes
			});
			ownerDocument.__reactViewTransition = transition;
			var viewTransitionAnimations = [];
			transition.ready.then(function() {
				for (var animations = ownerDocument.documentElement.getAnimations({ subtree: !0 }), i = 0; i < animations.length; i++) {
					var animation = animations[i], effect = animation.effect, pseudoElement = effect.pseudoElement;
					if (null != pseudoElement && pseudoElement.startsWith("::view-transition")) {
						viewTransitionAnimations.push(animation);
						animation = effect.getKeyframes();
						for (var height = pseudoElement = void 0, unchangedDimensions = !0, j = 0; j < animation.length; j++) {
							var keyframe = animation[j], w = keyframe.width;
							if (void 0 === pseudoElement) pseudoElement = w;
							else if (pseudoElement !== w) {
								unchangedDimensions = !1;
								break;
							}
							w = keyframe.height;
							if (void 0 === height) height = w;
							else if (height !== w) {
								unchangedDimensions = !1;
								break;
							}
							delete keyframe.width;
							delete keyframe.height;
							"none" === keyframe.transform && delete keyframe.transform;
						}
						unchangedDimensions && void 0 !== pseudoElement && void 0 !== height && (effect.setKeyframes(animation), unchangedDimensions = getComputedStyle(effect.target, effect.pseudoElement), unchangedDimensions.width !== pseudoElement || unchangedDimensions.height !== height) && (unchangedDimensions = animation[0], unchangedDimensions.width = pseudoElement, unchangedDimensions.height = height, unchangedDimensions = animation[animation.length - 1], unchangedDimensions.width = pseudoElement, unchangedDimensions.height = height, effect.setKeyframes(animation));
					}
				}
				spawnedWorkCallback();
			}, function(error) {
				ownerDocument.__reactViewTransition === transition && (ownerDocument.__reactViewTransition = null);
				try {
					if ("object" === typeof error && null !== error) switch (error.name) {
						case "InvalidStateError": if ("View transition was skipped because document visibility state is hidden." === error.message || "Skipping view transition because document visibility state has become hidden." === error.message || "Skipping view transition because viewport size changed." === error.message || "Transition was aborted because of invalid state" === error.message) error = null;
					}
					null !== error && errorCallback(error);
				} finally {
					mutationCallback(), layoutCallback(), spawnedWorkCallback();
				}
			});
			transition.finished.finally(function() {
				for (var i = 0; i < viewTransitionAnimations.length; i++) viewTransitionAnimations[i].cancel();
				ownerDocument.__reactViewTransition === transition && (ownerDocument.__reactViewTransition = null);
				passiveCallback();
			});
			return transition;
		} catch (x) {
			return mutationCallback(), layoutCallback(), spawnedWorkCallback(), null;
		}
	}
	function ViewTransitionPseudoElement(pseudo, name) {
		this._scope = document.documentElement;
		this._selector = "::view-transition-" + pseudo + "(" + name + ")";
	}
	ViewTransitionPseudoElement.prototype.animate = function(keyframes, options) {
		options = "number" === typeof options ? { duration: options } : assign({}, options);
		options.pseudoElement = this._selector;
		return this._scope.animate(keyframes, options);
	};
	ViewTransitionPseudoElement.prototype.getAnimations = function() {
		for (var scope = this._scope, selector = this._selector, animations = scope.getAnimations({ subtree: !0 }), result = [], i = 0; i < animations.length; i++) {
			var effect = animations[i].effect;
			null !== effect && effect.target === scope && effect.pseudoElement === selector && result.push(animations[i]);
		}
		return result;
	};
	ViewTransitionPseudoElement.prototype.getComputedStyle = function() {
		return getComputedStyle(this._scope, this._selector);
	};
	function createViewTransitionInstance(name) {
		return {
			name,
			group: new ViewTransitionPseudoElement("group", name),
			imagePair: new ViewTransitionPseudoElement("image-pair", name),
			old: new ViewTransitionPseudoElement("old", name),
			new: new ViewTransitionPseudoElement("new", name)
		};
	}
	function FragmentInstance(fragmentFiber) {
		this._fragmentFiber = fragmentFiber;
		this._observers = this._eventListeners = null;
	}
	FragmentInstance.prototype.addEventListener = function(type, listener, optionsOrUseCapture) {
		var signal = null, cleanup = null;
		if (null != optionsOrUseCapture && "boolean" !== typeof optionsOrUseCapture && (signal = optionsOrUseCapture.signal || null, null !== signal && signal.aborted)) return;
		null === this._eventListeners && (this._eventListeners = []);
		var listeners = this._eventListeners;
		if (-1 === indexOfEventListener(listeners, type, listener, optionsOrUseCapture)) {
			var fragmentInstance = this, attachedListener = listener;
			null != optionsOrUseCapture && "boolean" !== typeof optionsOrUseCapture && !0 === optionsOrUseCapture.once && (attachedListener = function(event) {
				fragmentInstance.removeEventListener(type, listener, optionsOrUseCapture);
				"function" === typeof listener ? listener.call(this, event) : listener.handleEvent(event);
			});
			null !== signal && (cleanup = fragmentInstance.removeEventListener.bind(fragmentInstance, type, listener, optionsOrUseCapture), signal.addEventListener("abort", cleanup, { once: !0 }), cleanup = signal.removeEventListener.bind(signal, "abort", cleanup));
			signal = getAttachOptions(optionsOrUseCapture);
			listeners.push({
				type,
				listener,
				optionsOrUseCapture,
				attachedListener,
				cleanup
			});
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, addEventListenerToChild, type, attachedListener, signal);
		}
		this._eventListeners = listeners;
	};
	function addEventListenerToChild(child, type, listener, optionsOrUseCapture) {
		getInstanceFromHostFiber(child).addEventListener(type, listener, optionsOrUseCapture);
		return !1;
	}
	FragmentInstance.prototype.removeEventListener = function(type, listener, optionsOrUseCapture) {
		var listeners = this._eventListeners;
		if (null !== listeners && (listener = indexOfEventListener(listeners, type, listener, optionsOrUseCapture), -1 !== listener)) {
			var _listeners$index = listeners[listener];
			optionsOrUseCapture = _listeners$index.attachedListener;
			var cleanup = _listeners$index.cleanup;
			_listeners$index = getAttachOptions(_listeners$index.optionsOrUseCapture);
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, removeEventListenerFromChild, type, optionsOrUseCapture, _listeners$index);
			listeners.splice(listener, 1);
			null !== cleanup && cleanup();
		}
	};
	function removeEventListenerFromChild(child, type, listener, optionsOrUseCapture) {
		getInstanceFromHostFiber(child).removeEventListener(type, listener, optionsOrUseCapture);
		return !1;
	}
	function getAttachOptions(opts) {
		return null != opts && "boolean" !== typeof opts && (!0 === opts.once || opts.signal instanceof AbortSignal) ? {
			capture: opts.capture,
			passive: opts.passive
		} : opts;
	}
	function normalizeListenerOptions(opts) {
		return null == opts ? "c=0" : "boolean" === typeof opts ? "c=" + (opts ? "1" : "0") : "c=" + (opts.capture ? "1" : "0");
	}
	function indexOfEventListener(eventListeners, type, listener, optionsOrUseCapture) {
		if (0 === eventListeners.length) return -1;
		optionsOrUseCapture = normalizeListenerOptions(optionsOrUseCapture);
		for (var i = 0; i < eventListeners.length; i++) {
			var item = eventListeners[i];
			if (item.type === type && item.listener === listener && normalizeListenerOptions(item.optionsOrUseCapture) === optionsOrUseCapture) return i;
		}
		return -1;
	}
	FragmentInstance.prototype.dispatchEvent = function(event) {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		if (null === parentHostFiber) return !0;
		parentHostFiber = getInstanceFromHostFiber(parentHostFiber);
		var eventListeners = this._eventListeners;
		if (null !== eventListeners && 0 < eventListeners.length || !event.bubbles) {
			var temp = 9 === parentHostFiber.nodeType ? parentHostFiber.createComment("") : document.createTextNode("");
			if (eventListeners) for (var i = 0; i < eventListeners.length; i++) {
				var _eventListeners$i = eventListeners[i];
				temp.addEventListener(_eventListeners$i.type, _eventListeners$i.attachedListener, getAttachOptions(_eventListeners$i.optionsOrUseCapture));
			}
			parentHostFiber.appendChild(temp);
			event = temp.dispatchEvent(event);
			if (eventListeners) for (i = 0; i < eventListeners.length; i++) _eventListeners$i = eventListeners[i], temp.removeEventListener(_eventListeners$i.type, _eventListeners$i.attachedListener, getAttachOptions(_eventListeners$i.optionsOrUseCapture));
			parentHostFiber.removeChild(temp);
			return event;
		}
		return parentHostFiber.dispatchEvent(event);
	};
	FragmentInstance.prototype.focus = function(focusOptions) {
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !0, setFocusOnFiberIfFocusable, focusOptions, void 0, void 0);
	};
	function setFocusOnFiberIfFocusable(fiber, focusOptions) {
		if (6 === fiber.tag) return !1;
		fiber = getInstanceFromHostFiber(fiber);
		return setFocusIfFocusable(fiber, focusOptions);
	}
	FragmentInstance.prototype.focusLast = function(focusOptions) {
		var children = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !0, collectChildren, children, void 0, void 0);
		for (var i = children.length - 1; 0 <= i && !setFocusOnFiberIfFocusable(children[i], focusOptions); i--);
	};
	function collectChildren(child, collection) {
		collection.push(child);
		return !1;
	}
	FragmentInstance.prototype.blur = function() {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		null !== parentHostFiber && (parentHostFiber = getInstanceFromHostFiber(parentHostFiber), parentHostFiber = getOwnerDocumentFromRootContainer(parentHostFiber).activeElement, null !== parentHostFiber && traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, blurActiveElementWithinFragment, parentHostFiber, void 0, void 0));
	};
	function blurActiveElementWithinFragment(child, activeElement) {
		if (6 === child.tag) return !1;
		child = getInstanceFromHostFiber(child);
		return child === activeElement || child.contains(activeElement) ? (activeElement.blur(), !0) : !1;
	}
	FragmentInstance.prototype.observeUsing = function(observer) {
		null === this._observers && (this._observers = /* @__PURE__ */ new Set());
		this._observers.add(observer);
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, observeChild, observer, void 0, void 0);
	};
	function observeChild(child, observer) {
		if (6 === child.tag) return !1;
		child = getInstanceFromHostFiber(child);
		observer.observe(child);
		return !1;
	}
	FragmentInstance.prototype.unobserveUsing = function(observer) {
		var observers = this._observers;
		if (null !== observers && observers.has(observer)) {
			observers.delete(observer);
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, unobserveChild, observer, void 0, void 0);
			for (var i = observers = 0; i < pendingIntersectionUnobserves.length; i++) {
				var pending = pendingIntersectionUnobserves[i];
				pending.fragmentInstance === this && pending.observer === observer ? observer.unobserve(pending.instance) : pendingIntersectionUnobserves[observers++] = pending;
			}
			pendingIntersectionUnobserves.length = observers;
		}
	};
	function unobserveChild(child, observer) {
		if (6 === child.tag) return !1;
		child = getInstanceFromHostFiber(child);
		observer.unobserve(child);
		return !1;
	}
	var pendingIntersectionUnobserves = [];
	var intersectionUnobserveScheduled = !1;
	function schedulePendingIntersectionUnobserve(fragmentInstance, observer, instance) {
		pendingIntersectionUnobserves.push({
			fragmentInstance,
			observer,
			instance
		});
		intersectionUnobserveScheduled || (intersectionUnobserveScheduled = !0, requestPostPaintCallback(function() {
			intersectionUnobserveScheduled = !1;
			var pending = pendingIntersectionUnobserves;
			pendingIntersectionUnobserves = [];
			for (var i = 0; i < pending.length; i++) {
				var item = pending[i];
				item.observer.unobserve(item.instance);
			}
		}));
	}
	FragmentInstance.prototype.getClientRects = function() {
		var rects = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectClientRects, rects, void 0, void 0);
		return rects;
	};
	function collectClientRects(child, rects) {
		if (6 === child.tag) {
			child = child.stateNode;
			var range = child.ownerDocument.createRange();
			range.selectNodeContents(child);
			rects.push.apply(rects, range.getClientRects());
		} else child = getInstanceFromHostFiber(child), rects.push.apply(rects, child.getClientRects());
		return !1;
	}
	FragmentInstance.prototype.getRootNode = function(getRootNodeOptions) {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		return null === parentHostFiber ? this : getInstanceFromHostFiber(parentHostFiber).getRootNode(getRootNodeOptions);
	};
	FragmentInstance.prototype.compareDocumentPosition = function(otherNode) {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		if (null === parentHostFiber) return Node.DOCUMENT_POSITION_DISCONNECTED;
		var children = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectChildren, children, void 0, void 0);
		var parentHostInstance = getInstanceFromHostFiber(parentHostFiber);
		if (0 === children.length) {
			children = parentHostInstance;
			if (fiberIsPortaledIntoHost(this._fragmentFiber)) {
				a: {
					for (parentHostFiber = this._fragmentFiber.return; null !== parentHostFiber;) {
						if (4 === parentHostFiber.tag) {
							parentHostFiber = parentHostFiber.stateNode.containerInfo;
							break a;
						}
						if (3 === parentHostFiber.tag || 5 === parentHostFiber.tag || 27 === parentHostFiber.tag) break;
						parentHostFiber = parentHostFiber.return;
					}
					parentHostFiber = null;
				}
				null != parentHostFiber && (children = parentHostFiber);
			}
			parentHostFiber = this._fragmentFiber;
			var result = parentHostInstance = children.compareDocumentPosition(otherNode);
			children === otherNode ? result = Node.DOCUMENT_POSITION_CONTAINS : parentHostInstance & Node.DOCUMENT_POSITION_CONTAINED_BY && (children = getFragmentInstanceOrTextInstanceSiblings(parentHostFiber)[1], null === children ? result = Node.DOCUMENT_POSITION_PRECEDING : (otherNode = getInstanceFromHostFiber(children).compareDocumentPosition(otherNode), result = 0 === otherNode || otherNode & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING));
			return result |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
		}
		parentHostFiber = getInstanceFromHostFiber(children[0]);
		result = getInstanceFromHostFiber(children[children.length - 1]);
		var parentHostInstanceFromDOM = fiberIsPortaledIntoHost(this._fragmentFiber) ? parentHostFiber.parentElement : parentHostInstance;
		if (null == parentHostInstanceFromDOM) return Node.DOCUMENT_POSITION_DISCONNECTED;
		parentHostInstance = parentHostInstanceFromDOM.compareDocumentPosition(parentHostFiber) & Node.DOCUMENT_POSITION_CONTAINED_BY;
		parentHostInstanceFromDOM = parentHostInstanceFromDOM.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_CONTAINED_BY;
		var firstResult = parentHostFiber.compareDocumentPosition(otherNode), lastResult = result.compareDocumentPosition(otherNode), otherNodeIsWithinFirstOrLastChild = firstResult & Node.DOCUMENT_POSITION_CONTAINED_BY || lastResult & Node.DOCUMENT_POSITION_CONTAINED_BY;
		lastResult = parentHostInstance && parentHostInstanceFromDOM && firstResult & Node.DOCUMENT_POSITION_FOLLOWING && lastResult & Node.DOCUMENT_POSITION_PRECEDING;
		parentHostFiber = parentHostInstance && parentHostFiber === otherNode || parentHostInstanceFromDOM && result === otherNode || otherNodeIsWithinFirstOrLastChild || lastResult ? Node.DOCUMENT_POSITION_CONTAINED_BY : !parentHostInstance && parentHostFiber === otherNode || !parentHostInstanceFromDOM && result === otherNode ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : firstResult;
		return parentHostFiber & Node.DOCUMENT_POSITION_DISCONNECTED || parentHostFiber & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || validateDocumentPositionWithFiberTree(parentHostFiber, this._fragmentFiber, children[0], children[children.length - 1], otherNode) ? parentHostFiber : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
	};
	function validateDocumentPositionWithFiberTree(documentPosition, fragmentFiber, precedingBoundaryFiber, followingBoundaryFiber, otherNode) {
		var otherFiber = getClosestInstanceFromNode(otherNode);
		if (documentPosition & Node.DOCUMENT_POSITION_CONTAINED_BY) {
			if (precedingBoundaryFiber = !!otherFiber) a: {
				for (; null !== otherFiber;) {
					if (7 === otherFiber.tag && (otherFiber === fragmentFiber || otherFiber.alternate === fragmentFiber)) {
						precedingBoundaryFiber = !0;
						break a;
					}
					otherFiber = otherFiber.return;
				}
				precedingBoundaryFiber = !1;
			}
			return precedingBoundaryFiber;
		}
		if (documentPosition & Node.DOCUMENT_POSITION_CONTAINS) {
			if (null === otherFiber) return otherFiber = otherNode.ownerDocument, otherNode === otherFiber || otherNode === otherFiber.documentElement || otherNode === otherFiber.body;
			a: {
				otherFiber = fragmentFiber;
				for (fragmentFiber = getFragmentParentInstanceOrContainerFiber(fragmentFiber); null !== otherFiber;) {
					if (!(5 !== otherFiber.tag && 3 !== otherFiber.tag && 27 !== otherFiber.tag || otherFiber !== fragmentFiber && otherFiber.alternate !== fragmentFiber)) {
						otherFiber = !0;
						break a;
					}
					otherFiber = otherFiber.return;
				}
				otherFiber = !1;
			}
			return otherFiber;
		}
		return documentPosition & Node.DOCUMENT_POSITION_PRECEDING ? ((fragmentFiber = !!otherFiber) && !(fragmentFiber = otherFiber === precedingBoundaryFiber) && (fragmentFiber = getLowestCommonAncestor(precedingBoundaryFiber, otherFiber, getParentForFragmentAncestors), null === fragmentFiber ? fragmentFiber = !1 : (traverseVisibleInstancesAndTextInstances(fragmentFiber, !0, isFiberPrecedingCheck, otherFiber, precedingBoundaryFiber), otherFiber = searchTarget, searchTarget = null, fragmentFiber = null !== otherFiber)), fragmentFiber) : documentPosition & Node.DOCUMENT_POSITION_FOLLOWING ? ((fragmentFiber = !!otherFiber) && !(fragmentFiber = otherFiber === followingBoundaryFiber) && (fragmentFiber = getLowestCommonAncestor(followingBoundaryFiber, otherFiber, getParentForFragmentAncestors), null === fragmentFiber ? fragmentFiber = !1 : (traverseVisibleInstancesAndTextInstances(fragmentFiber, !0, isFiberFollowingCheck, otherFiber, followingBoundaryFiber), otherFiber = searchTarget, searchBoundary = searchTarget = null, fragmentFiber = null !== otherFiber)), fragmentFiber) : !1;
	}
	function scrollTextNodeIntoView(textNode, resolvedAlignToTop) {
		var range = textNode.ownerDocument.createRange();
		range.selectNodeContents(textNode);
		textNode = range.getBoundingClientRect();
		window.scrollTo(window.scrollX + textNode.left, resolvedAlignToTop ? window.scrollY + textNode.top : window.scrollY + textNode.bottom - window.innerHeight);
	}
	FragmentInstance.prototype.scrollIntoView = function(alignToTop) {
		if ("object" === typeof alignToTop) throw Error(formatProdErrorMessage(566));
		var children = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectChildren, children, void 0, void 0);
		var resolvedAlignToTop = !1 !== alignToTop;
		if (0 === children.length) {
			var hostSiblings = getFragmentInstanceOrTextInstanceSiblings(this._fragmentFiber);
			hostSiblings = resolvedAlignToTop ? hostSiblings[1] || hostSiblings[0] || getFragmentParentInstanceOrContainerFiber(this._fragmentFiber) : hostSiblings[0] || hostSiblings[1];
			if (null === hostSiblings) return;
			if (6 === hostSiblings.tag) {
				alignToTop = getInstanceFromHostFiber(hostSiblings);
				scrollTextNodeIntoView(alignToTop, resolvedAlignToTop);
				return;
			}
			hostSiblings = getInstanceFromHostFiber(hostSiblings);
			if (9 !== hostSiblings.nodeType) {
				if (11 === hostSiblings.nodeType) {
					resolvedAlignToTop = "host" in hostSiblings ? hostSiblings.host : null;
					null !== resolvedAlignToTop && resolvedAlignToTop.scrollIntoView(alignToTop);
					return;
				}
				hostSiblings.scrollIntoView(alignToTop);
			}
		}
		for (hostSiblings = resolvedAlignToTop ? children.length - 1 : 0; hostSiblings !== (resolvedAlignToTop ? -1 : children.length);) {
			var child = children[hostSiblings];
			6 === child.tag ? (child = getInstanceFromHostFiber(child), scrollTextNodeIntoView(child, resolvedAlignToTop)) : getInstanceFromHostFiber(child).scrollIntoView(alignToTop);
			hostSiblings += resolvedAlignToTop ? -1 : 1;
		}
	};
	function addFragmentHandleToFiber(child, fragmentInstance) {
		child = getInstanceFromHostFiber(child);
		addFragmentHandleToInstance(child, fragmentInstance);
		return !1;
	}
	function addFragmentHandleToInstance(instance, fragmentInstance) {
		instance.reactFragments ??= /* @__PURE__ */ new Set();
		instance.reactFragments.add(fragmentInstance);
	}
	function commitNewChildToFragmentInstance(childInstance, fragmentInstance) {
		var eventListeners = fragmentInstance._eventListeners;
		if (null !== eventListeners) for (var i$jscomp$0 = 0; i$jscomp$0 < eventListeners.length; i$jscomp$0++) {
			var _eventListeners$i3 = eventListeners[i$jscomp$0];
			childInstance.addEventListener(_eventListeners$i3.type, _eventListeners$i3.attachedListener, getAttachOptions(_eventListeners$i3.optionsOrUseCapture));
		}
		3 !== childInstance.nodeType && (eventListeners = fragmentInstance._observers, null !== eventListeners && eventListeners.forEach(function(observer) {
			for (var writeIdx = 0, i = 0; i < pendingIntersectionUnobserves.length; i++) {
				var pending = pendingIntersectionUnobserves[i];
				if (pending.fragmentInstance !== fragmentInstance || pending.observer !== observer || pending.instance !== childInstance) pendingIntersectionUnobserves[writeIdx++] = pending;
			}
			pendingIntersectionUnobserves.length = writeIdx;
			observer.observe(childInstance);
		}), addFragmentHandleToInstance(childInstance, fragmentInstance));
	}
	function deleteChildFromFragmentInstance(childInstance, fragmentInstance) {
		var eventListeners = fragmentInstance._eventListeners;
		if (null !== eventListeners) for (var i = 0; i < eventListeners.length; i++) {
			var _eventListeners$i4 = eventListeners[i];
			childInstance.removeEventListener(_eventListeners$i4.type, _eventListeners$i4.attachedListener, getAttachOptions(_eventListeners$i4.optionsOrUseCapture));
		}
		3 !== childInstance.nodeType && (eventListeners = fragmentInstance._observers, null !== eventListeners && eventListeners.forEach(function(observer) {
			"string" === typeof observer.rootMargin ? schedulePendingIntersectionUnobserve(fragmentInstance, observer, childInstance) : observer.unobserve(childInstance);
		}), null != childInstance.reactFragments && childInstance.reactFragments.delete(fragmentInstance));
	}
	function clearContainerSparingly(container) {
		var nextNode = container.firstChild;
		nextNode && 10 === nextNode.nodeType && (nextNode = nextNode.nextSibling);
		for (; nextNode;) {
			var node = nextNode;
			nextNode = nextNode.nextSibling;
			switch (node.nodeName) {
				case "HTML":
				case "HEAD":
				case "BODY":
					clearContainerSparingly(node);
					detachDeletedInstance(node);
					continue;
				case "SCRIPT":
				case "STYLE": continue;
				case "LINK": if ("stylesheet" === node.rel.toLowerCase()) continue;
			}
			container.removeChild(node);
		}
	}
	function canHydrateInstance(instance, type, props, inRootOrSingleton) {
		for (; 1 === instance.nodeType;) {
			var anyProps = props;
			if (instance.nodeName.toLowerCase() !== type.toLowerCase()) {
				if (!inRootOrSingleton && ("INPUT" !== instance.nodeName || "hidden" !== instance.type)) break;
			} else if (!inRootOrSingleton) if ("input" === type && "hidden" === instance.type) {
				var name = null == anyProps.name ? null : "" + anyProps.name;
				if ("hidden" === anyProps.type && instance.getAttribute("name") === name) return instance;
			} else return instance;
			else if (!instance[internalHoistableMarker]) switch (type) {
				case "meta":
					if (!instance.hasAttribute("itemprop")) break;
					return instance;
				case "link":
					name = instance.getAttribute("rel");
					if ("stylesheet" === name && instance.hasAttribute("data-precedence")) break;
					else if (name !== anyProps.rel || instance.getAttribute("href") !== (null == anyProps.href || "" === anyProps.href ? null : anyProps.href) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin) || instance.getAttribute("title") !== (null == anyProps.title ? null : anyProps.title)) break;
					return instance;
				case "style":
					if (instance.hasAttribute("data-precedence")) break;
					return instance;
				case "script":
					name = instance.getAttribute("src");
					if ((name !== (null == anyProps.src ? null : anyProps.src) || instance.getAttribute("type") !== (null == anyProps.type ? null : anyProps.type) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin)) && name && instance.hasAttribute("async") && !instance.hasAttribute("itemprop")) break;
					return instance;
				default: return instance;
			}
			instance = getNextHydratable(instance.nextSibling);
			if (null === instance) break;
		}
		return null;
	}
	function canHydrateTextInstance(instance, text, inRootOrSingleton) {
		if ("" === text) return null;
		for (; 3 !== instance.nodeType;) {
			if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton) return null;
			instance = getNextHydratable(instance.nextSibling);
			if (null === instance) return null;
		}
		return instance;
	}
	function canHydrateHydrationBoundary(instance, inRootOrSingleton) {
		for (; 8 !== instance.nodeType;) {
			if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton) return null;
			instance = getNextHydratable(instance.nextSibling);
			if (null === instance) return null;
		}
		return instance;
	}
	function isSuspenseInstancePending(instance) {
		return "$?" === instance.data || "$~" === instance.data;
	}
	function isSuspenseInstanceFallback(instance) {
		return "$!" === instance.data || "$?" === instance.data && "loading" !== instance.ownerDocument.readyState;
	}
	function registerSuspenseInstanceRetry(instance, callback) {
		var ownerDocument = instance.ownerDocument;
		if ("$~" === instance.data) instance._reactRetry = callback;
		else if ("$?" !== instance.data || "loading" !== ownerDocument.readyState) callback();
		else {
			var listener = function() {
				callback();
				ownerDocument.removeEventListener("DOMContentLoaded", listener);
			};
			ownerDocument.addEventListener("DOMContentLoaded", listener);
			instance._reactRetry = listener;
		}
	}
	function getNextHydratable(node) {
		for (; null != node; node = node.nextSibling) {
			var nodeType = node.nodeType;
			if (1 === nodeType || 3 === nodeType) break;
			if (8 === nodeType) {
				nodeType = node.data;
				if ("$" === nodeType || "$!" === nodeType || "$?" === nodeType || "$~" === nodeType || "&" === nodeType || "F!" === nodeType || "F" === nodeType) break;
				if ("/$" === nodeType || "/&" === nodeType) return null;
			}
		}
		return node;
	}
	var previousHydratableOnEnteringScopedSingleton = null;
	function getNextHydratableInstanceAfterHydrationBoundary(hydrationInstance) {
		hydrationInstance = hydrationInstance.nextSibling;
		for (var depth = 0; hydrationInstance;) {
			if (8 === hydrationInstance.nodeType) {
				var data = hydrationInstance.data;
				if ("/$" === data || "/&" === data) {
					if (0 === depth) return getNextHydratable(hydrationInstance.nextSibling);
					depth--;
				} else "$" !== data && "$!" !== data && "$?" !== data && "$~" !== data && "&" !== data || depth++;
			}
			hydrationInstance = hydrationInstance.nextSibling;
		}
		return null;
	}
	function getParentHydrationBoundary(targetInstance) {
		targetInstance = targetInstance.previousSibling;
		for (var depth = 0; targetInstance;) {
			if (8 === targetInstance.nodeType) {
				var data = targetInstance.data;
				if ("$" === data || "$!" === data || "$?" === data || "$~" === data || "&" === data) {
					if (0 === depth) return targetInstance;
					depth--;
				} else "/$" !== data && "/&" !== data || depth++;
			}
			targetInstance = targetInstance.previousSibling;
		}
		return null;
	}
	function setFocusIfFocusable(node, focusOptions) {
		function handleFocus() {
			didFocus = !0;
		}
		if (node.ownerDocument.activeElement === node) return !0;
		var didFocus = !1;
		try {
			node.ownerDocument.addEventListener("focus", handleFocus, !0), (node.focus || HTMLElement.prototype.focus).call(node, focusOptions);
		} finally {
			node.ownerDocument.removeEventListener("focus", handleFocus, !0);
		}
		return didFocus;
	}
	function requestPostPaintCallback(callback) {
		localRequestAnimationFrame(function() {
			localRequestAnimationFrame(function(time) {
				return callback(time);
			});
		});
	}
	function resolveSingletonInstance(type, props, rootContainerInstance) {
		props = getOwnerDocumentFromRootContainer(rootContainerInstance);
		switch (type) {
			case "html":
				type = props.documentElement;
				if (!type) throw Error(formatProdErrorMessage(452));
				return type;
			case "head":
				type = props.head;
				if (!type) throw Error(formatProdErrorMessage(453));
				return type;
			case "body":
				type = props.body;
				if (!type) throw Error(formatProdErrorMessage(454));
				return type;
			default: throw Error(formatProdErrorMessage(451));
		}
	}
	function releaseSingletonInstance(instance, type, props) {
		for (var propKey in props) {
			var propValue = props[propKey];
			props.hasOwnProperty(propKey) && null != propValue && setProp(instance, type, propKey, null, emptyProps, propValue);
		}
		null != props.dangerouslySetInnerHTML && (instance.textContent = "");
		instance.onclick === noop$1 && (instance.onclick = null);
		detachDeletedInstance(instance);
	}
	function clearSingletonPreambleContribution(instance) {
		for (var attributes = instance.attributes; attributes.length;) instance.removeAttributeNode(attributes[0]);
		detachDeletedInstance(instance);
	}
	var preloadPropsMap = /* @__PURE__ */ new Map();
	var preconnectsSet = /* @__PURE__ */ new Set();
	function getHoistableRoot(container) {
		if ("function" === typeof container.getRootNode) {
			var rootNode = container.getRootNode();
			if (9 === rootNode.nodeType || 11 === rootNode.nodeType) return rootNode;
		}
		return 9 === container.nodeType ? container : container.ownerDocument;
	}
	var previousDispatcher = ReactDOMSharedInternals.d;
	ReactDOMSharedInternals.d = {
		f: flushSyncWork,
		r: requestFormReset,
		D: prefetchDNS,
		C: preconnect,
		L: preload,
		m: preloadModule,
		X: preinitScript,
		S: preinitStyle,
		M: preinitModuleScript
	};
	function flushSyncWork() {
		var previousWasRendering = previousDispatcher.f(), wasRendering = flushSyncWork$1();
		return previousWasRendering || wasRendering;
	}
	function requestFormReset(form) {
		var formInst = getInstanceFromNode(form);
		null !== formInst && 5 === formInst.tag && "form" === formInst.type ? requestFormReset$1(formInst) : previousDispatcher.r(form);
	}
	var globalDocument = "undefined" === typeof document ? null : document;
	function preconnectAs(rel, href, crossOrigin) {
		var ownerDocument = globalDocument;
		if (ownerDocument && "string" === typeof href && href) {
			var limitedEscapedHref = escapeSelectorAttributeValueInsideDoubleQuotes(href);
			limitedEscapedHref = "link[rel=\"" + rel + "\"][href=\"" + limitedEscapedHref + "\"]";
			"string" === typeof crossOrigin && (limitedEscapedHref += "[crossorigin=\"" + crossOrigin + "\"]");
			preconnectsSet.has(limitedEscapedHref) || (preconnectsSet.add(limitedEscapedHref), rel = {
				rel,
				crossOrigin,
				href
			}, null === ownerDocument.querySelector(limitedEscapedHref) && (href = ownerDocument.createElement("link"), setInitialProperties(href, "link", rel), markNodeAsHoistable(href), ownerDocument.head.appendChild(href)));
		}
	}
	function prefetchDNS(href) {
		previousDispatcher.D(href);
		preconnectAs("dns-prefetch", href, null);
	}
	function preconnect(href, crossOrigin) {
		previousDispatcher.C(href, crossOrigin);
		preconnectAs("preconnect", href, crossOrigin);
	}
	function preload(href, as, options) {
		previousDispatcher.L(href, as, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && href && as) {
			var preloadSelector = "link[rel=\"preload\"][as=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(as) + "\"]";
			"image" === as ? options && options.imageSrcSet ? (preloadSelector += "[imagesrcset=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSrcSet) + "\"]", "string" === typeof options.imageSizes && (preloadSelector += "[imagesizes=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSizes) + "\"]")) : preloadSelector += "[href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]" : preloadSelector += "[href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]";
			var key = preloadSelector;
			switch (as) {
				case "style":
					key = getStyleKey(href);
					break;
				case "script": key = getScriptKey(href);
			}
			if (!(preloadPropsMap.has(key) || (href = assign({
				rel: "preload",
				href: "image" === as && options && options.imageSrcSet ? void 0 : href,
				as
			}, options), preloadPropsMap.set(key, href), null !== ownerDocument.querySelector(preloadSelector) || "style" === as && ownerDocument.querySelector(getStylesheetSelectorFromKey(key)) || "script" === as && ownerDocument.querySelector(getScriptSelectorFromKey(key))))) {
				var instance = ownerDocument.createElement("link");
				setInitialProperties(instance, "link", href);
				"style" === as && (instance[internalLoadPendingKey] = !0, instance.onload = instance.onerror = function() {
					clearPendingLoadOnNode(instance);
				});
				markNodeAsHoistable(instance);
				ownerDocument.head.appendChild(instance);
			}
		}
	}
	function preloadModule(href, options) {
		previousDispatcher.m(href, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && href) {
			var as = options && "string" === typeof options.as ? options.as : "script", preloadSelector = "link[rel=\"modulepreload\"][as=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(as) + "\"][href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]", key = preloadSelector;
			switch (as) {
				case "audioworklet":
				case "paintworklet":
				case "serviceworker":
				case "sharedworker":
				case "worker":
				case "script": key = getScriptKey(href);
			}
			if (!preloadPropsMap.has(key) && (href = assign({
				rel: "modulepreload",
				href
			}, options), preloadPropsMap.set(key, href), null === ownerDocument.querySelector(preloadSelector))) {
				switch (as) {
					case "audioworklet":
					case "paintworklet":
					case "serviceworker":
					case "sharedworker":
					case "worker":
					case "script": if (ownerDocument.querySelector(getScriptSelectorFromKey(key))) return;
				}
				as = ownerDocument.createElement("link");
				setInitialProperties(as, "link", href);
				markNodeAsHoistable(as);
				ownerDocument.head.appendChild(as);
			}
		}
	}
	function preinitStyle(href, precedence, options) {
		previousDispatcher.S(href, precedence, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && href) {
			var styles = getResourcesFromRoot(ownerDocument).hoistableStyles, key = getStyleKey(href);
			precedence = precedence || "default";
			var resource = styles.get(key);
			if (!resource) {
				var state = {
					loading: 0,
					preload: null
				};
				if (resource = ownerDocument.querySelector(getStylesheetSelectorFromKey(key))) state.loading = 5;
				else {
					href = assign({
						rel: "stylesheet",
						href,
						"data-precedence": precedence
					}, options);
					(options = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(href, options);
					var link = resource = ownerDocument.createElement("link");
					markNodeAsHoistable(link);
					setInitialProperties(link, "link", href);
					link._p = new Promise(function(resolve, reject) {
						link.onload = resolve;
						link.onerror = reject;
					});
					link.addEventListener("load", function() {
						state.loading |= 1;
					});
					link.addEventListener("error", function() {
						state.loading |= 2;
					});
					state.loading |= 4;
					insertStylesheet(resource, precedence, ownerDocument);
				}
				resource = {
					type: "stylesheet",
					instance: resource,
					count: 1,
					state
				};
				styles.set(key, resource);
			}
		}
	}
	function preinitScript(src, options) {
		previousDispatcher.X(src, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && src) {
			var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
			resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({
				src,
				async: !0
			}, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
				type: "script",
				instance: resource,
				count: 1,
				state: null
			}, scripts.set(key, resource));
		}
	}
	function preinitModuleScript(src, options) {
		previousDispatcher.M(src, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && src) {
			var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
			resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({
				src,
				async: !0,
				type: "module"
			}, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
				type: "script",
				instance: resource,
				count: 1,
				state: null
			}, scripts.set(key, resource));
		}
	}
	function getResource(type, currentProps, pendingProps, currentResource) {
		var JSCompiler_inline_result = (JSCompiler_inline_result = rootInstanceStackCursor.current) ? getHoistableRoot(JSCompiler_inline_result) : null;
		if (!JSCompiler_inline_result) throw Error(formatProdErrorMessage(446));
		switch (type) {
			case "meta":
			case "title": return null;
			case "style": return "string" === typeof pendingProps.precedence && "string" === typeof pendingProps.href ? (pendingProps = getStyleKey(pendingProps.href), currentProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, currentResource = currentProps.get(pendingProps), currentResource || (currentResource = {
				type: "style",
				instance: null,
				count: 0,
				state: null
			}, currentProps.set(pendingProps, currentResource)), currentResource) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			case "link":
				if ("stylesheet" === pendingProps.rel && "string" === typeof pendingProps.href && "string" === typeof pendingProps.precedence) {
					type = getStyleKey(pendingProps.href);
					var styles$268 = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, resource$269 = styles$268.get(type);
					resource$269 || (JSCompiler_inline_result = JSCompiler_inline_result.ownerDocument || JSCompiler_inline_result, resource$269 = {
						type: "stylesheet",
						instance: null,
						count: 0,
						state: {
							loading: 0,
							preload: null
						}
					}, styles$268.set(type, resource$269), (styles$268 = JSCompiler_inline_result.querySelector(getStylesheetSelectorFromKey(type))) ? styles$268._p || (resource$269.instance = styles$268, resource$269.state.loading = 5) : (styles$268 = preloadPropsMap.get(type), styles$268 || (styles$268 = {
						rel: "preload",
						as: "style",
						href: pendingProps.href,
						crossOrigin: pendingProps.crossOrigin,
						integrity: pendingProps.integrity,
						media: pendingProps.media,
						hrefLang: pendingProps.hrefLang,
						referrerPolicy: pendingProps.referrerPolicy
					}, preloadPropsMap.set(type, styles$268)), preloadStylesheet(JSCompiler_inline_result, type, styles$268, resource$269.state)));
					if (currentProps && null === currentResource) throw Error(formatProdErrorMessage(528, ""));
					return resource$269;
				}
				if (currentProps && null !== currentResource) throw Error(formatProdErrorMessage(529, ""));
				return null;
			case "script": return currentProps = pendingProps.async, pendingProps = pendingProps.src, "string" === typeof pendingProps && currentProps && "function" !== typeof currentProps && "symbol" !== typeof currentProps ? (pendingProps = getScriptKey(pendingProps), currentProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableScripts, currentResource = currentProps.get(pendingProps), currentResource || (currentResource = {
				type: "script",
				instance: null,
				count: 0,
				state: null
			}, currentProps.set(pendingProps, currentResource)), currentResource) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			default: throw Error(formatProdErrorMessage(444, type));
		}
	}
	function getStyleKey(href) {
		return "href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"";
	}
	function getStylesheetSelectorFromKey(key) {
		return "link[rel=\"stylesheet\"][" + key + "]";
	}
	function stylesheetPropsFromRawProps(rawProps) {
		return assign({}, rawProps, {
			"data-precedence": rawProps.precedence,
			precedence: null
		});
	}
	function preloadStylesheet(ownerDocument, key, preloadProps, state) {
		if (key = ownerDocument.querySelector("link[rel=\"preload\"][as=\"style\"][" + key + "]")) {
			if (!0 !== key[internalLoadPendingKey]) {
				state.loading = 1;
				return;
			}
		} else key = ownerDocument.createElement("link"), key[internalLoadPendingKey] = !0, key.onload = key.onerror = clearPendingLoadOnNode.bind(null, key), setInitialProperties(key, "link", preloadProps), markNodeAsHoistable(key), ownerDocument.head.appendChild(key);
		state.preload = key;
		key.addEventListener("load", function() {
			return state.loading |= 1;
		});
		key.addEventListener("error", function() {
			return state.loading |= 2;
		});
	}
	function getScriptKey(src) {
		return "[src=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(src) + "\"]";
	}
	function getScriptSelectorFromKey(key) {
		return "script[async]" + key;
	}
	function acquireResource(hoistableRoot, resource, props) {
		resource.count++;
		if (null === resource.instance) switch (resource.type) {
			case "style":
				var instance = hoistableRoot.querySelector("style[data-href~=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(props.href) + "\"]");
				if (instance) return resource.instance = instance, markNodeAsHoistable(instance), instance;
				var styleProps = assign({}, props, {
					"data-href": props.href,
					"data-precedence": props.precedence,
					href: null,
					precedence: null
				});
				instance = (hoistableRoot.ownerDocument || hoistableRoot).createElement("style");
				markNodeAsHoistable(instance);
				setInitialProperties(instance, "style", styleProps);
				insertStylesheet(instance, props.precedence, hoistableRoot);
				return resource.instance = instance;
			case "stylesheet":
				styleProps = getStyleKey(props.href);
				var instance$274 = hoistableRoot.querySelector(getStylesheetSelectorFromKey(styleProps));
				if (instance$274) return resource.state.loading |= 4, resource.instance = instance$274, markNodeAsHoistable(instance$274), instance$274;
				instance = stylesheetPropsFromRawProps(props);
				(styleProps = preloadPropsMap.get(styleProps)) && adoptPreloadPropsForStylesheet(instance, styleProps);
				instance$274 = (hoistableRoot.ownerDocument || hoistableRoot).createElement("link");
				markNodeAsHoistable(instance$274);
				var linkInstance = instance$274;
				linkInstance._p = new Promise(function(resolve, reject) {
					linkInstance.onload = resolve;
					linkInstance.onerror = reject;
				});
				setInitialProperties(instance$274, "link", instance);
				resource.state.loading |= 4;
				insertStylesheet(instance$274, props.precedence, hoistableRoot);
				return resource.instance = instance$274;
			case "script":
				instance$274 = getScriptKey(props.src);
				if (styleProps = hoistableRoot.querySelector(getScriptSelectorFromKey(instance$274))) return resource.instance = styleProps, markNodeAsHoistable(styleProps), styleProps;
				instance = props;
				if (styleProps = preloadPropsMap.get(instance$274)) instance = assign({}, props), adoptPreloadPropsForScript(instance, styleProps);
				hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
				styleProps = hoistableRoot.createElement("script");
				markNodeAsHoistable(styleProps);
				setInitialProperties(styleProps, "link", instance);
				hoistableRoot.head.appendChild(styleProps);
				return resource.instance = styleProps;
			case "void": return null;
			default: throw Error(formatProdErrorMessage(443, resource.type));
		}
		else "stylesheet" === resource.type && 0 === (resource.state.loading & 4) && (instance = resource.instance, resource.state.loading |= 4, insertStylesheet(instance, props.precedence, hoistableRoot));
		return resource.instance;
	}
	function insertStylesheet(instance, precedence, root) {
		for (var nodes = root.querySelectorAll("link[rel=\"stylesheet\"][data-precedence],style[data-precedence]"), last = nodes.length ? nodes[nodes.length - 1] : null, prior = last, i = 0; i < nodes.length; i++) {
			var node = nodes[i];
			if (node.dataset.precedence === precedence) prior = node;
			else if (prior !== last) break;
		}
		prior ? prior.parentNode.insertBefore(instance, prior.nextSibling) : (precedence = 9 === root.nodeType ? root.head : root, precedence.insertBefore(instance, precedence.firstChild));
	}
	function adoptPreloadPropsForStylesheet(stylesheetProps, preloadProps) {
		stylesheetProps.crossOrigin ??= preloadProps.crossOrigin;
		stylesheetProps.referrerPolicy ??= preloadProps.referrerPolicy;
		stylesheetProps.title ??= preloadProps.title;
	}
	function adoptPreloadPropsForScript(scriptProps, preloadProps) {
		scriptProps.crossOrigin ??= preloadProps.crossOrigin;
		scriptProps.referrerPolicy ??= preloadProps.referrerPolicy;
		scriptProps.integrity ??= preloadProps.integrity;
	}
	var tagCaches = null;
	function getHydratableHoistableCache(type, keyAttribute, ownerDocument) {
		if (null === tagCaches) {
			var cache = /* @__PURE__ */ new Map();
			var caches = tagCaches = /* @__PURE__ */ new Map();
			caches.set(ownerDocument, cache);
		} else caches = tagCaches, cache = caches.get(ownerDocument), cache || (cache = /* @__PURE__ */ new Map(), caches.set(ownerDocument, cache));
		if (cache.has(type)) return cache;
		cache.set(type, null);
		ownerDocument = ownerDocument.getElementsByTagName(type);
		for (caches = 0; caches < ownerDocument.length; caches++) {
			var node = ownerDocument[caches];
			if (!(node[internalHoistableMarker] || node[internalInstanceKey] || "link" === type && "stylesheet" === node.getAttribute("rel")) && "http://www.w3.org/2000/svg" !== node.namespaceURI) {
				var nodeKey = node.getAttribute(keyAttribute) || "";
				nodeKey = type + nodeKey;
				var existing = cache.get(nodeKey);
				existing ? existing.push(node) : cache.set(nodeKey, [node]);
			}
		}
		return cache;
	}
	function mountHoistable(hoistableRoot, type, instance) {
		hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
		hoistableRoot.head.insertBefore(instance, "title" === type ? hoistableRoot.querySelector("head > title") : null);
	}
	function isHostHoistableType(type, props, hostContext) {
		if (1 === hostContext || null != props.itemProp) return !1;
		switch (type) {
			case "meta":
			case "title": return !0;
			case "style":
				if ("string" !== typeof props.precedence || "string" !== typeof props.href || "" === props.href) break;
				return !0;
			case "link":
				if ("string" !== typeof props.rel || "string" !== typeof props.href || "" === props.href || props.onLoad || props.onError) break;
				switch (props.rel) {
					case "stylesheet": return type = props.disabled, "string" === typeof props.precedence && null == type;
					default: return !0;
				}
			case "script": if (props.async && "function" !== typeof props.async && "symbol" !== typeof props.async && !props.onLoad && !props.onError && props.src && "string" === typeof props.src) return !0;
		}
		return !1;
	}
	function maySuspendCommit(type, props) {
		return "img" === type && null != props.src && "" !== props.src && null == props.onLoad && "lazy" !== props.loading;
	}
	function preloadResource(resource) {
		return "stylesheet" === resource.type && 0 === (resource.state.loading & 3) ? !1 : !0;
	}
	function estimateImageBytes(instance) {
		return (instance.width || 100) * (instance.height || 100) * ("number" === typeof devicePixelRatio ? devicePixelRatio : 1) * .25;
	}
	function suspendInstance(state, instance) {
		"function" === typeof instance.decode && (state.imgCount++, instance.complete || (state.imgBytes += estimateImageBytes(instance), state.suspenseyImages.push(instance)), state = onUnsuspendImg.bind(state), instance.decode().then(state, state));
	}
	function suspendResource(state, hoistableRoot, resource, props) {
		if ("stylesheet" === resource.type && ("string" !== typeof props.media || !1 !== matchMedia(props.media).matches) && 0 === (resource.state.loading & 4)) {
			if (null === resource.instance) {
				var key = getStyleKey(props.href), instance = hoistableRoot.querySelector(getStylesheetSelectorFromKey(key));
				if (instance) {
					hoistableRoot = instance._p;
					null !== hoistableRoot && "object" === typeof hoistableRoot && "function" === typeof hoistableRoot.then && (state.count++, state = onUnsuspend.bind(state), hoistableRoot.then(state, state));
					resource.state.loading |= 4;
					resource.instance = instance;
					markNodeAsHoistable(instance);
					return;
				}
				instance = hoistableRoot.ownerDocument || hoistableRoot;
				props = stylesheetPropsFromRawProps(props);
				(key = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(props, key);
				instance = instance.createElement("link");
				markNodeAsHoistable(instance);
				var linkInstance = instance;
				linkInstance._p = new Promise(function(resolve, reject) {
					linkInstance.onload = resolve;
					linkInstance.onerror = reject;
				});
				setInitialProperties(instance, "link", props);
				resource.instance = instance;
			}
			null === state.stylesheets && (state.stylesheets = /* @__PURE__ */ new Map());
			state.stylesheets.set(resource, hoistableRoot);
			(hoistableRoot = resource.state.preload) && 0 === (resource.state.loading & 3) && (state.count++, resource = onUnsuspend.bind(state), hoistableRoot.addEventListener("load", resource), hoistableRoot.addEventListener("error", resource));
		}
	}
	var estimatedBytesWithinLimit = 0;
	function waitForCommitToBeReady(state, timeoutOffset) {
		state.stylesheets && 0 === state.count && insertSuspendedStylesheets(state, state.stylesheets);
		return 0 < state.count || 0 < state.imgCount ? function(commit) {
			var stylesheetTimer = setTimeout(function() {
				state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets);
				if (state.unsuspend) {
					var unsuspend = state.unsuspend;
					state.unsuspend = null;
					unsuspend();
				}
			}, 6e4 + timeoutOffset);
			0 < state.imgBytes && 0 === estimatedBytesWithinLimit && (estimatedBytesWithinLimit = 62500 * estimateBandwidth());
			var imgTimer = setTimeout(function() {
				state.waitingForImages = !1;
				if (0 === state.count && (state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets), state.unsuspend)) {
					var unsuspend = state.unsuspend;
					state.unsuspend = null;
					unsuspend();
				}
			}, (state.imgBytes > estimatedBytesWithinLimit ? 50 : 800) + timeoutOffset);
			state.unsuspend = commit;
			return function() {
				state.unsuspend = null;
				clearTimeout(stylesheetTimer);
				clearTimeout(imgTimer);
			};
		} : null;
	}
	function checkIfFullyUnsuspended(state) {
		if (0 === state.count && (0 === state.imgCount || !state.waitingForImages)) {
			if (state.stylesheets) insertSuspendedStylesheets(state, state.stylesheets);
			else if (state.unsuspend) {
				var unsuspend = state.unsuspend;
				state.unsuspend = null;
				unsuspend();
			}
		}
	}
	function onUnsuspend() {
		this.count--;
		checkIfFullyUnsuspended(this);
	}
	function onUnsuspendImg() {
		this.imgCount--;
		checkIfFullyUnsuspended(this);
	}
	var precedencesByRoot = null;
	function insertSuspendedStylesheets(state, resources) {
		state.stylesheets = null;
		null !== state.unsuspend && (state.count++, precedencesByRoot = /* @__PURE__ */ new Map(), resources.forEach(insertStylesheetIntoRoot, state), precedencesByRoot = null, onUnsuspend.call(state));
	}
	function insertStylesheetIntoRoot(root, resource) {
		if (!(resource.state.loading & 4)) {
			var precedences = precedencesByRoot.get(root);
			if (precedences) var last = precedences.get(null);
			else {
				precedences = /* @__PURE__ */ new Map();
				precedencesByRoot.set(root, precedences);
				for (var nodes = root.querySelectorAll("link[data-precedence],style[data-precedence]"), i = 0; i < nodes.length; i++) {
					var node = nodes[i];
					if ("LINK" === node.nodeName || "not all" !== node.getAttribute("media")) precedences.set(node.dataset.precedence, node), last = node;
				}
				last && precedences.set(null, last);
			}
			nodes = resource.instance;
			node = nodes.getAttribute("data-precedence");
			i = precedences.get(node) || last;
			i === last && precedences.set(null, nodes);
			precedences.set(node, nodes);
			this.count++;
			last = onUnsuspend.bind(this);
			nodes.addEventListener("load", last);
			nodes.addEventListener("error", last);
			i ? i.parentNode.insertBefore(nodes, i.nextSibling) : (root = 9 === root.nodeType ? root.head : root, root.insertBefore(nodes, root.firstChild));
			resource.state.loading |= 4;
		}
	}
	var HostTransitionContext = {
		$$typeof: REACT_CONTEXT_TYPE,
		Provider: null,
		Consumer: null,
		_currentValue: sharedNotPendingObject,
		_currentValue2: sharedNotPendingObject,
		_threadCount: 0
	};
	function FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState) {
		this.tag = 1;
		this.containerInfo = containerInfo;
		this.pingCache = this.current = this.pendingChildren = null;
		this.timeoutHandle = -1;
		this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null;
		this.callbackPriority = 0;
		this.expirationTimes = createLaneMap(-1);
		this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0;
		this.entanglements = createLaneMap(0);
		this.hiddenUpdates = createLaneMap(null);
		this.identifierPrefix = identifierPrefix;
		this.onUncaughtError = onUncaughtError;
		this.onCaughtError = onCaughtError;
		this.onRecoverableError = onRecoverableError;
		this.pooledCache = null;
		this.pooledCacheLanes = 0;
		this.formState = formState;
		this.transitionTypes = null;
		this.incompleteTransitions = /* @__PURE__ */ new Map();
	}
	function createFiberRoot(containerInfo, tag, hydrate, initialChildren, hydrationCallbacks, isStrictMode, identifierPrefix, formState, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator) {
		containerInfo = new FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState);
		tag = 1;
		!0 === isStrictMode && (tag |= 24);
		isStrictMode = createFiberImplClass(3, null, null, tag);
		containerInfo.current = isStrictMode;
		isStrictMode.stateNode = containerInfo;
		tag = createCache();
		tag.refCount++;
		containerInfo.pooledCache = tag;
		tag.refCount++;
		isStrictMode.memoizedState = {
			element: initialChildren,
			isDehydrated: hydrate,
			cache: tag
		};
		initializeUpdateQueue(isStrictMode);
		return containerInfo;
	}
	function getContextForSubtree(parentComponent) {
		if (!parentComponent) return emptyContextObject;
		parentComponent = emptyContextObject;
		return parentComponent;
	}
	function updateContainerImpl(rootFiber, lane, element, container, parentComponent, callback) {
		parentComponent = getContextForSubtree(parentComponent);
		null === container.context ? container.context = parentComponent : container.pendingContext = parentComponent;
		container = createUpdate(lane);
		container.payload = { element };
		callback = void 0 === callback ? null : callback;
		null !== callback && (container.callback = callback);
		element = enqueueUpdate(rootFiber, container, lane);
		null !== element && (scheduleUpdateOnFiber(element, rootFiber, lane), entangleTransitions(element, rootFiber, lane));
	}
	function markRetryLaneImpl(fiber, retryLane) {
		fiber = fiber.memoizedState;
		if (null !== fiber && null !== fiber.dehydrated) {
			var a = fiber.retryLane;
			fiber.retryLane = 0 !== a && a < retryLane ? a : retryLane;
		}
	}
	function markRetryLaneIfNotHydrated(fiber, retryLane) {
		markRetryLaneImpl(fiber, retryLane);
		(fiber = fiber.alternate) && markRetryLaneImpl(fiber, retryLane);
	}
	function attemptContinuousHydration(fiber) {
		if (13 === fiber.tag || 31 === fiber.tag) {
			var root = enqueueConcurrentRenderForLane(fiber, 67108864);
			null !== root && scheduleUpdateOnFiber(root, fiber, 67108864);
			markRetryLaneIfNotHydrated(fiber, 67108864);
		}
	}
	function attemptHydrationAtCurrentPriority(fiber) {
		if (13 === fiber.tag || 31 === fiber.tag) {
			var lane = requestUpdateLane();
			lane = getBumpedLaneForHydrationByLane(lane);
			var root = enqueueConcurrentRenderForLane(fiber, lane);
			null !== root && scheduleUpdateOnFiber(root, fiber, lane);
			markRetryLaneIfNotHydrated(fiber, lane);
		}
	}
	var _enabled = !0;
	function dispatchDiscreteEvent(domEventName, eventSystemFlags, container, nativeEvent) {
		var prevTransition = ReactSharedInternals.T;
		ReactSharedInternals.T = null;
		var previousPriority = ReactDOMSharedInternals.p;
		try {
			ReactDOMSharedInternals.p = 2, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
		} finally {
			ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
		}
	}
	function dispatchContinuousEvent(domEventName, eventSystemFlags, container, nativeEvent) {
		var prevTransition = ReactSharedInternals.T;
		ReactSharedInternals.T = null;
		var previousPriority = ReactDOMSharedInternals.p;
		try {
			ReactDOMSharedInternals.p = 8, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
		} finally {
			ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
		}
	}
	function dispatchEvent(domEventName, eventSystemFlags, targetContainer, nativeEvent) {
		if (_enabled) {
			var blockedOn = findInstanceBlockingEvent(nativeEvent);
			if (null === blockedOn) dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer), clearIfContinuousEvent(domEventName, nativeEvent);
			else if (queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)) nativeEvent.stopPropagation();
			else if (clearIfContinuousEvent(domEventName, nativeEvent), eventSystemFlags & 4 && -1 < discreteReplayableEvents.indexOf(domEventName)) {
				for (; null !== blockedOn;) {
					var fiber = getInstanceFromNode(blockedOn);
					if (null !== fiber) switch (fiber.tag) {
						case 3:
							fiber = fiber.stateNode;
							if (fiber.current.memoizedState.isDehydrated) {
								var lanes = getHighestPriorityLanes(fiber.pendingLanes);
								if (0 !== lanes) {
									var root = fiber;
									root.pendingLanes |= 2;
									for (root.entangledLanes |= 2; lanes;) {
										var lane = 1 << 31 - clz32(lanes);
										root.entanglements[1] |= lane;
										lanes &= ~lane;
									}
									ensureRootIsScheduled(fiber);
									0 === (executionContext & 6) && (workInProgressRootRenderTargetTime = now() + 500, flushSyncWorkAcrossRoots_impl(0, !1));
								}
							}
							break;
						case 31:
						case 13: root = enqueueConcurrentRenderForLane(fiber, 2), null !== root && scheduleUpdateOnFiber(root, fiber, 2), flushSyncWork$1(), markRetryLaneIfNotHydrated(fiber, 2);
					}
					fiber = findInstanceBlockingEvent(nativeEvent);
					null === fiber && dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer);
					if (fiber === blockedOn) break;
					blockedOn = fiber;
				}
				null !== blockedOn && nativeEvent.stopPropagation();
			} else dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, null, targetContainer);
		}
	}
	function findInstanceBlockingEvent(nativeEvent) {
		nativeEvent = getEventTarget(nativeEvent);
		return findInstanceBlockingTarget(nativeEvent);
	}
	var return_targetInst = null;
	function findInstanceBlockingTarget(targetNode) {
		return_targetInst = null;
		targetNode = getClosestInstanceFromNode(targetNode);
		if (null !== targetNode) {
			var nearestMounted = getNearestMountedFiber(targetNode);
			if (null === nearestMounted) targetNode = null;
			else {
				var tag = nearestMounted.tag;
				if (13 === tag) {
					targetNode = getSuspenseInstanceFromFiber(nearestMounted);
					if (null !== targetNode) return targetNode;
					targetNode = null;
				} else if (31 === tag) {
					targetNode = getActivityInstanceFromFiber(nearestMounted);
					if (null !== targetNode) return targetNode;
					targetNode = null;
				} else if (3 === tag) {
					if (nearestMounted.stateNode.current.memoizedState.isDehydrated) return 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
					targetNode = null;
				} else nearestMounted !== targetNode && (targetNode = null);
			}
		}
		return_targetInst = targetNode;
		return null;
	}
	function getEventPriority(domEventName) {
		switch (domEventName) {
			case "beforetoggle":
			case "cancel":
			case "click":
			case "close":
			case "contextmenu":
			case "copy":
			case "cut":
			case "auxclick":
			case "dblclick":
			case "dragend":
			case "dragstart":
			case "drop":
			case "focusin":
			case "focusout":
			case "input":
			case "invalid":
			case "keydown":
			case "keypress":
			case "keyup":
			case "mousedown":
			case "mouseup":
			case "paste":
			case "pause":
			case "play":
			case "pointercancel":
			case "pointerdown":
			case "pointerup":
			case "ratechange":
			case "reset":
			case "seeked":
			case "submit":
			case "toggle":
			case "touchcancel":
			case "touchend":
			case "touchstart":
			case "volumechange":
			case "change":
			case "selectionchange":
			case "textInput":
			case "compositionstart":
			case "compositionend":
			case "compositionupdate":
			case "beforeblur":
			case "afterblur":
			case "beforeinput":
			case "blur":
			case "fullscreenchange":
			case "fullscreenerror":
			case "focus":
			case "hashchange":
			case "popstate":
			case "select":
			case "selectstart": return 2;
			case "drag":
			case "dragenter":
			case "dragexit":
			case "dragleave":
			case "dragover":
			case "mousemove":
			case "mouseout":
			case "mouseover":
			case "pointermove":
			case "pointerout":
			case "pointerover":
			case "resize":
			case "scroll":
			case "touchmove":
			case "wheel":
			case "mouseenter":
			case "mouseleave":
			case "pointerenter":
			case "pointerleave": return 8;
			case "message": switch (getCurrentPriorityLevel()) {
				case ImmediatePriority: return 2;
				case UserBlockingPriority: return 8;
				case NormalPriority$1:
				case LowPriority: return 32;
				case IdlePriority: return 268435456;
				default: return 32;
			}
			default: return 32;
		}
	}
	var hasScheduledReplayAttempt = !1;
	var queuedFocus = null;
	var queuedDrag = null;
	var queuedMouse = null;
	var queuedPointers = /* @__PURE__ */ new Map();
	var queuedPointerCaptures = /* @__PURE__ */ new Map();
	var queuedExplicitHydrationTargets = [];
	var discreteReplayableEvents = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
	function clearIfContinuousEvent(domEventName, nativeEvent) {
		switch (domEventName) {
			case "focusin":
			case "focusout":
				queuedFocus = null;
				break;
			case "dragenter":
			case "dragleave":
				queuedDrag = null;
				break;
			case "mouseover":
			case "mouseout":
				queuedMouse = null;
				break;
			case "pointerover":
			case "pointerout":
				queuedPointers.delete(nativeEvent.pointerId);
				break;
			case "gotpointercapture":
			case "lostpointercapture": queuedPointerCaptures.delete(nativeEvent.pointerId);
		}
	}
	function accumulateOrCreateContinuousQueuedReplayableEvent(existingQueuedEvent, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
		if (null === existingQueuedEvent || existingQueuedEvent.nativeEvent !== nativeEvent) return existingQueuedEvent = {
			blockedOn,
			domEventName,
			eventSystemFlags,
			nativeEvent,
			targetContainers: [targetContainer]
		}, null !== blockedOn && (blockedOn = getInstanceFromNode(blockedOn), null !== blockedOn && attemptContinuousHydration(blockedOn)), existingQueuedEvent;
		existingQueuedEvent.eventSystemFlags |= eventSystemFlags;
		blockedOn = existingQueuedEvent.targetContainers;
		null !== targetContainer && -1 === blockedOn.indexOf(targetContainer) && blockedOn.push(targetContainer);
		return existingQueuedEvent;
	}
	function queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
		switch (domEventName) {
			case "focusin": return queuedFocus = accumulateOrCreateContinuousQueuedReplayableEvent(queuedFocus, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
			case "dragenter": return queuedDrag = accumulateOrCreateContinuousQueuedReplayableEvent(queuedDrag, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
			case "mouseover": return queuedMouse = accumulateOrCreateContinuousQueuedReplayableEvent(queuedMouse, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
			case "pointerover":
				var pointerId = nativeEvent.pointerId;
				queuedPointers.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointers.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent));
				return !0;
			case "gotpointercapture": return pointerId = nativeEvent.pointerId, queuedPointerCaptures.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointerCaptures.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)), !0;
		}
		return !1;
	}
	function attemptExplicitHydrationTarget(queuedTarget) {
		var targetInst = getClosestInstanceFromNode(queuedTarget.target);
		if (null !== targetInst) {
			var nearestMounted = getNearestMountedFiber(targetInst);
			if (null !== nearestMounted) {
				if (targetInst = nearestMounted.tag, 13 === targetInst) {
					if (targetInst = getSuspenseInstanceFromFiber(nearestMounted), null !== targetInst) {
						queuedTarget.blockedOn = targetInst;
						runWithPriority(queuedTarget.priority, function() {
							attemptHydrationAtCurrentPriority(nearestMounted);
						});
						return;
					}
				} else if (31 === targetInst) {
					if (targetInst = getActivityInstanceFromFiber(nearestMounted), null !== targetInst) {
						queuedTarget.blockedOn = targetInst;
						runWithPriority(queuedTarget.priority, function() {
							attemptHydrationAtCurrentPriority(nearestMounted);
						});
						return;
					}
				} else if (3 === targetInst && nearestMounted.stateNode.current.memoizedState.isDehydrated) {
					queuedTarget.blockedOn = 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
					return;
				}
			}
		}
		queuedTarget.blockedOn = null;
	}
	function attemptReplayContinuousQueuedEvent(queuedEvent) {
		if (null !== queuedEvent.blockedOn) return !1;
		for (var targetContainers = queuedEvent.targetContainers; 0 < targetContainers.length;) {
			var nextBlockedOn = findInstanceBlockingEvent(queuedEvent.nativeEvent);
			if (null === nextBlockedOn) {
				nextBlockedOn = queuedEvent.nativeEvent;
				var nativeEventClone = new nextBlockedOn.constructor(nextBlockedOn.type, nextBlockedOn);
				currentReplayingEvent = nativeEventClone;
				nextBlockedOn.target.dispatchEvent(nativeEventClone);
				currentReplayingEvent = null;
			} else return targetContainers = getInstanceFromNode(nextBlockedOn), null !== targetContainers && attemptContinuousHydration(targetContainers), queuedEvent.blockedOn = nextBlockedOn, !1;
			targetContainers.shift();
		}
		return !0;
	}
	function attemptReplayContinuousQueuedEventInMap(queuedEvent, key, map) {
		attemptReplayContinuousQueuedEvent(queuedEvent) && map.delete(key);
	}
	function replayUnblockedEvents() {
		hasScheduledReplayAttempt = !1;
		null !== queuedFocus && attemptReplayContinuousQueuedEvent(queuedFocus) && (queuedFocus = null);
		null !== queuedDrag && attemptReplayContinuousQueuedEvent(queuedDrag) && (queuedDrag = null);
		null !== queuedMouse && attemptReplayContinuousQueuedEvent(queuedMouse) && (queuedMouse = null);
		queuedPointers.forEach(attemptReplayContinuousQueuedEventInMap);
		queuedPointerCaptures.forEach(attemptReplayContinuousQueuedEventInMap);
	}
	function scheduleCallbackIfUnblocked(queuedEvent, unblocked) {
		queuedEvent.blockedOn === unblocked && (queuedEvent.blockedOn = null, hasScheduledReplayAttempt || (hasScheduledReplayAttempt = !0, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, replayUnblockedEvents)));
	}
	var lastScheduledReplayQueue = null;
	function scheduleReplayQueueIfNeeded(formReplayingQueue) {
		lastScheduledReplayQueue !== formReplayingQueue && (lastScheduledReplayQueue = formReplayingQueue, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, function() {
			lastScheduledReplayQueue === formReplayingQueue && (lastScheduledReplayQueue = null);
			for (var i = 0; i < formReplayingQueue.length; i += 3) {
				var form = formReplayingQueue[i], submitterOrAction = formReplayingQueue[i + 1], formData = formReplayingQueue[i + 2];
				if ("function" !== typeof submitterOrAction) if (null === findInstanceBlockingTarget(submitterOrAction || form)) continue;
				else break;
				var formInst = getInstanceFromNode(form);
				null !== formInst && (formReplayingQueue.splice(i, 3), i -= 3, startHostTransition(formInst, {
					pending: !0,
					data: formData,
					method: form.method,
					action: submitterOrAction
				}, submitterOrAction, formData));
			}
		}));
	}
	function retryIfBlockedOn(unblocked) {
		function unblock(queuedEvent) {
			return scheduleCallbackIfUnblocked(queuedEvent, unblocked);
		}
		null !== queuedFocus && scheduleCallbackIfUnblocked(queuedFocus, unblocked);
		null !== queuedDrag && scheduleCallbackIfUnblocked(queuedDrag, unblocked);
		null !== queuedMouse && scheduleCallbackIfUnblocked(queuedMouse, unblocked);
		queuedPointers.forEach(unblock);
		queuedPointerCaptures.forEach(unblock);
		for (var i = 0; i < queuedExplicitHydrationTargets.length; i++) {
			var queuedTarget = queuedExplicitHydrationTargets[i];
			queuedTarget.blockedOn === unblocked && (queuedTarget.blockedOn = null);
		}
		for (; 0 < queuedExplicitHydrationTargets.length && (i = queuedExplicitHydrationTargets[0], null === i.blockedOn);) attemptExplicitHydrationTarget(i), null === i.blockedOn && queuedExplicitHydrationTargets.shift();
		i = (unblocked.ownerDocument || unblocked).$$reactFormReplay;
		if (null != i) for (queuedTarget = 0; queuedTarget < i.length; queuedTarget += 3) {
			var form = i[queuedTarget], submitterOrAction = i[queuedTarget + 1], formProps = form[internalPropsKey] || null;
			if ("function" === typeof submitterOrAction) formProps || scheduleReplayQueueIfNeeded(i);
			else if (formProps) {
				var action = null;
				if (submitterOrAction && submitterOrAction.hasAttribute("formAction")) {
					if (form = submitterOrAction, formProps = submitterOrAction[internalPropsKey] || null) action = formProps.formAction;
					else if (null !== findInstanceBlockingTarget(form)) continue;
				} else action = formProps.action;
				"function" === typeof action ? i[queuedTarget + 1] = action : (i.splice(queuedTarget, 3), queuedTarget -= 3);
				scheduleReplayQueueIfNeeded(i);
			}
		}
	}
	function defaultOnDefaultTransitionIndicator() {
		function handleNavigate(event) {
			event.canIntercept && "react-transition" === event.info && event.intercept({
				handler: function() {
					return new Promise(function(resolve) {
						return pendingResolve = resolve;
					});
				},
				focusReset: "manual",
				scroll: "manual"
			});
		}
		function handleNavigateComplete() {
			null !== pendingResolve && (pendingResolve(), pendingResolve = null);
			isCancelled || setTimeout(startFakeNavigation, 20);
		}
		function startFakeNavigation() {
			if (!isCancelled && !navigation.transition) {
				var currentEntry = navigation.currentEntry;
				currentEntry && null != currentEntry.url && navigation.navigate(currentEntry.url, {
					state: currentEntry.getState(),
					info: "react-transition",
					history: "replace"
				});
			}
		}
		if ("object" === typeof navigation) {
			var isCancelled = !1, pendingResolve = null;
			navigation.addEventListener("navigate", handleNavigate);
			navigation.addEventListener("navigatesuccess", handleNavigateComplete);
			navigation.addEventListener("navigateerror", handleNavigateComplete);
			setTimeout(startFakeNavigation, 100);
			return function() {
				isCancelled = !0;
				navigation.removeEventListener("navigate", handleNavigate);
				navigation.removeEventListener("navigatesuccess", handleNavigateComplete);
				navigation.removeEventListener("navigateerror", handleNavigateComplete);
				null !== pendingResolve && (pendingResolve(), pendingResolve = null);
			};
		}
	}
	function ReactDOMRoot(internalRoot) {
		this._internalRoot = internalRoot;
	}
	ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render = function(children) {
		var root = this._internalRoot;
		if (null === root) throw Error(formatProdErrorMessage(409));
		updateContainerImpl(root.current, requestUpdateLane(), children, root, null, null);
	};
	ReactDOMHydrationRoot.prototype.unmount = ReactDOMRoot.prototype.unmount = function() {
		var root = this._internalRoot;
		if (null !== root) {
			this._internalRoot = null;
			var container = root.containerInfo;
			updateContainerImpl(root.current, 2, null, root, null, null);
			flushSyncWork$1();
			container[internalContainerInstanceKey] = null;
		}
	};
	function ReactDOMHydrationRoot(internalRoot) {
		this._internalRoot = internalRoot;
	}
	ReactDOMHydrationRoot.prototype.unstable_scheduleHydration = function(target) {
		if (target) {
			var updatePriority = resolveUpdatePriority();
			target = {
				blockedOn: null,
				target,
				priority: updatePriority
			};
			for (var i = 0; i < queuedExplicitHydrationTargets.length && 0 !== updatePriority && updatePriority < queuedExplicitHydrationTargets[i].priority; i++);
			queuedExplicitHydrationTargets.splice(i, 0, target);
			0 === i && attemptExplicitHydrationTarget(target);
		}
	};
	var isomorphicReactPackageVersion$jscomp$inline_2043 = React.version;
	if ("19.3.1" !== isomorphicReactPackageVersion$jscomp$inline_2043) throw Error(formatProdErrorMessage(527, isomorphicReactPackageVersion$jscomp$inline_2043, "19.3.1"));
	ReactDOMSharedInternals.findDOMNode = function(componentOrElement) {
		var fiber = componentOrElement._reactInternals;
		if (void 0 === fiber) {
			if ("function" === typeof componentOrElement.render) throw Error(formatProdErrorMessage(188));
			componentOrElement = Object.keys(componentOrElement).join(",");
			throw Error(formatProdErrorMessage(268, componentOrElement));
		}
		componentOrElement = findCurrentFiberUsingSlowPath(fiber);
		componentOrElement = null !== componentOrElement ? findCurrentHostFiberImpl(componentOrElement) : null;
		componentOrElement = null === componentOrElement ? null : componentOrElement.stateNode;
		return componentOrElement;
	};
	var internals$jscomp$inline_2586 = {
		bundleType: 0,
		version: "19.3.1",
		rendererPackageName: "react-dom",
		currentDispatcherRef: ReactSharedInternals,
		reconcilerVersion: "19.3.1"
	};
	if ("undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__) {
		var hook$jscomp$inline_2587 = __REACT_DEVTOOLS_GLOBAL_HOOK__;
		if (!hook$jscomp$inline_2587.isDisabled && hook$jscomp$inline_2587.supportsFiber) try {
			rendererID = hook$jscomp$inline_2587.inject(internals$jscomp$inline_2586), injectedHook = hook$jscomp$inline_2587;
		} catch (err) {}
	}
	exports.createRoot = function(container, options) {
		if (!isValidContainer(container)) throw Error(formatProdErrorMessage(299));
		var isStrictMode = !1, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError;
		null !== options && void 0 !== options && (!0 === options.unstable_strictMode && (isStrictMode = !0), void 0 !== options.identifierPrefix && (identifierPrefix = options.identifierPrefix), void 0 !== options.onUncaughtError && (onUncaughtError = options.onUncaughtError), void 0 !== options.onCaughtError && (onCaughtError = options.onCaughtError), void 0 !== options.onRecoverableError && (onRecoverableError = options.onRecoverableError));
		options = createFiberRoot(container, 1, !1, null, null, isStrictMode, identifierPrefix, null, onUncaughtError, onCaughtError, onRecoverableError, defaultOnDefaultTransitionIndicator);
		container[internalContainerInstanceKey] = options.current;
		listenToAllSupportedEvents(container);
		return new ReactDOMRoot(options);
	};
}));
// node_modules/react-dom/client.js
var require_client = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	function checkDCE() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
		try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
		} catch (err) {
			console.error(err);
		}
	}
	checkDCE();
	module.exports = require_react_dom_client_production();
}));
// node_modules/lucide-react/dist/esm/shared/src/utils.js
var import_react = /* @__PURE__ */ __toESM(require_react());
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var toKebabCase = (string) => string.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
var toCamelCase = (string) => string.replace(/^([A-Z])|[\s-_]+(\w)/g, (match, p1, p2) => p2 ? p2.toUpperCase() : p1.toLowerCase());
var toPascalCase = (string) => {
	const camelCase = toCamelCase(string);
	return camelCase.charAt(0).toUpperCase() + camelCase.slice(1);
};
var mergeClasses = (...classes) => classes.filter((className, index, array) => {
	return Boolean(className) && className.trim() !== "" && array.indexOf(className) === index;
}).join(" ").trim();
var hasA11yProp = (props) => {
	for (const prop in props) if (prop.startsWith("aria-") || prop === "role" || prop === "title") return true;
};
// node_modules/lucide-react/dist/esm/defaultAttributes.js
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var defaultAttributes = {
	xmlns: "http://www.w3.org/2000/svg",
	width: 24,
	height: 24,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 2,
	strokeLinecap: "round",
	strokeLinejoin: "round"
};
// node_modules/lucide-react/dist/esm/Icon.js
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Icon = (0, import_react.forwardRef)(({ color = "currentColor", size = 24, strokeWidth = 2, absoluteStrokeWidth, className = "", children, iconNode, ...rest }, ref) => (0, import_react.createElement)("svg", {
	ref,
	...defaultAttributes,
	width: size,
	height: size,
	stroke: color,
	strokeWidth: absoluteStrokeWidth ? Number(strokeWidth) * 24 / Number(size) : strokeWidth,
	className: mergeClasses("lucide", className),
	...!children && !hasA11yProp(rest) && { "aria-hidden": "true" },
	...rest
}, [...iconNode.map(([tag, attrs]) => (0, import_react.createElement)(tag, attrs)), ...Array.isArray(children) ? children : [children]]));
// node_modules/lucide-react/dist/esm/createLucideIcon.js
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var createLucideIcon = (iconName, iconNode) => {
	const Component = (0, import_react.forwardRef)(({ className, ...props }, ref) => (0, import_react.createElement)(Icon, {
		ref,
		iconNode,
		className: mergeClasses(`lucide-${toKebabCase(toPascalCase(iconName))}`, `lucide-${iconName}`, className),
		...props
	}));
	Component.displayName = toPascalCase(iconName);
	return Component;
};
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Check = createLucideIcon("check", [["path", {
	d: "M20 6 9 17l-5-5",
	key: "1gmf2c"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var CircleAlert = createLucideIcon("circle-alert", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "8",
		y2: "12",
		key: "1pkeuh"
	}],
	["line", {
		x1: "12",
		x2: "12.01",
		y1: "16",
		y2: "16",
		key: "4dfq90"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ExternalLink = createLucideIcon("external-link", [
	["path", {
		d: "M15 3h6v6",
		key: "1q9fwt"
	}],
	["path", {
		d: "M10 14 21 3",
		key: "gplh6r"
	}],
	["path", {
		d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
		key: "a6xqqp"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Lock = createLucideIcon("lock", [["rect", {
	width: "18",
	height: "11",
	x: "3",
	y: "11",
	rx: "2",
	ry: "2",
	key: "1w4ew1"
}], ["path", {
	d: "M7 11V7a5 5 0 0 1 10 0v4",
	key: "fwvmzm"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ShieldAlert = createLucideIcon("shield-alert", [
	["path", {
		d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
		key: "oel41y"
	}],
	["path", {
		d: "M12 8v4",
		key: "1got3b"
	}],
	["path", {
		d: "M12 16h.01",
		key: "1drbdi"
	}]
]);
var ru_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "Хранилище браузера переполнено: тяжёлые обои были сброшены, чтобы сохранить ваши закладки и заметки.",
		"closeNotification": "Закрыть уведомление",
		"closeWidgetAria": "Закрыть виджет",
		"workspacesAria": "Рабочие пространства",
		"privacyNormal": "100% локально • Без аккаунтов • Без слежки",
		"privacyOffline": "Автономный режим • Без сети"
	},
	search: {
		"placeholder": "Поиск в {engine} или фильтр по закладкам и вкладкам...",
		"switchEngine": "Сменить поисковую систему",
		"clearSearch": "Очистить поиск",
		"matchesBookmarks": "Закладки Speed Dial",
		"matchesTabs": "Открытые вкладки браузера",
		"openSite": "Перейти",
		"switchTab": "Переключиться",
		"pressEnter": "Enter — искать в {engine}"
	},
	workspaces: {
		"add": "Новое пространство",
		"rename": "Переименовать пространство",
		"delete": "Удалить пространство",
		"promptName": "Название пространства:",
		"cannotDeleteLast": "Нельзя удалить единственное пространство",
		"movedItemToast": "Перемещено в «{name}»",
		"trashName": "Корзина",
		"emptyTrashBtn": "Очистить корзину"
	},
	speedDial: {
		"addTile": "Добавить",
		"addBookmarkTitle": "Новая закладка",
		"editBookmarkTitle": "Редактировать закладку",
		"createFolderTitle": "Новая папка",
		"titleLabel": "Название",
		"urlLabel": "Адрес сайта (URL)",
		"customIconLabel": "Иконка сайта (автоподгрузка)",
		"autoIconStatus": "Авто-иконка сайта",
		"customIconStatus": "Загружена своя иконка",
		"uploadImage": "Загрузить картинку",
		"clearIcon": "Вернуть авто-иконку сайта",
		"save": "Сохранить",
		"cancel": "Отмена",
		"delete": "Удалить",
		"openInNewTab": "Открыть в новой вкладке",
		"edit": "Изменить",
		"createFolder": "Создать папку",
		"moveOutOfFolder": "Вынести из папки",
		"emptyWorkspace": "В этом пространстве пока нет закладок",
		"emptyWorkspaceCta": "Добавить первую закладку",
		"folderItemsCount": "Объектов: {count}",
		"dropToFolderHint": "Перетащите одну плитку на другую, чтобы объединить их в папку",
		"folderNameAria": "Название папки",
		"folderPlaceholder": "Работа / Проекты",
		"autoFaviconPrompt": "Введите адрес сайта для автоподгрузки",
		"workspaceSubheaderHint": "Перетаскивайте плитки для порядка или на вкладки сверху",
		"importFromBrowserBtn": "Импорт из браузера",
		"addBtn": "+ Добавить"
	},
	tabs: {
		"buttonLabel": "Открытые вкладки",
		"panelTitle": "Менеджер вкладок",
		"closePanelAria": "Закрыть панель вкладок",
		"searchPlaceholder": "Быстрый фильтр по открытым вкладкам...",
		"openTabsSection": "Открытые сейчас ({count})",
		"recentlyClosedSection": "Недавно закрытые",
		"addToSpeedDial": "В Speed Dial",
		"addedToSpeedDial": "Добавлено",
		"switchToTab": "Перейти на вкладку",
		"closeTab": "Закрыть вкладку",
		"restoreTab": "Восстановить",
		"noMatchingTabs": "Вкладки по запросу не найдены",
		"demoBadge": "Демо-режим превью (без API вкладок браузера)",
		"openCountSummary": "Открыто: {count}",
		"duplicatesCountSummary": "Дубликатов: {count}",
		"removeDuplicates": "Убрать дубли",
		"removedDuplicatesNotice": "Закрыто дубликатов: {count}",
		"noDuplicatesNotice": "Дубликатов не найдено",
		"exportAllToDesktop": "Выгрузить вкладки на рабочий стол",
		"exportAllResultNotice": "Выгружено вкладок на рабочий стол: {count}",
		"exportAllAlreadySavedNotice": "Все открытые вкладки уже добавлены на рабочий стол"
	},
	contextMenu: {
		"open": "Открыть сайт",
		"openNewTab": "Открыть в новой вкладке",
		"edit": "Редактировать...",
		"delete": "Удалить",
		"addBookmark": "Добавить закладку...",
		"addFolder": "Создать папку...",
		"openTabs": "Открытые вкладки",
		"settings": "Настройки Nexus Tab...",
		"restoreFromTrash": "Восстановить из корзины",
		"deletePermanently": "Удалить навсегда"
	},
	settings: /* @__PURE__ */ JSON.parse("{\"title\":\"Системные настройки\",\"closeSettings\":\"Закрыть настройки\",\"tabs\":{\"appearance\":\"Основные\",\"messengers\":\"Панель мессенджеров\",\"bookmarks\":\"Закладки и поиск\",\"widgets\":\"Виджеты\",\"data\":\"Данные и перенос\",\"about\":\"О расширении\"},\"shortcuts\":{\"title\":\"Горячие клавиши\",\"quickSwitcher\":\"Быстрый переключатель вкладок\",\"searchEverywhere\":\"Поиск везде\",\"newTab\":\"Новая вкладка\",\"closeOrCancel\":\"Закрыть окно / отменить перенос\",\"customizeInBrowserBtn\":\"Настроить сочетания в браузере\"},\"messengers\":{\"showDock\":\"Показывать нижнюю панель мессенджеров\",\"dockSize\":\"Размер иконок в панели мессенджеров\",\"sizeCompact\":\"Компактный\",\"sizeNormal\":\"Обычный\",\"sizeLarge\":\"Крупный\",\"listTitle\":\"Мессенджеры быстрого доступа\",\"addMessenger\":\"Добавить свой мессенджер\",\"customizeIcon\":\"Настроить иконку и цвет\",\"resetItemDefault\":\"Сбросить по умолчанию\",\"resetAllDock\":\"Восстановить стандартный набор (WhatsApp, WeChat, Telegram, MAX)\",\"moveLeft\":\"Переместить влево\",\"moveRight\":\"Переместить вправо\",\"deleteItemAria\":\"Удалить {name}\",\"enableItemAria\":\"Включить {name}\"},\"appearance\":{\"theme\":\"Тема оформления\",\"themeLight\":\"Светлая\",\"themeDark\":\"Тёмная\",\"themeAuto\":\"Авто (системная)\",\"themes\":{\"auto\":\"Auto (Системная)\",\"macos-light\":\"Светлая\",\"macos-dark\":\"Тёмная\",\"amoled-obsidian\":\"AMOLED Obsidian\",\"nordic-frost\":\"Nordic Frost\",\"sonoma-dusk\":\"Тёплый закат\",\"evergreen\":\"Evergreen (Тёмный лес)\",\"midnight-indigo\":\"Midnight Indigo\",\"warm-paper\":\"Warm Paper (Тёплый песок)\",\"graphite-mono\":\"Graphite Mono\"},\"accentColor\":\"Акцентный цвет\",\"accents\":{\"theme\":\"По умолчанию (из темы)\",\"blue\":\"Синий\",\"purple\":\"Фиолетовый\",\"pink\":\"Розовый\",\"red\":\"Красный\",\"orange\":\"Оранжевый\",\"amber\":\"Янтарный\",\"green\":\"Зелёный\",\"graphite\":\"Графитовый\",\"custom\":\"Свой цвет\"},\"syncWallpaperWithTheme\":\"Синхронизировать обои с темой\",\"syncWallpaperHint\":\"Автоматически применять фирменный градиент темы (кроме загруженных фото-обоев)\",\"desktopTextColor\":\"Цвет текста на рабочем столе\",\"desktopTextAuto\":\"Авто (от темы)\",\"desktopTextLight\":\"Светлый\",\"desktopTextDark\":\"Тёмный\",\"wallpaper\":\"Обои рабочего стола\",\"customWallpaper\":\"Загрузить свои обои\",\"wallpaperFit\":\"Масштаб изображения\",\"wallpaperFitContainBlur\":\"Целиком + размытые края\",\"wallpaperFitContain\":\"Целиком (фон темы по краям)\",\"wallpaperFitCover\":\"Заполнить экран\",\"wallpaperPosX\":\"Смещение по горизонтали (X)\",\"wallpaperPosY\":\"Смещение по вертикали (Y)\",\"wallpaperInvalidMime\":\"Разрешены только PNG, JPEG или WebP (формат SVG заблокирован в целях безопасности).\",\"wallpaperTooLarge\":\"Файл обоев слишком большой (максимум 8 МБ).\",\"wallpaperLoadFailed\":\"Не удалось загрузить изображение обоев.\",\"solidColor\":\"Сплошной цвет\",\"themeTextureIntensity\":\"Насыщенность абстракции темы\",\"textureOff\":\"Выкл\",\"textureSoft\":\"Мягкая\",\"textureVivid\":\"Выраженная\",\"textureDisabledInSolidHint\":\"Отключено в режиме однотонного фона\",\"blur\":\"Размытие фона (Blur)\",\"dim\":\"Затемнение фона\",\"iconBackdrop\":\"Подложка иконок\",\"iconBackdropBorderless\":\"Без рамки\",\"iconBackdropGlass\":\"Матовое стекло\",\"iconBackdropHint\":\"В режиме «Без рамки» крупные логотипы лежат прямо на обоях, а матовое стекло подставляется только для мелких/прозрачных фавиконов и монограмм.\",\"tileSize\":\"Размер плиток\",\"sizeSmall\":\"Компактный\",\"sizeMedium\":\"Средний\",\"sizeLarge\":\"Крупный\",\"columns\":\"Колонок в сетке\",\"gap\":\"Отступы между плитками\",\"panelOpacity\":\"Прозрачность стеклянных панелей\",\"animations\":\"Плавные анимации интерфейса и погоды\",\"showLogo\":\"Показывать логотип Nexus Tab\",\"showClock\":\"Показывать часы и дату над поиском\",\"showTileDomain\":\"Показывать домен сайта под названием плитки\",\"showMessengerDock\":\"Показывать нижнюю панель мессенджеров\",\"resetAllPositions\":\"Сбросить расположение элементов\"},\"bookmarks\":{\"showSearch\":\"Показывать строку поиска\",\"resetSearchPosition\":\"Положение строки поиска\",\"resetSearchPositionBtn\":\"Вернуть наверх\",\"defaultEngine\":\"Поисковая система по умолчанию\",\"openInNewTab\":\"Открывать сайты и мессенджеры в новой вкладке\",\"openOnStartup\":\"Открывать Nexus Tab при запуске браузера\",\"openOnStartupHint\":\"Если браузер при старте открывает другую страницу, выберите «Открывать страницу новой вкладки» в настройках запуска браузера.\",\"switchToExistingTabForMessengers\":\"Переключаться на открытую вкладку для мессенджеров\",\"switchToExistingTabForBookmarks\":\"Переключаться на открытую вкладку для закладок\",\"autoFocusSearch\":\"Автофокус на поиске при открытии вкладки\",\"showTabManagerButton\":\"Показывать кнопку панели открытых вкладок\",\"refreshInterval\":\"Частота автообновления данных (погода / курсы)\",\"minutes\":\"{min} мин.\",\"dpiTitle\":\"Кнопка обхода блокировок (локальный DPI)\",\"dpiDescription\":\"Добавляет быстрый переключатель в правый нижний угол экрана. Он подключает браузер к программе обхода DPI, запущенной на вашем компьютере (127.0.0.1). Важно: если программа на ПК не запущена или указан другой порт, сайты не будут открываться — просто выключите кнопку обратно.\",\"showDpiButton\":\"Показывать кнопку DPI в правом нижнем углу\",\"dpiProtocol\":\"Протокол локального прокси\",\"dpiPort\":\"Локальный порт\",\"dpiHostLabel\":\"Локальный адрес\",\"dpiHint\":\"Укажите протокол и порт из настроек вашей программы на ПК (чаще всего SOCKS5 и порт 1080). Данные никуда не передаются — используется только адрес вашего компьютера.\",\"quickSwitcherTitle\":\"Быстрое переключение вкладок (Alt + Tab)\",\"quickSwitcherDesc\":\"Мгновенный переход между последними вкладками во всех окнах браузера поверх любой открытой страницы.\",\"quickSwitcherToggleLabel\":\"Мгновенный возврат к предыдущей вкладке\",\"quickSwitcherToggleDesc\":\"Переключает туда и обратно между двумя последними активными вкладками (работает даже на системных страницах).\",\"quickSwitcherOverlayLabel\":\"Окно списка открытых вкладок\",\"quickSwitcherOverlayDesc\":\"Открывает плавающий список вкладок по порядку использования с мгновенным поиском и закрытием по Del.\",\"quickSwitcherCustomizeBtn\":\"Настроить сочетания клавиш\",\"quickSwitcherWebPreviewHint\":\"Настройка сочетаний клавиш открывается на странице управления расширениями после установки Nexus Tab как расширения.\",\"rememberOpenTabs\":\"Память вкладок (предлагать восстановить после перезапуска)\",\"rememberOpenTabsHint\":\"Сохраняет список открытых вкладок локально (без режима инкогнито). Если браузер закроется случайно или пропадёт свет, при следующем запуске появится вопрос о восстановлении.\"},\"widgets\":{\"subtitle\":\"Все виджеты по умолчанию выключены для чистоты первого экрана. Включите нужные карточки ниже.\",\"opacityLabel\":\"Прозрачность карточек виджетов\",\"resetAllPositions\":\"Сбросить расположение элементов\",\"toggleWidgetAria\":\"Включить виджет {name}\",\"weatherTempUnitLabel\":\"Единицы измерения температуры\",\"weatherLocationModeLabel\":\"Определение города\",\"weatherLocationAuto\":\"Автоматически\",\"weatherLocationAutoHint\":\"По сети и геолокации браузера\",\"weatherLocationManual\":\"Вручную\",\"weatherLocationManualHint\":\"Поиск любого населённого пункта по всему миру\",\"weatherRefreshLocation\":\"Обновить местоположение\",\"weatherCurrentLocationLabel\":\"Выбранный населённый пункт\",\"weatherLocationAutoError\":\"Не удалось определить геопозицию. Проверьте разрешения браузера или выберите город вручную.\",\"weatherSearchLabel\":\"Поиск города, посёлка или села\",\"weatherManualPinnedBadge\":\"Закреплён вручную\",\"weatherAutoModeBadge\":\"Автоопределение\"},\"data\":{\"language\":\"Язык интерфейса\",\"strictOfflineMode\":\"Полный офлайн-режим (запретить все сетевые запросы)\",\"strictOfflineHint\":\"Отключает загрузку фавиконов из сети и автообновление виджетов погоды/курсов — используется только локальный кэш и встроенные иконки.\",\"exportJson\":\"Экспортировать полную копию (.json)\",\"importJson\":\"Восстановить из файла (.json / .html)\",\"importedStatus\":\"Импортировано!\",\"importErrorStatus\":\"Ошибка: повреждённый или неподдерживаемый файл\",\"migrationCenterTitle\":\"Перенос закладок и резервное копирование\",\"migrationCenterDesc\":\"Перенос из текущего браузера, стандартных закладок, файлов других расширений и резервных копий Nexus Tab\",\"openMigrationCenter\":\"Открыть мастер импорта\",\"autoBackupTitle\":\"Автосохранение резервной копии на диск\",\"autoBackupHint\":\"Укажите файл на отдельном диске (например, D:\\\\) или в локальной папке облачного хранилища. Расширение будет автоматически обновлять его при изменениях — после переустановки системы или смены браузера всё восстановится в один клик.\",\"autoBackupChoose\":\"Выбрать файл / папку для автобэкапа\",\"autoBackupChangeFile\":\"Сменить файл\",\"autoBackupActive\":\"Автобэкап активен\",\"autoBackupNeedsPermission\":\"После перезапуска браузера требуется подтвердить доступ к файлу\",\"autoBackupResume\":\"Возобновить автобэкап\",\"autoBackupDisconnect\":\"Отключить\",\"autoBackupUnsupported\":\"Автобэкап файла поддерживается в современных десктопных браузерах с доступом к файловой системе.\",\"autoBackupLastSaved\":\"Сохранено в {time}\",\"browserSyncTitle\":\"Синхронизация профиля браузера\",\"browserSyncDesc\":\"Закладки, темы, мессенджеры и настройки виджетов автоматически синхронизируются через профиль вашего браузера без регистрации.\",\"browserSyncSynced\":\"Синхронизировано\",\"browserSyncQuota\":\"Превышен лимит объёма синхронизации — уменьшите число закладок или используйте автобэкап на диск\",\"browserSyncUnavailable\":\"Работает после установки как расширение браузера\",\"syncRestoredToast\":\"Данные восстановлены из синхронизации браузера\",\"portableTitle\":\"Портативная копия (Всё в одном)\",\"portableDesc\":\"Включает закладки, папки, пространства, тему, акцент, мессенджеры, настройки и позиции виджетов.\",\"resetDefaults\":\"Сбросить настройки по умолчанию\",\"resetConfirm\":\"Сбросить все закладки и настройки к заводским?\",\"confirmYes\":\"Да\",\"extensionGuideTitle\":\"Сборка и установка расширения (Manifest V3)\",\"extensionStep1\":\"1. Соберите продакшн-бандл командой: npm install && npm run build\",\"extensionStep2\":\"2. Откройте страницу управления расширениями в браузере и включите «Режим разработчика» (Developer mode).\",\"extensionStep3\":\"3. Нажмите «Загрузить распакованное расширение» (Load unpacked) и выберите папку dist.\"}}"),
	messengerDock: {
		"dockAria": "Панель быстрого доступа к мессенджерам",
		"customizeTooltip": "Настроить мессенджеры",
		"customizeAria": "Настроить панель мессенджеров",
		"menuCustomizeIcon": "Настроить иконку и цвет...",
		"menuOpenNewTab": "Открыть в новой вкладке",
		"menuResetDefault": "Сбросить по умолчанию",
		"menuAddMessenger": "Добавить мессенджер...",
		"menuHideFromDock": "Скрыть из панели"
	},
	messengerEditor: {
		"dialogAria": "Настройка иконки мессенджера",
		"titleAdd": "Добавить свой мессенджер в Dock",
		"titleEdit": "Настройка мессенджера: {name}",
		"closeAria": "Закрыть редактор мессенджера",
		"addNewBtn": "Добавить",
		"defaultName": "Мессенджер",
		"modeVector": "Векторный SVG",
		"modeCustom": "Своя картинка",
		"modeFavicon": "Авто-фавикон",
		"bgGlassLabel": "Стекло темы",
		"moveLeftAria": "Переместить влево",
		"moveRightAria": "Переместить вправо",
		"resetBtn": "Сбросить",
		"deleteAria": "Удалить мессенджер",
		"sectionIconTitle": "1. Выбор иконки",
		"tabSvg": "SVG-значок",
		"tabFavicon": "Авто-фавикон",
		"tabCustom": "Своя картинка",
		"uploadCustomBtn": "Загрузить свою иконку (PNG / JPEG / WebP)",
		"faviconHint": "Используется автоподгрузка иконки сайта",
		"sectionBgTitle": "2. Цвет фона / плитки иконки",
		"glassTintBtn": "Стеклянный / в тон темы",
		"customBgAria": "Произвольный цвет фона",
		"customBgLabel": "Свой цвет",
		"sectionSymbolTitle": "3. Цвет SVG-значка (символа)",
		"symbolWhite": "Белый",
		"symbolDark": "Тёмный",
		"symbolAccent": "Акцент темы",
		"customSymbolAria": "Произвольный цвет символа",
		"customSymbolLabel": "Свой цвет",
		"nameLabel": "Название мессенджера",
		"urlLabel": "Веб-адрес (URL)",
		"showInDockLabel": "Показывать этот мессенджер в панели Dock",
		"closeBtn": "Закрыть",
		"addToDockBtn": "Добавить в Dock",
		"doneBtn": "Готово",
		"invalidUrlError": "Введите корректный веб-адрес с протоколом http:// или https://",
		"imageInvalidMime": "Разрешены только PNG, JPEG или WebP (SVG-файлы запрещены в целях безопасности).",
		"imageTooLarge": "Файл слишком большой (максимум 8 МБ).",
		"imageFailed": "Не удалось обработать изображение.",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "Чат",
			"phone": "Звонок",
			"mail": "Почта",
			"community": "Сообщество",
			"globe": "Веб-глобус"
		},
		"bgPresetLabels": {
			"whatsapp": "WhatsApp Зелёный",
			"wechat": "WeChat Изумрудный",
			"telegram": "Telegram Голубой",
			"max": "MAX Индиго",
			"blue": "Синий",
			"purple": "Фиолетовый",
			"pink": "Розовый",
			"orange": "Оранжевый",
			"slate": "Тёмный графит"
		}
	},
	migration: {
		"modalTitle": "Перенос закладок и резервное копирование",
		"modalSubtitle": "Импорт папок из текущего браузера, стандартных закладок (.html / .json), файлов других расширений и копий Nexus Tab",
		"sourceBrowserTitle": "Импортировать закладки из браузера",
		"sourceBrowserDesc": "Выбор папок из панели закладок и экспресс-панели текущего браузера",
		"sourceBrowserBtn": "Импортировать закладки из браузера",
		"sourceBrowserDenied": "Доступ к закладкам не предоставлен. Вы можете загрузить экспортированный файл ниже.",
		"sourceBrowserWebPreview": "Прямой доступ к закладкам работает при установке Nexus Tab как расширения браузера. Здесь вы можете загрузить файл (.html / .json).",
		"sourceFileTitle": "Загрузить из файла (.html / .json)",
		"sourceFileDesc": "Поддерживаются стандартные закладки браузеров, файлы других расширений визуальных закладок и резервные копии Nexus Tab",
		"sourceFileBtn": "Загрузить из файла (.html / .json)",
		"sourceFileDrop": "или перетащите файл сюда",
		"parseError": "Не удалось распознать файл или в нём нет безопасных http/https ссылок.",
		"detectedFormatLabel": "Распознан формат:",
		"formats": {
			"chrome-bookmarks": "Закладки текущего браузера",
			"netscape-html": "HTML-закладки (стандартный экспорт)",
			"speed-dial-2": "Визуальные закладки (JSON)",
			"fvd-speed-dial": "Визуальные закладки (JSON)",
			"group-speed-dial": "Сгруппированные закладки (JSON)",
			"toby-json": "Коллекции закладок (JSON)",
			"nexus-backup": "Полная резервная копия Nexus Tab"
		},
		"selectFoldersTitle": "Выберите папки для переноса",
		"selectAll": "Выбрать все",
		"deselectAll": "Снять все",
		"speedDialBadge": "Экспресс-панель",
		"linksCount": "Ссылок: {count}",
		"placementTitle": "Куда поместить закладки",
		"placementWorkspaces": "Создать отдельные пространства (вкладки) для каждой папки",
		"placementFolders": "Добавить как папки в текущее пространство",
		"mergeTitle": "Режим переноса",
		"mergeAppend": "Добавить к существующим",
		"mergeReplace": "Заменить текущие",
		"skipDuplicatesLabel": "Пропускать дубликаты URL",
		"previewTitle": "Предпросмотр импорта",
		"previewWorkspaces": "Пространств",
		"previewFolders": "Папок",
		"previewSites": "Сайтов",
		"previewDuplicates": "Пропущено дубликатов",
		"previewUnsafe": "Отфильтровано небезопасных URL",
		"backBtn": "Назад",
		"applyBtn": "Импортировать",
		"successTitle": "Импорт успешно завершён",
		"successHint": "Все импортированные сайты добавлены на рабочий стол и автоматически получили иконки.",
		"doneBtn": "Готово",
		"directBrowserSuccessToast": "Добавлено на стол: ссылок {bookmarks}, папок {folders}",
		"directBrowserNoNewToast": "Новых закладок не найдено — все ссылки уже на рабочем столе"
	},
	widgets: {
		"weather": {
			"name": "Погода",
			"description": "Текущая погода, ощущаемая температура, ветер, осадки и живая анимация",
			"cityPlaceholder": "Поиск города, посёлка или села (напр. Выборг, Токио)...",
			"locateMe": "Моё местоположение",
			"locating": "Определение координат...",
			"currentLocationFallback": "Моё местоположение",
			"savedCitiesTitle": "Избранные города",
			"searchResultsTitle": "Результаты поиска (Open-Meteo)",
			"searching": "Поиск населённых пунктов...",
			"noResults": "Населённые пункты не найдены",
			"offlineSearchDisabled": "Включён полный офлайн-режим. Отключите его в разделе «Данные и перенос», чтобы искать новые города.",
			"addToFavorites": "Сохранить в избранное",
			"removeFromFavorites": "Удалить из избранного",
			"changeLocation": "Выбрать город и страну",
			"closeCityPopoverAria": "Закрыть выбор города",
			"toggleUnitAria": "Переключить градусы Цельсия или Фаренгейта",
			"realWeatherAuto": "Авто (реальная)",
			"demoModeLabel": "Эффект:",
			"feelsLike": "Ощущается как",
			"wind": "Ветер",
			"windUnit": "м/с",
			"precipitation": "Осадки",
			"precipUnit": "мм",
			"updatedAt": "Обновлено в {time}",
			"refresh": "Обновить",
			"loading": "Загрузка метеоданных...",
			"offlineCached": "Офлайн (кэш)",
			"cacheTag": "(кэш)",
			"displayModeLabel": "Размер виджета погоды",
			"modeFull": "Полный",
			"modeMini": "Мини-режим",
			"switchToMini": "Свернуть в мини-режим",
			"switchToFull": "Развернуть в полный вид",
			"resetPosition": "Сбросить позицию по умолчанию",
			"dragHint": "Перетащите виджет в любое место экрана",
			"conditions": {
				"clear-day": "Ясно",
				"clear-night": "Ясная ночь",
				"partly-cloudy": "Переменная облачность",
				"cloudy": "Облачно",
				"fog": "Туман",
				"rain": "Дождь",
				"snow": "Снег",
				"storm": "Гроза"
			}
		},
		"calculator": {
			"name": "Калькулятор",
			"description": "Компактный калькулятор с поддержкой клавиатуры и историей",
			"history": "История вычислений",
			"clearHistory": "Очистить"
		},
		"notes": {
			"name": "Заметки",
			"description": "Быстрые локальные заметки с мгновенным автосохранением",
			"newNote": "Новая заметка",
			"searchPlaceholder": "Поиск по заметкам...",
			"emptyNotes": "Нет заметок. Создайте первую!",
			"copy": "Скопировать",
			"copied": "Скопировано",
			"delete": "Удалить заметку",
			"untitled": "Без названия"
		},
		"currency": {
			"name": "Курсы валют",
			"description": "Актуальные курсы USD, EUR, RUB, CNY, BTC/ETH и быстрый конвертер суммы",
			"baseCurrency": "Базовая валюта",
			"converterAmount": "Сумма для конвертации",
			"refresh": "Обновить курсы",
			"updatedAt": "Курс на {time}",
			"cachedBadge": "Кэш"
		}
	},
	popup: {
		"openHome": "Открыть Nexus Tab",
		"pageTitleLabel": "Название страницы",
		"pageUrlLabel": "Адрес сайта",
		"workspaceLabel": "Пространство",
		"folderLabel": "Папка",
		"rootGridOption": "Корневая сетка",
		"duplicateWarning": "Этот сайт уже добавлен в выбранное пространство",
		"addButton": "Добавить в Nexus Tab",
		"savedStatus": "Сохранено!",
		"restrictedPage": "Системные страницы браузера нельзя добавить в закладки",
		"restrictedHint": "Откройте любой обычный сайт (http или https), чтобы сохранить его на стартовую страницу.",
		"openHomeButton": "Перейти на стартовую страницу",
		"lockedWorkspaceNotice": "Защищённые пространства заблокированы — сначала разблокируйте вкладку на рабочем столе.",
		"allWorkspacesLockedNotice": "Все доступные пространства защищены PIN-кодом. Разблокируйте нужное пространство в Nexus Tab."
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · ВКЛ",
		"tooltipActive": "Локальный прокси 127.0.0.1:{port} ({protocol}) включён",
		"tooltipInactive": "Включить локальный DPI-прокси (127.0.0.1:{port})",
		"ariaToggle": "Переключить локальный DPI-прокси"
	},
	tabSwitcher: {
		"searchPlaceholder": "Поиск по названию или сайту...",
		"footerHint": "↑↓ / Tab выбор · Enter перейти · Del закрыть · Esc отмена",
		"emptySearch": "Подходящих открытых вкладок не найдено",
		"currentBadge": "Текущая",
		"otherWindowBadge": "Другое окно",
		"closeTabAria": "Закрыть вкладку",
		"tabsCount": "Вкладок: {count}"
	},
	updates: {
		"bannerTitle": "Доступно обновление Nexus Tab v{version}",
		"bannerBackupHint": "Сохраните файл параметров перед обновлением.",
		"bannerDetails": "Подробнее",
		"bannerDismissAria": "Скрыть уведомление об обновлении",
		"aboutSubtitle": "Стартовая страница Speed Dial, панель мессенджеров и менеджер вкладок",
		"currentVersionLabel": "Текущая версия",
		"lastCheckedLabel": "Последняя проверка",
		"neverChecked": "Ещё не проверялось",
		"checkNowBtn": "Проверить обновления",
		"checkingLabel": "Проверка...",
		"upToDateStatus": "Установлена актуальная версия (v{version}).",
		"noReleasesStatus": "На GitHub пока нет опубликованных релизов.",
		"offlineBlockedStatus": "Включён полный офлайн-режим — проверка обновлений отключена.",
		"errorStatus": "Не удалось проверить обновления ({reason}).",
		"availableBadge": "Доступно обновление: v{version}",
		"changelogTitle": "Что нового",
		"noChangelogText": "Подробное описание релиза доступно на странице GitHub.",
		"downloadZipBtn": "Скачать ZIP-архив обновления",
		"openReleaseBtn": "Открыть релиз на GitHub",
		"manualUpdateHint": "Распакуйте ZIP-архив поверх папки расширения и нажмите «Обновить» на странице управления расширениями в браузере.",
		"repositoryLinkLabel": "Репозиторий на GitHub"
	},
	workspaceLock: {
		"menuOptionsAria": "Параметры пространства {name}",
		"protectWithPin": "Защитить PIN-кодом",
		"changePin": "Изменить PIN-код",
		"removePin": "Снять защиту PIN-кодом",
		"unlockWorkspace": "Разблокировать",
		"lockNow": "Заблокировать сейчас",
		"lockedTitle": "Пространство защищено",
		"lockedSubtitle": "Введите PIN-код для расшифровки и просмотра закладок этого пространства.",
		"pinPlaceholder": "Введите PIN-код",
		"showPinAria": "Показать PIN-код",
		"hidePinAria": "Скрыть PIN-код",
		"unlockBtn": "Разблокировать",
		"unlockingBtn": "Расшифровка...",
		"wrongPinError": "Неверный PIN-код",
		"zeroDiskHint": "PIN-код не сохраняется на диске. При утере восстановление данных невозможно",
		"protectModalTitle": "Защита пространства PIN-кодом",
		"changeModalTitle": "Изменить PIN-код пространства",
		"removeModalTitle": "Снять защиту PIN-кодом",
		"protectModalSubtitle": "Закладки этого пространства будут зашифрованы локально через AES-256-GCM.",
		"changeModalSubtitle": "Введите текущий PIN-код и задайте новый PIN-код (от 4 символов).",
		"removeModalSubtitle": "Введите текущий PIN-код, чтобы расшифровать и сделать пространство обычным.",
		"currentPinLabel": "Текущий PIN-код",
		"newPinLabel": "Новый PIN-код",
		"confirmPinLabel": "Повторите PIN-код",
		"pinMinLengthError": "PIN-код должен содержать минимум 4 символа или цифры",
		"pinMismatchError": "PIN-коды не совпадают",
		"enableProtectionBtn": "Зашифровать и защитить",
		"savePinBtn": "Сохранить новый PIN",
		"removeProtectionBtn": "Снять защиту",
		"savingBtn": "Шифрование...",
		"unlockRequiredNotice": "Сначала разблокируйте защищённое пространство, чтобы добавлять или менять закладки.",
		"unlockBeforeDeleteNotice": "Сначала разблокируйте вкладку, чтобы удалить защищённое пространство.",
		"dropBlockedToast": "Сначала разблокируйте вкладку, чтобы перенести туда карточку",
		"protectedTabBadgeLocked": "Защищено PIN-кодом (заблокировано)",
		"protectedTabBadgeUnlocked": "Разблокировано (нажмите, чтобы заблокировать)",
		"autoLockHint": "Автоблокировка через 10 мин. неактивности"
	},
	sessionRestore: {
		"title": "Восстановить ранее открытые вкладки?",
		"subtitle": "Сохранено вкладок: {count}",
		"confirmBtn": "Да",
		"declineBtn": "Нет",
		"showList": "Показать список",
		"hideList": "Скрыть список"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "Открыть Nexus Radio",
		"title": "Nexus Radio",
		"settingsAria": "Настройки радио",
		"closeAria": "Закрыть радио",
		"chooseCountry": "Страна",
		"chooseStation": "Станция",
		"searchCountryPlaceholder": "Поиск страны...",
		"searchStationPlaceholder": "Поиск станции...",
		"allGenres": "Все жанры",
		"sortPopularity": "Популярные",
		"sortName": "По имени",
		"favoritesTab": "Избранное",
		"stationsTab": "Станции",
		"loadMore": "Показать ещё",
		"noCountries": "Страны не найдены",
		"noStations": "Станции не найдены",
		"noFavorites": "Нет избранных станций",
		"favoriteAdd": "В избранное",
		"favoriteRemove": "Убрать из избранного",
		"favoriteUnavailable": "Станция могла стать недоступна в каталоге",
		"prevStation": "Предыдущая станция",
		"nextStation": "Следующая станция",
		"play": "Воспроизвести",
		"pause": "Пауза",
		"mute": "Выключить звук",
		"unmute": "Включить звук",
		"volumeAria": "Громкость радио",
		"statusReady": "Готово к воспроизведению",
		"statusLoading": "Загрузка...",
		"statusPlaying": "В эфире",
		"statusPaused": "Пауза",
		"statusError": "Ошибка подключения",
		"statusUnavailable": "Станция недоступна",
		"statusMixedContent": "HTTP-поток заблокирован браузером",
		"offlineNotice": "Автономный режим включён — используется сохранённый кэш",
		"apiErrorCached": "Сервер недоступен — показан кэш",
		"apiErrorRetry": "Повторить",
		"loadingCountries": "Загрузка стран...",
		"loadingStations": "Загрузка станций...",
		"selectStationHint": "Выберите станцию",
		"catalogUpdatedAt": "Каталог обновлён: {date}",
		"refreshCatalogBtn": "Обновить каталог",
		"refreshingCatalog": "Обновление...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "Встроенное интернет-радио через открытый каталог Radio Browser (без телеметрии и встроенных ключей).",
		"settingsEnabled": "Показывать кнопку RADIO",
		"settingsDefaultVolume": "Громкость по умолчанию",
		"settingsAutoRefresh": "Автообновление каталога",
		"settingsRefreshInterval": "Интервал обновления",
		"settingsHoursLabel": "{hours} ч",
		"settingsRememberCountry": "Запоминать последнюю страну",
		"settingsShowFavorites": "Показывать избранное",
		"settingsDisableModule": "Отключить модуль радио",
		"settingsEnableModule": "Включить модуль радио"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "Открыть VideoLoader",
		"title": "VideoLoader",
		"closeAria": "Закрыть VideoLoader",
		"settingsAria": "Настройки VideoLoader",
		"pauseAria": "Пауза",
		"resumeAria": "Продолжить",
		"cancelAria": "Отменить загрузку",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "Поиск медиафайла...",
		"subtitleDownloading": "Загрузка · {received} из {total}",
		"subtitleDownloadingUnknown": "Загрузка...",
		"subtitlePaused": "Загрузка на паузе",
		"subtitleCompleted": "Готово · {total}",
		"subtitleCompletedSimple": "Файл сохранён",
		"statusReady": "Готово",
		"statusFetching": "Поиск",
		"statusDownloading": "Загрузка",
		"statusPaused": "Пауза",
		"statusCompleted": "Сохранено",
		"statusError": "Ошибка",
		"urlLabel": "URL:",
		"urlPlaceholder": "Вставьте ссылку",
		"pasteAria": "Вставить из буфера",
		"clearAria": "Очистить ссылку",
		"downloadBtn": "Скачать",
		"showFileBtn": "Открыть папку",
		"settingsTitle": "Настройки",
		"folderLabel": "Папка для скачивания",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "Выбор папки для скачивания",
		"pickFolderBtn": "Выбрать",
		"resetFolderAria": "Сбросить папку по умолчанию",
		"defaultFolderPrefix": "Загрузки",
		"folderNotSelected": "Не выбрана",
		"folderSelectPrompt": "Указать путь",
		"folderPickerUnavailable": "Выбор папки работает в установленном расширении",
		"folderPickerIframeHint": "Внутри встроенного окна браузер блокирует проводник.",
		"openInNewTabBtn": "Открыть в новой вкладке",
		"saveAsLabel": "Выбор в Проводнике",
		"saveAsHint": "Папка выбирается при каждом скачивании — независимо от настроек браузера",
		"themeLabel": "Тема",
		"themeDark": "Тёмная",
		"themeLight": "Светлая",
		"pinLabel": "Закрепить кнопку",
		"pinnedState": "Закреплена",
		"movableState": "Можно двигать",
		"resetPositionBtn": "Сбросить позицию",
		"historyTitle": "Недавние загрузки",
		"historyEmpty": "Пока пусто",
		"clearHistoryBtn": "Очистить",
		"removeFileAria": "Удалить файл",
		"showItemAria": "Показать в папке",
		"hideModuleBtn": "Скрыть кнопку",
		"helperOnline": "Локальный yt-dlp активен",
		"helperOptional": "Поддерживается локальный помощник yt-dlp",
		"errBadUrl": "Укажите корректную http/https ссылку",
		"errPlaylist": "Потоковые плейлисты (HLS/DASH) не поддерживаются напрямую",
		"errNoDirect": "Прямой файл не найден. Для этого сайта запустите yt-dlp",
		"errTimeout": "Сайт не ответил вовремя",
		"errHelper": "Помощник yt-dlp не смог скачать файл",
		"errFailed": "Загрузка прервана",
		"errUnavailable": "Скачивание доступно в установленном расширении",
		"settingsSectionTitle": "VideoLoader — загрузка видео и Suno",
		"settingsSectionDesc": "Скачивание видео (TikTok, Instagram, YouTube и др.) и аудио Suno в один клик (без встроенных ключей).",
		"settingsEnabled": "Показывать кнопку VIDEO",
		"settingsPinned": "Закрепить позицию кнопки",
		"settingsPinnedHint": "Отключите, чтобы свободно перетащить кнопку по экрану"
	}
};
var en_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "Browser storage quota exceeded: heavy custom wallpaper was cleared to preserve your bookmarks and notes.",
		"closeNotification": "Close notification",
		"closeWidgetAria": "Close widget",
		"workspacesAria": "Workspaces",
		"privacyNormal": "100% Local • No Accounts • No Tracking",
		"privacyOffline": "Offline Mode • No Network"
	},
	search: {
		"placeholder": "Search {engine} or filter bookmarks and open tabs...",
		"switchEngine": "Switch search engine",
		"clearSearch": "Clear search",
		"matchesBookmarks": "Speed Dial Bookmarks",
		"matchesTabs": "Open Browser Tabs",
		"openSite": "Open",
		"switchTab": "Switch",
		"pressEnter": "Press Enter to search {engine}"
	},
	workspaces: {
		"add": "New Workspace",
		"rename": "Rename Workspace",
		"delete": "Delete Workspace",
		"promptName": "Workspace name:",
		"cannotDeleteLast": "Cannot delete the last workspace",
		"movedItemToast": "Moved to \"{name}\"",
		"trashName": "Trash",
		"emptyTrashBtn": "Empty Trash"
	},
	speedDial: {
		"addTile": "Add",
		"addBookmarkTitle": "New Bookmark",
		"editBookmarkTitle": "Edit Bookmark",
		"createFolderTitle": "New Folder",
		"titleLabel": "Title",
		"urlLabel": "Website URL",
		"customIconLabel": "Website Icon (Auto-fetch)",
		"autoIconStatus": "Auto site icon",
		"customIconStatus": "Custom uploaded icon",
		"uploadImage": "Upload Image",
		"clearIcon": "Restore auto site icon",
		"save": "Save",
		"cancel": "Cancel",
		"delete": "Delete",
		"openInNewTab": "Open in New Tab",
		"edit": "Edit",
		"createFolder": "Create Folder",
		"moveOutOfFolder": "Move Out of Folder",
		"emptyWorkspace": "No bookmarks in this workspace yet",
		"emptyWorkspaceCta": "Add First Bookmark",
		"folderItemsCount": "{count} items",
		"dropToFolderHint": "Drag one tile onto another to group them into a folder",
		"folderNameAria": "Folder name",
		"folderPlaceholder": "Work / Projects",
		"autoFaviconPrompt": "Enter website URL to auto-fetch icon",
		"workspaceSubheaderHint": "Drag tiles to reorder or drop onto workspace tabs above",
		"importFromBrowserBtn": "Import from Browser",
		"addBtn": "+ Add"
	},
	tabs: {
		"buttonLabel": "Open Tabs",
		"panelTitle": "Tab Manager",
		"closePanelAria": "Close tabs panel",
		"searchPlaceholder": "Filter open browser tabs...",
		"openTabsSection": "Currently Open ({count})",
		"recentlyClosedSection": "Recently Closed",
		"addToSpeedDial": "To Speed Dial",
		"addedToSpeedDial": "Added",
		"switchToTab": "Switch to tab",
		"closeTab": "Close tab",
		"restoreTab": "Restore",
		"noMatchingTabs": "No matching open tabs found",
		"demoBadge": "Preview Demo Mode (outside Browser Tabs API)",
		"openCountSummary": "Open: {count}",
		"duplicatesCountSummary": "Duplicates: {count}",
		"removeDuplicates": "Remove duplicates",
		"removedDuplicatesNotice": "Closed duplicates: {count}",
		"noDuplicatesNotice": "No duplicate tabs found",
		"exportAllToDesktop": "Save open tabs to desktop",
		"exportAllResultNotice": "Saved {count} open tabs to desktop",
		"exportAllAlreadySavedNotice": "All open tabs are already saved on this desktop"
	},
	contextMenu: {
		"open": "Open Website",
		"openNewTab": "Open in New Tab",
		"edit": "Edit...",
		"delete": "Delete",
		"addBookmark": "Add Bookmark...",
		"addFolder": "New Folder...",
		"openTabs": "Open Tabs Drawer",
		"settings": "Nexus Tab Settings...",
		"restoreFromTrash": "Restore from Trash",
		"deletePermanently": "Delete Permanently"
	},
	settings: {
		"title": "System Settings",
		"closeSettings": "Close settings",
		"tabs": {
			"appearance": "General",
			"messengers": "Messenger Dock",
			"bookmarks": "Bookmarks & Search",
			"widgets": "Widgets",
			"data": "Data & Transfer",
			"about": "About"
		},
		"shortcuts": {
			"title": "Keyboard Shortcuts",
			"quickSwitcher": "Quick Tab Switcher",
			"searchEverywhere": "Search everywhere",
			"newTab": "New tab",
			"closeOrCancel": "Close window / cancel drag",
			"customizeInBrowserBtn": "Customize shortcuts in browser"
		},
		"messengers": {
			"showDock": "Show Bottom Messenger Dock",
			"dockSize": "Messenger Dock Icon Size",
			"sizeCompact": "Compact",
			"sizeNormal": "Normal",
			"sizeLarge": "Large",
			"listTitle": "Quick Access Web Messengers",
			"addMessenger": "Add Custom Messenger",
			"customizeIcon": "Customize Icon & Color",
			"resetItemDefault": "Reset to Default",
			"resetAllDock": "Restore Default Preset (WhatsApp, WeChat, Telegram, MAX)",
			"moveLeft": "Move Left",
			"moveRight": "Move Right",
			"deleteItemAria": "Delete {name}",
			"enableItemAria": "Enable {name}"
		},
		"appearance": {
			"theme": "Appearance Theme",
			"themeLight": "Light",
			"themeDark": "Dark",
			"themeAuto": "Auto (System)",
			"themes": {
				"auto": "Auto (System)",
				"macos-light": "Pure Light",
				"macos-dark": "Pure Dark",
				"amoled-obsidian": "AMOLED Obsidian",
				"nordic-frost": "Nordic Frost",
				"sonoma-dusk": "Warm Dusk",
				"evergreen": "Evergreen (Dark Forest)",
				"midnight-indigo": "Midnight Indigo",
				"warm-paper": "Warm Paper (Sand)",
				"graphite-mono": "Graphite Mono"
			},
			"accentColor": "Accent Color",
			"accents": {
				"theme": "Default (from theme)",
				"blue": "Blue",
				"purple": "Purple",
				"pink": "Pink",
				"red": "Red",
				"orange": "Orange",
				"amber": "Amber",
				"green": "Green",
				"graphite": "Graphite",
				"custom": "Custom Color"
			},
			"syncWallpaperWithTheme": "Sync wallpaper with theme",
			"syncWallpaperHint": "Automatically apply each theme's signature gradient (except custom photos)",
			"desktopTextColor": "Desktop Text Color",
			"desktopTextAuto": "Auto (from theme)",
			"desktopTextLight": "Light",
			"desktopTextDark": "Dark",
			"wallpaper": "Desktop Wallpaper",
			"customWallpaper": "Upload Custom Wallpaper",
			"wallpaperFit": "Image Fit Mode",
			"wallpaperFitContainBlur": "Full Image + Blurred Edges",
			"wallpaperFitContain": "Full Image (Theme Background)",
			"wallpaperFitCover": "Fill Screen",
			"wallpaperPosX": "Horizontal Offset (X)",
			"wallpaperPosY": "Vertical Offset (Y)",
			"wallpaperInvalidMime": "Only PNG, JPEG, or WebP wallpapers are allowed (SVG is blocked for security).",
			"wallpaperTooLarge": "Wallpaper image is too large (max 8 MB).",
			"wallpaperLoadFailed": "Failed to load wallpaper image.",
			"solidColor": "Solid Color",
			"themeTextureIntensity": "Theme abstraction intensity",
			"textureOff": "Off",
			"textureSoft": "Soft",
			"textureVivid": "Expressive",
			"textureDisabledInSolidHint": "Disabled in solid color mode",
			"blur": "Background Blur",
			"dim": "Background Dimming",
			"iconBackdrop": "Icon Backdrop",
			"iconBackdropBorderless": "Borderless",
			"iconBackdropGlass": "Frosted Glass",
			"iconBackdropHint": "Borderless places full logos directly over wallpaper; frosted glass appears only behind small/transparent favicons and monograms.",
			"tileSize": "Tile Size",
			"sizeSmall": "Compact",
			"sizeMedium": "Medium",
			"sizeLarge": "Large",
			"columns": "Grid Columns",
			"gap": "Grid Spacing",
			"panelOpacity": "Glass Panel Opacity",
			"animations": "Smooth UI & Weather Animations",
			"showLogo": "Show Nexus Tab Logo",
			"showClock": "Show clock and date above search",
			"showTileDomain": "Show website domain below tile title",
			"showMessengerDock": "Show Bottom Messenger Dock",
			"resetAllPositions": "Reset Element Positions"
		},
		"bookmarks": {
			"showSearch": "Show Search Bar",
			"resetSearchPosition": "Search bar position",
			"resetSearchPositionBtn": "Reset to top",
			"defaultEngine": "Default Search Engine",
			"openInNewTab": "Open websites and messengers in a new tab",
			"openOnStartup": "Open Nexus Tab on browser startup",
			"openOnStartupHint": "If your browser loads another page on launch, choose 'Open the New Tab page' in your browser's startup settings.",
			"switchToExistingTabForMessengers": "Switch to already open tab for messengers",
			"switchToExistingTabForBookmarks": "Switch to already open tab for bookmarks",
			"autoFocusSearch": "Autofocus Search on New Tab",
			"showTabManagerButton": "Show Open Tabs Manager Button",
			"refreshInterval": "Data Auto-Refresh Interval (Weather / Rates)",
			"minutes": "{min} min",
			"dpiTitle": "DPI Bypass Switch (Local Proxy)",
			"dpiDescription": "Adds a quick toggle in the bottom-right corner. Routes browser traffic through a local DPI-bypass utility running on your PC (127.0.0.1). Note: if no local utility is running on this port, websites will not load until you turn the switch off.",
			"showDpiButton": "Show DPI button in the bottom-right corner",
			"dpiProtocol": "Local proxy protocol",
			"dpiPort": "Local port",
			"dpiHostLabel": "Local host",
			"dpiHint": "Enter the protocol and port configured in your local PC utility (usually SOCKS5 on port 1080). All traffic stays strictly on your device.",
			"quickSwitcherTitle": "Quick Tab Switcher (MRU)",
			"quickSwitcherDesc": "Switch between recently used tabs across all browser windows from any webpage.",
			"quickSwitcherToggleLabel": "Instant toggle to previous tab",
			"quickSwitcherToggleDesc": "Switches back and forth between the two most recently used tabs (works even on system pages).",
			"quickSwitcherOverlayLabel": "Floating tab switcher overlay",
			"quickSwitcherOverlayDesc": "Opens a themed list of open tabs sorted by recent use with live search and quick close.",
			"quickSwitcherCustomizeBtn": "Customize Shortcuts",
			"quickSwitcherWebPreviewHint": "Shortcut customization opens the browser extensions shortcuts page once Nexus Tab is installed as an extension.",
			"rememberOpenTabs": "Tab memory (offer to restore after restart or crash)",
			"rememberOpenTabsHint": "Saves open tab URLs locally (excluding Incognito). If the browser closes accidentally or loses power, Nexus Tab will ask whether to restore them on next launch."
		},
		"widgets": {
			"subtitle": "All widgets are disabled by default to keep your first screen pure. Toggle desired cards below.",
			"opacityLabel": "Widget Card Opacity",
			"resetAllPositions": "Reset Element Positions",
			"toggleWidgetAria": "Toggle {name} widget",
			"weatherTempUnitLabel": "Temperature unit",
			"weatherLocationModeLabel": "City detection mode",
			"weatherLocationAuto": "Automatic",
			"weatherLocationAutoHint": "Via network and browser geolocation",
			"weatherLocationManual": "Manual",
			"weatherLocationManualHint": "Pin any city, town, or village worldwide",
			"weatherRefreshLocation": "Update location",
			"weatherCurrentLocationLabel": "Selected location",
			"weatherLocationAutoError": "Could not detect your location. Check browser permissions or choose a city manually.",
			"weatherSearchLabel": "Search any city, town, or village",
			"weatherManualPinnedBadge": "Pinned manually",
			"weatherAutoModeBadge": "Auto-detected"
		},
		"data": {
			"language": "Interface Language",
			"strictOfflineMode": "Strict Offline Mode (block all network requests)",
			"strictOfflineHint": "Disables remote favicon fetching and weather/currency auto-updates — uses only local cache and built-in icons.",
			"exportJson": "Export Full Backup (.json)",
			"importJson": "Restore from File (.json / .html)",
			"importedStatus": "Imported!",
			"importErrorStatus": "Error: corrupted or unsupported file",
			"migrationCenterTitle": "Bookmark Migration & Backup",
			"migrationCenterDesc": "Import from your current browser, standard bookmark exports, other visual bookmark extensions, or Nexus Tab backups",
			"openMigrationCenter": "Open Import Wizard",
			"autoBackupTitle": "Automatic Backup to Disk",
			"autoBackupHint": "Select a file on a separate drive or inside a local cloud-sync folder. Nexus Tab updates it automatically on changes so you can restore everything in one click after reinstalling your OS or switching browsers.",
			"autoBackupChoose": "Choose File / Folder for Auto-Backup",
			"autoBackupChangeFile": "Change File",
			"autoBackupActive": "Auto-backup active",
			"autoBackupNeedsPermission": "File write permission needs confirmation after browser restart",
			"autoBackupResume": "Resume Auto-Backup",
			"autoBackupDisconnect": "Disconnect",
			"autoBackupUnsupported": "Disk auto-backup is supported in modern desktop browsers with File System Access support.",
			"autoBackupLastSaved": "Saved at {time}",
			"browserSyncTitle": "Browser Profile Sync",
			"browserSyncDesc": "Bookmarks, themes, messengers, and widget settings sync automatically via your browser profile without any account registration.",
			"browserSyncSynced": "Synced",
			"browserSyncQuota": "Sync quota exceeded — reduce bookmark count or use disk auto-backup",
			"browserSyncUnavailable": "Active when installed as a browser extension",
			"syncRestoredToast": "Data restored from browser profile sync",
			"portableTitle": "Portable Backup (All-in-One)",
			"portableDesc": "Includes bookmarks, folders, workspaces, theme, accent, messengers, settings, and widget positions.",
			"resetDefaults": "Reset to Factory Defaults",
			"resetConfirm": "Reset all bookmarks and settings to factory defaults?",
			"confirmYes": "Yes",
			"extensionGuideTitle": "Build & Load Unpacked Extension (Manifest V3)",
			"extensionStep1": "1. Build production bundle: npm install && npm run build",
			"extensionStep2": "2. Open your browser's Extensions management page and enable Developer mode.",
			"extensionStep3": "3. Click 'Load unpacked' and select the generated dist folder."
		}
	},
	messengerDock: {
		"dockAria": "Web Messengers Dock",
		"customizeTooltip": "Customize Messengers",
		"customizeAria": "Customize Messenger Dock",
		"menuCustomizeIcon": "Customize Icon & Color...",
		"menuOpenNewTab": "Open in New Tab",
		"menuResetDefault": "Reset to Default",
		"menuAddMessenger": "Add Messenger...",
		"menuHideFromDock": "Hide from Dock"
	},
	messengerEditor: {
		"dialogAria": "Customize Messenger Icon",
		"titleAdd": "Add Custom Messenger to Dock",
		"titleEdit": "Customize Messenger: {name}",
		"closeAria": "Close messenger editor",
		"addNewBtn": "Add New",
		"defaultName": "Messenger",
		"modeVector": "Vector SVG",
		"modeCustom": "Custom Image",
		"modeFavicon": "Auto Favicon",
		"bgGlassLabel": "Theme Glass",
		"moveLeftAria": "Move left",
		"moveRightAria": "Move right",
		"resetBtn": "Reset",
		"deleteAria": "Delete messenger",
		"sectionIconTitle": "1. Icon Source",
		"tabSvg": "Vector SVG",
		"tabFavicon": "Auto Favicon",
		"tabCustom": "Custom Image",
		"uploadCustomBtn": "Upload Custom Icon (PNG / JPEG / WebP)",
		"faviconHint": "Using automatic site icon loader",
		"sectionBgTitle": "2. Tile Background Color",
		"glassTintBtn": "Glass / Theme Tint",
		"customBgAria": "Custom background color",
		"customBgLabel": "Custom",
		"sectionSymbolTitle": "3. SVG Symbol Color",
		"symbolWhite": "White",
		"symbolDark": "Dark",
		"symbolAccent": "Theme Accent",
		"customSymbolAria": "Custom symbol color",
		"customSymbolLabel": "Custom Color",
		"nameLabel": "Messenger Name",
		"urlLabel": "Web URL",
		"showInDockLabel": "Show this messenger in Dock",
		"closeBtn": "Close",
		"addToDockBtn": "Add to Dock",
		"doneBtn": "Done",
		"invalidUrlError": "Please enter a valid web URL starting with http:// or https://",
		"imageInvalidMime": "Only PNG, JPEG, or WebP images are allowed (SVG files are blocked for security).",
		"imageTooLarge": "Image file is too large (max 8 MB).",
		"imageFailed": "Failed to process image file.",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "Chat",
			"phone": "Call",
			"mail": "Mail",
			"community": "Community",
			"globe": "Web Globe"
		},
		"bgPresetLabels": {
			"whatsapp": "WhatsApp Green",
			"wechat": "WeChat Emerald",
			"telegram": "Telegram Sky",
			"max": "MAX Indigo",
			"blue": "Blue",
			"purple": "Purple",
			"pink": "Pink",
			"orange": "Orange",
			"slate": "Dark Slate"
		}
	},
	migration: {
		"modalTitle": "Bookmark Migration & Backup",
		"modalSubtitle": "Import folders from your current browser, standard HTML bookmarks, other visual bookmark files, and Nexus Tab backups",
		"sourceBrowserTitle": "Import Bookmarks from Browser",
		"sourceBrowserDesc": "Select folders from your current browser's bookmarks bar and speed dial",
		"sourceBrowserBtn": "Import Bookmarks from Browser",
		"sourceBrowserDenied": "Bookmarks permission was denied. You can still upload an exported file below.",
		"sourceBrowserWebPreview": "Direct browser reading works once Nexus Tab is installed as a browser extension. Here you can upload a (.html / .json) file.",
		"sourceFileTitle": "Load from File (.html / .json)",
		"sourceFileDesc": "Supports standard browser bookmarks, visual bookmark extension exports, and Nexus Tab backups",
		"sourceFileBtn": "Load from File (.html / .json)",
		"sourceFileDrop": "or drop a file here",
		"parseError": "Could not recognize this file format or no safe http/https URLs were found.",
		"detectedFormatLabel": "Detected format:",
		"formats": {
			"chrome-bookmarks": "Current Browser Bookmarks",
			"netscape-html": "HTML Bookmarks (Standard Export)",
			"speed-dial-2": "Visual Bookmarks Export (JSON)",
			"fvd-speed-dial": "Visual Bookmarks Export (JSON)",
			"group-speed-dial": "Grouped Bookmarks Export (JSON)",
			"toby-json": "Bookmark Collections Export (JSON)",
			"nexus-backup": "Full Nexus Tab Backup"
		},
		"selectFoldersTitle": "Select Folders to Import",
		"selectAll": "Select All",
		"deselectAll": "Deselect All",
		"speedDialBadge": "Speed Dial",
		"linksCount": "{count} links",
		"placementTitle": "Where to Place Bookmarks",
		"placementWorkspaces": "Create separate workspaces (tabs) for each folder",
		"placementFolders": "Add as folders in current workspace",
		"mergeTitle": "Import Mode",
		"mergeAppend": "Append to existing",
		"mergeReplace": "Replace current",
		"skipDuplicatesLabel": "Skip duplicate URLs",
		"previewTitle": "Import Preview",
		"previewWorkspaces": "Workspaces",
		"previewFolders": "Folders",
		"previewSites": "Sites",
		"previewDuplicates": "Duplicates skipped",
		"previewUnsafe": "Unsafe URLs filtered",
		"backBtn": "Back",
		"applyBtn": "Import Now",
		"successTitle": "Import completed successfully",
		"successHint": "All imported sites have been added to your Speed Dial with automatic site icons.",
		"doneBtn": "Done",
		"directBrowserSuccessToast": "Added to desktop: {bookmarks} links, {folders} folders",
		"directBrowserNoNewToast": "No new bookmarks — all links are already on this desktop"
	},
	widgets: {
		"weather": {
			"name": "Weather",
			"description": "Live conditions, feels-like temperature, wind, precipitation, and ambient animation",
			"cityPlaceholder": "Search city, town, or village (e.g. Berlin, Tokyo)...",
			"locateMe": "Use My Location",
			"locating": "Detecting coordinates...",
			"currentLocationFallback": "Current Location",
			"savedCitiesTitle": "Saved Cities",
			"searchResultsTitle": "Search Results (Open-Meteo)",
			"searching": "Searching locations...",
			"noResults": "No matching locations found",
			"offlineSearchDisabled": "Strict offline mode is enabled. Disable it in Data settings to search for new cities.",
			"addToFavorites": "Save to favorites",
			"removeFromFavorites": "Remove from favorites",
			"changeLocation": "Choose city & country",
			"closeCityPopoverAria": "Close city selector",
			"toggleUnitAria": "Switch Celsius or Fahrenheit",
			"realWeatherAuto": "Auto (Live)",
			"demoModeLabel": "Effect:",
			"feelsLike": "Feels like",
			"wind": "Wind",
			"windUnit": "m/s",
			"precipitation": "Precip",
			"precipUnit": "mm",
			"updatedAt": "Updated at {time}",
			"refresh": "Refresh",
			"loading": "Loading weather data...",
			"offlineCached": "Offline (cached)",
			"cacheTag": "(cache)",
			"displayModeLabel": "Weather widget size",
			"modeFull": "Full",
			"modeMini": "Mini mode",
			"switchToMini": "Switch to mini mode",
			"switchToFull": "Expand to full view",
			"resetPosition": "Reset default position",
			"dragHint": "Drag widget anywhere on the desktop",
			"conditions": {
				"clear-day": "Clear Sky",
				"clear-night": "Clear Night",
				"partly-cloudy": "Partly Cloudy",
				"cloudy": "Cloudy",
				"fog": "Fog",
				"rain": "Rain",
				"snow": "Snow",
				"storm": "Thunderstorm"
			}
		},
		"calculator": {
			"name": "Calculator",
			"description": "Compact calculator with keyboard support and calculation history",
			"history": "Calculation History",
			"clearHistory": "Clear"
		},
		"notes": {
			"name": "Notes",
			"description": "Fast local scratchpad with instant autosave",
			"newNote": "New Note",
			"searchPlaceholder": "Search notes...",
			"emptyNotes": "No notes yet. Create your first note!",
			"copy": "Copy",
			"copied": "Copied",
			"delete": "Delete note",
			"untitled": "Untitled"
		},
		"currency": {
			"name": "Exchange Rates",
			"description": "Live rates for USD, EUR, RUB, CNY, BTC/ETH with built-in amount converter",
			"baseCurrency": "Base Currency",
			"converterAmount": "Amount to Convert",
			"refresh": "Refresh Rates",
			"updatedAt": "Rates at {time}",
			"cachedBadge": "Cached"
		}
	},
	popup: {
		"openHome": "Open Nexus Tab",
		"pageTitleLabel": "Page Title",
		"pageUrlLabel": "Website URL",
		"workspaceLabel": "Workspace",
		"folderLabel": "Folder",
		"rootGridOption": "Root grid",
		"duplicateWarning": "This site is already saved in the selected workspace",
		"addButton": "Add to Nexus Tab",
		"savedStatus": "Saved!",
		"restrictedPage": "Browser system pages cannot be added as bookmarks",
		"restrictedHint": "Open any regular website (http or https) to save it to your start page.",
		"openHomeButton": "Open Start Page",
		"lockedWorkspaceNotice": "Protected workspaces are locked here — unlock the tab on your start page first.",
		"allWorkspacesLockedNotice": "All custom workspaces are PIN-protected. Unlock a workspace in Nexus Tab first."
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · ON",
		"tooltipActive": "Local proxy 127.0.0.1:{port} ({protocol}) active",
		"tooltipInactive": "Enable local DPI proxy (127.0.0.1:{port})",
		"ariaToggle": "Toggle local DPI proxy"
	},
	tabSwitcher: {
		"searchPlaceholder": "Filter open tabs by title or site...",
		"footerHint": "↑↓ / Tab select · Enter switch · Del close · Esc cancel",
		"emptySearch": "No matching open tabs",
		"currentBadge": "Current",
		"otherWindowBadge": "Other window",
		"closeTabAria": "Close tab",
		"tabsCount": "{count} tabs"
	},
	updates: {
		"bannerTitle": "Nexus Tab update v{version} is available",
		"bannerBackupHint": "Save your settings file before updating.",
		"bannerDetails": "Details",
		"bannerDismissAria": "Dismiss update notification",
		"aboutSubtitle": "Speed Dial start page, messenger dock & tab manager",
		"currentVersionLabel": "Current version",
		"lastCheckedLabel": "Last checked",
		"neverChecked": "Not checked yet",
		"checkNowBtn": "Check for Updates",
		"checkingLabel": "Checking...",
		"upToDateStatus": "You are using the latest version (v{version}).",
		"noReleasesStatus": "No published releases found on GitHub yet.",
		"offlineBlockedStatus": "Strict offline mode is active — automatic update checks are disabled.",
		"errorStatus": "Could not check for updates ({reason}).",
		"availableBadge": "New version available: v{version}",
		"changelogTitle": "Release Notes",
		"noChangelogText": "Visit the GitHub release page for full release notes.",
		"downloadZipBtn": "Download Update ZIP",
		"openReleaseBtn": "Open Release on GitHub",
		"manualUpdateHint": "Extract the ZIP archive over your extension folder and click Reload on your browser's extensions page.",
		"repositoryLinkLabel": "GitHub Repository"
	},
	workspaceLock: {
		"menuOptionsAria": "Workspace options for {name}",
		"protectWithPin": "Protect with PIN",
		"changePin": "Change PIN",
		"removePin": "Remove PIN Protection",
		"unlockWorkspace": "Unlock",
		"lockNow": "Lock Now",
		"lockedTitle": "Workspace Protected",
		"lockedSubtitle": "Enter your PIN to decrypt and view bookmarks in this workspace.",
		"pinPlaceholder": "Enter PIN",
		"showPinAria": "Show PIN",
		"hidePinAria": "Hide PIN",
		"unlockBtn": "Unlock",
		"unlockingBtn": "Decrypting...",
		"wrongPinError": "Incorrect PIN",
		"zeroDiskHint": "Your PIN is never saved on disk. If lost, data cannot be recovered.",
		"protectModalTitle": "Protect Workspace with PIN",
		"changeModalTitle": "Change Workspace PIN",
		"removeModalTitle": "Remove PIN Protection",
		"protectModalSubtitle": "Bookmarks in this workspace will be encrypted locally using AES-256-GCM.",
		"changeModalSubtitle": "Enter your current PIN and choose a new PIN (minimum 4 characters).",
		"removeModalSubtitle": "Enter your current PIN to decrypt this workspace and remove PIN protection.",
		"currentPinLabel": "Current PIN",
		"newPinLabel": "New PIN",
		"confirmPinLabel": "Confirm PIN",
		"pinMinLengthError": "PIN must contain at least 4 characters or digits",
		"pinMismatchError": "PINs do not match",
		"enableProtectionBtn": "Encrypt & Protect",
		"savePinBtn": "Save New PIN",
		"removeProtectionBtn": "Remove Protection",
		"savingBtn": "Encrypting...",
		"unlockRequiredNotice": "Unlock this protected workspace first to add or modify bookmarks.",
		"unlockBeforeDeleteNotice": "Unlock the workspace first before deleting a protected tab.",
		"dropBlockedToast": "Unlock that workspace first before moving an item into it",
		"protectedTabBadgeLocked": "PIN protected (locked)",
		"protectedTabBadgeUnlocked": "Unlocked (click to lock now)",
		"autoLockHint": "Auto-locks after 10 min of inactivity"
	},
	sessionRestore: {
		"title": "Restore previously open tabs?",
		"subtitle": "Saved tabs: {count}",
		"confirmBtn": "Yes",
		"declineBtn": "No",
		"showList": "Show list",
		"hideList": "Hide list"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "Open Nexus Radio",
		"title": "Nexus Radio",
		"settingsAria": "Radio settings",
		"closeAria": "Close radio",
		"chooseCountry": "Country",
		"chooseStation": "Station",
		"searchCountryPlaceholder": "Search country...",
		"searchStationPlaceholder": "Search station...",
		"allGenres": "All genres",
		"sortPopularity": "Popular",
		"sortName": "A–Z",
		"favoritesTab": "Favorites",
		"stationsTab": "Stations",
		"loadMore": "Load more",
		"noCountries": "No countries found",
		"noStations": "No stations found",
		"noFavorites": "No favorite stations yet",
		"favoriteAdd": "Add to favorites",
		"favoriteRemove": "Remove from favorites",
		"favoriteUnavailable": "Station may be unavailable in catalog",
		"prevStation": "Previous station",
		"nextStation": "Next station",
		"play": "Play",
		"pause": "Pause",
		"mute": "Mute",
		"unmute": "Unmute",
		"volumeAria": "Radio volume",
		"statusReady": "Ready to play",
		"statusLoading": "Loading...",
		"statusPlaying": "Playing",
		"statusPaused": "Paused",
		"statusError": "Connection error",
		"statusUnavailable": "Station unavailable",
		"statusMixedContent": "HTTP stream blocked by browser",
		"offlineNotice": "Strict offline mode enabled — showing cached catalog",
		"apiErrorCached": "Server unreachable — using cache",
		"apiErrorRetry": "Retry",
		"loadingCountries": "Loading countries...",
		"loadingStations": "Loading stations...",
		"selectStationHint": "Select a station",
		"catalogUpdatedAt": "Catalog updated: {date}",
		"refreshCatalogBtn": "Refresh catalog",
		"refreshingCatalog": "Refreshing...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "Built-in internet radio powered by Radio Browser open catalog (no telemetry or API keys).",
		"settingsEnabled": "Show RADIO button",
		"settingsDefaultVolume": "Default volume",
		"settingsAutoRefresh": "Auto-refresh catalog",
		"settingsRefreshInterval": "Refresh interval",
		"settingsHoursLabel": "{hours} h",
		"settingsRememberCountry": "Remember last country",
		"settingsShowFavorites": "Show favorites",
		"settingsDisableModule": "Disable radio module",
		"settingsEnableModule": "Enable radio module"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "Open VideoLoader",
		"title": "VideoLoader",
		"closeAria": "Close VideoLoader",
		"settingsAria": "VideoLoader settings",
		"pauseAria": "Pause download",
		"resumeAria": "Resume download",
		"cancelAria": "Cancel download",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "Finding media file...",
		"subtitleDownloading": "Downloading · {received} of {total}",
		"subtitleDownloadingUnknown": "Downloading...",
		"subtitlePaused": "Download paused",
		"subtitleCompleted": "Ready · {total}",
		"subtitleCompletedSimple": "File saved",
		"statusReady": "Ready",
		"statusFetching": "Fetching",
		"statusDownloading": "Downloading",
		"statusPaused": "Paused",
		"statusCompleted": "Saved",
		"statusError": "Error",
		"urlLabel": "URL:",
		"urlPlaceholder": "add url video",
		"pasteAria": "Paste from clipboard",
		"clearAria": "Clear link",
		"downloadBtn": "Download",
		"showFileBtn": "Show file",
		"settingsTitle": "Settings",
		"folderLabel": "Download folder",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "Choose download folder",
		"pickFolderBtn": "Browse",
		"resetFolderAria": "Reset to default Downloads folder",
		"defaultFolderPrefix": "Downloads",
		"folderNotSelected": "Not selected",
		"folderSelectPrompt": "Choose folder path",
		"folderPickerUnavailable": "Folder picker requires the installed extension",
		"folderPickerIframeHint": "The browser blocks Explorer inside an embedded preview.",
		"openInNewTabBtn": "Open in new tab",
		"saveAsLabel": "Choose in OS dialog",
		"saveAsHint": "Folder is picked on each download — independent of browser settings",
		"themeLabel": "Theme",
		"themeDark": "Dark",
		"themeLight": "Light",
		"pinLabel": "Pin button position",
		"pinnedState": "Pinned",
		"movableState": "Movable",
		"resetPositionBtn": "Reset position",
		"historyTitle": "Recent downloads",
		"historyEmpty": "No downloads yet",
		"clearHistoryBtn": "Clear",
		"removeFileAria": "Delete file",
		"showItemAria": "Show in folder",
		"hideModuleBtn": "Hide button",
		"helperOnline": "Local yt-dlp helper active",
		"helperOptional": "Optional local yt-dlp helper supported",
		"errBadUrl": "Enter a valid http/https link",
		"errPlaylist": "Streaming playlists (HLS/DASH) are not directly supported",
		"errNoDirect": "No direct file found. Use local yt-dlp helper for this site",
		"errTimeout": "The site did not respond in time",
		"errHelper": "Local yt-dlp helper could not download the file",
		"errFailed": "Download interrupted",
		"errUnavailable": "Downloading works inside the installed extension",
		"settingsSectionTitle": "VideoLoader — Video & Suno Downloader",
		"settingsSectionDesc": "One-click downloads for TikTok, Instagram, YouTube, other video sites, and Suno tracks (no API keys).",
		"settingsEnabled": "Show VIDEO button",
		"settingsPinned": "Pin button position",
		"settingsPinnedHint": "Turn off to freely drag the button anywhere on screen"
	}
};
var zh_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "浏览器存储空间已满：已清除较大的自定义壁纸，以保留您的书签和笔记。",
		"closeNotification": "关闭通知",
		"closeWidgetAria": "关闭小组件",
		"workspacesAria": "工作区",
		"privacyNormal": "100% 本地运行 • 无需账号 • 零追踪",
		"privacyOffline": "离线模式 • 无网络请求"
	},
	search: {
		"placeholder": "使用 {engine} 搜索或筛选书签与打开的标签页...",
		"switchEngine": "切换搜索引擎",
		"clearSearch": "清除搜索",
		"matchesBookmarks": "Speed Dial 书签",
		"matchesTabs": "已打开的浏览器标签页",
		"openSite": "打开",
		"switchTab": "切换",
		"pressEnter": "按 Enter 使用 {engine} 搜索"
	},
	workspaces: {
		"add": "新建工作区",
		"rename": "重命名工作区",
		"delete": "删除工作区",
		"promptName": "工作区名称：",
		"cannotDeleteLast": "无法删除最后一个工作区",
		"movedItemToast": "已移动至“{name}”",
		"trashName": "废纸篓",
		"emptyTrashBtn": "清空废纸篓"
	},
	speedDial: {
		"addTile": "添加",
		"addBookmarkTitle": "新建书签",
		"editBookmarkTitle": "编辑书签",
		"createFolderTitle": "新建文件夹",
		"titleLabel": "名称",
		"urlLabel": "网址 (URL)",
		"customIconLabel": "网站图标（自动获取）",
		"autoIconStatus": "自动网站图标",
		"customIconStatus": "已上传自定义图标",
		"uploadImage": "上传图片",
		"clearIcon": "恢复自动网站图标",
		"save": "保存",
		"cancel": "取消",
		"delete": "删除",
		"openInNewTab": "在新标签页打开",
		"edit": "编辑",
		"createFolder": "创建文件夹",
		"moveOutOfFolder": "移出文件夹",
		"emptyWorkspace": "此工作区暂无书签",
		"emptyWorkspaceCta": "添加第一个书签",
		"folderItemsCount": "{count} 项",
		"dropToFolderHint": "将一个磁贴拖到另一个上面即可合并为文件夹",
		"folderNameAria": "文件夹名称",
		"folderPlaceholder": "工作 / 项目",
		"autoFaviconPrompt": "输入网址以自动获取图标",
		"workspaceSubheaderHint": "拖动磁贴调整顺序或拖到上方工作区标签中",
		"importFromBrowserBtn": "从浏览器导入",
		"addBtn": "+ 添加"
	},
	tabs: {
		"buttonLabel": "打开的标签页",
		"panelTitle": "标签页管理器",
		"closePanelAria": "关闭标签页面板",
		"searchPlaceholder": "筛选已打开的浏览器标签页...",
		"openTabsSection": "当前已打开 ({count})",
		"recentlyClosedSection": "最近关闭",
		"addToSpeedDial": "添加到主页",
		"addedToSpeedDial": "已添加",
		"switchToTab": "切换到标签页",
		"closeTab": "关闭标签页",
		"restoreTab": "恢复",
		"noMatchingTabs": "未找到匹配的已打开标签页",
		"demoBadge": "预览演示模式（无标签页扩展接口）",
		"openCountSummary": "已打开：{count}",
		"duplicatesCountSummary": "重复：{count}",
		"removeDuplicates": "清除重复项",
		"removedDuplicatesNotice": "已关闭重复标签页：{count}",
		"noDuplicatesNotice": "未发现重复标签页",
		"exportAllToDesktop": "将打开的标签页保存到桌面",
		"exportAllResultNotice": "已将 {count} 个标签页保存到桌面",
		"exportAllAlreadySavedNotice": "所有打开的标签页均已在当前桌面保存"
	},
	contextMenu: {
		"open": "打开网站",
		"openNewTab": "在新标签页打开",
		"edit": "编辑...",
		"delete": "删除",
		"addBookmark": "添加书签...",
		"addFolder": "新建文件夹...",
		"openTabs": "打开标签页面板",
		"settings": "Nexus Tab 设置...",
		"restoreFromTrash": "从废纸篓恢复",
		"deletePermanently": "永久删除"
	},
	settings: {
		"title": "系统设置",
		"closeSettings": "关闭设置",
		"tabs": {
			"appearance": "常规",
			"messengers": "消息栏",
			"bookmarks": "书签与搜索",
			"widgets": "小组件",
			"data": "数据与迁移",
			"about": "关于扩展"
		},
		"shortcuts": {
			"title": "快捷键",
			"quickSwitcher": "快速标签切换",
			"searchEverywhere": "全局搜索",
			"newTab": "新建标签页",
			"closeOrCancel": "关闭窗口 / 取消拖拽",
			"customizeInBrowserBtn": "在浏览器中修改快捷键"
		},
		"messengers": {
			"showDock": "显示底部消息快捷栏",
			"dockSize": "消息栏图标大小",
			"sizeCompact": "紧凑",
			"sizeNormal": "标准",
			"sizeLarge": "大号",
			"listTitle": "快速访问网页即时通讯",
			"addMessenger": "添加自定义通讯工具",
			"customizeIcon": "自定义图标与颜色",
			"resetItemDefault": "恢复默认",
			"resetAllDock": "恢复默认预设（WhatsApp、WeChat、Telegram、MAX）",
			"moveLeft": "向左移动",
			"moveRight": "向右移动",
			"deleteItemAria": "删除 {name}",
			"enableItemAria": "启用 {name}"
		},
		"appearance": {
			"theme": "外观主题",
			"themeLight": "浅色",
			"themeDark": "深色",
			"themeAuto": "自动（跟随系统）",
			"themes": {
				"auto": "自动（跟随系统）",
				"macos-light": "纯净浅色",
				"macos-dark": "纯净深色",
				"amoled-obsidian": "AMOLED 黑曜石",
				"nordic-frost": "北欧冰霜",
				"sonoma-dusk": "温暖暮色",
				"evergreen": "常青深林",
				"midnight-indigo": "午夜靛蓝",
				"warm-paper": "暖沙纸感",
				"graphite-mono": "石墨单色"
			},
			"accentColor": "强调色",
			"accents": {
				"theme": "默认（跟随主题）",
				"blue": "蓝色",
				"purple": "紫色",
				"pink": "粉色",
				"red": "红色",
				"orange": "橙色",
				"amber": "琥珀色",
				"green": "绿色",
				"graphite": "石墨灰",
				"custom": "自定义颜色"
			},
			"syncWallpaperWithTheme": "壁纸与主题同步",
			"syncWallpaperHint": "自动应用当前主题的专属渐变背景（自定义图片除外）",
			"desktopTextColor": "桌面文字颜色",
			"desktopTextAuto": "自动（跟随主题）",
			"desktopTextLight": "浅色",
			"desktopTextDark": "深色",
			"wallpaper": "桌面壁纸",
			"customWallpaper": "上传自定义壁纸",
			"wallpaperFit": "图片适应模式",
			"wallpaperFitContainBlur": "完整显示 + 边缘模糊",
			"wallpaperFitContain": "完整显示（主题背景填充）",
			"wallpaperFitCover": "铺满屏幕",
			"wallpaperPosX": "水平偏移 (X)",
			"wallpaperPosY": "垂直偏移 (Y)",
			"wallpaperInvalidMime": "仅允许 PNG、JPEG 或 WebP 图片（出于安全考虑，已阻止 SVG）。",
			"wallpaperTooLarge": "壁纸图片过大（最大 8 MB）。",
			"wallpaperLoadFailed": "无法加载壁纸图片。",
			"solidColor": "纯色",
			"themeTextureIntensity": "主题抽象纹理强度",
			"textureOff": "关闭",
			"textureSoft": "柔和",
			"textureVivid": "鲜明",
			"textureDisabledInSolidHint": "纯色模式下已禁用",
			"blur": "背景模糊",
			"dim": "背景暗化",
			"iconBackdrop": "图标底板",
			"iconBackdropBorderless": "无边框",
			"iconBackdropGlass": "磨砂玻璃",
			"iconBackdropHint": "无边框模式将完整图标直接置于壁纸上；仅在小型或透明图标及首字母徽章后显示磨砂玻璃。",
			"tileSize": "磁贴大小",
			"sizeSmall": "紧凑",
			"sizeMedium": "中等",
			"sizeLarge": "大号",
			"columns": "网格列数",
			"gap": "网格间距",
			"panelOpacity": "玻璃面板透明度",
			"animations": "界面与天气平滑动画",
			"showLogo": "显示 Nexus Tab 徽标",
			"showClock": "在搜索框上方显示时钟和日期",
			"showTileDomain": "在磁贴名称下方显示网站域名",
			"showMessengerDock": "显示底部消息快捷栏",
			"resetAllPositions": "重置元素位置"
		},
		"bookmarks": {
			"showSearch": "显示搜索栏",
			"resetSearchPosition": "搜索栏位置",
			"resetSearchPositionBtn": "恢复到顶部",
			"defaultEngine": "默认搜索引擎",
			"openInNewTab": "在新标签页中打开网站和通讯工具",
			"openOnStartup": "启动浏览器时打开 Nexus Tab",
			"openOnStartupHint": "若浏览器启动时打开了其他页面，请在浏览器启动设置中选择“打开新标签页”。",
			"switchToExistingTabForMessengers": "点击通讯工具时切换到已打开的标签页",
			"switchToExistingTabForBookmarks": "点击书签时切换到已打开的标签页",
			"autoFocusSearch": "打开新标签页时自动聚焦搜索框",
			"showTabManagerButton": "显示已打开标签页管理按钮",
			"refreshInterval": "数据自动刷新间隔（天气 / 汇率）",
			"minutes": "{min} 分钟",
			"dpiTitle": "DPI 绕过开关（本地代理）",
			"dpiDescription": "在屏幕右下角添加快速切换按钮。将浏览器流量连接至电脑本地运行的 DPI 工具（127.0.0.1）。注意：若本地端口未运行相应程序，网页将无法打开，此时关闭开关即可恢复。",
			"showDpiButton": "在右下角显示 DPI 按钮",
			"dpiProtocol": "本地代理协议",
			"dpiPort": "本地端口",
			"dpiHostLabel": "本地地址",
			"dpiHint": "填写电脑上本地程序设置中的协议和端口（通常为 SOCKS5，端口 1080）。所有流量仅在本机流转，绝不上传。",
			"quickSwitcherTitle": "全局标签页快速切换",
			"quickSwitcherDesc": "在任意网页上使用全局快捷键，快速在所有浏览器窗口的最近使用标签页之间切换。",
			"quickSwitcherToggleLabel": "立即切换回上一个标签页",
			"quickSwitcherToggleDesc": "在最近使用的两个标签页之间快速来回切换（系统页面同样可用）。",
			"quickSwitcherOverlayLabel": "打开悬浮标签页切换列表",
			"quickSwitcherOverlayDesc": "按最近访问顺序列出打开的标签页，支持实时搜索与快捷键关闭。",
			"quickSwitcherCustomizeBtn": "自定义快捷键",
			"quickSwitcherWebPreviewHint": "将 Nexus Tab 安装为浏览器扩展后，即可直接打开扩展快捷键设置页面。",
			"rememberOpenTabs": "标签页记忆（重启或意外关闭后提示恢复）",
			"rememberOpenTabsHint": "在本地保存已打开的标签页（不含无痕窗口）。如果浏览器意外关闭或断电，下次启动时会询问是否恢复。"
		},
		"widgets": {
			"subtitle": "为保持初始画面简洁，所有小组件默认关闭。可在下方按需开启。",
			"opacityLabel": "小组件卡片透明度",
			"resetAllPositions": "重置元素位置",
			"toggleWidgetAria": "切换 {name} 小组件",
			"weatherTempUnitLabel": "温度单位",
			"weatherLocationModeLabel": "城市定位方式",
			"weatherLocationAuto": "自动定位",
			"weatherLocationAutoHint": "通过网络与浏览器地理定位获取",
			"weatherLocationManual": "手动指定",
			"weatherLocationManualHint": "搜索并固定全球任意城市或乡镇",
			"weatherRefreshLocation": "更新当前位置",
			"weatherCurrentLocationLabel": "当前选定地点",
			"weatherLocationAutoError": "无法获取位置信息，请检查浏览器权限或手动搜索城市。",
			"weatherSearchLabel": "搜索全球城市、城镇或乡村",
			"weatherManualPinnedBadge": "已手动固定",
			"weatherAutoModeBadge": "自动检测"
		},
		"data": {
			"language": "界面语言",
			"strictOfflineMode": "严格离线模式（阻止所有网络请求）",
			"strictOfflineHint": "禁用远程图标加载以及天气/汇率自动更新，仅使用本地缓存与内置图标。",
			"exportJson": "导出完整备份 (.json)",
			"importJson": "从文件恢复 (.json / .html)",
			"importedStatus": "导入成功！",
			"importErrorStatus": "错误：文件已损坏或格式不受支持",
			"migrationCenterTitle": "书签迁移与备份",
			"migrationCenterDesc": "从当前浏览器、标准书签导出文件、其他可视化书签扩展或 Nexus Tab 备份中导入",
			"openMigrationCenter": "打开导入向导",
			"autoBackupTitle": "自动备份到磁盘",
			"autoBackupHint": "选择独立磁盘或本地云盘同步文件夹中的文件。每次更改后 Nexus Tab 会自动更新该文件，重装系统或更换浏览器时可一键恢复全部内容。",
			"autoBackupChoose": "选择自动备份文件 / 文件夹",
			"autoBackupChangeFile": "更换文件",
			"autoBackupActive": "自动备份已启用",
			"autoBackupNeedsPermission": "重启浏览器后需重新确认文件写入权限",
			"autoBackupResume": "恢复自动备份",
			"autoBackupDisconnect": "断开连接",
			"autoBackupUnsupported": "支持文件系统访问的现代桌面浏览器可使用磁盘自动备份。",
			"autoBackupLastSaved": "保存于 {time}",
			"browserSyncTitle": "浏览器配置同步",
			"browserSyncDesc": "无需注册账号，书签、主题、通讯工具与小组件设置会通过浏览器配置自动同步。",
			"browserSyncSynced": "已同步",
			"browserSyncQuota": "同步配额已满 — 请减少书签数量或改用磁盘自动备份",
			"browserSyncUnavailable": "作为浏览器扩展安装后启用",
			"syncRestoredToast": "已从浏览器配置同步恢复数据",
			"portableTitle": "便携备份（一体化）",
			"portableDesc": "包含书签、文件夹、工作区、主题、强调色、通讯工具、设置与小组件位置。",
			"resetDefaults": "恢复出厂默认设置",
			"resetConfirm": "确定将所有书签和设置重置为出厂默认状态？",
			"confirmYes": "确定",
			"extensionGuideTitle": "构建并加载未打包扩展 (Manifest V3)",
			"extensionStep1": "1. 构建生产包：npm install && npm run build",
			"extensionStep2": "2. 打开浏览器的扩展程序管理页面并开启“开发者模式”。",
			"extensionStep3": "3. 点击“加载已解压的扩展程序”，选择生成的 dist 文件夹。"
		}
	},
	messengerDock: {
		"dockAria": "网页即时通讯快捷栏",
		"customizeTooltip": "自定义通讯工具",
		"customizeAria": "自定义消息快捷栏",
		"menuCustomizeIcon": "自定义图标与颜色...",
		"menuOpenNewTab": "在新标签页打开",
		"menuResetDefault": "恢复默认",
		"menuAddMessenger": "添加通讯工具...",
		"menuHideFromDock": "从快捷栏隐藏"
	},
	messengerEditor: {
		"dialogAria": "自定义通讯工具图标",
		"titleAdd": "添加自定义通讯工具",
		"titleEdit": "自定义：{name}",
		"closeAria": "关闭通讯工具编辑器",
		"addNewBtn": "新增",
		"defaultName": "通讯工具",
		"modeVector": "矢量 SVG",
		"modeCustom": "自定义图片",
		"modeFavicon": "自动图标",
		"bgGlassLabel": "主题玻璃",
		"moveLeftAria": "左移",
		"moveRightAria": "右移",
		"resetBtn": "重置",
		"deleteAria": "删除通讯工具",
		"sectionIconTitle": "1. 图标来源",
		"tabSvg": "SVG 图标",
		"tabFavicon": "自动图标",
		"tabCustom": "自定义图片",
		"uploadCustomBtn": "上传自定义图标 (PNG / JPEG / WebP)",
		"faviconHint": "正在使用自动网站图标加载器",
		"sectionBgTitle": "2. 图标背景颜色",
		"glassTintBtn": "玻璃 / 主题色调",
		"customBgAria": "自定义背景颜色",
		"customBgLabel": "自定义",
		"sectionSymbolTitle": "3. SVG 符号颜色",
		"symbolWhite": "白色",
		"symbolDark": "深色",
		"symbolAccent": "主题强调色",
		"customSymbolAria": "自定义符号颜色",
		"customSymbolLabel": "自定义颜色",
		"nameLabel": "名称",
		"urlLabel": "网址 (URL)",
		"showInDockLabel": "在底部快捷栏中显示",
		"closeBtn": "关闭",
		"addToDockBtn": "添加到快捷栏",
		"doneBtn": "完成",
		"invalidUrlError": "请输入以 http:// 或 https:// 开头的有效网址",
		"imageInvalidMime": "仅允许 PNG、JPEG 或 WebP 图片（出于安全原因禁止 SVG 文件）。",
		"imageTooLarge": "图片文件过大（最大 8 MB）。",
		"imageFailed": "无法处理图片文件。",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "聊天",
			"phone": "通话",
			"mail": "邮件",
			"community": "社区",
			"globe": "网页"
		},
		"bgPresetLabels": {
			"whatsapp": "WhatsApp 绿",
			"wechat": "WeChat 翡翠绿",
			"telegram": "Telegram 天蓝",
			"max": "MAX 靛蓝",
			"blue": "蓝色",
			"purple": "紫色",
			"pink": "粉色",
			"orange": "橙色",
			"slate": "深石墨灰"
		}
	},
	migration: {
		"modalTitle": "书签迁移与备份",
		"modalSubtitle": "从当前浏览器、标准 HTML 书签、其他可视化书签文件或 Nexus Tab 备份导入文件夹",
		"sourceBrowserTitle": "从浏览器导入书签",
		"sourceBrowserDesc": "从当前浏览器的书签栏与快速拨号中选择文件夹",
		"sourceBrowserBtn": "从浏览器导入书签",
		"sourceBrowserDenied": "书签权限被拒绝。您仍可在下方上传导出文件。",
		"sourceBrowserWebPreview": "将 Nexus Tab 安装为浏览器扩展后即可直接读取书签。此处可上传 (.html / .json) 文件。",
		"sourceFileTitle": "从文件加载 (.html / .json)",
		"sourceFileDesc": "支持标准浏览器书签、其他可视化书签导出文件及 Nexus Tab 备份",
		"sourceFileBtn": "从文件加载 (.html / .json)",
		"sourceFileDrop": "或将文件拖放到此处",
		"parseError": "无法识别该文件格式，或未找到安全的 http/https 链接。",
		"detectedFormatLabel": "识别格式：",
		"formats": {
			"chrome-bookmarks": "当前浏览器书签",
			"netscape-html": "HTML 书签（标准导出）",
			"speed-dial-2": "可视化书签导出 (JSON)",
			"fvd-speed-dial": "可视化书签导出 (JSON)",
			"group-speed-dial": "分组书签导出 (JSON)",
			"toby-json": "书签合集导出 (JSON)",
			"nexus-backup": "完整 Nexus Tab 备份"
		},
		"selectFoldersTitle": "选择要导入的文件夹",
		"selectAll": "全选",
		"deselectAll": "取消全选",
		"speedDialBadge": "快速拨号",
		"linksCount": "{count} 个链接",
		"placementTitle": "书签放置方式",
		"placementWorkspaces": "为每个文件夹创建独立工作区（标签页）",
		"placementFolders": "作为文件夹添加到当前工作区",
		"mergeTitle": "导入模式",
		"mergeAppend": "追加到现有内容",
		"mergeReplace": "替换当前内容",
		"skipDuplicatesLabel": "跳过重复网址",
		"previewTitle": "导入预览",
		"previewWorkspaces": "工作区",
		"previewFolders": "文件夹",
		"previewSites": "网站",
		"previewDuplicates": "已跳过重复项",
		"previewUnsafe": "已过滤不安全网址",
		"backBtn": "返回",
		"applyBtn": "立即导入",
		"successTitle": "导入成功完成",
		"successHint": "所有导入的网站已添加到您的 Speed Dial，并自动获取网站图标。",
		"doneBtn": "完成",
		"directBrowserSuccessToast": "已添加到桌面：{bookmarks} 个链接，{folders} 个文件夹",
		"directBrowserNoNewToast": "未发现新书签 — 所有链接均已在当前桌面"
	},
	widgets: {
		"weather": {
			"name": "天气",
			"description": "实时天气、体感温度、风速、降水与动态背景动画",
			"cityPlaceholder": "搜索全球城市或城镇（如北京、柏林）...",
			"locateMe": "使用我的位置",
			"locating": "正在获取位置...",
			"currentLocationFallback": "当前位置",
			"savedCitiesTitle": "收藏城市",
			"searchResultsTitle": "搜索结果 (Open-Meteo)",
			"searching": "正在搜索地点...",
			"noResults": "未找到匹配的地点",
			"offlineSearchDisabled": "已开启严格离线模式。如需搜索新城市，请在「数据与迁移」设置中关闭该模式。",
			"addToFavorites": "添加到收藏",
			"removeFromFavorites": "从收藏中移除",
			"changeLocation": "选择城市与国家",
			"closeCityPopoverAria": "关闭城市选择器",
			"toggleUnitAria": "切换摄氏度或华氏度",
			"realWeatherAuto": "自动（实时）",
			"demoModeLabel": "效果：",
			"feelsLike": "体感",
			"wind": "风速",
			"windUnit": "米/秒",
			"precipitation": "降水",
			"precipUnit": "毫米",
			"updatedAt": "更新于 {time}",
			"refresh": "刷新",
			"loading": "正在加载天气数据...",
			"offlineCached": "离线（缓存）",
			"cacheTag": "（缓存）",
			"displayModeLabel": "天气小组件尺寸",
			"modeFull": "完整模式",
			"modeMini": "迷你模式",
			"switchToMini": "切换为迷你模式",
			"switchToFull": "展开为完整视图",
			"resetPosition": "重置默认位置",
			"dragHint": "可将小组件拖动到桌面任意位置",
			"conditions": {
				"clear-day": "晴朗",
				"clear-night": "晴夜",
				"partly-cloudy": "多云",
				"cloudy": "阴天",
				"fog": "有雾",
				"rain": "下雨",
				"snow": "下雪",
				"storm": "雷暴"
			}
		},
		"calculator": {
			"name": "计算器",
			"description": "支持键盘输入与计算历史的紧凑型计算器",
			"history": "计算历史",
			"clearHistory": "清除"
		},
		"notes": {
			"name": "便签",
			"description": "即时自动保存的本地快速便签",
			"newNote": "新建便签",
			"searchPlaceholder": "搜索便签...",
			"emptyNotes": "暂无便签，创建第一条吧！",
			"copy": "复制",
			"copied": "已复制",
			"delete": "删除便签",
			"untitled": "无标题"
		},
		"currency": {
			"name": "汇率",
			"description": "USD、EUR、RUB、CNY、BTC/ETH 实时汇率及内置金额换算",
			"baseCurrency": "基准货币",
			"converterAmount": "换算金额",
			"refresh": "刷新汇率",
			"updatedAt": "汇率时间 {time}",
			"cachedBadge": "已缓存"
		}
	},
	popup: {
		"openHome": "打开 Nexus Tab",
		"pageTitleLabel": "页面标题",
		"pageUrlLabel": "网址 (URL)",
		"workspaceLabel": "工作区",
		"folderLabel": "文件夹",
		"rootGridOption": "主网格",
		"duplicateWarning": "该网站已保存在所选工作区中",
		"addButton": "添加到 Nexus Tab",
		"savedStatus": "已保存！",
		"restrictedPage": "无法将浏览器系统页面添加为书签",
		"restrictedHint": "请打开普通网站（http 或 https）以保存到起始页。",
		"openHomeButton": "打开起始页",
		"lockedWorkspaceNotice": "受保护的工作区已锁定 — 请先在起始页解锁该标签页。",
		"allWorkspacesLockedNotice": "所有工作区均已受 PIN 码保护。请先在 Nexus Tab 中解锁。"
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · 已启用",
		"tooltipActive": "本地代理 127.0.0.1:{port} ({protocol}) 已启用",
		"tooltipInactive": "启用本地 DPI 代理 (127.0.0.1:{port})",
		"ariaToggle": "切换本地 DPI 代理"
	},
	tabSwitcher: {
		"searchPlaceholder": "按标题或网站筛选打开的标签页...",
		"footerHint": "↑↓ / Tab 选择 · Enter 切换 · Del 关闭 · Esc 取消",
		"emptySearch": "未找到匹配的打开标签页",
		"currentBadge": "当前",
		"otherWindowBadge": "其他窗口",
		"closeTabAria": "关闭标签页",
		"tabsCount": "{count} 个标签页"
	},
	updates: {
		"bannerTitle": "发现 Nexus Tab 新版本 v{version}",
		"bannerBackupHint": "更新前请先保存配置文件。",
		"bannerDetails": "查看详情",
		"bannerDismissAria": "关闭更新提示",
		"aboutSubtitle": "Speed Dial 起始页、消息快捷栏与标签页管理器",
		"currentVersionLabel": "当前版本",
		"lastCheckedLabel": "上次检查",
		"neverChecked": "尚未检查",
		"checkNowBtn": "检查更新",
		"checkingLabel": "正在检查...",
		"upToDateStatus": "当前已是最新版本 (v{version})。",
		"noReleasesStatus": "GitHub 上暂未发布任何版本。",
		"offlineBlockedStatus": "严格离线模式已开启 — 已暂停检查更新。",
		"errorStatus": "无法检查更新 ({reason})。",
		"availableBadge": "可用新版本: v{version}",
		"changelogTitle": "更新日志",
		"noChangelogText": "请前往 GitHub 发布页面查看完整更新说明。",
		"downloadZipBtn": "下载更新 ZIP 包",
		"openReleaseBtn": "在 GitHub 上打开发布页",
		"manualUpdateHint": "将下载的 ZIP 压缩包解压覆盖到原扩展文件夹，然后在浏览器扩展管理页面点击刷新即可。",
		"repositoryLinkLabel": "GitHub 仓库"
	},
	workspaceLock: {
		"menuOptionsAria": "工作区 {name} 选项",
		"protectWithPin": "使用 PIN 码保护",
		"changePin": "更改 PIN 码",
		"removePin": "取消 PIN 码保护",
		"unlockWorkspace": "解锁",
		"lockNow": "立即锁定",
		"lockedTitle": "工作区已受保护",
		"lockedSubtitle": "请输入 PIN 码以解密并查看此工作区中的书签。",
		"pinPlaceholder": "输入 PIN 码",
		"showPinAria": "显示 PIN 码",
		"hidePinAria": "隐藏 PIN 码",
		"unlockBtn": "解锁",
		"unlockingBtn": "正在解密...",
		"wrongPinError": "PIN 码错误",
		"zeroDiskHint": "PIN 码不会保存在磁盘上。若遗忘将无法恢复数据。",
		"protectModalTitle": "使用 PIN 码保护工作区",
		"changeModalTitle": "更改工作区 PIN 码",
		"removeModalTitle": "取消 PIN 码保护",
		"protectModalSubtitle": "此工作区中的书签将使用 AES-256-GCM 在本地加密存储。",
		"changeModalSubtitle": "请输入当前 PIN 码并设置新 PIN 码（至少 4 位字符）。",
		"removeModalSubtitle": "请输入当前 PIN 码以解密此工作区并移除 PIN 码保护。",
		"currentPinLabel": "当前 PIN 码",
		"newPinLabel": "新 PIN 码",
		"confirmPinLabel": "确认 PIN 码",
		"pinMinLengthError": "PIN 码至少需要 4 位字符或数字",
		"pinMismatchError": "两次输入的 PIN 码不一致",
		"enableProtectionBtn": "加密并保护",
		"savePinBtn": "保存新 PIN 码",
		"removeProtectionBtn": "移除保护",
		"savingBtn": "正在加密...",
		"unlockRequiredNotice": "请先解锁此受保护工作区，再添加或编辑书签。",
		"unlockBeforeDeleteNotice": "删除受保护工作区前，请先将其解锁。",
		"dropBlockedToast": "请先解锁该工作区，再向其中移动项目",
		"protectedTabBadgeLocked": "PIN 码保护（已锁定）",
		"protectedTabBadgeUnlocked": "已解锁（点击立即锁定）",
		"autoLockHint": "无操作 10 分钟后自动锁定"
	},
	sessionRestore: {
		"title": "是否恢复之前打开的标签页？",
		"subtitle": "已保存标签页：{count}",
		"confirmBtn": "是",
		"declineBtn": "否",
		"showList": "查看列表",
		"hideList": "收起列表"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "打开 Nexus Radio",
		"title": "Nexus Radio",
		"settingsAria": "电台设置",
		"closeAria": "关闭电台",
		"chooseCountry": "国家/地区",
		"chooseStation": "电台",
		"searchCountryPlaceholder": "搜索国家...",
		"searchStationPlaceholder": "搜索电台...",
		"allGenres": "全部类型",
		"sortPopularity": "热门",
		"sortName": "名称",
		"favoritesTab": "收藏",
		"stationsTab": "电台",
		"loadMore": "加载更多",
		"noCountries": "未找到国家",
		"noStations": "未找到电台",
		"noFavorites": "暂无收藏电台",
		"favoriteAdd": "添加到收藏",
		"favoriteRemove": "取消收藏",
		"favoriteUnavailable": "该电台可能已从目录中下线",
		"prevStation": "上一电台",
		"nextStation": "下一电台",
		"play": "播放",
		"pause": "暂停",
		"mute": "静音",
		"unmute": "取消静音",
		"volumeAria": "电台音量",
		"statusReady": "准备就绪",
		"statusLoading": "加载中...",
		"statusPlaying": "正在播放",
		"statusPaused": "已暂停",
		"statusError": "连接错误",
		"statusUnavailable": "电台不可用",
		"statusMixedContent": "浏览器已阻止 HTTP 音频流",
		"offlineNotice": "离线模式已开启 — 显示缓存目录",
		"apiErrorCached": "服务器不可用 — 使用缓存",
		"apiErrorRetry": "重试",
		"loadingCountries": "正在加载国家...",
		"loadingStations": "正在加载电台...",
		"selectStationHint": "请选择电台",
		"catalogUpdatedAt": "目录更新时间：{date}",
		"refreshCatalogBtn": "刷新目录",
		"refreshingCatalog": "刷新中...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "基于 Radio Browser 开放目录的内置网络电台（无遥测、无内置密钥）。",
		"settingsEnabled": "显示 RADIO 按钮",
		"settingsDefaultVolume": "默认音量",
		"settingsAutoRefresh": "自动更新目录",
		"settingsRefreshInterval": "更新间隔",
		"settingsHoursLabel": "{hours} 小时",
		"settingsRememberCountry": "记住上次选择的国家",
		"settingsShowFavorites": "显示收藏夹",
		"settingsDisableModule": "禁用电台模块",
		"settingsEnableModule": "启用电台模块"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "打开 VideoLoader",
		"title": "VideoLoader",
		"closeAria": "关闭",
		"settingsAria": "VideoLoader 设置",
		"pauseAria": "暂停",
		"resumeAria": "继续",
		"cancelAria": "取消下载",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "正在解析媒体...",
		"subtitleDownloading": "下载中 · {received} / {total}",
		"subtitleDownloadingUnknown": "下载中...",
		"subtitlePaused": "已暂停",
		"subtitleCompleted": "完成 · {total}",
		"subtitleCompletedSimple": "已保存",
		"statusReady": "就绪",
		"statusFetching": "解析中",
		"statusDownloading": "下载中",
		"statusPaused": "已暂停",
		"statusCompleted": "已完成",
		"statusError": "错误",
		"urlLabel": "URL:",
		"urlPlaceholder": "粘贴链接",
		"pasteAria": "粘贴",
		"clearAria": "清除",
		"downloadBtn": "下载",
		"showFileBtn": "打开文件夹",
		"settingsTitle": "设置",
		"folderLabel": "下载文件夹",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "选择下载文件夹",
		"pickFolderBtn": "选择",
		"resetFolderAria": "重置为默认下载文件夹",
		"defaultFolderPrefix": "下载",
		"folderNotSelected": "未选择",
		"folderSelectPrompt": "选择保存路径",
		"folderPickerUnavailable": "需要在已安装的扩展中使用",
		"folderPickerIframeHint": "内嵌预览窗口无法打开系统文件夹选择器。",
		"openInNewTabBtn": "在新标签页打开",
		"saveAsLabel": "在系统对话框中选择",
		"saveAsHint": "每次下载时选择文件夹 — 独立于浏览器默认设置",
		"themeLabel": "主题",
		"themeDark": "深色",
		"themeLight": "浅色",
		"pinLabel": "固定按钮位置",
		"pinnedState": "已固定",
		"movableState": "可拖动",
		"resetPositionBtn": "重置位置",
		"historyTitle": "最近下载",
		"historyEmpty": "暂无记录",
		"clearHistoryBtn": "清空",
		"removeFileAria": "删除文件",
		"showItemAria": "在文件夹中显示",
		"hideModuleBtn": "隐藏按钮",
		"helperOnline": "本地 yt-dlp 已连接",
		"helperOptional": "支持本地 yt-dlp 助手",
		"errBadUrl": "请输入有效的 http/https 链接",
		"errPlaylist": "暂不直接支持 HLS/DASH 播放列表",
		"errNoDirect": "未找到直链文件",
		"errTimeout": "站点响应超时",
		"errHelper": "本地 yt-dlp 下载失败",
		"errFailed": "下载已中断",
		"errUnavailable": "仅在已安装的扩展中可用",
		"settingsSectionTitle": "VideoLoader — 视频与 Suno 下载",
		"settingsSectionDesc": "一键下载 TikTok、Instagram、YouTube 与 Suno 音频（无需 API 密钥）。",
		"settingsEnabled": "显示 VIDEO 按钮",
		"settingsPinned": "固定按钮位置",
		"settingsPinnedHint": "关闭后可自由拖动到屏幕任意位置"
	}
};
var de_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "Browserspeicher voll: Das große eigene Hintergrundbild wurde entfernt, um Ihre Lesezeichen und Notizen zu schützen.",
		"closeNotification": "Hinweis schließen",
		"closeWidgetAria": "Widget schließen",
		"workspacesAria": "Arbeitsbereiche",
		"privacyNormal": "100% lokal • Keine Konten • Kein Tracking",
		"privacyOffline": "Offline-Modus • Kein Netzwerk"
	},
	search: {
		"placeholder": "Mit {engine} suchen oder Lesezeichen & Tabs filtern...",
		"switchEngine": "Suchmaschine wechseln",
		"clearSearch": "Suche leeren",
		"matchesBookmarks": "Speed-Dial-Lesezeichen",
		"matchesTabs": "Geöffnete Browser-Tabs",
		"openSite": "Öffnen",
		"switchTab": "Wechseln",
		"pressEnter": "Enter drücken für Suche mit {engine}"
	},
	workspaces: {
		"add": "Neuer Bereich",
		"rename": "Bereich umbenennen",
		"delete": "Bereich löschen",
		"promptName": "Name des Arbeitsbereichs:",
		"cannotDeleteLast": "Der letzte Arbeitsbereich kann nicht gelöscht werden",
		"movedItemToast": "Nach „{name}“ verschoben",
		"trashName": "Papierkorb",
		"emptyTrashBtn": "Papierkorb leeren"
	},
	speedDial: {
		"addTile": "Hinzufügen",
		"addBookmarkTitle": "Neues Lesezeichen",
		"editBookmarkTitle": "Lesezeichen bearbeiten",
		"createFolderTitle": "Neuer Ordner",
		"titleLabel": "Titel",
		"urlLabel": "Website-Adresse (URL)",
		"customIconLabel": "Website-Symbol (Automatisch)",
		"autoIconStatus": "Automatisches Website-Symbol",
		"customIconStatus": "Eigenes Symbol hochgeladen",
		"uploadImage": "Bild hochladen",
		"clearIcon": "Automatisches Symbol wiederherstellen",
		"save": "Speichern",
		"cancel": "Abbrechen",
		"delete": "Löschen",
		"openInNewTab": "In neuem Tab öffnen",
		"edit": "Bearbeiten",
		"createFolder": "Ordner erstellen",
		"moveOutOfFolder": "Aus Ordner verschieben",
		"emptyWorkspace": "Noch keine Lesezeichen in diesem Bereich",
		"emptyWorkspaceCta": "Erstes Lesezeichen hinzufügen",
		"folderItemsCount": "{count} Einträge",
		"dropToFolderHint": "Ziehen Sie eine Kachel auf eine andere, um einen Ordner zu erstellen",
		"folderNameAria": "Ordnername",
		"folderPlaceholder": "Arbeit / Projekte",
		"autoFaviconPrompt": "Website-URL eingeben für automatisches Symbol",
		"workspaceSubheaderHint": "Kacheln zum Sortieren oder auf obere Tabs ziehen",
		"importFromBrowserBtn": "Aus Browser importieren",
		"addBtn": "+ Hinzufügen"
	},
	tabs: {
		"buttonLabel": "Offene Tabs",
		"panelTitle": "Tab-Verwaltung",
		"closePanelAria": "Tab-Leiste schließen",
		"searchPlaceholder": "Geöffnete Browser-Tabs filtern...",
		"openTabsSection": "Aktuell geöffnet ({count})",
		"recentlyClosedSection": "Kürzlich geschlossen",
		"addToSpeedDial": "Zu Speed Dial",
		"addedToSpeedDial": "Hinzugefügt",
		"switchToTab": "Zum Tab wechseln",
		"closeTab": "Tab schließen",
		"restoreTab": "Wiederherstellen",
		"noMatchingTabs": "Keine passenden offenen Tabs gefunden",
		"demoBadge": "Vorschau-Demomodus (ohne Browser-Tab-API)",
		"openCountSummary": "Offen: {count}",
		"duplicatesCountSummary": "Duplikate: {count}",
		"removeDuplicates": "Duplikate entfernen",
		"removedDuplicatesNotice": "Geschlossene Duplikate: {count}",
		"noDuplicatesNotice": "Keine doppelten Tabs gefunden",
		"exportAllToDesktop": "Offene Tabs auf Desktop speichern",
		"exportAllResultNotice": "{count} offene Tabs auf den Desktop gespeichert",
		"exportAllAlreadySavedNotice": "Alle offenen Tabs sind bereits auf diesem Desktop gespeichert"
	},
	contextMenu: {
		"open": "Website öffnen",
		"openNewTab": "In neuem Tab öffnen",
		"edit": "Bearbeiten...",
		"delete": "Löschen",
		"addBookmark": "Lesezeichen hinzufügen...",
		"addFolder": "Neuer Ordner...",
		"openTabs": "Offene Tabs anzeigen",
		"settings": "Nexus Tab-Einstellungen...",
		"restoreFromTrash": "Aus Papierkorb wiederherstellen",
		"deletePermanently": "Endgültig löschen"
	},
	settings: {
		"title": "Systemeinstellungen",
		"closeSettings": "Einstellungen schließen",
		"tabs": {
			"appearance": "Allgemein",
			"messengers": "Messenger-Leiste",
			"bookmarks": "Lesezeichen & Suche",
			"widgets": "Widgets",
			"data": "Daten & Transfer",
			"about": "Über"
		},
		"shortcuts": {
			"title": "Tastenkürzel",
			"quickSwitcher": "Schneller Tab-Umschalter",
			"searchEverywhere": "Überall suchen",
			"newTab": "Neuer Tab",
			"closeOrCancel": "Fenster schließen / Ziehen abbrechen",
			"customizeInBrowserBtn": "Tastenkürzel im Browser ändern"
		},
		"messengers": {
			"showDock": "Untere Messenger-Leiste anzeigen",
			"dockSize": "Symbolgröße in der Messenger-Leiste",
			"sizeCompact": "Kompakt",
			"sizeNormal": "Normal",
			"sizeLarge": "Groß",
			"listTitle": "Schnellzugriff Web-Messenger",
			"addMessenger": "Eigenen Messenger hinzufügen",
			"customizeIcon": "Symbol & Farbe anpassen",
			"resetItemDefault": "Auf Standard zurücksetzen",
			"resetAllDock": "Standardauswahl wiederherstellen (WhatsApp, WeChat, Telegram, MAX)",
			"moveLeft": "Nach links",
			"moveRight": "Nach rechts",
			"deleteItemAria": "{name} löschen",
			"enableItemAria": "{name} aktivieren"
		},
		"appearance": {
			"theme": "Design-Theme",
			"themeLight": "Hell",
			"themeDark": "Dunkel",
			"themeAuto": "Auto (System)",
			"themes": {
				"auto": "Auto (System)",
				"macos-light": "Klares Hell",
				"macos-dark": "Klares Dunkel",
				"amoled-obsidian": "AMOLED Obsidian",
				"nordic-frost": "Nordic Frost",
				"sonoma-dusk": "Warme Dämmerung",
				"evergreen": "Evergreen (Dunkelwald)",
				"midnight-indigo": "Midnight Indigo",
				"warm-paper": "Warm Paper (Sand)",
				"graphite-mono": "Graphite Mono"
			},
			"accentColor": "Akzentfarbe",
			"accents": {
				"theme": "Standard (vom Theme)",
				"blue": "Blau",
				"purple": "Violett",
				"pink": "Pink",
				"red": "Rot",
				"orange": "Orange",
				"amber": "Bernstein",
				"green": "Grün",
				"graphite": "Graphit",
				"custom": "Eigene Farbe"
			},
			"syncWallpaperWithTheme": "Hintergrundbild mit Theme synchronisieren",
			"syncWallpaperHint": "Wendet automatisch den Farbverlauf des Themes an (außer bei eigenen Fotos)",
			"desktopTextColor": "Desktop-Textfarbe",
			"desktopTextAuto": "Auto (vom Theme)",
			"desktopTextLight": "Hell",
			"desktopTextDark": "Dunkel",
			"wallpaper": "Desktop-Hintergrund",
			"customWallpaper": "Eigenes Bild hochladen",
			"wallpaperFit": "Bildanpassung",
			"wallpaperFitContainBlur": "Vollbild + unscharfe Ränder",
			"wallpaperFitContain": "Vollbild (Theme-Hintergrund)",
			"wallpaperFitCover": "Bildschirm füllen",
			"wallpaperPosX": "Horizontaler Versatz (X)",
			"wallpaperPosY": "Vertikaler Versatz (Y)",
			"wallpaperInvalidMime": "Nur PNG-, JPEG- oder WebP-Bilder sind erlaubt (SVG ist aus Sicherheitsgründen gesperrt).",
			"wallpaperTooLarge": "Hintergrundbild ist zu groß (max. 8 MB).",
			"wallpaperLoadFailed": "Hintergrundbild konnte nicht geladen werden.",
			"solidColor": "Einfarbig",
			"themeTextureIntensity": "Intensität der Themen-Abstraktion",
			"textureOff": "Aus",
			"textureSoft": "Sanft",
			"textureVivid": "Ausdrucksstark",
			"textureDisabledInSolidHint": "Im einfarbigen Modus deaktiviert",
			"blur": "Hintergrundunschärfe",
			"dim": "Abdunklung",
			"iconBackdrop": "Symbol-Hintergrund",
			"iconBackdropBorderless": "Rahmenlos",
			"iconBackdropGlass": "Milchglas",
			"iconBackdropHint": "Rahmenlos zeigt große Logos direkt auf dem Hintergrund; Milchglas erscheint nur hinter kleinen oder transparenten Favicons.",
			"tileSize": "Kachelgröße",
			"sizeSmall": "Kompakt",
			"sizeMedium": "Mittel",
			"sizeLarge": "Groß",
			"columns": "Spalten im Raster",
			"gap": "Kachelabstand",
			"panelOpacity": "Deckkraft der Glas-Panels",
			"animations": "Flüssige UI- & Wetteranimationen",
			"showLogo": "Nexus Tab-Logo anzeigen",
			"showClock": "Uhrzeit und Datum über der Suche anzeigen",
			"showTileDomain": "Domain unter dem Kacheltitel anzeigen",
			"showMessengerDock": "Untere Messenger-Leiste anzeigen",
			"resetAllPositions": "Elementpositionen zurücksetzen"
		},
		"bookmarks": {
			"showSearch": "Suchleiste anzeigen",
			"resetSearchPosition": "Position der Suchleiste",
			"resetSearchPositionBtn": "Nach oben zurücksetzen",
			"defaultEngine": "Standard-Suchmaschine",
			"openInNewTab": "Websites und Messenger in neuem Tab öffnen",
			"openOnStartup": "Nexus Tab beim Browserstart öffnen",
			"openOnStartupHint": "Falls beim Start eine andere Seite geladen wird, wählen Sie in den Starteinstellungen des Browsers „Neuer-Tab-Seite öffnen“.",
			"switchToExistingTabForMessengers": "Bei Messengern zu bereits geöffnetem Tab wechseln",
			"switchToExistingTabForBookmarks": "Bei Lesezeichen zu bereits geöffnetem Tab wechseln",
			"autoFocusSearch": "Suchfeld beim Öffnen automatisch fokussieren",
			"showTabManagerButton": "Schaltfläche für offene Tabs anzeigen",
			"refreshInterval": "Aktualisierungsintervall (Wetter / Kurse)",
			"minutes": "{min} Min.",
			"dpiTitle": "DPI-Umgehungsschalter (lokaler Proxy)",
			"dpiDescription": "Fügt unten rechts einen Schnellschalter hinzu. Verbindet den Browser mit einem lokal auf Ihrem PC laufenden DPI-Programm (127.0.0.1). Wichtig: Läuft das Programm auf diesem Port nicht, laden Websites erst wieder nach Ausschalten.",
			"showDpiButton": "DPI-Schalter unten rechts anzeigen",
			"dpiProtocol": "Lokales Proxy-Protokoll",
			"dpiPort": "Lokaler Port",
			"dpiHostLabel": "Lokale Adresse",
			"dpiHint": "Geben Sie Protokoll und Port aus den Einstellungen Ihres PC-Programms ein (meist SOCKS5 und Port 1080). Es werden keine Daten nach außen gesendet.",
			"quickSwitcherTitle": "Schneller Tab-Umschalter (MRU)",
			"quickSwitcherDesc": "Wechseln Sie auf jeder Webseite blitzschnell zwischen zuletzt genutzten Tabs aller Fenster.",
			"quickSwitcherToggleLabel": "Sofort zum vorherigen Tab wechseln",
			"quickSwitcherToggleDesc": "Wechselt direkt zwischen den beiden zuletzt aktiven Tabs hin und her (auch auf Systemseiten).",
			"quickSwitcherOverlayLabel": "Schwebenden Tab-Umschalter öffnen",
			"quickSwitcherOverlayDesc": "Zeigt eine nach letzter Nutzung sortierte Tab-Liste mit Live-Suche und schnellem Schließen per Entf.",
			"quickSwitcherCustomizeBtn": "Tastenkürzel anpassen",
			"quickSwitcherWebPreviewHint": "Nach der Installation als Browser-Erweiterung öffnet diese Schaltfläche die Tastenkürzel-Verwaltung.",
			"rememberOpenTabs": "Tab-Speicher (Wiederherstellung nach Neustart anbieten)",
			"rememberOpenTabsHint": "Speichert geöffnete Tabs lokal (ohne Inkognito). Bei versehentlichem Schließen oder Stromausfall fragt Nexus Tab beim nächsten Start, ob sie wiederhergestellt werden sollen."
		},
		"widgets": {
			"subtitle": "Für einen klaren Startbildschirm sind alle Widgets standardmäßig deaktiviert. Unten aktivieren.",
			"opacityLabel": "Widget-Transparenz",
			"resetAllPositions": "Elementpositionen zurücksetzen",
			"toggleWidgetAria": "Widget {name} umschalten",
			"weatherTempUnitLabel": "Temperatureinheit",
			"weatherLocationModeLabel": "Standorterkennung",
			"weatherLocationAuto": "Automatisch",
			"weatherLocationAutoHint": "Per Netzwerk und Browser-Standortabfrage",
			"weatherLocationManual": "Manuell",
			"weatherLocationManualHint": "Beliebigen Ort weltweit suchen und festlegen",
			"weatherRefreshLocation": "Standort aktualisieren",
			"weatherCurrentLocationLabel": "Gewählter Ort",
			"weatherLocationAutoError": "Standort konnte nicht ermittelt werden. Berechtigung prüfen oder Ort manuell wählen.",
			"weatherSearchLabel": "Stadt, Gemeinde oder Dorf weltweit suchen",
			"weatherManualPinnedBadge": "Manuell fixiert",
			"weatherAutoModeBadge": "Automatisch"
		},
		"data": {
			"language": "Oberflächensprache",
			"strictOfflineMode": "Strikter Offline-Modus (alle Netzwerkanfragen blockieren)",
			"strictOfflineHint": "Deaktiviert das Nachladen von Favicons sowie Wetter- und Kurs-Updates — nutzt nur lokalen Cache und integrierte Symbole.",
			"exportJson": "Vollständiges Backup exportieren (.json)",
			"importJson": "Aus Datei wiederherstellen (.json / .html)",
			"importedStatus": "Importiert!",
			"importErrorStatus": "Fehler: beschädigte oder nicht unterstützte Datei",
			"migrationCenterTitle": "Lesezeichen-Migration & Backup",
			"migrationCenterDesc": "Import aus dem aktuellen Browser, Standard-HTML-Exporten, anderen Lesezeichen-Erweiterungen oder Nexus Tab-Sicherungen",
			"openMigrationCenter": "Import-Assistent öffnen",
			"autoBackupTitle": "Automatisches Festplatten-Backup",
			"autoBackupHint": "Wählen Sie eine Datei auf einem separaten Laufwerk oder in einem lokalen Cloud-Sync-Ordner. Nexus Tab aktualisiert sie automatisch nach Änderungen für 1-Klick-Wiederherstellung.",
			"autoBackupChoose": "Datei / Ordner für Auto-Backup wählen",
			"autoBackupChangeFile": "Datei ändern",
			"autoBackupActive": "Auto-Backup aktiv",
			"autoBackupNeedsPermission": "Schreibzugriff muss nach Browser-Neustart bestätigt werden",
			"autoBackupResume": "Auto-Backup fortsetzen",
			"autoBackupDisconnect": "Trennen",
			"autoBackupUnsupported": "Automatisches Festplatten-Backup wird in modernen Desktop-Browsern mit Dateisystemzugriff unterstützt.",
			"autoBackupLastSaved": "Gespeichert um {time}",
			"browserSyncTitle": "Browser-Profilsynchronisation",
			"browserSyncDesc": "Lesezeichen, Themes, Messenger und Widgets werden automatisch über Ihr Browserprofil ohne Konto synchronisiert.",
			"browserSyncSynced": "Synchronisiert",
			"browserSyncQuota": "Sync-Speicher voll — reduzieren Sie Lesezeichen oder nutzen Sie Auto-Backup",
			"browserSyncUnavailable": "Aktiv bei Installation als Browser-Erweiterung",
			"syncRestoredToast": "Daten aus der Browser-Synchronisation wiederhergestellt",
			"portableTitle": "Portables Backup (Komplettpaket)",
			"portableDesc": "Enthält Lesezeichen, Ordner, Arbeitsbereiche, Theme, Akzent, Messenger, Einstellungen und Widget-Positionen.",
			"resetDefaults": "Auf Werkseinstellungen zurücksetzen",
			"resetConfirm": "Alle Lesezeichen und Einstellungen zurücksetzen?",
			"confirmYes": "Ja",
			"extensionGuideTitle": "Erweiterung erstellen & laden (Manifest V3)",
			"extensionStep1": "1. Produktionspaket bauen: npm install && npm run build",
			"extensionStep2": "2. Erweiterungsseite im Browser öffnen und Entwicklermodus aktivieren.",
			"extensionStep3": "3. Auf „Entpackte Erweiterung laden“ klicken und den Ordner dist wählen."
		}
	},
	messengerDock: {
		"dockAria": "Schnellzugriff Web-Messenger",
		"customizeTooltip": "Messenger anpassen",
		"customizeAria": "Messenger-Leiste anpassen",
		"menuCustomizeIcon": "Symbol & Farbe anpassen...",
		"menuOpenNewTab": "In neuem Tab öffnen",
		"menuResetDefault": "Auf Standard zurücksetzen",
		"menuAddMessenger": "Messenger hinzufügen...",
		"menuHideFromDock": "Aus Leiste ausblenden"
	},
	messengerEditor: {
		"dialogAria": "Messenger-Symbol anpassen",
		"titleAdd": "Eigenen Messenger hinzufügen",
		"titleEdit": "Messenger anpassen: {name}",
		"closeAria": "Messenger-Editor schließen",
		"addNewBtn": "Neu",
		"defaultName": "Messenger",
		"modeVector": "Vektor-SVG",
		"modeCustom": "Eigenes Bild",
		"modeFavicon": "Auto-Favicon",
		"bgGlassLabel": "Theme-Glas",
		"moveLeftAria": "Nach links verschieben",
		"moveRightAria": "Nach rechts verschieben",
		"resetBtn": "Zurücksetzen",
		"deleteAria": "Messenger löschen",
		"sectionIconTitle": "1. Symbolquelle",
		"tabSvg": "SVG-Symbol",
		"tabFavicon": "Auto-Favicon",
		"tabCustom": "Eigenes Bild",
		"uploadCustomBtn": "Eigenes Symbol hochladen (PNG / JPEG / WebP)",
		"faviconHint": "Automatisches Laden des Website-Symbols aktiv",
		"sectionBgTitle": "2. Hintergrundfarbe der Kachel",
		"glassTintBtn": "Glas / Theme-Ton",
		"customBgAria": "Eigene Hintergrundfarbe",
		"customBgLabel": "Eigene",
		"sectionSymbolTitle": "3. SVG-Symbolfarbe",
		"symbolWhite": "Weiß",
		"symbolDark": "Dunkel",
		"symbolAccent": "Theme-Akzent",
		"customSymbolAria": "Eigene Symbolfarbe",
		"customSymbolLabel": "Eigene Farbe",
		"nameLabel": "Messenger-Name",
		"urlLabel": "Web-Adresse (URL)",
		"showInDockLabel": "Diesen Messenger in der Leiste anzeigen",
		"closeBtn": "Schließen",
		"addToDockBtn": "Zur Leiste hinzufügen",
		"doneBtn": "Fertig",
		"invalidUrlError": "Bitte geben Sie eine gültige URL mit http:// oder https:// ein",
		"imageInvalidMime": "Nur PNG-, JPEG- oder WebP-Bilder sind zulässig (SVG-Dateien sind aus Sicherheitsgründen blockiert).",
		"imageTooLarge": "Bilddatei ist zu groß (max. 8 MB).",
		"imageFailed": "Bilddatei konnte nicht verarbeitet werden.",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "Chat",
			"phone": "Anruf",
			"mail": "E-Mail",
			"community": "Community",
			"globe": "Web-Globus"
		},
		"bgPresetLabels": {
			"whatsapp": "WhatsApp Grün",
			"wechat": "WeChat Smaragd",
			"telegram": "Telegram Himmelblau",
			"max": "MAX Indigo",
			"blue": "Blau",
			"purple": "Violett",
			"pink": "Pink",
			"orange": "Orange",
			"slate": "Dunkelgrau"
		}
	},
	migration: {
		"modalTitle": "Lesezeichen-Migration & Backup",
		"modalSubtitle": "Ordner aus dem aktuellen Browser, Standard-HTML-Lesezeichen, anderen Visual-Bookmark-Dateien und Nexus Tab-Backups importieren",
		"sourceBrowserTitle": "Lesezeichen aus Browser importieren",
		"sourceBrowserDesc": "Ordner aus der Lesezeichenleiste und Schnellwahl des Browsers auswählen",
		"sourceBrowserBtn": "Aus Browser importieren",
		"sourceBrowserDenied": "Lesezeichen-Berechtigung verweigert. Sie können unten eine Exportdatei hochladen.",
		"sourceBrowserWebPreview": "Der direkte Browser-Import funktioniert nach Installation als Erweiterung. Hier können Sie eine Datei (.html / .json) hochladen.",
		"sourceFileTitle": "Aus Datei laden (.html / .json)",
		"sourceFileDesc": "Unterstützt Standard-Browserlesezeichen, Exporte anderer Erweiterungen und Nexus Tab-Backups",
		"sourceFileBtn": "Datei laden (.html / .json)",
		"sourceFileDrop": "oder Datei hier ablegen",
		"parseError": "Dateiformat konnte nicht erkannt werden oder keine sicheren http/https-Links enthalten.",
		"detectedFormatLabel": "Erkanntes Format:",
		"formats": {
			"chrome-bookmarks": "Aktuelle Browser-Lesezeichen",
			"netscape-html": "HTML-Lesezeichen (Standardexport)",
			"speed-dial-2": "Visuelle Lesezeichen (JSON)",
			"fvd-speed-dial": "Visuelle Lesezeichen (JSON)",
			"group-speed-dial": "Gruppierte Lesezeichen (JSON)",
			"toby-json": "Lesezeichen-Sammlungen (JSON)",
			"nexus-backup": "Vollständiges Nexus Tab-Backup"
		},
		"selectFoldersTitle": "Ordner für Import auswählen",
		"selectAll": "Alle auswählen",
		"deselectAll": "Auswahl aufheben",
		"speedDialBadge": "Schnellwahl",
		"linksCount": "{count} Links",
		"placementTitle": "Zielort für Lesezeichen",
		"placementWorkspaces": "Eigene Arbeitsbereiche (Tabs) pro Ordner anlegen",
		"placementFolders": "Als Ordner im aktuellen Bereich hinzufügen",
		"mergeTitle": "Importmodus",
		"mergeAppend": "An bestehende anhängen",
		"mergeReplace": "Aktuelle ersetzen",
		"skipDuplicatesLabel": "Doppelte URLs überspringen",
		"previewTitle": "Import-Vorschau",
		"previewWorkspaces": "Bereiche",
		"previewFolders": "Ordner",
		"previewSites": "Websites",
		"previewDuplicates": "Duplikate übersprungen",
		"previewUnsafe": "Unsichere URLs gefiltert",
		"backBtn": "Zurück",
		"applyBtn": "Jetzt importieren",
		"successTitle": "Import erfolgreich abgeschlossen",
		"successHint": "Alle importierten Websites wurden zu Ihrem Speed Dial hinzugefügt und erhielten automatische Symbole.",
		"doneBtn": "Fertig",
		"directBrowserSuccessToast": "Auf Desktop gespeichert: {bookmarks} Links, {folders} Ordner",
		"directBrowserNoNewToast": "Keine neuen Lesezeichen — alle Links sind bereits auf dem Desktop"
	},
	widgets: {
		"weather": {
			"name": "Wetter",
			"description": "Aktuelles Wetter, gefühlte Temperatur, Wind, Niederschlag und Animation",
			"cityPlaceholder": "Stadt oder Ort weltweit suchen (z. B. Berlin, Tokio)...",
			"locateMe": "Meinen Standort nutzen",
			"locating": "Standort wird ermittelt...",
			"currentLocationFallback": "Aktueller Standort",
			"savedCitiesTitle": "Gespeicherte Städte",
			"searchResultsTitle": "Suchergebnisse (Open-Meteo)",
			"searching": "Suche Orte...",
			"noResults": "Keine passenden Orte gefunden",
			"offlineSearchDisabled": "Strikter Offline-Modus aktiv. Deaktivieren Sie ihn in den Dateneinstellungen, um neue Orte zu suchen.",
			"addToFavorites": "Zu Favoriten hinzufügen",
			"removeFromFavorites": "Aus Favoriten entfernen",
			"changeLocation": "Stadt & Land wählen",
			"closeCityPopoverAria": "Stadtauswahl schließen",
			"toggleUnitAria": "Zwischen Celsius und Fahrenheit wechseln",
			"realWeatherAuto": "Auto (Live)",
			"demoModeLabel": "Effekt:",
			"feelsLike": "Gefühlt",
			"wind": "Wind",
			"windUnit": "m/s",
			"precipitation": "Niederschl.",
			"precipUnit": "mm",
			"updatedAt": "Aktualisiert {time}",
			"refresh": "Aktualisieren",
			"loading": "Wetterdaten werden geladen...",
			"offlineCached": "Offline (Cache)",
			"cacheTag": "(Cache)",
			"displayModeLabel": "Größe des Wetter-Widgets",
			"modeFull": "Vollansicht",
			"modeMini": "Mini-Modus",
			"switchToMini": "In Mini-Modus wechseln",
			"switchToFull": "Vollansicht öffnen",
			"resetPosition": "Standardposition wiederherstellen",
			"dragHint": "Widget frei auf dem Desktop verschieben",
			"conditions": {
				"clear-day": "Klar",
				"clear-night": "Klare Nacht",
				"partly-cloudy": "Teilweise bewölkt",
				"cloudy": "Bewölkt",
				"fog": "Nebel",
				"rain": "Regen",
				"snow": "Schnee",
				"storm": "Gewitter"
			}
		},
		"calculator": {
			"name": "Rechner",
			"description": "Kompakter Rechner mit Tastaturunterstützung und Verlauf",
			"history": "Rechenverlauf",
			"clearHistory": "Leeren"
		},
		"notes": {
			"name": "Notizen",
			"description": "Schneller lokaler Notizblock mit automatischem Speichern",
			"newNote": "Neue Notiz",
			"searchPlaceholder": "Notizen durchsuchen...",
			"emptyNotes": "Noch keine Notizen. Erstellen Sie die erste!",
			"copy": "Kopieren",
			"copied": "Kopiert",
			"delete": "Notiz löschen",
			"untitled": "Ohne Titel"
		},
		"currency": {
			"name": "Wechselkurse",
			"description": "Aktuelle Kurse für USD, EUR, RUB, CNY, BTC/ETH mit Währungsrechner",
			"baseCurrency": "Basiswährung",
			"converterAmount": "Betrag umrechnen",
			"refresh": "Kurse aktualisieren",
			"updatedAt": "Stand {time}",
			"cachedBadge": "Zwischengespeichert"
		}
	},
	popup: {
		"openHome": "Nexus Tab öffnen",
		"pageTitleLabel": "Seitentitel",
		"pageUrlLabel": "Website-URL",
		"workspaceLabel": "Arbeitsbereich",
		"folderLabel": "Ordner",
		"rootGridOption": "Hauptansicht",
		"duplicateWarning": "Diese Website ist bereits im gewählten Bereich gespeichert",
		"addButton": "Zu Nexus Tab hinzufügen",
		"savedStatus": "Gespeichert!",
		"restrictedPage": "Browser-Systemseiten können nicht gespeichert werden",
		"restrictedHint": "Öffnen Sie eine normale Website (http oder https), um sie hinzuzufügen.",
		"openHomeButton": "Startseite öffnen",
		"lockedWorkspaceNotice": "Geschützte Bereiche sind hier gesperrt — entsperren Sie den Tab zuerst auf der Startseite.",
		"allWorkspacesLockedNotice": "Alle Arbeitsbereiche sind mit einer PIN geschützt. Entsperren Sie zuerst einen Bereich in Nexus Tab."
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · AN",
		"tooltipActive": "Lokaler Proxy 127.0.0.1:{port} ({protocol}) aktiv",
		"tooltipInactive": "Lokalen DPI-Proxy aktivieren (127.0.0.1:{port})",
		"ariaToggle": "Lokalen DPI-Proxy umschalten"
	},
	tabSwitcher: {
		"searchPlaceholder": "Offene Tabs nach Titel oder Website filtern...",
		"footerHint": "↑↓ / Tab wählen · Enter wechseln · Del schließen · Esc abbrechen",
		"emptySearch": "Keine passenden offenen Tabs gefunden",
		"currentBadge": "Aktuell",
		"otherWindowBadge": "Anderes Fenster",
		"closeTabAria": "Tab schließen",
		"tabsCount": "{count} Tabs"
	},
	updates: {
		"bannerTitle": "Nexus Tab Update v{version} verfügbar",
		"bannerBackupHint": "Speichern Sie vor dem Update Ihre Einstellungsdatei.",
		"bannerDetails": "Details",
		"bannerDismissAria": "Update-Hinweis schließen",
		"aboutSubtitle": "Speed-Dial-Startseite, Messenger-Leiste & Tab-Manager",
		"currentVersionLabel": "Aktuelle Version",
		"lastCheckedLabel": "Zuletzt geprüft",
		"neverChecked": "Noch nicht geprüft",
		"checkNowBtn": "Nach Updates suchen",
		"checkingLabel": "Prüfe...",
		"upToDateStatus": "Sie nutzen bereits die neueste Version (v{version}).",
		"noReleasesStatus": "Auf GitHub sind noch keine Releases veröffentlicht.",
		"offlineBlockedStatus": "Strikter Offline-Modus aktiv — Update-Prüfung pausiert.",
		"errorStatus": "Updates konnten nicht geprüft werden ({reason}).",
		"availableBadge": "Neue Version verfügbar: v{version}",
		"changelogTitle": "Änderungshinweise",
		"noChangelogText": "Vollständige Hinweise finden Sie auf der GitHub-Release-Seite.",
		"downloadZipBtn": "Update-ZIP herunterladen",
		"openReleaseBtn": "Release auf GitHub öffnen",
		"manualUpdateHint": "Entpacken Sie das ZIP-Archiv über Ihren Erweiterungsordner und klicken Sie auf der Erweiterungsseite des Browsers auf „Neu laden“.",
		"repositoryLinkLabel": "GitHub-Repository"
	},
	workspaceLock: {
		"menuOptionsAria": "Optionen für Arbeitsbereich {name}",
		"protectWithPin": "Mit PIN schützen",
		"changePin": "PIN ändern",
		"removePin": "PIN-Schutz aufheben",
		"unlockWorkspace": "Entsperren",
		"lockNow": "Jetzt sperren",
		"lockedTitle": "Bereich ist geschützt",
		"lockedSubtitle": "Geben Sie Ihre PIN ein, um die Lesezeichen dieses Bereichs zu entschlüsseln.",
		"pinPlaceholder": "PIN eingeben",
		"showPinAria": "PIN anzeigen",
		"hidePinAria": "PIN verbergen",
		"unlockBtn": "Entsperren",
		"unlockingBtn": "Entschlüsseln...",
		"wrongPinError": "Falsche PIN",
		"zeroDiskHint": "Ihre PIN wird nicht auf dem Datenträger gespeichert. Bei Verlust ist keine Wiederherstellung möglich.",
		"protectModalTitle": "Arbeitsbereich mit PIN schützen",
		"changeModalTitle": "Bereichs-PIN ändern",
		"removeModalTitle": "PIN-Schutz aufheben",
		"protectModalSubtitle": "Lesezeichen in diesem Bereich werden lokal mit AES-256-GCM verschlüsselt.",
		"changeModalSubtitle": "Aktuelle PIN eingeben und eine neue PIN festlegen (mindestens 4 Zeichen).",
		"removeModalSubtitle": "Aktuelle PIN eingeben, um diesen Bereich zu entschlüsseln und den Schutz aufzuheben.",
		"currentPinLabel": "Aktuelle PIN",
		"newPinLabel": "Neue PIN",
		"confirmPinLabel": "PIN bestätigen",
		"pinMinLengthError": "Die PIN muss mindestens 4 Zeichen oder Ziffern enthalten",
		"pinMismatchError": "PINs stimmen nicht überein",
		"enableProtectionBtn": "Verschlüsseln & schützen",
		"savePinBtn": "Neue PIN speichern",
		"removeProtectionBtn": "Schutz aufheben",
		"savingBtn": "Verschlüsseln...",
		"unlockRequiredNotice": "Entsperren Sie zuerst diesen geschützten Bereich, um Lesezeichen hinzuzufügen oder zu ändern.",
		"unlockBeforeDeleteNotice": "Entsperren Sie zuerst den Tab, bevor Sie einen geschützten Bereich löschen.",
		"dropBlockedToast": "Entsperren Sie diesen Bereich zuerst, um ein Element dorthin zu verschieben",
		"protectedTabBadgeLocked": "PIN-geschützt (gesperrt)",
		"protectedTabBadgeUnlocked": "Entsperrt (klicken zum Sperren)",
		"autoLockHint": "Automatische Sperre nach 10 Min. Inaktivität"
	},
	sessionRestore: {
		"title": "Zuvor geöffnete Tabs wiederherstellen?",
		"subtitle": "Gespeicherte Tabs: {count}",
		"confirmBtn": "Ja",
		"declineBtn": "Nein",
		"showList": "Liste anzeigen",
		"hideList": "Liste ausblenden"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "Nexus Radio öffnen",
		"title": "Nexus Radio",
		"settingsAria": "Radio-Einstellungen",
		"closeAria": "Radio schließen",
		"chooseCountry": "Land",
		"chooseStation": "Sender",
		"searchCountryPlaceholder": "Land suchen...",
		"searchStationPlaceholder": "Sender suchen...",
		"allGenres": "Alle Genres",
		"sortPopularity": "Beliebt",
		"sortName": "A–Z",
		"favoritesTab": "Favoriten",
		"stationsTab": "Sender",
		"loadMore": "Mehr laden",
		"noCountries": "Keine Länder gefunden",
		"noStations": "Keine Sender gefunden",
		"noFavorites": "Keine Favoriten gespeichert",
		"favoriteAdd": "Zu Favoriten hinzufügen",
		"favoriteRemove": "Aus Favoriten entfernen",
		"favoriteUnavailable": "Sender ist möglicherweise nicht mehr verfügbar",
		"prevStation": "Vorheriger Sender",
		"nextStation": "Nächster Sender",
		"play": "Abspielen",
		"pause": "Pause",
		"mute": "Stumm",
		"unmute": "Ton an",
		"volumeAria": "Radio-Lautstärke",
		"statusReady": "Bereit zum Abspielen",
		"statusLoading": "Laden...",
		"statusPlaying": "Läuft",
		"statusPaused": "Pausiert",
		"statusError": "Verbindungsfehler",
		"statusUnavailable": "Sender nicht verfügbar",
		"statusMixedContent": "HTTP-Stream vom Browser blockiert",
		"offlineNotice": "Offline-Modus aktiv — zwischengespeicherter Katalog",
		"apiErrorCached": "Server nicht erreichbar — Cache aktiv",
		"apiErrorRetry": "Erneut",
		"loadingCountries": "Länder werden geladen...",
		"loadingStations": "Sender werden geladen...",
		"selectStationHint": "Sender wählen",
		"catalogUpdatedAt": "Katalog aktualisiert: {date}",
		"refreshCatalogBtn": "Katalog aktualisieren",
		"refreshingCatalog": "Aktualisierung...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "Integriertes Internetradio über den offenen Radio-Browser-Katalog (ohne Telemetrie).",
		"settingsEnabled": "RADIO-Taste anzeigen",
		"settingsDefaultVolume": "Standardlautstärke",
		"settingsAutoRefresh": "Katalog automatisch aktualisieren",
		"settingsRefreshInterval": "Aktualisierungsintervall",
		"settingsHoursLabel": "{hours} Std.",
		"settingsRememberCountry": "Letztes Land merken",
		"settingsShowFavorites": "Favoriten anzeigen",
		"settingsDisableModule": "Radiomodul deaktivieren",
		"settingsEnableModule": "Radiomodul aktivieren"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "VideoLoader öffnen",
		"title": "VideoLoader",
		"closeAria": "VideoLoader schließen",
		"settingsAria": "VideoLoader-Einstellungen",
		"pauseAria": "Pause",
		"resumeAria": "Fortsetzen",
		"cancelAria": "Download abbrechen",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "Suche Mediendatei...",
		"subtitleDownloading": "Lädt · {received} von {total}",
		"subtitleDownloadingUnknown": "Lädt...",
		"subtitlePaused": "Pausiert",
		"subtitleCompleted": "Fertig · {total}",
		"subtitleCompletedSimple": "Gespeichert",
		"statusReady": "Bereit",
		"statusFetching": "Suche",
		"statusDownloading": "Download",
		"statusPaused": "Pause",
		"statusCompleted": "Fertig",
		"statusError": "Fehler",
		"urlLabel": "URL:",
		"urlPlaceholder": "Link einfügen",
		"pasteAria": "Einfügen",
		"clearAria": "Leeren",
		"downloadBtn": "Laden",
		"showFileBtn": "Ordner öffnen",
		"settingsTitle": "Einstellungen",
		"folderLabel": "Download-Ordner",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "Download-Ordner wählen",
		"pickFolderBtn": "Wählen",
		"resetFolderAria": "Auf Standard-Downloads zurücksetzen",
		"defaultFolderPrefix": "Downloads",
		"folderNotSelected": "Nicht gewählt",
		"folderSelectPrompt": "Speicherort wählen",
		"folderPickerUnavailable": "Ordnerwahl ist in der installierten Erweiterung verfügbar",
		"folderPickerIframeHint": "Der Dateidialog wird in der eingebetteten Vorschau blockiert.",
		"openInNewTabBtn": "In neuem Tab öffnen",
		"saveAsLabel": "Im Systemdialog wählen",
		"saveAsHint": "Ordner wird bei jedem Download gewählt — unabhängig von den Browsereinstellungen",
		"themeLabel": "Design",
		"themeDark": "Dunkel",
		"themeLight": "Hell",
		"pinLabel": "Schaltfläche fixieren",
		"pinnedState": "Fixiert",
		"movableState": "Beweglich",
		"resetPositionBtn": "Position zurücksetzen",
		"historyTitle": "Letzte Downloads",
		"historyEmpty": "Noch leer",
		"clearHistoryBtn": "Leeren",
		"removeFileAria": "Datei löschen",
		"showItemAria": "Im Ordner zeigen",
		"hideModuleBtn": "Ausblenden",
		"helperOnline": "Lokaler yt-dlp-Helfer aktiv",
		"helperOptional": "Optionaler lokaler yt-dlp-Helfer unterstützt",
		"errBadUrl": "Bitte gültigen http/https-Link eingeben",
		"errPlaylist": "HLS/DASH-Playlists werden nicht direkt unterstützt",
		"errNoDirect": "Keine direkte Datei gefunden",
		"errTimeout": "Zeitüberschreitung der Website",
		"errHelper": "yt-dlp-Helfer fehlgeschlagen",
		"errFailed": "Download abgebrochen",
		"errUnavailable": "Nur in der installierten Erweiterung verfügbar",
		"settingsSectionTitle": "VideoLoader — Video & Suno",
		"settingsSectionDesc": "Schnell-Download für TikTok, Instagram, YouTube und Suno (ohne API-Schlüssel).",
		"settingsEnabled": "VIDEO-Schaltfläche anzeigen",
		"settingsPinned": "Position fixieren",
		"settingsPinnedHint": "Ausschalten, um die Schaltfläche frei zu verschieben"
	}
};
var es_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "Almacenamiento del navegador lleno: se borró el fondo personalizado pesado para proteger sus marcadores y notas.",
		"closeNotification": "Cerrar notificación",
		"closeWidgetAria": "Cerrar widget",
		"workspacesAria": "Espacios de trabajo",
		"privacyNormal": "100% local • Sin cuentas • Sin rastreo",
		"privacyOffline": "Modo sin conexión • Sin red"
	},
	search: {
		"placeholder": "Buscar en {engine} o filtrar marcadores y pestañas...",
		"switchEngine": "Cambiar buscador",
		"clearSearch": "Limpiar búsqueda",
		"matchesBookmarks": "Marcadores Speed Dial",
		"matchesTabs": "Pestañas abiertas",
		"openSite": "Abrir",
		"switchTab": "Cambiar",
		"pressEnter": "Pulsa Enter para buscar en {engine}"
	},
	workspaces: {
		"add": "Nuevo espacio",
		"rename": "Renombrar espacio",
		"delete": "Eliminar espacio",
		"promptName": "Nombre del espacio:",
		"cannotDeleteLast": "No se puede eliminar el último espacio",
		"movedItemToast": "Movido a «{name}»",
		"trashName": "Papelera",
		"emptyTrashBtn": "Vaciar papelera"
	},
	speedDial: {
		"addTile": "Añadir",
		"addBookmarkTitle": "Nuevo marcador",
		"editBookmarkTitle": "Editar marcador",
		"createFolderTitle": "Nueva carpeta",
		"titleLabel": "Título",
		"urlLabel": "Dirección web (URL)",
		"customIconLabel": "Icono del sitio (Automático)",
		"autoIconStatus": "Icono automático del sitio",
		"customIconStatus": "Icono personalizado subido",
		"uploadImage": "Subir imagen",
		"clearIcon": "Restaurar icono automático",
		"save": "Guardar",
		"cancel": "Cancelar",
		"delete": "Eliminar",
		"openInNewTab": "Abrir en pestaña nueva",
		"edit": "Editar",
		"createFolder": "Crear carpeta",
		"moveOutOfFolder": "Sacar de la carpeta",
		"emptyWorkspace": "Aún no hay marcadores en este espacio",
		"emptyWorkspaceCta": "Añadir primer marcador",
		"folderItemsCount": "{count} elementos",
		"dropToFolderHint": "Arrastra un mosaico sobre otro para agruparlos en una carpeta",
		"folderNameAria": "Nombre de la carpeta",
		"folderPlaceholder": "Trabajo / Proyectos",
		"autoFaviconPrompt": "Introduce la URL para cargar el icono",
		"workspaceSubheaderHint": "Arrastra mosaicos para ordenar o suéltalos en las pestañas superiores",
		"importFromBrowserBtn": "Importar del navegador",
		"addBtn": "+ Añadir"
	},
	tabs: {
		"buttonLabel": "Pestañas abiertas",
		"panelTitle": "Gestor de pestañas",
		"closePanelAria": "Cerrar panel de pestañas",
		"searchPlaceholder": "Filtrar pestañas abiertas...",
		"openTabsSection": "Abiertas ahora ({count})",
		"recentlyClosedSection": "Cerradas recientemente",
		"addToSpeedDial": "A Speed Dial",
		"addedToSpeedDial": "Añadido",
		"switchToTab": "Ir a la pestaña",
		"closeTab": "Cerrar pestaña",
		"restoreTab": "Restaurar",
		"noMatchingTabs": "No se encontraron pestañas abiertas",
		"demoBadge": "Modo vista previa (sin API de pestañas)",
		"openCountSummary": "Abiertas: {count}",
		"duplicatesCountSummary": "Duplicadas: {count}",
		"removeDuplicates": "Eliminar duplicados",
		"removedDuplicatesNotice": "Duplicados cerrados: {count}",
		"noDuplicatesNotice": "No se encontraron pestañas duplicadas",
		"exportAllToDesktop": "Guardar pestañas abiertas en el escritorio",
		"exportAllResultNotice": "Se guardaron {count} pestañas en el escritorio",
		"exportAllAlreadySavedNotice": "Todas las pestañas abiertas ya están en este escritorio"
	},
	contextMenu: {
		"open": "Abrir sitio web",
		"openNewTab": "Abrir en pestaña nueva",
		"edit": "Editar...",
		"delete": "Eliminar",
		"addBookmark": "Añadir marcador...",
		"addFolder": "Nueva carpeta...",
		"openTabs": "Pestañas abiertas",
		"settings": "Ajustes de Nexus Tab...",
		"restoreFromTrash": "Restaurar de la papelera",
		"deletePermanently": "Eliminar permanentemente"
	},
	settings: {
		"title": "Ajustes del sistema",
		"closeSettings": "Cerrar ajustes",
		"tabs": {
			"appearance": "General",
			"messengers": "Barra de mensajería",
			"bookmarks": "Marcadores y búsqueda",
			"widgets": "Widgets",
			"data": "Datos y copia",
			"about": "Acerca de"
		},
		"shortcuts": {
			"title": "Atajos de teclado",
			"quickSwitcher": "Cambio rápido de pestañas",
			"searchEverywhere": "Buscar en todo",
			"newTab": "Nueva pestaña",
			"closeOrCancel": "Cerrar ventana / cancelar arrastre",
			"customizeInBrowserBtn": "Cambiar atajos en el navegador"
		},
		"messengers": {
			"showDock": "Mostrar barra inferior de mensajería",
			"dockSize": "Tamaño de iconos de mensajería",
			"sizeCompact": "Compacto",
			"sizeNormal": "Normal",
			"sizeLarge": "Grande",
			"listTitle": "Mensajeros web de acceso rápido",
			"addMessenger": "Añadir mensajero",
			"customizeIcon": "Personalizar icono y color",
			"resetItemDefault": "Restablecer predeterminado",
			"resetAllDock": "Restaurar grupo predeterminado (WhatsApp, WeChat, Telegram, MAX)",
			"moveLeft": "Mover a la izquierda",
			"moveRight": "Mover a la derecha",
			"deleteItemAria": "Eliminar {name}",
			"enableItemAria": "Activar {name}"
		},
		"appearance": {
			"theme": "Tema visual",
			"themeLight": "Claro",
			"themeDark": "Oscuro",
			"themeAuto": "Auto (Sistema)",
			"themes": {
				"auto": "Auto (Sistema)",
				"macos-light": "Claro puro",
				"macos-dark": "Oscuro puro",
				"amoled-obsidian": "AMOLED Obsidian",
				"nordic-frost": "Nordic Frost",
				"sonoma-dusk": "Ocaso cálido",
				"evergreen": "Evergreen (Bosque oscuro)",
				"midnight-indigo": "Midnight Indigo",
				"warm-paper": "Warm Paper (Arena)",
				"graphite-mono": "Graphite Mono"
			},
			"accentColor": "Color de acento",
			"accents": {
				"theme": "Predeterminado (del tema)",
				"blue": "Azul",
				"purple": "Morado",
				"pink": "Rosa",
				"red": "Rojo",
				"orange": "Naranja",
				"amber": "Ámbar",
				"green": "Verde",
				"graphite": "Grafito",
				"custom": "Color propio"
			},
			"syncWallpaperWithTheme": "Sincronizar fondo con el tema",
			"syncWallpaperHint": "Aplica automáticamente el degradado del tema (excepto fotos propias)",
			"desktopTextColor": "Color del texto en escritorio",
			"desktopTextAuto": "Auto (del tema)",
			"desktopTextLight": "Claro",
			"desktopTextDark": "Oscuro",
			"wallpaper": "Fondo de escritorio",
			"customWallpaper": "Subir fondo propio",
			"wallpaperFit": "Ajuste de imagen",
			"wallpaperFitContainBlur": "Imagen completa + bordes difuminados",
			"wallpaperFitContain": "Imagen completa (fondo del tema)",
			"wallpaperFitCover": "Llenar pantalla",
			"wallpaperPosX": "Desplazamiento horizontal (X)",
			"wallpaperPosY": "Desplazamiento vertical (Y)",
			"wallpaperInvalidMime": "Solo se permiten imágenes PNG, JPEG o WebP (SVG está bloqueado por seguridad).",
			"wallpaperTooLarge": "La imagen de fondo es demasiado grande (máx. 8 MB).",
			"wallpaperLoadFailed": "No se pudo cargar la imagen de fondo.",
			"solidColor": "Color sólido",
			"themeTextureIntensity": "Intensidad de textura del tema",
			"textureOff": "Apagado",
			"textureSoft": "Suave",
			"textureVivid": "Expresiva",
			"textureDisabledInSolidHint": "Desactivado en modo de color sólido",
			"blur": "Desenfoque de fondo",
			"dim": "Oscurecimiento de fondo",
			"iconBackdrop": "Fondo de iconos",
			"iconBackdropBorderless": "Sin borde",
			"iconBackdropGlass": "Cristal esmerilado",
			"iconBackdropHint": "Sin borde coloca logos completos directamente sobre el fondo; el cristal esmerilado aparece solo tras iconos pequeños o monogramas.",
			"tileSize": "Tamaño de mosaicos",
			"sizeSmall": "Compacto",
			"sizeMedium": "Mediano",
			"sizeLarge": "Grande",
			"columns": "Columnas",
			"gap": "Espaciado",
			"panelOpacity": "Opacidad de paneles",
			"animations": "Animaciones fluidas de interfaz y clima",
			"showLogo": "Mostrar logotipo Nexus Tab",
			"showClock": "Mostrar reloj y fecha sobre el buscador",
			"showTileDomain": "Mostrar dominio web bajo el nombre del mosaico",
			"showMessengerDock": "Mostrar barra inferior de mensajería",
			"resetAllPositions": "Restablecer posiciones"
		},
		"bookmarks": {
			"showSearch": "Mostrar barra de búsqueda",
			"resetSearchPosition": "Posición de la barra de búsqueda",
			"resetSearchPositionBtn": "Restablecer arriba",
			"defaultEngine": "Buscador predeterminado",
			"openInNewTab": "Abrir sitios y mensajeros en una pestaña nueva",
			"openOnStartup": "Abrir Nexus Tab al iniciar el navegador",
			"openOnStartupHint": "Si el navegador abre otra página al iniciar, elija «Abrir la página Nueva pestaña» en los ajustes de inicio del navegador.",
			"switchToExistingTabForMessengers": "Cambiar a pestaña ya abierta en mensajeros",
			"switchToExistingTabForBookmarks": "Cambiar a pestaña ya abierta en marcadores",
			"autoFocusSearch": "Enfocar búsqueda automáticamente al abrir pestaña",
			"showTabManagerButton": "Mostrar botón de pestañas abiertas",
			"refreshInterval": "Intervalo de actualización (Clima / Divisas)",
			"minutes": "{min} min",
			"dpiTitle": "Botón de omisión DPI (Proxy local)",
			"dpiDescription": "Añade un interruptor rápido en la esquina inferior derecha. Conecta el navegador a un programa DPI local en su PC (127.0.0.1). Nota: si el programa no está activo en ese puerto, los sitios no cargarán hasta apagarlo.",
			"showDpiButton": "Mostrar botón DPI abajo a la derecha",
			"dpiProtocol": "Protocolo proxy local",
			"dpiPort": "Puerto local",
			"dpiHostLabel": "Host local",
			"dpiHint": "Indique el protocolo y puerto configurados en su PC (normalmente SOCKS5 en puerto 1080). El tráfico permanece siempre en su equipo.",
			"quickSwitcherTitle": "Cambio rápido de pestañas (MRU)",
			"quickSwitcherDesc": "Salte al instante entre pestañas recientes de todas las ventanas desde cualquier página web.",
			"quickSwitcherToggleLabel": "Alternar al instante a la pestaña anterior",
			"quickSwitcherToggleDesc": "Alterna entre las dos pestañas usadas más recientemente (funciona incluso en páginas del sistema).",
			"quickSwitcherOverlayLabel": "Abrir selector flotante de pestañas",
			"quickSwitcherOverlayDesc": "Muestra una lista ordenada por uso reciente con búsqueda instantánea y cierre rápido con Supr.",
			"quickSwitcherCustomizeBtn": "Personalizar atajos",
			"quickSwitcherWebPreviewHint": "La configuración de atajos se abre en la página de extensiones cuando Nexus Tab está instalado como extensión.",
			"rememberOpenTabs": "Memoria de pestañas (ofrecer restaurar tras reinicio)",
			"rememberOpenTabsHint": "Guarda las pestañas abiertas localmente (sin incógnito). Si el navegador se cierra por accidente o se va la luz, preguntará si deseas restaurarlas al abrirlo de nuevo."
		},
		"widgets": {
			"subtitle": "Todos los widgets están desactivados por defecto para mantener limpia la pantalla inicial. Actívelos abajo.",
			"opacityLabel": "Opacidad de widgets",
			"resetAllPositions": "Restablecer posiciones",
			"toggleWidgetAria": "Activar widget {name}",
			"weatherTempUnitLabel": "Unidad de temperatura",
			"weatherLocationModeLabel": "Detección de ubicación",
			"weatherLocationAuto": "Automático",
			"weatherLocationAutoHint": "Mediante red y geolocalización del navegador",
			"weatherLocationManual": "Manual",
			"weatherLocationManualHint": "Buscar y fijar cualquier localidad del mundo",
			"weatherRefreshLocation": "Actualizar ubicación",
			"weatherCurrentLocationLabel": "Localidad seleccionada",
			"weatherLocationAutoError": "No se pudo detectar la ubicación. Revisa los permisos del navegador o elige una ciudad manualmente.",
			"weatherSearchLabel": "Buscar ciudad, pueblo o aldea",
			"weatherManualPinnedBadge": "Fijado manualmente",
			"weatherAutoModeBadge": "Automático"
		},
		"data": {
			"language": "Idioma de la interfaz",
			"strictOfflineMode": "Modo sin conexión estricto (bloquear red)",
			"strictOfflineHint": "Desactiva la carga remota de iconos y actualizaciones de clima/divisas; usa solo caché local e iconos integrados.",
			"exportJson": "Exportar copia completa (.json)",
			"importJson": "Restaurar desde archivo (.json / .html)",
			"importedStatus": "¡Importado!",
			"importErrorStatus": "Error: archivo dañado o incompatible",
			"migrationCenterTitle": "Migración y copia de marcadores",
			"migrationCenterDesc": "Importa desde su navegador actual, exportaciones HTML estándar, otras extensiones de marcadores o copias de Nexus Tab",
			"openMigrationCenter": "Abrir asistente de importación",
			"autoBackupTitle": "Copia automática en disco",
			"autoBackupHint": "Elija un archivo en otra unidad o carpeta sincronizada. Nexus Tab lo actualiza automáticamente tras cada cambio para restaurarlo en un clic.",
			"autoBackupChoose": "Elegir archivo / carpeta para copia automática",
			"autoBackupChangeFile": "Cambiar archivo",
			"autoBackupActive": "Copia automática activa",
			"autoBackupNeedsPermission": "Confirme el permiso de escritura tras reiniciar el navegador",
			"autoBackupResume": "Reanudar copia automática",
			"autoBackupDisconnect": "Desconectar",
			"autoBackupUnsupported": "La copia automática en disco es compatible con navegadores de escritorio con acceso a archivos.",
			"autoBackupLastSaved": "Guardado a las {time}",
			"browserSyncTitle": "Sincronización del perfil",
			"browserSyncDesc": "Sus marcadores, temas, mensajeros y widgets se sincronizan mediante su perfil del navegador sin crear cuenta.",
			"browserSyncSynced": "Sincronizado",
			"browserSyncQuota": "Límite de sincronización superado — reduzca marcadores o use copia en disco",
			"browserSyncUnavailable": "Activo al instalarse como extensión del navegador",
			"syncRestoredToast": "Datos restaurados desde la sincronización del navegador",
			"portableTitle": "Copia portátil (Todo en uno)",
			"portableDesc": "Incluye marcadores, carpetas, espacios, tema, acento, mensajeros, ajustes y posiciones de widgets.",
			"resetDefaults": "Restablecer valores de fábrica",
			"resetConfirm": "¿Restablecer todos los marcadores y ajustes?",
			"confirmYes": "Sí",
			"extensionGuideTitle": "Compilar y cargar extensión (Manifest V3)",
			"extensionStep1": "1. Compilar paquete de producción: npm install && npm run build",
			"extensionStep2": "2. Abra la página de extensiones del navegador y active el Modo de desarrollador.",
			"extensionStep3": "3. Pulse «Cargar descomprimida» y seleccione la carpeta dist."
		}
	},
	messengerDock: {
		"dockAria": "Barra rápida de mensajeros web",
		"customizeTooltip": "Personalizar mensajeros",
		"customizeAria": "Personalizar barra de mensajeros",
		"menuCustomizeIcon": "Personalizar icono y color...",
		"menuOpenNewTab": "Abrir en pestaña nueva",
		"menuResetDefault": "Restablecer predeterminado",
		"menuAddMessenger": "Añadir mensajero...",
		"menuHideFromDock": "Ocultar de la barra"
	},
	messengerEditor: {
		"dialogAria": "Personalizar icono de mensajero",
		"titleAdd": "Añadir mensajero propio",
		"titleEdit": "Personalizar: {name}",
		"closeAria": "Cerrar editor de mensajero",
		"addNewBtn": "Añadir",
		"defaultName": "Mensajero",
		"modeVector": "SVG vectorial",
		"modeCustom": "Imagen propia",
		"modeFavicon": "Icono auto",
		"bgGlassLabel": "Cristal del tema",
		"moveLeftAria": "Mover a la izquierda",
		"moveRightAria": "Mover a la derecha",
		"resetBtn": "Restablecer",
		"deleteAria": "Eliminar mensajero",
		"sectionIconTitle": "1. Origen del icono",
		"tabSvg": "Icono SVG",
		"tabFavicon": "Icono auto",
		"tabCustom": "Imagen propia",
		"uploadCustomBtn": "Subir icono propio (PNG / JPEG / WebP)",
		"faviconHint": "Carga automática del icono del sitio activa",
		"sectionBgTitle": "2. Color de fondo del mosaico",
		"glassTintBtn": "Cristal / Tono del tema",
		"customBgAria": "Color de fondo personalizado",
		"customBgLabel": "Propio",
		"sectionSymbolTitle": "3. Color del símbolo SVG",
		"symbolWhite": "Blanco",
		"symbolDark": "Oscuro",
		"symbolAccent": "Acento del tema",
		"customSymbolAria": "Color personalizado del símbolo",
		"customSymbolLabel": "Color propio",
		"nameLabel": "Nombre del mensajero",
		"urlLabel": "Dirección web (URL)",
		"showInDockLabel": "Mostrar este mensajero en la barra",
		"closeBtn": "Cerrar",
		"addToDockBtn": "Añadir a la barra",
		"doneBtn": "Listo",
		"invalidUrlError": "Introduzca una URL válida que empiece por http:// o https://",
		"imageInvalidMime": "Solo se permiten imágenes PNG, JPEG o WebP (los archivos SVG están bloqueados por seguridad).",
		"imageTooLarge": "Archivo de imagen demasiado grande (máx. 8 MB).",
		"imageFailed": "No se pudo procesar el archivo de imagen.",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "Chat",
			"phone": "Llamada",
			"mail": "Correo",
			"community": "Comunidad",
			"globe": "Globo web"
		},
		"bgPresetLabels": {
			"whatsapp": "Verde WhatsApp",
			"wechat": "Esmeralda WeChat",
			"telegram": "Azul Telegram",
			"max": "Índigo MAX",
			"blue": "Azul",
			"purple": "Morado",
			"pink": "Rosa",
			"orange": "Naranja",
			"slate": "Pizarra oscuro"
		}
	},
	migration: {
		"modalTitle": "Migración y copia de marcadores",
		"modalSubtitle": "Importa carpetas de tu navegador actual, marcadores HTML estándar, otras extensiones visuales y copias de Nexus Tab",
		"sourceBrowserTitle": "Importar desde el navegador",
		"sourceBrowserDesc": "Selecciona carpetas de la barra de marcadores y acceso rápido del navegador",
		"sourceBrowserBtn": "Importar del navegador",
		"sourceBrowserDenied": "Permiso de marcadores denegado. Puedes subir un archivo exportado abajo.",
		"sourceBrowserWebPreview": "La lectura directa funciona tras instalar Nexus Tab como extensión. Aquí puedes subir un archivo (.html / .json).",
		"sourceFileTitle": "Cargar desde archivo (.html / .json)",
		"sourceFileDesc": "Admite marcadores estándar, archivos de otras extensiones visuales y copias de Nexus Tab",
		"sourceFileBtn": "Cargar archivo (.html / .json)",
		"sourceFileDrop": "o suelta un archivo aquí",
		"parseError": "No se reconoció el formato o no hay enlaces http/https seguros.",
		"detectedFormatLabel": "Formato detectado:",
		"formats": {
			"chrome-bookmarks": "Marcadores del navegador actual",
			"netscape-html": "Marcadores HTML (Exportación estándar)",
			"speed-dial-2": "Marcadores visuales (JSON)",
			"fvd-speed-dial": "Marcadores visuales (JSON)",
			"group-speed-dial": "Marcadores agrupados (JSON)",
			"toby-json": "Colecciones de marcadores (JSON)",
			"nexus-backup": "Copia completa de Nexus Tab"
		},
		"selectFoldersTitle": "Seleccionar carpetas a importar",
		"selectAll": "Seleccionar todo",
		"deselectAll": "Deseleccionar todo",
		"speedDialBadge": "Acceso rápido",
		"linksCount": "{count} enlaces",
		"placementTitle": "Dónde colocar los marcadores",
		"placementWorkspaces": "Crear espacios separados (pestañas) por carpeta",
		"placementFolders": "Añadir como carpetas en el espacio actual",
		"mergeTitle": "Modo de importación",
		"mergeAppend": "Añadir a existentes",
		"mergeReplace": "Reemplazar actuales",
		"skipDuplicatesLabel": "Omitir URLs duplicadas",
		"previewTitle": "Vista previa",
		"previewWorkspaces": "Espacios",
		"previewFolders": "Carpetas",
		"previewSites": "Sitios",
		"previewDuplicates": "Duplicados omitidos",
		"previewUnsafe": "URLs inseguras filtradas",
		"backBtn": "Atrás",
		"applyBtn": "Importar ahora",
		"successTitle": "Importación completada",
		"successHint": "Todos los sitios importados se añadieron a tu Speed Dial con iconos automáticos.",
		"doneBtn": "Listo",
		"directBrowserSuccessToast": "Añadido al escritorio: {bookmarks} enlaces, {folders} carpetas",
		"directBrowserNoNewToast": "No hay marcadores nuevos — todos los enlaces ya están en este escritorio"
	},
	widgets: {
		"weather": {
			"name": "Clima",
			"description": "Clima en vivo, sensación térmica, viento, lluvia y animación ambiental",
			"cityPlaceholder": "Buscar ciudad o localidad (ej. Madrid, Tokio)...",
			"locateMe": "Usar mi ubicación",
			"locating": "Detectando ubicación...",
			"currentLocationFallback": "Ubicación actual",
			"savedCitiesTitle": "Ciudades guardadas",
			"searchResultsTitle": "Resultados (Open-Meteo)",
			"searching": "Buscando localidades...",
			"noResults": "No se encontraron localidades",
			"offlineSearchDisabled": "El modo sin conexión estricto está activo. Desactívalo en Datos para buscar nuevas ciudades.",
			"addToFavorites": "Guardar en favoritos",
			"removeFromFavorites": "Quitar de favoritos",
			"changeLocation": "Elegir ciudad y país",
			"closeCityPopoverAria": "Cerrar selector de ciudad",
			"toggleUnitAria": "Cambiar Celsius o Fahrenheit",
			"realWeatherAuto": "Auto (En vivo)",
			"demoModeLabel": "Efecto:",
			"feelsLike": "Sensación",
			"wind": "Viento",
			"windUnit": "m/s",
			"precipitation": "Lluvia",
			"precipUnit": "mm",
			"updatedAt": "Actualizado {time}",
			"refresh": "Actualizar",
			"loading": "Cargando datos del clima...",
			"offlineCached": "Sin conexión (caché)",
			"cacheTag": "(caché)",
			"displayModeLabel": "Tamaño del widget",
			"modeFull": "Completo",
			"modeMini": "Modo mini",
			"switchToMini": "Cambiar a modo mini",
			"switchToFull": "Ampliar vista",
			"resetPosition": "Restablecer posición",
			"dragHint": "Arrastra el widget por el escritorio",
			"conditions": {
				"clear-day": "Despejado",
				"clear-night": "Noche despejada",
				"partly-cloudy": "Algo nublado",
				"cloudy": "Nublado",
				"fog": "Niebla",
				"rain": "Lluvia",
				"snow": "Nieve",
				"storm": "Tormenta"
			}
		},
		"calculator": {
			"name": "Calculadora",
			"description": "Calculadora compacta con soporte de teclado e historial",
			"history": "Historial",
			"clearHistory": "Limpiar"
		},
		"notes": {
			"name": "Notas",
			"description": "Bloc local rápido con autoguardado al instante",
			"newNote": "Nueva nota",
			"searchPlaceholder": "Buscar notas...",
			"emptyNotes": "Sin notas aún. ¡Crea la primera!",
			"copy": "Copiar",
			"copied": "Copiado",
			"delete": "Eliminar nota",
			"untitled": "Sin título"
		},
		"currency": {
			"name": "Tipos de cambio",
			"description": "Cotizaciones USD, EUR, RUB, CNY, BTC/ETH con conversor integrado",
			"baseCurrency": "Moneda base",
			"converterAmount": "Importe a convertir",
			"refresh": "Actualizar tasas",
			"updatedAt": "Tasas a las {time}",
			"cachedBadge": "Caché"
		}
	},
	popup: {
		"openHome": "Abrir Nexus Tab",
		"pageTitleLabel": "Título de página",
		"pageUrlLabel": "URL del sitio",
		"workspaceLabel": "Espacio",
		"folderLabel": "Carpeta",
		"rootGridOption": "Cuadrícula raíz",
		"duplicateWarning": "Este sitio ya está guardado en el espacio seleccionado",
		"addButton": "Añadir a Nexus Tab",
		"savedStatus": "¡Guardado!",
		"restrictedPage": "Las páginas del sistema no pueden añadirse como marcadores",
		"restrictedHint": "Abra cualquier sitio web normal (http o https) para guardarlo en su página inicial.",
		"openHomeButton": "Abrir página inicial",
		"lockedWorkspaceNotice": "Los espacios protegidos están bloqueados: desbloquee la pestaña primero en la página inicial.",
		"allWorkspacesLockedNotice": "Todos los espacios están protegidos con PIN. Desbloquee uno primero en Nexus Tab."
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · ACTIVO",
		"tooltipActive": "Proxy local 127.0.0.1:{port} ({protocol}) activo",
		"tooltipInactive": "Activar proxy DPI local (127.0.0.1:{port})",
		"ariaToggle": "Alternar proxy DPI local"
	},
	tabSwitcher: {
		"searchPlaceholder": "Filtrar pestañas abiertas por título o sitio...",
		"footerHint": "↑↓ / Tab elegir · Enter cambiar · Del cerrar · Esc cancelar",
		"emptySearch": "No hay pestañas abiertas que coincidan",
		"currentBadge": "Actual",
		"otherWindowBadge": "Otra ventana",
		"closeTabAria": "Cerrar pestaña",
		"tabsCount": "{count} pestañas"
	},
	updates: {
		"bannerTitle": "Actualización Nexus Tab v{version} disponible",
		"bannerBackupHint": "Guarde su archivo de ajustes antes de actualizar.",
		"bannerDetails": "Detalles",
		"bannerDismissAria": "Ocultar aviso de actualización",
		"aboutSubtitle": "Página de inicio Speed Dial, barra de mensajería y gestor de pestañas",
		"currentVersionLabel": "Versión actual",
		"lastCheckedLabel": "Última comprobación",
		"neverChecked": "Sin comprobar aún",
		"checkNowBtn": "Buscar actualizaciones",
		"checkingLabel": "Comprobando...",
		"upToDateStatus": "Ya tiene la última versión (v{version}).",
		"noReleasesStatus": "Aún no hay versiones publicadas en GitHub.",
		"offlineBlockedStatus": "Modo sin conexión estricto activo: comprobación pausada.",
		"errorStatus": "No se pudieron comprobar actualizaciones ({reason}).",
		"availableBadge": "Nueva versión disponible: v{version}",
		"changelogTitle": "Notas de la versión",
		"noChangelogText": "Consulte la página del lanzamiento en GitHub para ver los detalles.",
		"downloadZipBtn": "Descargar ZIP de actualización",
		"openReleaseBtn": "Abrir versión en GitHub",
		"manualUpdateHint": "Descomprima el archivo ZIP sobre su carpeta de extensión y pulse «Recargar» en la página de extensiones del navegador.",
		"repositoryLinkLabel": "Repositorio en GitHub"
	},
	workspaceLock: {
		"menuOptionsAria": "Opciones del espacio {name}",
		"protectWithPin": "Proteger con PIN",
		"changePin": "Cambiar PIN",
		"removePin": "Quitar protección PIN",
		"unlockWorkspace": "Desbloquear",
		"lockNow": "Bloquear ahora",
		"lockedTitle": "Espacio protegido",
		"lockedSubtitle": "Introduzca su PIN para descifrar y ver los marcadores de este espacio.",
		"pinPlaceholder": "Introduzca el PIN",
		"showPinAria": "Mostrar PIN",
		"hidePinAria": "Ocultar PIN",
		"unlockBtn": "Desbloquear",
		"unlockingBtn": "Descifrando...",
		"wrongPinError": "PIN incorrecto",
		"zeroDiskHint": "El PIN nunca se guarda en disco. Si lo pierde, no se podrán recuperar los datos.",
		"protectModalTitle": "Proteger espacio con PIN",
		"changeModalTitle": "Cambiar PIN del espacio",
		"removeModalTitle": "Quitar protección PIN",
		"protectModalSubtitle": "Los marcadores de este espacio se cifrarán localmente mediante AES-256-GCM.",
		"changeModalSubtitle": "Introduzca el PIN actual y elija un nuevo PIN (mínimo 4 caracteres).",
		"removeModalSubtitle": "Introduzca el PIN actual para descifrar este espacio y eliminar la protección.",
		"currentPinLabel": "PIN actual",
		"newPinLabel": "Nuevo PIN",
		"confirmPinLabel": "Confirmar PIN",
		"pinMinLengthError": "El PIN debe tener al menos 4 caracteres o dígitos",
		"pinMismatchError": "Los códigos PIN no coinciden",
		"enableProtectionBtn": "Cifrar y proteger",
		"savePinBtn": "Guardar nuevo PIN",
		"removeProtectionBtn": "Quitar protección",
		"savingBtn": "Cifrando...",
		"unlockRequiredNotice": "Desbloquee primero este espacio protegido para añadir o editar marcadores.",
		"unlockBeforeDeleteNotice": "Desbloquee primero la pestaña antes de eliminar un espacio protegido.",
		"dropBlockedToast": "Desbloquee esa pestaña primero para mover allí la tarjeta",
		"protectedTabBadgeLocked": "Protegido con PIN (bloqueado)",
		"protectedTabBadgeUnlocked": "Desbloqueado (pulse para bloquear)",
		"autoLockHint": "Bloqueo automático tras 10 min de inactividad"
	},
	sessionRestore: {
		"title": "¿Restaurar las pestañas abiertas anteriormente?",
		"subtitle": "Pestañas guardadas: {count}",
		"confirmBtn": "Sí",
		"declineBtn": "No",
		"showList": "Ver lista",
		"hideList": "Ocultar lista"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "Abrir Nexus Radio",
		"title": "Nexus Radio",
		"settingsAria": "Ajustes de radio",
		"closeAria": "Cerrar radio",
		"chooseCountry": "País",
		"chooseStation": "Emisora",
		"searchCountryPlaceholder": "Buscar país...",
		"searchStationPlaceholder": "Buscar emisora...",
		"allGenres": "Todos los géneros",
		"sortPopularity": "Populares",
		"sortName": "A–Z",
		"favoritesTab": "Favoritos",
		"stationsTab": "Emisoras",
		"loadMore": "Cargar más",
		"noCountries": "No se encontraron países",
		"noStations": "No se encontraron emisoras",
		"noFavorites": "Aún no hay favoritos",
		"favoriteAdd": "Añadir a favoritos",
		"favoriteRemove": "Quitar de favoritos",
		"favoriteUnavailable": "La emisora puede no estar disponible",
		"prevStation": "Emisora anterior",
		"nextStation": "Siguiente emisora",
		"play": "Reproducir",
		"pause": "Pausar",
		"mute": "Silenciar",
		"unmute": "Activar sonido",
		"volumeAria": "Volumen de radio",
		"statusReady": "Listo para reproducir",
		"statusLoading": "Cargando...",
		"statusPlaying": "Reproduciendo",
		"statusPaused": "En pausa",
		"statusError": "Error de conexión",
		"statusUnavailable": "Emisora no disponible",
		"statusMixedContent": "Flujo HTTP bloqueado por el navegador",
		"offlineNotice": "Modo sin conexión — usando caché local",
		"apiErrorCached": "Servidor no disponible — usando caché",
		"apiErrorRetry": "Reintentar",
		"loadingCountries": "Cargando países...",
		"loadingStations": "Cargando emisoras...",
		"selectStationHint": "Elige una emisora",
		"catalogUpdatedAt": "Catálogo actualizado: {date}",
		"refreshCatalogBtn": "Actualizar catálogo",
		"refreshingCatalog": "Actualizando...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "Radio por internet integrada con el catálogo abierto Radio Browser (sin telemetría).",
		"settingsEnabled": "Mostrar botón RADIO",
		"settingsDefaultVolume": "Volumen predeterminado",
		"settingsAutoRefresh": "Actualización automática",
		"settingsRefreshInterval": "Intervalo de actualización",
		"settingsHoursLabel": "{hours} h",
		"settingsRememberCountry": "Recordar último país",
		"settingsShowFavorites": "Mostrar favoritos",
		"settingsDisableModule": "Desactivar radio",
		"settingsEnableModule": "Activar radio"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "Abrir VideoLoader",
		"title": "VideoLoader",
		"closeAria": "Cerrar VideoLoader",
		"settingsAria": "Ajustes de VideoLoader",
		"pauseAria": "Pausar",
		"resumeAria": "Reanudar",
		"cancelAria": "Cancelar descarga",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "Buscando archivo...",
		"subtitleDownloading": "Descargando · {received} de {total}",
		"subtitleDownloadingUnknown": "Descargando...",
		"subtitlePaused": "En pausa",
		"subtitleCompleted": "Listo · {total}",
		"subtitleCompletedSimple": "Archivo guardado",
		"statusReady": "Listo",
		"statusFetching": "Buscando",
		"statusDownloading": "Descarga",
		"statusPaused": "Pausa",
		"statusCompleted": "Guardado",
		"statusError": "Error",
		"urlLabel": "URL:",
		"urlPlaceholder": "Pegar enlace",
		"pasteAria": "Pegar",
		"clearAria": "Limpiar",
		"downloadBtn": "Descargar",
		"showFileBtn": "Mostrar archivo",
		"settingsTitle": "Ajustes",
		"folderLabel": "Carpeta de descarga",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "Elegir carpeta de descarga",
		"pickFolderBtn": "Elegir",
		"resetFolderAria": "Restablecer carpeta Descargas",
		"defaultFolderPrefix": "Descargas",
		"folderNotSelected": "No seleccionada",
		"folderSelectPrompt": "Elegir ruta de carpeta",
		"folderPickerUnavailable": "Disponible en la extensión instalada",
		"folderPickerIframeHint": "El explorador se bloquea en la vista previa integrada.",
		"openInNewTabBtn": "Abrir en nueva pestaña",
		"saveAsLabel": "Elegir en el explorador",
		"saveAsHint": "La carpeta se elige en cada descarga, independiente del navegador",
		"themeLabel": "Tema",
		"themeDark": "Oscuro",
		"themeLight": "Claro",
		"pinLabel": "Fijar botón",
		"pinnedState": "Fijado",
		"movableState": "Movible",
		"resetPositionBtn": "Restablecer posición",
		"historyTitle": "Descargas recientes",
		"historyEmpty": "Sin descargas",
		"clearHistoryBtn": "Limpiar",
		"removeFileAria": "Eliminar archivo",
		"showItemAria": "Mostrar en carpeta",
		"hideModuleBtn": "Ocultar botón",
		"helperOnline": "Ayudante yt-dlp activo",
		"helperOptional": "Compatible con ayudante local yt-dlp",
		"errBadUrl": "Introduce un enlace http/https válido",
		"errPlaylist": "Las listas HLS/DASH no son compatibles",
		"errNoDirect": "No se encontró archivo directo",
		"errTimeout": "Tiempo de espera agotado",
		"errHelper": "El ayudante yt-dlp falló",
		"errFailed": "Descarga interrumpida",
		"errUnavailable": "Disponible en la extensión instalada",
		"settingsSectionTitle": "VideoLoader — Video y Suno",
		"settingsSectionDesc": "Descarga rápida de TikTok, Instagram, YouTube y Suno (sin claves API).",
		"settingsEnabled": "Mostrar botón VIDEO",
		"settingsPinned": "Fijar posición del botón",
		"settingsPinnedHint": "Desactiva para arrastrar el botón libremente"
	}
};
var fr_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "Espace de stockage plein : le fond d'écran personnalisé volumineux a été effacé pour préserver vos favoris et notes.",
		"closeNotification": "Fermer la notification",
		"closeWidgetAria": "Fermer le widget",
		"workspacesAria": "Espaces de travail",
		"privacyNormal": "100% local • Sans compte • Sans suivi",
		"privacyOffline": "Mode hors ligne • Sans réseau"
	},
	search: {
		"placeholder": "Rechercher sur {engine} ou filtrer favoris et onglets...",
		"switchEngine": "Changer de moteur de recherche",
		"clearSearch": "Effacer la recherche",
		"matchesBookmarks": "Favoris Speed Dial",
		"matchesTabs": "Onglets ouverts",
		"openSite": "Ouvrir",
		"switchTab": "Basculer",
		"pressEnter": "Entrée pour rechercher sur {engine}"
	},
	workspaces: {
		"add": "Nouvel espace",
		"rename": "Renommer l'espace",
		"delete": "Supprimer l'espace",
		"promptName": "Nom de l'espace :",
		"cannotDeleteLast": "Impossible de supprimer le dernier espace",
		"movedItemToast": "Déplacé vers « {name} »",
		"trashName": "Corbeille",
		"emptyTrashBtn": "Vider la corbeille"
	},
	speedDial: {
		"addTile": "Ajouter",
		"addBookmarkTitle": "Nouveau favori",
		"editBookmarkTitle": "Modifier le favori",
		"createFolderTitle": "Nouveau dossier",
		"titleLabel": "Titre",
		"urlLabel": "Adresse du site (URL)",
		"customIconLabel": "Icône du site (Automatique)",
		"autoIconStatus": "Icône automatique du site",
		"customIconStatus": "Icône personnalisée importée",
		"uploadImage": "Importer une image",
		"clearIcon": "Rétablir l'icône automatique",
		"save": "Enregistrer",
		"cancel": "Annuler",
		"delete": "Supprimer",
		"openInNewTab": "Ouvrir dans un nouvel onglet",
		"edit": "Modifier",
		"createFolder": "Créer un dossier",
		"moveOutOfFolder": "Sortir du dossier",
		"emptyWorkspace": "Aucun favori dans cet espace pour le moment",
		"emptyWorkspaceCta": "Ajouter un premier favori",
		"folderItemsCount": "{count} éléments",
		"dropToFolderHint": "Glissez une tuile sur une autre pour créer un dossier",
		"folderNameAria": "Nom du dossier",
		"folderPlaceholder": "Travail / Projets",
		"autoFaviconPrompt": "Saisissez l'URL du site pour charger l'icône",
		"workspaceSubheaderHint": "Glissez les tuiles pour réorganiser ou vers les onglets en haut",
		"importFromBrowserBtn": "Importer du navigateur",
		"addBtn": "+ Ajouter"
	},
	tabs: {
		"buttonLabel": "Onglets ouverts",
		"panelTitle": "Gestionnaire d'onglets",
		"closePanelAria": "Fermer le panneau d'onglets",
		"searchPlaceholder": "Filtrer les onglets ouverts...",
		"openTabsSection": "Ouverts actuellement ({count})",
		"recentlyClosedSection": "Fermés récemment",
		"addToSpeedDial": "Vers Speed Dial",
		"addedToSpeedDial": "Ajouté",
		"switchToTab": "Aller à l'onglet",
		"closeTab": "Fermer l'onglet",
		"restoreTab": "Rouvrir",
		"noMatchingTabs": "Aucun onglet ouvert correspondant",
		"demoBadge": "Mode aperçu (hors API onglets)",
		"openCountSummary": "Ouverts : {count}",
		"duplicatesCountSummary": "Doublons : {count}",
		"removeDuplicates": "Supprimer doublons",
		"removedDuplicatesNotice": "Doublons fermés : {count}",
		"noDuplicatesNotice": "Aucun onglet en double trouvé",
		"exportAllToDesktop": "Enregistrer les onglets sur le bureau",
		"exportAllResultNotice": "{count} onglets enregistrés sur le bureau",
		"exportAllAlreadySavedNotice": "Tous les onglets ouverts sont déjà sur ce bureau"
	},
	contextMenu: {
		"open": "Ouvrir le site",
		"openNewTab": "Ouvrir dans un nouvel onglet",
		"edit": "Modifier...",
		"delete": "Supprimer",
		"addBookmark": "Ajouter un favori...",
		"addFolder": "Nouveau dossier...",
		"openTabs": "Onglets ouverts",
		"settings": "Paramètres Nexus Tab...",
		"restoreFromTrash": "Restaurer de la corbeille",
		"deletePermanently": "Supprimer définitivement"
	},
	settings: {
		"title": "Paramètres système",
		"closeSettings": "Fermer les paramètres",
		"tabs": {
			"appearance": "Général",
			"messengers": "Barre messagerie",
			"bookmarks": "Favoris & recherche",
			"widgets": "Widgets",
			"data": "Données & transfert",
			"about": "À propos"
		},
		"shortcuts": {
			"title": "Raccourcis clavier",
			"quickSwitcher": "Bascule rapide d'onglets",
			"searchEverywhere": "Rechercher partout",
			"newTab": "Nouvel onglet",
			"closeOrCancel": "Fermer la fenêtre / annuler le glisser",
			"customizeInBrowserBtn": "Modifier les raccourcis dans le navigateur"
		},
		"messengers": {
			"showDock": "Afficher la barre inférieure de messagerie",
			"dockSize": "Taille des icônes de messagerie",
			"sizeCompact": "Compact",
			"sizeNormal": "Normal",
			"sizeLarge": "Grand",
			"listTitle": "Messageries web rapides",
			"addMessenger": "Ajouter une messagerie",
			"customizeIcon": "Personnaliser icône et couleur",
			"resetItemDefault": "Réinitialiser",
			"resetAllDock": "Rétablir le groupe par défaut (WhatsApp, WeChat, Telegram, MAX)",
			"moveLeft": "Déplacer à gauche",
			"moveRight": "Déplacer à droite",
			"deleteItemAria": "Supprimer {name}",
			"enableItemAria": "Activer {name}"
		},
		"appearance": {
			"theme": "Thème d'apparence",
			"themeLight": "Clair",
			"themeDark": "Sombre",
			"themeAuto": "Auto (Système)",
			"themes": {
				"auto": "Auto (Système)",
				"macos-light": "Clair pur",
				"macos-dark": "Sombre pur",
				"amoled-obsidian": "AMOLED Obsidian",
				"nordic-frost": "Nordic Frost",
				"sonoma-dusk": "Crépuscule doux",
				"evergreen": "Evergreen (Forêt sombre)",
				"midnight-indigo": "Midnight Indigo",
				"warm-paper": "Warm Paper (Sable)",
				"graphite-mono": "Graphite Mono"
			},
			"accentColor": "Couleur d'accent",
			"accents": {
				"theme": "Par défaut (du thème)",
				"blue": "Bleu",
				"purple": "Violet",
				"pink": "Rose",
				"red": "Rouge",
				"orange": "Orange",
				"amber": "Ambre",
				"green": "Vert",
				"graphite": "Graphite",
				"custom": "Personnalisée"
			},
			"syncWallpaperWithTheme": "Synchroniser le fond avec le thème",
			"syncWallpaperHint": "Applique automatiquement le dégradé du thème (hors photos personnalisées)",
			"desktopTextColor": "Couleur du texte sur le bureau",
			"desktopTextAuto": "Auto (du thème)",
			"desktopTextLight": "Clair",
			"desktopTextDark": "Sombre",
			"wallpaper": "Fond d'écran",
			"customWallpaper": "Importer un fond personnalisé",
			"wallpaperFit": "Ajustement de l'image",
			"wallpaperFitContainBlur": "Image entière + bords floutés",
			"wallpaperFitContain": "Image entière (fond du thème)",
			"wallpaperFitCover": "Remplir l'écran",
			"wallpaperPosX": "Décalage horizontal (X)",
			"wallpaperPosY": "Décalage vertical (Y)",
			"wallpaperInvalidMime": "Seules les images PNG, JPEG ou WebP sont autorisées (SVG bloqué par sécurité).",
			"wallpaperTooLarge": "L'image est trop volumineuse (max. 8 Mo).",
			"wallpaperLoadFailed": "Impossible de charger l'image du fond d'écran.",
			"solidColor": "Couleur unie",
			"themeTextureIntensity": "Intensité de la texture du thème",
			"textureOff": "Désactivé",
			"textureSoft": "Douce",
			"textureVivid": "Expressive",
			"textureDisabledInSolidHint": "Désactivé en mode couleur unie",
			"blur": "Flou d'arrière-plan",
			"dim": "Assombrissement",
			"iconBackdrop": "Fond des icônes",
			"iconBackdropBorderless": "Sans bordure",
			"iconBackdropGlass": "Verre dépoli",
			"iconBackdropHint": "Sans bordure place les logos directement sur le fond ; le verre dépoli s'affiche uniquement sous les petites icônes et monogrammes.",
			"tileSize": "Taille des tuiles",
			"sizeSmall": "Compact",
			"sizeMedium": "Moyen",
			"sizeLarge": "Grand",
			"columns": "Colonnes",
			"gap": "Espacement",
			"panelOpacity": "Opacité des panneaux",
			"animations": "Animations fluides de l'interface et météo",
			"showLogo": "Afficher le logo Nexus Tab",
			"showClock": "Afficher l'heure et la date au-dessus de la recherche",
			"showTileDomain": "Afficher le domaine du site sous le titre",
			"showMessengerDock": "Afficher la barre inférieure de messagerie",
			"resetAllPositions": "Réinitialiser les positions"
		},
		"bookmarks": {
			"showSearch": "Afficher la barre de recherche",
			"resetSearchPosition": "Position de la barre de recherche",
			"resetSearchPositionBtn": "Replacer en haut",
			"defaultEngine": "Moteur par défaut",
			"openInNewTab": "Ouvrir sites et messageries dans un nouvel onglet",
			"openOnStartup": "Ouvrir Nexus Tab au démarrage du navigateur",
			"openOnStartupHint": "Si le navigateur ouvre une autre page au lancement, choisissez « Ouvrir la page Nouvel onglet » dans ses paramètres de démarrage.",
			"switchToExistingTabForMessengers": "Basculer vers l'onglet déjà ouvert (messageries)",
			"switchToExistingTabForBookmarks": "Basculer vers l'onglet déjà ouvert (favoris)",
			"autoFocusSearch": "Activer la recherche automatiquement à l'ouverture",
			"showTabManagerButton": "Afficher le bouton des onglets ouverts",
			"refreshInterval": "Intervalle d'actualisation (Météo / Devises)",
			"minutes": "{min} min",
			"dpiTitle": "Bouton de contournement DPI (Proxy local)",
			"dpiDescription": "Ajoute un interrupteur rapide en bas à droite. Relie le navigateur à votre programme DPI local sur ce PC (127.0.0.1). Attention : si le programme n'est pas lancé sur ce port, les pages ne chargeront plus tant qu'il reste activé.",
			"showDpiButton": "Afficher le bouton DPI en bas à droite",
			"dpiProtocol": "Protocole proxy local",
			"dpiPort": "Port local",
			"dpiHostLabel": "Adresse locale",
			"dpiHint": "Indiquez le protocole et le port de votre utilitaire local (souvent SOCKS5 et port 1080). Rien n'est envoyé à l'extérieur.",
			"quickSwitcherTitle": "Bascule rapide d'onglets (MRU)",
			"quickSwitcherDesc": "Passez instantanément d'un onglet récent à l'autre dans toutes vos fenêtres depuis n'importe quelle page.",
			"quickSwitcherToggleLabel": "Revenir aussitôt à l'onglet précédent",
			"quickSwitcherToggleDesc": "Bascule entre les deux derniers onglets utilisés (fonctionne aussi sur les pages système).",
			"quickSwitcherOverlayLabel": "Ouvrir le sélecteur flottant d'onglets",
			"quickSwitcherOverlayDesc": "Affiche vos onglets classés par utilisation récente avec recherche en direct et fermeture par Suppr.",
			"quickSwitcherCustomizeBtn": "Personnaliser les raccourcis",
			"quickSwitcherWebPreviewHint": "La gestion des raccourcis s'ouvre sur la page des extensions une fois Nexus Tab installé comme extension.",
			"rememberOpenTabs": "Mémoire des onglets (proposer de restaurer au redémarrage)",
			"rememberOpenTabsHint": "Enregistre les onglets ouverts localement (hors navigation privée). En cas de fermeture accidentelle ou de coupure de courant, Nexus Tab proposera de les restaurer."
		},
		"widgets": {
			"subtitle": "Tous les widgets sont désactivés par défaut pour garder l'écran épuré. Activez ceux voulus ci-dessous.",
			"opacityLabel": "Opacité des cartes",
			"resetAllPositions": "Réinitialiser les positions",
			"toggleWidgetAria": "Activer le widget {name}",
			"weatherTempUnitLabel": "Unité de température",
			"weatherLocationModeLabel": "Détection de la ville",
			"weatherLocationAuto": "Automatique",
			"weatherLocationAutoHint": "Par réseau et géolocalisation du navigateur",
			"weatherLocationManual": "Manuel",
			"weatherLocationManualHint": "Rechercher et fixer toute localité dans le monde",
			"weatherRefreshLocation": "Mettre à jour la position",
			"weatherCurrentLocationLabel": "Localité sélectionnée",
			"weatherLocationAutoError": "Impossible de détecter la position. Vérifiez les autorisations ou choisissez une ville manuellement.",
			"weatherSearchLabel": "Rechercher une ville, bourg ou village",
			"weatherManualPinnedBadge": "Fixé manuellement",
			"weatherAutoModeBadge": "Détection auto"
		},
		"data": {
			"language": "Langue de l'interface",
			"strictOfflineMode": "Mode hors ligne strict (bloquer le réseau)",
			"strictOfflineHint": "Désactive le chargement distant des icônes et les mises à jour météo/devises : cache local uniquement.",
			"exportJson": "Exporter une copie complète (.json)",
			"importJson": "Restaurer depuis un fichier (.json / .html)",
			"importedStatus": "Importé !",
			"importErrorStatus": "Erreur : fichier corrompu ou non pris en charge",
			"migrationCenterTitle": "Migration et sauvegarde des favoris",
			"migrationCenterDesc": "Importer depuis votre navigateur actuel, fichiers HTML standard, autres extensions visuelles ou sauvegardes Nexus Tab",
			"openMigrationCenter": "Ouvrir l'assistant d'importation",
			"autoBackupTitle": "Sauvegarde automatique sur disque",
			"autoBackupHint": "Choisissez un fichier sur un autre disque ou dossier cloud local. Nexus Tab le met à jour automatiquement à chaque modification.",
			"autoBackupChoose": "Choisir un fichier / dossier",
			"autoBackupChangeFile": "Changer de fichier",
			"autoBackupActive": "Sauvegarde auto active",
			"autoBackupNeedsPermission": "Confirmez l'accès en écriture après le redémarrage du navigateur",
			"autoBackupResume": "Reprendre la sauvegarde",
			"autoBackupDisconnect": "Déconnecter",
			"autoBackupUnsupported": "La sauvegarde automatique sur disque nécessite un navigateur de bureau prenant en charge l'accès aux fichiers.",
			"autoBackupLastSaved": "Enregistré à {time}",
			"browserSyncTitle": "Synchronisation du profil",
			"browserSyncDesc": "Favoris, thèmes, messageries et widgets se synchronisent automatiquement via votre profil sans créer de compte.",
			"browserSyncSynced": "Synchronisé",
			"browserSyncQuota": "Quota atteint — réduisez les favoris ou utilisez la sauvegarde sur disque",
			"browserSyncUnavailable": "Actif une fois installé comme extension du navigateur",
			"syncRestoredToast": "Données restaurées depuis la synchronisation du navigateur",
			"portableTitle": "Sauvegarde portable (Tout-en-un)",
			"portableDesc": "Inclut favoris, dossiers, espaces, thème, accent, messageries, paramètres et positions des widgets.",
			"resetDefaults": "Réinitialiser par défaut",
			"resetConfirm": "Réinitialiser tous les favoris et paramètres ?",
			"confirmYes": "Oui",
			"extensionGuideTitle": "Compiler et charger l'extension (Manifest V3)",
			"extensionStep1": "1. Générer le bundle : npm install && npm run build",
			"extensionStep2": "2. Ouvrez la page des extensions du navigateur et activez le Mode développeur.",
			"extensionStep3": "3. Cliquez sur « Charger l'extension non empaquetée » et sélectionnez dist."
		}
	},
	messengerDock: {
		"dockAria": "Barre rapide des messageries web",
		"customizeTooltip": "Personnaliser les messageries",
		"customizeAria": "Personnaliser la barre de messagerie",
		"menuCustomizeIcon": "Personnaliser icône et couleur...",
		"menuOpenNewTab": "Ouvrir dans un nouvel onglet",
		"menuResetDefault": "Réinitialiser par défaut",
		"menuAddMessenger": "Ajouter une messagerie...",
		"menuHideFromDock": "Masquer de la barre"
	},
	messengerEditor: {
		"dialogAria": "Personnaliser l'icône de messagerie",
		"titleAdd": "Ajouter une messagerie",
		"titleEdit": "Personnaliser : {name}",
		"closeAria": "Fermer l'éditeur",
		"addNewBtn": "Nouveau",
		"defaultName": "Messagerie",
		"modeVector": "SVG vectoriel",
		"modeCustom": "Image perso",
		"modeFavicon": "Icône auto",
		"bgGlassLabel": "Verre du thème",
		"moveLeftAria": "Déplacer à gauche",
		"moveRightAria": "Déplacer à droite",
		"resetBtn": "Réinitialiser",
		"deleteAria": "Supprimer la messagerie",
		"sectionIconTitle": "1. Source de l'icône",
		"tabSvg": "Icône SVG",
		"tabFavicon": "Icône auto",
		"tabCustom": "Image perso",
		"uploadCustomBtn": "Importer une icône (PNG / JPEG / WebP)",
		"faviconHint": "Chargement automatique de l'icône du site actif",
		"sectionBgTitle": "2. Couleur de fond de tuile",
		"glassTintBtn": "Verre / Teinte du thème",
		"customBgAria": "Couleur de fond personnalisée",
		"customBgLabel": "Personnalisée",
		"sectionSymbolTitle": "3. Couleur du symbole SVG",
		"symbolWhite": "Blanc",
		"symbolDark": "Sombre",
		"symbolAccent": "Accent du thème",
		"customSymbolAria": "Couleur personnalisée du symbole",
		"customSymbolLabel": "Couleur perso",
		"nameLabel": "Nom de la messagerie",
		"urlLabel": "Adresse web (URL)",
		"showInDockLabel": "Afficher dans la barre inférieure",
		"closeBtn": "Fermer",
		"addToDockBtn": "Ajouter à la barre",
		"doneBtn": "Terminé",
		"invalidUrlError": "Saisissez une URL valide commençant par http:// ou https://",
		"imageInvalidMime": "Seules les images PNG, JPEG ou WebP sont autorisées (les SVG sont bloqués par sécurité).",
		"imageTooLarge": "Image trop volumineuse (max. 8 Mo).",
		"imageFailed": "Échec du traitement de l'image.",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "Discussion",
			"phone": "Appel",
			"mail": "Courrier",
			"community": "Communauté",
			"globe": "Globe web"
		},
		"bgPresetLabels": {
			"whatsapp": "Vert WhatsApp",
			"wechat": "Émeraude WeChat",
			"telegram": "Bleu Telegram",
			"max": "Indigo MAX",
			"blue": "Bleu",
			"purple": "Violet",
			"pink": "Rose",
			"orange": "Orange",
			"slate": "Ardoise sombre"
		}
	},
	migration: {
		"modalTitle": "Migration et sauvegarde des favoris",
		"modalSubtitle": "Importez des dossiers depuis votre navigateur, fichiers HTML standard, autres extensions visuelles ou sauvegardes Nexus Tab",
		"sourceBrowserTitle": "Importer depuis le navigateur",
		"sourceBrowserDesc": "Sélectionnez des dossiers depuis la barre de favoris et l'accès rapide",
		"sourceBrowserBtn": "Importer du navigateur",
		"sourceBrowserDenied": "Accès aux favoris refusé. Vous pouvez importer un fichier ci-dessous.",
		"sourceBrowserWebPreview": "La lecture directe fonctionne une fois Nexus Tab installé comme extension. Ici vous pouvez charger un fichier (.html / .json).",
		"sourceFileTitle": "Charger un fichier (.html / .json)",
		"sourceFileDesc": "Prend en charge les favoris HTML standard, exports d'extensions visuelles et sauvegardes Nexus Tab",
		"sourceFileBtn": "Charger (.html / .json)",
		"sourceFileDrop": "ou déposez un fichier ici",
		"parseError": "Format inconnu ou aucun lien http/https sûr détecté.",
		"detectedFormatLabel": "Format détecté :",
		"formats": {
			"chrome-bookmarks": "Favoris du navigateur actuel",
			"netscape-html": "Favoris HTML (Export standard)",
			"speed-dial-2": "Favoris visuels (JSON)",
			"fvd-speed-dial": "Favoris visuels (JSON)",
			"group-speed-dial": "Favoris groupés (JSON)",
			"toby-json": "Collections de favoris (JSON)",
			"nexus-backup": "Sauvegarde complète Nexus Tab"
		},
		"selectFoldersTitle": "Dossiers à importer",
		"selectAll": "Tout cocher",
		"deselectAll": "Tout décocher",
		"speedDialBadge": "Accès rapide",
		"linksCount": "{count} liens",
		"placementTitle": "Emplacement d'importation",
		"placementWorkspaces": "Créer des espaces (onglets) distincts par dossier",
		"placementFolders": "Ajouter comme dossiers dans l'espace actuel",
		"mergeTitle": "Mode d'importation",
		"mergeAppend": "Ajouter à l'existant",
		"mergeReplace": "Remplacer l'actuel",
		"skipDuplicatesLabel": "Ignorer les URLs en double",
		"previewTitle": "Aperçu",
		"previewWorkspaces": "Espaces",
		"previewFolders": "Dossiers",
		"previewSites": "Sites",
		"previewDuplicates": "Doublons ignorés",
		"previewUnsafe": "URLs risquées filtrées",
		"backBtn": "Retour",
		"applyBtn": "Importer",
		"successTitle": "Importation terminée",
		"successHint": "Tous les sites importés ont été ajoutés à votre Speed Dial avec icônes automatiques.",
		"doneBtn": "Terminé",
		"directBrowserSuccessToast": "Ajouté au bureau : {bookmarks} liens, {folders} dossiers",
		"directBrowserNoNewToast": "Aucun nouveau favori — tous les liens sont déjà sur ce bureau"
	},
	widgets: {
		"weather": {
			"name": "Météo",
			"description": "Météo en direct, température ressentie, vent, pluie et animation ambiante",
			"cityPlaceholder": "Rechercher ville ou village (ex. Paris, Tokyo)...",
			"locateMe": "Ma position",
			"locating": "Localisation...",
			"currentLocationFallback": "Position actuelle",
			"savedCitiesTitle": "Villes enregistrées",
			"searchResultsTitle": "Résultats (Open-Meteo)",
			"searching": "Recherche de localités...",
			"noResults": "Aucune localité trouvée",
			"offlineSearchDisabled": "Le mode hors ligne strict est activé. Désactivez-le dans Données pour rechercher de nouvelles villes.",
			"addToFavorites": "Ajouter aux favoris",
			"removeFromFavorites": "Retirer des favoris",
			"changeLocation": "Choisir ville et pays",
			"closeCityPopoverAria": "Fermer la sélection de ville",
			"toggleUnitAria": "Changer Celsius ou Fahrenheit",
			"realWeatherAuto": "Auto (En direct)",
			"demoModeLabel": "Effet :",
			"feelsLike": "Ressenti",
			"wind": "Vent",
			"windUnit": "m/s",
			"precipitation": "Pluie",
			"precipUnit": "mm",
			"updatedAt": "Mis à jour à {time}",
			"refresh": "Actualiser",
			"loading": "Chargement météo...",
			"offlineCached": "Hors ligne (cache)",
			"cacheTag": "(cache)",
			"displayModeLabel": "Taille du widget météo",
			"modeFull": "Complet",
			"modeMini": "Mode mini",
			"switchToMini": "Passer en mode mini",
			"switchToFull": "Agrandir la vue",
			"resetPosition": "Réinitialiser la position",
			"dragHint": "Déplacez le widget librement sur le bureau",
			"conditions": {
				"clear-day": "Ensoleillé",
				"clear-night": "Nuit claire",
				"partly-cloudy": "Éclaircies",
				"cloudy": "Nuageux",
				"fog": "Brouillard",
				"rain": "Pluie",
				"snow": "Neige",
				"storm": "Orage"
			}
		},
		"calculator": {
			"name": "Calculatrice",
			"description": "Calculatrice compacte avec saisie clavier et historique",
			"history": "Historique",
			"clearHistory": "Effacer"
		},
		"notes": {
			"name": "Notes",
			"description": "Bloc-notes local rapide avec sauvegarde instantanée",
			"newNote": "Nouvelle note",
			"searchPlaceholder": "Rechercher des notes...",
			"emptyNotes": "Aucune note. Créez la première !",
			"copy": "Copier",
			"copied": "Copié",
			"delete": "Supprimer la note",
			"untitled": "Sans titre"
		},
		"currency": {
			"name": "Taux de change",
			"description": "Cours USD, EUR, RUB, CNY, BTC/ETH avec convertisseur intégré",
			"baseCurrency": "Devise de base",
			"converterAmount": "Montant à convertir",
			"refresh": "Actualiser",
			"updatedAt": "Cours à {time}",
			"cachedBadge": "Cache"
		}
	},
	popup: {
		"openHome": "Ouvrir Nexus Tab",
		"pageTitleLabel": "Titre de la page",
		"pageUrlLabel": "Adresse du site (URL)",
		"workspaceLabel": "Espace",
		"folderLabel": "Dossier",
		"rootGridOption": "Grille racine",
		"duplicateWarning": "Ce site est déjà enregistré dans cet espace",
		"addButton": "Ajouter à Nexus Tab",
		"savedStatus": "Enregistré !",
		"restrictedPage": "Les pages système ne peuvent pas être ajoutées aux favoris",
		"restrictedHint": "Ouvrez un site web standard (http ou https) pour l'enregistrer sur votre page d'accueil.",
		"openHomeButton": "Ouvrir l'accueil",
		"lockedWorkspaceNotice": "Les espaces protégés sont verrouillés ici — déverrouillez d'abord l'onglet sur l'accueil.",
		"allWorkspacesLockedNotice": "Tous les espaces sont protégés par PIN. Déverrouillez d'abord un espace dans Nexus Tab."
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · ACTIF",
		"tooltipActive": "Proxy local 127.0.0.1:{port} ({protocol}) actif",
		"tooltipInactive": "Activer le proxy DPI local (127.0.0.1:{port})",
		"ariaToggle": "Activer ou désactiver le proxy DPI local"
	},
	tabSwitcher: {
		"searchPlaceholder": "Filtrer les onglets ouverts par titre ou site...",
		"footerHint": "↑↓ / Tab choisir · Enter ouvrir · Del fermer · Esc annuler",
		"emptySearch": "Aucun onglet ouvert correspondant",
		"currentBadge": "Actuel",
		"otherWindowBadge": "Autre fenêtre",
		"closeTabAria": "Fermer l'onglet",
		"tabsCount": "{count} onglets"
	},
	updates: {
		"bannerTitle": "Mise à jour Nexus Tab v{version} disponible",
		"bannerBackupHint": "Sauvegardez votre fichier de paramètres avant la mise à jour.",
		"bannerDetails": "Détails",
		"bannerDismissAria": "Masquer l'avis de mise à jour",
		"aboutSubtitle": "Page d'accueil Speed Dial, barre messagerie et gestionnaire d'onglets",
		"currentVersionLabel": "Version actuelle",
		"lastCheckedLabel": "Dernière vérification",
		"neverChecked": "Pas encore vérifié",
		"checkNowBtn": "Rechercher des mises à jour",
		"checkingLabel": "Vérification...",
		"upToDateStatus": "Vous utilisez la dernière version (v{version}).",
		"noReleasesStatus": "Aucune version publiée sur GitHub pour le moment.",
		"offlineBlockedStatus": "Mode hors ligne strict actif — vérification suspendue.",
		"errorStatus": "Impossible de vérifier les mises à jour ({reason}).",
		"availableBadge": "Nouvelle version disponible : v{version}",
		"changelogTitle": "Nouveautés",
		"noChangelogText": "Consultez la page de publication GitHub pour tous les détails.",
		"downloadZipBtn": "Télécharger le ZIP de mise à jour",
		"openReleaseBtn": "Ouvrir sur GitHub",
		"manualUpdateHint": "Décompressez l'archive ZIP sur le dossier existant puis cliquez sur Recharger dans la page des extensions du navigateur.",
		"repositoryLinkLabel": "Dépôt GitHub"
	},
	workspaceLock: {
		"menuOptionsAria": "Options de l'espace {name}",
		"protectWithPin": "Protéger par code PIN",
		"changePin": "Modifier le code PIN",
		"removePin": "Retirer la protection PIN",
		"unlockWorkspace": "Déverrouiller",
		"lockNow": "Verrouiller maintenant",
		"lockedTitle": "Espace protégé",
		"lockedSubtitle": "Saisissez votre code PIN pour déchiffrer et afficher les favoris de cet espace.",
		"pinPlaceholder": "Saisir le code PIN",
		"showPinAria": "Afficher le code PIN",
		"hidePinAria": "Masquer le code PIN",
		"unlockBtn": "Déverrouiller",
		"unlockingBtn": "Déchiffrement...",
		"wrongPinError": "Code PIN incorrect",
		"zeroDiskHint": "Votre code PIN n'est jamais enregistré sur le disque. En cas de perte, les données ne pourront pas être récupérées.",
		"protectModalTitle": "Protéger l'espace par code PIN",
		"changeModalTitle": "Modifier le code PIN de l'espace",
		"removeModalTitle": "Retirer la protection PIN",
		"protectModalSubtitle": "Les favoris de cet espace seront chiffrés localement avec AES-256-GCM.",
		"changeModalSubtitle": "Saisissez le code PIN actuel puis un nouveau code PIN (4 caractères minimum).",
		"removeModalSubtitle": "Saisissez le code PIN actuel pour déchiffrer cet espace et retirer la protection.",
		"currentPinLabel": "Code PIN actuel",
		"newPinLabel": "Nouveau code PIN",
		"confirmPinLabel": "Confirmer le code PIN",
		"pinMinLengthError": "Le code PIN doit contenir au moins 4 caractères ou chiffres",
		"pinMismatchError": "Les codes PIN ne correspondent pas",
		"enableProtectionBtn": "Chiffrer et protéger",
		"savePinBtn": "Enregistrer le nouveau PIN",
		"removeProtectionBtn": "Retirer la protection",
		"savingBtn": "Chiffrement...",
		"unlockRequiredNotice": "Déverrouillez d'abord cet espace protégé pour ajouter ou modifier des favoris.",
		"unlockBeforeDeleteNotice": "Déverrouillez d'abord l'onglet avant de supprimer un espace protégé.",
		"dropBlockedToast": "Déverrouillez d'abord cet onglet avant d'y déplacer un élément",
		"protectedTabBadgeLocked": "Protégé par PIN (verrouillé)",
		"protectedTabBadgeUnlocked": "Déverrouillé (cliquer pour verrouiller)",
		"autoLockHint": "Verrouillage automatique après 10 min d'inactivité"
	},
	sessionRestore: {
		"title": "Restaurer les onglets précédemment ouverts ?",
		"subtitle": "Onglets enregistrés : {count}",
		"confirmBtn": "Oui",
		"declineBtn": "Non",
		"showList": "Voir la liste",
		"hideList": "Masquer la liste"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "Ouvrir Nexus Radio",
		"title": "Nexus Radio",
		"settingsAria": "Paramètres radio",
		"closeAria": "Fermer la radio",
		"chooseCountry": "Pays",
		"chooseStation": "Station",
		"searchCountryPlaceholder": "Rechercher un pays...",
		"searchStationPlaceholder": "Rechercher une station...",
		"allGenres": "Tous les genres",
		"sortPopularity": "Populaires",
		"sortName": "A–Z",
		"favoritesTab": "Favoris",
		"stationsTab": "Stations",
		"loadMore": "Charger plus",
		"noCountries": "Aucun pays trouvé",
		"noStations": "Aucune station trouvée",
		"noFavorites": "Aucun favori pour le moment",
		"favoriteAdd": "Ajouter aux favoris",
		"favoriteRemove": "Retirer des favoris",
		"favoriteUnavailable": "Cette station peut être indisponible",
		"prevStation": "Station précédente",
		"nextStation": "Station suivante",
		"play": "Lire",
		"pause": "Pause",
		"mute": "Couper le son",
		"unmute": "Réactiver le son",
		"volumeAria": "Volume de la radio",
		"statusReady": "Prêt à lire",
		"statusLoading": "Chargement...",
		"statusPlaying": "En cours",
		"statusPaused": "En pause",
		"statusError": "Erreur de connexion",
		"statusUnavailable": "Station indisponible",
		"statusMixedContent": "Flux HTTP bloqué par le navigateur",
		"offlineNotice": "Mode hors ligne — cache local utilisé",
		"apiErrorCached": "Serveur inaccessible — cache utilisé",
		"apiErrorRetry": "Réessayer",
		"loadingCountries": "Chargement des pays...",
		"loadingStations": "Chargement des stations...",
		"selectStationHint": "Sélectionnez une station",
		"catalogUpdatedAt": "Catalogue mis à jour : {date}",
		"refreshCatalogBtn": "Actualiser le catalogue",
		"refreshingCatalog": "Actualisation...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "Webradio intégrée propulsée par le catalogue ouvert Radio Browser (sans télémétrie).",
		"settingsEnabled": "Afficher le bouton RADIO",
		"settingsDefaultVolume": "Volume par défaut",
		"settingsAutoRefresh": "Mise à jour automatique",
		"settingsRefreshInterval": "Intervalle de mise à jour",
		"settingsHoursLabel": "{hours} h",
		"settingsRememberCountry": "Mémoriser le dernier pays",
		"settingsShowFavorites": "Afficher les favoris",
		"settingsDisableModule": "Désactiver la radio",
		"settingsEnableModule": "Activer la radio"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "Ouvrir VideoLoader",
		"title": "VideoLoader",
		"closeAria": "Fermer VideoLoader",
		"settingsAria": "Paramètres VideoLoader",
		"pauseAria": "Pause",
		"resumeAria": "Reprendre",
		"cancelAria": "Annuler le téléchargement",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "Recherche du fichier...",
		"subtitleDownloading": "Téléchargement · {received} sur {total}",
		"subtitleDownloadingUnknown": "Téléchargement...",
		"subtitlePaused": "En pause",
		"subtitleCompleted": "Prêt · {total}",
		"subtitleCompletedSimple": "Fichier enregistré",
		"statusReady": "Prêt",
		"statusFetching": "Recherche",
		"statusDownloading": "En cours",
		"statusPaused": "Pause",
		"statusCompleted": "Enregistré",
		"statusError": "Erreur",
		"urlLabel": "URL:",
		"urlPlaceholder": "Coller le lien",
		"pasteAria": "Coller",
		"clearAria": "Effacer",
		"downloadBtn": "Télécharger",
		"showFileBtn": "Ouvrir le dossier",
		"settingsTitle": "Paramètres",
		"folderLabel": "Dossier de téléchargement",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "Choisir le dossier",
		"pickFolderBtn": "Choisir",
		"resetFolderAria": "Réinitialiser le dossier Téléchargements",
		"defaultFolderPrefix": "Téléchargements",
		"folderNotSelected": "Non sélectionné",
		"folderSelectPrompt": "Choisir le dossier",
		"folderPickerUnavailable": "Disponible dans l'extension installée",
		"folderPickerIframeHint": "L'explorateur est bloqué dans l'aperçu intégré.",
		"openInNewTabBtn": "Ouvrir dans un nouvel onglet",
		"saveAsLabel": "Choisir dans le système",
		"saveAsHint": "Le dossier est choisi à chaque téléchargement, indépendant du navigateur",
		"themeLabel": "Thème",
		"themeDark": "Sombre",
		"themeLight": "Clair",
		"pinLabel": "Épingler le bouton",
		"pinnedState": "Épinglé",
		"movableState": "Déplaçable",
		"resetPositionBtn": "Réinitialiser",
		"historyTitle": "Téléchargements récents",
		"historyEmpty": "Aucun fichier",
		"clearHistoryBtn": "Effacer",
		"removeFileAria": "Supprimer le fichier",
		"showItemAria": "Afficher dans le dossier",
		"hideModuleBtn": "Masquer",
		"helperOnline": "Assistant yt-dlp actif",
		"helperOptional": "Assistant local yt-dlp pris en charge",
		"errBadUrl": "Saisissez un lien http/https valide",
		"errPlaylist": "Les playlists HLS/DASH ne sont pas prises en charge",
		"errNoDirect": "Aucun fichier direct trouvé",
		"errTimeout": "Délai dépassé",
		"errHelper": "Échec de l'assistant yt-dlp",
		"errFailed": "Téléchargement interrompu",
		"errUnavailable": "Disponible dans l'extension installée",
		"settingsSectionTitle": "VideoLoader — Vidéo & Suno",
		"settingsSectionDesc": "Téléchargement rapide TikTok, Instagram, YouTube et Suno (sans clé API).",
		"settingsEnabled": "Afficher le bouton VIDEO",
		"settingsPinned": "Épingler la position",
		"settingsPinnedHint": "Désactivez pour déplacer librement le bouton"
	}
};
var ja_default = {
	appTitle: "Nexus Tab",
	app: {
		"storageQuotaWarning": "ブラウザの保存容量が不足しています：ブックマークとメモを保護するため、容量の大きいカスタム壁紙をリセットしました。",
		"closeNotification": "通知を閉じる",
		"closeWidgetAria": "ウィジェットを閉じる",
		"workspacesAria": "ワークスペース",
		"privacyNormal": "100% ローカル • アカウント不要 • 追跡なし",
		"privacyOffline": "オフラインモード • 通信なし"
	},
	search: {
		"placeholder": "{engine} で検索、またはブックマークと開いたタブを絞り込み...",
		"switchEngine": "検索エンジンを切り替え",
		"clearSearch": "検索をクリア",
		"matchesBookmarks": "Speed Dial ブックマーク",
		"matchesTabs": "開いているブラウザのタブ",
		"openSite": "開く",
		"switchTab": "切り替え",
		"pressEnter": "Enter キーで {engine} 検索"
	},
	workspaces: {
		"add": "新しいワークスペース",
		"rename": "ワークスペース名を変更",
		"delete": "ワークスペースを削除",
		"promptName": "ワークスペース名：",
		"cannotDeleteLast": "最後のワークスペースは削除できません",
		"movedItemToast": "「{name}」に移動しました",
		"trashName": "ゴミ箱",
		"emptyTrashBtn": "ゴミ箱を空にする"
	},
	speedDial: {
		"addTile": "追加",
		"addBookmarkTitle": "新しいブックマーク",
		"editBookmarkTitle": "ブックマークを編集",
		"createFolderTitle": "新しいフォルダ",
		"titleLabel": "タイトル",
		"urlLabel": "ウェブサイト URL",
		"customIconLabel": "サイトアイコン（自動取得）",
		"autoIconStatus": "自動サイトアイコン",
		"customIconStatus": "カスタム画像をアップロード済み",
		"uploadImage": "画像をアップロード",
		"clearIcon": "自動サイトアイコンに戻す",
		"save": "保存",
		"cancel": "キャンセル",
		"delete": "削除",
		"openInNewTab": "新しいタブで開く",
		"edit": "編集",
		"createFolder": "フォルダを作成",
		"moveOutOfFolder": "フォルダから出す",
		"emptyWorkspace": "このワークスペースにはまだブックマークがありません",
		"emptyWorkspaceCta": "最初のブックマークを追加",
		"folderItemsCount": "{count} 件",
		"dropToFolderHint": "タイルを別のタイルに重ねるとフォルダにまとまります",
		"folderNameAria": "フォルダ名",
		"folderPlaceholder": "仕事 / プロジェクト",
		"autoFaviconPrompt": "URL を入力してアイコンを自動取得",
		"workspaceSubheaderHint": "ドラッグで並べ替え、または上のワークスペースタブへ移動",
		"importFromBrowserBtn": "ブラウザから取り込む",
		"addBtn": "+ 追加"
	},
	tabs: {
		"buttonLabel": "開いているタブ",
		"panelTitle": "タブマネージャー",
		"closePanelAria": "タブパネルを閉じる",
		"searchPlaceholder": "開いているタブを絞り込み...",
		"openTabsSection": "現在開いているタブ ({count})",
		"recentlyClosedSection": "最近閉じたタブ",
		"addToSpeedDial": "追加",
		"addedToSpeedDial": "追加済み",
		"switchToTab": "タブに切り替え",
		"closeTab": "タブを閉じる",
		"restoreTab": "復元",
		"noMatchingTabs": "一致する開いているタブがありません",
		"demoBadge": "プレビュー用デモモード（拡張機能API外）",
		"openCountSummary": "開いているタブ：{count}",
		"duplicatesCountSummary": "重複：{count}",
		"removeDuplicates": "重複を削除",
		"removedDuplicatesNotice": "重複タブを閉じました：{count}",
		"noDuplicatesNotice": "重複したタブはありません",
		"exportAllToDesktop": "開いているタブをデスクトップに保存",
		"exportAllResultNotice": "{count} 件のタブをデスクトップに保存しました",
		"exportAllAlreadySavedNotice": "開いているタブはすべてこのデスクトップに保存済みです"
	},
	contextMenu: {
		"open": "ウェブサイトを開く",
		"openNewTab": "新しいタブで開く",
		"edit": "編集...",
		"delete": "削除",
		"addBookmark": "ブックマークを追加...",
		"addFolder": "新しいフォルダ...",
		"openTabs": "開いているタブを表示",
		"settings": "Nexus Tab 設定...",
		"restoreFromTrash": "ゴミ箱から復元",
		"deletePermanently": "完全に削除"
	},
	settings: /* @__PURE__ */ JSON.parse("{\"title\":\"システム設定\",\"closeSettings\":\"設定を閉じる\",\"tabs\":{\"appearance\":\"一般\",\"messengers\":\"メッセンジャードック\",\"bookmarks\":\"ブックマークと検索\",\"widgets\":\"ウィジェット\",\"data\":\"データと移行\",\"about\":\"この拡張について\"},\"shortcuts\":{\"title\":\"キーボードショートカット\",\"quickSwitcher\":\"クイックタブ切り替え\",\"searchEverywhere\":\"どこでも検索\",\"newTab\":\"新しいタブ\",\"closeOrCancel\":\"ウィンドウを閉じる / ドラッグを中止\",\"customizeInBrowserBtn\":\"ブラウザでショートカットを変更\"},\"messengers\":{\"showDock\":\"下部のメッセンジャードックを表示\",\"dockSize\":\"ドックのアイコンサイズ\",\"sizeCompact\":\"コンパクト\",\"sizeNormal\":\"標準\",\"sizeLarge\":\"大きめ\",\"listTitle\":\"クイックアクセス用 Web メッセンジャー\",\"addMessenger\":\"カスタムを追加\",\"customizeIcon\":\"アイコンと色を調整\",\"resetItemDefault\":\"既定に戻す\",\"resetAllDock\":\"標準セットを復元 (WhatsApp, WeChat, Telegram, MAX)\",\"moveLeft\":\"左へ移動\",\"moveRight\":\"右へ移動\",\"deleteItemAria\":\"{name} を削除\",\"enableItemAria\":\"{name} を有効化\"},\"appearance\":{\"theme\":\"外観テーマ\",\"themeLight\":\"ライト\",\"themeDark\":\"ダーク\",\"themeAuto\":\"自動（システム）\",\"themes\":{\"auto\":\"自動（システム）\",\"macos-light\":\"ピュアライト\",\"macos-dark\":\"ピュアダーク\",\"amoled-obsidian\":\"AMOLED オブシディアン\",\"nordic-frost\":\"ノルディックフロスト\",\"sonoma-dusk\":\"ウォームダスク\",\"evergreen\":\"エバーグリーン（深森）\",\"midnight-indigo\":\"ミッドナイトインディゴ\",\"warm-paper\":\"ウォームペーパー\",\"graphite-mono\":\"グラファイトモノ\"},\"accentColor\":\"アクセントカラー\",\"accents\":{\"theme\":\"標準（テーマ連動）\",\"blue\":\"ブルー\",\"purple\":\"パープル\",\"pink\":\"ピンク\",\"red\":\"レッド\",\"orange\":\"オレンジ\",\"amber\":\"アンバー\",\"green\":\"グリーン\",\"graphite\":\"グラファイト\",\"custom\":\"カスタムカラー\"},\"syncWallpaperWithTheme\":\"テーマに合わせて壁紙を同期\",\"syncWallpaperHint\":\"選択中のテーマのグラデーション背景を自動適用（カスタム画像を除く）\",\"desktopTextColor\":\"デスクトップ文字色\",\"desktopTextAuto\":\"自動（テーマ連動）\",\"desktopTextLight\":\"ライト\",\"desktopTextDark\":\"ダーク\",\"wallpaper\":\"デスクトップ壁紙\",\"customWallpaper\":\"壁紙をアップロード\",\"wallpaperFit\":\"画像の表示モード\",\"wallpaperFitContainBlur\":\"全体表示 + ぼかし背景\",\"wallpaperFitContain\":\"全体表示（テーマ背景）\",\"wallpaperFitCover\":\"画面いっぱいに表示\",\"wallpaperPosX\":\"水平位置 (X)\",\"wallpaperPosY\":\"垂直位置 (Y)\",\"wallpaperInvalidMime\":\"PNG、JPEG、WebP 画像のみ対応しています（SVG はセキュリティ上ブロックされます）。\",\"wallpaperTooLarge\":\"壁紙画像のサイズが大きすぎます（最大 8 MB）。\",\"wallpaperLoadFailed\":\"壁紙画像の読み込みに失敗しました。\",\"solidColor\":\"単色\",\"themeTextureIntensity\":\"テーマの抽象テクスチャ強度\",\"textureOff\":\"オフ\",\"textureSoft\":\"ソフト\",\"textureVivid\":\"鮮明\",\"textureDisabledInSolidHint\":\"単色モードでは無効\",\"blur\":\"背景のぼかし\",\"dim\":\"背景の暗さ\",\"iconBackdrop\":\"アイコンの背景\",\"iconBackdropBorderless\":\"枠なし\",\"iconBackdropGlass\":\"すりガラス\",\"iconBackdropHint\":\"「枠なし」ではロゴを壁紙に直接配置し、小さいまたは透過アイコンの後ろのみすりガラスを使用します。\",\"tileSize\":\"タイルサイズ\",\"sizeSmall\":\"小\",\"sizeMedium\":\"中\",\"sizeLarge\":\"大\",\"columns\":\"グリッド列数\",\"gap\":\"タイルの間隔\",\"panelOpacity\":\"ガラスパネルの不透明度\",\"animations\":\"なめらかな UI と天気アニメーション\",\"showLogo\":\"Nexus Tab ロゴを表示\",\"showClock\":\"検索バーの上に時計と日付を表示\",\"showTileDomain\":\"タイル名の下にドメインを表示\",\"showMessengerDock\":\"下部のメッセンジャードックを表示\",\"resetAllPositions\":\"配置をリセット\"},\"bookmarks\":{\"showSearch\":\"検索バーを表示\",\"resetSearchPosition\":\"検索バーの位置\",\"resetSearchPositionBtn\":\"上端に戻す\",\"defaultEngine\":\"既定の検索エンジン\",\"openInNewTab\":\"サイトとメッセンジャーを新しいタブで開く\",\"openOnStartup\":\"ブラウザ起動時に Nexus Tab を開く\",\"openOnStartupHint\":\"起動時に別のページが開く場合は、ブラウザの起動設定で「新しいタブ ページを開く」を選択してください。\",\"switchToExistingTabForMessengers\":\"メッセンジャーは既に開いているタブへ切り替え\",\"switchToExistingTabForBookmarks\":\"ブックマークは既に開いているタブへ切り替え\",\"autoFocusSearch\":\"新しいタブで検索欄に自動フォーカス\",\"showTabManagerButton\":\"開いているタブ管理ボタンを表示\",\"refreshInterval\":\"自動更新間隔（天気 / 為替）\",\"minutes\":\"{min} 分\",\"dpiTitle\":\"DPI 回避スイッチ（ローカルプロキシ）\",\"dpiDescription\":\"画面右下にクイック切替ボタンを追加します。PC で動作中のローカル DPI 回避ツール（127.0.0.1）へ接続します。注意：指定ポートでツールが起動していない場合はサイトが開けなくなるため、スイッチをオフに戻してください。\",\"showDpiButton\":\"右下に DPI ボタンを表示\",\"dpiProtocol\":\"ローカルプロキシプロトコル\",\"dpiPort\":\"ローカルポート\",\"dpiHostLabel\":\"ローカルホスト\",\"dpiHint\":\"PC 上のツール設定と同じプロトコルとポート（通常は SOCKS5 / 1080）を指定してください。通信は端末内のみで処理されます。\",\"quickSwitcherTitle\":\"クイックタブ切り替え（MRU）\",\"quickSwitcherDesc\":\"すべてのウィンドウで開いているタブを、どのWebページからでもショートカットで瞬時に切り替えられます。\",\"quickSwitcherToggleLabel\":\"直前のタブへ瞬時に切り替え\",\"quickSwitcherToggleDesc\":\"最近使用した2つのタブを交互に切り替えます（システムページ上でも動作します）。\",\"quickSwitcherOverlayLabel\":\"フローティングタブ切り替えを開く\",\"quickSwitcherOverlayDesc\":\"最近使った順のタブ一覧を表示し、リアルタイム検索や Del キーでのタブ終了に対応します。\",\"quickSwitcherCustomizeBtn\":\"ショートカットを変更\",\"quickSwitcherWebPreviewHint\":\"Nexus Tab をブラウザ拡張機能としてインストールすると、拡張機能のショートカット設定画面を開けます。\",\"rememberOpenTabs\":\"タブ記憶（再起動・強制終了後に復元を提案）\",\"rememberOpenTabsHint\":\"開いているタブをローカルに保存します（シークレットを除く）。誤って閉じた場合や停電時でも、次回起動時に復元するか確認します。\"},\"widgets\":{\"subtitle\":\"スタート画面をシンプルに保つため、初期状態ではすべてのウィジェットが無効です。必要なものをオンにしてください。\",\"opacityLabel\":\"ウィジェットの不透明度\",\"resetAllPositions\":\"配置をリセット\",\"toggleWidgetAria\":\"{name} ウィジェットを切り替え\",\"weatherTempUnitLabel\":\"温度の単位\",\"weatherLocationModeLabel\":\"地域の検出方法\",\"weatherLocationAuto\":\"自動\",\"weatherLocationAutoHint\":\"ネットワークとブラウザの位置情報を使用\",\"weatherLocationManual\":\"手動\",\"weatherLocationManualHint\":\"世界中の都市や町村を検索して固定\",\"weatherRefreshLocation\":\"現在地を更新\",\"weatherCurrentLocationLabel\":\"選択中の地域\",\"weatherLocationAutoError\":\"現在地を取得できませんでした。ブラウザの権限を確認するか、手動で地域を選択してください。\",\"weatherSearchLabel\":\"世界中の都市・町・村を検索\",\"weatherManualPinnedBadge\":\"手動で固定済み\",\"weatherAutoModeBadge\":\"自動検出\"},\"data\":{\"language\":\"表示言語\",\"strictOfflineMode\":\"完全オフラインモード（すべての通信を遮断）\",\"strictOfflineHint\":\"外部ファビコン取得および天気・為替の自動更新を停止し、ローカルキャッシュと内蔵アイコンのみを使用します。\",\"exportJson\":\"完全バックアップを書き出す (.json)\",\"importJson\":\"ファイルから復元 (.json / .html)\",\"importedStatus\":\"インポート完了！\",\"importErrorStatus\":\"エラー：破損または非対応のファイルです\",\"migrationCenterTitle\":\"ブックマーク移行とバックアップ\",\"migrationCenterDesc\":\"現在のブラウザ、標準 HTML エクスポート、他拡張機能のファイル、Nexus Tab バックアップから移行\",\"openMigrationCenter\":\"インポートウィザードを開く\",\"autoBackupTitle\":\"ディスクへの自動バックアップ\",\"autoBackupHint\":\"別ドライブやローカルのクラウド同期フォルダにファイルを指定すると、変更のたびに自動更新され、OS 再インストール後もワンクリックで復元できます。\",\"autoBackupChoose\":\"自動バックアップ先を選択\",\"autoBackupChangeFile\":\"ファイルを変更\",\"autoBackupActive\":\"自動バックアップ有効\",\"autoBackupNeedsPermission\":\"ブラウザ再起動後、ファイルへの書き込み許可を再確認してください\",\"autoBackupResume\":\"自動バックアップを再開\",\"autoBackupDisconnect\":\"解除\",\"autoBackupUnsupported\":\"ディスク自動バックアップは File System Access 対応のデスクトップブラウザで利用できます。\",\"autoBackupLastSaved\":\"{time} に保存\",\"browserSyncTitle\":\"ブラウザプロファイル同期\",\"browserSyncDesc\":\"アカウント登録不要で、ブックマーク、テーマ、メッセンジャー、ウィジェット設定がブラウザプロファイル経由で同期されます。\",\"browserSyncSynced\":\"同期済み\",\"browserSyncQuota\":\"同期容量の上限に達しました — ブックマーク数を減らすかディスク自動バックアップをご利用ください\",\"browserSyncUnavailable\":\"ブラウザ拡張機能としてインストールすると有効になります\",\"syncRestoredToast\":\"ブラウザプロファイル同期からデータを復元しました\",\"portableTitle\":\"ポータブルバックアップ（すべて含む）\",\"portableDesc\":\"ブックマーク、フォルダ、ワークスペース、テーマ、アクセント、メッセンジャー、各種設定・配置を含みます。\",\"resetDefaults\":\"初期設定にリセット\",\"resetConfirm\":\"すべてのブックマークと設定を初期化しますか？\",\"confirmYes\":\"はい\",\"extensionGuideTitle\":\"拡張機能のビルドと読み込み (Manifest V3)\",\"extensionStep1\":\"1. 本番ビルドを実行：npm install && npm run build\",\"extensionStep2\":\"2. ブラウザの拡張機能ページを開き、「デベロッパーモード」を有効にします。\",\"extensionStep3\":\"3. 「パッケージ化されていない拡張機能を読み込む」をクリックし、dist フォルダを選択します。\"}}"),
	messengerDock: {
		"dockAria": "Web メッセンジャークイックドック",
		"customizeTooltip": "メッセンジャーを編集",
		"customizeAria": "メッセンジャードックを編集",
		"menuCustomizeIcon": "アイコンと色を編集...",
		"menuOpenNewTab": "新しいタブで開く",
		"menuResetDefault": "既定に戻す",
		"menuAddMessenger": "メッセンジャーを追加...",
		"menuHideFromDock": "ドックから隠す"
	},
	messengerEditor: {
		"dialogAria": "メッセンジャーアイコンを編集",
		"titleAdd": "ドックにメッセンジャーを追加",
		"titleEdit": "編集：{name}",
		"closeAria": "エディターを閉じる",
		"addNewBtn": "新規追加",
		"defaultName": "メッセンジャー",
		"modeVector": "ベクター SVG",
		"modeCustom": "カスタム画像",
		"modeFavicon": "自動ファビコン",
		"bgGlassLabel": "テーマガラス",
		"moveLeftAria": "左へ移動",
		"moveRightAria": "右へ移動",
		"resetBtn": "リセット",
		"deleteAria": "メッセンジャーを削除",
		"sectionIconTitle": "1. アイコンの種類",
		"tabSvg": "SVG アイコン",
		"tabFavicon": "自動アイコン",
		"tabCustom": "カスタム画像",
		"uploadCustomBtn": "画像をアップロード (PNG / JPEG / WebP)",
		"faviconHint": "サイトアイコンの自動取得を使用中",
		"sectionBgTitle": "2. タイル背景色",
		"glassTintBtn": "ガラス / テーマ色",
		"customBgAria": "カスタム背景色",
		"customBgLabel": "カスタム",
		"sectionSymbolTitle": "3. SVG シンボル色",
		"symbolWhite": "白",
		"symbolDark": "黒",
		"symbolAccent": "テーマアクセント",
		"customSymbolAria": "カスタムシンボル色",
		"customSymbolLabel": "カスタム色",
		"nameLabel": "名前",
		"urlLabel": "Web URL",
		"showInDockLabel": "ドックに表示する",
		"closeBtn": "閉じる",
		"addToDockBtn": "ドックに追加",
		"doneBtn": "完了",
		"invalidUrlError": "http:// または https:// で始まる有効な URL を入力してください",
		"imageInvalidMime": "PNG、JPEG、WebP 画像のみ使用できます（SVG ファイルはセキュリティのため無効です）。",
		"imageTooLarge": "画像ファイルが大きすぎます（最大 8 MB）。",
		"imageFailed": "画像を処理できませんでした。",
		"iconLabels": {
			"whatsapp": "WhatsApp",
			"wechat": "WeChat",
			"telegram": "Telegram",
			"max": "MAX",
			"chat": "チャット",
			"phone": "通話",
			"mail": "メール",
			"community": "コミュニティ",
			"globe": "Web"
		},
		"bgPresetLabels": {
			"whatsapp": "WhatsApp グリーン",
			"wechat": "WeChat エメラルド",
			"telegram": "Telegram スカイ",
			"max": "MAX インディゴ",
			"blue": "ブルー",
			"purple": "パープル",
			"pink": "ピンク",
			"orange": "オレンジ",
			"slate": "ダークスレート"
		}
	},
	migration: {
		"modalTitle": "ブックマーク移行とバックアップ",
		"modalSubtitle": "現在のブラウザ、標準 HTML ブックマーク、他拡張機能のファイル、Nexus Tab バックアップからフォルダを取り込みます",
		"sourceBrowserTitle": "ブラウザからブックマークを移行",
		"sourceBrowserDesc": "現在のブラウザのブックマークバーやスピードダイヤルからフォルダを選択",
		"sourceBrowserBtn": "ブラウザから読み込む",
		"sourceBrowserDenied": "ブックマークへのアクセスが拒否されました。下のエリアからファイルを読み込めます。",
		"sourceBrowserWebPreview": "ブラウザからの直接読み込みは拡張機能としてインストールすると利用できます。ここでは (.html / .json) ファイルを読み込めます。",
		"sourceFileTitle": "ファイルから読み込む (.html / .json)",
		"sourceFileDesc": "標準ブックマーク、各種ビジュアルブックマーク拡張のエクスポート、Nexus Tab バックアップに対応",
		"sourceFileBtn": "ファイルを選択 (.html / .json)",
		"sourceFileDrop": "またはここにファイルをドロップ",
		"parseError": "ファイル形式を認識できないか、安全な http/https リンクが見つかりませんでした。",
		"detectedFormatLabel": "検出された形式：",
		"formats": {
			"chrome-bookmarks": "現在のブラウザのブックマーク",
			"netscape-html": "HTML ブックマーク（標準エクスポート）",
			"speed-dial-2": "ビジュアルブックマーク (JSON)",
			"fvd-speed-dial": "ビジュアルブックマーク (JSON)",
			"group-speed-dial": "グループ化ブックマーク (JSON)",
			"toby-json": "ブックマークコレクション (JSON)",
			"nexus-backup": "Nexus Tab 完全バックアップ"
		},
		"selectFoldersTitle": "インポートするフォルダを選択",
		"selectAll": "すべて選択",
		"deselectAll": "すべて解除",
		"speedDialBadge": "スピードダイヤル",
		"linksCount": "{count} 件",
		"placementTitle": "配置先",
		"placementWorkspaces": "フォルダごとに別のワークスペース（タブ）を作成",
		"placementFolders": "現在のワークスペースにフォルダとして追加",
		"mergeTitle": "移行モード",
		"mergeAppend": "既存に追加",
		"mergeReplace": "現在を置換",
		"skipDuplicatesLabel": "重複 URL をスキップ",
		"previewTitle": "プレビュー",
		"previewWorkspaces": "ワークスペース",
		"previewFolders": "フォルダ",
		"previewSites": "サイト数",
		"previewDuplicates": "スキップした重複",
		"previewUnsafe": "除外された安全でない URL",
		"backBtn": "戻る",
		"applyBtn": "インポート開始",
		"successTitle": "インポートが完了しました",
		"successHint": "取り込んだサイトを自動アイコン付きで Speed Dial に追加しました。",
		"doneBtn": "完了",
		"directBrowserSuccessToast": "デスクトップに追加：{bookmarks} 件のリンク、{folders} 個のフォルダ",
		"directBrowserNoNewToast": "新しいブックマークはありません（すべて現在のデスクトップに保存済みです）"
	},
	widgets: {
		"weather": {
			"name": "天気",
			"description": "現在の天気、体感温度、風速、降水量とリアルタイムアニメーション",
			"cityPlaceholder": "世界中の都市や町村を検索（例：東京、ベルリン）...",
			"locateMe": "現在地を取得",
			"locating": "位置情報を取得中...",
			"currentLocationFallback": "現在地",
			"savedCitiesTitle": "保存した都市",
			"searchResultsTitle": "検索結果 (Open-Meteo)",
			"searching": "地域を検索中...",
			"noResults": "一致する地域が見つかりません",
			"offlineSearchDisabled": "完全オフラインモードが有効です。新しい地域を検索するにはデータ設定でオフにしてください。",
			"addToFavorites": "お気に入りに保存",
			"removeFromFavorites": "お気に入りから削除",
			"changeLocation": "都市と国を選択",
			"closeCityPopoverAria": "都市選択を閉じる",
			"toggleUnitAria": "摂氏と華氏を切り替え",
			"realWeatherAuto": "自動（リアルタイム）",
			"demoModeLabel": "演出：",
			"feelsLike": "体感",
			"wind": "風速",
			"windUnit": "m/s",
			"precipitation": "降水",
			"precipUnit": "mm",
			"updatedAt": "{time} 更新",
			"refresh": "更新",
			"loading": "気象データを読み込み中...",
			"offlineCached": "オフライン（キャッシュ）",
			"cacheTag": "（キャッシュ）",
			"displayModeLabel": "天気ウィジェットのサイズ",
			"modeFull": "フル表示",
			"modeMini": "ミニモード",
			"switchToMini": "ミニモードに切り替え",
			"switchToFull": "フル表示に展開",
			"resetPosition": "初期位置にリセット",
			"dragHint": "ウィジェットを好きな位置へドラッグできます",
			"conditions": {
				"clear-day": "晴れ",
				"clear-night": "快晴（夜）",
				"partly-cloudy": "晴れ時々曇り",
				"cloudy": "曇り",
				"fog": "霧",
				"rain": "雨",
				"snow": "雪",
				"storm": "雷雨"
			}
		},
		"calculator": {
			"name": "電卓",
			"description": "キーボード入力と履歴機能を備えたコンパクトな電卓",
			"history": "計算履歴",
			"clearHistory": "消去"
		},
		"notes": {
			"name": "メモ",
			"description": "即時自動保存付きのローカルメモ帳",
			"newNote": "新しいメモ",
			"searchPlaceholder": "メモを検索...",
			"emptyNotes": "まだメモがありません。最初のメモを作成しましょう！",
			"copy": "コピー",
			"copied": "コピーしました",
			"delete": "メモを削除",
			"untitled": "無題"
		},
		"currency": {
			"name": "為替レート",
			"description": "USD・EUR・RUB・CNY・BTC/ETH の最新レートと換算電卓",
			"baseCurrency": "基準通貨",
			"converterAmount": "換算する金額",
			"refresh": "レートを更新",
			"updatedAt": "{time} 時点",
			"cachedBadge": "キャッシュ"
		}
	},
	popup: {
		"openHome": "Nexus Tab を開く",
		"pageTitleLabel": "ページタイトル",
		"pageUrlLabel": "ウェブサイト URL",
		"workspaceLabel": "ワークスペース",
		"folderLabel": "フォルダ",
		"rootGridOption": "ルートグリッド",
		"duplicateWarning": "このサイトは選択したワークスペースに保存済みです",
		"addButton": "Nexus Tab に追加",
		"savedStatus": "保存しました！",
		"restrictedPage": "ブラウザのシステムページはブックマークに追加できません",
		"restrictedHint": "通常のウェブサイト（http または https）を開くとスタートページに保存できます。",
		"openHomeButton": "スタートページを開く",
		"lockedWorkspaceNotice": "保護されたワークスペースはロック中です — 先にスタートページでロックを解除してください。",
		"allWorkspacesLockedNotice": "すべてのワークスペースが PIN で保護されています。先に Nexus Tab でロックを解除してください。"
	},
	dpi: {
		"labelOff": "DPI",
		"labelOn": "DPI · 有効",
		"tooltipActive": "ローカルプロキシ 127.0.0.1:{port} ({protocol}) 有効",
		"tooltipInactive": "ローカル DPI プロキシを有効にする (127.0.0.1:{port})",
		"ariaToggle": "ローカル DPI プロキシを切り替え"
	},
	tabSwitcher: {
		"searchPlaceholder": "開いているタブをタイトルやサイトで検索...",
		"footerHint": "↑↓ / Tab 選択 · Enter 切替 · Del 閉じる · Esc 閉じる",
		"emptySearch": "一致する開いているタブがありません",
		"currentBadge": "現在",
		"otherWindowBadge": "別ウィンドウ",
		"closeTabAria": "タブを閉じる",
		"tabsCount": "{count} 件のタブ"
	},
	updates: {
		"bannerTitle": "Nexus Tab のアップデート v{version} が利用可能です",
		"bannerBackupHint": "更新前に設定ファイルを保存してください。",
		"bannerDetails": "詳細",
		"bannerDismissAria": "更新通知を閉じる",
		"aboutSubtitle": "Speed Dial スタートページ・メッセンジャードック・タブ管理",
		"currentVersionLabel": "現在のバージョン",
		"lastCheckedLabel": "最終確認日時",
		"neverChecked": "未確認",
		"checkNowBtn": "アップデートを確認",
		"checkingLabel": "確認中...",
		"upToDateStatus": "最新バージョン (v{version}) をお使いです。",
		"noReleasesStatus": "GitHub に公開済みリリースはまだありません。",
		"offlineBlockedStatus": "完全オフラインモードが有効なため、更新確認は停止中です。",
		"errorStatus": "更新を確認できませんでした ({reason})。",
		"availableBadge": "新しいバージョン: v{version}",
		"changelogTitle": "更新内容",
		"noChangelogText": "詳しい変更内容は GitHub のリリースページをご確認ください。",
		"downloadZipBtn": "更新用 ZIP をダウンロード",
		"openReleaseBtn": "GitHub でリリースを開く",
		"manualUpdateHint": "ダウンロードした ZIP を拡張機能フォルダへ上書き解凍し、ブラウザの拡張機能ページで「再読み込み」をクリックしてください。",
		"repositoryLinkLabel": "GitHub リポジトリ"
	},
	workspaceLock: {
		"menuOptionsAria": "ワークスペース {name} のオプション",
		"protectWithPin": "PIN で保護する",
		"changePin": "PIN を変更",
		"removePin": "PIN 保護を解除",
		"unlockWorkspace": "ロック解除",
		"lockNow": "今すぐロック",
		"lockedTitle": "ワークスペースは保護されています",
		"lockedSubtitle": "このワークスペースのブックマークを復号して表示するには PIN を入力してください。",
		"pinPlaceholder": "PIN を入力",
		"showPinAria": "PIN を表示",
		"hidePinAria": "PIN を隠す",
		"unlockBtn": "ロック解除",
		"unlockingBtn": "復号中...",
		"wrongPinError": "PIN が正しくありません",
		"zeroDiskHint": "PIN はディスクに保存されません。忘れた場合、データは復元できません。",
		"protectModalTitle": "ワークスペースを PIN で保護",
		"changeModalTitle": "ワークスペースの PIN を変更",
		"removeModalTitle": "PIN 保護を解除",
		"protectModalSubtitle": "このワークスペースのブックマークは AES-256-GCM でローカル暗号化されます。",
		"changeModalSubtitle": "現在の PIN と新しい PIN（4文字以上）を入力してください。",
		"removeModalSubtitle": "現在の PIN を入力して復号し、通常のワークスペースに戻します。",
		"currentPinLabel": "現在の PIN",
		"newPinLabel": "新しい PIN",
		"confirmPinLabel": "PIN を再入力",
		"pinMinLengthError": "PIN は4文字または4桁以上で入力してください",
		"pinMismatchError": "PIN が一致しません",
		"enableProtectionBtn": "暗号化して保護",
		"savePinBtn": "新しい PIN を保存",
		"removeProtectionBtn": "保護を解除",
		"savingBtn": "暗号化中...",
		"unlockRequiredNotice": "ブックマークを追加・編集するには、先にこの保護されたワークスペースを解除してください。",
		"unlockBeforeDeleteNotice": "保護されたタブを削除する前に、先にロックを解除してください。",
		"dropBlockedToast": "アイテムを移動するには、先にそのタブのロックを解除してください",
		"protectedTabBadgeLocked": "PIN 保護（ロック中）",
		"protectedTabBadgeUnlocked": "ロック解除中（クリックで今すぐロック）",
		"autoLockHint": "10分間操作がないと自動でロックされます"
	},
	sessionRestore: {
		"title": "以前開いていたタブを復元しますか？",
		"subtitle": "保存されたタブ: {count}",
		"confirmBtn": "はい",
		"declineBtn": "いいえ",
		"showList": "一覧を表示",
		"hideList": "一覧を閉じる"
	},
	radio: {
		"buttonLabel": "RADIO",
		"buttonAria": "Nexus Radio を開く",
		"title": "Nexus Radio",
		"settingsAria": "ラジオ設定",
		"closeAria": "ラジオを閉じる",
		"chooseCountry": "国",
		"chooseStation": "放送局",
		"searchCountryPlaceholder": "国を検索...",
		"searchStationPlaceholder": "放送局を検索...",
		"allGenres": "すべてのジャンル",
		"sortPopularity": "人気順",
		"sortName": "名前順",
		"favoritesTab": "お気に入り",
		"stationsTab": "放送局",
		"loadMore": "さらに読み込む",
		"noCountries": "国が見つかりません",
		"noStations": "放送局が見つかりません",
		"noFavorites": "お気に入りの放送局はありません",
		"favoriteAdd": "お気に入りに追加",
		"favoriteRemove": "お気に入りから削除",
		"favoriteUnavailable": "カタログから利用できなくなった可能性があります",
		"prevStation": "前の局",
		"nextStation": "次の局",
		"play": "再生",
		"pause": "一時停止",
		"mute": "ミュート",
		"unmute": "ミュート解除",
		"volumeAria": "ラジオ音量",
		"statusReady": "再生準備完了",
		"statusLoading": "読み込み中...",
		"statusPlaying": "再生中",
		"statusPaused": "一時停止",
		"statusError": "接続エラー",
		"statusUnavailable": "放送局を利用できません",
		"statusMixedContent": "HTTPストリームがブロックされました",
		"offlineNotice": "オフラインモード有効 — キャッシュを使用中",
		"apiErrorCached": "サーバー接続不可 — キャッシュ表示中",
		"apiErrorRetry": "再試行",
		"loadingCountries": "国を読み込み中...",
		"loadingStations": "放送局を読み込み中...",
		"selectStationHint": "放送局を選択",
		"catalogUpdatedAt": "カタログ更新: {date}",
		"refreshCatalogBtn": "カタログを更新",
		"refreshingCatalog": "更新中...",
		"settingsSectionTitle": "Nexus Radio",
		"settingsSectionDesc": "Radio Browser 公開カタログによる内蔵インターネットラジオ（テレメトリーなし）。",
		"settingsEnabled": "RADIO ボタンを表示",
		"settingsDefaultVolume": "デフォルト音量",
		"settingsAutoRefresh": "カタログを自動更新",
		"settingsRefreshInterval": "更新間隔",
		"settingsHoursLabel": "{hours} 時間",
		"settingsRememberCountry": "前回の国を記憶",
		"settingsShowFavorites": "お気に入りを表示",
		"settingsDisableModule": "ラジオを無効化",
		"settingsEnableModule": "ラジオを有効化"
	},
	videoLoader: {
		"buttonLabel": "VIDEO",
		"buttonAria": "VideoLoaderを開く",
		"title": "VideoLoader",
		"closeAria": "閉じる",
		"settingsAria": "VideoLoader設定",
		"pauseAria": "一時停止",
		"resumeAria": "再開",
		"cancelAria": "キャンセル",
		"subtitleReady": "TikTok · Instagram · YouTube · Suno",
		"subtitleFetching": "メディア検索中...",
		"subtitleDownloading": "保存中 · {received} / {total}",
		"subtitleDownloadingUnknown": "保存中...",
		"subtitlePaused": "一時停止中",
		"subtitleCompleted": "完了 · {total}",
		"subtitleCompletedSimple": "保存しました",
		"statusReady": "準備完了",
		"statusFetching": "検索中",
		"statusDownloading": "保存中",
		"statusPaused": "停止中",
		"statusCompleted": "完了",
		"statusError": "エラー",
		"urlLabel": "URL:",
		"urlPlaceholder": "URLを貼り付け",
		"pasteAria": "貼り付け",
		"clearAria": "クリア",
		"downloadBtn": "保存",
		"showFileBtn": "フォルダを開く",
		"settingsTitle": "設定",
		"folderLabel": "保存先フォルダ",
		"folderPlaceholder": "NexusTab",
		"pickFolderAria": "保存先フォルダを選択",
		"pickFolderBtn": "選択",
		"resetFolderAria": "既定のダウンロードフォルダに戻す",
		"defaultFolderPrefix": "ダウンロード",
		"folderNotSelected": "未選択",
		"folderSelectPrompt": "保存先を指定",
		"folderPickerUnavailable": "インストール済みの拡張機能で利用できます",
		"folderPickerIframeHint": "埋め込みプレビュー内ではフォルダ選択がブロックされます。",
		"openInNewTabBtn": "新しいタブで開く",
		"saveAsLabel": "システムダイアログで選択",
		"saveAsHint": "ブラウザ設定とは独立してダウンロード時にフォルダを選択します",
		"themeLabel": "テーマ",
		"themeDark": "ダーク",
		"themeLight": "ライト",
		"pinLabel": "ボタン位置を固定",
		"pinnedState": "固定",
		"movableState": "移動可能",
		"resetPositionBtn": "位置をリセット",
		"historyTitle": "最近の保存",
		"historyEmpty": "履歴なし",
		"clearHistoryBtn": "消去",
		"removeFileAria": "ファイルを削除",
		"showItemAria": "フォルダで表示",
		"hideModuleBtn": "非表示",
		"helperOnline": "ローカル yt-dlp 接続中",
		"helperOptional": "ローカル yt-dlp ヘルパー対応",
		"errBadUrl": "有効な http/https URL を入力してください",
		"errPlaylist": "HLS/DASH プレイリストは非対応です",
		"errNoDirect": "直接ファイルが見つかりません",
		"errTimeout": "応答がタイムアウトしました",
		"errHelper": "yt-dlp で取得できませんでした",
		"errFailed": "ダウンロードが中断されました",
		"errUnavailable": "インストール済み拡張機能で利用可能です",
		"settingsSectionTitle": "VideoLoader — 動画・Suno保存",
		"settingsSectionDesc": "TikTok、Instagram、YouTube、Sunoのワンクリック保存（APIキー不要）。",
		"settingsEnabled": "VIDEOボタンを表示",
		"settingsPinned": "ボタン位置を固定",
		"settingsPinnedHint": "オフにすると自由にドラッグできます"
	}
};
// src/i18n/index.ts
var SUPPORTED_LANGUAGES = [
	{
		code: "ru",
		nativeLabel: "Русский (RU)",
		shortCode: "RU",
		intlLocale: "ru-RU"
	},
	{
		code: "en",
		nativeLabel: "English (EN)",
		shortCode: "EN",
		intlLocale: "en-US"
	},
	{
		code: "zh",
		nativeLabel: "简体中文 (ZH)",
		shortCode: "ZH",
		intlLocale: "zh-CN"
	},
	{
		code: "de",
		nativeLabel: "Deutsch (DE)",
		shortCode: "DE",
		intlLocale: "de-DE"
	},
	{
		code: "es",
		nativeLabel: "Español (ES)",
		shortCode: "ES",
		intlLocale: "es-ES"
	},
	{
		code: "fr",
		nativeLabel: "Français (FR)",
		shortCode: "FR",
		intlLocale: "fr-FR"
	},
	{
		code: "ja",
		nativeLabel: "日本語 (JA)",
		shortCode: "JA",
		intlLocale: "ja-JP"
	}
];
var SUPPORTED_CODE_SET = /* @__PURE__ */ new Set([
	"ru",
	"en",
	"zh",
	"de",
	"es",
	"fr",
	"ja"
]);
var INTL_LOCALE_BY_LANGUAGE = {
	ru: "ru-RU",
	en: "en-US",
	zh: "zh-CN",
	de: "de-DE",
	es: "es-ES",
	fr: "fr-FR",
	ja: "ja-JP"
};
function isPlainObject(val) {
	return typeof val === "object" && val !== null && !Array.isArray(val);
}
/**
* Recursively merge a dictionary onto the English baseline so missing or empty
* keys fall back seamlessly to English instead of exposing raw key paths.
*/
function mergeDictionaryWithFallback(override, fallback) {
	if (!isPlainObject(override)) return fallback;
	const out = {};
	for (const [key, fallbackValue] of Object.entries(fallback)) {
		const overrideValue = override[key];
		if (isPlainObject(fallbackValue)) out[key] = mergeDictionaryWithFallback(overrideValue, fallbackValue);
		else if (typeof overrideValue === "string" && overrideValue.length > 0) out[key] = overrideValue;
		else out[key] = fallbackValue;
	}
	return out;
}
var rawDictionaries = {
	ru: ru_default,
	en: en_default,
	zh: zh_default,
	de: de_default,
	es: es_default,
	fr: fr_default,
	ja: ja_default
};
var resolvedDictionaries = {
	en: en_default,
	ru: mergeDictionaryWithFallback(rawDictionaries.ru, en_default),
	zh: mergeDictionaryWithFallback(rawDictionaries.zh, en_default),
	de: mergeDictionaryWithFallback(rawDictionaries.de, en_default),
	es: mergeDictionaryWithFallback(rawDictionaries.es, en_default),
	fr: mergeDictionaryWithFallback(rawDictionaries.fr, en_default),
	ja: mergeDictionaryWithFallback(rawDictionaries.ja, en_default)
};
function normalizeLanguageCode(raw, fallback = "en") {
	if (typeof raw !== "string") return fallback;
	const clean = raw.trim().toLowerCase();
	if (SUPPORTED_CODE_SET.has(clean)) return clean;
	const primary = clean.split(/[-_]/)[0];
	if (SUPPORTED_CODE_SET.has(primary)) return primary;
	return fallback;
}
/**
* Auto-detect browser UI language on clean first launch:
* checks `chrome.i18n.getUILanguage()` then `navigator.language` -> maps prefix
* (`ru*`, `zh*`, `de*`, `es*`, `fr*`, `ja*`) or defaults cleanly to `'en'`.
*/
function detectBrowserLanguage(explicitLocale) {
	let rawLocale = explicitLocale;
	if (!rawLocale) {
		const g = globalThis;
		const chromeLocale = typeof g.chrome?.i18n?.getUILanguage === "function" ? g.chrome.i18n.getUILanguage() : void 0;
		const navLocale = g.navigator?.language || g.navigator?.languages?.[0] || void 0;
		rawLocale = chromeLocale || navLocale;
	}
	return normalizeLanguageCode(rawLocale, "en");
}
function getIntlLocaleForLanguage(lang) {
	return INTL_LOCALE_BY_LANGUAGE[lang] ?? "en-US";
}
function getDictionary(lang) {
	return resolvedDictionaries[lang] ?? resolvedDictionaries.en;
}
function formatText(template, params) {
	return Object.entries(params).reduce((acc, [key, val]) => acc.replace(new RegExp(`\\{${key}\\}`, "g"), String(val)), template);
}
// src/state/defaultState.ts
var DEFAULT_PRESET_MESSENGERS = {
	whatsapp: {
		id: "msg-whatsapp",
		title: "WhatsApp",
		url: "https://web.whatsapp.com/",
		enabled: true,
		iconMode: "svg",
		svgIconId: "whatsapp",
		bgMode: "solid",
		bgColor: "#25D366",
		symbolColorMode: "white",
		symbolColor: "#FFFFFF",
		isPreset: true,
		presetKey: "whatsapp"
	},
	wechat: {
		id: "msg-wechat",
		title: "WeChat",
		url: "https://web.wechat.com/",
		enabled: true,
		iconMode: "svg",
		svgIconId: "wechat",
		bgMode: "solid",
		bgColor: "#07C160",
		symbolColorMode: "white",
		symbolColor: "#FFFFFF",
		isPreset: true,
		presetKey: "wechat"
	},
	telegram: {
		id: "msg-telegram",
		title: "Telegram",
		url: "https://web.telegram.org/",
		enabled: true,
		iconMode: "svg",
		svgIconId: "telegram",
		bgMode: "solid",
		bgColor: "#2AABEE",
		symbolColorMode: "white",
		symbolColor: "#FFFFFF",
		isPreset: true,
		presetKey: "telegram"
	},
	max: {
		id: "msg-max",
		title: "MAX",
		url: "https://web.max.ru/",
		enabled: true,
		iconMode: "svg",
		svgIconId: "max",
		bgMode: "solid",
		bgColor: "#5B5BFF",
		symbolColorMode: "white",
		symbolColor: "#FFFFFF",
		isPreset: true,
		presetKey: "max"
	}
};
function getDefaultPresetMessenger(presetKey) {
	if (presetKey && presetKey in DEFAULT_PRESET_MESSENGERS) return { ...DEFAULT_PRESET_MESSENGERS[presetKey] };
	return {
		id: "msg-custom",
		title: "Messenger",
		url: "https://web.telegram.org/",
		enabled: true,
		iconMode: "svg",
		svgIconId: "chat",
		bgMode: "solid",
		bgColor: "#007AFF",
		symbolColorMode: "white",
		symbolColor: "#FFFFFF"
	};
}
function createDefaultMessengerDockConfig() {
	return {
		showDock: true,
		dockSize: "normal",
		items: [
			{ ...DEFAULT_PRESET_MESSENGERS.whatsapp },
			{ ...DEFAULT_PRESET_MESSENGERS.wechat },
			{ ...DEFAULT_PRESET_MESSENGERS.telegram },
			{ ...DEFAULT_PRESET_MESSENGERS.max }
		]
	};
}
function createDefaultRadioConfig() {
	return {
		enabled: true,
		defaultVolume: .7,
		autoRefresh: true,
		refreshIntervalHours: 96,
		rememberLastCountry: true,
		showFavorites: true,
		lastCountryCode: "",
		lastStationUuid: null,
		favorites: []
	};
}
function createDefaultVideoLoaderConfig() {
	return {
		enabled: true,
		theme: "dark",
		pinned: true,
		position: null,
		downloadFolder: "NexusTab",
		saveAs: false
	};
}
function createDefaultAppState() {
	return {
		version: 3,
		updatedAt: 0,
		settings: {
			theme: "macos-dark",
			accentColor: "theme",
			customAccentColor: "#38bdf8",
			syncWallpaperWithTheme: true,
			themeTextureIntensity: "soft",
			desktopTextColorMode: "auto",
			wallpaperType: "gradient",
			wallpaperId: "sequoia-twilight",
			solidColor: "#0f172a",
			wallpaperFit: "contain-blur",
			wallpaperPositionX: 50,
			wallpaperPositionY: 50,
			wallpaperBlur: 0,
			wallpaperDim: 15,
			tileSize: "medium",
			iconBackdropMode: "borderless",
			columns: 6,
			gridGap: 24,
			panelOpacity: .74,
			animationsEnabled: true,
			showLogo: true,
			showClock: true,
			showTileDomain: true,
			showSearchBar: true,
			defaultSearchEngine: "google",
			openInNewTab: true,
			switchToExistingTabForMessengers: true,
			switchToExistingTabForBookmarks: false,
			autoFocusSearch: false,
			showTabManagerButton: true,
			refreshIntervalMinutes: 15,
			strictOfflineMode: false,
			showDpiButton: true,
			dpiProxyProtocol: "SOCKS5",
			dpiProxyPort: 1080,
			openOnStartup: true,
			rememberOpenTabs: true,
			language: detectBrowserLanguage()
		},
		activeWorkspaceId: "ws-main",
		workspaces: [
			{
				id: "ws-main",
				name: "Главная",
				icon: "compass",
				items: [
					{
						id: "bm-google",
						type: "bookmark",
						title: "Google",
						url: "https://www.google.com",
						brandColor: "#4285F4"
					},
					{
						id: "bm-youtube",
						type: "bookmark",
						title: "YouTube",
						url: "https://www.youtube.com",
						brandColor: "#FF0000"
					},
					{
						id: "bm-github",
						type: "bookmark",
						title: "GitHub",
						url: "https://github.com",
						brandColor: "#24292F"
					},
					{
						id: "bm-telegram",
						type: "bookmark",
						title: "Telegram Web",
						url: "https://web.telegram.org",
						brandColor: "#24A1DE"
					},
					{
						id: "bm-gmail",
						type: "bookmark",
						title: "Gmail",
						url: "https://mail.google.com",
						brandColor: "#EA4335"
					},
					{
						id: "bm-notion",
						type: "bookmark",
						title: "Notion",
						url: "https://www.notion.so",
						brandColor: "#191919"
					},
					{
						id: "bm-chatgpt",
						type: "bookmark",
						title: "ChatGPT",
						url: "https://chatgpt.com",
						brandColor: "#10A37F"
					},
					{
						id: "bm-figma",
						type: "bookmark",
						title: "Figma",
						url: "https://www.figma.com",
						brandColor: "#F24E1E"
					},
					{
						id: "bm-habr",
						type: "bookmark",
						title: "Хабр",
						url: "https://habr.com",
						brandColor: "#65A3BE"
					},
					{
						id: "bm-wikipedia",
						type: "bookmark",
						title: "Википедия",
						url: "https://ru.wikipedia.org",
						brandColor: "#3366CC"
					},
					{
						id: "bm-reddit",
						type: "bookmark",
						title: "Reddit",
						url: "https://www.reddit.com",
						brandColor: "#FF4500"
					},
					{
						id: "bm-stackoverflow",
						type: "bookmark",
						title: "Stack Overflow",
						url: "https://stackoverflow.com",
						brandColor: "#F48024"
					}
				]
			},
			{
				id: "ws-work",
				name: "Работа",
				icon: "briefcase",
				items: [
					{
						id: "bm-linear",
						type: "bookmark",
						title: "Linear",
						url: "https://linear.app",
						brandColor: "#5E6AD2"
					},
					{
						id: "bm-vercel",
						type: "bookmark",
						title: "Vercel",
						url: "https://vercel.com",
						brandColor: "#000000"
					},
					{
						id: "bm-slack",
						type: "bookmark",
						title: "Slack",
						url: "https://slack.com",
						brandColor: "#4A154B"
					},
					{
						id: "bm-gcal",
						type: "bookmark",
						title: "Календарь",
						url: "https://calendar.google.com",
						brandColor: "#1A73E8"
					},
					{
						id: "folder-docs",
						type: "folder",
						title: "Документация",
						children: [
							{
								id: "bm-mdn",
								type: "bookmark",
								title: "MDN Web Docs",
								url: "https://developer.mozilla.org",
								brandColor: "#000000"
							},
							{
								id: "bm-react",
								type: "bookmark",
								title: "React Docs",
								url: "https://react.dev",
								brandColor: "#087EA4"
							},
							{
								id: "bm-tailwind",
								type: "bookmark",
								title: "Tailwind CSS",
								url: "https://tailwindcss.com",
								brandColor: "#06B6D4"
							}
						]
					}
				]
			},
			{
				id: "ws-ai",
				name: "Нейросети",
				icon: "cpu",
				items: [
					{
						id: "bm-ai-chatgpt",
						type: "bookmark",
						title: "ChatGPT",
						url: "https://chatgpt.com",
						brandColor: "#10A37F"
					},
					{
						id: "bm-claude",
						type: "bookmark",
						title: "Claude",
						url: "https://claude.ai",
						brandColor: "#D97757"
					},
					{
						id: "bm-perplexity",
						type: "bookmark",
						title: "Perplexity",
						url: "https://www.perplexity.ai",
						brandColor: "#20B8CD"
					},
					{
						id: "bm-huggingface",
						type: "bookmark",
						title: "Hugging Face",
						url: "https://huggingface.co",
						brandColor: "#FFD21E"
					},
					{
						id: "bm-midjourney",
						type: "bookmark",
						title: "Midjourney",
						url: "https://www.midjourney.com",
						brandColor: "#1E293B"
					}
				]
			},
			{
				id: "ws-media",
				name: "Медиа",
				icon: "film",
				items: [
					{
						id: "bm-media-yt",
						type: "bookmark",
						title: "YouTube",
						url: "https://www.youtube.com",
						brandColor: "#FF0000"
					},
					{
						id: "bm-spotify",
						type: "bookmark",
						title: "Spotify",
						url: "https://open.spotify.com",
						brandColor: "#1DB954"
					},
					{
						id: "bm-twitch",
						type: "bookmark",
						title: "Twitch",
						url: "https://www.twitch.tv",
						brandColor: "#9146FF"
					},
					{
						id: "bm-kinopoisk",
						type: "bookmark",
						title: "Кинопоиск",
						url: "https://www.kinopoisk.ru",
						brandColor: "#FF5500"
					}
				]
			},
			{
				id: "ws-trash",
				name: "Корзина",
				icon: "trash",
				items: []
			}
		],
		widgets: {
			enabled: {
				weather: false,
				calculator: false,
				notes: false,
				currency: false
			},
			opacity: .78,
			weather: {
				city: "Москва",
				country: "Россия",
				countryCode: "RU",
				latitude: 55.7558,
				longitude: 37.6173,
				unit: "C",
				useGeolocation: false,
				displayMode: "full",
				position: null,
				savedLocations: [
					{
						id: "loc-moscow",
						city: "Москва",
						admin1: "Москва",
						country: "Россия",
						countryCode: "RU",
						latitude: 55.7558,
						longitude: 37.6173
					},
					{
						id: "loc-spb",
						city: "Санкт-Петербург",
						admin1: "Санкт-Петербург",
						country: "Россия",
						countryCode: "RU",
						latitude: 59.9386,
						longitude: 30.3141
					},
					{
						id: "loc-london",
						city: "Лондон",
						admin1: "Англия",
						country: "Великобритания",
						countryCode: "GB",
						latitude: 51.5085,
						longitude: -.1257
					},
					{
						id: "loc-tokyo",
						city: "Токио",
						admin1: "Токио",
						country: "Япония",
						countryCode: "JP",
						latitude: 35.6895,
						longitude: 139.6917
					}
				]
			},
			notes: [{
				id: "note-welcome",
				title: "Быстрые заметки Nexus Tab",
				content: "Здесь можно хранить быстрые мысли, ссылки и списки задач. Все изменения мгновенно сохраняются локально.",
				updatedAt: Date.now()
			}],
			calculatorHistory: ["125 × 8 = 1000", "2048 ÷ 16 = 128"],
			currency: {
				baseCurrency: "USD",
				trackedSymbols: [
					"EUR",
					"RUB",
					"CNY",
					"BTC",
					"ETH"
				],
				defaultAmount: 100
			},
			positions: {}
		},
		messengerDock: createDefaultMessengerDockConfig(),
		radio: createDefaultRadioConfig(),
		videoLoader: createDefaultVideoLoaderConfig()
	};
}
// src/themes/abstractPatterns.ts
var WALLPAPER_TO_ABSTRACT_ID = {
	"sequoia-twilight": "macos-dark",
	"sequoia-day": "macos-light",
	"amoled-obsidian": "amoled-obsidian",
	"nordic-frost": "nordic-frost",
	"sonoma-dusk": "sonoma-dusk",
	"evergreen-forest": "evergreen",
	"midnight-indigo": "midnight-indigo",
	"warm-paper": "warm-paper",
	"cupertino-slate": "graphite-mono"
};
function fmt(n) {
	return Number(n.toFixed(3)).toString();
}
function encodeSvgCssUrl(svgBody) {
	const compact = svgBody.replace(/\s+/g, " ").trim();
	return `url("data:image/svg+xml,${encodeURIComponent(compact)}")`;
}
function resolveOpacityScale(intensity) {
	if (intensity === "vivid") return 1.7;
	if (intensity === "soft") return 1;
	return 0;
}
/**
* 1. Frosted Glass Arcs & Spheres (macos-light)
* Translucent overlapping geometric arcs & luminous frosted spheres over airy light mist.
*/
function buildMacosLightSvg(scale) {
	const a1 = fmt(.42 * scale);
	const a2 = fmt(.28 * scale);
	const s1 = fmt(.065 * scale);
	const s2 = fmt(.05 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="gl1" cx="28%" cy="28%" r="65%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${a1}"/>
        <stop offset="65%" stop-color="#e0f2fe" stop-opacity="${fmt(.12 * scale)}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="gl2" cx="76%" cy="68%" r="60%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${a2}"/>
        <stop offset="60%" stop-color="#c7d2fe" stop-opacity="${fmt(.11 * scale)}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <filter id="n1"><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <circle cx="320" cy="210" r="340" fill="url(#gl1)"/>
    <circle cx="1290" cy="670" r="410" fill="url(#gl2)"/>
    <g fill="none" stroke-linecap="round">
      <circle cx="320" cy="210" r="340" stroke="#ffffff" stroke-opacity="${a1}" stroke-width="1.5"/>
      <circle cx="320" cy="210" r="470" stroke="#0f172a" stroke-opacity="${s2}" stroke-width="1"/>
      <circle cx="1290" cy="670" r="410" stroke="#ffffff" stroke-opacity="${a2}" stroke-width="1.5"/>
      <circle cx="1290" cy="670" r="560" stroke="#0284c7" stroke-opacity="${s1}" stroke-width="1.1"/>
      <path d="M -80 760 A 920 920 0 0 1 1180 -90" stroke="#0f172a" stroke-opacity="${s2}" stroke-width="1.2"/>
      <path d="M 480 980 A 840 840 0 0 1 1680 180" stroke="#ffffff" stroke-opacity="${a2}" stroke-width="1.5"/>
    </g>
    <rect width="1600" height="900" filter="url(#n1)" opacity="${fmt(.024 * scale)}"/>
  </svg>`;
}
/**
* 2. Liquid Silk Waves (macos-dark)
* Deep smooth liquid cobalt & indigo ribbons with delicate luminous crests.
*/
function buildMacosDarkSvg(scale) {
	const f1 = fmt(.095 * scale);
	const f2 = fmt(.075 * scale);
	const st1 = fmt(.12 * scale);
	const st2 = fmt(.07 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sl1" x1="0%" y1="15%" x2="100%" y2="85%">
        <stop offset="0%" stop-color="#60a5fa" stop-opacity="${f1}"/>
        <stop offset="52%" stop-color="#818cf8" stop-opacity="${f2}"/>
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sl2" x1="100%" y1="10%" x2="0%" y2="90%">
        <stop offset="0%" stop-color="#818cf8" stop-opacity="${f1}"/>
        <stop offset="60%" stop-color="#3b82f6" stop-opacity="${fmt(.045 * scale)}"/>
        <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
      </linearGradient>
      <filter id="n2"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <path d="M -60 540 C 310 390, 620 670, 990 520 C 1270 405, 1460 440, 1660 350 L 1660 940 L -60 940 Z" fill="url(#sl1)"/>
    <path d="M -60 660 C 380 760, 740 500, 1140 620 C 1380 690, 1520 600, 1660 560 L 1660 940 L -60 940 Z" fill="url(#sl2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -60 540 C 310 390, 620 670, 990 520 C 1270 405, 1460 440, 1660 350" stroke="#93c5fd" stroke-opacity="${st1}" stroke-width="1.3"/>
      <path d="M -60 660 C 380 760, 740 500, 1140 620 C 1380 690, 1520 600, 1660 560" stroke="#c7d2fe" stroke-opacity="${st2}" stroke-width="1"/>
      <path d="M -60 260 C 360 150, 790 360, 1220 210 C 1420 140, 1560 170, 1660 130" stroke="#60a5fa" stroke-opacity="${st2}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n2)" opacity="${fmt(.025 * scale)}"/>
  </svg>`;
}
/**
* 3. Architectural Isometric Grid & Micro-Dots with Vignette (amoled-obsidian)
* Precision hairline isometric lattice & vertex dots masked softly into true OLED black.
*/
function buildAmoledObsidianSvg(scale) {
	const lineOp = fmt(.11 * scale);
	const dotOp = fmt(.14 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="iso" width="96" height="55.426" patternUnits="userSpaceOnUse">
        <path d="M 48 0 L 96 27.713 L 48 55.426 L 0 27.713 Z" fill="none" stroke="#94a3b8" stroke-opacity="${lineOp}" stroke-width="0.75"/>
        <circle cx="48" cy="0" r="1.1" fill="#38bdf8" fill-opacity="${dotOp}"/>
        <circle cx="0" cy="27.713" r="1.1" fill="#38bdf8" fill-opacity="${dotOp}"/>
        <circle cx="96" cy="27.713" r="1.1" fill="#38bdf8" fill-opacity="${dotOp}"/>
      </pattern>
      <radialGradient id="vig" cx="50%" cy="42%" r="58%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.06"/>
      </radialGradient>
      <mask id="vmask"><rect width="1600" height="900" fill="url(#vig)"/></mask>
    </defs>
    <rect width="1600" height="900" fill="url(#iso)" mask="url(#vmask)"/>
    <path d="M 160 720 L 800 350 L 1440 720" fill="none" stroke="#38bdf8" stroke-opacity="${fmt(.08 * scale)}" stroke-width="1"/>
  </svg>`;
}
/**
* 4. Smooth Aurora Ribbons (nordic-frost)
* Calm Nordic sky curtains drifting across the upper arctic horizon.
*/
function buildNordicFrostSvg(scale) {
	const a1 = fmt(.13 * scale);
	const a2 = fmt(.095 * scale);
	const st = fmt(.12 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="au1" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="#88c0d0" stop-opacity="${a1}"/>
        <stop offset="50%" stop-color="#8fbcbb" stop-opacity="${a2}"/>
        <stop offset="100%" stop-color="#81a1c1" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="au2" x1="80%" y1="10%" x2="10%" y2="85%">
        <stop offset="0%" stop-color="#a3be8c" stop-opacity="${fmt(.06 * scale)}"/>
        <stop offset="48%" stop-color="#88c0d0" stop-opacity="${a2}"/>
        <stop offset="100%" stop-color="#2e3440" stop-opacity="0"/>
      </linearGradient>
      <filter id="n4"><feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <path d="M -80 280 C 260 120, 560 410, 960 220 C 1220 96, 1440 190, 1680 90 L 1680 430 C 1380 510, 1140 350, 820 470 C 460 605, 190 420, -80 520 Z" fill="url(#au1)"/>
    <path d="M -80 420 C 310 560, 680 290, 1080 430 C 1330 518, 1500 390, 1680 340 L 1680 650 C 1360 730, 1080 560, 740 660 C 420 755, 160 610, -80 690 Z" fill="url(#au2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -80 280 C 260 120, 560 410, 960 220 C 1220 96, 1440 190, 1680 90" stroke="#d8dee9" stroke-opacity="${st}" stroke-width="1.2"/>
      <path d="M -80 420 C 310 560, 680 290, 1080 430 C 1330 518, 1500 390, 1680 340" stroke="#88c0d0" stroke-opacity="${st}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n4)" opacity="${fmt(.025 * scale)}"/>
  </svg>`;
}
/**
* 5. Soft Ambient Prisms (sonoma-dusk)
* Restrained diagonal light beams & warm amber-rose translucent planes.
*/
function buildSonomaDuskSvg(scale) {
	const b1 = fmt(.11 * scale);
	const b2 = fmt(.08 * scale);
	const st = fmt(.1 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="pr1" x1="100%" y1="0%" x2="20%" y2="100%">
        <stop offset="0%" stop-color="#fdba74" stop-opacity="${b1}"/>
        <stop offset="55%" stop-color="#fb923c" stop-opacity="${fmt(.04 * scale)}"/>
        <stop offset="100%" stop-color="#2a1829" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="pr2" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#f43f5e" stop-opacity="${b2}"/>
        <stop offset="65%" stop-color="#fb923c" stop-opacity="${fmt(.035 * scale)}"/>
        <stop offset="100%" stop-color="#1c1326" stop-opacity="0"/>
      </linearGradient>
      <filter id="n5"><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <polygon points="940,-40 1640,-40 1080,940 380,940" fill="url(#pr1)"/>
    <polygon points="-40,180 620,-40 1180,940 -40,940" fill="url(#pr2)"/>
    <g fill="none">
      <line x1="940" y1="-40" x2="380" y2="940" stroke="#fed7aa" stroke-opacity="${st}" stroke-width="1.2"/>
      <line x1="1260" y1="-40" x2="720" y2="940" stroke="#fda4af" stroke-opacity="${fmt(.075 * scale)}" stroke-width="1"/>
      <line x1="620" y1="-40" x2="1180" y2="940" stroke="#fdba74" stroke-opacity="${fmt(.065 * scale)}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n5)" opacity="${fmt(.028 * scale)}"/>
  </svg>`;
}
/**
* 6. Topographic Isolines (evergreen)
* Calm botanical contour ridges in muted emerald strokes & subtle mist grain.
*/
function buildEvergreenSvg(scale) {
	const s1 = fmt(.13 * scale);
	const s2 = fmt(.095 * scale);
	const s3 = fmt(.065 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <filter id="n6"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <g fill="none" stroke-linecap="round">
      <path d="M -100 180 C 120 120, 290 260, 480 180 C 660 105, 780 -20, 960 -50" stroke="#6ee7b7" stroke-opacity="${s1}" stroke-width="1.3"/>
      <path d="M -100 250 C 150 185, 320 335, 530 245 C 720 165, 860 35, 1080 -40" stroke="#34d399" stroke-opacity="${s2}" stroke-width="1.2"/>
      <path d="M -100 325 C 190 260, 360 415, 595 315 C 795 230, 955 95, 1210 -30" stroke="#a7f3d0" stroke-opacity="${s3}" stroke-width="1"/>
      <path d="M -100 410 C 230 345, 415 505, 670 390 C 885 295, 1055 160, 1340 -20" stroke="#34d399" stroke-opacity="${s3}" stroke-width="1"/>
      <path d="M 620 960 C 780 780, 960 820, 1140 660 C 1300 520, 1460 560, 1680 420" stroke="#6ee7b7" stroke-opacity="${s1}" stroke-width="1.3"/>
      <path d="M 740 960 C 890 805, 1060 845, 1225 700 C 1375 568, 1510 610, 1680 490" stroke="#34d399" stroke-opacity="${s2}" stroke-width="1.2"/>
      <path d="M 870 960 C 1005 830, 1160 870, 1310 745 C 1445 632, 1560 665, 1680 565" stroke="#a7f3d0" stroke-opacity="${s3}" stroke-width="1"/>
      <ellipse cx="260" cy="680" rx="220" ry="125" transform="rotate(-14 260 680)" stroke="#34d399" stroke-opacity="${s3}" stroke-width="1"/>
      <ellipse cx="260" cy="680" rx="155" ry="82" transform="rotate(-14 260 680)" stroke="#6ee7b7" stroke-opacity="${s2}" stroke-width="1.1"/>
      <ellipse cx="260" cy="680" rx="90" ry="44" transform="rotate(-14 260 680)" stroke="#a7f3d0" stroke-opacity="${s1}" stroke-width="1.2"/>
    </g>
    <rect width="1600" height="900" filter="url(#n6)" opacity="${fmt(.025 * scale)}"/>
  </svg>`;
}
/**
* 7. Subtle Orbital Geometry & Nodes (midnight-indigo)
* Celestial concentric ellipses & delicate anchor coordinate nodes.
*/
function buildMidnightIndigoSvg(scale) {
	const s1 = fmt(.13 * scale);
	const s2 = fmt(.085 * scale);
	const d1 = fmt(.24 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <filter id="n7"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <g fill="none">
      <circle cx="1160" cy="360" r="210" stroke="#a5b4fc" stroke-opacity="${s1}" stroke-width="1.1"/>
      <circle cx="1160" cy="360" r="350" stroke="#818cf8" stroke-opacity="${s2}" stroke-width="1" stroke-dasharray="5 9"/>
      <circle cx="1160" cy="360" r="510" stroke="#6366f1" stroke-opacity="${s2}" stroke-width="1"/>
      <ellipse cx="820" cy="460" rx="680" ry="260" transform="rotate(-18 820 460)" stroke="#a5b4fc" stroke-opacity="${s2}" stroke-width="1.1"/>
      <ellipse cx="760" cy="490" rx="520" ry="185" transform="rotate(11 760 490)" stroke="#38bdf8" stroke-opacity="${fmt(.075 * scale)}" stroke-width="1"/>
    </g>
    <g fill="#c7d2fe">
      <circle cx="950" cy="360" r="3" fill-opacity="${d1}"/>
      <circle cx="1370" cy="360" r="2.2" fill-opacity="${d1}"/>
      <circle cx="1012" cy="185" r="2.5" fill-opacity="${d1}"/>
      <circle cx="315" cy="595" r="3.2" fill="#38bdf8" fill-opacity="${d1}"/>
      <circle cx="1160" cy="360" r="4" fill="#818cf8" fill-opacity="${fmt(.18 * scale)}"/>
    </g>
    <rect width="1600" height="900" filter="url(#n7)" opacity="${fmt(.025 * scale)}"/>
  </svg>`;
}
/**
* 8. Minimalist Layered Dunes (warm-paper)
* Warm desert horizon contours with subtle terracotta/sand paper texture.
*/
function buildWarmPaperSvg(scale) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="dn1" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#c85a32" stop-opacity="${fmt(.07 * scale)}"/>
        <stop offset="100%" stop-color="#e6d7c3" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="dn2" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#b45309" stop-opacity="${fmt(.095 * scale)}"/>
        <stop offset="100%" stop-color="#efe6d5" stop-opacity="0"/>
      </linearGradient>
      <filter id="n8"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <path d="M -40 530 Q 340 440, 760 515 T 1640 470 L 1640 940 L -40 940 Z" fill="url(#dn1)"/>
    <path d="M -40 650 Q 430 570, 880 655 T 1640 615 L 1640 940 L -40 940 Z" fill="url(#dn2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -40 530 Q 340 440, 760 515 T 1640 470" stroke="#9a3412" stroke-opacity="${fmt(.13 * scale)}" stroke-width="1.3"/>
      <path d="M -40 650 Q 430 570, 880 655 T 1640 615" stroke="#78350f" stroke-opacity="${fmt(.085 * scale)}" stroke-width="1.1"/>
      <path d="M -40 770 Q 490 715, 980 780 T 1640 750" stroke="#fffcf5" stroke-opacity="${fmt(.32 * scale)}" stroke-width="1.5"/>
    </g>
    <rect width="1600" height="900" filter="url(#n8)" opacity="${fmt(.032 * scale)}"/>
  </svg>`;
}
/**
* 9. Brushed Anodized Metal / Graphite (graphite-mono)
* Fine horizontal anodized micro-grooves with a soft diagonal metallic specular sheen.
*/
function buildGraphiteMonoSvg(scale) {
	const grooveOp = fmt(.065 * scale);
	const sheenOp = fmt(.085 * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="br" width="160" height="8" patternUnits="userSpaceOnUse">
        <line x1="0" y1="2" x2="160" y2="2" stroke="#ffffff" stroke-opacity="${grooveOp}" stroke-width="0.6"/>
        <line x1="0" y1="6" x2="160" y2="6" stroke="#000000" stroke-opacity="${fmt(.11 * scale)}" stroke-width="0.6"/>
      </pattern>
      <linearGradient id="sh" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="46%" stop-color="#ffffff" stop-opacity="${sheenOp}"/>
        <stop offset="56%" stop-color="#e4e4e7" stop-opacity="${fmt(.04 * scale)}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <filter id="n9"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.15" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <rect width="1600" height="900" fill="url(#br)"/>
    <rect width="1600" height="900" fill="url(#sh)"/>
    <line x1="-100" y1="740" x2="1700" y2="140" stroke="#ffffff" stroke-opacity="${fmt(.06 * scale)}" stroke-width="1"/>
    <rect width="1600" height="900" filter="url(#n9)" opacity="${fmt(.032 * scale)}"/>
  </svg>`;
}
/**
* 10. Diffused Mist & Watercolor Abstraction (auto)
* Soft diffused atmospheric clouds & delicate contours tuned to light or dark system contrast.
*/
function buildAutoMistSvg(scale, contrast) {
	const c1 = contrast === "light" ? "#38bdf8" : "#60a5fa";
	const c2 = contrast === "light" ? "#818cf8" : "#a78bfa";
	const line = contrast === "light" ? "#0f172a" : "#e2e8f0";
	const op1 = fmt((contrast === "light" ? .12 : .11) * scale);
	const op2 = fmt((contrast === "light" ? .1 : .09) * scale);
	const lineOp = fmt((contrast === "light" ? .06 : .08) * scale);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="ms1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c1}" stop-opacity="${op1}"/>
        <stop offset="62%" stop-color="${c1}" stop-opacity="${fmt(.035 * scale)}"/>
        <stop offset="100%" stop-color="${c1}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="ms2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c2}" stop-opacity="${op2}"/>
        <stop offset="65%" stop-color="${c2}" stop-opacity="${fmt(.03 * scale)}"/>
        <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
      </radialGradient>
      <filter id="n10"><feTurbulence type="fractalNoise" baseFrequency="0.74" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <ellipse cx="420" cy="310" rx="520" ry="340" fill="url(#ms1)"/>
    <ellipse cx="1180" cy="590" rx="540" ry="360" fill="url(#ms2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -80 610 C 310 490, 690 710, 1080 540 C 1320 435, 1490 480, 1680 410" stroke="${line}" stroke-opacity="${lineOp}" stroke-width="1.2"/>
      <path d="M -80 260 C 280 350, 620 180, 1020 290 C 1280 360, 1480 260, 1680 210" stroke="${line}" stroke-opacity="${fmt((contrast === "light" ? .045 : .06) * scale)}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n10)" opacity="${fmt(.028 * scale)}"/>
  </svg>`;
}
/**
* Resolve which abstract vector motif corresponds to a theme ID or wallpaper preset ID.
*/
function resolveAbstractThemeId(params) {
	if (params.syncWallpaperWithTheme) return params.themeId;
	return WALLPAPER_TO_ABSTRACT_ID[params.wallpaperId] ?? params.themeId;
}
/**
* Generate the CSS `url("data:image/svg+xml,...")` layer for any of the 10 themes
* at `'soft'` or `'vivid'` intensity, or `null` when intensity is `'off'`.
*/
function buildAbstractPatternCssLayer(params) {
	const scale = resolveOpacityScale(params.intensity);
	if (scale <= 0) return null;
	let svg;
	switch (params.abstractId) {
		case "macos-light":
			svg = buildMacosLightSvg(scale);
			break;
		case "macos-dark":
			svg = buildMacosDarkSvg(scale);
			break;
		case "amoled-obsidian":
			svg = buildAmoledObsidianSvg(scale);
			break;
		case "nordic-frost":
			svg = buildNordicFrostSvg(scale);
			break;
		case "sonoma-dusk":
			svg = buildSonomaDuskSvg(scale);
			break;
		case "evergreen":
			svg = buildEvergreenSvg(scale);
			break;
		case "midnight-indigo":
			svg = buildMidnightIndigoSvg(scale);
			break;
		case "warm-paper":
			svg = buildWarmPaperSvg(scale);
			break;
		case "graphite-mono":
			svg = buildGraphiteMonoSvg(scale);
			break;
		default: svg = buildAutoMistSvg(scale, params.contrast);
	}
	return encodeSvgCssUrl(svg);
}
/**
* Compose full `backgroundImage` string layering the SVG texture above the base gradient
* (or pure gradient when texture is `'off'`).
*/
function composeWallpaperBackgroundImage(params) {
	const svgLayer = buildAbstractPatternCssLayer({
		abstractId: params.abstractId,
		contrast: params.contrast,
		intensity: params.intensity
	});
	if (!svgLayer) return params.baseGradient;
	return `${svgLayer}, ${params.baseGradient}`;
}
// src/themes/themes.ts
/**
* Typed macOS Theme Registry & Accent / Contrast Token Engine for Nexus Tab.
* Supports 10 curated themes (including real-time System Auto), macOS System Settings
* accent color presets + custom color picker, and complete surface/text/border/widget tokens.
*/
var THEME_IDS = [
	"auto",
	"macos-light",
	"macos-dark",
	"amoled-obsidian",
	"nordic-frost",
	"sonoma-dusk",
	"evergreen",
	"midnight-indigo",
	"warm-paper",
	"graphite-mono"
];
var ACCENT_PRESET_IDS = [
	"theme",
	"blue",
	"purple",
	"pink",
	"red",
	"orange",
	"amber",
	"green",
	"graphite",
	"custom"
];
var DESKTOP_TEXT_COLOR_MODES = [
	"auto",
	"light",
	"dark"
];
var ACCENT_PRESETS = [
	{
		id: "blue",
		color: "#007aff",
		hoverColor: "#0062cc",
		softColor: "rgba(0, 122, 255, 0.18)",
		contrastText: "#ffffff"
	},
	{
		id: "purple",
		color: "#8b5cf6",
		hoverColor: "#7c3aed",
		softColor: "rgba(139, 92, 246, 0.18)",
		contrastText: "#ffffff"
	},
	{
		id: "pink",
		color: "#ec4899",
		hoverColor: "#db2777",
		softColor: "rgba(236, 72, 153, 0.18)",
		contrastText: "#ffffff"
	},
	{
		id: "red",
		color: "#ef4444",
		hoverColor: "#dc2626",
		softColor: "rgba(239, 68, 68, 0.18)",
		contrastText: "#ffffff"
	},
	{
		id: "orange",
		color: "#f97316",
		hoverColor: "#ea580c",
		softColor: "rgba(249, 115, 22, 0.18)",
		contrastText: "#ffffff"
	},
	{
		id: "amber",
		color: "#f59e0b",
		hoverColor: "#d97706",
		softColor: "rgba(245, 158, 11, 0.18)",
		contrastText: "#18181b"
	},
	{
		id: "green",
		color: "#10b981",
		hoverColor: "#059669",
		softColor: "rgba(16, 185, 129, 0.18)",
		contrastText: "#ffffff"
	},
	{
		id: "graphite",
		color: "#64748b",
		hoverColor: "#475569",
		softColor: "rgba(100, 116, 139, 0.20)",
		contrastText: "#ffffff"
	}
];
var THEMES = {
	"macos-light": {
		id: "macos-light",
		contrast: "light",
		defaultWallpaperId: "sequoia-day",
		wallpaperGradient: "radial-gradient(circle at 18% 18%, #bae6fd 0%, transparent 48%), radial-gradient(circle at 82% 22%, #c7d2fe 0%, transparent 52%), radial-gradient(circle at 50% 85%, #fde68a 0%, transparent 58%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 48%, #ede9fe 100%)",
		previewGradient: "linear-gradient(135deg, #e0f2fe 0%, #bae6fd 50%, #e0e7ff 100%)",
		previewGlassBg: "rgba(255, 255, 255, 0.78)",
		previewGlassBorder: "rgba(255, 255, 255, 0.85)",
		previewTileBg: "rgba(15, 23, 42, 0.18)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 18% 18%, #bae6fd 0%, transparent 48%), radial-gradient(circle at 82% 22%, #c7d2fe 0%, transparent 52%), radial-gradient(circle at 50% 85%, #fde68a 0%, transparent 58%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 48%, #ede9fe 100%)",
			surfaceModal: "rgba(248, 251, 255, 0.92)",
			surfaceSidebar: "rgba(235, 243, 252, 0.84)",
			surfaceCard: "rgba(255, 255, 255, 0.82)",
			surfaceInput: "rgba(226, 236, 248, 0.78)",
			surfaceHover: "rgba(15, 23, 42, 0.06)",
			surfaceActive: "rgba(15, 23, 42, 0.11)",
			textPrimary: "#0f172a",
			textSecondary: "#334155",
			textMuted: "#64748b",
			borderSubtle: "rgba(15, 23, 42, 0.09)",
			borderStrong: "rgba(15, 23, 42, 0.16)",
			glassRgb: "255, 255, 255",
			glassBgElevated: "rgba(248, 251, 255, 0.94)",
			glassBorder: "rgba(15, 23, 42, 0.14)",
			glassBorderSubtle: "rgba(15, 23, 42, 0.09)",
			glassText: "#0f172a",
			glassTextMuted: "#475569",
			tileBg: "rgba(255, 255, 255, 0.88)",
			tileBorder: "rgba(255, 255, 255, 0.80)",
			tileShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.06)",
			panelShadow: "0 24px 48px -12px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.65) inset",
			accent: "#007aff",
			accentHover: "#0062cc",
			accentSoft: "rgba(0, 122, 255, 0.15)",
			accentContrast: "#ffffff",
			accentText: "#ffffff",
			desktopText: "#0f172a",
			desktopTextMuted: "#334155",
			desktopTextShadow: "0 1px 10px rgba(255, 255, 255, 0.85), 0 1px 2px rgba(255, 255, 255, 0.95)",
			desktopControlBg: "rgba(15, 23, 42, 0.10)",
			desktopControlHoverBg: "rgba(15, 23, 42, 0.18)",
			calcBtnBg: "rgba(241, 245, 249, 0.94)",
			calcBtnFnBg: "rgba(226, 232, 240, 0.95)",
			calcBtnOpBg: "#007aff",
			scrollbarThumb: "rgba(100, 116, 139, 0.35)"
		}
	},
	"macos-dark": {
		id: "macos-dark",
		contrast: "dark",
		defaultWallpaperId: "sequoia-twilight",
		wallpaperGradient: "radial-gradient(circle at 18% 20%, #3b82f6 0%, transparent 45%), radial-gradient(circle at 82% 24%, #6366f1 0%, transparent 50%), radial-gradient(circle at 50% 80%, #0f172a 0%, #020617 100%), linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #090d16 100%)",
		previewGradient: "linear-gradient(135deg, #3b82f6 0%, #4338ca 50%, #0f172a 100%)",
		previewGlassBg: "rgba(24, 26, 34, 0.72)",
		previewGlassBorder: "rgba(255, 255, 255, 0.24)",
		previewTileBg: "rgba(255, 255, 255, 0.25)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 18% 20%, #3b82f6 0%, transparent 45%), radial-gradient(circle at 82% 24%, #6366f1 0%, transparent 50%), radial-gradient(circle at 50% 80%, #0f172a 0%, #020617 100%), linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #090d16 100%)",
			surfaceModal: "rgba(26, 29, 40, 0.92)",
			surfaceSidebar: "rgba(18, 21, 30, 0.86)",
			surfaceCard: "rgba(34, 38, 52, 0.78)",
			surfaceInput: "rgba(15, 18, 26, 0.74)",
			surfaceHover: "rgba(255, 255, 255, 0.08)",
			surfaceActive: "rgba(255, 255, 255, 0.14)",
			textPrimary: "#f8fafc",
			textSecondary: "#cbd5e1",
			textMuted: "#94a3b8",
			borderSubtle: "rgba(255, 255, 255, 0.10)",
			borderStrong: "rgba(255, 255, 255, 0.18)",
			glassRgb: "24, 26, 34",
			glassBgElevated: "rgba(28, 31, 42, 0.94)",
			glassBorder: "rgba(255, 255, 255, 0.16)",
			glassBorderSubtle: "rgba(255, 255, 255, 0.10)",
			glassText: "#f8fafc",
			glassTextMuted: "#94a3b8",
			tileBg: "rgba(30, 34, 46, 0.78)",
			tileBorder: "rgba(255, 255, 255, 0.18)",
			tileShadow: "0 12px 28px -6px rgba(0, 0, 0, 0.45), 0 4px 12px -2px rgba(0, 0, 0, 0.3)",
			panelShadow: "0 28px 60px -12px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.14) inset",
			accent: "#0a84ff",
			accentHover: "#409cff",
			accentSoft: "rgba(10, 132, 255, 0.22)",
			accentContrast: "#ffffff",
			accentText: "#ffffff",
			desktopText: "#ffffff",
			desktopTextMuted: "rgba(248, 250, 252, 0.85)",
			desktopTextShadow: "0 2px 10px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.6)",
			desktopControlBg: "rgba(255, 255, 255, 0.15)",
			desktopControlHoverBg: "rgba(255, 255, 255, 0.25)",
			calcBtnBg: "rgba(45, 51, 69, 0.88)",
			calcBtnFnBg: "rgba(62, 70, 92, 0.90)",
			calcBtnOpBg: "#0a84ff",
			scrollbarThumb: "rgba(148, 163, 184, 0.35)"
		}
	},
	"amoled-obsidian": {
		id: "amoled-obsidian",
		contrast: "dark",
		defaultWallpaperId: "amoled-obsidian",
		wallpaperGradient: "radial-gradient(circle at 50% 15%, rgba(56, 189, 248, 0.10) 0%, transparent 52%), radial-gradient(circle at 80% 80%, rgba(148, 163, 184, 0.06) 0%, transparent 50%), linear-gradient(180deg, #000000 0%, #030407 60%, #000000 100%)",
		previewGradient: "linear-gradient(135deg, #000000 0%, #090d14 60%, #1e293b 100%)",
		previewGlassBg: "rgba(10, 12, 16, 0.86)",
		previewGlassBorder: "rgba(255, 255, 255, 0.18)",
		previewTileBg: "rgba(255, 255, 255, 0.22)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 50% 15%, rgba(56, 189, 248, 0.10) 0%, transparent 52%), radial-gradient(circle at 80% 80%, rgba(148, 163, 184, 0.06) 0%, transparent 50%), linear-gradient(180deg, #000000 0%, #030407 60%, #000000 100%)",
			surfaceModal: "rgba(6, 8, 12, 0.96)",
			surfaceSidebar: "rgba(2, 3, 5, 0.96)",
			surfaceCard: "rgba(13, 16, 23, 0.92)",
			surfaceInput: "rgba(4, 6, 9, 0.94)",
			surfaceHover: "rgba(56, 189, 248, 0.10)",
			surfaceActive: "rgba(56, 189, 248, 0.16)",
			textPrimary: "#f8fafc",
			textSecondary: "#cbd5e1",
			textMuted: "#64748b",
			borderSubtle: "rgba(255, 255, 255, 0.08)",
			borderStrong: "rgba(56, 189, 248, 0.24)",
			glassRgb: "6, 7, 10",
			glassBgElevated: "rgba(8, 10, 14, 0.97)",
			glassBorder: "rgba(255, 255, 255, 0.13)",
			glassBorderSubtle: "rgba(255, 255, 255, 0.08)",
			glassText: "#f8fafc",
			glassTextMuted: "#94a3b8",
			tileBg: "rgba(11, 14, 20, 0.92)",
			tileBorder: "rgba(255, 255, 255, 0.14)",
			tileShadow: "0 14px 32px -6px rgba(0, 0, 0, 0.85), 0 4px 12px -2px rgba(0, 0, 0, 0.65)",
			panelShadow: "0 30px 64px -12px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.12) inset",
			accent: "#38bdf8",
			accentHover: "#7dd3fc",
			accentSoft: "rgba(56, 189, 248, 0.20)",
			accentContrast: "#030712",
			accentText: "#030712",
			desktopText: "#ffffff",
			desktopTextMuted: "rgba(226, 232, 240, 0.84)",
			desktopTextShadow: "0 2px 10px rgba(0, 0, 0, 0.75), 0 1px 2px rgba(0, 0, 0, 0.9)",
			desktopControlBg: "rgba(255, 255, 255, 0.12)",
			desktopControlHoverBg: "rgba(255, 255, 255, 0.22)",
			calcBtnBg: "rgba(18, 22, 31, 0.95)",
			calcBtnFnBg: "rgba(28, 35, 49, 0.95)",
			calcBtnOpBg: "#38bdf8",
			scrollbarThumb: "rgba(56, 189, 248, 0.32)"
		}
	},
	"nordic-frost": {
		id: "nordic-frost",
		contrast: "dark",
		defaultWallpaperId: "nordic-frost",
		wallpaperGradient: "radial-gradient(circle at 22% 20%, rgba(136, 192, 208, 0.28) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(129, 161, 193, 0.24) 0%, transparent 52%), linear-gradient(140deg, #2e3440 0%, #3b4252 52%, #242933 100%)",
		previewGradient: "linear-gradient(135deg, #2e3440 0%, #434c5e 52%, #88c0d0 100%)",
		previewGlassBg: "rgba(46, 52, 64, 0.76)",
		previewGlassBorder: "rgba(216, 222, 233, 0.28)",
		previewTileBg: "rgba(236, 239, 244, 0.25)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 22% 20%, rgba(136, 192, 208, 0.28) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(129, 161, 193, 0.24) 0%, transparent 52%), linear-gradient(140deg, #2e3440 0%, #3b4252 52%, #242933 100%)",
			surfaceModal: "rgba(46, 52, 64, 0.94)",
			surfaceSidebar: "rgba(38, 43, 54, 0.92)",
			surfaceCard: "rgba(59, 66, 82, 0.85)",
			surfaceInput: "rgba(35, 40, 50, 0.86)",
			surfaceHover: "rgba(136, 192, 208, 0.14)",
			surfaceActive: "rgba(136, 192, 208, 0.22)",
			textPrimary: "#eceff4",
			textSecondary: "#d8dee9",
			textMuted: "#9aa5b8",
			borderSubtle: "rgba(216, 222, 233, 0.13)",
			borderStrong: "rgba(136, 192, 208, 0.32)",
			glassRgb: "46, 52, 64",
			glassBgElevated: "rgba(53, 60, 74, 0.95)",
			glassBorder: "rgba(216, 222, 233, 0.20)",
			glassBorderSubtle: "rgba(216, 222, 233, 0.12)",
			glassText: "#eceff4",
			glassTextMuted: "#d8dee9",
			tileBg: "rgba(59, 66, 82, 0.84)",
			tileBorder: "rgba(136, 192, 208, 0.28)",
			tileShadow: "0 12px 28px -6px rgba(15, 18, 24, 0.5), 0 4px 12px -2px rgba(15, 18, 24, 0.32)",
			panelShadow: "0 28px 56px -12px rgba(15, 18, 24, 0.65), 0 0 0 1px rgba(236, 239, 244, 0.16) inset",
			accent: "#88c0d0",
			accentHover: "#8fbcbb",
			accentSoft: "rgba(136, 192, 208, 0.22)",
			accentContrast: "#1d212a",
			accentText: "#1d212a",
			desktopText: "#eceff4",
			desktopTextMuted: "rgba(216, 222, 233, 0.88)",
			desktopTextShadow: "0 2px 10px rgba(15, 18, 24, 0.55), 0 1px 2px rgba(15, 18, 24, 0.7)",
			desktopControlBg: "rgba(236, 239, 244, 0.14)",
			desktopControlHoverBg: "rgba(236, 239, 244, 0.24)",
			calcBtnBg: "rgba(67, 76, 94, 0.90)",
			calcBtnFnBg: "rgba(76, 86, 106, 0.92)",
			calcBtnOpBg: "#88c0d0",
			scrollbarThumb: "rgba(136, 192, 208, 0.36)"
		}
	},
	"sonoma-dusk": {
		id: "sonoma-dusk",
		contrast: "dark",
		defaultWallpaperId: "sonoma-dusk",
		wallpaperGradient: "radial-gradient(circle at 20% 24%, rgba(251, 146, 60, 0.35) 0%, transparent 48%), radial-gradient(circle at 80% 30%, rgba(244, 63, 94, 0.28) 0%, transparent 50%), linear-gradient(145deg, #2a1829 0%, #3b1d38 48%, #1c1326 100%)",
		previewGradient: "linear-gradient(135deg, #3b1d38 0%, #9d174d 50%, #fb923c 100%)",
		previewGlassBg: "rgba(48, 30, 50, 0.76)",
		previewGlassBorder: "rgba(253, 186, 116, 0.30)",
		previewTileBg: "rgba(255, 247, 237, 0.26)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 20% 24%, rgba(251, 146, 60, 0.35) 0%, transparent 48%), radial-gradient(circle at 80% 30%, rgba(244, 63, 94, 0.28) 0%, transparent 50%), linear-gradient(145deg, #2a1829 0%, #3b1d38 48%, #1c1326 100%)",
			surfaceModal: "rgba(46, 24, 45, 0.93)",
			surfaceSidebar: "rgba(34, 17, 35, 0.91)",
			surfaceCard: "rgba(61, 33, 59, 0.84)",
			surfaceInput: "rgba(29, 14, 30, 0.85)",
			surfaceHover: "rgba(251, 146, 60, 0.14)",
			surfaceActive: "rgba(251, 146, 60, 0.22)",
			textPrimary: "#fff1f2",
			textSecondary: "#fbcfe8",
			textMuted: "#d8a4c0",
			borderSubtle: "rgba(253, 186, 116, 0.14)",
			borderStrong: "rgba(251, 146, 60, 0.32)",
			glassRgb: "42, 24, 41",
			glassBgElevated: "rgba(50, 27, 49, 0.95)",
			glassBorder: "rgba(253, 186, 116, 0.22)",
			glassBorderSubtle: "rgba(253, 186, 116, 0.13)",
			glassText: "#fdf2f8",
			glassTextMuted: "#e2c2d3",
			tileBg: "rgba(54, 30, 54, 0.82)",
			tileBorder: "rgba(251, 146, 60, 0.26)",
			tileShadow: "0 12px 28px -6px rgba(15, 6, 16, 0.55), 0 4px 12px -2px rgba(15, 6, 16, 0.38)",
			panelShadow: "0 28px 60px -12px rgba(12, 5, 14, 0.72), 0 0 0 1px rgba(253, 186, 116, 0.18) inset",
			accent: "#f97316",
			accentHover: "#fb923c",
			accentSoft: "rgba(249, 115, 22, 0.22)",
			accentContrast: "#ffffff",
			accentText: "#ffffff",
			desktopText: "#fff7ed",
			desktopTextMuted: "rgba(254, 215, 170, 0.88)",
			desktopTextShadow: "0 2px 10px rgba(0, 0, 0, 0.5), 0 1px 2px rgba(0, 0, 0, 0.65)",
			desktopControlBg: "rgba(255, 247, 237, 0.15)",
			desktopControlHoverBg: "rgba(255, 247, 237, 0.25)",
			calcBtnBg: "rgba(72, 39, 68, 0.88)",
			calcBtnFnBg: "rgba(92, 48, 82, 0.90)",
			calcBtnOpBg: "#f97316",
			scrollbarThumb: "rgba(251, 146, 60, 0.38)"
		}
	},
	evergreen: {
		id: "evergreen",
		contrast: "dark",
		defaultWallpaperId: "evergreen-forest",
		wallpaperGradient: "radial-gradient(circle at 22% 22%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(52, 211, 153, 0.14) 0%, transparent 50%), linear-gradient(145deg, #111c18 0%, #1a2b24 52%, #0c1411 100%)",
		previewGradient: "linear-gradient(135deg, #111c18 0%, #1f352c 55%, #10b981 100%)",
		previewGlassBg: "rgba(22, 33, 28, 0.78)",
		previewGlassBorder: "rgba(167, 243, 208, 0.26)",
		previewTileBg: "rgba(236, 253, 245, 0.24)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 22% 22%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(52, 211, 153, 0.14) 0%, transparent 50%), linear-gradient(145deg, #111c18 0%, #1a2b24 52%, #0c1411 100%)",
			surfaceModal: "rgba(18, 30, 25, 0.94)",
			surfaceSidebar: "rgba(13, 22, 18, 0.92)",
			surfaceCard: "rgba(26, 43, 36, 0.85)",
			surfaceInput: "rgba(11, 19, 16, 0.86)",
			surfaceHover: "rgba(16, 185, 129, 0.13)",
			surfaceActive: "rgba(16, 185, 129, 0.22)",
			textPrimary: "#ecfdf5",
			textSecondary: "#a7f3d0",
			textMuted: "#6ee7b7",
			borderSubtle: "rgba(167, 243, 208, 0.12)",
			borderStrong: "rgba(16, 185, 129, 0.30)",
			glassRgb: "20, 33, 28",
			glassBgElevated: "rgba(24, 39, 33, 0.95)",
			glassBorder: "rgba(167, 243, 208, 0.19)",
			glassBorderSubtle: "rgba(167, 243, 208, 0.11)",
			glassText: "#ecfdf5",
			glassTextMuted: "#a7cbbd",
			tileBg: "rgba(26, 43, 36, 0.83)",
			tileBorder: "rgba(110, 231, 183, 0.24)",
			tileShadow: "0 12px 28px -6px rgba(4, 12, 9, 0.55), 0 4px 12px -2px rgba(4, 12, 9, 0.35)",
			panelShadow: "0 28px 60px -12px rgba(4, 12, 9, 0.72), 0 0 0 1px rgba(167, 243, 208, 0.15) inset",
			accent: "#10b981",
			accentHover: "#34d399",
			accentSoft: "rgba(16, 185, 129, 0.22)",
			accentContrast: "#042f1e",
			accentText: "#042f1e",
			desktopText: "#ecfdf5",
			desktopTextMuted: "rgba(209, 250, 229, 0.85)",
			desktopTextShadow: "0 2px 10px rgba(0, 0, 0, 0.52), 0 1px 2px rgba(0, 0, 0, 0.68)",
			desktopControlBg: "rgba(236, 253, 245, 0.14)",
			desktopControlHoverBg: "rgba(236, 253, 245, 0.24)",
			calcBtnBg: "rgba(32, 53, 44, 0.90)",
			calcBtnFnBg: "rgba(42, 69, 57, 0.92)",
			calcBtnOpBg: "#10b981",
			scrollbarThumb: "rgba(16, 185, 129, 0.35)"
		}
	},
	"midnight-indigo": {
		id: "midnight-indigo",
		contrast: "dark",
		defaultWallpaperId: "midnight-indigo",
		wallpaperGradient: "radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.26) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.18) 0%, transparent 50%), linear-gradient(140deg, #0d1026 0%, #171b3a 52%, #080a18 100%)",
		previewGradient: "linear-gradient(135deg, #0d1026 0%, #1e1b4b 55%, #6366f1 100%)",
		previewGlassBg: "rgba(20, 23, 46, 0.78)",
		previewGlassBorder: "rgba(165, 180, 252, 0.26)",
		previewTileBg: "rgba(238, 242, 255, 0.25)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.26) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.18) 0%, transparent 50%), linear-gradient(140deg, #0d1026 0%, #171b3a 52%, #080a18 100%)",
			surfaceModal: "rgba(19, 22, 48, 0.94)",
			surfaceSidebar: "rgba(13, 15, 35, 0.92)",
			surfaceCard: "rgba(28, 32, 66, 0.85)",
			surfaceInput: "rgba(12, 14, 32, 0.88)",
			surfaceHover: "rgba(99, 102, 241, 0.14)",
			surfaceActive: "rgba(99, 102, 241, 0.24)",
			textPrimary: "#eef2ff",
			textSecondary: "#c7d2fe",
			textMuted: "#818cf8",
			borderSubtle: "rgba(165, 180, 252, 0.13)",
			borderStrong: "rgba(129, 140, 248, 0.30)",
			glassRgb: "20, 23, 48",
			glassBgElevated: "rgba(24, 28, 56, 0.95)",
			glassBorder: "rgba(165, 180, 252, 0.20)",
			glassBorderSubtle: "rgba(165, 180, 252, 0.11)",
			glassText: "#eef2ff",
			glassTextMuted: "#a5b4fc",
			tileBg: "rgba(27, 31, 62, 0.83)",
			tileBorder: "rgba(129, 140, 248, 0.25)",
			tileShadow: "0 12px 28px -6px rgba(5, 6, 18, 0.58), 0 4px 12px -2px rgba(5, 6, 18, 0.38)",
			panelShadow: "0 28px 60px -12px rgba(5, 6, 18, 0.75), 0 0 0 1px rgba(165, 180, 252, 0.16) inset",
			accent: "#6366f1",
			accentHover: "#818cf8",
			accentSoft: "rgba(99, 102, 241, 0.24)",
			accentContrast: "#ffffff",
			accentText: "#ffffff",
			desktopText: "#eef2ff",
			desktopTextMuted: "rgba(224, 231, 255, 0.86)",
			desktopTextShadow: "0 2px 10px rgba(0, 0, 0, 0.55), 0 1px 2px rgba(0, 0, 0, 0.7)",
			desktopControlBg: "rgba(238, 242, 255, 0.14)",
			desktopControlHoverBg: "rgba(238, 242, 255, 0.24)",
			calcBtnBg: "rgba(34, 39, 78, 0.90)",
			calcBtnFnBg: "rgba(46, 52, 100, 0.92)",
			calcBtnOpBg: "#6366f1",
			scrollbarThumb: "rgba(129, 140, 248, 0.36)"
		}
	},
	"warm-paper": {
		id: "warm-paper",
		contrast: "light",
		defaultWallpaperId: "warm-paper",
		wallpaperGradient: "radial-gradient(circle at 20% 20%, rgba(234, 179, 8, 0.16) 0%, transparent 50%), radial-gradient(circle at 82% 75%, rgba(200, 90, 50, 0.14) 0%, transparent 52%), linear-gradient(135deg, #f7f2e7 0%, #efe6d5 52%, #e6d7c3 100%)",
		previewGradient: "linear-gradient(135deg, #f7f2e7 0%, #e6d7c3 60%, #c85a32 100%)",
		previewGlassBg: "rgba(253, 250, 243, 0.84)",
		previewGlassBorder: "rgba(120, 93, 72, 0.28)",
		previewTileBg: "rgba(44, 34, 30, 0.20)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 20% 20%, rgba(234, 179, 8, 0.16) 0%, transparent 50%), radial-gradient(circle at 82% 75%, rgba(200, 90, 50, 0.14) 0%, transparent 52%), linear-gradient(135deg, #f7f2e7 0%, #efe6d5 52%, #e6d7c3 100%)",
			surfaceModal: "rgba(250, 244, 232, 0.95)",
			surfaceSidebar: "rgba(241, 231, 214, 0.92)",
			surfaceCard: "rgba(254, 250, 242, 0.88)",
			surfaceInput: "rgba(235, 223, 203, 0.84)",
			surfaceHover: "rgba(92, 64, 46, 0.08)",
			surfaceActive: "rgba(92, 64, 46, 0.14)",
			textPrimary: "#2c221e",
			textSecondary: "#5c4b42",
			textMuted: "#8a7568",
			borderSubtle: "rgba(120, 93, 72, 0.14)",
			borderStrong: "rgba(120, 93, 72, 0.26)",
			glassRgb: "250, 244, 232",
			glassBgElevated: "rgba(252, 247, 237, 0.96)",
			glassBorder: "rgba(120, 93, 72, 0.22)",
			glassBorderSubtle: "rgba(120, 93, 72, 0.13)",
			glassText: "#2c221e",
			glassTextMuted: "#6e5d53",
			tileBg: "rgba(253, 250, 243, 0.90)",
			tileBorder: "rgba(180, 150, 125, 0.32)",
			tileShadow: "0 10px 24px -5px rgba(68, 48, 34, 0.12), 0 4px 10px -2px rgba(68, 48, 34, 0.07)",
			panelShadow: "0 24px 48px -12px rgba(68, 48, 34, 0.20), 0 0 0 1px rgba(255, 252, 245, 0.72) inset",
			accent: "#c85a32",
			accentHover: "#b04a25",
			accentSoft: "rgba(200, 90, 50, 0.16)",
			accentContrast: "#ffffff",
			accentText: "#ffffff",
			desktopText: "#2c221e",
			desktopTextMuted: "#5c4b42",
			desktopTextShadow: "0 1px 10px rgba(255, 251, 242, 0.88), 0 1px 2px rgba(255, 251, 242, 0.96)",
			desktopControlBg: "rgba(44, 34, 30, 0.10)",
			desktopControlHoverBg: "rgba(44, 34, 30, 0.18)",
			calcBtnBg: "rgba(242, 233, 217, 0.95)",
			calcBtnFnBg: "rgba(229, 216, 195, 0.96)",
			calcBtnOpBg: "#c85a32",
			scrollbarThumb: "rgba(140, 109, 86, 0.38)"
		}
	},
	"graphite-mono": {
		id: "graphite-mono",
		contrast: "dark",
		defaultWallpaperId: "cupertino-slate",
		wallpaperGradient: "radial-gradient(circle at 25% 22%, rgba(113, 113, 122, 0.24) 0%, transparent 50%), radial-gradient(circle at 80% 78%, rgba(63, 63, 70, 0.24) 0%, transparent 50%), linear-gradient(145deg, #18181b 0%, #27272a 50%, #09090b 100%)",
		previewGradient: "linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #d4d4d8 100%)",
		previewGlassBg: "rgba(24, 24, 27, 0.82)",
		previewGlassBorder: "rgba(255, 255, 255, 0.24)",
		previewTileBg: "rgba(250, 250, 250, 0.25)",
		tokens: {
			bgWallpaper: "radial-gradient(circle at 25% 22%, rgba(113, 113, 122, 0.24) 0%, transparent 50%), radial-gradient(circle at 80% 78%, rgba(63, 63, 70, 0.24) 0%, transparent 50%), linear-gradient(145deg, #18181b 0%, #27272a 50%, #09090b 100%)",
			surfaceModal: "rgba(24, 24, 27, 0.95)",
			surfaceSidebar: "rgba(17, 17, 19, 0.93)",
			surfaceCard: "rgba(36, 36, 40, 0.86)",
			surfaceInput: "rgba(15, 15, 17, 0.88)",
			surfaceHover: "rgba(228, 228, 231, 0.10)",
			surfaceActive: "rgba(228, 228, 231, 0.18)",
			textPrimary: "#fafafa",
			textSecondary: "#d4d4d8",
			textMuted: "#a1a1aa",
			borderSubtle: "rgba(255, 255, 255, 0.10)",
			borderStrong: "rgba(228, 228, 231, 0.24)",
			glassRgb: "24, 24, 27",
			glassBgElevated: "rgba(30, 30, 34, 0.95)",
			glassBorder: "rgba(255, 255, 255, 0.17)",
			glassBorderSubtle: "rgba(255, 255, 255, 0.10)",
			glassText: "#fafafa",
			glassTextMuted: "#a1a1aa",
			tileBg: "rgba(34, 34, 38, 0.84)",
			tileBorder: "rgba(255, 255, 255, 0.18)",
			tileShadow: "0 12px 28px -6px rgba(0, 0, 0, 0.55), 0 4px 12px -2px rgba(0, 0, 0, 0.35)",
			panelShadow: "0 28px 60px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.14) inset",
			accent: "#e4e4e7",
			accentHover: "#ffffff",
			accentSoft: "rgba(228, 228, 231, 0.18)",
			accentContrast: "#18181b",
			accentText: "#18181b",
			desktopText: "#fafafa",
			desktopTextMuted: "rgba(228, 228, 231, 0.85)",
			desktopTextShadow: "0 2px 10px rgba(0, 0, 0, 0.55), 0 1px 2px rgba(0, 0, 0, 0.7)",
			desktopControlBg: "rgba(250, 250, 250, 0.14)",
			desktopControlHoverBg: "rgba(250, 250, 250, 0.24)",
			calcBtnBg: "rgba(44, 44, 49, 0.92)",
			calcBtnFnBg: "rgba(63, 63, 70, 0.94)",
			calcBtnOpBg: "#e4e4e7",
			scrollbarThumb: "rgba(161, 161, 170, 0.36)"
		}
	}
};
var THEME_GALLERY_CARDS = [{
	id: "auto",
	contrast: "auto",
	previewGradient: "linear-gradient(135deg, #e0f2fe 0%, #bae6fd 48%, #1e1b4b 52%, #0f172a 100%)",
	previewBackgroundImage: composeWallpaperBackgroundImage({
		baseGradient: "linear-gradient(135deg, #e0f2fe 0%, #bae6fd 48%, #1e1b4b 52%, #0f172a 100%)",
		abstractId: "auto",
		contrast: "dark",
		intensity: "vivid"
	}),
	previewGlassBg: "rgba(255, 255, 255, 0.35)",
	previewGlassBorder: "rgba(255, 255, 255, 0.45)",
	previewTileBg: "rgba(255, 255, 255, 0.42)",
	previewAccent: "#007aff"
}, ...Object.values(THEMES).map((theme) => ({
	id: theme.id,
	contrast: theme.contrast,
	previewGradient: theme.previewGradient,
	previewBackgroundImage: composeWallpaperBackgroundImage({
		baseGradient: theme.previewGradient,
		abstractId: theme.id,
		contrast: theme.contrast,
		intensity: "vivid"
	}),
	previewGlassBg: theme.previewGlassBg,
	previewGlassBorder: theme.previewGlassBorder,
	previewTileBg: theme.previewTileBg,
	previewAccent: theme.tokens.accent
}))];
/**
* Normalize raw/legacy theme identifier (`'light'`, `'dark'`, or one of the 10 theme IDs)
* into a valid `ThemeId`.
*/
function normalizeThemeId(raw, fallback = "macos-dark") {
	if (raw === "light") return "macos-light";
	if (raw === "dark") return "macos-dark";
	if (typeof raw === "string" && THEME_IDS.includes(raw)) return raw;
	return fallback;
}
/**
* Resolve `'auto'` theme to either `'macos-dark'` or `'macos-light'` based on `prefersDark`.
*/
function resolveConcreteTheme(themeId, prefersDark) {
	if (themeId === "auto") return prefersDark ? THEMES["macos-dark"] : THEMES["macos-light"];
	return THEMES[themeId] ?? THEMES["macos-dark"];
}
/**
* Parse a 3-digit or 6-digit hex color into `[r, g, b]`, or return `null` if invalid.
*/
function parseHexRgb(hex) {
	if (typeof hex !== "string") return null;
	const cleaned = hex.trim().replace(/^#/, "");
	if (/^[0-9a-fA-F]{3}$/.test(cleaned)) return [
		parseInt(cleaned[0] + cleaned[0], 16),
		parseInt(cleaned[1] + cleaned[1], 16),
		parseInt(cleaned[2] + cleaned[2], 16)
	];
	if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return [
		parseInt(cleaned.slice(0, 2), 16),
		parseInt(cleaned.slice(2, 4), 16),
		parseInt(cleaned.slice(4, 6), 16)
	];
	return null;
}
/**
* Compute readable contrast text (`#0f172a` or `#ffffff`) for any hex background color.
*/
function getContrastTextForHex(hex) {
	const rgb = parseHexRgb(hex);
	if (!rgb) return "#ffffff";
	const [r, g, b] = rgb;
	return (r * 299 + g * 587 + b * 114) / 1e3 >= 165 ? "#0f172a" : "#ffffff";
}
/**
* Resolve `--accent`, `--accent-hover`, `--accent-soft`, `--accent-contrast`, and `--accent-text`
* tokens given the active theme, accent preset, and custom hex color.
*/
function resolveAccentTokens(theme, accentColor, customAccentColor) {
	if (accentColor === "theme") return {
		accent: theme.tokens.accent,
		accentHover: theme.tokens.accentHover,
		accentSoft: theme.tokens.accentSoft,
		accentContrast: theme.tokens.accentContrast,
		accentText: theme.tokens.accentContrast
	};
	if (accentColor === "custom") {
		const rgb = parseHexRgb(customAccentColor);
		if (rgb) {
			const [r, g, b] = rgb;
			const hexNormalized = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
			const brighten = (c) => Math.min(255, Math.round(c + (255 - c) * .16));
			const hoverHex = `#${brighten(r).toString(16).padStart(2, "0")}${brighten(g).toString(16).padStart(2, "0")}${brighten(b).toString(16).padStart(2, "0")}`;
			const contrast = getContrastTextForHex(hexNormalized);
			return {
				accent: hexNormalized,
				accentHover: hoverHex,
				accentSoft: `rgba(${r}, ${g}, ${b}, 0.20)`,
				accentContrast: contrast,
				accentText: contrast
			};
		}
	}
	const preset = ACCENT_PRESETS.find((p) => p.id === accentColor);
	if (preset) return {
		accent: preset.color,
		accentHover: preset.hoverColor,
		accentSoft: preset.softColor,
		accentContrast: preset.contrastText,
		accentText: preset.contrastText
	};
	return {
		accent: theme.tokens.accent,
		accentHover: theme.tokens.accentHover,
		accentSoft: theme.tokens.accentSoft,
		accentContrast: theme.tokens.accentContrast,
		accentText: theme.tokens.accentContrast
	};
}
var LIGHT_WALLPAPER_IDS = /* @__PURE__ */ new Set(["sequoia-day", "warm-paper"]);
/**
* Resolve desktop overlay text tokens (`--desktop-text`, `--desktop-text-muted`,
* `--desktop-text-shadow`, `--desktop-control-bg`, `--desktop-control-hover-bg`)
* for transparent elements (WeatherWidget, Nexus Tab logo, Speed Dial tile labels).
*/
function resolveDesktopTextTokens(params) {
	const { theme, desktopTextColorMode, wallpaperType, wallpaperId, solidColor, syncWallpaperWithTheme } = params;
	const darkTextOnLightWallpaper = {
		desktopText: theme.contrast === "light" ? theme.tokens.desktopText : "#0f172a",
		desktopTextMuted: theme.contrast === "light" ? theme.tokens.desktopTextMuted : "#334155",
		desktopTextShadow: theme.contrast === "light" ? theme.tokens.desktopTextShadow : "0 1px 10px rgba(255, 255, 255, 0.85), 0 1px 2px rgba(255, 255, 255, 0.95)",
		desktopControlBg: "rgba(15, 23, 42, 0.10)",
		desktopControlHoverBg: "rgba(15, 23, 42, 0.18)"
	};
	const lightTextOnDarkWallpaper = {
		desktopText: theme.contrast === "dark" ? theme.tokens.desktopText : "#ffffff",
		desktopTextMuted: theme.contrast === "dark" ? theme.tokens.desktopTextMuted : "rgba(248, 250, 252, 0.85)",
		desktopTextShadow: theme.contrast === "dark" ? theme.tokens.desktopTextShadow : "0 2px 10px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.6)",
		desktopControlBg: "rgba(255, 255, 255, 0.15)",
		desktopControlHoverBg: "rgba(255, 255, 255, 0.25)"
	};
	if (desktopTextColorMode === "dark") return darkTextOnLightWallpaper;
	if (desktopTextColorMode === "light") return lightTextOnDarkWallpaper;
	if (wallpaperType === "custom") return lightTextOnDarkWallpaper;
	if (wallpaperType === "solid" && !syncWallpaperWithTheme) {
		const rgb = parseHexRgb(solidColor);
		if (rgb) return (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1e3 >= 155 ? darkTextOnLightWallpaper : lightTextOnDarkWallpaper;
	}
	if (syncWallpaperWithTheme) return theme.contrast === "light" ? darkTextOnLightWallpaper : lightTextOnDarkWallpaper;
	return LIGHT_WALLPAPER_IDS.has(wallpaperId) ? darkTextOnLightWallpaper : lightTextOnDarkWallpaper;
}
/**
* Pure helper that applies an atomic theme switch or settings partial to a settings object.
* When `partial.theme` is provided, resets wallpaper, accent, and desktop text contrast
* to the selected theme's native preset so a single click transforms the entire UI.
*/
function applyAtomicThemeSettings(prevSettings, partial, systemPrefersDark) {
	const nextSettings = {
		...prevSettings,
		...partial
	};
	if (partial.theme !== void 0) {
		const resolvedNextTheme = resolveConcreteTheme(nextSettings.theme, systemPrefersDark);
		if (partial.accentColor === void 0) nextSettings.accentColor = "theme";
		if (partial.desktopTextColorMode === void 0) nextSettings.desktopTextColorMode = "auto";
		nextSettings.syncWallpaperWithTheme = true;
		nextSettings.wallpaperType = "gradient";
		nextSettings.wallpaperId = resolvedNextTheme.defaultWallpaperId;
		nextSettings.customWallpaperDataUrl = void 0;
		return nextSettings;
	}
	if ((partial.wallpaperType !== void 0 || partial.wallpaperId !== void 0 || partial.solidColor !== void 0 || partial.customWallpaperDataUrl !== void 0) && partial.syncWallpaperWithTheme === void 0) nextSettings.syncWallpaperWithTheme = false;
	if (partial.syncWallpaperWithTheme === true && !prevSettings.syncWallpaperWithTheme && nextSettings.wallpaperType !== "custom") {
		const resolvedNextTheme = resolveConcreteTheme(nextSettings.theme, systemPrefersDark);
		nextSettings.wallpaperType = "gradient";
		nextSettings.wallpaperId = resolvedNextTheme.defaultWallpaperId;
	}
	return nextSettings;
}
// src/utils/id.ts
var monotonicCounter = 0;
/**
* Generate a collision-free unique identifier backed by `crypto.randomUUID()`
* with a monotonic counter + random fallback for older runtimes.
*/
function generateUniqueId(prefix = "id") {
	const g = globalThis;
	if (g.crypto && typeof g.crypto.randomUUID === "function") return `${prefix}-${g.crypto.randomUUID()}`;
	monotonicCounter += 1;
	return `${prefix}-${Date.now().toString(36)}-${monotonicCounter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
// src/state/domain.ts
var SEARCH_ENGINES = {
	google: {
		id: "google",
		name: "Google",
		searchUrl: "https://www.google.com/search?q=",
		accentColor: "#4285F4"
	},
	yandex: {
		id: "yandex",
		name: "Яндекс",
		searchUrl: "https://ya.ru/search/?text=",
		accentColor: "#FC3F1D"
	},
	duckduckgo: {
		id: "duckduckgo",
		name: "DuckDuckGo",
		searchUrl: "https://duckduckgo.com/?q=",
		accentColor: "#DE5833"
	},
	bing: {
		id: "bing",
		name: "Bing",
		searchUrl: "https://www.bing.com/search?q=",
		accentColor: "#008373"
	},
	perplexity: {
		id: "perplexity",
		name: "Perplexity",
		searchUrl: "https://www.perplexity.ai/search?q=",
		accentColor: "#20B8CD"
	}
};
var WALLPAPER_PRESETS = [
	{
		id: "sequoia-twilight",
		name: "Океан",
		cssGradient: "radial-gradient(circle at 18% 20%, #3b82f6 0%, transparent 45%), radial-gradient(circle at 82% 24%, #6366f1 0%, transparent 50%), radial-gradient(circle at 50% 80%, #0f172a 0%, #020617 100%), linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #090d16 100%)",
		previewGradient: "linear-gradient(135deg, #3b82f6 0%, #4338ca 50%, #0f172a 100%)"
	},
	{
		id: "sequoia-day",
		name: "Светлое небо",
		cssGradient: "radial-gradient(circle at 18% 18%, #bae6fd 0%, transparent 48%), radial-gradient(circle at 82% 22%, #c7d2fe 0%, transparent 52%), radial-gradient(circle at 50% 85%, #fde68a 0%, transparent 58%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 48%, #ede9fe 100%)",
		previewGradient: "linear-gradient(135deg, #e0f2fe 0%, #bae6fd 50%, #e0e7ff 100%)"
	},
	{
		id: "amoled-obsidian",
		name: "AMOLED Obsidian",
		cssGradient: "radial-gradient(circle at 50% 15%, rgba(56, 189, 248, 0.10) 0%, transparent 52%), radial-gradient(circle at 80% 80%, rgba(148, 163, 184, 0.06) 0%, transparent 50%), linear-gradient(180deg, #000000 0%, #030407 60%, #000000 100%)",
		previewGradient: "linear-gradient(135deg, #000000 0%, #090d14 60%, #1e293b 100%)"
	},
	{
		id: "nordic-frost",
		name: "Nordic Frost",
		cssGradient: "radial-gradient(circle at 22% 20%, rgba(136, 192, 208, 0.28) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(129, 161, 193, 0.24) 0%, transparent 52%), linear-gradient(140deg, #2e3440 0%, #3b4252 52%, #242933 100%)",
		previewGradient: "linear-gradient(135deg, #2e3440 0%, #434c5e 52%, #88c0d0 100%)"
	},
	{
		id: "sonoma-dusk",
		name: "Закат",
		cssGradient: "radial-gradient(circle at 20% 24%, rgba(251, 146, 60, 0.35) 0%, transparent 48%), radial-gradient(circle at 80% 30%, rgba(244, 63, 94, 0.28) 0%, transparent 50%), linear-gradient(145deg, #2a1829 0%, #3b1d38 48%, #1c1326 100%)",
		previewGradient: "linear-gradient(135deg, #3b1d38 0%, #9d174d 50%, #fb923c 100%)"
	},
	{
		id: "evergreen-forest",
		name: "Evergreen Forest",
		cssGradient: "radial-gradient(circle at 22% 22%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(52, 211, 153, 0.14) 0%, transparent 50%), linear-gradient(145deg, #111c18 0%, #1a2b24 52%, #0c1411 100%)",
		previewGradient: "linear-gradient(135deg, #111c18 0%, #1f352c 55%, #10b981 100%)"
	},
	{
		id: "midnight-indigo",
		name: "Midnight Indigo",
		cssGradient: "radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.26) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.18) 0%, transparent 50%), linear-gradient(140deg, #0d1026 0%, #171b3a 52%, #080a18 100%)",
		previewGradient: "linear-gradient(135deg, #0d1026 0%, #1e1b4b 55%, #6366f1 100%)"
	},
	{
		id: "warm-paper",
		name: "Warm Paper",
		cssGradient: "radial-gradient(circle at 20% 20%, rgba(234, 179, 8, 0.16) 0%, transparent 50%), radial-gradient(circle at 82% 75%, rgba(200, 90, 50, 0.14) 0%, transparent 52%), linear-gradient(135deg, #f7f2e7 0%, #efe6d5 52%, #e6d7c3 100%)",
		previewGradient: "linear-gradient(135deg, #f7f2e7 0%, #e6d7c3 60%, #c85a32 100%)"
	},
	{
		id: "cupertino-slate",
		name: "Graphite Mono",
		cssGradient: "radial-gradient(circle at 25% 22%, rgba(113, 113, 122, 0.24) 0%, transparent 50%), radial-gradient(circle at 80% 78%, rgba(63, 63, 70, 0.24) 0%, transparent 50%), linear-gradient(145deg, #18181b 0%, #27272a 50%, #09090b 100%)",
		previewGradient: "linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #d4d4d8 100%)"
	}
];
var FORBIDDEN_SCHEME_REGEX = /^(javascript|data|vbscript|file|blob|about|chrome|chrome-extension|edge|moz-extension|view-source):/i;
/**
* Validate and sanitize a raw URL string into a strict `http:` or `https:` URL.
* Returns `null` if the URL uses a forbidden scheme (`javascript:`, `data:`, `vbscript:`, `file:`, etc.)
* or cannot be parsed into a valid HTTP(S) URL with a non-empty hostname.
*/
function sanitizeHttpUrl(raw) {
	if (typeof raw !== "string") return null;
	const cleaned = raw.replace(/[\u0000-\u001F\u007F]+/g, "").trim();
	if (!cleaned) return null;
	if (FORBIDDEN_SCHEME_REGEX.test(cleaned)) return null;
	let candidate = cleaned;
	if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(cleaned)) {
		if (!/^https?:\/\//i.test(cleaned)) return null;
	} else candidate = `https://${cleaned.replace(/^\/+/, "")}`;
	try {
		const parsed = new URL(candidate);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
		if (!parsed.hostname || parsed.hostname.trim().length === 0) return null;
		if (parsed.pathname === "/" && !parsed.search && !parsed.hash && !candidate.endsWith("/")) return `${parsed.protocol}//${parsed.host}`;
		return parsed.toString();
	} catch {
		return null;
	}
}
/**
* Extract clean hostname from URL string without 'www.' prefix.
*/
function extractDomain(url) {
	const safe = sanitizeHttpUrl(url);
	if (safe) try {
		return new URL(safe).hostname.replace(/^www\./i, "");
	} catch {}
	return url.replace(/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\/(www\.)?/i, "").split("/")[0].trim() || "site";
}
/**
* Generate 1-2 uppercase initials for a bookmark title or domain.
*/
function getDomainInitials(title, url) {
	const cleanTitle = title.trim();
	if (cleanTitle.length > 0) {
		const words = cleanTitle.split(/\s+/).filter(Boolean);
		if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
		return cleanTitle.slice(0, 2).toUpperCase();
	}
	return extractDomain(url).slice(0, 2).toUpperCase();
}
/**
* Deterministic macOS icon gradient generated from domain string hash.
*/
function getDeterministicGradient(url) {
	const domain = extractDomain(url);
	let hash = 0;
	for (let i = 0; i < domain.length; i++) hash = domain.charCodeAt(i) + ((hash << 5) - hash);
	const palettes = [
		["#2563EB", "#1D4ED8"],
		["#0284C7", "#0369A1"],
		["#0D9488", "#0F766E"],
		["#E11D48", "#BE123C"],
		["#EA580C", "#C2410C"],
		["#4F46E5", "#3730A3"],
		["#059669", "#047857"],
		["#D97706", "#B45309"],
		["#334155", "#0F172A"]
	];
	const [c1, c2] = palettes[Math.abs(hash) % palettes.length];
	return {
		background: `linear-gradient(145deg, ${c1} 0%, ${c2} 100%)`,
		primaryColor: c1
	};
}
/**
* Reorder Speed Dial items by moving sourceId to targetId's position.
*/
function reorderSpeedDialItems(items, sourceId, targetId) {
	if (sourceId === targetId) return items;
	const sourceIndex = items.findIndex((item) => item.id === sourceId);
	const targetIndex = items.findIndex((item) => item.id === targetId);
	if (sourceIndex === -1 || targetIndex === -1) return items;
	const updated = [...items];
	const [moved] = updated.splice(sourceIndex, 1);
	updated.splice(targetIndex, 0, moved);
	return updated;
}
/**
* Apply an explicit ordered list of item IDs to a workspace's items array,
* preserving any items not present in `orderedIds` at the end safely.
*/
function applySpeedDialItemsOrder(items, orderedIds) {
	if (items.length <= 1 || orderedIds.length === 0) return items;
	const byId = new Map(items.map((item) => [item.id, item]));
	const result = [];
	const seen = /* @__PURE__ */ new Set();
	for (const id of orderedIds) {
		const item = byId.get(id);
		if (item && !seen.has(id)) {
			result.push(item);
			seen.add(id);
		}
	}
	for (const item of items) if (!seen.has(item.id)) result.push(item);
	return result.length === items.length && result.every((item, idx) => item.id === items[idx].id) ? items : result;
}
/**
* Group a dragged tile onto a target tile to create a macOS Launchpad folder or append to an existing folder.
*/
function mergeItemsIntoFolder(items, sourceId, targetId, defaultFolderName, folderIdGenerator = () => generateUniqueId("folder")) {
	if (sourceId === targetId) return items;
	const sourceItem = items.find((i) => i.id === sourceId);
	const targetItem = items.find((i) => i.id === targetId);
	if (!sourceItem || !targetItem) return items;
	if (sourceItem.type !== "bookmark") return items;
	if (targetItem.type === "folder") return items.filter((i) => i.id !== sourceId).map((i) => {
		if (i.id === targetId && i.type === "folder") return {
			...i,
			children: [...i.children, sourceItem]
		};
		return i;
	});
	const newFolder = {
		id: folderIdGenerator(),
		type: "folder",
		title: defaultFolderName,
		children: [targetItem, sourceItem]
	};
	return items.filter((i) => i.id !== sourceId).map((i) => i.id === targetId ? newFolder : i);
}
/**
* Extract a bookmark from inside a folder back onto the root workspace grid.
* If the folder becomes empty, remove the folder.
*/
function extractBookmarkFromFolder(items, folderId, bookmarkId) {
	const folder = items.find((i) => i.id === folderId && i.type === "folder");
	if (!folder) return items;
	const bookmark = folder.children.find((b) => b.id === bookmarkId);
	if (!bookmark) return items;
	const updatedItems = [];
	for (const item of items) if (item.id === folderId && item.type === "folder") {
		const remaining = item.children.filter((b) => b.id !== bookmarkId);
		if (remaining.length > 0) updatedItems.push({
			...item,
			children: remaining
		});
		updatedItems.push(bookmark);
	} else updatedItems.push(item);
	return updatedItems;
}
var SPEEDDIAL_ITEM_DRAG_MIME = "application/x-nexus-speeddial-item";
function isWorkspaceProtected(workspace) {
	return Boolean(workspace && workspace.id !== "ws-trash" && workspace.isProtected);
}
function isWorkspaceLocked(workspace, unlockedWorkspaceIds) {
	if (!isWorkspaceProtected(workspace) || !workspace) return false;
	if (!unlockedWorkspaceIds) return true;
	return !unlockedWorkspaceIds.has(workspace.id);
}
/**
* Immutably move a top-level Speed Dial item (bookmark or folder) from one workspace
* to the end of another workspace without altering workspace order or switching tabs.
* Refuses moving into or out of a currently locked protected workspace.
*/
function moveSpeedDialItemToWorkspace(workspaces, sourceWorkspaceId, targetWorkspaceId, itemId, unlockedWorkspaceIds) {
	if (!itemId || !sourceWorkspaceId || !targetWorkspaceId || sourceWorkspaceId === targetWorkspaceId) return {
		workspaces,
		moved: false
	};
	const sourceWs = workspaces.find((ws) => ws.id === sourceWorkspaceId);
	const targetWs = workspaces.find((ws) => ws.id === targetWorkspaceId);
	if (!sourceWs || !targetWs) return {
		workspaces,
		moved: false
	};
	if (isWorkspaceLocked(sourceWs, unlockedWorkspaceIds)) return {
		workspaces,
		moved: false,
		blockedReason: "locked-source",
		targetWorkspace: targetWs
	};
	if (isWorkspaceLocked(targetWs, unlockedWorkspaceIds)) return {
		workspaces,
		moved: false,
		blockedReason: "locked-target",
		targetWorkspace: targetWs
	};
	const itemToMove = sourceWs.items.find((item) => item.id === itemId);
	if (!itemToMove) return {
		workspaces,
		moved: false
	};
	return {
		workspaces: workspaces.map((ws) => {
			if (ws.id === sourceWorkspaceId) return {
				...ws,
				items: ws.items.filter((item) => item.id !== itemId)
			};
			if (ws.id === targetWorkspaceId) return {
				...ws,
				items: [...ws.items, itemToMove]
			};
			return ws;
		}),
		moved: true,
		movedItem: itemToMove,
		targetWorkspace: targetWs
	};
}
var TRASH_WORKSPACE_ID = "ws-trash";
/**
* Strip protocol and leading `www.` cleanly from any URL for tile subtitle display.
*/
function formatCleanDomain(url) {
	return extractDomain(url).replace(/^www\./i, "");
}
/**
* Ensure the system Trash workspace (`ws-trash`) exists at the end of `workspaces`
* when migrating saved state from earlier versions.
*/
function ensureTrashWorkspace(workspaces, trashName = "Корзина") {
	if (workspaces.some((ws) => ws.id === "ws-trash")) return workspaces;
	return [...workspaces, {
		id: TRASH_WORKSPACE_ID,
		name: trashName,
		icon: "trash",
		items: []
	}];
}
/**
* Soft-delete an item (or child bookmark inside a folder) by moving it into `ws-trash`.
* When deleting directly inside `ws-trash` (or when `ws-trash` does not exist),
* permanently remove the item.
*/
function deleteOrTrashSpeedDialItem(workspaces, sourceWorkspaceId, itemId, folderId) {
	const hasTrashWorkspace = workspaces.some((ws) => ws.id === TRASH_WORKSPACE_ID);
	const isPermanentDelete = sourceWorkspaceId === "ws-trash" || !hasTrashWorkspace;
	let trashedItem = null;
	const afterRemoval = workspaces.map((ws) => {
		if (ws.id !== sourceWorkspaceId) return ws;
		if (folderId) {
			const nextItems = ws.items.map((item) => {
				if (item.id === folderId && item.type === "folder") {
					const targetChild = item.children.find((c) => c.id === itemId);
					if (targetChild) trashedItem = targetChild;
					return {
						...item,
						children: item.children.filter((c) => c.id !== itemId)
					};
				}
				return item;
			}).filter((item) => !(item.type === "folder" && item.children.length === 0));
			return {
				...ws,
				items: nextItems
			};
		}
		const found = ws.items.find((item) => item.id === itemId);
		if (found) trashedItem = found;
		return {
			...ws,
			items: ws.items.filter((item) => item.id !== itemId)
		};
	});
	if (isPermanentDelete || !trashedItem) return afterRemoval;
	return afterRemoval.map((ws) => ws.id === "ws-trash" ? {
		...ws,
		items: [...ws.items, trashedItem]
	} : ws);
}
/**
* Empty all items inside `ws-trash`.
*/
function emptyTrashWorkspace(workspaces) {
	return workspaces.map((ws) => ws.id === "ws-trash" && ws.items.length > 0 ? {
		...ws,
		items: []
	} : ws);
}
/**
* Restore an item from `ws-trash` to the target workspace (defaults to the first non-trash workspace).
*/
function restoreItemFromTrash(workspaces, itemId, targetWorkspaceId) {
	const trashWs = workspaces.find((ws) => ws.id === TRASH_WORKSPACE_ID);
	if (!trashWs) return workspaces;
	const itemToRestore = trashWs.items.find((item) => item.id === itemId);
	if (!itemToRestore) return workspaces;
	const fallbackTarget = workspaces.find((ws) => ws.id !== TRASH_WORKSPACE_ID);
	const resolvedTargetId = (targetWorkspaceId && targetWorkspaceId !== "ws-trash" && workspaces.some((ws) => ws.id === targetWorkspaceId) ? targetWorkspaceId : fallbackTarget?.id) ?? null;
	if (!resolvedTargetId) return workspaces;
	return workspaces.map((ws) => {
		if (ws.id === "ws-trash") return {
			...ws,
			items: ws.items.filter((item) => item.id !== itemId)
		};
		if (ws.id === resolvedTargetId) return {
			...ws,
			items: [...ws.items, itemToRestore]
		};
		return ws;
	});
}
/**
* Flatten all bookmarks in a list of SpeedDialItems (including inside folders) for Spotlight search.
*/
function filterBookmarksByQuery(items, query) {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	const results = [];
	for (const item of items) if (item.type === "bookmark") {
		if (item.title.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)) results.push(item);
	} else if (item.type === "folder") {
		for (const child of item.children) if (child.title.toLowerCase().includes(q) || child.url.toLowerCase().includes(q) || item.title.toLowerCase().includes(q)) results.push(child);
	}
	return results;
}
/**
* Filter open browser tabs by search query.
*/
function filterTabsByQuery(tabs, query) {
	const q = query.trim().toLowerCase();
	if (!q) return tabs;
	return tabs.filter((tab) => tab.title.toLowerCase().includes(q) || tab.url.toLowerCase().includes(q));
}
function mapWmoCodeToCategory(code, isNight = false) {
	if (code === 0 || code === 1) return isNight ? "clear-night" : "clear-day";
	if (code === 2) return "partly-cloudy";
	if (code === 3) return "cloudy";
	if (code === 45 || code === 48) return "fog";
	if (code >= 51 && code <= 67 || code >= 80 && code <= 82) return "rain";
	if (code >= 71 && code <= 77 || code === 85 || code === 86) return "snow";
	if (code >= 95) return "storm";
	return isNight ? "clear-night" : "clear-day";
}
function convertCelsius(celsius, unit) {
	if (unit === "F") return Math.round(celsius * 9 / 5 + 32);
	return Math.round(celsius);
}
/**
* Convert ISO 3166-1 alpha-2 country code (e.g. 'RU', 'JP', 'GB') to flag emoji.
*/
function countryCodeToFlag(countryCode) {
	if (!countryCode || countryCode.length !== 2) return "🌍";
	const upper = countryCode.toUpperCase();
	const codePoints = [127462 + (upper.charCodeAt(0) - 65), 127462 + (upper.charCodeAt(1) - 65)];
	if (upper.charCodeAt(0) < 65 || upper.charCodeAt(0) > 90 || upper.charCodeAt(1) < 65 || upper.charCodeAt(1) > 90) return "🌍";
	return String.fromCodePoint(...codePoints);
}
/**
* Format a geocoding suggestion into "Город — Регион, Страна" without redundant repetition.
*/
function formatGeocodingRegionCountry(city, admin1, country) {
	const parts = [];
	if (admin1 && admin1.trim() && admin1.trim().toLowerCase() !== city.trim().toLowerCase()) parts.push(admin1.trim());
	if (country && country.trim()) parts.push(country.trim());
	return parts.join(", ");
}
/**
* Format coordinates concisely for geocoding suggestions.
*/
function formatCoordinatesShort(lat, lon) {
	return `${`${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}`}, ${`${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`}`;
}
/**
* Pure safe mathematical expression evaluator for the macOS Calculator widget.
*/
function evaluateCalculatorBinary(a, b, operator) {
	if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
	let raw;
	switch (operator) {
		case "+":
			raw = a + b;
			break;
		case "-":
			raw = a - b;
			break;
		case "×":
		case "*":
			raw = a * b;
			break;
		case "÷":
		case "/":
			if (b === 0) return NaN;
			raw = a / b;
			break;
		default: raw = b;
	}
	if (!Number.isFinite(raw)) return NaN;
	return Number(raw.toPrecision(12));
}
/**
* Currency conversion given rates map relative to base currency.
*/
function convertCurrencyAmount(amount, rate) {
	if (!Number.isFinite(amount) || !Number.isFinite(rate) || rate <= 0) return "0.00";
	const result = amount * rate;
	if (result < .01 && result > 0) return result.toFixed(6);
	if (result >= 1e3) return result.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	return result.toFixed(2);
}
/**
* Resolve conversion rate from `baseCurrency` to `targetSymbol`, automatically
* cross-converting when cached `payloadRates` are denominated in a different `payloadBase`.
*/
function resolveCurrencyCrossRate(payloadBase, payloadRates, baseCurrency, targetSymbol) {
	if (targetSymbol === baseCurrency) return 1;
	const targetRate = payloadRates[targetSymbol];
	if (typeof targetRate !== "number" || !Number.isFinite(targetRate) || targetRate <= 0) return 0;
	if (payloadBase === baseCurrency) return targetRate;
	const baseRateInPayload = payloadRates[baseCurrency];
	if (typeof baseRateInPayload !== "number" || !Number.isFinite(baseRateInPayload) || baseRateInPayload <= 0) return 0;
	return targetRate / baseRateInPayload;
}
/**
* Normalize a browser tab URL for exact-page deduplication:
* strips `#hash` and trailing slash while preserving path and query parameters.
*/
function normalizeTabUrlForDedup(rawUrl) {
	if (typeof rawUrl !== "string") return "";
	const trimmed = rawUrl.trim();
	if (!trimmed) return "";
	try {
		const parsed = new URL(trimmed);
		parsed.hash = "";
		const normalizedPath = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
		return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${normalizedPath}${parsed.search}`;
	} catch {
		return trimmed.replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
	}
}
/**
* Identify duplicate open browser tabs by normalized URL (keeping the active tab
* in each duplicate group if present, otherwise the first occurrence).
*/
function findDuplicateTabIds(tabs) {
	const groups = /* @__PURE__ */ new Map();
	for (const tab of tabs) {
		const key = normalizeTabUrlForDedup(tab.url);
		if (!key) continue;
		const list = groups.get(key);
		if (list) list.push(tab);
		else groups.set(key, [tab]);
	}
	const duplicateIds = [];
	for (const group of groups.values()) {
		if (group.length <= 1) continue;
		const activeIndex = group.findIndex((t) => t.active === true);
		const keepIndex = activeIndex >= 0 ? activeIndex : 0;
		group.forEach((tab, idx) => {
			if (idx !== keepIndex && typeof tab.id === "number") duplicateIds.push(tab.id);
		});
	}
	return duplicateIds;
}
/**
* Check whether a bookmark with the same normalized URL already exists
* anywhere inside the given workspace (top-level or inside folders).
*/
function isUrlInWorkspace(url, workspace) {
	if (!workspace) return false;
	const target = normalizeTabUrlForDedup(url);
	if (!target) return false;
	for (const item of workspace.items) if (item.type === "bookmark") {
		if (normalizeTabUrlForDedup(item.url) === target) return true;
	} else if (item.type === "folder") {
		for (const child of item.children) if (normalizeTabUrlForDedup(child.url) === target) return true;
	}
	return false;
}
/**
* Immutably add a sanitized bookmark either into a specific folder or the root
* of a target workspace inside `NexusAppState` (used by Popup quick-save).
*/
function addBookmarkToAppState(state, params) {
	const safeUrl = sanitizeHttpUrl(params.url);
	if (!safeUrl) return null;
	const targetWs = state.workspaces.find((ws) => ws.id === params.workspaceId) || state.workspaces.find((ws) => ws.id !== "ws-trash");
	if (!targetWs || targetWs.id === "ws-trash" || targetWs.isProtected) return null;
	const newBookmark = {
		id: generateUniqueId("bm"),
		type: "bookmark",
		title: params.title.trim() || safeUrl,
		url: safeUrl,
		customIcon: params.customIcon || void 0,
		iconMode: params.customIcon ? "custom" : "auto"
	};
	const folderId = params.folderId?.trim();
	const hasMatchingFolder = Boolean(folderId && targetWs.items.some((item) => item.type === "folder" && item.id === folderId));
	return {
		...state,
		updatedAt: Date.now(),
		workspaces: state.workspaces.map((ws) => {
			if (ws.id !== targetWs.id) return ws;
			if (hasMatchingFolder && folderId) return {
				...ws,
				items: ws.items.map((item) => item.type === "folder" && item.id === folderId ? {
					...item,
					children: [...item.children, newBookmark]
				} : item)
			};
			return {
				...ws,
				items: [...ws.items, newBookmark]
			};
		})
	};
}
/**
* Reorder non-trash workspaces by moving `sourceId` to `targetId`'s position.
* System Trash (`ws-trash`) cannot be dragged and always remains pinned at the end.
*/
function reorderWorkspaces(workspaces, sourceId, targetId) {
	if (!sourceId || !targetId || sourceId === targetId || sourceId === "ws-trash" || targetId === "ws-trash") return workspaces;
	const nonTrash = workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
	const trash = workspaces.filter((ws) => ws.id === TRASH_WORKSPACE_ID);
	const sourceIndex = nonTrash.findIndex((ws) => ws.id === sourceId);
	const targetIndex = nonTrash.findIndex((ws) => ws.id === targetId);
	if (sourceIndex === -1 || targetIndex === -1) return workspaces;
	const updated = [...nonTrash];
	const [moved] = updated.splice(sourceIndex, 1);
	updated.splice(targetIndex, 0, moved);
	return [...updated, ...trash];
}
/**
* Apply an explicit ordered list of non-trash workspace IDs while preserving
* any missing non-trash workspaces and keeping `ws-trash` pinned at the end.
*/
function applyWorkspacesOrder(workspaces, orderedIds) {
	const nonTrash = workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
	const trash = workspaces.filter((ws) => ws.id === TRASH_WORKSPACE_ID);
	if (nonTrash.length <= 1 || orderedIds.length === 0) return workspaces;
	const byId = /* @__PURE__ */ new Map();
	for (const ws of nonTrash) byId.set(ws.id, ws);
	const nextNonTrash = [];
	const used = /* @__PURE__ */ new Set();
	for (const id of orderedIds) {
		if (id === "ws-trash") continue;
		const match = byId.get(id);
		if (match && !used.has(id)) {
			used.add(id);
			nextNonTrash.push(match);
		}
	}
	for (const ws of nonTrash) if (!used.has(ws.id)) nextNonTrash.push(ws);
	const reordered = [...nextNonTrash, ...trash];
	return reordered.length === workspaces.length && reordered.every((ws, idx) => ws.id === workspaces[idx]?.id) ? workspaces : reordered;
}
// src/themes/brandPalette.ts
function clamp01(v) {
	return Math.max(0, Math.min(1, v));
}
function clampByte(v) {
	return Math.max(0, Math.min(255, Math.round(v)));
}
function rgbToHex(r, g, b) {
	const toHex = (n) => clampByte(n).toString(16).padStart(2, "0");
	return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
function parseColorRgb(color) {
	const hex = parseHexRgb(color);
	if (hex) return hex;
	const rgbaMatch = color.match(/rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i);
	if (rgbaMatch) return [
		clampByte(Number(rgbaMatch[1])),
		clampByte(Number(rgbaMatch[2])),
		clampByte(Number(rgbaMatch[3]))
	];
	return [
		15,
		23,
		42
	];
}
function mixHexSrgb(colorA, weightA, colorB) {
	const [r1, g1, b1] = parseColorRgb(colorA);
	const [r2, g2, b2] = parseColorRgb(colorB);
	const w = clamp01(weightA);
	return rgbToHex(r1 * w + r2 * (1 - w), g1 * w + g2 * (1 - w), b1 * w + b2 * (1 - w));
}
function srgbToLinear(c) {
	const v = c / 255;
	return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
}
function linearToSrgbByte(c) {
	const clamped = clamp01(c);
	return clampByte((clamped <= .0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - .055) * 255);
}
function rgbToOklch(rByte, gByte, bByte) {
	const r = srgbToLinear(rByte);
	const g = srgbToLinear(gByte);
	const b = srgbToLinear(bByte);
	const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
	const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
	const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
	const L = .2104542553 * l + .793617785 * m - .0040720468 * s;
	const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
	const B = .0259040371 * l + .7827717662 * m - .808675766 * s;
	const C = Math.hypot(A, B);
	let H = Math.atan2(B, A) * 180 / Math.PI;
	if (H < 0) H += 360;
	return [
		L,
		C,
		H
	];
}
function oklchToHex(L, C, H) {
	const hRad = H * Math.PI / 180;
	const A = C * Math.cos(hRad);
	const B = C * Math.sin(hRad);
	const l_ = L + .3963377774 * A + .2158037573 * B;
	const m_ = L - .1055613458 * A - .0638541728 * B;
	const s_ = L - .0894841775 * A - 1.291485548 * B;
	const l = l_ * l_ * l_;
	const m = m_ * m_ * m_;
	const s = s_ * s_ * s_;
	const rLin = 4.0767416621 * l - 3.3077115913 * m + .2309699292 * s;
	const gLin = -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s;
	const bLin = -.0041960863 * l - .7034186147 * m + 1.707614701 * s;
	return rgbToHex(linearToSrgbByte(rLin), linearToSrgbByte(gLin), linearToSrgbByte(bLin));
}
function clampRange(v, min, max) {
	return Math.max(min, Math.min(max, v));
}
/**
* Derive the complete dynamic BrandLogo & Extension Toolbar Icon palette
* matching `BrandLogo.tsx` CSS custom property derivations across all 10 themes
* and any user-selected custom accent color.
*/
function resolveBrandLogoPalette(activeTheme, accentColor, customAccentColor) {
	const { accent } = resolveAccentTokens(activeTheme, accentColor, customAccentColor);
	const [ar, ag, ab] = parseColorRgb(accent);
	const [L, C, H] = rgbToOklch(ar, ag, ab);
	const isDark = activeTheme.contrast === "dark";
	const bgStart = isDark ? mixHexSrgb(accent, .26, "#090d16") : mixHexSrgb(accent, .16, activeTheme.tokens.surfaceCard);
	const bgEnd = isDark ? mixHexSrgb(accent, .52, "#111827") : mixHexSrgb(accent, .3, activeTheme.tokens.surfaceModal);
	const squircleBorder = isDark ? mixHexSrgb(accent, .28, bgStart) : mixHexSrgb(activeTheme.tokens.textPrimary, .14, activeTheme.tokens.surfaceCard);
	const inactiveTab = mixHexSrgb(accent, .24, activeTheme.tokens.surfaceModal);
	const windowSurface = isDark ? "#f8fafc" : "#ffffff";
	const windowBorder = isDark ? null : mixHexSrgb(activeTheme.tokens.textPrimary, .12, "#ffffff");
	const dot = oklchToHex(clampRange(L + .04, .54, .72), C, (H + 12) % 360);
	const tile1 = oklchToHex(clampRange(L, .5, .66), C, (H - 14 + 360) % 360);
	const tile2 = oklchToHex(clampRange(L - .06, .45, .62), C, (H + 18) % 360);
	const tile3 = oklchToHex(clampRange(L - .14, .39, .54), C * .92, (H - 6 + 360) % 360);
	const tile4 = oklchToHex(clampRange(L + .04, .55, .7), C * .88, (H + 28) % 360);
	return {
		contrast: activeTheme.contrast,
		bgStart,
		bgEnd,
		squircleBorder,
		inactiveTab,
		windowSurface,
		windowBorder,
		dot,
		tiles: [
			tile1,
			tile2,
			tile3,
			tile4
		]
	};
}
// src/platform/toolbarIcon.ts
function drawRoundedRectPath(ctx, x, y, w, h, r) {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.lineTo(x + w - radius, y);
	ctx.arcTo(x + w, y, x + w, y + radius, radius);
	ctx.lineTo(x + w, y + h - radius);
	ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
	ctx.lineTo(x + radius, y + h);
	ctx.arcTo(x, y + h, x, y + h - radius, radius);
	ctx.lineTo(x, y + radius);
	ctx.arcTo(x, y, x + radius, y, radius);
	ctx.closePath();
}
function drawTopRoundedTabPath(ctx, x, y, w, h, r) {
	const radius = Math.min(r, w / 2, h);
	ctx.beginPath();
	ctx.moveTo(x, y + radius);
	ctx.arcTo(x, y, x + radius, y, radius);
	ctx.lineTo(x + w - radius, y);
	ctx.arcTo(x + w, y, x + w, y + radius, radius);
	ctx.lineTo(x + w, y + h);
	ctx.lineTo(x, y + h);
	ctx.closePath();
}
function drawBrandLogoToCanvasContext(ctx, size, palette) {
	ctx.clearRect(0, 0, size, size);
	ctx.save();
	ctx.scale(size / 512, size / 512);
	const grad = ctx.createLinearGradient(256, 0, 256, 512);
	grad.addColorStop(0, palette.bgStart);
	grad.addColorStop(1, palette.bgEnd);
	drawRoundedRectPath(ctx, 0, 0, 512, 512, 112);
	ctx.fillStyle = grad;
	ctx.fill();
	if (palette.squircleBorder) {
		ctx.lineWidth = size <= 16 ? 20 : 12;
		ctx.strokeStyle = palette.squircleBorder;
		ctx.stroke();
	}
	drawRoundedRectPath(ctx, 252, 96, 144, 76, 24);
	ctx.fillStyle = palette.inactiveTab;
	ctx.fill();
	drawTopRoundedTabPath(ctx, 116, 96, 140, 64, 24);
	ctx.fillStyle = palette.windowSurface;
	ctx.fill();
	ctx.beginPath();
	ctx.arc(152, 130, 14, 0, Math.PI * 2);
	ctx.fillStyle = palette.dot;
	ctx.fill();
	drawRoundedRectPath(ctx, 92, 160, 328, 256, 34);
	ctx.fillStyle = palette.windowSurface;
	ctx.fill();
	if (palette.windowBorder) {
		ctx.lineWidth = 8;
		ctx.strokeStyle = palette.windowBorder;
		ctx.stroke();
	}
	const tileCoords = [
		[
			152,
			187,
			palette.tiles[0]
		],
		[
			268,
			187,
			palette.tiles[1]
		],
		[
			152,
			299,
			palette.tiles[2]
		],
		[
			268,
			299,
			palette.tiles[3]
		]
	];
	for (const [tx, ty, color] of tileCoords) {
		drawRoundedRectPath(ctx, tx, ty, 92, 92, 20);
		ctx.fillStyle = color;
		ctx.fill();
	}
	ctx.restore();
}
function renderIconImageData(size, palette) {
	try {
		if (typeof OffscreenCanvas !== "undefined") {
			const ctx = new OffscreenCanvas(size, size).getContext("2d");
			if (ctx) {
				drawBrandLogoToCanvasContext(ctx, size, palette);
				return ctx.getImageData(0, 0, size, size);
			}
		}
		if (typeof document !== "undefined") {
			const canvas = document.createElement("canvas");
			canvas.width = size;
			canvas.height = size;
			const ctx = canvas.getContext("2d");
			if (ctx) {
				drawBrandLogoToCanvasContext(ctx, size, palette);
				return ctx.getImageData(0, 0, size, size);
			}
		}
	} catch {
		return null;
	}
	return null;
}
/**
* Dynamically recolor the MV3 browser toolbar icon (`16x16` & `32x32`) via `chrome.action.setIcon`.
* Safe no-op in regular web preview where `chrome.action.setIcon` is absent.
*/
async function syncExtensionToolbarIcon(themePalette) {
	const g = globalThis;
	const setIcon = g.chrome?.action?.setIcon;
	if (typeof setIcon !== "function") return false;
	const img16 = renderIconImageData(16, themePalette);
	const img32 = renderIconImageData(32, themePalette);
	if (!img16 || !img32) return false;
	return new Promise((resolve) => {
		try {
			const maybePromise = setIcon({ imageData: {
				16: img16,
				32: img32
			} }, () => resolve(!g.chrome?.runtime?.lastError));
			if (maybePromise && typeof maybePromise.then === "function") maybePromise.then(() => resolve(true)).catch(() => resolve(false));
		} catch {
			resolve(false);
		}
	});
}
// src/themes/applyTheme.ts
var THEME_BASE_HEX = {
	"macos-light": "#e0f2fe",
	"macos-dark": "#0f172a",
	"amoled-obsidian": "#000000",
	"nordic-frost": "#2e3440",
	"sonoma-dusk": "#2a1829",
	evergreen: "#111c18",
	"midnight-indigo": "#0d1026",
	"warm-paper": "#f7f2e7",
	"graphite-mono": "#18181b"
};
var WALLPAPER_BASE_HEX = {
	"sequoia-twilight": {
		hex: "#0f172a",
		contrast: "dark"
	},
	"sequoia-day": {
		hex: "#e0f2fe",
		contrast: "light"
	},
	"amoled-obsidian": {
		hex: "#000000",
		contrast: "dark"
	},
	"nordic-frost": {
		hex: "#2e3440",
		contrast: "dark"
	},
	"sonoma-dusk": {
		hex: "#2a1829",
		contrast: "dark"
	},
	"evergreen-forest": {
		hex: "#111c18",
		contrast: "dark"
	},
	"midnight-indigo": {
		hex: "#0d1026",
		contrast: "dark"
	},
	"warm-paper": {
		hex: "#f7f2e7",
		contrast: "light"
	},
	"cupertino-slate": {
		hex: "#18181b",
		contrast: "dark"
	}
};
/**
* Resolve fast-boot solid fallback hex, layered SVG + gradient backgroundImage, and contrast mode.
* Strictly disables abstract pattern overlays in solid color or custom photo modes.
*/
function resolveBootBackgroundInfo(activeTheme, settings) {
	const selectedWallpaperPreset = WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId) || WALLPAPER_PRESETS[0];
	if (settings.wallpaperType === "solid" && !settings.syncWallpaperWithTheme) {
		const cleanSolid = typeof settings.solidColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(settings.solidColor.trim()) ? settings.solidColor.trim() : THEME_BASE_HEX[activeTheme.id] || "#0f172a";
		const hex = cleanSolid.replace("#", "");
		let contrast = activeTheme.contrast;
		if (hex.length === 3 || hex.length === 6) {
			const fullHex = hex.length === 3 ? hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2] : hex;
			const r = parseInt(fullHex.slice(0, 2), 16);
			const g = parseInt(fullHex.slice(2, 4), 16);
			const b = parseInt(fullHex.slice(4, 6), 16);
			contrast = (r * 299 + g * 587 + b * 114) / 1e3 >= 155 ? "light" : "dark";
		}
		return {
			bgColor: cleanSolid,
			backgroundImage: "none",
			bgCss: cleanSolid,
			contrast,
			hasAbstractTexture: false
		};
	}
	const useThemeGradient = settings.syncWallpaperWithTheme && settings.wallpaperType !== "custom";
	const baseGradient = useThemeGradient ? activeTheme.wallpaperGradient : selectedWallpaperPreset.cssGradient;
	const presetMeta = WALLPAPER_BASE_HEX[selectedWallpaperPreset.id];
	const bgColor = useThemeGradient ? THEME_BASE_HEX[activeTheme.id] || "#0f172a" : presetMeta?.hex || THEME_BASE_HEX[activeTheme.id] || "#0f172a";
	const contrast = useThemeGradient ? activeTheme.contrast : presetMeta?.contrast || activeTheme.contrast;
	const effectiveIntensity = settings.wallpaperType === "custom" ? "off" : settings.themeTextureIntensity || "soft";
	const backgroundImage = composeWallpaperBackgroundImage({
		baseGradient,
		abstractId: resolveAbstractThemeId({
			themeId: settings.theme,
			wallpaperId: selectedWallpaperPreset.id,
			syncWallpaperWithTheme: settings.syncWallpaperWithTheme
		}),
		contrast: activeTheme.contrast,
		intensity: effectiveIntensity
	});
	return {
		bgColor,
		backgroundImage,
		bgCss: backgroundImage,
		contrast,
		hasAbstractTexture: effectiveIntensity !== "off"
	};
}
/**
* Apply all active theme CSS custom properties and `.dark` class to `document.documentElement`.
* Shared between the main New Tab desktop (`AppContext`) and the toolbar Popup (`PopupApp`).
*/
function applyThemeCssVariablesToDocument(activeTheme, settings) {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	const { tokens } = activeTheme;
	const accentTokens = resolveAccentTokens(activeTheme, settings.accentColor, settings.customAccentColor);
	const desktopTokens = resolveDesktopTextTokens({
		theme: activeTheme,
		desktopTextColorMode: settings.desktopTextColorMode,
		wallpaperType: settings.wallpaperType,
		wallpaperId: settings.wallpaperId,
		solidColor: settings.solidColor,
		syncWallpaperWithTheme: settings.syncWallpaperWithTheme
	});
	const bootInfo = resolveBootBackgroundInfo(activeTheme, settings);
	root.lang = settings.language;
	root.dataset.theme = activeTheme.id;
	root.dataset.themeMode = settings.theme;
	root.dataset.contrast = activeTheme.contrast;
	root.style.backgroundColor = bootInfo.bgColor;
	root.style.backgroundImage = bootInfo.backgroundImage;
	root.style.backgroundSize = "cover";
	root.style.backgroundPosition = "center";
	root.style.backgroundRepeat = "no-repeat";
	root.style.backgroundAttachment = "fixed";
	if (activeTheme.contrast === "dark") root.classList.add("dark");
	else root.classList.remove("dark");
	try {
		if (typeof window !== "undefined" && window.localStorage) {
			window.localStorage.setItem("nexus_tab_boot_bg", JSON.stringify({
				backgroundColor: bootInfo.bgColor,
				backgroundImage: bootInfo.backgroundImage,
				contrast: activeTheme.contrast
			}));
			window.localStorage.setItem("nexus_tab_boot_bg_css", bootInfo.bgCss);
			window.localStorage.setItem("nexus_tab_boot_contrast", activeTheme.contrast);
		}
	} catch {}
	root.style.setProperty("--bg-wallpaper", bootInfo.bgCss);
	root.style.setProperty("--bg-wallpaper-color", bootInfo.bgColor);
	root.style.setProperty("--bg-wallpaper-image", bootInfo.backgroundImage);
	root.style.setProperty("--surface-modal", tokens.surfaceModal);
	root.style.setProperty("--surface-sidebar", tokens.surfaceSidebar);
	root.style.setProperty("--surface-card", tokens.surfaceCard);
	root.style.setProperty("--surface-input", tokens.surfaceInput);
	root.style.setProperty("--surface-hover", tokens.surfaceHover);
	root.style.setProperty("--surface-active", tokens.surfaceActive);
	root.style.setProperty("--text-primary", tokens.textPrimary);
	root.style.setProperty("--text-secondary", tokens.textSecondary);
	root.style.setProperty("--text-muted", tokens.textMuted);
	root.style.setProperty("--border-subtle", tokens.borderSubtle);
	root.style.setProperty("--border-strong", tokens.borderStrong);
	root.style.setProperty("--glass-opacity", String(settings.panelOpacity));
	root.style.setProperty("--glass-rgb", tokens.glassRgb);
	root.style.setProperty("--glass-bg-elevated", tokens.glassBgElevated);
	root.style.setProperty("--glass-border", tokens.glassBorder);
	root.style.setProperty("--glass-border-subtle", tokens.glassBorderSubtle);
	root.style.setProperty("--glass-text", tokens.glassText);
	root.style.setProperty("--glass-text-muted", tokens.glassTextMuted);
	root.style.setProperty("--tile-bg", tokens.tileBg);
	root.style.setProperty("--tile-border", tokens.tileBorder);
	root.style.setProperty("--tile-shadow", tokens.tileShadow);
	root.style.setProperty("--panel-shadow", tokens.panelShadow);
	root.style.setProperty("--accent", accentTokens.accent);
	root.style.setProperty("--accent-color", accentTokens.accent);
	root.style.setProperty("--accent-hover", accentTokens.accentHover);
	root.style.setProperty("--accent-soft", accentTokens.accentSoft);
	root.style.setProperty("--accent-contrast", accentTokens.accentContrast);
	root.style.setProperty("--accent-text", accentTokens.accentText);
	root.style.setProperty("--desktop-text", desktopTokens.desktopText);
	root.style.setProperty("--desktop-text-muted", desktopTokens.desktopTextMuted);
	root.style.setProperty("--desktop-text-shadow", desktopTokens.desktopTextShadow);
	root.style.setProperty("--desktop-control-bg", desktopTokens.desktopControlBg);
	root.style.setProperty("--desktop-control-hover-bg", desktopTokens.desktopControlHoverBg);
	root.style.setProperty("--calc-btn-bg", tokens.calcBtnBg);
	root.style.setProperty("--calc-btn-fn-bg", tokens.calcBtnFnBg);
	root.style.setProperty("--calc-btn-op-bg", accentTokens.accent);
	root.style.setProperty("--scrollbar-thumb", tokens.scrollbarThumb);
	syncExtensionToolbarIcon(resolveBrandLogoPalette(activeTheme, settings.accentColor, settings.customAccentColor));
}
// src/platform/imageUtils.ts
/**
* Strict image upload validation & client-side Canvas compression utility.
* - Blocks `image/svg+xml` (which can embed executable `<script>` payloads) and non-image files.
* - Enforces an 8 MB maximum raw file upload size.
* - Compresses custom bookmark icons to max 128×128 px and custom desktop wallpapers
*   with original aspect ratio preserved (longest side capped at 2560 px, no forced crop)
*   to prevent `QuotaExceededError` in `localStorage` / `chrome.storage.local`.
*/
var ALLOWED_IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
	"image/png",
	"image/jpeg",
	"image/webp"
]);
function validateImageFile(file) {
	if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) return {
		valid: false,
		error: "invalid_mime"
	};
	if (file.size > 8388608) return {
		valid: false,
		error: "file_too_large"
	};
	return { valid: true };
}
/**
* Verify that a stored Data URL is strictly a safe raster image (`png`, `jpeg`, or `webp`)
* and never `data:image/svg+xml` or `data:text/html`.
*/
function isSafeRasterDataUrl(value) {
	if (typeof value !== "string") return false;
	return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(value.trim());
}
/**
* Compute uniform scaled dimensions that strictly preserve the original aspect ratio
* without forcing 16:9 or square cropping.
*/
function computeScaledDimensions(srcWidth, srcHeight, maxWidth, maxHeight) {
	const safeW = Math.max(1, srcWidth);
	const safeH = Math.max(1, srcHeight);
	const scale = Math.min(1, maxWidth / safeW, maxHeight / safeH);
	return {
		width: Math.max(1, Math.round(safeW * scale)),
		height: Math.max(1, Math.round(safeH * scale))
	};
}
/**
* Resize and compress a validated image File using an HTMLCanvasElement.
*/
function compressImageFile(file, options) {
	return new Promise((resolve, reject) => {
		const check = validateImageFile(file);
		if (!check.valid) {
			reject(new Error(check.error));
			return;
		}
		const reader = new FileReader();
		reader.onerror = () => reject(/* @__PURE__ */ new Error("decode_failed"));
		reader.onload = () => {
			if (typeof reader.result !== "string") {
				reject(/* @__PURE__ */ new Error("decode_failed"));
				return;
			}
			const img = new Image();
			img.onerror = () => reject(/* @__PURE__ */ new Error("decode_failed"));
			img.onload = () => {
				const { width: targetW, height: targetH } = computeScaledDimensions(Math.max(1, img.naturalWidth || img.width), Math.max(1, img.naturalHeight || img.height), options.maxWidth, options.maxHeight);
				const canvas = document.createElement("canvas");
				canvas.width = targetW;
				canvas.height = targetH;
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					reject(/* @__PURE__ */ new Error("decode_failed"));
					return;
				}
				ctx.drawImage(img, 0, 0, targetW, targetH);
				const quality = options.quality ?? .85;
				let dataUrl = canvas.toDataURL(options.outputMime, quality);
				if (!isSafeRasterDataUrl(dataUrl)) dataUrl = canvas.toDataURL("image/jpeg", quality);
				resolve(dataUrl);
			};
			img.src = reader.result;
		};
		reader.readAsDataURL(file);
	});
}
// src/platform/proxyAdapter.ts
var LOCAL_PROXY_HOST = "127.0.0.1";
var LOCAL_PROXY_BYPASS_LIST = [
	"127.0.0.1",
	"localhost",
	"<local>"
];
function getChromeProxySettingsApi() {
	const g = globalThis;
	if (g.chrome?.proxy?.settings && typeof g.chrome.proxy.settings.get === "function" && typeof g.chrome.proxy.settings.set === "function") return g.chrome.proxy.settings;
	return null;
}
function getChromeLastErrorMessage$1() {
	return globalThis.chrome?.runtime?.lastError?.message ?? null;
}
var webPreviewProxyActive = false;
function sanitizeDpiPort(raw, fallback = 1080) {
	const parsed = typeof raw === "number" ? raw : Number(raw);
	if (!Number.isFinite(parsed)) return fallback;
	const rounded = Math.round(parsed);
	if (rounded < 1) return 1;
	if (rounded > 65535) return 65535;
	return rounded;
}
function normalizeDpiProtocol(raw, fallback = "SOCKS5") {
	if (raw === "HTTP" || raw === "SOCKS5") return raw;
	return fallback;
}
/**
* Build Chrome `chrome.proxy.settings` fixed_servers config strictly locked to `127.0.0.1`.
*/
function buildLocalProxyConfig(protocol, port) {
	const safeProtocol = normalizeDpiProtocol(protocol);
	const safePort = sanitizeDpiPort(port);
	return {
		mode: "fixed_servers",
		rules: {
			singleProxy: {
				scheme: safeProtocol === "HTTP" ? "http" : "socks5",
				host: LOCAL_PROXY_HOST,
				port: safePort
			},
			bypassList: [...LOCAL_PROXY_BYPASS_LIST]
		}
	};
}
/**
* Inspect `chrome.proxy.settings.get` payload and verify whether our local `127.0.0.1` proxy is active.
*/
function isLocalProxyActiveFromDetails(detailsValue) {
	if (typeof detailsValue !== "object" || detailsValue === null) return { active: false };
	const val = detailsValue;
	if (val.mode !== "fixed_servers") return { active: false };
	const single = val.rules?.singleProxy;
	if (!single || single.host !== "127.0.0.1") return { active: false };
	return {
		active: true,
		protocol: single.scheme === "http" ? "HTTP" : "SOCKS5",
		port: sanitizeDpiPort(single.port, 1080)
	};
}
async function getLocalProxyStatus() {
	const proxyApi = getChromeProxySettingsApi();
	if (!proxyApi) return {
		active: webPreviewProxyActive,
		isExtensionApi: false
	};
	return new Promise((resolve) => {
		try {
			proxyApi.get({ incognito: false }, (details) => {
				if (getChromeLastErrorMessage$1()) {
					resolve({
						active: false,
						isExtensionApi: true
					});
					return;
				}
				const parsed = isLocalProxyActiveFromDetails(details?.value);
				resolve({
					active: parsed.active,
					isExtensionApi: true,
					protocol: parsed.protocol,
					port: parsed.port
				});
			});
		} catch {
			resolve({
				active: false,
				isExtensionApi: true
			});
		}
	});
}
async function enableLocalDpiProxy(protocol, port) {
	const config = buildLocalProxyConfig(protocol, port);
	const proxyApi = getChromeProxySettingsApi();
	if (!proxyApi) {
		webPreviewProxyActive = true;
		return {
			ok: true,
			active: true,
			isExtensionApi: false
		};
	}
	return new Promise((resolve) => {
		try {
			proxyApi.set({
				value: config,
				scope: "regular"
			}, () => {
				if (getChromeLastErrorMessage$1()) {
					resolve({
						ok: false,
						active: false,
						isExtensionApi: true
					});
					return;
				}
				resolve({
					ok: true,
					active: true,
					isExtensionApi: true
				});
			});
		} catch {
			resolve({
				ok: false,
				active: false,
				isExtensionApi: true
			});
		}
	});
}
async function disableLocalDpiProxy() {
	const proxyApi = getChromeProxySettingsApi();
	if (!proxyApi) {
		webPreviewProxyActive = false;
		return {
			ok: true,
			active: false,
			isExtensionApi: false
		};
	}
	return new Promise((resolve) => {
		try {
			proxyApi.set({
				value: { mode: "direct" },
				scope: "regular"
			}, () => {
				if (getChromeLastErrorMessage$1()) {
					resolve({
						ok: false,
						active: true,
						isExtensionApi: true
					});
					return;
				}
				resolve({
					ok: true,
					active: false,
					isExtensionApi: true
				});
			});
		} catch {
			resolve({
				ok: false,
				active: false,
				isExtensionApi: true
			});
		}
	});
}
// src/utils/workspaceCrypto.ts
var PBKDF2_ITERATIONS = 21e4;
var AUTO_LOCK_IDLE_MS = 6e5;
var BASE64_CHUNK_SIZE = 8192;
var FORBIDDEN_PROTO_KEYS$1 = /* @__PURE__ */ new Set([
	"__proto__",
	"constructor",
	"prototype"
]);
var InvalidPinError = class extends Error {
	constructor(message = "Invalid workspace PIN") {
		super(message);
		this.name = "InvalidPinError";
	}
};
function getSubtleCrypto() {
	const cryptoApi = globalThis.crypto;
	if (!cryptoApi || !cryptoApi.subtle) throw new Error("Web Crypto API is not available in this environment");
	return cryptoApi.subtle;
}
function getRandomBytes(length) {
	const cryptoApi = globalThis.crypto;
	if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") throw new Error("Web Crypto CSPRNG is not available in this environment");
	const buffer = new ArrayBuffer(length);
	const bytes = new Uint8Array(buffer);
	cryptoApi.getRandomValues(bytes);
	return bytes;
}
/**
* Chunk-safe Uint8Array -> Base64 conversion that never overflows the JS call stack
* regardless of payload byte size.
*/
function bytesToBase64(bytes) {
	let binary = "";
	for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
		const slice = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
		let chunk = "";
		for (let i = 0; i < slice.length; i += 1) chunk += String.fromCharCode(slice[i]);
		binary += chunk;
	}
	return btoa(binary);
}
/**
* Strict Base64 -> Uint8Array decoder backed by a fresh ArrayBuffer.
*/
function base64ToBytes(base64) {
	if (typeof base64 !== "string" || base64.trim().length === 0) throw new InvalidPinError("Malformed encrypted payload");
	let binary;
	try {
		binary = atob(base64.trim());
	} catch {
		throw new InvalidPinError("Malformed encrypted payload");
	}
	const buffer = new ArrayBuffer(binary.length);
	const bytes = new Uint8Array(buffer);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}
function toArrayBufferCopy(bytes) {
	const buf = new ArrayBuffer(bytes.byteLength);
	const out = new Uint8Array(buf);
	out.set(bytes);
	return out;
}
function isPlainRecord$1(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const proto = Object.getPrototypeOf(value);
	return proto === null || proto === Object.prototype;
}
function sanitizeDecryptedBookmark(raw, idx) {
	if (!isPlainRecord$1(raw) || raw.type !== "bookmark") return null;
	const safeUrl = sanitizeHttpUrl(typeof raw.url === "string" ? raw.url : "");
	if (!safeUrl) return null;
	const id = typeof raw.id === "string" && raw.id.trim().length > 0 ? raw.id.trim().slice(0, 80) : `bm-dec-${idx}`;
	const title = typeof raw.title === "string" && raw.title.trim().length > 0 ? raw.title.trim().slice(0, 120) : safeUrl;
	const customIcon = isSafeRasterDataUrl(raw.customIcon) ? raw.customIcon : void 0;
	const brandColor = typeof raw.brandColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(raw.brandColor.trim()) ? raw.brandColor.trim() : void 0;
	return {
		id,
		type: "bookmark",
		title,
		url: safeUrl,
		customIcon,
		iconMode: customIcon ? "custom" : "auto",
		brandColor
	};
}
function sanitizeDecryptedItems(rawItems) {
	if (!Array.isArray(rawItems)) return [];
	const items = [];
	rawItems.forEach((raw, idx) => {
		if (!isPlainRecord$1(raw)) return;
		if (raw.type === "bookmark") {
			const bm = sanitizeDecryptedBookmark(raw, idx);
			if (bm) items.push(bm);
		} else if (raw.type === "folder") {
			const childrenRaw = Array.isArray(raw.children) ? raw.children : [];
			const children = [];
			childrenRaw.forEach((cRaw, cIdx) => {
				const bm = sanitizeDecryptedBookmark(cRaw, cIdx);
				if (bm) children.push(bm);
			});
			if (children.length > 0) {
				const folder = {
					id: typeof raw.id === "string" && raw.id.trim().length > 0 ? raw.id.trim().slice(0, 80) : `fld-dec-${idx}`,
					type: "folder",
					title: typeof raw.title === "string" && raw.title.trim().length > 0 ? raw.title.trim().slice(0, 80) : "Folder",
					children
				};
				items.push(folder);
			}
		}
	});
	return items;
}
function isValidEncryptedPayload(raw) {
	if (!isPlainRecord$1(raw)) return false;
	return typeof raw.salt === "string" && raw.salt.trim().length > 0 && typeof raw.iv === "string" && raw.iv.trim().length > 0 && typeof raw.ciphertext === "string" && raw.ciphertext.trim().length > 0;
}
/**
* Derive a non-extractable 256-bit AES-GCM CryptoKey from a user PIN and 16-byte salt
* using PBKDF2-HMAC-SHA256 (210,000 iterations).
*/
async function deriveKey(pin, salt) {
	if (typeof pin !== "string" || pin.length < 4) throw new InvalidPinError(`PIN must be at least 4 characters`);
	const subtle = getSubtleCrypto();
	const pinBytes = toArrayBufferCopy(new TextEncoder().encode(pin));
	const saltBytes = toArrayBufferCopy(salt);
	const keyMaterial = await subtle.importKey("raw", pinBytes, { name: "PBKDF2" }, false, ["deriveKey"]);
	return subtle.deriveKey({
		name: "PBKDF2",
		salt: saltBytes,
		iterations: PBKDF2_ITERATIONS,
		hash: "SHA-256"
	}, keyMaterial, {
		name: "AES-GCM",
		length: 256
	}, false, ["encrypt", "decrypt"]);
}
/**
* Encrypt workspace Speed Dial items with fresh random 16-byte salt and 12-byte IV.
*/
async function encryptWorkspaceItems(items, pin) {
	if (typeof pin !== "string" || pin.length < 4) throw new InvalidPinError(`PIN must be at least 4 characters`);
	const subtle = getSubtleCrypto();
	const salt = getRandomBytes(16);
	const iv = getRandomBytes(12);
	const key = await deriveKey(pin, salt);
	const plaintext = toArrayBufferCopy(new TextEncoder().encode(JSON.stringify(items)));
	const cipherBuffer = await subtle.encrypt({
		name: "AES-GCM",
		iv
	}, key, plaintext);
	return {
		salt: bytesToBase64(salt),
		iv: bytesToBase64(iv),
		ciphertext: bytesToBase64(new Uint8Array(cipherBuffer))
	};
}
/**
* Decrypt an `EncryptedPayload` back into sanitized `SpeedDialItem[]`.
* Throws `InvalidPinError` whenever the PIN is incorrect or authentication fails.
*/
async function decryptWorkspaceItems(payload, pin) {
	if (!isValidEncryptedPayload(payload) || typeof pin !== "string" || pin.length === 0) throw new InvalidPinError();
	const salt = base64ToBytes(payload.salt);
	const iv = base64ToBytes(payload.iv);
	const ciphertext = base64ToBytes(payload.ciphertext);
	if (salt.byteLength !== 16 || iv.byteLength !== 12 || ciphertext.byteLength === 0) throw new InvalidPinError("Invalid encrypted payload format");
	const subtle = getSubtleCrypto();
	let key;
	try {
		key = await deriveKey(pin, salt);
	} catch (err) {
		if (err instanceof InvalidPinError) throw err;
		throw new InvalidPinError();
	}
	let decryptedBuffer;
	try {
		decryptedBuffer = await subtle.decrypt({
			name: "AES-GCM",
			iv
		}, key, ciphertext);
	} catch {
		throw new InvalidPinError();
	}
	try {
		const jsonText = new TextDecoder("utf-8", { fatal: true }).decode(decryptedBuffer);
		const parsed = JSON.parse(jsonText, (k, value) => FORBIDDEN_PROTO_KEYS$1.has(k) ? void 0 : value);
		if (!Array.isArray(parsed)) throw new InvalidPinError("Corrupted workspace payload");
		return sanitizeDecryptedItems(parsed);
	} catch (err) {
		if (err instanceof InvalidPinError) throw err;
		throw new InvalidPinError("Corrupted workspace payload");
	}
}
// src/utils/radioUrl.ts
function isPrivateIpv4(octets) {
	const [a, b] = octets;
	if (a === 0 || a === 10 || a === 127) return true;
	if (a === 169 && b === 254) return true;
	if (a === 172 && b >= 16 && b <= 31) return true;
	if (a === 192 && b === 168) return true;
	if (a === 100 && b >= 64 && b <= 127) return true;
	return false;
}
/**
* Returns false for localhost, .local/.localhost, loopback, link-local, private RFC1918,
* CGNAT, and IPv6 ULA/link-local/loopback/IPv4-mapped-private hosts.
*/
function isPublicHttpHostname(rawHostname) {
	const host = (rawHostname || "").trim().toLowerCase().replace(/\.+$/, "");
	if (!host) return false;
	if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false;
	const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
	if (ipv4Match) {
		const octets = ipv4Match.slice(1).map(Number);
		if (octets.some((n) => n > 255)) return false;
		return !isPrivateIpv4(octets);
	}
	if (host.startsWith("[") && host.endsWith("]")) {
		const ip6 = host.slice(1, -1);
		if (ip6 === "::" || ip6 === "::1") return false;
		if (/^fe[89ab][0-9a-f]?:/i.test(ip6) || /^fe[89ab]:/i.test(ip6)) return false;
		if (/^f[cd][0-9a-f]{2}:/i.test(ip6)) return false;
		const mappedDotted = /^::ffff:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(ip6);
		if (mappedDotted) {
			const octets = mappedDotted.slice(1).map(Number);
			if (octets.some((n) => n > 255)) return false;
			return !isPrivateIpv4(octets);
		}
		const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(ip6);
		if (mappedHex) {
			const hi = parseInt(mappedHex[1], 16);
			const lo = parseInt(mappedHex[2], 16);
			return !isPrivateIpv4([
				hi >> 8 & 255,
				hi & 255,
				lo >> 8 & 255,
				lo & 255
			]);
		}
		if (/^::(0:)*0?$/i.test(ip6)) return false;
		return true;
	}
	if (!host.includes(".")) return false;
	return true;
}
/**
* Validates that a URL uses strictly http: or https:, carries no embedded credentials,
* targets a public host (no loopback/private/link-local addresses), and is well-formed.
*/
function sanitizeRadioUrl(raw) {
	if (typeof raw !== "string") return "";
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > 2048) return "";
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
		if (parsed.username || parsed.password) return "";
		if (!isPublicHttpHostname(parsed.hostname)) return "";
		return parsed.toString();
	} catch {
		return "";
	}
}
// src/utils/videoLoaderParser.ts
var WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
var DIRECT_VIDEO_RE = /\.(mp4|webm|m4v|mov|ogv)(\?|#|$)/i;
var DIRECT_AUDIO_RE = /\.(mp3|m4a|m4b|ogg|oga|opus|wav|flac|aac)(\?|#|$)/i;
/**
* Validates that a URL is strictly http:/https:, has no embedded credentials,
* and targets a public host (blocks localhost, loopback, RFC1918, link-local,
* CGNAT, and private IPv6).
*/
function isSafePublicMediaUrl(raw) {
	if (typeof raw !== "string") return false;
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > 2048) return false;
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
		if (parsed.username || parsed.password) return false;
		return isPublicHttpHostname(parsed.hostname);
	} catch {
		return false;
	}
}
/**
* Normalizes user-pasted media URLs (adds https:// when missing) and rejects unsafe schemes/hosts.
*/
function normalizeVideoInputUrl(raw) {
	if (typeof raw !== "string") return null;
	let s = raw.trim();
	if (!s || s.length > 2048) return null;
	if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
		if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null;
		s = `https://${s}`;
	}
	try {
		const parsed = new URL(s);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
		if (parsed.username || parsed.password) return null;
		if (!isPublicHttpHostname(parsed.hostname)) return null;
		return parsed.toString();
	} catch {
		return null;
	}
}
function detectMediaPlatform(rawUrl) {
	let host = "";
	try {
		host = new URL(rawUrl).hostname.toLowerCase();
	} catch {
		return "generic";
	}
	if (host.includes("tiktok.com")) return "tiktok";
	if (host.includes("instagram.com") || host.includes("cdninstagram.com")) return "instagram";
	if (host.includes("youtube.com") || host === "youtu.be" || host.endsWith(".youtu.be") || host.includes("googlevideo.com")) return "youtube";
	if (host.includes("suno.com") || host.includes("suno.ai")) return "suno";
	if (host.includes("vimeo.com")) return "vimeo";
	if (host === "x.com" || host.endsWith(".x.com") || host.includes("twitter.com")) return "x";
	if (host === "vk.com" || host.endsWith(".vk.com") || host.includes("vkvideo.ru")) return "vk";
	if (isDirectVideoUrl(rawUrl) || isDirectAudioUrl(rawUrl)) return "direct";
	return "generic";
}
function isDirectVideoUrl(url) {
	return DIRECT_VIDEO_RE.test(String(url || ""));
}
function isDirectAudioUrl(url) {
	return DIRECT_AUDIO_RE.test(String(url || ""));
}
function safeFilename(rawName, fallbackExt = ".mp4") {
	const cleanExt = /^\.[a-z0-9]{2,5}$/i.test(fallbackExt) ? fallbackExt.toLowerCase() : ".mp4";
	let base = String(rawName || "media").split(/[?#]/)[0].split(/[\\/]/).pop() || "media";
	base = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().slice(0, 110);
	if (!base) base = "media";
	const stem = base.replace(/\.[a-z0-9]{2,5}$/i, "");
	if (WINDOWS_RESERVED_RE.test(stem)) base = `_${base}`;
	if (!/\.[a-z0-9]{2,5}$/i.test(base)) base += cleanExt;
	return base;
}
/**
* Sanitizes a relative download subfolder inside Chrome Downloads.
* Prevents path traversal (..), drive letters (C:), reserved Windows names, and control chars.
*/
function sanitizeDownloadSubfolder(raw) {
	if (typeof raw !== "string") return "";
	return raw.replace(/\\/g, "/").split("/").map((seg) => seg.trim().replace(/^[a-zA-Z]:/, "").replace(/[<>:"|?*\u0000-\u001f]/g, "").replace(/^\.+|\.+$/g, "").trim()).filter((seg) => seg.length > 0 && seg !== "." && seg !== "..").slice(0, 4).map((seg) => WINDOWS_RESERVED_RE.test(seg) ? `_${seg}` : seg.slice(0, 40)).join("/");
}
function humanBytes(bytes) {
	const n = Number(bytes);
	if (!Number.isFinite(n) || n <= 0) return "";
	if (n < 1048576) return `${Math.max(1, Math.round(n / 1024))} KB`;
	if (n < 0x40000000) return `${(n / 1048576).toFixed(1)} MB`;
	return `${(n / 0x40000000).toFixed(2)} GB`;
}
// src/platform/storage.ts
var STORAGE_KEY = "nexus_tab_state_v1";
var FAST_CACHE_KEY = "nexus_tab_fast_cache";
var HAS_INITIALIZED_KEY = "nexus_tab_has_initialized";
var BOOT_BG_KEY = "nexus_tab_boot_bg";
var BOOT_BG_CSS_KEY = "nexus_tab_boot_bg_css";
var BOOT_CONTRAST_KEY = "nexus_tab_boot_contrast";
var FORBIDDEN_PROTO_KEYS = /* @__PURE__ */ new Set([
	"__proto__",
	"constructor",
	"prototype"
]);
function getChromeLocalStorage() {
	const g = globalThis;
	if (g.chrome && g.chrome.storage && g.chrome.storage.local) return g.chrome.storage.local;
	return null;
}
function hasChromeRuntimeLastError() {
	return Boolean(globalThis.chrome?.runtime?.lastError);
}
function isChromeExtensionEnv() {
	return getChromeLocalStorage() !== null;
}
function isPlainRecord(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const proto = Object.getPrototypeOf(value);
	return proto === null || proto === Object.prototype;
}
/**
* Strip `__proto__`, `constructor`, and `prototype` keys during `JSON.parse`
* to prevent prototype pollution from untrusted JSON backup files.
*/
function safeJsonParse(jsonString) {
	return JSON.parse(jsonString, (key, value) => {
		if (FORBIDDEN_PROTO_KEYS.has(key)) return;
		return value;
	});
}
function clampNum(val, min, max, fallback) {
	if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
	return Math.min(max, Math.max(min, val));
}
function sanitizeBookmarkTile(raw, idx) {
	if (!isPlainRecord(raw)) return null;
	if (raw.type !== "bookmark") return null;
	const safeUrl = sanitizeHttpUrl(typeof raw.url === "string" ? raw.url : "");
	if (!safeUrl) return null;
	const id = typeof raw.id === "string" && raw.id.trim().length > 0 ? raw.id.trim().slice(0, 80) : `bm-sanitized-${idx}`;
	const title = typeof raw.title === "string" && raw.title.trim().length > 0 ? raw.title.trim().slice(0, 120) : safeUrl;
	const customIcon = isSafeRasterDataUrl(raw.customIcon) ? raw.customIcon : void 0;
	const brandColor = typeof raw.brandColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(raw.brandColor.trim()) ? raw.brandColor.trim() : void 0;
	return {
		id,
		type: "bookmark",
		title,
		url: safeUrl,
		customIcon,
		iconMode: customIcon ? "custom" : "auto",
		brandColor
	};
}
function sanitizeSpeedDialItems(rawItems) {
	if (!Array.isArray(rawItems)) return [];
	const result = [];
	rawItems.forEach((raw, idx) => {
		if (!isPlainRecord(raw)) return;
		if (raw.type === "bookmark") {
			const bm = sanitizeBookmarkTile(raw, idx);
			if (bm) result.push(bm);
		} else if (raw.type === "folder") {
			const childrenRaw = Array.isArray(raw.children) ? raw.children : [];
			const children = [];
			childrenRaw.forEach((child, cIdx) => {
				const bm = sanitizeBookmarkTile(child, cIdx);
				if (bm) children.push(bm);
			});
			if (children.length > 0) {
				const folder = {
					id: typeof raw.id === "string" && raw.id.trim().length > 0 ? raw.id.trim().slice(0, 80) : `folder-sanitized-${idx}`,
					type: "folder",
					title: typeof raw.title === "string" && raw.title.trim().length > 0 ? raw.title.trim().slice(0, 80) : "Папка",
					children
				};
				result.push(folder);
			}
		}
	});
	return result;
}
function sanitizePosition(raw) {
	if (!isPlainRecord(raw)) return null;
	if (typeof raw.xPct === "number" && Number.isFinite(raw.xPct) && typeof raw.yPct === "number" && Number.isFinite(raw.yPct)) {
		const anchorX = raw.anchorX === "left" || raw.anchorX === "right" ? raw.anchorX : void 0;
		const anchorY = raw.anchorY === "top" || raw.anchorY === "bottom" ? raw.anchorY : void 0;
		const offsetX = typeof raw.offsetX === "number" && Number.isFinite(raw.offsetX) ? clampNum(raw.offsetX, 0, 1e4, 16) : void 0;
		const offsetY = typeof raw.offsetY === "number" && Number.isFinite(raw.offsetY) ? clampNum(raw.offsetY, 0, 1e4, 16) : void 0;
		return {
			xPct: clampNum(raw.xPct, 0, 98, 2),
			yPct: clampNum(raw.yPct, 0, 98, 8),
			...typeof raw.isManualPosition === "boolean" ? { isManualPosition: raw.isManualPosition } : {},
			...anchorX && offsetX !== void 0 ? {
				anchorX,
				offsetX
			} : {},
			...anchorY && offsetY !== void 0 ? {
				anchorY,
				offsetY
			} : {}
		};
	}
	return null;
}
/**
* Deeply validate and sanitize an untrusted object into a safe `NexusAppState`.
* Returns `null` if the root object is not a valid record or has no valid workspaces array.
*/
function sanitizeAppStateObject(raw, defaults = createDefaultAppState()) {
	if (!isPlainRecord(raw)) return null;
	if (!Array.isArray(raw.workspaces)) return null;
	const rawSchemaVersion = typeof raw.version === "number" && Number.isFinite(raw.version) ? raw.version : 1;
	const workspaces = [];
	raw.workspaces.forEach((wsRaw, wsIdx) => {
		if (!isPlainRecord(wsRaw)) return;
		const id = typeof wsRaw.id === "string" && wsRaw.id.trim().length > 0 ? wsRaw.id.trim().slice(0, 64) : `ws-${wsIdx + 1}`;
		const name = typeof wsRaw.name === "string" && wsRaw.name.trim().length > 0 ? wsRaw.name.trim().slice(0, 48) : `Пространство ${wsIdx + 1}`;
		const icon = typeof wsRaw.icon === "string" && wsRaw.icon.trim().length > 0 ? wsRaw.icon.trim().slice(0, 32) : "folder";
		if (id !== "ws-trash" && wsRaw.isProtected === true && isValidEncryptedPayload(wsRaw.encryptedPayload)) {
			const rawPayload = wsRaw.encryptedPayload;
			workspaces.push({
				id,
				name,
				icon,
				items: [],
				isProtected: true,
				encryptedPayload: {
					salt: rawPayload.salt.trim(),
					iv: rawPayload.iv.trim(),
					ciphertext: rawPayload.ciphertext.trim()
				}
			});
		} else {
			const items = sanitizeSpeedDialItems(wsRaw.items);
			workspaces.push({
				id,
				name,
				icon,
				items
			});
		}
	});
	if (workspaces.length === 0) return null;
	const activeWorkspaceId = typeof raw.activeWorkspaceId === "string" && workspaces.some((w) => w.id === raw.activeWorkspaceId) ? raw.activeWorkspaceId : workspaces[0].id;
	const sRaw = isPlainRecord(raw.settings) ? raw.settings : {};
	const defS = defaults.settings;
	const validWpTypes = [
		"gradient",
		"solid",
		"custom"
	];
	const validWpFits = [
		"contain-blur",
		"contain",
		"cover"
	];
	const validTileSizes = [
		"small",
		"medium",
		"large"
	];
	const validIconBackdropModes = ["borderless", "glass"];
	const validEngines = [
		"google",
		"yandex",
		"duckduckgo",
		"bing",
		"perplexity"
	];
	const customWallpaperDataUrl = isSafeRasterDataUrl(sRaw.customWallpaperDataUrl) ? sRaw.customWallpaperDataUrl : void 0;
	const requestedWpType = validWpTypes.includes(sRaw.wallpaperType) ? sRaw.wallpaperType : defS.wallpaperType;
	const settings = {
		theme: normalizeThemeId(sRaw.theme, defS.theme),
		accentColor: ACCENT_PRESET_IDS.includes(sRaw.accentColor) ? sRaw.accentColor : defS.accentColor,
		customAccentColor: typeof sRaw.customAccentColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(sRaw.customAccentColor.trim()) ? sRaw.customAccentColor.trim() : defS.customAccentColor,
		syncWallpaperWithTheme: typeof sRaw.syncWallpaperWithTheme === "boolean" ? sRaw.syncWallpaperWithTheme : defS.syncWallpaperWithTheme,
		themeTextureIntensity: [
			"off",
			"soft",
			"vivid"
		].includes(sRaw.themeTextureIntensity) ? sRaw.themeTextureIntensity : defS.themeTextureIntensity,
		desktopTextColorMode: DESKTOP_TEXT_COLOR_MODES.includes(sRaw.desktopTextColorMode) ? sRaw.desktopTextColorMode : defS.desktopTextColorMode,
		wallpaperType: requestedWpType === "custom" && !customWallpaperDataUrl ? "gradient" : requestedWpType,
		wallpaperId: typeof sRaw.wallpaperId === "string" && sRaw.wallpaperId.trim() ? sRaw.wallpaperId.trim().slice(0, 64) : defS.wallpaperId,
		solidColor: typeof sRaw.solidColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(sRaw.solidColor.trim()) ? sRaw.solidColor.trim() : defS.solidColor,
		customWallpaperDataUrl,
		wallpaperFit: validWpFits.includes(sRaw.wallpaperFit) ? sRaw.wallpaperFit : defS.wallpaperFit,
		wallpaperPositionX: Math.round(clampNum(sRaw.wallpaperPositionX, 0, 100, defS.wallpaperPositionX)),
		wallpaperPositionY: Math.round(clampNum(sRaw.wallpaperPositionY, 0, 100, defS.wallpaperPositionY)),
		wallpaperBlur: clampNum(sRaw.wallpaperBlur, 0, 24, defS.wallpaperBlur),
		wallpaperDim: clampNum(sRaw.wallpaperDim, 0, 70, defS.wallpaperDim),
		tileSize: validTileSizes.includes(sRaw.tileSize) ? sRaw.tileSize : defS.tileSize,
		iconBackdropMode: validIconBackdropModes.includes(sRaw.iconBackdropMode) ? sRaw.iconBackdropMode : defS.iconBackdropMode,
		columns: Math.round(clampNum(sRaw.columns, 4, 8, defS.columns)),
		gridGap: Math.round(clampNum(sRaw.gridGap, 16, 40, defS.gridGap)),
		panelOpacity: clampNum(sRaw.panelOpacity, .5, .95, defS.panelOpacity),
		animationsEnabled: typeof sRaw.animationsEnabled === "boolean" ? sRaw.animationsEnabled : defS.animationsEnabled,
		showLogo: typeof sRaw.showLogo === "boolean" ? sRaw.showLogo : defS.showLogo ?? true,
		showClock: typeof sRaw.showClock === "boolean" ? sRaw.showClock : defS.showClock ?? true,
		showTileDomain: typeof sRaw.showTileDomain === "boolean" ? sRaw.showTileDomain : defS.showTileDomain ?? true,
		showSearchBar: typeof sRaw.showSearchBar === "boolean" ? sRaw.showSearchBar : defS.showSearchBar,
		defaultSearchEngine: validEngines.includes(sRaw.defaultSearchEngine) ? sRaw.defaultSearchEngine : defS.defaultSearchEngine,
		openInNewTab: rawSchemaVersion < 3 ? true : typeof sRaw.openInNewTab === "boolean" ? sRaw.openInNewTab : defS.openInNewTab,
		switchToExistingTabForMessengers: typeof sRaw.switchToExistingTabForMessengers === "boolean" ? sRaw.switchToExistingTabForMessengers : defS.switchToExistingTabForMessengers,
		switchToExistingTabForBookmarks: typeof sRaw.switchToExistingTabForBookmarks === "boolean" ? sRaw.switchToExistingTabForBookmarks : defS.switchToExistingTabForBookmarks,
		autoFocusSearch: typeof sRaw.autoFocusSearch === "boolean" ? sRaw.autoFocusSearch : defS.autoFocusSearch,
		showTabManagerButton: typeof sRaw.showTabManagerButton === "boolean" ? sRaw.showTabManagerButton : defS.showTabManagerButton,
		refreshIntervalMinutes: [
			5,
			15,
			30,
			60
		].includes(Number(sRaw.refreshIntervalMinutes)) ? Number(sRaw.refreshIntervalMinutes) : defS.refreshIntervalMinutes,
		strictOfflineMode: typeof sRaw.strictOfflineMode === "boolean" ? sRaw.strictOfflineMode : defS.strictOfflineMode,
		showDpiButton: typeof sRaw.showDpiButton === "boolean" ? sRaw.showDpiButton : defS.showDpiButton,
		dpiProxyProtocol: normalizeDpiProtocol(sRaw.dpiProxyProtocol, defS.dpiProxyProtocol),
		dpiProxyPort: sanitizeDpiPort(sRaw.dpiProxyPort, defS.dpiProxyPort),
		openOnStartup: typeof sRaw.openOnStartup === "boolean" ? sRaw.openOnStartup : defS.openOnStartup,
		rememberOpenTabs: typeof sRaw.rememberOpenTabs === "boolean" ? sRaw.rememberOpenTabs : defS.rememberOpenTabs,
		language: normalizeLanguageCode(sRaw.language, defS.language)
	};
	const wRaw = isPlainRecord(raw.widgets) ? raw.widgets : {};
	const enRaw = isPlainRecord(wRaw.enabled) ? wRaw.enabled : {};
	const defW = defaults.widgets;
	const enabled = {
		weather: typeof enRaw.weather === "boolean" ? enRaw.weather : defW.enabled.weather,
		calculator: typeof enRaw.calculator === "boolean" ? enRaw.calculator : defW.enabled.calculator,
		notes: typeof enRaw.notes === "boolean" ? enRaw.notes : defW.enabled.notes,
		currency: typeof enRaw.currency === "boolean" ? enRaw.currency : defW.enabled.currency
	};
	const weatherRaw = isPlainRecord(wRaw.weather) ? wRaw.weather : {};
	const savedLocsRaw = Array.isArray(weatherRaw.savedLocations) ? weatherRaw.savedLocations : [];
	const savedLocations = [];
	savedLocsRaw.forEach((loc, idx) => {
		if (!isPlainRecord(loc)) return;
		if (typeof loc.city === "string" && loc.city.trim() && typeof loc.latitude === "number" && Number.isFinite(loc.latitude) && typeof loc.longitude === "number" && Number.isFinite(loc.longitude)) savedLocations.push({
			id: typeof loc.id === "string" && loc.id.trim() ? loc.id.trim().slice(0, 64) : `loc-${idx}`,
			city: loc.city.trim().slice(0, 80),
			admin1: typeof loc.admin1 === "string" ? loc.admin1.trim().slice(0, 80) : void 0,
			country: typeof loc.country === "string" ? loc.country.trim().slice(0, 80) : "",
			countryCode: typeof loc.countryCode === "string" ? loc.countryCode.trim().slice(0, 4).toUpperCase() : void 0,
			latitude: clampNum(loc.latitude, -90, 90, 55.7558),
			longitude: clampNum(loc.longitude, -180, 180, 37.6173)
		});
	});
	const displayMode = weatherRaw.displayMode === "mini" || weatherRaw.displayMode === "full" ? weatherRaw.displayMode : defW.weather.displayMode;
	const weather = {
		city: typeof weatherRaw.city === "string" && weatherRaw.city.trim() ? weatherRaw.city.trim().slice(0, 80) : defW.weather.city,
		country: typeof weatherRaw.country === "string" ? weatherRaw.country.trim().slice(0, 80) : defW.weather.country,
		countryCode: typeof weatherRaw.countryCode === "string" ? weatherRaw.countryCode.trim().slice(0, 4).toUpperCase() : defW.weather.countryCode,
		admin1: typeof weatherRaw.admin1 === "string" ? weatherRaw.admin1.trim().slice(0, 80) : defW.weather.admin1,
		latitude: clampNum(weatherRaw.latitude, -90, 90, defW.weather.latitude),
		longitude: clampNum(weatherRaw.longitude, -180, 180, defW.weather.longitude),
		unit: weatherRaw.unit === "F" || weatherRaw.unit === "C" ? weatherRaw.unit : "C",
		useGeolocation: Boolean(weatherRaw.useGeolocation),
		savedLocations: savedLocations.length > 0 ? savedLocations : defW.weather.savedLocations,
		displayMode,
		position: sanitizePosition(weatherRaw.position)
	};
	const notesRaw = Array.isArray(wRaw.notes) ? wRaw.notes : defW.notes;
	const notes = [];
	notesRaw.slice(0, 100).forEach((n, idx) => {
		if (!isPlainRecord(n)) return;
		if (typeof n.content === "string") notes.push({
			id: typeof n.id === "string" && n.id.trim() ? n.id.trim().slice(0, 64) : `note-${idx}`,
			title: typeof n.title === "string" && n.title.trim() ? n.title.trim().slice(0, 80) : "Заметка",
			content: n.content.slice(0, 2e4),
			updatedAt: typeof n.updatedAt === "number" && Number.isFinite(n.updatedAt) ? n.updatedAt : Date.now()
		});
	});
	const calculatorHistory = (Array.isArray(wRaw.calculatorHistory) ? wRaw.calculatorHistory : []).filter((entry) => typeof entry === "string").slice(0, 20).map((s) => s.slice(0, 120));
	const currRaw = isPlainRecord(wRaw.currency) ? wRaw.currency : {};
	const currency = {
		baseCurrency: [
			"USD",
			"EUR",
			"RUB",
			"CNY"
		].includes(currRaw.baseCurrency) ? currRaw.baseCurrency : defW.currency.baseCurrency,
		trackedSymbols: defW.currency.trackedSymbols,
		defaultAmount: clampNum(currRaw.defaultAmount, 0, 1e9, defW.currency.defaultAmount)
	};
	const posRaw = isPlainRecord(wRaw.positions) ? wRaw.positions : {};
	const floatingIds = [
		"search",
		"weather",
		"calculator",
		"notes",
		"currency"
	];
	const positions = {};
	for (const fid of floatingIds) if (fid in posRaw) {
		const candidatePos = sanitizePosition(posRaw[fid]);
		if (fid === "search") positions.search = rawSchemaVersion >= 2 && candidatePos?.isManualPosition === true ? candidatePos : null;
		else positions[fid] = candidatePos;
	}
	const dockRaw = isPlainRecord(raw.messengerDock) ? raw.messengerDock : {};
	const defDock = defaults.messengerDock;
	const validDockSizes = [
		"compact",
		"normal",
		"large"
	];
	const validIconModes = [
		"svg",
		"custom",
		"favicon"
	];
	const validBuiltInIcons = [
		"whatsapp",
		"wechat",
		"telegram",
		"max",
		"chat",
		"phone",
		"mail",
		"community",
		"globe"
	];
	const validBgModes = ["solid", "glass"];
	const validSymbolModes = [
		"white",
		"dark",
		"accent",
		"custom"
	];
	const validPresetKeys = [
		"whatsapp",
		"wechat",
		"telegram",
		"max"
	];
	const dockItems = [];
	if (Array.isArray(dockRaw.items)) dockRaw.items.slice(0, 16).forEach((itemRaw, idx) => {
		if (!isPlainRecord(itemRaw)) return;
		const safeUrl = sanitizeHttpUrl(typeof itemRaw.url === "string" ? itemRaw.url : "");
		if (!safeUrl) return;
		const customIconDataUrl = isSafeRasterDataUrl(itemRaw.customIconDataUrl) ? itemRaw.customIconDataUrl : void 0;
		const requestedIconMode = validIconModes.includes(itemRaw.iconMode) ? itemRaw.iconMode : "svg";
		const iconMode = requestedIconMode === "custom" && !customIconDataUrl ? "svg" : requestedIconMode;
		const svgIconId = validBuiltInIcons.includes(itemRaw.svgIconId) ? itemRaw.svgIconId : "chat";
		const bgMode = validBgModes.includes(itemRaw.bgMode) ? itemRaw.bgMode : "solid";
		const bgColor = typeof itemRaw.bgColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(itemRaw.bgColor.trim()) ? itemRaw.bgColor.trim() : "#2AABEE";
		const symbolColorMode = validSymbolModes.includes(itemRaw.symbolColorMode) ? itemRaw.symbolColorMode : "white";
		const symbolColor = typeof itemRaw.symbolColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(itemRaw.symbolColor.trim()) ? itemRaw.symbolColor.trim() : "#FFFFFF";
		const presetKey = validPresetKeys.includes(itemRaw.presetKey) ? itemRaw.presetKey : void 0;
		dockItems.push({
			id: typeof itemRaw.id === "string" && itemRaw.id.trim().length > 0 ? itemRaw.id.trim().slice(0, 64) : `msg-${idx + 1}`,
			title: typeof itemRaw.title === "string" && itemRaw.title.trim().length > 0 ? itemRaw.title.trim().slice(0, 48) : "Messenger",
			url: safeUrl,
			enabled: typeof itemRaw.enabled === "boolean" ? itemRaw.enabled : true,
			iconMode,
			svgIconId,
			customIconDataUrl,
			bgMode,
			bgColor,
			symbolColorMode,
			symbolColor,
			isPreset: Boolean(itemRaw.isPreset),
			presetKey
		});
	});
	const messengerDock = {
		showDock: typeof dockRaw.showDock === "boolean" ? dockRaw.showDock : defDock.showDock,
		dockSize: validDockSizes.includes(dockRaw.dockSize) ? dockRaw.dockSize : defDock.dockSize,
		items: dockItems.length > 0 ? dockItems : defDock.items
	};
	const updatedAt = typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) && raw.updatedAt >= 0 ? raw.updatedAt : defaults.updatedAt ?? 0;
	const radioRaw = isPlainRecord(raw.radio) ? raw.radio : {};
	const defRadio = defaults.radio ?? createDefaultRadioConfig();
	const safeRadioHttp = (v) => sanitizeRadioUrl(v);
	const validRefreshHours = [
		24,
		48,
		72,
		96,
		168
	];
	const rawRefreshHours = Number(radioRaw.refreshIntervalHours);
	const radioFavorites = [];
	if (Array.isArray(radioRaw.favorites)) {
		const seenFavs = /* @__PURE__ */ new Set();
		for (const item of radioRaw.favorites) {
			if (!isPlainRecord(item)) continue;
			const uuid = typeof item.stationuuid === "string" ? item.stationuuid.trim().slice(0, 80) : "";
			if (!uuid || seenFavs.has(uuid)) continue;
			const url = safeRadioHttp(item.url);
			const urlResolved = safeRadioHttp(item.url_resolved);
			if (!url && !urlResolved) continue;
			seenFavs.add(uuid);
			radioFavorites.push({
				stationuuid: uuid,
				name: typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 120) : "Radio",
				countrycode: typeof item.countrycode === "string" ? item.countrycode.trim().toUpperCase().slice(0, 2) : "",
				country: typeof item.country === "string" ? item.country.trim().slice(0, 80) : "",
				tags: typeof item.tags === "string" ? item.tags.trim().slice(0, 160) : "",
				favicon: safeRadioHttp(item.favicon),
				url: url || urlResolved,
				url_resolved: urlResolved || url,
				homepage: safeRadioHttp(item.homepage),
				codec: typeof item.codec === "string" ? item.codec.trim().toUpperCase().slice(0, 16) : "",
				bitrate: typeof item.bitrate === "number" && Number.isFinite(item.bitrate) ? Math.max(0, Math.round(item.bitrate)) : 0,
				addedAt: typeof item.addedAt === "number" && Number.isFinite(item.addedAt) ? item.addedAt : Date.now()
			});
			if (radioFavorites.length >= 120) break;
		}
	}
	const radio = {
		enabled: typeof radioRaw.enabled === "boolean" ? radioRaw.enabled : defRadio.enabled,
		defaultVolume: clampNum(radioRaw.defaultVolume, 0, 1, defRadio.defaultVolume),
		autoRefresh: typeof radioRaw.autoRefresh === "boolean" ? radioRaw.autoRefresh : defRadio.autoRefresh,
		refreshIntervalHours: validRefreshHours.includes(rawRefreshHours) ? rawRefreshHours : defRadio.refreshIntervalHours,
		rememberLastCountry: typeof radioRaw.rememberLastCountry === "boolean" ? radioRaw.rememberLastCountry : defRadio.rememberLastCountry,
		showFavorites: typeof radioRaw.showFavorites === "boolean" ? radioRaw.showFavorites : defRadio.showFavorites,
		lastCountryCode: typeof radioRaw.lastCountryCode === "string" && /^[A-Za-z]{2}$/.test(radioRaw.lastCountryCode.trim()) ? radioRaw.lastCountryCode.trim().toUpperCase() : defRadio.lastCountryCode,
		lastStationUuid: typeof radioRaw.lastStationUuid === "string" && radioRaw.lastStationUuid.trim().length > 0 ? radioRaw.lastStationUuid.trim().slice(0, 80) : null,
		favorites: radioFavorites
	};
	const vlRaw = isPlainRecord(raw.videoLoader) ? raw.videoLoader : {};
	const defVl = defaults.videoLoader ?? createDefaultVideoLoaderConfig();
	let vlPos = null;
	if (isPlainRecord(vlRaw.position) && typeof vlRaw.position.x === "number" && Number.isFinite(vlRaw.position.x) && typeof vlRaw.position.y === "number" && Number.isFinite(vlRaw.position.y)) vlPos = {
		x: Math.max(0, Math.min(8e3, Math.round(vlRaw.position.x))),
		y: Math.max(0, Math.min(8e3, Math.round(vlRaw.position.y)))
	};
	const videoLoader = {
		enabled: typeof vlRaw.enabled === "boolean" ? vlRaw.enabled : defVl.enabled,
		theme: vlRaw.theme === "light" || vlRaw.theme === "dark" ? vlRaw.theme : defVl.theme,
		pinned: typeof vlRaw.pinned === "boolean" ? vlRaw.pinned : defVl.pinned,
		position: vlPos,
		downloadFolder: typeof vlRaw.downloadFolder === "string" ? sanitizeDownloadSubfolder(vlRaw.downloadFolder) : defVl.downloadFolder,
		saveAs: typeof vlRaw.saveAs === "boolean" ? vlRaw.saveAs : defVl.saveAs
	};
	return {
		version: defaults.version,
		updatedAt,
		settings,
		workspaces,
		activeWorkspaceId,
		widgets: {
			enabled,
			opacity: clampNum(wRaw.opacity, .45, .95, defW.opacity),
			weather,
			notes,
			calculatorHistory,
			currency,
			positions
		},
		messengerDock,
		radio,
		videoLoader
	};
}
/**
* Parse an untrusted JSON string (protected against prototype pollution) and sanitize its schema.
*/
function parseAndSanitizeAppState(jsonString, defaults = createDefaultAppState()) {
	try {
		return sanitizeAppStateObject(safeJsonParse(jsonString), defaults);
	} catch {
		return null;
	}
}
function getSystemPrefersDark() {
	try {
		if (typeof window !== "undefined" && typeof window.matchMedia === "function") return window.matchMedia("(prefers-color-scheme: dark)").matches;
	} catch {}
	return true;
}
/**
* Valid structural state with empty workspaces (`items: []`) and zero demo bookmarks.
* Used prior to async hydration when `nexus_tab_fast_cache` is absent, and whenever
* `hasInitialized === true` so demo presets are never accidentally injected again.
*/
function createEmptySkeletonAppState() {
	return {
		...createDefaultAppState(),
		updatedAt: 0,
		activeWorkspaceId: "ws-main",
		workspaces: [{
			id: "ws-main",
			name: "Главная",
			icon: "compass",
			items: []
		}, {
			id: TRASH_WORKSPACE_ID,
			name: "Корзина",
			icon: "trash",
			items: []
		}]
	};
}
function stripHeavyCustomWallpaper(state) {
	if (!state.settings.customWallpaperDataUrl) return state;
	return {
		...state,
		settings: {
			...state.settings,
			wallpaperType: state.settings.wallpaperType === "custom" ? "gradient" : state.settings.wallpaperType,
			customWallpaperDataUrl: void 0
		}
	};
}
/**
* Guarantee that every protected workspace (`isProtected: true`) is serialized
* with an empty plaintext `items: []` array, preserving only `encryptedPayload`.
*/
function stripProtectedWorkspaceItemsForStorage(state) {
	let changed = false;
	const sanitizedWorkspaces = state.workspaces.map((ws) => {
		if (ws.id !== "ws-trash" && ws.isProtected && isValidEncryptedPayload(ws.encryptedPayload)) {
			if (ws.items.length > 0) {
				changed = true;
				return {
					...ws,
					items: [],
					isProtected: true,
					encryptedPayload: ws.encryptedPayload
				};
			}
			return ws;
		}
		if (ws.isProtected || ws.encryptedPayload) {
			changed = true;
			const { isProtected: _p, encryptedPayload: _e, ...rest } = ws;
			return rest;
		}
		return ws;
	});
	if (!changed) return state;
	return {
		...state,
		workspaces: sanitizedWorkspaces
	};
}
/**
* Synchronously mirror lightweight snapshot & boot theme background tokens to `localStorage`
* so the next New Tab opens in 0ms with exact user bookmarks and zero theme flicker.
*/
function syncFastBootCaches(state, prefersDark = getSystemPrefersDark()) {
	try {
		if (typeof window === "undefined" || !window.localStorage) return;
		const storageSafeState = stripProtectedWorkspaceItemsForStorage(state);
		const concreteTheme = resolveConcreteTheme(storageSafeState.settings.theme, prefersDark);
		const bootInfo = resolveBootBackgroundInfo(concreteTheme, storageSafeState.settings);
		window.localStorage.setItem(BOOT_BG_KEY, JSON.stringify({
			backgroundColor: bootInfo.bgColor,
			backgroundImage: bootInfo.backgroundImage,
			contrast: concreteTheme.contrast
		}));
		window.localStorage.setItem(BOOT_BG_CSS_KEY, bootInfo.bgCss);
		window.localStorage.setItem(BOOT_CONTRAST_KEY, concreteTheme.contrast);
		window.localStorage.setItem(HAS_INITIALIZED_KEY, "true");
		try {
			window.localStorage.setItem(FAST_CACHE_KEY, JSON.stringify(storageSafeState));
		} catch {
			try {
				window.localStorage.setItem(FAST_CACHE_KEY, JSON.stringify(stripHeavyCustomWallpaper(storageSafeState)));
			} catch {}
		}
	} catch {}
}
/**
* Synchronously read and validate `nexus_tab_fast_cache` from `localStorage` for Frame-1 0ms render.
* Returns `null` if missing or invalid so the caller can withhold rendering tiles until async load finishes.
*/
function readFastCacheState() {
	try {
		if (typeof window === "undefined" || !window.localStorage) return null;
		const raw = window.localStorage.getItem(FAST_CACHE_KEY);
		if (!raw) return null;
		const sanitized = parseAndSanitizeAppState(raw, createEmptySkeletonAppState());
		if (!sanitized) return null;
		return {
			...sanitized,
			workspaces: ensureTrashWorkspace(sanitized.workspaces)
		};
	} catch {
		return null;
	}
}
async function loadAppState() {
	const skeletonFallback = createEmptySkeletonAppState();
	const chromeStore = getChromeLocalStorage();
	if (chromeStore) return new Promise((resolve) => {
		try {
			chromeStore.get([STORAGE_KEY, HAS_INITIALIZED_KEY], (res) => {
				const sanitized = sanitizeAppStateObject(res?.[STORAGE_KEY], skeletonFallback);
				if (sanitized) {
					const normalized = {
						...sanitized,
						workspaces: ensureTrashWorkspace(sanitized.workspaces)
					};
					if (res?.["nexus_tab_has_initialized"] !== true) try {
						chromeStore.set({ [HAS_INITIALIZED_KEY]: true });
					} catch {}
					syncFastBootCaches(normalized);
					resolve(normalized);
					return;
				}
				let alreadyInitialized = res?.[HAS_INITIALIZED_KEY] === true;
				if (!alreadyInitialized) try {
					if (typeof window !== "undefined" && window.localStorage?.getItem("nexus_tab_has_initialized") === "true") alreadyInitialized = true;
				} catch {}
				if (alreadyInitialized) {
					syncFastBootCaches(skeletonFallback);
					resolve(skeletonFallback);
					return;
				}
				const initialDefaults = createDefaultAppState();
				try {
					chromeStore.set({
						[STORAGE_KEY]: initialDefaults,
						[HAS_INITIALIZED_KEY]: true
					});
				} catch {}
				syncFastBootCaches(initialDefaults);
				resolve(initialDefaults);
			});
		} catch {
			resolve(skeletonFallback);
		}
	});
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const sanitized = parseAndSanitizeAppState(raw, skeletonFallback);
			if (sanitized) {
				const normalized = {
					...sanitized,
					workspaces: ensureTrashWorkspace(sanitized.workspaces)
				};
				syncFastBootCaches(normalized);
				return normalized;
			}
		}
		if (window.localStorage.getItem("nexus_tab_has_initialized") === "true") {
			syncFastBootCaches(skeletonFallback);
			return skeletonFallback;
		}
		const initialDefaults = createDefaultAppState();
		try {
			window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDefaults));
			window.localStorage.setItem(HAS_INITIALIZED_KEY, "true");
		} catch {}
		syncFastBootCaches(initialDefaults);
		return initialDefaults;
	} catch {
		return skeletonFallback;
	}
}
async function saveAppState(state) {
	const storageSafeState = stripProtectedWorkspaceItemsForStorage(state);
	syncFastBootCaches(storageSafeState);
	const chromeStore = getChromeLocalStorage();
	if (chromeStore) return new Promise((resolve) => {
		try {
			chromeStore.set({
				[STORAGE_KEY]: storageSafeState,
				[HAS_INITIALIZED_KEY]: true
			}, () => {
				if (hasChromeRuntimeLastError()) {
					const lighterState = stripHeavyCustomWallpaper(storageSafeState);
					chromeStore.set({
						[STORAGE_KEY]: lighterState,
						[HAS_INITIALIZED_KEY]: true
					}, () => {
						resolve({
							ok: false,
							quotaExceeded: true
						});
					});
					return;
				}
				resolve({
					ok: true,
					quotaExceeded: false
				});
			});
		} catch {
			resolve({
				ok: false,
				quotaExceeded: true
			});
		}
	});
	try {
		window.localStorage.setItem(HAS_INITIALIZED_KEY, "true");
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storageSafeState));
		return {
			ok: true,
			quotaExceeded: false
		};
	} catch {
		try {
			const lighterState = stripHeavyCustomWallpaper(storageSafeState);
			window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lighterState));
		} catch {}
		return {
			ok: false,
			quotaExceeded: true
		};
	}
}
function loadLocalCache(key) {
	try {
		const raw = window.localStorage.getItem(`nexus_cache_${key}`);
		if (!raw) return null;
		return safeJsonParse(raw);
	} catch {
		return null;
	}
}
function saveLocalCache(key, value) {
	try {
		window.localStorage.setItem(`nexus_cache_${key}`, JSON.stringify(value));
	} catch {}
}
// src/storage/autoBackup.ts
var AUTO_BACKUP_DEBOUNCE_MS = 2e3;
var DB_NAME = "nexus_tab_backup_handles";
var DB_VERSION = 1;
var STORE_NAME = "handles";
var BACKUP_HANDLE_KEY = "auto_backup_file";
function isFileSystemBackupSupported() {
	if (typeof window === "undefined") return false;
	return typeof window.showSaveFilePicker === "function" && typeof indexedDB !== "undefined";
}
function openHandlesDb() {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}
async function saveHandleToIndexedDb(handle) {
	const db = await openHandlesDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		tx.objectStore(STORE_NAME).put(handle, BACKUP_HANDLE_KEY);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error);
		};
	});
}
async function loadHandleFromIndexedDb() {
	if (typeof indexedDB === "undefined") return null;
	const db = await openHandlesDb();
	return new Promise((resolve) => {
		const req = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(BACKUP_HANDLE_KEY);
		req.onsuccess = () => {
			db.close();
			resolve(req.result ?? null);
		};
		req.onerror = () => {
			db.close();
			resolve(null);
		};
	});
}
async function clearHandleFromIndexedDb() {
	if (typeof indexedDB === "undefined") return;
	const db = await openHandlesDb();
	return new Promise((resolve) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		tx.objectStore(STORE_NAME).delete(BACKUP_HANDLE_KEY);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			resolve();
		};
	});
}
async function writeStateToHandle(handle, state) {
	const writable = await handle.createWritable();
	try {
		const safeState = stripProtectedWorkspaceItemsForStorage(state);
		const payload = JSON.stringify({
			...safeState,
			updatedAt: safeState.updatedAt || Date.now()
		}, null, 2);
		await writable.write(payload);
	} finally {
		await writable.close();
	}
}
async function getAutoBackupInfo() {
	if (!isFileSystemBackupSupported()) return {
		status: "unsupported",
		fileName: null,
		lastSavedAt: null
	};
	try {
		const handle = await loadHandleFromIndexedDb();
		if (!handle) return {
			status: "unconfigured",
			fileName: null,
			lastSavedAt: null
		};
		return {
			status: (typeof handle.queryPermission === "function" ? await handle.queryPermission({ mode: "readwrite" }) : "granted") === "granted" ? "active" : "needs-permission",
			fileName: handle.name || "nexus-tab-backup.json",
			lastSavedAt: null
		};
	} catch {
		return {
			status: "unconfigured",
			fileName: null,
			lastSavedAt: null
		};
	}
}
async function pickAutoBackupFileAndWrite(state) {
	if (!isFileSystemBackupSupported()) return null;
	const w = window;
	if (!w.showSaveFilePicker) return null;
	try {
		const handle = await w.showSaveFilePicker({
			suggestedName: "nexus-tab-backup.json",
			types: [{
				description: "Nexus Tab JSON Backup",
				accept: { "application/json": [".json"] }
			}]
		});
		await saveHandleToIndexedDb(handle);
		await writeStateToHandle(handle, state);
		return {
			status: "active",
			fileName: handle.name || "nexus-tab-backup.json",
			lastSavedAt: Date.now()
		};
	} catch (err) {
		if (err instanceof Error && err.name === "AbortError" || typeof err === "object" && err !== null && "name" in err && err.name === "AbortError") return null;
		return {
			status: "error",
			fileName: null,
			lastSavedAt: null
		};
	}
}
async function resumeAutoBackupPermissionAndWrite(state) {
	if (!isFileSystemBackupSupported()) return {
		status: "unsupported",
		fileName: null,
		lastSavedAt: null
	};
	try {
		const handle = await loadHandleFromIndexedDb();
		if (!handle) return {
			status: "unconfigured",
			fileName: null,
			lastSavedAt: null
		};
		if ((typeof handle.requestPermission === "function" ? await handle.requestPermission({ mode: "readwrite" }) : "granted") !== "granted") return {
			status: "needs-permission",
			fileName: handle.name || "nexus-tab-backup.json",
			lastSavedAt: null
		};
		await writeStateToHandle(handle, state);
		return {
			status: "active",
			fileName: handle.name || "nexus-tab-backup.json",
			lastSavedAt: Date.now()
		};
	} catch {
		return {
			status: "error",
			fileName: null,
			lastSavedAt: null
		};
	}
}
async function writeAutoBackupSilent(state) {
	if (!isFileSystemBackupSupported()) return {
		status: "unsupported",
		fileName: null,
		lastSavedAt: null
	};
	try {
		const handle = await loadHandleFromIndexedDb();
		if (!handle) return {
			status: "unconfigured",
			fileName: null,
			lastSavedAt: null
		};
		if ((typeof handle.queryPermission === "function" ? await handle.queryPermission({ mode: "readwrite" }) : "granted") !== "granted") return {
			status: "needs-permission",
			fileName: handle.name || "nexus-tab-backup.json",
			lastSavedAt: null
		};
		await writeStateToHandle(handle, state);
		return {
			status: "active",
			fileName: handle.name || "nexus-tab-backup.json",
			lastSavedAt: Date.now()
		};
	} catch {
		return {
			status: "error",
			fileName: null,
			lastSavedAt: null
		};
	}
}
async function disconnectAutoBackup() {
	await clearHandleFromIndexedDb();
	return {
		status: isFileSystemBackupSupported() ? "unconfigured" : "unsupported",
		fileName: null,
		lastSavedAt: null
	};
}
// src/storage/chromeSync.ts
var SYNC_META_KEY = "nexus_sync_meta";
var SYNC_CHUNK_PREFIX = "nexus_sync_";
var MAX_SYNC_CHUNK_BYTES = 7e3;
function getChromeSyncStorage() {
	const g = globalThis;
	if (g.chrome?.storage?.sync) return g.chrome.storage.sync;
	return null;
}
function getChromeLastErrorMessage() {
	return globalThis.chrome?.runtime?.lastError?.message ?? null;
}
function hasChromeSyncStorage() {
	return getChromeSyncStorage() !== null;
}
/**
* Strip heavy base64 images (custom wallpaper, uploaded bookmark icons, uploaded messenger icons)
* before writing to `chrome.storage.sync` so MV3 sync quotas are strictly respected.
*/
function stripHeavyAssetsForSync(state) {
	const storageSafe = stripProtectedWorkspaceItemsForStorage(state);
	return {
		...storageSafe,
		settings: {
			...storageSafe.settings,
			wallpaperType: storageSafe.settings.wallpaperType === "custom" ? "gradient" : storageSafe.settings.wallpaperType,
			customWallpaperDataUrl: void 0
		},
		workspaces: storageSafe.workspaces.map((ws) => ({
			...ws,
			items: ws.items.map((item) => {
				if (item.type === "bookmark") return {
					...item,
					customIcon: void 0,
					iconMode: "auto"
				};
				return {
					...item,
					children: item.children.map((child) => ({
						...child,
						customIcon: void 0,
						iconMode: "auto"
					}))
				};
			})
		})),
		messengerDock: {
			...storageSafe.messengerDock,
			items: storageSafe.messengerDock.items.map((item) => ({
				...item,
				customIconDataUrl: void 0,
				iconMode: item.iconMode === "custom" ? "svg" : item.iconMode
			}))
		}
	};
}
/**
* Split a serialized UTF-8 string into chunks strictly <= `maxChunkBytes` UTF-8 bytes
* without splitting multi-byte Unicode characters or surrogate pairs.
*/
function splitPayloadIntoSyncChunks(jsonString, maxChunkBytes = MAX_SYNC_CHUNK_BYTES) {
	const encoder = new TextEncoder();
	const chunks = [];
	let current = "";
	let currentBytes = 0;
	for (const ch of jsonString) {
		const chBytes = encoder.encode(ch).length;
		if (currentBytes + chBytes > maxChunkBytes && current.length > 0) {
			chunks.push(current);
			current = ch;
			currentBytes = chBytes;
		} else {
			current += ch;
			currentBytes += chBytes;
		}
	}
	if (current.length > 0 || chunks.length === 0) chunks.push(current);
	return chunks;
}
/**
* Reassemble chunked `chrome.storage.sync` payload and sanitize into `NexusAppState`.
*/
function reassembleSyncChunks(records) {
	const rawMeta = records[SYNC_META_KEY];
	if (typeof rawMeta !== "object" || rawMeta === null || Array.isArray(rawMeta)) return null;
	const meta = rawMeta;
	if (typeof meta.updatedAt !== "number" || !Number.isFinite(meta.updatedAt) || typeof meta.chunkCount !== "number" || !Number.isInteger(meta.chunkCount) || meta.chunkCount <= 0 || meta.chunkCount > 64) return null;
	const parts = [];
	for (let i = 0; i < meta.chunkCount; i += 1) {
		const chunk = records[`${SYNC_CHUNK_PREFIX}${i}`];
		if (typeof chunk !== "string") return null;
		parts.push(chunk);
	}
	const sanitized = parseAndSanitizeAppState(parts.join(""));
	if (!sanitized) return null;
	return {
		state: {
			...sanitized,
			updatedAt: meta.updatedAt
		},
		updatedAt: meta.updatedAt
	};
}
async function pushStateToChromeSync(state, updatedAt = state.updatedAt || Date.now()) {
	const syncStore = getChromeSyncStorage();
	const compactState = stripHeavyAssetsForSync({
		...state,
		updatedAt
	});
	const serialized = JSON.stringify(compactState);
	const totalBytes = new TextEncoder().encode(serialized).length;
	if (totalBytes > 96e3) return {
		ok: false,
		quotaExceeded: true,
		chunkCount: 0,
		byteLength: totalBytes
	};
	const chunks = splitPayloadIntoSyncChunks(serialized, MAX_SYNC_CHUNK_BYTES);
	if (!syncStore) return {
		ok: false,
		quotaExceeded: false,
		chunkCount: chunks.length,
		byteLength: totalBytes
	};
	const payload = { [SYNC_META_KEY]: {
		version: 1,
		updatedAt,
		chunkCount: chunks.length,
		byteLength: totalBytes
	} };
	chunks.forEach((chunk, idx) => {
		payload[`${SYNC_CHUNK_PREFIX}${idx}`] = chunk;
	});
	return new Promise((resolve) => {
		try {
			syncStore.set(payload, () => {
				const errMsg = getChromeLastErrorMessage();
				if (errMsg) {
					resolve({
						ok: false,
						quotaExceeded: errMsg.toLowerCase().includes("quota"),
						chunkCount: chunks.length,
						byteLength: totalBytes
					});
					return;
				}
				syncStore.get(null, (allRecords) => {
					const staleKeys = Object.keys(allRecords || {}).filter((k) => {
						if (!k.startsWith("nexus_sync_")) return false;
						const idxStr = k.slice(11);
						if (!/^\d+$/.test(idxStr)) return false;
						return Number(idxStr) >= chunks.length;
					});
					if (staleKeys.length > 0) try {
						syncStore.remove(staleKeys, () => {
							resolve({
								ok: true,
								quotaExceeded: false,
								chunkCount: chunks.length,
								byteLength: totalBytes
							});
						});
						return;
					} catch {}
					resolve({
						ok: true,
						quotaExceeded: false,
						chunkCount: chunks.length,
						byteLength: totalBytes
					});
				});
			});
		} catch {
			resolve({
				ok: false,
				quotaExceeded: true,
				chunkCount: chunks.length,
				byteLength: totalBytes
			});
		}
	});
}
async function pullFresherStateFromChromeSync(localUpdatedAt) {
	const syncStore = getChromeSyncStorage();
	if (!syncStore) return {
		restored: false,
		state: null,
		updatedAt: 0
	};
	return new Promise((resolve) => {
		try {
			syncStore.get(null, (records) => {
				if (getChromeLastErrorMessage()) {
					resolve({
						restored: false,
						state: null,
						updatedAt: 0
					});
					return;
				}
				const reassembled = reassembleSyncChunks(records || {});
				if (!reassembled) {
					resolve({
						restored: false,
						state: null,
						updatedAt: 0
					});
					return;
				}
				if (reassembled.updatedAt > localUpdatedAt) {
					resolve({
						restored: true,
						state: reassembled.state,
						updatedAt: reassembled.updatedAt
					});
					return;
				}
				resolve({
					restored: false,
					state: null,
					updatedAt: reassembled.updatedAt
				});
			});
		} catch {
			resolve({
				restored: false,
				state: null,
				updatedAt: 0
			});
		}
	});
}
// node_modules/react/cjs/react-jsx-runtime.production.js
/**
* @license React
* react-jsx-runtime.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_jsx_runtime_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
	var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
	function jsxProd(type, config, maybeKey) {
		var key = null;
		void 0 !== maybeKey && (key = "" + maybeKey);
		void 0 !== config.key && (key = "" + config.key);
		if ("key" in config) {
			maybeKey = {};
			for (var propName in config) "key" !== propName && (maybeKey[propName] = config[propName]);
		} else maybeKey = config;
		config = maybeKey.ref;
		return {
			$$typeof: REACT_ELEMENT_TYPE,
			type,
			key,
			ref: void 0 !== config ? config : null,
			props: maybeKey
		};
	}
	exports.Fragment = REACT_FRAGMENT_TYPE;
	exports.jsx = jsxProd;
	exports.jsxs = jsxProd;
}));
// node_modules/react/jsx-runtime.js
var require_jsx_runtime = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = require_react_jsx_runtime_production();
}));
// src/utils/favicon.ts
var FAVICON_CACHE_STORAGE_KEY = "nexus_favicon_cache_v2";
var MAX_CACHED_FAVICONS = 300;
var FORBIDDEN_HOST_KEYS = /* @__PURE__ */ new Set([
	"__proto__",
	"constructor",
	"prototype"
]);
var memoryFaviconCache = /* @__PURE__ */ new Map();
var sessionLoadedImageUrls = /* @__PURE__ */ new Set();
var isCacheHydrated = false;
/**
* Curated brand names for popular Russian and international domains
* so auto-suggested titles use authentic brand capitalization.
*/
var KNOWN_DOMAIN_TITLES = {
	"ozon.ru": "Ozon",
	"wildberries.ru": "Wildberries",
	"youtube.com": "YouTube",
	"youtu.be": "YouTube",
	"github.com": "GitHub",
	"google.com": "Google",
	"google.ru": "Google",
	"mail.google.com": "Gmail",
	"calendar.google.com": "Google Calendar",
	"drive.google.com": "Google Drive",
	"docs.google.com": "Google Docs",
	"chatgpt.com": "ChatGPT",
	"openai.com": "OpenAI",
	"ya.ru": "Яндекс",
	"yandex.ru": "Яндекс",
	"dzen.ru": "Дзен",
	"market.yandex.ru": "Яндекс Маркет",
	"music.yandex.ru": "Яндекс Музыка",
	"kinopoisk.ru": "Кинопоиск",
	"vk.com": "ВКонтакте",
	"vkvideo.ru": "VK Видео",
	"ok.ru": "Одноклассники",
	"habr.com": "Хабр",
	"avito.ru": "Авито",
	"gosuslugi.ru": "Госуслуги",
	"tbank.ru": "Т-Банк",
	"tinkoff.ru": "Т-Банк",
	"sberbank.ru": "Сбер",
	"online.sberbank.ru": "СберБанк Онлайн",
	"alfabank.ru": "Альфа-Банк",
	"vtb.ru": "ВТБ",
	"rutube.ru": "Rutube",
	"dns-shop.ru": "DNS",
	"citilink.ru": "Ситилинк",
	"mvideo.ru": "М.Видео",
	"lamoda.ru": "Lamoda",
	"aliexpress.ru": "AliExpress",
	"aliexpress.com": "AliExpress",
	"2gis.ru": "2ГИС",
	"hh.ru": "HeadHunter",
	"vc.ru": "VC.ru",
	"dtf.ru": "DTF",
	"pikabu.ru": "Пикабу",
	"rbc.ru": "РБК",
	"kommersant.ru": "Коммерсантъ",
	"lenta.ru": "Lenta.ru",
	"stepik.org": "Stepik",
	"telegram.org": "Telegram",
	"web.telegram.org": "Telegram Web",
	"t.me": "Telegram",
	"wikipedia.org": "Википедия",
	"ru.wikipedia.org": "Википедия",
	"en.wikipedia.org": "Wikipedia",
	"reddit.com": "Reddit",
	"twitch.tv": "Twitch",
	"spotify.com": "Spotify",
	"open.spotify.com": "Spotify",
	"figma.com": "Figma",
	"notion.so": "Notion",
	"apple.com": "Apple",
	"vercel.com": "Vercel",
	"linear.app": "Linear",
	"slack.com": "Slack",
	"claude.ai": "Claude",
	"perplexity.ai": "Perplexity",
	"huggingface.co": "Hugging Face",
	"midjourney.com": "Midjourney",
	"developer.mozilla.org": "MDN Web Docs",
	"react.dev": "React",
	"tailwindcss.com": "Tailwind CSS",
	"x.com": "X",
	"twitter.com": "X (Twitter)",
	"instagram.com": "Instagram",
	"linkedin.com": "LinkedIn",
	"netflix.com": "Netflix",
	"steam.com": "Steam",
	"store.steampowered.com": "Steam"
};
var MULTI_PART_TLDS = [
	".co.uk",
	".org.uk",
	".com.ru",
	".org.ru",
	".net.ru",
	".pp.ru",
	".com.ua",
	".com.by",
	".com.kz",
	".com.tr",
	".co.jp",
	".com.au",
	".com.br"
];
var IGNORED_SUBDOMAIN_PREFIXES = /* @__PURE__ */ new Set([
	"www",
	"m",
	"mobile",
	"web",
	"app",
	"my",
	"online",
	"ru",
	"en",
	"open",
	"store",
	"shop"
]);
function hydrateFaviconCacheIfNeeded() {
	if (isCacheHydrated) return;
	isCacheHydrated = true;
	if (typeof window === "undefined" || !window.localStorage) return;
	try {
		try {
			window.localStorage.removeItem("nexus_favicon_cache_v1");
		} catch {}
		const raw = window.localStorage.getItem(FAVICON_CACHE_STORAGE_KEY);
		if (!raw) return;
		const parsed = safeJsonParse(raw);
		if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return;
		for (const [host, url] of Object.entries(parsed)) if (typeof host === "string" && host.length > 0 && !FORBIDDEN_HOST_KEYS.has(host) && typeof url === "string" && (url.startsWith("https://") || url.startsWith("http://") || url.startsWith("chrome-extension://"))) memoryFaviconCache.set(host, url);
	} catch {}
}
function persistFaviconCache() {
	if (typeof window === "undefined" || !window.localStorage) return;
	try {
		const entries = Array.from(memoryFaviconCache.entries()).slice(-300);
		const obj = {};
		for (const [host, url] of entries) if (!FORBIDDEN_HOST_KEYS.has(host)) obj[host] = url;
		window.localStorage.setItem(FAVICON_CACHE_STORAGE_KEY, JSON.stringify(obj));
	} catch {}
}
/**
* Retrieve cached working favicon URL for a hostname if previously verified.
*/
function getCachedFaviconUrl(hostname) {
	if (!hostname) return null;
	const cleanHost = hostname.toLowerCase();
	if (FORBIDDEN_HOST_KEYS.has(cleanHost)) return null;
	hydrateFaviconCacheIfNeeded();
	return memoryFaviconCache.get(cleanHost) ?? null;
}
/**
* Save a verified working favicon URL for a hostname so subsequent tab opens
* display the icon immediately without probing failed steps.
*/
function setCachedFaviconUrl(hostname, workingUrl) {
	const cleanHost = hostname.trim().toLowerCase();
	if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost) || !workingUrl) return;
	if (!workingUrl.startsWith("https://") && !workingUrl.startsWith("http://") && !workingUrl.startsWith("chrome-extension://")) return;
	if (workingUrl.includes("www.google.com/s2/favicons") && workingUrl.includes("sz=128")) return;
	if (workingUrl.includes("favicon.yandex.net/favicon/v2/")) return;
	hydrateFaviconCacheIfNeeded();
	if (memoryFaviconCache.get(cleanHost) === workingUrl) return;
	if (memoryFaviconCache.has(cleanHost)) memoryFaviconCache.delete(cleanHost);
	memoryFaviconCache.set(cleanHost, workingUrl);
	if (memoryFaviconCache.size > MAX_CACHED_FAVICONS) {
		const firstKey = memoryFaviconCache.keys().next().value;
		if (firstKey) memoryFaviconCache.delete(firstKey);
	}
	persistFaviconCache();
}
function markFaviconImageLoadedInSession(src) {
	if (src) sessionLoadedImageUrls.add(src);
}
function isFaviconImageLoadedInSession(src) {
	return Boolean(src && sessionLoadedImageUrls.has(src));
}
/**
* Check whether a hostname is a plausible web host (has a valid TLD dot, is `localhost`, or is an IPv4 address).
* Prevents premature network requests while the user is halfway through typing a domain name (e.g. "ozon" before ".ru").
*/
function isPlausibleWebHostname(hostname) {
	const clean = hostname.trim().toLowerCase();
	if (!clean) return false;
	if (clean === "localhost") return true;
	if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
	if (!clean.includes(".") || clean.startsWith(".") || clean.endsWith(".")) return false;
	const parts = clean.split(".");
	if (parts.some((p) => p.length === 0)) return false;
	return parts[parts.length - 1].length >= 2;
}
/**
* Normalize a raw user URL or bare domain (e.g. `ozon.ru`, `wildberries.ru`, `https://youtube.com/watch?v=1`)
* into a safe HTTP/HTTPS URL string, returning `null` if incomplete or unsafe.
*/
function normalizeBookmarkUrlInput(raw) {
	const safe = sanitizeHttpUrl(raw);
	if (!safe) return null;
	try {
		if (!isPlausibleWebHostname(new URL(safe).hostname)) return null;
		return safe;
	} catch {
		return null;
	}
}
/**
* Extract clean lowercase hostname without leading `www.`.
*/
function extractCleanHostname(rawUrl) {
	const normalized = normalizeBookmarkUrlInput(rawUrl);
	if (!normalized) return "";
	try {
		return new URL(normalized).hostname.toLowerCase().replace(/^www\./i, "");
	} catch {
		return "";
	}
}
/**
* Suggest a clean, human-readable bookmark title from a domain or URL
* (e.g. `ozon.ru` -> `Ozon`, `wildberries.ru` -> `Wildberries`, `youtube.com` -> `YouTube`).
*/
function suggestTitleFromUrl(rawUrl) {
	const host = extractCleanHostname(rawUrl);
	if (!host) return "";
	if (KNOWN_DOMAIN_TITLES[host]) return KNOWN_DOMAIN_TITLES[host];
	let base = host;
	for (const multiTld of MULTI_PART_TLDS) if (base.endsWith(multiTld) && base.length > multiTld.length) {
		base = base.slice(0, -multiTld.length);
		break;
	}
	if (base === host) {
		const lastDot = base.lastIndexOf(".");
		if (lastDot > 0) base = base.slice(0, lastDot);
	}
	const segments = base.split(".").filter(Boolean);
	let coreLabel = segments[segments.length - 1] || base;
	if (segments.length >= 2 && IGNORED_SUBDOMAIN_PREFIXES.has(segments[0])) coreLabel = segments[segments.length - 1];
	else if (segments.length >= 2) coreLabel = segments[segments.length - 1];
	const rootDomainCandidate = host.split(".").slice(-2).join(".");
	if (KNOWN_DOMAIN_TITLES[rootDomainCandidate]) return KNOWN_DOMAIN_TITLES[rootDomainCandidate];
	const words = coreLabel.split(/[-_]+/).map((w) => w.trim()).filter(Boolean);
	if (words.length === 0) return host;
	return words.map((word) => {
		if (word.length <= 3 && /^(vk|vc|hh|rbc|dns|dtf|tv)$/i.test(word)) return word.toUpperCase();
		return word.charAt(0).toUpperCase() + word.slice(1);
	}).join(" ");
}
/**
* Build the strict, deduplicated fallback cascade of favicon sources for `<SiteFavicon />`:
* 1. Custom uploaded raster icon (if provided and valid).
* 2. Cached verified HD URL for this hostname (if previously resolved), followed by:
* 3. Google S2 Favicon API (`sz=256` -> selects 180px-256px HD icons instead of upscaled 128px blobs).
* 4. Reserve #1: Direct origin `https://{hostname}/apple-touch-icon.png` (high-res touch icon).
* 5. Reserve #2: DuckDuckGo IP3 icon service (`https://icons.duckduckgo.com/ip3/{hostname}.ico`).
* 6. Reserve #3 (in Chrome MV3 Extension runtime): `chrome.runtime.getURL('/_favicon/?pageUrl=...&size=128')`.
* 7. Reserve #4: Direct origin `https://{hostname}/favicon.ico`.
*/
function buildFaviconCascade(params) {
	const { url, customIcon, isExtensionRuntime = isChromeExtensionEnv(), offlineMode = false } = params;
	const sources = [];
	const seenUrls = /* @__PURE__ */ new Set();
	const pushSource = (candidateUrl, kind) => {
		if (!candidateUrl || seenUrls.has(candidateUrl)) return;
		seenUrls.add(candidateUrl);
		sources.push({
			url: candidateUrl,
			kind
		});
	};
	if (customIcon && isSafeRasterDataUrl(customIcon)) pushSource(customIcon, "custom");
	if (offlineMode) return sources;
	const normalizedUrl = normalizeBookmarkUrlInput(url);
	if (!normalizedUrl) return sources;
	const hostname = extractCleanHostname(normalizedUrl);
	if (!hostname) return sources;
	const cachedUrl = getCachedFaviconUrl(hostname);
	if (cachedUrl) pushSource(cachedUrl, "cached");
	pushSource(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=256`, "google");
	pushSource(`https://${hostname}/apple-touch-icon.png`, "apple-touch-icon");
	pushSource(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`, "ddg");
	const g = globalThis;
	if (isExtensionRuntime && typeof g.chrome?.runtime?.getURL === "function") try {
		const extFavicon = new URL(g.chrome.runtime.getURL("/_favicon/"));
		extFavicon.searchParams.set("pageUrl", normalizedUrl);
		extFavicon.searchParams.set("size", "128");
		pushSource(extFavicon.toString(), "chrome-ext");
	} catch {}
	pushSource(`https://${hostname}/favicon.ico`, "origin-ico");
	return sources;
}
/**
* Compute offline monogram fallback data (deterministic gradient + 1-2 uppercase initials).
*/
function getMonogramFallback(title, url) {
	const safeOrRaw = sanitizeHttpUrl(url) ?? (url.trim() || "https://example.com");
	const gradient = getDeterministicGradient(extractDomain(safeOrRaw));
	return {
		initials: getDomainInitials(title, safeOrRaw),
		background: gradient.background,
		primaryColor: gradient.primaryColor
	};
}
/**
* Safely inspect pixel alpha channel on CORS-clean / data-URL images via a 24x24 offscreen canvas.
* Returns `null` if the browser canvas is tainted by cross-origin headers or unsupported.
*/
function analyzeImagePixelStats(img) {
	if (typeof document === "undefined") return null;
	if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;
	try {
		const sampleSize = 24;
		const canvas = document.createElement("canvas");
		canvas.width = sampleSize;
		canvas.height = sampleSize;
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (!ctx) return null;
		ctx.clearRect(0, 0, sampleSize, sampleSize);
		ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
		const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
		let opaquePixels = 0;
		const totalPixels = 576;
		for (let i = 3; i < data.length; i += 4) if (data[i] >= 128) opaquePixels += 1;
		const cornerCoords = [
			[2, 2],
			[21, 2],
			[2, 21],
			[21, 21]
		];
		let opaqueCornerCount = 0;
		for (const [cx, cy] of cornerCoords) if (data[(cy * sampleSize + cx) * 4 + 3] >= 200) opaqueCornerCount += 1;
		return {
			opaqueCornerCount,
			opaqueRatio: opaquePixels / totalPixels
		};
	} catch {
		return null;
	}
}
/**
* Determine whether a loaded site icon is a full-bleed squircle logo (`full-bleed`)
* or a small/transparent contour favicon (`small-transparent`) that benefits from
* a delicate theme-tinted glass container in `borderless` mode.
*/
function classifyFaviconDisplay(input) {
	const { naturalWidth, naturalHeight, isCustom, sourceKind, pixelStats } = input;
	if (naturalWidth <= 0 || naturalHeight <= 0) return "small-transparent";
	if (isCustom) {
		if (pixelStats && pixelStats.opaqueCornerCount === 0 && pixelStats.opaqueRatio < .45) return "small-transparent";
		return "full-bleed";
	}
	if (naturalWidth < 64 || naturalHeight < 64) return "small-transparent";
	if (pixelStats && pixelStats.opaqueCornerCount <= 1 && pixelStats.opaqueRatio < .55) return "small-transparent";
	return "full-bleed";
}
/**
* Resolve final container backing (`useGlassContainer`) and inner image sizing (`fillMode`)
* from user preference (`borderless` | `glass`) and detected icon state.
*/
function resolveSiteIconPresentation(params) {
	const { backdropMode, state, embeddedInTile = false } = params;
	if (embeddedInTile) return {
		useGlassContainer: false,
		fillMode: state === "monogram" || state === "loading" ? "monogram" : state === "full-bleed" ? "cover" : "contain"
	};
	if (backdropMode === "glass") return {
		useGlassContainer: true,
		fillMode: state === "monogram" || state === "loading" ? "monogram" : "contain"
	};
	if (state === "full-bleed") return {
		useGlassContainer: false,
		fillMode: "cover"
	};
	return {
		useGlassContainer: true,
		fillMode: state === "small-transparent" ? "contain" : "monogram"
	};
}
// src/components/speeddial/SiteFavicon.tsx
var import_jsx_runtime = require_jsx_runtime();
var HD_MIN_DIMENSION = 64;
var TINY_ICON_MAX_DIMENSION = 24;
var sessionContentKindCache = /* @__PURE__ */ new Map();
var sessionTinyIconCache = /* @__PURE__ */ new Map();
/**
* Smart macOS Squircle site icon component (`<SiteFavicon />`) with:
* - Zero harsh white backgrounds or borders
* - `macos-squircle` (`border-radius: 22%`, `overflow: hidden`) + soft `drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))`
* - Full-bleed edge-to-edge rendering for large site logos (`>= 64px`)
* - Delicate theme-tinted glass backing (`--surface-card` + `blur(12px)` + `--border-subtle`)
*   for small/transparent favicons, letter monograms, or when `backdropMode === 'glass'`
*/
var SiteFavicon = ({ url, title = "", customIcon, brandColor, backdropMode = "borderless", embeddedInTile = false, sizeClass = "w-14 h-14", iconScaleClass = "text-lg", offlineMode = false, testId, onStatusChange }) => {
	const hostname = (0, import_react.useMemo)(() => extractCleanHostname(url), [url]);
	const cascade = (0, import_react.useMemo)(() => buildFaviconCascade({
		url,
		customIcon,
		offlineMode
	}), [
		url,
		customIcon,
		offlineMode
	]);
	const cascadeSignature = (0, import_react.useMemo)(() => cascade.map((item) => item.url).join("|"), [cascade]);
	const [attemptIndex, setAttemptIndex] = (0, import_react.useState)(0);
	const [imageLoaded, setImageLoaded] = (0, import_react.useState)(() => {
		const first = cascade[0]?.url;
		return first ? isFaviconImageLoadedInSession(first) : false;
	});
	const [contentKind, setContentKind] = (0, import_react.useState)(() => {
		const first = cascade[0]?.url;
		return first && sessionContentKindCache.get(first) || "full-bleed";
	});
	const [isTinyRaster, setIsTinyRaster] = (0, import_react.useState)(() => {
		const first = cascade[0]?.url;
		return Boolean(first && sessionTinyIconCache.get(first));
	});
	const [exhaustedLowResFallback, setExhaustedLowResFallback] = (0, import_react.useState)(null);
	const bestLowResRef = (0, import_react.useRef)(null);
	const onStatusChangeRef = (0, import_react.useRef)(onStatusChange);
	onStatusChangeRef.current = onStatusChange;
	(0, import_react.useEffect)(() => {
		bestLowResRef.current = null;
		setExhaustedLowResFallback(null);
		setAttemptIndex(0);
		const first = cascade[0]?.url;
		setImageLoaded(first ? isFaviconImageLoadedInSession(first) : false);
		setContentKind(first && sessionContentKindCache.get(first) || "full-bleed");
		setIsTinyRaster(Boolean(first && sessionTinyIconCache.get(first)));
	}, [cascadeSignature]);
	const activeSource = cascade[attemptIndex];
	const effectiveUrl = activeSource?.url ?? exhaustedLowResFallback?.url;
	const effectiveKind = activeSource?.kind ?? exhaustedLowResFallback?.kind;
	const hasLowResFallback = Boolean(exhaustedLowResFallback);
	const monogram = (0, import_react.useMemo)(() => getMonogramFallback(title, url), [title, url]);
	(0, import_react.useEffect)(() => {
		const notifyStatus = onStatusChangeRef.current;
		if (!notifyStatus) return;
		if (!effectiveUrl || !effectiveKind) notifyStatus({ mode: "monogram" });
		else if (imageLoaded || hasLowResFallback) notifyStatus({
			mode: effectiveKind === "custom" ? "custom" : "auto-image",
			activeUrl: effectiveUrl,
			sourceKind: effectiveKind
		});
	}, [
		effectiveUrl,
		effectiveKind,
		imageLoaded,
		hasLowResFallback
	]);
	const advanceToNextSource = () => {
		const next = attemptIndex + 1;
		setAttemptIndex(next);
		if (next >= cascade.length) {
			if (bestLowResRef.current) {
				setExhaustedLowResFallback(bestLowResRef.current);
				setContentKind("small-transparent");
				setIsTinyRaster(bestLowResRef.current.isTiny);
				setImageLoaded(true);
			}
			return;
		}
		const nextUrl = cascade[next]?.url;
		setImageLoaded(nextUrl ? isFaviconImageLoadedInSession(nextUrl) : false);
		setContentKind(nextUrl && sessionContentKindCache.get(nextUrl) || "full-bleed");
		setIsTinyRaster(Boolean(nextUrl && sessionTinyIconCache.get(nextUrl)));
	};
	const isCustom = effectiveKind === "custom";
	const effectiveLoaded = Boolean(exhaustedLowResFallback) || imageLoaded;
	const presentation = resolveSiteIconPresentation({
		backdropMode,
		state: !effectiveUrl || !effectiveKind ? "monogram" : effectiveLoaded ? exhaustedLowResFallback ? "small-transparent" : contentKind : "loading",
		embeddedInTile
	});
	const containerStyle = embeddedInTile ? {
		backgroundColor: "transparent",
		backgroundImage: "none"
	} : presentation.useGlassContainer ? {
		backgroundColor: "var(--surface-card)",
		backgroundImage: presentation.fillMode === "monogram" && brandColor ? `radial-gradient(circle at 28% 24%, ${brandColor}30 0%, transparent 72%)` : "none",
		backdropFilter: "blur(12px)",
		WebkitBackdropFilter: "blur(12px)",
		border: "1px solid var(--border-subtle)",
		filter: "drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))"
	} : {
		backgroundColor: "transparent",
		backgroundImage: "none",
		backdropFilter: "none",
		WebkitBackdropFilter: "none",
		border: "none",
		filter: "drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))"
	};
	if (!effectiveUrl || !effectiveKind) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		"data-testid": testId,
		"data-favicon-mode": "monogram",
		"data-backdrop-mode": backdropMode,
		"data-glass-backing": presentation.useGlassContainer ? "true" : "false",
		className: `${sizeClass} macos-squircle overflow-hidden flex items-center justify-center shrink-0 font-semibold tracking-tight select-none ${iconScaleClass}`,
		style: {
			...containerStyle,
			color: embeddedInTile ? "currentColor" : "var(--text-primary)"
		},
		children: monogram.initials
	});
	const containScaleClass = exhaustedLowResFallback?.isTiny ?? isTinyRaster ? "w-[44%] h-[44%]" : "w-[66%] h-[66%]";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"data-testid": testId,
		"data-favicon-mode": effectiveLoaded ? isCustom ? "custom" : "auto-image" : "loading",
		"data-favicon-kind": effectiveKind,
		"data-favicon-content": effectiveLoaded ? exhaustedLowResFallback ? "small-transparent" : contentKind : "loading",
		"data-backdrop-mode": backdropMode,
		"data-glass-backing": presentation.useGlassContainer ? "true" : "false",
		className: `${sizeClass} relative macos-squircle overflow-hidden flex items-center justify-center shrink-0 select-none transition-transform duration-150`,
		style: containerStyle,
		children: [!effectiveLoaded && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			"aria-hidden": "true",
			className: `font-semibold tracking-tight ${iconScaleClass}`,
			style: { color: embeddedInTile ? "currentColor" : "var(--text-primary)" },
			children: monogram.initials
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: effectiveUrl,
			alt: "",
			"aria-hidden": "true",
			draggable: false,
			referrerPolicy: "no-referrer",
			decoding: "async",
			className: presentation.fillMode === "cover" ? `w-full h-full object-cover pointer-events-none select-none transition-opacity duration-150 ${effectiveLoaded ? "opacity-100" : "opacity-0 absolute inset-0"}` : `${containScaleClass} object-contain rounded-[16%] pointer-events-none select-none transition-opacity duration-150 ${effectiveLoaded ? "opacity-100" : "opacity-0 absolute"}`,
			onLoad: (e) => {
				if (exhaustedLowResFallback) {
					setImageLoaded(true);
					return;
				}
				const img = e.currentTarget;
				if (!isCustom && img.naturalWidth <= 1 && img.naturalHeight <= 1) {
					advanceToNextSource();
					return;
				}
				if (!isCustom && (img.naturalWidth < HD_MIN_DIMENSION || img.naturalHeight < HD_MIN_DIMENSION)) {
					const area = img.naturalWidth * img.naturalHeight;
					const isTiny = img.naturalWidth <= TINY_ICON_MAX_DIMENSION && img.naturalHeight <= TINY_ICON_MAX_DIMENSION;
					const prevBest = bestLowResRef.current;
					if (!prevBest || area > prevBest.area) bestLowResRef.current = {
						url: effectiveUrl,
						kind: effectiveKind,
						area,
						isTiny
					};
					if (attemptIndex + 1 < cascade.length) {
						advanceToNextSource();
						return;
					}
					const winner = bestLowResRef.current;
					if (winner && winner.url !== effectiveUrl) {
						setExhaustedLowResFallback(winner);
						setAttemptIndex(cascade.length);
						setContentKind("small-transparent");
						setIsTinyRaster(winner.isTiny);
						setImageLoaded(true);
						return;
					}
					setContentKind("small-transparent");
					setIsTinyRaster(isTiny);
					setImageLoaded(true);
					return;
				}
				const pixelStats = analyzeImagePixelStats(img);
				const detectedKind = classifyFaviconDisplay({
					naturalWidth: img.naturalWidth,
					naturalHeight: img.naturalHeight,
					isCustom,
					sourceKind: effectiveKind,
					pixelStats
				});
				sessionContentKindCache.set(effectiveUrl, detectedKind);
				sessionTinyIconCache.set(effectiveUrl, false);
				markFaviconImageLoadedInSession(effectiveUrl);
				if (!isCustom && hostname) setCachedFaviconUrl(hostname, effectiveUrl);
				setIsTinyRaster(false);
				setContentKind(detectedKind);
				setImageLoaded(true);
			},
			onError: () => {
				if (exhaustedLowResFallback) {
					setExhaustedLowResFallback(null);
					setImageLoaded(false);
					return;
				}
				advanceToNextSource();
			}
		}, effectiveUrl)]
	});
};
// src/components/BrandLogo.tsx
/**
* Dynamic theme-reactive Nexus Tab vector logo: browser window with two top tabs
* and a 2x2 rounded bookmark grid. Adapts live to active theme & accent color
* via CSS custom properties (`--accent`, `--surface-modal`, `--surface-card`, `--border-subtle`).
*/
var BrandLogo = ({ size = 28, className = "" }) => {
	const gradId = `nexusBg-${(0, import_react.useId)().replace(/:/g, "")}`;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		xmlns: "http://www.w3.org/2000/svg",
		width: size,
		height: size,
		viewBox: "0 0 512 512",
		fill: "none",
		className: `shrink-0 ${className}`.trim(),
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("linearGradient", {
				id: gradId,
				x1: "256",
				y1: "0",
				x2: "256",
				y2: "512",
				gradientUnits: "userSpaceOnUse",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
					offset: "0%",
					style: { stopColor: "var(--brand-logo-bg-start, color-mix(in srgb, var(--accent) 26%, #090d16))" }
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
					offset: "100%",
					style: { stopColor: "var(--brand-logo-bg-end, color-mix(in srgb, var(--accent) 52%, #111827))" }
				})]
			}) }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "4",
				y: "4",
				width: "504",
				height: "504",
				rx: "110",
				fill: `url(#${gradId})`,
				style: {
					stroke: "var(--brand-logo-squircle-border, var(--border-subtle))",
					strokeWidth: 8
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "252",
				y: "96",
				width: "144",
				height: "76",
				rx: "24",
				style: { fill: "var(--brand-logo-inactive-tab, color-mix(in srgb, var(--accent) 24%, var(--surface-modal)))" }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M116 120C116 106.745 126.745 96 140 96H232C245.255 96 256 106.745 256 120V160H116V120Z",
				style: {
					fill: "var(--brand-logo-window, #f8fafc)",
					stroke: "var(--brand-logo-window-border, transparent)",
					strokeWidth: 4
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "152",
				cy: "130",
				r: "14",
				style: { fill: "var(--brand-logo-dot, oklch(from var(--accent) clamp(0.54, calc(l + 0.04), 0.72) c calc(h + 12)))" }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "92",
				y: "160",
				width: "328",
				height: "256",
				rx: "34",
				style: {
					fill: "var(--brand-logo-window, #f8fafc)",
					stroke: "var(--brand-logo-window-border, transparent)",
					strokeWidth: 6
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "152",
				y: "187",
				width: "92",
				height: "92",
				rx: "20",
				style: { fill: "var(--brand-logo-tile-1, oklch(from var(--accent) clamp(0.50, l, 0.66) c calc(h - 14)))" }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "268",
				y: "187",
				width: "92",
				height: "92",
				rx: "20",
				style: { fill: "var(--brand-logo-tile-2, oklch(from var(--accent) clamp(0.45, calc(l - 0.06), 0.62) c calc(h + 18)))" }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "152",
				y: "299",
				width: "92",
				height: "92",
				rx: "20",
				style: { fill: "var(--brand-logo-tile-3, oklch(from var(--accent) clamp(0.39, calc(l - 0.14), 0.54) calc(c * 0.92) calc(h - 6)))" }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "268",
				y: "299",
				width: "92",
				height: "92",
				rx: "20",
				style: { fill: "var(--brand-logo-tile-4, oklch(from var(--accent) clamp(0.55, calc(l + 0.04), 0.70) calc(c * 0.88) calc(h + 28)))" }
			})
		]
	});
};
// src/components/brand/NexusLogo.tsx
/**
* Clean "Nexus Tab" brand emblem & typography block.
* Combines the unified 28x28 BrandLogo emblem with display typography
* ("Nexus" weight 600 + "Tab" weight 300).
*/
var NexusLogo = ({ containerRef, variant = "desktop" }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref: containerRef,
		"data-testid": "nexus-brand-logo",
		style: { fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"SF Pro Text\", sans-serif" },
		className: "inline-flex items-center gap-2.5 select-none shrink-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "shrink-0",
			style: { filter: "drop-shadow(0 2px 8px rgba(0, 0, 0, 0.28))" },
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BrandLogo, { size: 28 })
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-baseline gap-1 text-[15px] leading-none tracking-[-0.015em]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: `font-semibold ${variant === "modal" ? "macos-text-primary" : "macos-desktop-text"}`,
				children: "Nexus"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: `font-light ${variant === "modal" ? "macos-text-muted" : "macos-desktop-text-muted"}`,
				children: "Tab"
			})]
		})]
	});
};
export { applySpeedDialItemsOrder as $, isSafePublicMediaUrl as A, resolveAccentTokens as At, disableLocalDpiProxy as B, detectBrowserLanguage as Bt, safeJsonParse as C, resolveCurrencyCrossRate as Ct, stripProtectedWorkspaceItemsForStorage as D, ACCENT_PRESETS as Dt, saveLocalCache as E, generateUniqueId as Et, sanitizeRadioUrl as F, createDefaultMessengerDockConfig as Ft, compressImageFile as G, Lock as Gt, getLocalProxyStatus as H, getDictionary as Ht, AUTO_LOCK_IDLE_MS as I, createDefaultRadioConfig as It, SEARCH_ENGINES as J, Check as Jt, isSafeRasterDataUrl as K, ExternalLink as Kt, decryptWorkspaceItems as L, createDefaultVideoLoaderConfig as Lt, safeFilename as M, composeWallpaperBackgroundImage as Mt, sanitizeDownloadSubfolder as N, resolveAbstractThemeId as Nt, detectMediaPlatform as O, THEME_GALLERY_CARDS as Ot, isPublicHttpHostname as P, createDefaultAppState as Pt, addBookmarkToAppState as Q, __toESM as Qt, encryptWorkspaceItems as R, getDefaultPresetMessenger as Rt, readFastCacheState as S, reorderWorkspaces as St, saveAppState as T, sanitizeHttpUrl as Tt, normalizeDpiProtocol as U, getIntlLocaleForLanguage as Ut, enableLocalDpiProxy as V, formatText as Vt, sanitizeDpiPort as W, ShieldAlert as Wt, TRASH_WORKSPACE_ID as X, require_client as Xt, SPEEDDIAL_ITEM_DRAG_MIME as Y, createLucideIcon as Yt, WALLPAPER_PRESETS as Z, require_react as Zt, writeAutoBackupSilent as _, isWorkspaceLocked as _t, normalizeBookmarkUrlInput as a, emptyTrashWorkspace as at, loadLocalCache as b, moveSpeedDialItemToWorkspace as bt, hasChromeSyncStorage as c, extractBookmarkFromFolder as ct, AUTO_BACKUP_DEBOUNCE_MS as d, filterTabsByQuery as dt, applyWorkspacesOrder as et, disconnectAutoBackup as f, findDuplicateTabIds as ft, resumeAutoBackupPermissionAndWrite as g, isUrlInWorkspace as gt, pickAutoBackupFileAndWrite as h, formatGeocodingRegionCountry as ht, extractCleanHostname as i, deleteOrTrashSpeedDialItem as it, normalizeVideoInputUrl as j, resolveConcreteTheme as jt, humanBytes as k, applyAtomicThemeSettings as kt, pullFresherStateFromChromeSync as l, extractDomain as lt, isFileSystemBackupSupported as m, formatCoordinatesShort as mt, BrandLogo as n, convertCurrencyAmount as nt, suggestTitleFromUrl as o, ensureTrashWorkspace as ot, getAutoBackupInfo as p, formatCleanDomain as pt, applyThemeCssVariablesToDocument as q, CircleAlert as qt, SiteFavicon as r, countryCodeToFlag as rt, require_jsx_runtime as s, evaluateCalculatorBinary as st, NexusLogo as t, convertCelsius as tt, pushStateToChromeSync as u, filterBookmarksByQuery as ut, createEmptySkeletonAppState as v, mapWmoCodeToCategory as vt, sanitizeAppStateObject as w, restoreItemFromTrash as wt, parseAndSanitizeAppState as x, reorderSpeedDialItems as xt, loadAppState as y, mergeItemsIntoFolder as yt, LOCAL_PROXY_HOST as z, SUPPORTED_LANGUAGES as zt };
