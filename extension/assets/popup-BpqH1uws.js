import { $t as ShieldAlert, A as saveAppState, Bt as resolveConcreteTheme, Pt as sanitizeHttpUrl, S as writeAutoBackupSilent, Tt as isUrlInWorkspace, Yt as detectBrowserLanguage, Zt as getDictionary, an as require_client, at as TRASH_WORKSPACE_ID, en as Lock, f as require_jsx_runtime, h as pushStateToChromeSync, in as createLucideIcon, nn as CircleAlert, nt as applyThemeCssVariablesToDocument, on as require_react, r as SiteFavicon, rn as Check, sn as __toESM, st as addBookmarkToAppState, t as NexusLogo, tn as ExternalLink, vt as extractDomain, w as loadAppState } from "./src-DohsiMk_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var BookmarkPlus = createLucideIcon("bookmark-plus", [
	["path", {
		d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z",
		key: "1fy3hk"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "7",
		y2: "13",
		key: "1cppfj"
	}],
	["line", {
		x1: "15",
		x2: "9",
		y1: "10",
		y2: "10",
		key: "1gty7f"
	}]
]);
// src/popup/popupUtils.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_client = require_client();
var RESTRICTED_PREFIXES = [
	"chrome://",
	"chrome-extension://",
	"chrome-search://",
	"edge://",
	"about:",
	"moz-extension://",
	"view-source:",
	"devtools://",
	"javascript:",
	"data:",
	"vbscript:",
	"file://"
];
/**
* Determine whether a browser tab URL is a restricted/system URL
* (such as `chrome://settings`, `edge://extensions`, `about:blank`, `chrome-extension://...`)
* that cannot be saved as a regular Speed Dial bookmark.
*/
function isRestrictedBrowserUrl(url) {
	if (typeof url !== "string") return true;
	const trimmed = url.trim().toLowerCase();
	if (!trimmed) return true;
	if (RESTRICTED_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) return true;
	return sanitizeHttpUrl(trimmed) === null;
}
/**
* Retrieve the currently active browser tab in the focused window via `chrome.tabs.query`.
* Outside the extension runtime (web preview), reads optional `?demoUrl=...&demoTitle=...`
* query parameters or falls back to a clean sample website so the popup UI is testable live.
*/
async function getActiveTabForPopup() {
	const g = globalThis;
	if (g.chrome?.tabs && typeof g.chrome.tabs.query === "function") return new Promise((resolve) => {
		try {
			g.chrome.tabs.query({
				active: true,
				currentWindow: true
			}, (tabs) => {
				const activeTab = Array.isArray(tabs) ? tabs[0] : void 0;
				const url = typeof activeTab?.url === "string" ? activeTab.url : "";
				resolve({
					title: typeof activeTab?.title === "string" && activeTab.title.trim() ? activeTab.title.trim() : url || "New Tab",
					url
				});
			});
		} catch {
			resolve({
				title: "",
				url: "chrome://newtab"
			});
		}
	});
	if (typeof window !== "undefined" && window.location) {
		const params = new URLSearchParams(window.location.search);
		const demoUrl = params.get("demoUrl");
		const demoTitle = params.get("demoTitle");
		if (demoUrl !== null) return {
			url: demoUrl,
			title: demoTitle || demoUrl
		};
	}
	return {
		title: "GitHub — Explore Open Source Projects",
		url: "https://github.com/explore"
	};
}
/**
* Open the main Nexus Tab start page (`index.html`) in a new active browser tab.
*/
function openNexusHomePage() {
	const g = globalThis;
	if (g.chrome?.tabs && typeof g.chrome.tabs.create === "function" && g.chrome.runtime && typeof g.chrome.runtime.getURL === "function") try {
		const newtabPath = g.chrome.runtime.getManifest?.()?.chrome_url_overrides?.newtab || "index.html";
		const homeUrl = g.chrome.runtime.getURL(newtabPath);
		g.chrome.tabs.create({
			url: homeUrl,
			active: true
		});
		return;
	} catch {}
	if (typeof window !== "undefined" && typeof window.open === "function") window.open("./", "_blank", "noopener,noreferrer");
}
// src/popup/PopupApp.tsx
var import_jsx_runtime = require_jsx_runtime();
var PopupApp = () => {
	const [appState, setAppState] = (0, import_react.useState)(null);
	const [tabInfo, setTabInfo] = (0, import_react.useState)(null);
	const [titleInput, setTitleInput] = (0, import_react.useState)("");
	const [selectedWorkspaceId, setSelectedWorkspaceId] = (0, import_react.useState)("");
	const [selectedFolderId, setSelectedFolderId] = (0, import_react.useState)("");
	const [isSaving, setIsSaving] = (0, import_react.useState)(false);
	const [isSaved, setIsSaved] = (0, import_react.useState)(false);
	const [systemPrefersDark, setSystemPrefersDark] = (0, import_react.useState)(() => {
		if (typeof window !== "undefined" && typeof window.matchMedia === "function") return window.matchMedia("(prefers-color-scheme: dark)").matches;
		return true;
	});
	const closeTimerRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
		const mq = window.matchMedia("(prefers-color-scheme: dark)");
		setSystemPrefersDark(mq.matches);
		const onChange = (e) => setSystemPrefersDark(e.matches);
		mq.addEventListener("change", onChange);
		return () => mq.removeEventListener("change", onChange);
	}, []);
	(0, import_react.useEffect)(() => {
		let active = true;
		Promise.all([loadAppState(), getActiveTabForPopup()]).then(([loadedState, activeTab]) => {
			if (!active) return;
			setAppState(loadedState);
			setTabInfo(activeTab);
			setTitleInput(activeTab.title);
			const nonTrashWorkspaces = loadedState.workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
			const activeCandidate = nonTrashWorkspaces.find((ws) => ws.id === loadedState.activeWorkspaceId);
			const defaultWorkspaceId = activeCandidate && !activeCandidate.isProtected ? activeCandidate.id : nonTrashWorkspaces.find((ws) => !ws.isProtected)?.id || nonTrashWorkspaces[0]?.id || "";
			setSelectedWorkspaceId(defaultWorkspaceId);
			setSelectedFolderId("");
		});
		return () => {
			active = false;
			if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
		};
	}, []);
	(0, import_react.useLayoutEffect)(() => {
		if (!appState) return;
		const activeTheme = resolveConcreteTheme(appState.settings.theme, systemPrefersDark);
		applyThemeCssVariablesToDocument(activeTheme, appState.settings);
		document.documentElement.lang = appState.settings.language;
		document.body.style.backgroundColor = "var(--surface-modal)";
		document.body.style.color = "var(--text-primary)";
	}, [appState, systemPrefersDark]);
	const lang = appState?.settings.language || detectBrowserLanguage();
	const t = (0, import_react.useMemo)(() => getDictionary(lang), [lang]);
	const nonTrashWorkspaces = (0, import_react.useMemo)(() => {
		if (!appState) return [];
		return appState.workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
	}, [appState]);
	const selectedWorkspace = (0, import_react.useMemo)(() => {
		return nonTrashWorkspaces.find((ws) => ws.id === selectedWorkspaceId) || nonTrashWorkspaces[0];
	}, [nonTrashWorkspaces, selectedWorkspaceId]);
	const workspaceFolders = (0, import_react.useMemo)(() => {
		if (!selectedWorkspace) return [];
		return selectedWorkspace.items.filter((item) => item.type === "folder");
	}, [selectedWorkspace]);
	const restricted = tabInfo ? isRestrictedBrowserUrl(tabInfo.url) : false;
	const isSelectedWorkspaceProtected = Boolean(selectedWorkspace?.isProtected);
	const hasUnlockedWorkspace = Boolean(nonTrashWorkspaces.some((ws) => !ws.isProtected));
	const isDuplicateInWorkspace = (0, import_react.useMemo)(() => {
		if (!tabInfo || restricted || !selectedWorkspace) return false;
		return isUrlInWorkspace(tabInfo.url, selectedWorkspace);
	}, [
		tabInfo,
		restricted,
		selectedWorkspace
	]);
	const handleSave = async (e) => {
		e.preventDefault();
		if (!appState || !tabInfo || restricted || isSelectedWorkspaceProtected || isSaving || isSaved) return;
		setIsSaving(true);
		try {
			const latestState = await loadAppState();
			const latestNonTrash = latestState.workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
			const targetWsId = latestNonTrash.find((ws) => ws.id === selectedWorkspaceId)?.id || latestNonTrash.find((ws) => ws.id === latestState.activeWorkspaceId)?.id || latestNonTrash[0]?.id || "";
			const nextState = addBookmarkToAppState(latestState, {
				title: titleInput.trim() || tabInfo.title || extractDomain(tabInfo.url),
				url: tabInfo.url,
				workspaceId: targetWsId,
				folderId: selectedFolderId || void 0
			});
			if (!nextState) {
				setIsSaving(false);
				return;
			}
			await saveAppState(nextState);
			setAppState(nextState);
			if (nextState.updatedAt) pushStateToChromeSync(nextState, nextState.updatedAt);
			writeAutoBackupSilent(nextState);
			setIsSaving(false);
			setIsSaved(true);
			closeTimerRef.current = window.setTimeout(() => {
				if (typeof window !== "undefined" && typeof window.close === "function") window.close();
			}, 700);
		} catch {
			setIsSaving(false);
		}
	};
	if (!appState || !tabInfo) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		"data-testid": "popup-shell",
		style: {
			backgroundColor: "var(--surface-modal, #141720)",
			color: "var(--text-primary, #f8fafc)"
		},
		className: "w-[340px] max-w-[340px] p-4 overflow-x-hidden",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-64 rounded-2xl animate-pulse bg-white/5" })
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"data-testid": "popup-shell",
		style: {
			backgroundColor: "var(--surface-modal)",
			color: "var(--text-primary)"
		},
		className: "w-[340px] max-w-[340px] p-4 space-y-3.5 overflow-x-hidden",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "flex items-center justify-between gap-2 pb-2.5 border-b macos-border-subtle",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NexusLogo, { variant: "modal" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				"data-testid": "popup-open-home-btn",
				onClick: openNexusHomePage,
				title: t.popup.openHome,
				"aria-label": t.popup.openHome,
				className: "macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.popup.openHome }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3 h-3 shrink-0" })]
			})]
		}), restricted ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			"data-testid": "popup-restricted-notice",
			className: "macos-card-surface rounded-2xl p-4 text-center space-y-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-10 h-10 rounded-xl mx-auto flex items-center justify-center bg-amber-500/15 text-amber-500",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-5 h-5" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-semibold leading-snug macos-text-primary",
						children: t.popup.restrictedPage
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] leading-relaxed macos-text-muted",
						children: t.popup.restrictedHint
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					"data-testid": "popup-restricted-home-btn",
					onClick: openNexusHomePage,
					className: "macos-accent-bg w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.popup.openHomeButton })]
				})
			]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			onSubmit: handleSave,
			className: "space-y-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "macos-card-surface p-2.5 rounded-2xl flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SiteFavicon, {
						url: tabInfo.url,
						title: titleInput || tabInfo.title,
						backdropMode: appState.settings.iconBackdropMode,
						offlineMode: appState.settings.strictOfflineMode,
						sizeClass: "w-11 h-11",
						iconScaleClass: "text-sm",
						testId: "popup-site-favicon"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-semibold macos-text-primary truncate",
							children: extractDomain(tabInfo.url)
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							"data-testid": "popup-url-preview",
							className: "text-[11px] macos-text-muted truncate",
							children: tabInfo.url
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "popup-title-input",
						className: "block text-[11px] font-medium macos-text-secondary",
						children: t.popup.pageTitleLabel
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id: "popup-title-input",
						"data-testid": "popup-title-input",
						type: "text",
						value: titleInput,
						onChange: (e) => setTitleInput(e.target.value),
						maxLength: 120,
						disabled: isSelectedWorkspaceProtected,
						className: "macos-input-surface w-full px-3 py-2 rounded-xl text-xs font-medium outline-none macos-accent-ring disabled:opacity-55"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "popup-workspace-select",
							className: "block text-[11px] font-medium macos-text-secondary",
							children: t.popup.workspaceLabel
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							id: "popup-workspace-select",
							"data-testid": "popup-workspace-select",
							value: selectedWorkspace?.id || "",
							onChange: (e) => {
								if (nonTrashWorkspaces.find((ws) => ws.id === e.target.value)?.isProtected) return;
								setSelectedWorkspaceId(e.target.value);
								setSelectedFolderId("");
							},
							className: "macos-input-surface w-full px-2.5 py-2 rounded-xl text-xs font-medium outline-none cursor-pointer truncate",
							children: nonTrashWorkspaces.map((ws) => {
								const isLockedWs = Boolean(ws.isProtected);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: ws.id,
									disabled: isLockedWs,
									children: isLockedWs ? `🔒 ${ws.name}` : ws.name
								}, ws.id);
							})
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "popup-folder-select",
							className: "block text-[11px] font-medium macos-text-secondary",
							children: t.popup.folderLabel
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							id: "popup-folder-select",
							"data-testid": "popup-folder-select",
							disabled: isSelectedWorkspaceProtected,
							value: selectedFolderId,
							onChange: (e) => setSelectedFolderId(e.target.value),
							className: "macos-input-surface w-full px-2.5 py-2 rounded-xl text-xs font-medium outline-none cursor-pointer truncate disabled:opacity-55 disabled:cursor-not-allowed",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "",
								children: t.popup.rootGridOption
							}), workspaceFolders.map((folder) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: folder.id,
								children: folder.title
							}, folder.id))]
						})]
					})]
				}),
				isSelectedWorkspaceProtected && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					role: "status",
					"data-testid": "popup-locked-notice",
					className: "px-2.5 py-2 rounded-xl text-[11px] font-medium flex items-center gap-2 border border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "leading-snug",
						children: hasUnlockedWorkspace ? t.popup.lockedWorkspaceNotice : t.popup.allWorkspacesLockedNotice
					})]
				}),
				isDuplicateInWorkspace && !isSelectedWorkspaceProtected && !isSaved && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					role: "status",
					"data-testid": "popup-duplicate-warning",
					className: "px-2.5 py-2 rounded-xl text-[11px] font-medium flex items-center gap-2 border border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "leading-snug",
						children: t.popup.duplicateWarning
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "submit",
					"data-testid": "popup-save-btn",
					disabled: isSaving || isSaved || isSelectedWorkspaceProtected,
					className: `w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${isSaved ? "bg-emerald-600 text-white" : "macos-accent-bg hover:opacity-95"}`,
					children: isSaved ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.popup.savedStatus })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookmarkPlus, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.popup.addButton })] })
				})
			]
		})]
	});
};
// src/popup/main.tsx
(0, import_client.createRoot)(document.getElementById("popup-root")).render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PopupApp, {}));
