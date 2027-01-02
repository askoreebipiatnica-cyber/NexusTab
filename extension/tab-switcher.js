(()=>{var S="data-nexus-tab-switcher",C="http://www.w3.org/2000/svg",M=/^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i;function L(e){if(typeof e!="string")return;let t=e.trim();if(!(!t||t.length>12e4)&&(/^https?:\/\//i.test(t)||M.test(t)))return t}function k(e,t){let a=t.trim().toLowerCase();return a?e.filter(n=>{let i=n.title.toLowerCase(),c=n.domain.toLowerCase(),d=n.url.toLowerCase();return i.includes(a)||c.includes(a)||d.includes(a)}):[...e]}function E(){return globalThis.chrome??null}function I(e){let t=E();return t?.runtime?.sendMessage?new Promise(a=>{try{t.runtime.sendMessage(e,n=>{a(n??null)})}catch{a(null)}}):Promise.resolve(null)}function N(e){return e.themeMode==="auto"?typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-color-scheme: dark)").matches?e.darkPalette:e.lightPalette:e.darkPalette}function D(e,t){return e.replace(/\{count\}/g,String(t))}function A(e,t,a=2){let n=document.createElementNS(C,"svg");n.setAttribute("viewBox","0 0 24 24"),n.setAttribute("width",String(t)),n.setAttribute("height",String(t)),n.setAttribute("fill","none"),n.setAttribute("stroke","currentColor"),n.setAttribute("stroke-width",String(a)),n.setAttribute("stroke-linecap","round"),n.setAttribute("stroke-linejoin","round"),n.setAttribute("aria-hidden","true");let i=document.createElementNS(C,"path");return i.setAttribute("d",e),n.appendChild(i),n}var g=null;function B(e){let t=e.contrast==="dark"?"rgba(6, 9, 15, 0.56)":"rgba(15, 23, 42, 0.34)",a=e.contrast==="dark"?"rgba(255, 255, 255, 0.12)":"rgba(15, 23, 42, 0.08)",n=e.contrast==="dark"?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)";return`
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
      background: ${a};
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
  `}function _(e){let t=document.createElement("div");t.className="icon-box";let a=(e.domain.replace(/^www\./i,"").charAt(0)||e.title.charAt(0)||"T").toUpperCase(),n=L(e.favIconUrl);if(n){let i=document.createElement("img");i.className="icon-img",i.referrerPolicy="no-referrer",i.src=n,i.alt="",i.addEventListener("error",()=>{i.remove(),t.textContent=a}),t.appendChild(i)}else t.textContent=a;return t}function w(e){let{listEl:t,filteredTabs:a,selectedIndex:n,payload:i,countEl:c}=e;if(t.replaceChildren(),c.textContent=D(i.labels.tabsCount,a.length),a.length===0){let s=document.createElement("div");s.className="empty",s.textContent=i.labels.emptySearch,t.appendChild(s);return}let d=null;a.forEach((s,u)=>{let l=document.createElement("div");l.className=u===n?"row selected":"row",l.setAttribute("role","option"),l.setAttribute("aria-selected",u===n?"true":"false");let h=_(s),p=document.createElement("div");p.className="meta";let f=document.createElement("div");f.className="title-line";let x=document.createElement("span");if(x.className="title",x.textContent=s.title,f.appendChild(x),s.active){let r=document.createElement("span");r.className="badge badge-current",r.textContent=i.labels.currentBadge,f.appendChild(r)}else if(!s.isCurrentWindow){let r=document.createElement("span");r.className="badge badge-window",r.textContent=i.labels.otherWindowBadge,f.appendChild(r)}let y=document.createElement("div");y.className="domain",y.textContent=s.domain,p.appendChild(f),p.appendChild(y);let m=document.createElement("button");m.type="button",m.className="close-btn",m.setAttribute("aria-label",i.labels.closeTabAria),m.title=i.labels.closeTabAria,m.appendChild(A("M18 6 6 18M6 6l12 12",14,2)),m.addEventListener("click",r=>{r.preventDefault(),r.stopPropagation(),$(e,s.id)}),l.addEventListener("mouseenter",()=>{e.selectedIndex!==u&&(e.selectedIndex=u,P(e))}),l.addEventListener("click",()=>{O(e,s)}),l.appendChild(h),l.appendChild(p),l.appendChild(m),t.appendChild(l),u===n&&(d=l)}),d&&d.scrollIntoView({block:"nearest"})}function P(e){e.listEl.querySelectorAll(".row").forEach((a,n)=>{let i=n===e.selectedIndex;a.classList.toggle("selected",i),a.setAttribute("aria-selected",i?"true":"false"),i&&a.scrollIntoView({block:"nearest"})})}function v(e){return typeof e=="number"&&Number.isInteger(e)&&e>0}async function O(e,t){e.close(),v(t.id)&&await I({type:"NEXUS_SWITCH_TAB",tabId:t.id,windowId:t.windowId})}async function $(e,t){if(!v(t))return;e.allTabs=e.allTabs.filter(n=>n.id!==t),e.filteredTabs=k(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),w(e);let a=await I({type:"NEXUS_CLOSE_TAB",tabId:t});if(a&&Array.isArray(a.tabs)){if(g!==e)return;e.allTabs=a.tabs.filter(n=>!!(n&&typeof n=="object"&&v(n.id))),e.filteredTabs=k(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),w(e)}}function R(e){if(typeof document>"u")return;if(g){g.stepSelection(1),g.searchInput.focus();return}document.querySelectorAll(`[${S}="true"]`).forEach(o=>o.remove());let t=document.createElement("div");t.setAttribute(S,"true");let a=t.attachShadow({mode:"closed"}),n=N(e),i=document.createElement("style");i.textContent=B(n);let c=document.createElement("div");c.className="backdrop";let d=document.createElement("div");d.className="panel",d.setAttribute("role","dialog"),d.setAttribute("aria-modal","true");let s=document.createElement("div");s.className="header";let u=document.createElement("span");u.className="search-icon",u.appendChild(A("M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z",16,2));let l=document.createElement("input");l.type="text",l.className="search-input",l.placeholder=e.labels.searchPlaceholder,l.autocomplete="off",l.spellcheck=!1;let h=document.createElement("span");h.className="count-badge",s.appendChild(u),s.appendChild(l),s.appendChild(h);let p=document.createElement("div");p.className="list",p.setAttribute("role","listbox");let f=document.createElement("div");f.className="footer",f.textContent=e.labels.footerHint,d.appendChild(s),d.appendChild(p),d.appendChild(f),c.appendChild(d),a.appendChild(i),a.appendChild(c);let x=Array.isArray(e.tabs)?e.tabs.filter(o=>!!(o&&typeof o=="object"&&v(o.id))):[],y=x.length>1?1:0,m=()=>{window.removeEventListener("keydown",T,!0),t.remove(),g?.host===t&&(g=null)},r={host:t,shadow:a,payload:e,allTabs:x,filteredTabs:[...x],selectedIndex:y,query:"",searchInput:l,listEl:p,countEl:h,stepSelection(o){let b=r.filteredTabs.length;b!==0&&(r.selectedIndex=(r.selectedIndex+o+b)%b,P(r))},close:m};g=r,l.addEventListener("input",()=>{r.query=l.value,r.filteredTabs=k(r.allTabs,r.query),r.selectedIndex=0,w(r)}),c.addEventListener("click",o=>{o.target===c&&r.close()});let T=o=>{if(!(!g||g!==r)){if(o.key==="Escape"){o.preventDefault(),o.stopPropagation(),r.close();return}if(o.altKey&&o.code==="KeyW"){o.preventDefault(),o.stopPropagation(),r.stepSelection(o.shiftKey?-1:1);return}if(o.key==="ArrowDown"){o.preventDefault(),o.stopPropagation(),r.stepSelection(1);return}if(o.key==="ArrowUp"){o.preventDefault(),o.stopPropagation(),r.stepSelection(-1);return}if(o.key==="Tab"){o.preventDefault(),o.stopPropagation(),r.stepSelection(o.shiftKey?-1:1);return}if(o.key==="Enter"){o.preventDefault(),o.stopPropagation();let b=r.filteredTabs[r.selectedIndex];b&&O(r,b);return}if(o.key==="Delete"||o.key==="Backspace"&&l.value.length===0){let b=r.filteredTabs[r.selectedIndex];b&&(o.preventDefault(),o.stopPropagation(),$(r,b.id))}}};window.addEventListener("keydown",T,!0),w(r),(document.documentElement||document.body).appendChild(t),requestAnimationFrame(()=>{l.focus()})}function H(){let e=globalThis;if(e.__nexusTabSwitcherRegistered)return;let t=E();t?.runtime?.onMessage?.addListener&&(e.__nexusTabSwitcherRegistered=!0,t.runtime.onMessage.addListener((a,n,i)=>{let c=t.runtime?.id,d=n&&typeof n=="object"?n:null,s=d?.id,u=d?.tab;if(typeof c!="string"||c.length===0||s!==c||u!==void 0||!a||typeof a!="object")return;let l=a;if(l.type==="NEXUS_TAB_SWITCHER_COMMAND"&&l.payload&&typeof l.payload=="object"){let h=l.payload;return Array.isArray(h.tabs)?(R(h),i({ok:!0}),!0):void 0}}))}H();})();
