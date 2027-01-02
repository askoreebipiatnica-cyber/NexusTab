(()=>{var S="data-nexus-tab-switcher",E="http://www.w3.org/2000/svg",M=/^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i;function L(e){if(typeof e!="string")return;let t=e.trim();if(!(!t||t.length>12e4)&&(/^https?:\/\//i.test(t)||M.test(t)))return t}function k(e,t){let r=t.trim().toLowerCase();return r?e.filter(n=>{let i=n.title.toLowerCase(),c=n.domain.toLowerCase(),d=n.url.toLowerCase();return i.includes(r)||c.includes(r)||d.includes(r)}):[...e]}function C(){return globalThis.chrome??null}function I(e){let t=C();return t?.runtime?.sendMessage?new Promise(r=>{try{let n=t.runtime.sendMessage(e,i=>{if(t.runtime?.lastError){r(null);return}r(i??null)});n&&typeof n.then=="function"&&n.then(i=>r(i??null)).catch(()=>r(null))}catch{r(null)}}):Promise.resolve(null)}function N(e){return e.themeMode==="auto"?typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-color-scheme: dark)").matches?e.darkPalette:e.lightPalette:e.darkPalette}function D(e,t){return e.replace(/\{count\}/g,String(t))}function A(e,t,r=2){let n=document.createElementNS(E,"svg");n.setAttribute("viewBox","0 0 24 24"),n.setAttribute("width",String(t)),n.setAttribute("height",String(t)),n.setAttribute("fill","none"),n.setAttribute("stroke","currentColor"),n.setAttribute("stroke-width",String(r)),n.setAttribute("stroke-linecap","round"),n.setAttribute("stroke-linejoin","round"),n.setAttribute("aria-hidden","true");let i=document.createElementNS(E,"path");return i.setAttribute("d",e),n.appendChild(i),n}var g=null;function B(e){let t=e.contrast==="dark"?"rgba(6, 9, 15, 0.56)":"rgba(15, 23, 42, 0.34)",r=e.contrast==="dark"?"rgba(255, 255, 255, 0.12)":"rgba(15, 23, 42, 0.08)",n=e.contrast==="dark"?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)";return`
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
      background: ${r};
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
  `}function _(e){let t=document.createElement("div");t.className="icon-box";let r=(e.domain.replace(/^www\./i,"").charAt(0)||e.title.charAt(0)||"T").toUpperCase(),n=L(e.favIconUrl);if(n){let i=document.createElement("img");i.className="icon-img",i.referrerPolicy="no-referrer",i.src=n,i.alt="",i.addEventListener("error",()=>{i.remove(),t.textContent=r}),t.appendChild(i)}else t.textContent=r;return t}function w(e){let{listEl:t,filteredTabs:r,selectedIndex:n,payload:i,countEl:c}=e;if(t.replaceChildren(),c.textContent=D(i.labels.tabsCount,r.length),r.length===0){let s=document.createElement("div");s.className="empty",s.textContent=i.labels.emptySearch,t.appendChild(s);return}let d=null;r.forEach((s,u)=>{let l=document.createElement("div");l.className=u===n?"row selected":"row",l.setAttribute("role","option"),l.setAttribute("aria-selected",u===n?"true":"false");let h=_(s),p=document.createElement("div");p.className="meta";let m=document.createElement("div");m.className="title-line";let x=document.createElement("span");if(x.className="title",x.textContent=s.title,m.appendChild(x),s.active){let o=document.createElement("span");o.className="badge badge-current",o.textContent=i.labels.currentBadge,m.appendChild(o)}else if(!s.isCurrentWindow){let o=document.createElement("span");o.className="badge badge-window",o.textContent=i.labels.otherWindowBadge,m.appendChild(o)}let y=document.createElement("div");y.className="domain",y.textContent=s.domain,p.appendChild(m),p.appendChild(y);let f=document.createElement("button");f.type="button",f.className="close-btn",f.setAttribute("aria-label",i.labels.closeTabAria),f.title=i.labels.closeTabAria,f.appendChild(A("M18 6 6 18M6 6l12 12",14,2)),f.addEventListener("click",o=>{o.preventDefault(),o.stopPropagation(),$(e,s.id)}),l.addEventListener("mouseenter",()=>{e.selectedIndex!==u&&(e.selectedIndex=u,P(e))}),l.addEventListener("click",()=>{O(e,s)}),l.appendChild(h),l.appendChild(p),l.appendChild(f),t.appendChild(l),u===n&&(d=l)}),d&&d.scrollIntoView({block:"nearest"})}function P(e){e.listEl.querySelectorAll(".row").forEach((r,n)=>{let i=n===e.selectedIndex;r.classList.toggle("selected",i),r.setAttribute("aria-selected",i?"true":"false"),i&&r.scrollIntoView({block:"nearest"})})}function v(e){return typeof e=="number"&&Number.isInteger(e)&&e>0}async function O(e,t){e.close(),v(t.id)&&await I({type:"NEXUS_SWITCH_TAB",tabId:t.id,windowId:t.windowId})}async function $(e,t){if(!v(t))return;e.allTabs=e.allTabs.filter(n=>n.id!==t),e.filteredTabs=k(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),w(e);let r=await I({type:"NEXUS_CLOSE_TAB",tabId:t});if(r&&Array.isArray(r.tabs)){if(g!==e)return;e.allTabs=r.tabs.filter(n=>!!(n&&typeof n=="object"&&v(n.id))),e.filteredTabs=k(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),w(e)}}function R(e){if(typeof document>"u")return;if(g){g.stepSelection(1),g.searchInput.focus();return}document.querySelectorAll(`[${S}="true"]`).forEach(a=>a.remove());let t=document.createElement("div");t.setAttribute(S,"true");let r=t.attachShadow({mode:"closed"}),n=N(e),i=document.createElement("style");i.textContent=B(n);let c=document.createElement("div");c.className="backdrop";let d=document.createElement("div");d.className="panel",d.setAttribute("role","dialog"),d.setAttribute("aria-modal","true");let s=document.createElement("div");s.className="header";let u=document.createElement("span");u.className="search-icon",u.appendChild(A("M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z",16,2));let l=document.createElement("input");l.type="text",l.className="search-input",l.placeholder=e.labels.searchPlaceholder,l.autocomplete="off",l.spellcheck=!1;let h=document.createElement("span");h.className="count-badge",s.appendChild(u),s.appendChild(l),s.appendChild(h);let p=document.createElement("div");p.className="list",p.setAttribute("role","listbox");let m=document.createElement("div");m.className="footer",m.textContent=e.labels.footerHint,d.appendChild(s),d.appendChild(p),d.appendChild(m),c.appendChild(d),r.appendChild(i),r.appendChild(c);let x=Array.isArray(e.tabs)?e.tabs.filter(a=>!!(a&&typeof a=="object"&&v(a.id))):[],y=x.length>1?1:0,f=()=>{window.removeEventListener("keydown",T,!0),t.remove(),g?.host===t&&(g=null)},o={host:t,shadow:r,payload:e,allTabs:x,filteredTabs:[...x],selectedIndex:y,query:"",searchInput:l,listEl:p,countEl:h,stepSelection(a){let b=o.filteredTabs.length;b!==0&&(o.selectedIndex=(o.selectedIndex+a+b)%b,P(o))},close:f};g=o,l.addEventListener("input",()=>{o.query=l.value,o.filteredTabs=k(o.allTabs,o.query),o.selectedIndex=0,w(o)}),c.addEventListener("click",a=>{a.target===c&&o.close()});let T=a=>{if(!(!g||g!==o)){if(a.key==="Escape"){a.preventDefault(),a.stopPropagation(),o.close();return}if(a.altKey&&a.code==="KeyW"){a.preventDefault(),a.stopPropagation(),o.stepSelection(a.shiftKey?-1:1);return}if(a.key==="ArrowDown"){a.preventDefault(),a.stopPropagation(),o.stepSelection(1);return}if(a.key==="ArrowUp"){a.preventDefault(),a.stopPropagation(),o.stepSelection(-1);return}if(a.key==="Tab"){a.preventDefault(),a.stopPropagation(),o.stepSelection(a.shiftKey?-1:1);return}if(a.key==="Enter"){a.preventDefault(),a.stopPropagation();let b=o.filteredTabs[o.selectedIndex];b&&O(o,b);return}if(a.key==="Delete"||a.key==="Backspace"&&l.value.length===0){let b=o.filteredTabs[o.selectedIndex];b&&(a.preventDefault(),a.stopPropagation(),$(o,b.id))}}};window.addEventListener("keydown",T,!0),w(o),(document.documentElement||document.body).appendChild(t),requestAnimationFrame(()=>{l.focus()})}function H(){let e=globalThis;if(e.__nexusTabSwitcherRegistered)return;let t=C();t?.runtime?.onMessage?.addListener&&(e.__nexusTabSwitcherRegistered=!0,t.runtime.onMessage.addListener((r,n,i)=>{let c=t.runtime?.id,d=n&&typeof n=="object"?n:null,s=d?.id,u=d?.tab;if(typeof c!="string"||c.length===0||s!==c||u!==void 0||!r||typeof r!="object")return;let l=r;if(l.type==="NEXUS_TAB_SWITCHER_COMMAND"&&l.payload&&typeof l.payload=="object"){let h=l.payload;if(!Array.isArray(h.tabs))return;R(h);try{i({ok:!0})}catch{}return}}))}H();})();
