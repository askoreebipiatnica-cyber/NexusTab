(()=>{var T="data-nexus-tab-switcher",S="http://www.w3.org/2000/svg",O=/^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i;function M(e){if(typeof e!="string")return;let t=e.trim();if(!(!t||t.length>12e4)&&(/^https?:\/\//i.test(t)||O.test(t)))return t}function v(e,t){let o=t.trim().toLowerCase();return o?e.filter(n=>{let i=n.title.toLowerCase(),c=n.domain.toLowerCase(),s=n.url.toLowerCase();return i.includes(o)||c.includes(o)||s.includes(o)}):[...e]}function C(){return globalThis.chrome??null}function E(e){let t=C();return t?.runtime?.sendMessage?new Promise(o=>{try{t.runtime.sendMessage(e,n=>{o(n??null)})}catch{o(null)}}):Promise.resolve(null)}function L(e){return e.themeMode==="auto"?typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-color-scheme: dark)").matches?e.darkPalette:e.lightPalette:e.darkPalette}function N(e,t){return e.replace(/\{count\}/g,String(t))}function I(e,t,o=2){let n=document.createElementNS(S,"svg");n.setAttribute("viewBox","0 0 24 24"),n.setAttribute("width",String(t)),n.setAttribute("height",String(t)),n.setAttribute("fill","none"),n.setAttribute("stroke","currentColor"),n.setAttribute("stroke-width",String(o)),n.setAttribute("stroke-linecap","round"),n.setAttribute("stroke-linejoin","round"),n.setAttribute("aria-hidden","true");let i=document.createElementNS(S,"path");return i.setAttribute("d",e),n.appendChild(i),n}var g=null;function D(e){let t=e.contrast==="dark"?"rgba(6, 9, 15, 0.56)":"rgba(15, 23, 42, 0.34)",o=e.contrast==="dark"?"rgba(255, 255, 255, 0.12)":"rgba(15, 23, 42, 0.08)",n=e.contrast==="dark"?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)";return`
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: ${e.textPrimary};
      -webkit-font-smoothing: antialiased;
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    .backdrop {
      position: fixed;
      inset: 0;
      background: ${t};
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: clamp(48px, 12vh, 130px) 16px 24px;
    }
    .panel {
      width: min(600px, calc(100vw - 32px));
      max-height: min(72vh, 560px);
      display: flex;
      flex-direction: column;
      border-radius: 18px;
      background: ${e.surfaceModal};
      border: 1px solid ${e.borderStrong};
      box-shadow: ${e.panelShadow};
      backdrop-filter: blur(30px) saturate(165%);
      -webkit-backdrop-filter: blur(30px) saturate(165%);
      overflow: hidden;
      color: ${e.textPrimary};
    }
    .header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      border-bottom: 1px solid ${e.borderSubtle};
      background: ${e.surfaceInput};
    }
    .search-icon {
      color: ${e.textMuted};
      display: inline-flex;
      flex-shrink: 0;
    }
    .search-input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      color: ${e.textPrimary};
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      line-height: 1.4;
      padding: 2px 0;
    }
    .search-input::placeholder {
      color: ${e.textMuted};
    }
    .count-badge {
      flex-shrink: 0;
      font-size: 11px;
      font-weight: 600;
      color: ${e.textSecondary};
      background: ${n};
      border: 1px solid ${e.borderSubtle};
      border-radius: 999px;
      padding: 3px 9px;
      line-height: 1.2;
      white-space: nowrap;
    }
    .list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .list::-webkit-scrollbar {
      width: 6px;
    }
    .list::-webkit-scrollbar-thumb {
      background: ${e.borderStrong};
      border-radius: 999px;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 11px;
      border-radius: 12px;
      border: 1px solid transparent;
      cursor: pointer;
      user-select: none;
      transition: background-color 110ms ease, border-color 110ms ease;
    }
    .row:hover {
      background: ${e.surfaceHover};
    }
    .row.selected {
      background: ${o};
      border-color: ${e.accent};
      box-shadow: inset 3px 0 0 ${e.accent};
    }
    .icon-box {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: ${e.surfaceInput};
      border: 1px solid ${e.borderSubtle};
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      overflow: hidden;
      font-size: 12px;
      font-weight: 700;
      color: ${e.textSecondary};
      text-transform: uppercase;
    }
    .icon-img {
      width: 18px;
      height: 18px;
      object-fit: contain;
      display: block;
    }
    .meta {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .title-line {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .title {
      font-size: 13px;
      font-weight: 600;
      color: ${e.textPrimary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }
    .domain {
      font-size: 11px;
      color: ${e.textMuted};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .badge {
      flex-shrink: 0;
      font-size: 10px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 6px;
      line-height: 1.4;
      white-space: nowrap;
    }
    .badge-current {
      background: ${e.accentSoft};
      color: ${e.accent};
    }
    .badge-window {
      background: ${n};
      color: ${e.textSecondary};
    }
    .close-btn {
      flex-shrink: 0;
      width: 26px;
      height: 26px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: ${e.textMuted};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0.7;
      transition: background-color 110ms ease, color 110ms ease, opacity 110ms ease;
    }
    .row.selected .close-btn,
    .row:hover .close-btn {
      opacity: 1;
    }
    .close-btn:hover {
      background: ${e.surfaceActive};
      color: ${e.textPrimary};
    }
    .empty {
      padding: 36px 16px;
      text-align: center;
      font-size: 13px;
      color: ${e.textMuted};
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 14px;
      border-top: 1px solid ${e.borderSubtle};
      background: ${e.surfaceInput};
      font-size: 11px;
      color: ${e.textMuted};
    }
  `}function _(e){let t=document.createElement("div");t.className="icon-box";let o=(e.domain.replace(/^www\./i,"").charAt(0)||e.title.charAt(0)||"T").toUpperCase(),n=M(e.favIconUrl);if(n){let i=document.createElement("img");i.className="icon-img",i.referrerPolicy="no-referrer",i.src=n,i.alt="",i.addEventListener("error",()=>{i.remove(),t.textContent=o}),t.appendChild(i)}else t.textContent=o;return t}function w(e){let{listEl:t,filteredTabs:o,selectedIndex:n,payload:i,countEl:c}=e;if(t.replaceChildren(),c.textContent=N(i.labels.tabsCount,o.length),o.length===0){let l=document.createElement("div");l.className="empty",l.textContent=i.labels.emptySearch,t.appendChild(l);return}let s=null;o.forEach((l,u)=>{let d=document.createElement("div");d.className=u===n?"row selected":"row",d.setAttribute("role","option"),d.setAttribute("aria-selected",u===n?"true":"false");let x=_(l),p=document.createElement("div");p.className="meta";let m=document.createElement("div");m.className="title-line";let h=document.createElement("span");if(h.className="title",h.textContent=l.title,m.appendChild(h),l.active){let r=document.createElement("span");r.className="badge badge-current",r.textContent=i.labels.currentBadge,m.appendChild(r)}else if(!l.isCurrentWindow){let r=document.createElement("span");r.className="badge badge-window",r.textContent=i.labels.otherWindowBadge,m.appendChild(r)}let y=document.createElement("div");y.className="domain",y.textContent=l.domain,p.appendChild(m),p.appendChild(y);let f=document.createElement("button");f.type="button",f.className="close-btn",f.setAttribute("aria-label",i.labels.closeTabAria),f.title=i.labels.closeTabAria,f.appendChild(I("M18 6 6 18M6 6l12 12",14,2)),f.addEventListener("click",r=>{r.preventDefault(),r.stopPropagation(),$(e,l.id)}),d.addEventListener("mouseenter",()=>{e.selectedIndex!==u&&(e.selectedIndex=u,A(e))}),d.addEventListener("click",()=>{P(e,l)}),d.appendChild(x),d.appendChild(p),d.appendChild(f),t.appendChild(d),u===n&&(s=d)}),s&&s.scrollIntoView({block:"nearest"})}function A(e){e.listEl.querySelectorAll(".row").forEach((o,n)=>{let i=n===e.selectedIndex;o.classList.toggle("selected",i),o.setAttribute("aria-selected",i?"true":"false"),i&&o.scrollIntoView({block:"nearest"})})}async function P(e,t){e.close(),await E({type:"NEXUS_SWITCH_TAB",tabId:t.id,windowId:t.windowId})}async function $(e,t){e.allTabs=e.allTabs.filter(n=>n.id!==t),e.filteredTabs=v(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),w(e);let o=await E({type:"NEXUS_CLOSE_TAB",tabId:t});if(o&&Array.isArray(o.tabs)){if(g!==e)return;e.allTabs=o.tabs,e.filteredTabs=v(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),w(e)}}function B(e){if(typeof document>"u")return;if(g){g.stepSelection(1),g.searchInput.focus();return}document.querySelectorAll(`[${T}="true"]`).forEach(a=>a.remove());let t=document.createElement("div");t.setAttribute(T,"true");let o=t.attachShadow({mode:"closed"}),n=L(e),i=document.createElement("style");i.textContent=D(n);let c=document.createElement("div");c.className="backdrop";let s=document.createElement("div");s.className="panel",s.setAttribute("role","dialog"),s.setAttribute("aria-modal","true");let l=document.createElement("div");l.className="header";let u=document.createElement("span");u.className="search-icon",u.appendChild(I("M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z",16,2));let d=document.createElement("input");d.type="text",d.className="search-input",d.placeholder=e.labels.searchPlaceholder,d.autocomplete="off",d.spellcheck=!1;let x=document.createElement("span");x.className="count-badge",l.appendChild(u),l.appendChild(d),l.appendChild(x);let p=document.createElement("div");p.className="list",p.setAttribute("role","listbox");let m=document.createElement("div");m.className="footer",m.textContent=e.labels.footerHint,s.appendChild(l),s.appendChild(p),s.appendChild(m),c.appendChild(s),o.appendChild(i),o.appendChild(c);let h=Array.isArray(e.tabs)?[...e.tabs]:[],y=h.length>1?1:0,f=()=>{window.removeEventListener("keydown",k,!0),t.remove(),g?.host===t&&(g=null)},r={host:t,shadow:o,payload:e,allTabs:h,filteredTabs:[...h],selectedIndex:y,query:"",searchInput:d,listEl:p,countEl:x,stepSelection(a){let b=r.filteredTabs.length;b!==0&&(r.selectedIndex=(r.selectedIndex+a+b)%b,A(r))},close:f};g=r,d.addEventListener("input",()=>{r.query=d.value,r.filteredTabs=v(r.allTabs,r.query),r.selectedIndex=0,w(r)}),c.addEventListener("click",a=>{a.target===c&&r.close()});let k=a=>{if(!(!g||g!==r)){if(a.key==="Escape"){a.preventDefault(),a.stopPropagation(),r.close();return}if(a.altKey&&a.code==="KeyW"){a.preventDefault(),a.stopPropagation(),r.stepSelection(a.shiftKey?-1:1);return}if(a.key==="ArrowDown"){a.preventDefault(),a.stopPropagation(),r.stepSelection(1);return}if(a.key==="ArrowUp"){a.preventDefault(),a.stopPropagation(),r.stepSelection(-1);return}if(a.key==="Tab"){a.preventDefault(),a.stopPropagation(),r.stepSelection(a.shiftKey?-1:1);return}if(a.key==="Enter"){a.preventDefault(),a.stopPropagation();let b=r.filteredTabs[r.selectedIndex];b&&P(r,b);return}if(a.key==="Delete"||a.key==="Backspace"&&d.value.length===0){let b=r.filteredTabs[r.selectedIndex];b&&(a.preventDefault(),a.stopPropagation(),$(r,b.id))}}};window.addEventListener("keydown",k,!0),w(r),(document.documentElement||document.body).appendChild(t),requestAnimationFrame(()=>{d.focus()})}function R(){let e=globalThis;if(e.__nexusTabSwitcherRegistered)return;let t=C();t?.runtime?.onMessage?.addListener&&(e.__nexusTabSwitcherRegistered=!0,t.runtime.onMessage.addListener((o,n,i)=>{let c=t.runtime?.id;if(c){let l=n&&typeof n=="object"&&"id"in n?n.id:void 0,u=n&&typeof n=="object"&&"tab"in n?n.tab:void 0;if(l!==c||u!==void 0)return}if(!o||typeof o!="object")return;let s=o;if(s.type==="NEXUS_TAB_SWITCHER_COMMAND"&&s.payload&&typeof s.payload=="object"){let l=s.payload;return Array.isArray(l.tabs)?(B(l),i({ok:!0}),!0):void 0}}))}R();})();
