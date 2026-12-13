(()=>{var T="data-nexus-tab-switcher",S="http://www.w3.org/2000/svg",O=/^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i;function M(e){if(typeof e!="string")return;let t=e.trim();if(!(!t||t.length>12e4)&&(/^https?:\/\//i.test(t)||O.test(t)))return t}function y(e,t){let r=t.trim().toLowerCase();return r?e.filter(o=>{let i=o.title.toLowerCase(),d=o.domain.toLowerCase(),c=o.url.toLowerCase();return i.includes(r)||d.includes(r)||c.includes(r)}):[...e]}function C(){return globalThis.chrome??null}function E(e){let t=C();return t?.runtime?.sendMessage?new Promise(r=>{try{t.runtime.sendMessage(e,o=>{r(o??null)})}catch{r(null)}}):Promise.resolve(null)}function L(e){return e.themeMode==="auto"?typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-color-scheme: dark)").matches?e.darkPalette:e.lightPalette:e.darkPalette}function N(e,t){return e.replace(/\{count\}/g,String(t))}function I(e,t,r=2){let o=document.createElementNS(S,"svg");o.setAttribute("viewBox","0 0 24 24"),o.setAttribute("width",String(t)),o.setAttribute("height",String(t)),o.setAttribute("fill","none"),o.setAttribute("stroke","currentColor"),o.setAttribute("stroke-width",String(r)),o.setAttribute("stroke-linecap","round"),o.setAttribute("stroke-linejoin","round"),o.setAttribute("aria-hidden","true");let i=document.createElementNS(S,"path");return i.setAttribute("d",e),o.appendChild(i),o}var g=null;function D(e){let t=e.contrast==="dark"?"rgba(6, 9, 15, 0.56)":"rgba(15, 23, 42, 0.34)",r=e.contrast==="dark"?"rgba(255, 255, 255, 0.12)":"rgba(15, 23, 42, 0.08)",o=e.contrast==="dark"?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)";return`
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
      background: ${o};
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
      background: ${o};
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
  `}function _(e){let t=document.createElement("div");t.className="icon-box";let r=(e.domain.replace(/^www\./i,"").charAt(0)||e.title.charAt(0)||"T").toUpperCase(),o=M(e.favIconUrl);if(o){let i=document.createElement("img");i.className="icon-img",i.src=o,i.alt="",i.addEventListener("error",()=>{i.remove(),t.textContent=r}),t.appendChild(i)}else t.textContent=r;return t}function v(e){let{listEl:t,filteredTabs:r,selectedIndex:o,payload:i,countEl:d}=e;if(t.replaceChildren(),d.textContent=N(i.labels.tabsCount,r.length),r.length===0){let s=document.createElement("div");s.className="empty",s.textContent=i.labels.emptySearch,t.appendChild(s);return}let c=null;r.forEach((s,u)=>{let l=document.createElement("div");l.className=u===o?"row selected":"row",l.setAttribute("role","option"),l.setAttribute("aria-selected",u===o?"true":"false");let x=_(s),p=document.createElement("div");p.className="meta";let m=document.createElement("div");m.className="title-line";let h=document.createElement("span");if(h.className="title",h.textContent=s.title,m.appendChild(h),s.active){let n=document.createElement("span");n.className="badge badge-current",n.textContent=i.labels.currentBadge,m.appendChild(n)}else if(!s.isCurrentWindow){let n=document.createElement("span");n.className="badge badge-window",n.textContent=i.labels.otherWindowBadge,m.appendChild(n)}let w=document.createElement("div");w.className="domain",w.textContent=s.domain,p.appendChild(m),p.appendChild(w);let b=document.createElement("button");b.type="button",b.className="close-btn",b.setAttribute("aria-label",i.labels.closeTabAria),b.title=i.labels.closeTabAria,b.appendChild(I("M18 6 6 18M6 6l12 12",14,2)),b.addEventListener("click",n=>{n.preventDefault(),n.stopPropagation(),$(e,s.id)}),l.addEventListener("mouseenter",()=>{e.selectedIndex!==u&&(e.selectedIndex=u,A(e))}),l.addEventListener("click",()=>{P(e,s)}),l.appendChild(x),l.appendChild(p),l.appendChild(b),t.appendChild(l),u===o&&(c=l)}),c&&c.scrollIntoView({block:"nearest"})}function A(e){e.listEl.querySelectorAll(".row").forEach((r,o)=>{let i=o===e.selectedIndex;r.classList.toggle("selected",i),r.setAttribute("aria-selected",i?"true":"false"),i&&r.scrollIntoView({block:"nearest"})})}async function P(e,t){e.close(),await E({type:"NEXUS_SWITCH_TAB",tabId:t.id,windowId:t.windowId})}async function $(e,t){e.allTabs=e.allTabs.filter(o=>o.id!==t),e.filteredTabs=y(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),v(e);let r=await E({type:"NEXUS_CLOSE_TAB",tabId:t});if(r&&Array.isArray(r.tabs)){if(g!==e)return;e.allTabs=r.tabs,e.filteredTabs=y(e.allTabs,e.query),e.filteredTabs.length===0?e.selectedIndex=0:e.selectedIndex>=e.filteredTabs.length&&(e.selectedIndex=e.filteredTabs.length-1),v(e)}}function B(e){if(typeof document>"u")return;if(g){g.stepSelection(1),g.searchInput.focus();return}document.querySelectorAll(`[${T}="true"]`).forEach(a=>a.remove());let t=document.createElement("div");t.setAttribute(T,"true");let r=t.attachShadow({mode:"closed"}),o=L(e),i=document.createElement("style");i.textContent=D(o);let d=document.createElement("div");d.className="backdrop";let c=document.createElement("div");c.className="panel",c.setAttribute("role","dialog"),c.setAttribute("aria-modal","true");let s=document.createElement("div");s.className="header";let u=document.createElement("span");u.className="search-icon",u.appendChild(I("M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z",16,2));let l=document.createElement("input");l.type="text",l.className="search-input",l.placeholder=e.labels.searchPlaceholder,l.autocomplete="off",l.spellcheck=!1;let x=document.createElement("span");x.className="count-badge",s.appendChild(u),s.appendChild(l),s.appendChild(x);let p=document.createElement("div");p.className="list",p.setAttribute("role","listbox");let m=document.createElement("div");m.className="footer",m.textContent=e.labels.footerHint,c.appendChild(s),c.appendChild(p),c.appendChild(m),d.appendChild(c),r.appendChild(i),r.appendChild(d);let h=Array.isArray(e.tabs)?[...e.tabs]:[],w=h.length>1?1:0,b=()=>{window.removeEventListener("keydown",k,!0),t.remove(),g?.host===t&&(g=null)},n={host:t,shadow:r,payload:e,allTabs:h,filteredTabs:[...h],selectedIndex:w,query:"",searchInput:l,listEl:p,countEl:x,stepSelection(a){let f=n.filteredTabs.length;f!==0&&(n.selectedIndex=(n.selectedIndex+a+f)%f,A(n))},close:b};g=n,l.addEventListener("input",()=>{n.query=l.value,n.filteredTabs=y(n.allTabs,n.query),n.selectedIndex=0,v(n)}),d.addEventListener("click",a=>{a.target===d&&n.close()});let k=a=>{if(!(!g||g!==n)){if(a.key==="Escape"){a.preventDefault(),a.stopPropagation(),n.close();return}if(a.altKey&&a.code==="KeyW"){a.preventDefault(),a.stopPropagation(),n.stepSelection(a.shiftKey?-1:1);return}if(a.key==="ArrowDown"){a.preventDefault(),a.stopPropagation(),n.stepSelection(1);return}if(a.key==="ArrowUp"){a.preventDefault(),a.stopPropagation(),n.stepSelection(-1);return}if(a.key==="Tab"){a.preventDefault(),a.stopPropagation(),n.stepSelection(a.shiftKey?-1:1);return}if(a.key==="Enter"){a.preventDefault(),a.stopPropagation();let f=n.filteredTabs[n.selectedIndex];f&&P(n,f);return}if(a.key==="Delete"||a.key==="Backspace"&&l.value.length===0){let f=n.filteredTabs[n.selectedIndex];f&&(a.preventDefault(),a.stopPropagation(),$(n,f.id))}}};window.addEventListener("keydown",k,!0),v(n),(document.documentElement||document.body).appendChild(t),requestAnimationFrame(()=>{l.focus()})}function R(){let e=globalThis;if(e.__nexusTabSwitcherRegistered)return;let t=C();t?.runtime?.onMessage?.addListener&&(e.__nexusTabSwitcherRegistered=!0,t.runtime.onMessage.addListener((r,o,i)=>{if(!r||typeof r!="object")return;let d=r;if(d.type==="NEXUS_TAB_SWITCHER_COMMAND"&&d.payload)return B(d.payload),i({ok:!0}),!0}))}R();})();
