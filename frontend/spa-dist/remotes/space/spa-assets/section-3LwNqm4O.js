var e=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,t=globalThis[e];if(!t){let n,r,i=new Promise((e,t)=>{n=e,r=t});t=globalThis[e]={initPromise:i,initResolve:n,initReject:r}}var n=t.initPromise,r=`__mf_module_cache__`;globalThis[r]||={share:{},remote:{}},globalThis[r].share||={},globalThis[r].remote||={};var i=globalThis[r],a=e=>{let t=i.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(i.share))if(e.startsWith(`default:`)){let t=e.slice(8);i.share[t]===void 0&&(i.share[t]=i.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;i.share[t]===void 0&&(i.share[t]=i.share[e])}var o=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},s,c,l,u=e=>{s=e.defineStore,c=e.getActivePinia,l=e.storeToRefs,e.default},d=o(i.share,{canonical:`default:pinia`,aliases:[`pinia`]});d===void 0?a(n.then(()=>{if(d=o(i.share,{canonical:`default:pinia`,aliases:[`pinia`]}),d===void 0&&typeof t.loadLazyShares==`function`)return t.loadLazyShares([`pinia`]).then(()=>{d=o(i.share,{canonical:`default:pinia`,aliases:[`pinia`]})})}).then(()=>{if(d===void 0)throw Error(`[Module Federation] Shared module pinia was imported before federation bootstrap finished.`);u(d)})):u(d);var f=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,p=globalThis[f];if(!p){let e,t,n=new Promise((n,r)=>{e=n,t=r});p=globalThis[f]={initPromise:n,initResolve:e,initReject:t}}var m=p.initPromise,h=`__mf_module_cache__`;globalThis[h]||={share:{},remote:{}},globalThis[h].share||={},globalThis[h].remote||={};var g=globalThis[h],_=e=>{let t=g.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(g.share))if(e.startsWith(`default:`)){let t=e.slice(8);g.share[t]===void 0&&(g.share[t]=g.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;g.share[t]===void 0&&(g.share[t]=g.share[e])}var v=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},y,b=e=>{y=e.registerBackgroundService,e.default},x=v(g.share,{canonical:`default:@sentinel/shell-api/shell/backgroundServices`,aliases:[`@sentinel/shell-api/shell/backgroundServices`]});x===void 0?_(m.then(()=>{if(x=v(g.share,{canonical:`default:@sentinel/shell-api/shell/backgroundServices`,aliases:[`@sentinel/shell-api/shell/backgroundServices`]}),x===void 0&&typeof p.loadLazyShares==`function`)return p.loadLazyShares([`@sentinel/shell-api/shell/backgroundServices`]).then(()=>{x=v(g.share,{canonical:`default:@sentinel/shell-api/shell/backgroundServices`,aliases:[`@sentinel/shell-api/shell/backgroundServices`]})})}).then(()=>{if(x===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/backgroundServices was imported before federation bootstrap finished.`);b(x)})):b(x);var S=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,C=globalThis[S];if(!C){let e,t,n=new Promise((n,r)=>{e=n,t=r});C=globalThis[S]={initPromise:n,initResolve:e,initReject:t}}var w=C.initPromise,T=`__mf_module_cache__`;globalThis[T]||={share:{},remote:{}},globalThis[T].share||={},globalThis[T].remote||={};var E=globalThis[T],D=e=>{let t=E.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(E.share))if(e.startsWith(`default:`)){let t=e.slice(8);E.share[t]===void 0&&(E.share[t]=E.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;E.share[t]===void 0&&(E.share[t]=E.share[e])}var O=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},k,A,j,ee=e=>{k=e.registerNotificationTarget,A=e.registerNotificationDismissHook,j=e.registerNotificationSubscriptionSource,e.default},M=O(E.share,{canonical:`default:@sentinel/shell-api/shell/notificationRegistry`,aliases:[`@sentinel/shell-api/shell/notificationRegistry`]});M===void 0?D(w.then(()=>{if(M=O(E.share,{canonical:`default:@sentinel/shell-api/shell/notificationRegistry`,aliases:[`@sentinel/shell-api/shell/notificationRegistry`]}),M===void 0&&typeof C.loadLazyShares==`function`)return C.loadLazyShares([`@sentinel/shell-api/shell/notificationRegistry`]).then(()=>{M=O(E.share,{canonical:`default:@sentinel/shell-api/shell/notificationRegistry`,aliases:[`@sentinel/shell-api/shell/notificationRegistry`]})})}).then(()=>{if(M===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/notificationRegistry was imported before federation bootstrap finished.`);ee(M)})):ee(M);var N=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,te=globalThis[N];if(!te){let e,t,n=new Promise((n,r)=>{e=n,t=r});te=globalThis[N]={initPromise:n,initResolve:e,initReject:t}}var ne=te.initPromise,re=`__mf_module_cache__`;globalThis[re]||={share:{},remote:{}},globalThis[re].share||={},globalThis[re].remote||={};var ie=globalThis[re],ae=e=>{let t=ie.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(ie.share))if(e.startsWith(`default:`)){let t=e.slice(8);ie.share[t]===void 0&&(ie.share[t]=ie.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;ie.share[t]===void 0&&(ie.share[t]=ie.share[e])}var oe=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},se,ce=e=>{se=e.registerSection,e.default},P=oe(ie.share,{canonical:`default:@sentinel/shell-api/shell/sectionRegistry`,aliases:[`@sentinel/shell-api/shell/sectionRegistry`]});P===void 0?ae(ne.then(()=>{if(P=oe(ie.share,{canonical:`default:@sentinel/shell-api/shell/sectionRegistry`,aliases:[`@sentinel/shell-api/shell/sectionRegistry`]}),P===void 0&&typeof te.loadLazyShares==`function`)return te.loadLazyShares([`@sentinel/shell-api/shell/sectionRegistry`]).then(()=>{P=oe(ie.share,{canonical:`default:@sentinel/shell-api/shell/sectionRegistry`,aliases:[`@sentinel/shell-api/shell/sectionRegistry`]})})}).then(()=>{if(P===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/sectionRegistry was imported before federation bootstrap finished.`);ce(P)})):ce(P);var le=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,ue=globalThis[le];if(!ue){let e,t,n=new Promise((n,r)=>{e=n,t=r});ue=globalThis[le]={initPromise:n,initResolve:e,initReject:t}}var de=ue.initPromise,fe=`__mf_module_cache__`;globalThis[fe]||={share:{},remote:{}},globalThis[fe].share||={},globalThis[fe].remote||={};var pe=globalThis[fe],me=e=>{let t=pe.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(pe.share))if(e.startsWith(`default:`)){let t=e.slice(8);pe.share[t]===void 0&&(pe.share[t]=pe.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;pe.share[t]===void 0&&(pe.share[t]=pe.share[e])}var he=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ge,_e=e=>{ge=e.assertHostPinia,e.default},ve=he(pe.share,{canonical:`default:@sentinel/shell-api/shell/shellContext`,aliases:[`@sentinel/shell-api/shell/shellContext`]});ve===void 0?me(de.then(()=>{if(ve=he(pe.share,{canonical:`default:@sentinel/shell-api/shell/shellContext`,aliases:[`@sentinel/shell-api/shell/shellContext`]}),ve===void 0&&typeof ue.loadLazyShares==`function`)return ue.loadLazyShares([`@sentinel/shell-api/shell/shellContext`]).then(()=>{ve=he(pe.share,{canonical:`default:@sentinel/shell-api/shell/shellContext`,aliases:[`@sentinel/shell-api/shell/shellContext`]})})}).then(()=>{if(ve===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/shellContext was imported before federation bootstrap finished.`);_e(ve)})):_e(ve);var ye=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,be=globalThis[ye];if(!be){let e,t,n=new Promise((n,r)=>{e=n,t=r});be=globalThis[ye]={initPromise:n,initResolve:e,initReject:t}}var xe=be.initPromise,Se=`__mf_module_cache__`;globalThis[Se]||={share:{},remote:{}},globalThis[Se].share||={},globalThis[Se].remote||={};var Ce=globalThis[Se],F=e=>{let t=Ce.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Ce.share))if(e.startsWith(`default:`)){let t=e.slice(8);Ce.share[t]===void 0&&(Ce.share[t]=Ce.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Ce.share[t]===void 0&&(Ce.share[t]=Ce.share[e])}var we=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Te,Ee,I=e=>{Te=e.registerSidebarFilterSubTabs,Ee=e.registerSidebarSectionTab,e.default},De=we(Ce.share,{canonical:`default:@sentinel/shell-api/shell/sidebarRegistry`,aliases:[`@sentinel/shell-api/shell/sidebarRegistry`]});De===void 0?F(xe.then(()=>{if(De=we(Ce.share,{canonical:`default:@sentinel/shell-api/shell/sidebarRegistry`,aliases:[`@sentinel/shell-api/shell/sidebarRegistry`]}),De===void 0&&typeof be.loadLazyShares==`function`)return be.loadLazyShares([`@sentinel/shell-api/shell/sidebarRegistry`]).then(()=>{De=we(Ce.share,{canonical:`default:@sentinel/shell-api/shell/sidebarRegistry`,aliases:[`@sentinel/shell-api/shell/sidebarRegistry`]})})}).then(()=>{if(De===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/sidebarRegistry was imported before federation bootstrap finished.`);I(De)})):I(De);var L=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,R=globalThis[L];if(!R){let e,t,n=new Promise((n,r)=>{e=n,t=r});R=globalThis[L]={initPromise:n,initResolve:e,initReject:t}}var Oe=R.initPromise,ke=`__mf_module_cache__`;globalThis[ke]||={share:{},remote:{}},globalThis[ke].share||={},globalThis[ke].remote||={};var Ae=globalThis[ke],je=e=>{let t=Ae.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Ae.share))if(e.startsWith(`default:`)){let t=e.slice(8);Ae.share[t]===void 0&&(Ae.share[t]=Ae.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Ae.share[t]===void 0&&(Ae.share[t]=Ae.share[e])}var Me=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Ne,Pe,Fe,Ie,Le,z,Re,ze,B,Be,Ve,V,He,Ue,H,We,Ge,U,W,Ke,qe,G,Je,Ye,Xe,Ze,Qe,K,$e,et,tt,nt,rt,it,at,ot=e=>{Ne=e.vModelText,Pe=e.vShow,Fe=e.withModifiers,Ie=e.isRef,Le=e.markRaw,z=e.ref,Re=e.shallowRef,ze=e.toRef,B=e.unref,Be=e.normalizeClass,Ve=e.normalizeStyle,V=e.toDisplayString,He=e.Fragment,Ue=e.Teleport,H=e.computed,We=e.createBlock,Ge=e.createCommentVNode,U=e.createElementBlock,W=e.createElementVNode,Ke=e.createStaticVNode,qe=e.createTextVNode,G=e.createVNode,Je=e.defineComponent,Ye=e.nextTick,Xe=e.onBeforeUnmount,Ze=e.onMounted,Qe=e.onUnmounted,K=e.openBlock,$e=e.renderList,et=e.renderSlot,tt=e.useId,nt=e.useTemplateRef,rt=e.watch,it=e.withCtx,at=e.withDirectives,e.default},st=Me(Ae.share,{canonical:`default:vue`,aliases:[`vue`]});st===void 0?je(Oe.then(()=>{if(st=Me(Ae.share,{canonical:`default:vue`,aliases:[`vue`]}),st===void 0&&typeof R.loadLazyShares==`function`)return R.loadLazyShares([`vue`]).then(()=>{st=Me(Ae.share,{canonical:`default:vue`,aliases:[`vue`]})})}).then(()=>{if(st===void 0)throw Error(`[Module Federation] Shared module vue was imported before federation bootstrap finished.`);ot(st)})):ot(st);var ct=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,lt=globalThis[ct];if(!lt){let e,t,n=new Promise((n,r)=>{e=n,t=r});lt=globalThis[ct]={initPromise:n,initResolve:e,initReject:t}}var ut=lt.initPromise,dt=`__mf_module_cache__`;globalThis[dt]||={share:{},remote:{}},globalThis[dt].share||={},globalThis[dt].remote||={};var ft=globalThis[dt],pt=e=>{let t=ft.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(ft.share))if(e.startsWith(`default:`)){let t=e.slice(8);ft.share[t]===void 0&&(ft.share[t]=ft.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;ft.share[t]===void 0&&(ft.share[t]=ft.share[e])}var mt=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ht,gt=e=>{ht=e.useUserLocation,e.default},_t=mt(ft.share,{canonical:`default:@sentinel/map-kit/composables/useUserLocation`,aliases:[`@sentinel/map-kit/composables/useUserLocation`]});_t===void 0?pt(ut.then(()=>{if(_t=mt(ft.share,{canonical:`default:@sentinel/map-kit/composables/useUserLocation`,aliases:[`@sentinel/map-kit/composables/useUserLocation`]}),_t===void 0&&typeof lt.loadLazyShares==`function`)return lt.loadLazyShares([`@sentinel/map-kit/composables/useUserLocation`]).then(()=>{_t=mt(ft.share,{canonical:`default:@sentinel/map-kit/composables/useUserLocation`,aliases:[`@sentinel/map-kit/composables/useUserLocation`]})})}).then(()=>{if(_t===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/composables/useUserLocation was imported before federation bootstrap finished.`);gt(_t)})):gt(_t);var vt=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,yt=globalThis[vt];if(!yt){let e,t,n=new Promise((n,r)=>{e=n,t=r});yt=globalThis[vt]={initPromise:n,initResolve:e,initReject:t}}var bt=yt.initPromise,xt=`__mf_module_cache__`;globalThis[xt]||={share:{},remote:{}},globalThis[xt].share||={},globalThis[xt].remote||={};var St=globalThis[xt],Ct=e=>{let t=St.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(St.share))if(e.startsWith(`default:`)){let t=e.slice(8);St.share[t]===void 0&&(St.share[t]=St.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;St.share[t]===void 0&&(St.share[t]=St.share[e])}var wt=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Tt,Et=e=>{Tt=e.useDocumentEvent,e.default},Dt=wt(St.share,{canonical:`default:@sentinel/ui/composables/useDocumentEvent`,aliases:[`@sentinel/ui/composables/useDocumentEvent`]});Dt===void 0?Ct(bt.then(()=>{if(Dt=wt(St.share,{canonical:`default:@sentinel/ui/composables/useDocumentEvent`,aliases:[`@sentinel/ui/composables/useDocumentEvent`]}),Dt===void 0&&typeof yt.loadLazyShares==`function`)return yt.loadLazyShares([`@sentinel/ui/composables/useDocumentEvent`]).then(()=>{Dt=wt(St.share,{canonical:`default:@sentinel/ui/composables/useDocumentEvent`,aliases:[`@sentinel/ui/composables/useDocumentEvent`]})})}).then(()=>{if(Dt===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/composables/useDocumentEvent was imported before federation bootstrap finished.`);Et(Dt)})):Et(Dt);var Ot=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,kt=globalThis[Ot];if(!kt){let e,t,n=new Promise((n,r)=>{e=n,t=r});kt=globalThis[Ot]={initPromise:n,initResolve:e,initReject:t}}var At=kt.initPromise,jt=`__mf_module_cache__`;globalThis[jt]||={share:{},remote:{}},globalThis[jt].share||={},globalThis[jt].remote||={};var Mt=globalThis[jt],Nt=e=>{let t=Mt.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Mt.share))if(e.startsWith(`default:`)){let t=e.slice(8);Mt.share[t]===void 0&&(Mt.share[t]=Mt.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Mt.share[t]===void 0&&(Mt.share[t]=Mt.share[e])}var Pt=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Ft,It,Lt,Rt=e=>{Ft=e.usePersistedObject,It=e.usePersistedRef,Lt=e.usePersistedStringSet,e.default},zt=Pt(Mt.share,{canonical:`default:@sentinel/shell-api/stores/_persist`,aliases:[`@sentinel/shell-api/stores/_persist`]});zt===void 0?Nt(At.then(()=>{if(zt=Pt(Mt.share,{canonical:`default:@sentinel/shell-api/stores/_persist`,aliases:[`@sentinel/shell-api/stores/_persist`]}),zt===void 0&&typeof kt.loadLazyShares==`function`)return kt.loadLazyShares([`@sentinel/shell-api/stores/_persist`]).then(()=>{zt=Pt(Mt.share,{canonical:`default:@sentinel/shell-api/stores/_persist`,aliases:[`@sentinel/shell-api/stores/_persist`]})})}).then(()=>{if(zt===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/_persist was imported before federation bootstrap finished.`);Rt(zt)})):Rt(zt);var Bt=`sentinel_space_overlayStates`,Vt=`sentinel_space_mapSatellites`,Ht=`sentinel_space_globeSatellites`;function Ut(e,t){try{let n=localStorage.getItem(e);if(n===null)return;localStorage.getItem(t)===null&&localStorage.setItem(t,n),localStorage.removeItem(e)}catch{}}function Wt(e){return e===`2d`||e===`3d`}var Gt={iss:!0,groundTrack:!0,footprint:!0,daynight:!0},Kt=s(`space`,()=>{let e=Ft(Bt,Gt),t=z(``),n=z(!1),r=z(null),i=z(null),a=It(`sentinel_space_filterQuery`,``),o=It(`sentinel_space_filterExpandedNorad`,``),s=It(`sentinel_space_filterCategory`,``),c=z([]),l=It(`sentinel_space_passesMinEl`,35),u=It(`sentinel_space_passesHours`,24),d=It(`sentinel_space_passesFiltersExpanded`,!1),f=It(`sentinel_space_passesExpandedKey`,``),p=Lt(`sentinel_space_passesActiveFilters`),m=It(`sentinel_space_passesSearchQuery`,``),h=It(`sentinel_space_viewMode`,`2d`,Wt);Ut(Ht,Vt);let g=Ft(Vt,{}),_=H(()=>Object.keys(g.value).length),v=z(null),y=It(`sentinel_space_globeAutoRotate`,!1,e=>typeof e==`boolean`);function b(e){h.value=e}function x(){y.value=!y.value}function S(e){return e in g.value}function C(e,t){return S(e)?(w(e),!0):_.value>=12?!1:(g.value={...g.value,[e]:t},!0)}function w(e){if(!S(e))return;let{[e]:t,...n}=g.value;g.value=n,v.value===e&&(v.value=null)}function T(){g.value={},v.value=null}function E(e){v.value=e}function D(t,n){e.value[t]=n}function O(e){t.value=e}function k(e){s.value=e}function A(e){c.value=e}function j(){n.value=!n.value}function ee(e,t){r.value=e,i.value=t}return{overlayStates:e,filterQuery:t,filterOpen:n,mapCenter:r,mapZoom:i,setOverlay:D,setFilter:O,setSpaceFilterCategory:k,setSpaceAvailableCategories:A,toggleFilter:j,saveMapState:ee,searchQuery:a,searchExpandedNorad:o,spaceFilterCategory:s,spaceAvailableCategories:c,passesMinEl:l,passesHours:u,passesFiltersOpen:d,passesExpandedKey:f,passesActiveFilters:p,passesSearchQuery:m,viewMode:h,setViewMode:b,globeAutoRotate:y,toggleGlobeAutoRotate:x,mapSatellites:g,mapSatelliteCount:_,isOnMap:S,toggleMapSatellite:C,removeMapSatellite:w,clearMapSatellites:T,hoveredNoradId:v,setHoveredSatellite:E}}),qt=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Jt=globalThis[qt];if(!Jt){let e,t,n=new Promise((n,r)=>{e=n,t=r});Jt=globalThis[qt]={initPromise:n,initResolve:e,initReject:t}}var Yt=Jt.initPromise,Xt=`__mf_module_cache__`;globalThis[Xt]||={share:{},remote:{}},globalThis[Xt].share||={},globalThis[Xt].remote||={};var Zt=globalThis[Xt],Qt=e=>{let t=Zt.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Zt.share))if(e.startsWith(`default:`)){let t=e.slice(8);Zt.share[t]===void 0&&(Zt.share[t]=Zt.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Zt.share[t]===void 0&&(Zt.share[t]=Zt.share[e])}var $t=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},en,tn=e=>{en=e.useBasemapStore,e.default},nn=$t(Zt.share,{canonical:`default:@sentinel/shell-api/stores/basemap`,aliases:[`@sentinel/shell-api/stores/basemap`]});nn===void 0?Qt(Yt.then(()=>{if(nn=$t(Zt.share,{canonical:`default:@sentinel/shell-api/stores/basemap`,aliases:[`@sentinel/shell-api/stores/basemap`]}),nn===void 0&&typeof Jt.loadLazyShares==`function`)return Jt.loadLazyShares([`@sentinel/shell-api/stores/basemap`]).then(()=>{nn=$t(Zt.share,{canonical:`default:@sentinel/shell-api/stores/basemap`,aliases:[`@sentinel/shell-api/stores/basemap`]})})}).then(()=>{if(nn===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/basemap was imported before federation bootstrap finished.`);tn(nn)})):tn(nn);var rn=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,an=globalThis[rn];if(!an){let e,t,n=new Promise((n,r)=>{e=n,t=r});an=globalThis[rn]={initPromise:n,initResolve:e,initReject:t}}var on=an.initPromise,sn=`__mf_module_cache__`;globalThis[sn]||={share:{},remote:{}},globalThis[sn].share||={},globalThis[sn].remote||={};var cn=globalThis[sn],ln=e=>{let t=cn.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(cn.share))if(e.startsWith(`default:`)){let t=e.slice(8);cn.share[t]===void 0&&(cn.share[t]=cn.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;cn.share[t]===void 0&&(cn.share[t]=cn.share[e])}var un=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},dn,fn=e=>{dn=e.useNotificationsStore,e.default},pn=un(cn.share,{canonical:`default:@sentinel/shell-api/stores/notifications`,aliases:[`@sentinel/shell-api/stores/notifications`]});pn===void 0?ln(on.then(()=>{if(pn=un(cn.share,{canonical:`default:@sentinel/shell-api/stores/notifications`,aliases:[`@sentinel/shell-api/stores/notifications`]}),pn===void 0&&typeof an.loadLazyShares==`function`)return an.loadLazyShares([`@sentinel/shell-api/stores/notifications`]).then(()=>{pn=un(cn.share,{canonical:`default:@sentinel/shell-api/stores/notifications`,aliases:[`@sentinel/shell-api/stores/notifications`]})})}).then(()=>{if(pn===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/notifications was imported before federation bootstrap finished.`);fn(pn)})):fn(pn);var mn=`space_pass_notifs`,hn=`passNotifEnabled_`;function gn(){try{let e=localStorage.getItem(mn);if(e){let t=JSON.parse(e);if(t&&typeof t==`object`&&!Array.isArray(t))return t}}catch{}return{}}function _n(e){try{localStorage.setItem(mn,JSON.stringify(e))}catch{}}var vn=!1;function yn(){if(!vn){vn=!0;try{let e=gn(),t=!1;for(let n=0;n<localStorage.length;n++){let r=localStorage.key(n);if(!r||!r.startsWith(hn)||localStorage.getItem(r)!==`1`)continue;let i=r.slice(17);e[i]||(e[i]={name:i===`25544`?`ISS (ZARYA)`:i,bell:!0},t=!0)}for(let[n,r]of Object.entries(e))r.bell===void 0&&(e[n]={...r,bell:!1},t=!0);t&&_n(e);let n=[];for(let e=0;e<localStorage.length;e++){let t=localStorage.key(e);t&&t.startsWith(hn)&&n.push(t)}n.forEach(e=>{try{localStorage.removeItem(e)}catch{}})}catch{}}}function bn(){return yn(),gn()}function xn(e){return e===`25544`?`ISS (ZARYA)`:e}function Sn(e,t){let n=e[t];n&&n.bell===!1&&!n.autoTune&&!n.record&&delete e[t]}function Cn(e){yn();let t=gn()[e];return!!t&&t.bell!==!1}function wn(e,t,n){yn();let r=gn(),i=r[e];t?r[e]={...i,name:n||i?.name||xn(e),bell:!0}:i&&(i.bell=!1,Sn(r,e)),_n(r)}function Tn(e){return yn(),!!gn()[e]?.autoTune}function En(e,t,n){yn();let r=gn(),i=r[e];t?r[e]={...i,name:n?.name||i?.name||xn(e),bell:i?i.bell!==!1:!1,autoTune:!0,downlinkHz:n?.downlinkHz??i?.downlinkHz,downlinkMode:n?.downlinkMode??i?.downlinkMode}:i&&(i.autoTune=!1,i.record=!1,Sn(r,e)),_n(r)}function Dn(e){return yn(),!!gn()[e]?.record}function On(e,t,n){yn();let r=gn(),i=r[e];t?r[e]={...i,name:n?.name||i?.name||xn(e),bell:i?i.bell!==!1:!1,autoTune:!0,record:!0,downlinkHz:n?.downlinkHz??i?.downlinkHz,downlinkMode:n?.downlinkMode??i?.downlinkMode}:i&&(i.record=!1,Sn(r,e)),_n(r)}function kn(e,t){if(!t)return;yn();let n=gn();n[e]&&n[e].name!==t&&(n[e]={...n[e],name:t},_n(n))}var An=null,jn=null;function Mn(e){if(An=e,jn){let{noradId:t,name:n}=jn;jn=null,e(t,n)}}function Nn(){An=null}var Pn={sectionId:`space`,priority:10,matches:e=>!!e.noradId,open(e,{router:t}){let n=e.noradId,r=e.satName||e.title||n;An?An(n,r):(jn={noradId:n,name:r},t.push(`/space/`))}};function Fn(e){let t=e.noradId;t&&Tn(t)&&(En(t,!1),document.dispatchEvent(new CustomEvent(`satellite-auto-tune-changed`,{detail:{noradId:t,enabled:!1}})))}var In=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Ln=globalThis[In];if(!Ln){let e,t,n=new Promise((n,r)=>{e=n,t=r});Ln=globalThis[In]={initPromise:n,initResolve:e,initReject:t}}var Rn=Ln.initPromise,zn=`__mf_module_cache__`;globalThis[zn]||={share:{},remote:{}},globalThis[zn].share||={},globalThis[zn].remote||={};var Bn=globalThis[zn],Vn=e=>{let t=Bn.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Bn.share))if(e.startsWith(`default:`)){let t=e.slice(8);Bn.share[t]===void 0&&(Bn.share[t]=Bn.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Bn.share[t]===void 0&&(Bn.share[t]=Bn.share[e])}var Hn=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Un,Wn=e=>{Un=e.useTrackingStore,e.default},Gn=Hn(Bn.share,{canonical:`default:@sentinel/shell-api/stores/tracking`,aliases:[`@sentinel/shell-api/stores/tracking`]});Gn===void 0?Vn(Rn.then(()=>{if(Gn=Hn(Bn.share,{canonical:`default:@sentinel/shell-api/stores/tracking`,aliases:[`@sentinel/shell-api/stores/tracking`]}),Gn===void 0&&typeof Ln.loadLazyShares==`function`)return Ln.loadLazyShares([`@sentinel/shell-api/stores/tracking`]).then(()=>{Gn=Hn(Bn.share,{canonical:`default:@sentinel/shell-api/stores/tracking`,aliases:[`@sentinel/shell-api/stores/tracking`]})})}).then(()=>{if(Gn===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/tracking was imported before federation bootstrap finished.`);Wn(Gn)})):Wn(Gn);var Kn=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,qn=globalThis[Kn];if(!qn){let e,t,n=new Promise((n,r)=>{e=n,t=r});qn=globalThis[Kn]={initPromise:n,initResolve:e,initReject:t}}var Jn=qn.initPromise,Yn=`__mf_module_cache__`;globalThis[Yn]||={share:{},remote:{}},globalThis[Yn].share||={},globalThis[Yn].remote||={};var Xn=globalThis[Yn],Zn=e=>{let t=Xn.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Xn.share))if(e.startsWith(`default:`)){let t=e.slice(8);Xn.share[t]===void 0&&(Xn.share[t]=Xn.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Xn.share[t]===void 0&&(Xn.share[t]=Xn.share[e])}var Qn=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},$n,er=e=>{$n=e.useSdrManagerSitesStore,e.default},tr=Qn(Xn.share,{canonical:`default:@sentinel/shell-api/stores/sdrManagerSites`,aliases:[`@sentinel/shell-api/stores/sdrManagerSites`]});tr===void 0?Zn(Jn.then(()=>{if(tr=Qn(Xn.share,{canonical:`default:@sentinel/shell-api/stores/sdrManagerSites`,aliases:[`@sentinel/shell-api/stores/sdrManagerSites`]}),tr===void 0&&typeof qn.loadLazyShares==`function`)return qn.loadLazyShares([`@sentinel/shell-api/stores/sdrManagerSites`]).then(()=>{tr=Qn(Xn.share,{canonical:`default:@sentinel/shell-api/stores/sdrManagerSites`,aliases:[`@sentinel/shell-api/stores/sdrManagerSites`]})})}).then(()=>{if(tr===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/sdrManagerSites was imported before federation bootstrap finished.`);er(tr)})):er(tr);var nr=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,rr=globalThis[nr];if(!rr){let e,t,n=new Promise((n,r)=>{e=n,t=r});rr=globalThis[nr]={initPromise:n,initResolve:e,initReject:t}}var ir=rr.initPromise,ar=`__mf_module_cache__`;globalThis[ar]||={share:{},remote:{}},globalThis[ar].share||={},globalThis[ar].remote||={};var or=globalThis[ar],sr=e=>{let t=or.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(or.share))if(e.startsWith(`default:`)){let t=e.slice(8);or.share[t]===void 0&&(or.share[t]=or.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;or.share[t]===void 0&&(or.share[t]=or.share[e])}var cr=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},lr,ur=e=>{lr=e.useSettingsStore,e.default},dr=cr(or.share,{canonical:`default:@sentinel/shell-api/stores/settings`,aliases:[`@sentinel/shell-api/stores/settings`]});dr===void 0?sr(ir.then(()=>{if(dr=cr(or.share,{canonical:`default:@sentinel/shell-api/stores/settings`,aliases:[`@sentinel/shell-api/stores/settings`]}),dr===void 0&&typeof rr.loadLazyShares==`function`)return rr.loadLazyShares([`@sentinel/shell-api/stores/settings`]).then(()=>{dr=cr(or.share,{canonical:`default:@sentinel/shell-api/stores/settings`,aliases:[`@sentinel/shell-api/stores/settings`]})})}).then(()=>{if(dr===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/settings was imported before federation bootstrap finished.`);ur(dr)})):ur(dr);var fr=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,pr=globalThis[fr];if(!pr){let e,t,n=new Promise((n,r)=>{e=n,t=r});pr=globalThis[fr]={initPromise:n,initResolve:e,initReject:t}}var mr=pr.initPromise,hr=`__mf_module_cache__`;globalThis[hr]||={share:{},remote:{}},globalThis[hr].share||={},globalThis[hr].remote||={};var gr=globalThis[hr],_r=e=>{let t=gr.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(gr.share))if(e.startsWith(`default:`)){let t=e.slice(8);gr.share[t]===void 0&&(gr.share[t]=gr.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;gr.share[t]===void 0&&(gr.share[t]=gr.share[e])}var vr=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},yr,br=e=>{yr=e.useSectionMapStyle,e.default},xr=vr(gr.share,{canonical:`default:@sentinel/map-kit/composables/useSectionMapStyle`,aliases:[`@sentinel/map-kit/composables/useSectionMapStyle`]});xr===void 0?_r(mr.then(()=>{if(xr=vr(gr.share,{canonical:`default:@sentinel/map-kit/composables/useSectionMapStyle`,aliases:[`@sentinel/map-kit/composables/useSectionMapStyle`]}),xr===void 0&&typeof pr.loadLazyShares==`function`)return pr.loadLazyShares([`@sentinel/map-kit/composables/useSectionMapStyle`]).then(()=>{xr=vr(gr.share,{canonical:`default:@sentinel/map-kit/composables/useSectionMapStyle`,aliases:[`@sentinel/map-kit/composables/useSectionMapStyle`]})})}).then(()=>{if(xr===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/composables/useSectionMapStyle was imported before federation bootstrap finished.`);br(xr)})):br(xr);var Sr=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Cr=globalThis[Sr];if(!Cr){let e,t,n=new Promise((n,r)=>{e=n,t=r});Cr=globalThis[Sr]={initPromise:n,initResolve:e,initReject:t}}var wr=Cr.initPromise,Tr=`__mf_module_cache__`;globalThis[Tr]||={share:{},remote:{}},globalThis[Tr].share||={},globalThis[Tr].remote||={};var Er=globalThis[Tr],Dr=e=>{let t=Er.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Er.share))if(e.startsWith(`default:`)){let t=e.slice(8);Er.share[t]===void 0&&(Er.share[t]=Er.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Er.share[t]===void 0&&(Er.share[t]=Er.share[e])}var Or=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},kr,Ar=e=>{kr=e.default??e},jr=Or(Er.share,{canonical:`default:@sentinel/map-kit/MapLibreMap.vue`,aliases:[`@sentinel/map-kit/MapLibreMap.vue`]});jr===void 0?Dr(wr.then(()=>{if(jr=Or(Er.share,{canonical:`default:@sentinel/map-kit/MapLibreMap.vue`,aliases:[`@sentinel/map-kit/MapLibreMap.vue`]}),jr===void 0&&typeof Cr.loadLazyShares==`function`)return Cr.loadLazyShares([`@sentinel/map-kit/MapLibreMap.vue`]).then(()=>{jr=Or(Er.share,{canonical:`default:@sentinel/map-kit/MapLibreMap.vue`,aliases:[`@sentinel/map-kit/MapLibreMap.vue`]})})}).then(()=>{if(jr===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/MapLibreMap.vue was imported before federation bootstrap finished.`);Ar(jr)})):Ar(jr);var Mr=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Nr=globalThis[Mr];if(!Nr){let e,t,n=new Promise((n,r)=>{e=n,t=r});Nr=globalThis[Mr]={initPromise:n,initResolve:e,initReject:t}}var Pr=Nr.initPromise,Fr=`__mf_module_cache__`;globalThis[Fr]||={share:{},remote:{}},globalThis[Fr].share||={},globalThis[Fr].remote||={};var Ir=globalThis[Fr],Lr=e=>{let t=Ir.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Ir.share))if(e.startsWith(`default:`)){let t=e.slice(8);Ir.share[t]===void 0&&(Ir.share[t]=Ir.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Ir.share[t]===void 0&&(Ir.share[t]=Ir.share[e])}var Rr=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},zr,Br=e=>{zr=e.SentinelControlBase,e.default},Vr=Rr(Ir.share,{canonical:`default:@sentinel/map-kit/sentinel-control-base/SentinelControlBase`,aliases:[`@sentinel/map-kit/sentinel-control-base/SentinelControlBase`]});Vr===void 0?Lr(Pr.then(()=>{if(Vr=Rr(Ir.share,{canonical:`default:@sentinel/map-kit/sentinel-control-base/SentinelControlBase`,aliases:[`@sentinel/map-kit/sentinel-control-base/SentinelControlBase`]}),Vr===void 0&&typeof Nr.loadLazyShares==`function`)return Nr.loadLazyShares([`@sentinel/map-kit/sentinel-control-base/SentinelControlBase`]).then(()=>{Vr=Rr(Ir.share,{canonical:`default:@sentinel/map-kit/sentinel-control-base/SentinelControlBase`,aliases:[`@sentinel/map-kit/sentinel-control-base/SentinelControlBase`]})})}).then(()=>{if(Vr===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/sentinel-control-base/SentinelControlBase was imported before federation bootstrap finished.`);Br(Vr)})):Br(Vr);function Hr(){let e=document.createElement(`canvas`);e.width=e.height=96;let t=e.getContext(`2d`);return t.beginPath(),t.moveTo(48,37),t.lineTo(57,48),t.lineTo(48,59),t.lineTo(39,48),t.closePath(),t.fillStyle=`#ffffff`,t.fill(),t.fillStyle=`rgba(255,255,255,0.6)`,t.fillRect(20,44,15,8),t.fillRect(61,44,15,8),t.strokeStyle=`rgba(255,255,255,0.6)`,t.lineWidth=2,t.beginPath(),t.moveTo(48,37),t.lineTo(48,27),t.stroke(),t.getImageData(0,0,96,96)}function Ur(e=`#c8ff00`){let t=document.createElement(`canvas`);t.width=t.height=96;let n=t.getContext(`2d`);return n.fillStyle=`rgba(0,0,0,0.10)`,n.fillRect(8,8,80,80),n.strokeStyle=e,n.lineWidth=2.5,n.lineCap=`square`,[[8,8,1,1],[88,8,-1,1],[8,88,1,-1],[88,88,-1,-1]].forEach(([e,t,r,i])=>{n.beginPath(),n.moveTo(e+r*14,t),n.lineTo(e,t),n.lineTo(e,t+i*14),n.stroke()}),n.getImageData(0,0,96,96)}function Wr(e){let t=e.type===`Polygon`?[e.coordinates[0]]:e.coordinates.map(e=>e[0]),n=[{type:`Feature`,geometry:e,properties:{}}];for(let e of t)for(let t of Gr(e))n.push({type:`Feature`,geometry:{type:`LineString`,coordinates:t},properties:{}});return{type:`FeatureCollection`,features:n}}function Gr(e){let t=e=>Math.abs(Math.abs(e[0])-180)<1e-6,n=[],r=[];for(let i=0;i<e.length;i++){let a=e[i],o=e[i-1];o&&t(o)&&t(a)?(r.length>1&&n.push(r),r=[a]):r.push(a)}return r.length>1&&n.push(r),n}var Kr=`Pass alerts enabled`,qr=[Kr,`Pass notifications enabled`],Jr=class{_ctx;constructor(e){this._ctx=e}get enabled(){return Cn(this._ctx.getActiveNoradId())}onActivated(){}stop(){}toggleEnabled(){this.toggle()}_dismissEnabledAlert(e){let{notificationsStore:t}=this._ctx;t.items.filter(t=>t.type===`tracking`&&t.noradId===e&&qr.includes(t.detail)).map(e=>e.id).forEach(e=>t.dismiss(e))}toggle(){let{notificationsStore:e,getUserLocation:t,getActiveNoradId:n,getActiveSatName:r}=this._ctx,i=n(),a=r();if(this.enabled)wn(i,!1),this._dismissEnabledAlert(i),document.dispatchEvent(new CustomEvent(`satellite-pass-notif-changed`,{detail:{noradId:i,enabled:!1}}));else{if(!t()){let e=setInterval(()=>{t()&&(clearInterval(e),wn(i,!0,a),document.dispatchEvent(new CustomEvent(`satellite-pass-notif-changed`,{detail:{noradId:i,enabled:!0}})))},500);setTimeout(()=>clearInterval(e),3e4);return}wn(i,!0,a),document.dispatchEvent(new CustomEvent(`satellite-pass-notif-changed`,{detail:{noradId:i,enabled:!0}})),e.add({type:`tracking`,title:a,detail:Kr,noradId:i,action:{label:`DISABLE ALERTS`,callback:()=>{wn(i,!1),this._dismissEnabledAlert(i),document.dispatchEvent(new CustomEvent(`satellite-pass-notif-changed`,{detail:{noradId:i,enabled:!1}}))}}})}}},Yr=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Xr=globalThis[Yr];if(!Xr){let e,t,n=new Promise((n,r)=>{e=n,t=r});Xr=globalThis[Yr]={initPromise:n,initResolve:e,initReject:t}}var Zr=Xr.initPromise,Qr=`__mf_module_cache__`;globalThis[Qr]||={share:{},remote:{}},globalThis[Qr].share||={},globalThis[Qr].remote||={};var $r=globalThis[Qr],ei=e=>{let t=$r.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys($r.share))if(e.startsWith(`default:`)){let t=e.slice(8);$r.share[t]===void 0&&($r.share[t]=$r.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;$r.share[t]===void 0&&($r.share[t]=$r.share[e])}var ti=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ni,ri,ii=e=>{ni=e.isBrightBasemap,ri=e.overlayAccentColor,e.default},ai=ti($r.share,{canonical:`default:@sentinel/map-kit/utils/mapTheme`,aliases:[`@sentinel/map-kit/utils/mapTheme`]});ai===void 0?ei(Zr.then(()=>{if(ai=ti($r.share,{canonical:`default:@sentinel/map-kit/utils/mapTheme`,aliases:[`@sentinel/map-kit/utils/mapTheme`]}),ai===void 0&&typeof Xr.loadLazyShares==`function`)return Xr.loadLazyShares([`@sentinel/map-kit/utils/mapTheme`]).then(()=>{ai=ti($r.share,{canonical:`default:@sentinel/map-kit/utils/mapTheme`,aliases:[`@sentinel/map-kit/utils/mapTheme`]})})}).then(()=>{if(ai===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/utils/mapTheme was imported before federation bootstrap finished.`);ii(ai)})):ii(ai);var oi=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,si=globalThis[oi];if(!si){let e,t,n=new Promise((n,r)=>{e=n,t=r});si=globalThis[oi]={initPromise:n,initResolve:e,initReject:t}}var ci=si.initPromise,li=`__mf_module_cache__`;globalThis[li]||={share:{},remote:{}},globalThis[li].share||={},globalThis[li].remote||={};var ui=globalThis[li],di=e=>{let t=ui.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(ui.share))if(e.startsWith(`default:`)){let t=e.slice(8);ui.share[t]===void 0&&(ui.share[t]=ui.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;ui.share[t]===void 0&&(ui.share[t]=ui.share[e])}var fi=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},pi,mi=e=>{e.AJAXError,e.AttributionControl,e.BoxZoomHandler,e.CanvasSource,e.CooperativeGesturesHandler,e.DoubleClickZoomHandler,e.DragPanHandler,e.DragRotateHandler,e.EXTENT,e.EdgeInsets,e.ErrorEvent,e.Event,e.Evented,e.FullscreenControl,e.FullscreenEvent,e.GPUInitializationError,e.GeoJSONSource,e.GeolocateControl,e.GeolocateErrorEvent,e.GeolocateEvent,e.GeolocatePositionEvent,e.GlobeControl,e.Hash,e.ImageSource,e.KeyboardHandler,e.LngLat,e.LngLatBounds,e.LogoControl,e.Map,e.MapLibreMap,e.MapBoxZoomEvent,e.MapContextEvent,e.MapLibreEvent,e.MapMouseEvent,e.MapMovementEvent,e.MapProjectionEvent,e.MapSourceDataEvent,e.MapStyleDataEvent,e.MapStyleImageMissingEvent,e.MapStyleLoadEvent,e.MapTerrainEvent,e.MapTouchEvent,e.MapWheelEvent,pi=e.Marker,e.MarkerClickEvent,e.MarkerDragEvent,e.MercatorCoordinate,e.NavigationControl,e.Point,e.Popup,e.PopupEvent,e.RasterDEMTileSource,e.RasterTileSource,e.ScaleControl,e.ScrollZoomHandler,e.Style,e.TerrainControl,e.TwoFingersTouchPitchHandler,e.TwoFingersTouchRotateHandler,e.TwoFingersTouchZoomHandler,e.TwoFingersTouchZoomRotateHandler,e.VectorTileSource,e.VideoSource,e.addProtocol,e.addSourceType,e.clearPrewarmedResources,e.config,e.createTileMesh,e.getGlobalDispatcher,e.getMaxParallelImageRequests,e.getRTLTextPluginStatus,e.getVersion,e.getWorkerCount,e.getWorkerUrl,e.importScriptInWorkers,e.isTimeFrozen,e.now,e.prewarm,e.removeProtocol,e.restoreNow,e.setMaxParallelImageRequests,e.setNow,e.setRTLTextPlugin,e.setWorkerCount,e.setWorkerUrl,e.default},hi=fi(ui.share,{canonical:`default:maplibre-gl`,aliases:[`maplibre-gl`]});hi===void 0?di(ci.then(()=>{if(hi=fi(ui.share,{canonical:`default:maplibre-gl`,aliases:[`maplibre-gl`]}),hi===void 0&&typeof si.loadLazyShares==`function`)return si.loadLazyShares([`maplibre-gl`]).then(()=>{hi=fi(ui.share,{canonical:`default:maplibre-gl`,aliases:[`maplibre-gl`]})})}).then(()=>{if(hi===void 0)throw Error(`[Module Federation] Shared module maplibre-gl was imported before federation bootstrap finished.`);mi(hi)})):mi(hi);var gi=class{getMap;marker=null;constructor(e){this.getMap=e}get isShown(){return this.marker!==null}show(e,t,n){this.marker?this.marker.setLngLat([e,t]):this.addMarker(_i(n,null),e,t)}replace(e,t,n,r){this.marker?.remove(),this.addMarker(_i(n,r??null),e,t)}moveTo(e,t){this.marker?.setLngLat([e,t])}showPreview(e,t,n){if(!this.marker)return;this.marker.setLngLat([e,t]);let r=this.marker.getElement().querySelectorAll(`span`);r[0]&&(r[0].textContent=n),r[1]&&r[1].classList.add(`iss-tracking-badge--hidden`)}restoreName(e){if(!this.marker)return;let t=this.marker.getElement().querySelectorAll(`span`);t[0]&&(t[0].textContent=e),t[1]&&t[1].classList.remove(`iss-tracking-badge--hidden`)}hide(){this.marker&&=(this.marker.remove(),null)}addMarker(e,t,n){this.marker=new pi({element:e,anchor:`left`,offset:[26,0]}).setLngLat([t,n]).addTo(this.getMap())}};function _i(e,t){let n=document.createElement(`div`);n.className=`iss-label`+(t?` iss-label--tracking`:``);let r=document.createElement(`span`);if(r.textContent=e,n.appendChild(r),t){let e=document.createElement(`span`);e.className=`iss-tracking-badge`,e.textContent=`TRACKING`,n.addEventListener(`mouseenter`,()=>{e.textContent=`UNTRACK`}),n.addEventListener(`mouseleave`,()=>{e.textContent=`TRACKING`}),n.addEventListener(`click`,e=>{e.stopPropagation(),t()}),n.appendChild(e)}return n}var vi=`sentinel_space_follow`,yi=`sentinel_space_activeSat`;function bi(e){try{e?localStorage.setItem(vi,JSON.stringify(e)):localStorage.removeItem(vi)}catch{}}function xi(){return wi(vi)}function Si(e){try{localStorage.setItem(yi,JSON.stringify(e))}catch{}}function Ci(){return wi(yi)}function wi(e){try{let t=localStorage.getItem(e);if(!t)return null;let n=JSON.parse(t);return n.noradId?{noradId:n.noradId,name:n.name||n.noradId}:null}catch{return null}}var Ti=class extends zr{issVisible;trackVisible;footprintVisible;_spaceStore;_trackingStore;_getUserLocation;_onSwitchSat;_pollInterval=null;_lastPosition=null;_lastDocument=null;_lastDocumentAtMs=0;_label=new gi(()=>this.map);_followEnabled=!1;_trackingRestored=!1;_pendingFollowRestore=!1;_pendingCenterOnce=!1;_activeNoradId=`25544`;_activeSatName=`ISS (ZARYA)`;_issGeojson={type:`FeatureCollection`,features:[]};_trackGeojson={type:`FeatureCollection`,features:[]};_footprintGeojson={type:`FeatureCollection`,features:[]};_onShowTracksChanged=null;_pausedNoTle=!1;_onTleRefresh=null;_passNotifier;_previewNoradId=null;_previewAbort=null;_previewPositions=new Map;_trackSuppressed=!1;constructor(e,t,n,r,i=null){super(),this._spaceStore=e,this._trackingStore=n,this._getUserLocation=r,this._onSwitchSat=i,this.issVisible=e.overlayStates.iss,this.trackVisible=!0,this.footprintVisible=!0,this._passNotifier=new Jr({notificationsStore:t,getUserLocation:r,getActiveNoradId:()=>this._activeNoradId,getActiveSatName:()=>this._activeSatName})}get buttonLabel(){return`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="10" y="10" width="4" height="4" fill="#c8ff00"/>
            <rect x="2" y="10" width="7" height="4" fill="rgba(200,255,0,0.5)"/>
            <rect x="15" y="10" width="7" height="4" fill="rgba(200,255,0,0.5)"/>
            <line x1="12" y1="2" x2="12" y2="8" stroke="rgba(200,255,0,0.5)" stroke-width="1.5"/>
            <line x1="12" y1="16" x2="12" y2="22" stroke="rgba(200,255,0,0.5)" stroke-width="1.5"/>
        </svg>`}get buttonTitle(){return`Toggle ISS tracking`}onInit(){let e=xi();if(e)this._activeNoradId=e.noradId,this._activeSatName=e.name,this._pendingFollowRestore=!0,this.issVisible=!0,this.setButtonActive(!0),this._spaceStore.setOverlay(`iss`,!0);else{let e=Ci();e&&(this._activeNoradId=e.noradId,this._activeSatName=e.name)}this.setButtonActive(this.issVisible),this.map.isStyleLoaded()?this.initLayers():this.map.once(`style.load`,()=>this.initLayers()),this._onShowTracksChanged=e=>{let t=e.detail.show;this.trackVisible=t;let n=this._trackLayoutVisibility(this.issVisible&&this.trackVisible);[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`].forEach(e=>{try{this.map.setLayoutProperty(e,`visibility`,n)}catch{}})},window.addEventListener(`sentinel:showTracksChanged`,this._onShowTracksChanged),this._onTleRefresh=()=>{this._pausedNoTle&&(this._pausedNoTle=!1,this._fetch(),this._startPolling())},document.addEventListener(`tle:refreshStatus`,this._onTleRefresh)}handleClick(){this.toggleIss()}onRemove(){this._stopPolling(),this._followEnabled&&(this._followEnabled=!1,this._trackingStore.deactivate(`space`)),this._label.hide(),this._passNotifier.stop(),this._onShowTracksChanged&&=(window.removeEventListener(`sentinel:showTracksChanged`,this._onShowTracksChanged),null),this._onTleRefresh&&=(document.removeEventListener(`tle:refreshStatus`,this._onTleRefresh),null),super.onRemove()}initLayers(){[`iss-track-past`,`iss-track-future`,`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`,`iss-footprint-fill-outer`,`iss-footprint-fill-mid`,`iss-footprint-fill-inner`,`iss-footprint-fill-core`,`iss-footprint-fill`,`iss-footprint`,`iss-bracket`,`iss-icon`].forEach(e=>{this.map.getLayer(e)&&this.map.removeLayer(e)}),[`iss-track-source`,`iss-footprint-source`,`iss-live`].forEach(e=>{try{this.map.getSource(e)&&this.map.removeSource(e)}catch{}}),[`iss-icon-sprite`,`iss-bracket-sprite`].forEach(e=>{this.map.hasImage(e)&&this.map.removeImage(e)}),this.map.addImage(`iss-icon-sprite`,Hr(),{pixelRatio:2,sdf:!1});let e=ri();this.map.addImage(`iss-bracket-sprite`,Ur(e),{pixelRatio:2,sdf:!1});let t=this._trackLayoutVisibility(this.issVisible&&this.trackVisible),n=this.issVisible&&this.footprintVisible?`visible`:`none`,r=this.issVisible?`visible`:`none`;this.map.addSource(`iss-track-source`,{type:`geojson`,data:this._trackGeojson}),this.map.addSource(`iss-footprint-source`,{type:`geojson`,data:this._footprintGeojson}),this.map.addSource(`iss-live`,{type:`geojson`,data:this._issGeojson}),this.map.addLayer({id:`iss-track-orbit0`,type:`line`,source:`iss-track-source`,filter:[`==`,[`get`,`track`],`orbit0`],layout:{visibility:t},paint:{"line-color":e,"line-width":1.5,"line-opacity":.35,"line-dasharray":[1,2]}}),this.map.addLayer({id:`iss-track-orbit1`,type:`line`,source:`iss-track-source`,filter:[`==`,[`get`,`track`],`orbit1`],layout:{visibility:t},paint:{"line-color":e,"line-width":1.5,"line-opacity":.8}}),this.map.addLayer({id:`iss-track-orbit2`,type:`line`,source:`iss-track-source`,filter:[`==`,[`get`,`track`],`orbit2`],layout:{visibility:t},paint:{"line-color":e,"line-width":1.5,"line-opacity":.55}}),this.map.addLayer({id:`iss-track-orbit3`,type:`line`,source:`iss-track-source`,filter:[`==`,[`get`,`track`],`orbit3`],layout:{visibility:t},paint:{"line-color":e,"line-width":1.5,"line-opacity":.3}}),this.map.addLayer({id:`iss-footprint-fill`,type:`fill`,source:`iss-footprint-source`,filter:[`in`,[`geometry-type`],[`literal`,[`Polygon`,`MultiPolygon`]]],layout:{visibility:n},paint:{"fill-color":`rgba(0,0,0,0.22)`,"fill-outline-color":`rgba(0,0,0,0)`,"fill-antialias":!1}}),this.map.addLayer({id:`iss-footprint`,type:`line`,source:`iss-footprint-source`,filter:[`==`,[`geometry-type`],`LineString`],layout:{visibility:n},paint:{"line-color":`#000000`,"line-width":1.2}}),this.map.addLayer({id:`iss-bracket`,type:`symbol`,source:`iss-live`,layout:{visibility:r,"icon-image":`iss-bracket-sprite`,"icon-size":.75,"icon-rotation-alignment":`viewport`,"icon-pitch-alignment":`viewport`,"icon-allow-overlap":!0,"icon-ignore-placement":!0}}),this.map.addLayer({id:`iss-icon`,type:`symbol`,source:`iss-live`,layout:{visibility:r,"icon-image":`iss-icon-sprite`,"icon-size":.75,"icon-rotate":[`get`,`track_deg`],"icon-rotation-alignment":`map`,"icon-pitch-alignment":`map`,"icon-allow-overlap":!0,"icon-ignore-placement":!0}}),this.map.on(`mouseenter`,`iss-icon`,()=>{this.map.getCanvas().style.cursor=`pointer`}),this.map.on(`mouseenter`,`iss-bracket`,()=>{this.map.getCanvas().style.cursor=`pointer`}),this.map.on(`mouseleave`,`iss-icon`,()=>{this.map.getCanvas().style.cursor=``}),this.map.on(`mouseleave`,`iss-bracket`,()=>{this.map.getCanvas().style.cursor=``}),this._startTrackingIfTleReady()}async _startTrackingIfTleReady(){let e=1;try{let t=await fetch(`/api/space/tle/status`);t.ok&&(e=(await t.json()).total??0)}catch{}e===0?(this._showNoTleOverlay(),this._pausedNoTle=!0):(this._fetch(),this._startPolling())}_showNoTleOverlay(){document.getElementById(`no-tle-overlay`)?.classList.remove(`hidden`)}_hideNoTleOverlay(){document.getElementById(`no-tle-overlay`)?.classList.add(`hidden`)}_obsQuery(){let e=this._getUserLocation();if(!e)return``;let[t,n]=e;return`?lat=${n}&lon=${t}`}async _fetch(){try{let e=(this._activeNoradId===`25544`?`/api/space/iss`:`/api/space/satellite/${this._activeNoradId}`)+this._obsQuery(),t=await fetch(e);if(!t.ok){(await t.json().catch(()=>({}))).no_tle_data&&(this._showNoTleOverlay(),this._pausedNoTle=!0,this._stopPolling());return}let n=await t.json();if(n.error)return;this._hideNoTleOverlay(),this._pausedNoTle=!1;let{position:r,ground_track:i,footprint:a}=n;this._lastPosition=r,this._lastDocument=n,this._lastDocumentAtMs=performance.now(),this._issGeojson={type:`FeatureCollection`,features:[{type:`Feature`,geometry:{type:`Point`,coordinates:[r.lon,r.lat]},properties:{alt_km:r.alt_km,velocity_kms:r.velocity_kms,track_deg:r.track_deg}}]},this._trackGeojson=i;try{this._footprintGeojson=Wr(a)}catch{}if(!this._previewNoradId){let e=this.map?.getSource(`iss-live`),t=this.map?.getSource(`iss-track-source`),n=this.map?.getSource(`iss-footprint-source`);e&&e.setData(this._issGeojson),t&&t.setData(this._trackGeojson),n&&n.setData(this._footprintGeojson)}this._trackingRestored||(this._trackingRestored=!0,this._passNotifier.onActivated()),this._pendingFollowRestore&&!this._previewNoradId&&this._lastPosition&&(this._pendingFollowRestore=!1,this._startFollowing()),this._pendingCenterOnce&&!this._previewNoradId&&!this._followEnabled&&(this._pendingCenterOnce=!1,this.map.flyTo({center:[r.lon,r.lat],zoom:Math.max(this.map.getZoom(),2),duration:800})),this._previewNoradId||(this.issVisible&&!this._followEnabled?this._label.show(r.lon,r.lat,this._activeSatName):this.issVisible&&this._label.isShown&&this._label.moveTo(r.lon,r.lat)),this._followEnabled&&!this._previewNoradId&&(this._label.isShown?(this._label.moveTo(r.lon,r.lat),this.map.easeTo({center:[r.lon,r.lat],duration:150,easing:e=>e}),this._updateStatusBar(r)):(this._followEnabled=!1,this._startFollowing())),document.dispatchEvent(new CustomEvent(`iss-position-update`,{detail:{...r,noradId:this._activeNoradId}}))}catch{}}_startPolling(){this._pollInterval||=setInterval(()=>this._fetch(),5e3)}_stopPolling(){this._pollInterval&&=(clearInterval(this._pollInterval),null)}get currentSatellite(){return!this.issVisible||!this._lastDocument?null:{noradId:this._activeNoradId,name:this._activeSatName,document:this._lastDocument,receivedAtMs:this._lastDocumentAtMs}}setTrackSuppressed(e){if(this._trackSuppressed===e)return;this._trackSuppressed=e;let t=(this._previewNoradId||this.issVisible)&&this.trackVisible,n=this._trackLayoutVisibility(t);for(let e of[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`])try{this.map.setLayoutProperty(e,`visibility`,n)}catch{}}_trackLayoutVisibility(e){return e&&!this._trackSuppressed?`visible`:`none`}get isFollowing(){return this._followEnabled}get followedNoradId(){return this._followEnabled?this._activeNoradId:null}get passNotificationsEnabled(){return this._passNotifier.enabled}get activeNoradId(){return this._activeNoradId}togglePassNotifications(){this._passNotifier.toggleEnabled()}stopFollowing(){this._stopFollowing()}_startFollowing(e=!1){if(!this._lastPosition)return;this._followEnabled=!0;let t=this._lastPosition,n=[t.lon,t.lat];this._label.replace(t.lon,t.lat,this._activeSatName,()=>this._stopFollowing()),this.map.easeTo({center:n,duration:600}),this._showStatusBar(t),bi({noradId:this._activeNoradId,name:this._activeSatName}),document.dispatchEvent(new CustomEvent(`satellite-follow-changed`,{detail:{noradId:this._activeNoradId,following:!0}}))}_stopFollowing(){this._followEnabled=!1,this._label.isShown&&this._lastPosition&&this._label.replace(this._lastPosition.lon,this._lastPosition.lat,this._activeSatName),this._hideStatusBar(),this.map.easeTo({center:[12,20],zoom:2,duration:600}),bi(null),document.dispatchEvent(new CustomEvent(`satellite-follow-changed`,{detail:{noradId:this._activeNoradId,following:!1}}))}_showStatusBar(e){this._trackingStore.register({id:`space`,name:this._activeSatName,domain:`space`,fields:this._buildTrackingFields(e),onUntrack:()=>this._stopFollowing()})}_hideStatusBar(){this._trackingStore.unregister(`space`)}_updateStatusBar(e){this._trackingStore.updateFields(`space`,this._buildTrackingFields(e))}_buildTrackingFields(e){return[{label:`ALT`,value:`${e.alt_km} km`},{label:`VEL`,value:`${e.velocity_kms} km/s`},{label:`HDG`,value:`${e.track_deg}°`},{label:`LAT`,value:`${e.lat}°`},{label:`LON`,value:`${e.lon}°`}]}async previewSatellite(e,t){if(this._previewNoradId===e)return;this._previewAbort&&=(this._previewAbort.abort(),null),this._previewNoradId=e;let n=new AbortController;this._previewAbort=n;try{let r=(e===`25544`?`/api/space/iss`:`/api/space/satellite/${e}`)+this._obsQuery(),i=await fetch(r,{signal:n.signal});if(!i.ok||n.signal.aborted)return;let a=await i.json();if(n.signal.aborted||this._previewNoradId!==e)return;let{position:o,ground_track:s,footprint:c}=a;this._previewPositions.set(e,o);let l={type:`FeatureCollection`,features:[]};try{l=Wr(c)}catch{}let u={type:`FeatureCollection`,features:[{type:`Feature`,geometry:{type:`Point`,coordinates:[o.lon,o.lat]},properties:{alt_km:o.alt_km,velocity_kms:o.velocity_kms,track_deg:o.track_deg}}]},d=this.map.getSource(`iss-live`),f=this.map.getSource(`iss-track-source`),p=this.map.getSource(`iss-footprint-source`);d&&d.setData(u),f&&f.setData(s),p&&p.setData(l);try{let e=this._trackLayoutVisibility(this.trackVisible),t=this.footprintVisible?`visible`:`none`;this.map.setLayoutProperty(`iss-icon`,`visibility`,`visible`),this.map.setLayoutProperty(`iss-bracket`,`visibility`,`visible`),[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`].forEach(t=>this.map.setLayoutProperty(t,`visibility`,e)),this.map.setLayoutProperty(`iss-footprint-fill`,`visibility`,t),this.map.setLayoutProperty(`iss-footprint`,`visibility`,t)}catch{}e!==this._activeNoradId&&this._label.showPreview(o.lon,o.lat,t||e);let m=`stay`;try{m=localStorage.getItem(`sentinel_space_filterHoverPreview`)||`stay`}catch{}m===`fly`&&this.map.flyTo({center:[o.lon,o.lat],zoom:Math.max(this.map.getZoom(),2),duration:800})}catch{}}clearPreview(){if(!this._previewNoradId)return;this._previewAbort&&=(this._previewAbort.abort(),null),this._previewNoradId=null;let e=this.map.getSource(`iss-live`),t=this.map.getSource(`iss-track-source`),n=this.map.getSource(`iss-footprint-source`);e&&e.setData(this._issGeojson),t&&t.setData(this._trackGeojson),n&&n.setData(this._footprintGeojson);try{let e=this.issVisible?`visible`:`none`,t=this._trackLayoutVisibility(this.issVisible&&this.trackVisible),n=this.issVisible&&this.footprintVisible?`visible`:`none`;this.map.setLayoutProperty(`iss-icon`,`visibility`,e),this.map.setLayoutProperty(`iss-bracket`,`visibility`,e),[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`].forEach(e=>this.map.setLayoutProperty(e,`visibility`,t)),this.map.setLayoutProperty(`iss-footprint-fill`,`visibility`,n),this.map.setLayoutProperty(`iss-footprint`,`visibility`,n)}catch{}this._label.isShown&&(this._label.restoreName(this._activeSatName),this._lastPosition&&this._label.moveTo(this._lastPosition.lon,this._lastPosition.lat));let r=`stay`;try{r=localStorage.getItem(`sentinel_space_filterHoverPreview`)||`stay`}catch{}r===`fly`&&this._lastPosition&&this.map.flyTo({center:[this._lastPosition.lon,this._lastPosition.lat],zoom:Math.max(this.map.getZoom(),2),duration:800})}switchSatellite(e,t,n=!1){this._previewAbort&&=(this._previewAbort.abort(),null),this._previewNoradId=null,this._pendingFollowRestore=!1,this._followEnabled&&this._stopFollowing(),this._label.hide(),n&&(this._followEnabled=!0);let r=this._activeNoradId===e;this._activeNoradId=e,this._activeSatName=t,Si({noradId:this._activeNoradId,name:this._activeSatName}),r||(this._lastPosition=this._previewPositions.get(e)??null,this._lastDocument=null),this._trackingRestored=!0,this.issVisible||(this.issVisible=!0,[`iss-icon`,`iss-bracket`].forEach(e=>{try{this.map.setLayoutProperty(e,`visibility`,`visible`)}catch{}}),[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`].forEach(e=>{try{this.map.setLayoutProperty(e,`visibility`,this._trackLayoutVisibility(this.trackVisible))}catch{}}),[`iss-footprint-fill`,`iss-footprint`].forEach(e=>{try{this.map.setLayoutProperty(e,`visibility`,this.footprintVisible?`visible`:`none`)}catch{}}),this.setButtonActive(!0),this._spaceStore.setOverlay(`iss`,!0)),kn(e,t),n&&this._lastPosition&&this._startFollowing(),this._stopPolling(),this._fetch(),this._startPolling(),document.dispatchEvent(new CustomEvent(`satellite-selected`,{detail:{noradId:e,name:t}})),this._onSwitchSat?.(e,t)}focusSatellite(e,t){this.switchSatellite(e,t,!1),this._lastPosition?this.map.flyTo({center:[this._lastPosition.lon,this._lastPosition.lat],zoom:Math.max(this.map.getZoom(),2),duration:800}):this._pendingCenterOnce=!0}toggleIss(){this.issVisible=!this.issVisible;let e=this.issVisible?`visible`:`none`,t=this._trackLayoutVisibility(this.issVisible&&this.trackVisible),n=this.issVisible&&this.footprintVisible?`visible`:`none`;[`iss-icon`,`iss-bracket`].forEach(t=>{try{this.map.setLayoutProperty(t,`visibility`,e)}catch{}}),[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`].forEach(e=>{try{this.map.setLayoutProperty(e,`visibility`,t)}catch{}}),[`iss-footprint-fill`,`iss-footprint`].forEach(e=>{try{this.map.setLayoutProperty(e,`visibility`,n)}catch{}}),this.setButtonActive(this.issVisible),this._spaceStore.setOverlay(`iss`,this.issVisible),this.issVisible?(this._fetch(),this._startPolling()):(this._stopPolling(),this._stopFollowing(),this._label.hide(),this._lastDocument=null,this._activeNoradId=`25544`,this._activeSatName=`ISS (ZARYA)`,Si({noradId:this._activeNoradId,name:this._activeSatName})),this._announceOverlays()}toggleTrack(){this.trackVisible=!this.trackVisible;let e=this._trackLayoutVisibility(this.issVisible&&this.trackVisible);[`iss-track-orbit0`,`iss-track-orbit1`,`iss-track-orbit2`,`iss-track-orbit3`].forEach(t=>{try{this.map.setLayoutProperty(t,`visibility`,e)}catch{}}),this._spaceStore.setOverlay(`groundTrack`,this.trackVisible),this._announceOverlays()}toggleFootprint(){this.footprintVisible=!this.footprintVisible;let e=this.issVisible&&this.footprintVisible?`visible`:`none`;[`iss-footprint-fill`,`iss-footprint`].forEach(t=>{try{this.map.setLayoutProperty(t,`visibility`,e)}catch{}}),this._announceOverlays()}_announceOverlays(){document.dispatchEvent(new CustomEvent(`space-satellite-overlays-changed`))}},Ei=`space-added-satellites`,Di=`space-added-track`,Oi=`space-added-satellite-icon`,ki=`space-added-satellite-label`,Ai=`space-added-satellite-sprite`,ji=[{id:`space-added-track-orbit0`,orbit:`orbit0`,opacity:.35,dotted:!0},{id:`space-added-track-orbit1`,orbit:`orbit1`,opacity:.8,dotted:!1},{id:`space-added-track-orbit2`,orbit:`orbit2`,opacity:.55,dotted:!1},{id:`space-added-track-orbit3`,orbit:`orbit3`,opacity:.3,dotted:!1}],Mi=`iss-track-orbit0`,Ni={type:`FeatureCollection`,features:[]},Pi=class extends zr{callbacks;satellites=[];trackOwnerNoradId=null;trackVisible=!0;hoveredNoradId=null;constructor(e){super(),this.callbacks=e}get buttonLabel(){return``}get buttonTitle(){return`Added satellites`}handleClick(){}onInit(){this.container.hidden=!0,this.map.isStyleLoaded()?this.initLayers():this.map.once(`style.load`,()=>this.initLayers()),this.map.on(`mousemove`,Oi,this.onPointerMove),this.map.on(`mouseleave`,Oi,this.onPointerLeave),this.map.on(`click`,Oi,this.onClick)}onRemove(){this.map.off(`mousemove`,Oi,this.onPointerMove),this.map.off(`mouseleave`,Oi,this.onPointerLeave),this.map.off(`click`,Oi,this.onClick),this.hoveredNoradId&&this.callbacks.onHover(null),this.hoveredNoradId=null,super.onRemove()}update(e,t,n){this.satellites=e.filter(e=>!e.active),this.trackOwnerNoradId=t,this.trackVisible=n,this.render()}initLayers(){let e=this.map;for(let t of[ki,Oi,...ji.map(e=>e.id)])e.getLayer(t)&&e.removeLayer(t);for(let t of[Ei,Di])e.getSource(t)&&e.removeSource(t);e.hasImage(Ai)&&e.removeImage(Ai),e.addImage(Ai,Hr(),{pixelRatio:2,sdf:!1}),e.addSource(Ei,{type:`geojson`,data:Ni}),e.addSource(Di,{type:`geojson`,data:Ni});let t=ni()?`#10131d`:`#ffffff`,n=ni()?`rgba(255,255,255,0.85)`:`rgba(0,0,0,0.75)`,r=e.getLayer(Mi)?Mi:void 0;for(let n of ji)e.addLayer({id:n.id,type:`line`,source:Di,filter:[`==`,[`get`,`track`],n.orbit],layout:{visibility:`none`},paint:{"line-color":t,"line-width":1.5,"line-opacity":n.opacity,...n.dotted?{"line-dasharray":[1,2]}:{}}},r);e.addLayer({id:Oi,type:`symbol`,source:Ei,layout:{"icon-image":Ai,"icon-size":.6,"icon-rotate":[`get`,`trackDeg`],"icon-rotation-alignment":`map`,"icon-allow-overlap":!0,"icon-ignore-placement":!0},paint:{"icon-opacity":.8}},r),e.addLayer({id:ki,type:`symbol`,source:Ei,layout:{"text-field":[`upcase`,[`get`,`name`]],"text-font":[`Noto Sans Regular`],"text-size":11,"text-letter-spacing":.08,"text-anchor":`left`,"text-offset":[1.1,0],"text-optional":!0},paint:{"text-color":t,"text-opacity":.85,"text-halo-color":n,"text-halo-width":1.2}},r),this.render()}render(){let e=this.map;if(!e)return;let t=e.getSource(Ei),n=e.getSource(Di);if(!t||!n)return;t.setData({type:`FeatureCollection`,features:this.satellites.map(e=>({type:`Feature`,geometry:{type:`Point`,coordinates:[e.lon,e.lat]},properties:{noradId:e.noradId,name:e.name,trackDeg:e.trackDeg??0}}))});let r=this.satellites.find(e=>e.noradId===this.trackOwnerNoradId);n.setData(r?r.groundTrack:Ni);let i=r&&this.trackVisible?`visible`:`none`;for(let t of ji)e.setLayoutProperty(t.id,`visibility`,i)}onPointerMove=e=>{let t=e.features?.[0]?.properties?.noradId;this.map.getCanvas().style.cursor=`pointer`,t&&t!==this.hoveredNoradId&&(this.hoveredNoradId=t,this.callbacks.onHover(t))};onPointerLeave=()=>{this.map.getCanvas().style.cursor=``,this.hoveredNoradId!==null&&(this.hoveredNoradId=null,this.callbacks.onHover(null))};onClick=e=>{let t=e.features?.[0]?.properties,n=t?.noradId;n&&this.callbacks.onSelect(n,t?.name??n)}},Fi=class extends zr{dnVisible;_spaceStore;_pollInterval=null;_geojson=null;constructor(e){super(),this._spaceStore=e,this.dnVisible=e.overlayStates.daynight}get buttonLabel(){return`<svg width="13" height="14" viewBox="0 0 20 22" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M15 2C10 2 5 6.5 5 12s5 10 10 10c-6 0-11-4.5-11-10S9 2 15 2z" fill="#ffffff"/>
        </svg>`}get buttonTitle(){return`Toggle day/night shading`}onInit(){this.setButtonActive(this.dnVisible),this.map.isStyleLoaded()?this.initLayers():this.map.once(`style.load`,()=>this.initLayers()),this._pollInterval=setInterval(()=>this._fetch(),6e4),this._fetch()}handleClick(){this.toggleDaynight()}onRemove(){this._pollInterval&&=(clearInterval(this._pollInterval),null),super.onRemove()}initLayers(){[`daynight-fill`].forEach(e=>{this.map.getLayer(e)&&this.map.removeLayer(e)});try{this.map.getSource(`daynight-source`)&&this.map.removeSource(`daynight-source`)}catch{}this.map.addSource(`daynight-source`,{type:`geojson`,data:this._geojson??{type:`Feature`,geometry:{type:`Polygon`,coordinates:[[]]},properties:{}}}),this.map.addLayer({id:`daynight-fill`,type:`fill`,source:`daynight-source`,layout:{visibility:this.dnVisible?`visible`:`none`},paint:{"fill-color":`rgba(10, 10, 60, 0.18)`,"fill-outline-color":`rgba(0,0,0,0)`,"fill-antialias":!1,"fill-opacity":1}})}async _fetch(){try{let e=await fetch(`/api/space/daynight`);if(!e.ok)return;let t=await e.json();this._geojson=t;let n=this.map?.getSource(`daynight-source`);n&&n.setData(t)}catch{}}toggleDaynight(){this.dnVisible=!this.dnVisible;try{this.map.setLayoutProperty(`daynight-fill`,`visibility`,this.dnVisible?`visible`:`none`)}catch{}this.setButtonActive(this.dnVisible),this._spaceStore.setOverlay(`daynight`,this.dnVisible)}},Ii=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Li=globalThis[Ii];if(!Li){let e,t,n=new Promise((n,r)=>{e=n,t=r});Li=globalThis[Ii]={initPromise:n,initResolve:e,initReject:t}}var Ri=Li.initPromise,zi=`__mf_module_cache__`;globalThis[zi]||={share:{},remote:{}},globalThis[zi].share||={},globalThis[zi].remote||={};var Bi=globalThis[zi],Vi=e=>{let t=Bi.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Bi.share))if(e.startsWith(`default:`)){let t=e.slice(8);Bi.share[t]===void 0&&(Bi.share[t]=Bi.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Bi.share[t]===void 0&&(Bi.share[t]=Bi.share[e])}var Hi=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Ui,Wi=e=>{Ui=e.NamesToggleControl,e.default},Gi=Hi(Bi.share,{canonical:`default:@sentinel/map-kit/controls/names/NamesToggleControl`,aliases:[`@sentinel/map-kit/controls/names/NamesToggleControl`]});Gi===void 0?Vi(Ri.then(()=>{if(Gi=Hi(Bi.share,{canonical:`default:@sentinel/map-kit/controls/names/NamesToggleControl`,aliases:[`@sentinel/map-kit/controls/names/NamesToggleControl`]}),Gi===void 0&&typeof Li.loadLazyShares==`function`)return Li.loadLazyShares([`@sentinel/map-kit/controls/names/NamesToggleControl`]).then(()=>{Gi=Hi(Bi.share,{canonical:`default:@sentinel/map-kit/controls/names/NamesToggleControl`,aliases:[`@sentinel/map-kit/controls/names/NamesToggleControl`]})})}).then(()=>{if(Gi===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/controls/names/NamesToggleControl was imported before federation bootstrap finished.`);Wi(Gi)})):Wi(Gi);var Ki=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,qi=globalThis[Ki];if(!qi){let e,t,n=new Promise((n,r)=>{e=n,t=r});qi=globalThis[Ki]={initPromise:n,initResolve:e,initReject:t}}var Ji=qi.initPromise,Yi=`__mf_module_cache__`;globalThis[Yi]||={share:{},remote:{}},globalThis[Yi].share||={},globalThis[Yi].remote||={};var Xi=globalThis[Yi],Zi=e=>{let t=Xi.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Xi.share))if(e.startsWith(`default:`)){let t=e.slice(8);Xi.share[t]===void 0&&(Xi.share[t]=Xi.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Xi.share[t]===void 0&&(Xi.share[t]=Xi.share[e])}var Qi=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},$i,ea=e=>{$i=e.SdrManagerSitesControl,e.default},ta=Qi(Xi.share,{canonical:`default:@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`,aliases:[`@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`]});ta===void 0?Zi(Ji.then(()=>{if(ta=Qi(Xi.share,{canonical:`default:@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`,aliases:[`@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`]}),ta===void 0&&typeof qi.loadLazyShares==`function`)return qi.loadLazyShares([`@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`]).then(()=>{ta=Qi(Xi.share,{canonical:`default:@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`,aliases:[`@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl`]})})}).then(()=>{if(ta===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl was imported before federation bootstrap finished.`);ea(ta)})):ea(ta);var na=Je({__name:`SpaceMap`,props:{satellites:{},trackOwnerNoradId:{},trackVisible:{type:Boolean}},setup(e,{expose:t}){let n=e,r=Kt(),i=en(),a=$n(),o=lr(),s=dn(),c=Un(),l=z(null),u=Re(null),d=null,f=null,p=null,m=null,h=null,g=yr({initOverlays:x,reinitOverlays:v,basemapLayerGroups:[`roads`,`borders`],markerClassName:`space-user-location-marker`}),_=g.getUserLocation;function v(){f?.initLayers(),m?.applyVisibility(),d?.initLayers(),p?.initLayers()}function y(){p?.update(n.satellites,n.trackOwnerNoradId,n.trackVisible);let e=n.satellites.find(e=>e.active),t=n.trackOwnerNoradId;d?.setTrackSuppressed(t!==null&&t!==e?.noradId)}rt(()=>[n.satellites,n.trackOwnerNoradId,n.trackVisible],y);function b(){let e=g.getMap(),t=_();e&&t&&e.flyTo({center:t,zoom:Math.max(e.getZoom(),5)})}Tt(`space-go-to-location`,b);function x(e){d=new Ti(r,s,c,_,null),Ye(()=>{u.value=d}),f=new Fi(r),m=new Ui(i),h=new $i(a,o,{getUserLocation:_,userMarker:g.locationMarker}),h.onAdd(e),e.addControl(d,`top-right`),p=new Pi({onHover:e=>r.setHoveredSatellite(e),onSelect:(e,t)=>d?.switchSatellite(e,t)}),e.addControl(p,`top-right`),y(),e.addControl(f,`top-right`),e.addControl(m,`top-right`),Mn((e,t)=>{d?.focusSatellite(e,t)});let t=e.getContainer().querySelector(`.maplibregl-ctrl-top-right`);t&&(t.style.display=`none`)}return Xe(()=>{let e=g.releaseMap();if(e){let t=e.getCenter();r.saveMapState([t.lng,t.lat],e.getZoom())}h?.onRemove(),h=null,d=null,p=null,f=null,m=null,u.value=null,Nn()}),t({getSatelliteControl:()=>d,get satelliteControlReactive(){return u.value},getDaynightControl:()=>f,getNamesControl:()=>m,getMap:g.getMap}),(e,t)=>(K(),We(kr,{ref_key:`mapRef`,ref:l,"style-url":B(g).styleUrl.value,"region-label":`Space domain map — satellites`,"region-description":`Interactive map of satellites and their ground tracks. Satellites are listed in the Filter panel, and upcoming overhead passes in the Passes panel, of the map sidebar — both keyboard and screen-reader accessible.`,center:B(r).mapCenter??[0,30],zoom:B(r).mapZoom??2,onMapCreated:B(g).onMapCreated,onStyleLoaded:B(g).onStyleLoaded},null,8,[`style-url`,`center`,`zoom`,`onMapCreated`,`onStyleLoaded`]))}}),ra=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,ia=globalThis[ra];if(!ia){let e,t,n=new Promise((n,r)=>{e=n,t=r});ia=globalThis[ra]={initPromise:n,initResolve:e,initReject:t}}var aa=ia.initPromise,oa=`__mf_module_cache__`;globalThis[oa]||={share:{},remote:{}},globalThis[oa].share||={},globalThis[oa].remote||={};var sa=globalThis[oa],ca=e=>{let t=sa.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(sa.share))if(e.startsWith(`default:`)){let t=e.slice(8);sa.share[t]===void 0&&(sa.share[t]=sa.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;sa.share[t]===void 0&&(sa.share[t]=sa.share[e])}var la=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ua,da=e=>{ua=e.default??e},fa=la(sa.share,{canonical:`default:@sentinel/ui/base/BaseWarningNotice.vue`,aliases:[`@sentinel/ui/base/BaseWarningNotice.vue`]});fa===void 0?ca(aa.then(()=>{if(fa=la(sa.share,{canonical:`default:@sentinel/ui/base/BaseWarningNotice.vue`,aliases:[`@sentinel/ui/base/BaseWarningNotice.vue`]}),fa===void 0&&typeof ia.loadLazyShares==`function`)return ia.loadLazyShares([`@sentinel/ui/base/BaseWarningNotice.vue`]).then(()=>{fa=la(sa.share,{canonical:`default:@sentinel/ui/base/BaseWarningNotice.vue`,aliases:[`@sentinel/ui/base/BaseWarningNotice.vue`]})})}).then(()=>{if(fa===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseWarningNotice.vue was imported before federation bootstrap finished.`);da(fa)})):da(fa);var pa=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,ma=globalThis[pa];if(!ma){let e,t,n=new Promise((n,r)=>{e=n,t=r});ma=globalThis[pa]={initPromise:n,initResolve:e,initReject:t}}var ha=ma.initPromise,ga=`__mf_module_cache__`;globalThis[ga]||={share:{},remote:{}},globalThis[ga].share||={},globalThis[ga].remote||={};var _a=globalThis[ga],va=e=>{let t=_a.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(_a.share))if(e.startsWith(`default:`)){let t=e.slice(8);_a.share[t]===void 0&&(_a.share[t]=_a.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;_a.share[t]===void 0&&(_a.share[t]=_a.share[e])}var ya=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ba,xa=e=>{ba=e.useAppStore,e.default},Sa=ya(_a.share,{canonical:`default:@sentinel/shell-api/stores/app`,aliases:[`@sentinel/shell-api/stores/app`]});Sa===void 0?va(ha.then(()=>{if(Sa=ya(_a.share,{canonical:`default:@sentinel/shell-api/stores/app`,aliases:[`@sentinel/shell-api/stores/app`]}),Sa===void 0&&typeof ma.loadLazyShares==`function`)return ma.loadLazyShares([`@sentinel/shell-api/stores/app`]).then(()=>{Sa=ya(_a.share,{canonical:`default:@sentinel/shell-api/stores/app`,aliases:[`@sentinel/shell-api/stores/app`]})})}).then(()=>{if(Sa===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/stores/app was imported before federation bootstrap finished.`);xa(Sa)})):xa(Sa);var Ca=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,wa=globalThis[Ca];if(!wa){let e,t,n=new Promise((n,r)=>{e=n,t=r});wa=globalThis[Ca]={initPromise:n,initResolve:e,initReject:t}}var Ta=wa.initPromise,Ea=`__mf_module_cache__`;globalThis[Ea]||={share:{},remote:{}},globalThis[Ea].share||={},globalThis[Ea].remote||={};var Da=globalThis[Ea],Oa=e=>{let t=Da.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Da.share))if(e.startsWith(`default:`)){let t=e.slice(8);Da.share[t]===void 0&&(Da.share[t]=Da.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Da.share[t]===void 0&&(Da.share[t]=Da.share[e])}var ka=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Aa,ja=e=>{Aa=e.useWindowEvent,e.default},Ma=ka(Da.share,{canonical:`default:@sentinel/ui/composables/useWindowEvent`,aliases:[`@sentinel/ui/composables/useWindowEvent`]});Ma===void 0?Oa(Ta.then(()=>{if(Ma=ka(Da.share,{canonical:`default:@sentinel/ui/composables/useWindowEvent`,aliases:[`@sentinel/ui/composables/useWindowEvent`]}),Ma===void 0&&typeof wa.loadLazyShares==`function`)return wa.loadLazyShares([`@sentinel/ui/composables/useWindowEvent`]).then(()=>{Ma=ka(Da.share,{canonical:`default:@sentinel/ui/composables/useWindowEvent`,aliases:[`@sentinel/ui/composables/useWindowEvent`]})})}).then(()=>{if(Ma===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/composables/useWindowEvent was imported before federation bootstrap finished.`);ja(Ma)})):ja(Ma);var Na=.4,Pa=`#map-sidebar-rail`,Fa=`#map-sidebar`,Ia=`.map-side-rail`;function La(e){let t=z({left:0,right:0}),n=ba(),r=document.body.hasAttribute(`data-sidebar-open`);function i(){let n=e.value;if(!n)return;let i=n.getBoundingClientRect();if(i.width<=0)return;let a=Ra(document.querySelector(Pa))-i.left,o=document.querySelector(Fa);if(r&&o){let e=o.offsetLeft+o.offsetWidth-i.left;i.width-e>=i.width*Na&&(a=e)}let s=document.querySelector(Ia)?.getBoundingClientRect(),c=s&&s.width>0?i.right-s.left:0,l={left:za(a,i.width),right:za(c,i.width)};(l.left!==t.value.left||l.right!==t.value.right)&&(t.value=l)}return Tt(`sentinel:sidebar-state`,e=>{r=!!e.detail?.open,i()}),Aa(`resize`,i),rt(()=>n.sideMenuOpen,()=>void Ye(i)),Ze(i),t}function Ra(e){let t=e?.getBoundingClientRect();return t&&t.width>0?t.right:0}function za(e,t){return Math.round(Math.min(t,Math.max(0,e)))}var Ba=1e3,Va=1001,Ha=1002,Ua=1003,Wa=1004,Ga=1005,Ka=1006,qa=1007,Ja=1008,Ya=1009,Xa=1010,Za=1011,Qa=1012,$a=1013,eo=1014,to=1015,no=1016,ro=1017,io=1018,ao=1020,oo=35902,so=35899,co=1021,lo=1022,uo=1023,fo=1026,po=1027,mo=1028,ho=1029,go=1030,_o=1031,vo=1033,yo=33776,bo=33777,xo=33778,So=33779,Co=35840,wo=35841,To=35842,Eo=35843,Do=36196,Oo=37492,ko=37496,Ao=37488,jo=37489,Mo=37490,No=37491,Po=37808,Fo=37809,Io=37810,Lo=37811,Ro=37812,zo=37813,Bo=37814,Vo=37815,Ho=37816,Uo=37817,Wo=37818,Go=37819,Ko=37820,qo=37821,Jo=36492,Yo=36494,Xo=36495,Zo=36283,Qo=36284,$o=36285,es=36286,ts=2300,ns=2301,rs=2302,is=2303,as=2400,os=2401,ss=2402,cs=3200,ls=`srgb`,us=`srgb-linear`,ds=`linear`,fs=`srgb`,ps=7680,ms=7681,hs=35044,gs=2e3;function _s(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}function vs(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function ys(e){return document.createElementNS(`http://www.w3.org/1999/xhtml`,e)}function bs(){let e=ys(`canvas`);return e.style.display=`block`,e}var xs={};function Ss(...e){let t=`THREE.`+e.shift();console.log(t,...e)}function Cs(e){let t=e[0];if(typeof t==`string`&&t.startsWith(`TSL:`)){let t=e[1];t&&t.isStackTrace?e[0]+=` `+t.getLocation():e[1]=`Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.`}return e}function q(...e){e=Cs(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.warn(n.getError(t)):console.warn(t,...e)}}function J(...e){e=Cs(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.error(n.getError(t)):console.error(t,...e)}}function ws(...e){let t=e.join(` `);t in xs||(xs[t]=!0,q(...e))}function Ts(e,t,n){return new Promise(function(r,i){function a(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:i();break;case e.TIMEOUT_EXPIRED:setTimeout(a,n);break;default:r()}}setTimeout(a,n)})}var Es={0:0,2:6,4:4,3:5,1:1,6:2,7:7,5:3},Ds=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let e=r.indexOf(t);e!==-1&&r.splice(e,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let t=n.slice(0);for(let n=0,r=t.length;n<r;n++)t[n].call(this,e);e.target=null}}},Os=`00.01.02.03.04.05.06.07.08.09.0a.0b.0c.0d.0e.0f.10.11.12.13.14.15.16.17.18.19.1a.1b.1c.1d.1e.1f.20.21.22.23.24.25.26.27.28.29.2a.2b.2c.2d.2e.2f.30.31.32.33.34.35.36.37.38.39.3a.3b.3c.3d.3e.3f.40.41.42.43.44.45.46.47.48.49.4a.4b.4c.4d.4e.4f.50.51.52.53.54.55.56.57.58.59.5a.5b.5c.5d.5e.5f.60.61.62.63.64.65.66.67.68.69.6a.6b.6c.6d.6e.6f.70.71.72.73.74.75.76.77.78.79.7a.7b.7c.7d.7e.7f.80.81.82.83.84.85.86.87.88.89.8a.8b.8c.8d.8e.8f.90.91.92.93.94.95.96.97.98.99.9a.9b.9c.9d.9e.9f.a0.a1.a2.a3.a4.a5.a6.a7.a8.a9.aa.ab.ac.ad.ae.af.b0.b1.b2.b3.b4.b5.b6.b7.b8.b9.ba.bb.bc.bd.be.bf.c0.c1.c2.c3.c4.c5.c6.c7.c8.c9.ca.cb.cc.cd.ce.cf.d0.d1.d2.d3.d4.d5.d6.d7.d8.d9.da.db.dc.dd.de.df.e0.e1.e2.e3.e4.e5.e6.e7.e8.e9.ea.eb.ec.ed.ee.ef.f0.f1.f2.f3.f4.f5.f6.f7.f8.f9.fa.fb.fc.fd.fe.ff`.split(`.`),ks=1234567,As=Math.PI/180,js=180/Math.PI;function Ms(){let e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0,r=Math.random()*4294967295|0;return(Os[e&255]+Os[e>>8&255]+Os[e>>16&255]+Os[e>>24&255]+`-`+Os[t&255]+Os[t>>8&255]+`-`+Os[t>>16&15|64]+Os[t>>24&255]+`-`+Os[n&63|128]+Os[n>>8&255]+`-`+Os[n>>16&255]+Os[n>>24&255]+Os[r&255]+Os[r>>8&255]+Os[r>>16&255]+Os[r>>24&255]).toLowerCase()}function Y(e,t,n){return Math.max(t,Math.min(n,e))}function Ns(e,t){return(e%t+t)%t}function Ps(e,t,n,r,i){return r+(e-t)*(i-r)/(n-t)}function Fs(e,t,n){return e===t?0:(n-e)/(t-e)}function Is(e,t,n){return(1-n)*e+n*t}function Ls(e,t,n,r){return Is(e,t,1-Math.exp(-n*r))}function Rs(e,t=1){return t-Math.abs(Ns(e,t*2)-t)}function zs(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t),e*e*(3-2*e))}function Bs(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t),e*e*e*(e*(e*6-15)+10))}function Vs(e,t){return e+Math.floor(Math.random()*(t-e+1))}function Hs(e,t){return e+Math.random()*(t-e)}function Us(e){return e*(.5-Math.random())}function Ws(e){e!==void 0&&(ks=e);let t=ks+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function Gs(e){return e*As}function Ks(e){return e*js}function qs(e){return e>0&&Number.isInteger(e)&&2**Math.round(Math.log2(e))===e}function Js(e){return 2**Math.ceil(Math.log(e)/Math.LN2)}function Ys(e){return 2**Math.floor(Math.log(e)/Math.LN2)}function Xs(e,t,n,r,i){let a=Math.cos,o=Math.sin,s=a(n/2),c=o(n/2),l=a((t+r)/2),u=o((t+r)/2),d=a((t-r)/2),f=o((t-r)/2),p=a((r-t)/2),m=o((r-t)/2);switch(i){case`XYX`:e.set(s*u,c*d,c*f,s*l);break;case`YZY`:e.set(c*f,s*u,c*d,s*l);break;case`ZXZ`:e.set(c*d,c*f,s*u,s*l);break;case`XZX`:e.set(s*u,c*m,c*p,s*l);break;case`YXY`:e.set(c*p,s*u,c*m,s*l);break;case`ZYZ`:e.set(c*m,c*p,s*u,s*l);break;default:q(`MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: `+i)}}function Zs(e){switch(e.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Qs(e,t){if(t.constructor===Float32Array)return e;let n=Zs(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.max(e/n,-1)}function $s(e,t){if(t.constructor===Float32Array)return e;let n=Zs(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.round(e*n)}var ec={DEG2RAD:As,RAD2DEG:js,generateUUID:Ms,clamp:Y,euclideanModulo:Ns,mapLinear:Ps,inverseLerp:Fs,lerp:Is,damp:Ls,pingpong:Rs,smoothstep:zs,smootherstep:Bs,randInt:Vs,randFloat:Hs,randFloatSpread:Us,seededRandom:Ws,degToRad:Gs,radToDeg:Ks,isPowerOfTwo:qs,ceilPowerOfTwo:Js,floorPowerOfTwo:Ys,setQuaternionFromProperEuler:Xs,normalize:$s,denormalize:Qs},tc=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error(`THREE.Vector2: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error(`THREE.Vector2: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Y(this.x,e.x,t.x),this.y=Y(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=Y(this.x,e,t),this.y=Y(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Y(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(Y(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),i=this.x-e.x,a=this.y-e.y;return this.x=i*n-a*r+e.x,this.y=i*r+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},nc=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,i,a,o){let s=n[r+0],c=n[r+1],l=n[r+2],u=n[r+3],d=i[a+0],f=i[a+1],p=i[a+2],m=i[a+3];if(u!==m||s!==d||c!==f||l!==p){let e=s*d+c*f+l*p+u*m;e<0&&(d=-d,f=-f,p=-p,m=-m,e=-e);let t=1-o;if(e<.9995){let n=Math.acos(e),r=Math.sin(n);t=Math.sin(t*n)/r,o=Math.sin(o*n)/r,s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o}else{s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o;let e=1/Math.sqrt(s*s+c*c+l*l+u*u);s*=e,c*=e,l*=e,u*=e}}e[t]=s,e[t+1]=c,e[t+2]=l,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,i,a){let o=n[r],s=n[r+1],c=n[r+2],l=n[r+3],u=i[a],d=i[a+1],f=i[a+2],p=i[a+3];return e[t]=o*p+l*u+s*f-c*d,e[t+1]=s*p+l*d+c*u-o*f,e[t+2]=c*p+l*f+o*d-s*u,e[t+3]=l*p-o*u-s*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,i=e._z,a=e._order,o=Math.cos,s=Math.sin,c=o(n/2),l=o(r/2),u=o(i/2),d=s(n/2),f=s(r/2),p=s(i/2);switch(a){case`XYZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`YXZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`ZXY`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`ZYX`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`YZX`:this._x=d*l*u+c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u-d*f*p;break;case`XZY`:this._x=d*l*u-c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u+d*f*p;break;default:q(`Quaternion: .setFromEuler() encountered an unknown order: `+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],i=t[8],a=t[1],o=t[5],s=t[9],c=t[2],l=t[6],u=t[10],d=n+o+u;if(d>0){let e=.5/Math.sqrt(d+1);this._w=.25/e,this._x=(l-s)*e,this._y=(i-c)*e,this._z=(a-r)*e}else if(n>o&&n>u){let e=2*Math.sqrt(1+n-o-u);this._w=(l-s)/e,this._x=.25*e,this._y=(r+a)/e,this._z=(i+c)/e}else if(o>u){let e=2*Math.sqrt(1+o-n-u);this._w=(i-c)/e,this._x=(r+a)/e,this._y=.25*e,this._z=(s+l)/e}else{let e=2*Math.sqrt(1+u-n-o);this._w=(a-r)/e,this._x=(i+c)/e,this._y=(s+l)/e,this._z=.25*e}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Y(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x*=e,this._y*=e,this._z*=e,this._w*=e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=t._x,s=t._y,c=t._z,l=t._w;return this._x=n*l+a*o+r*c-i*s,this._y=r*l+a*s+i*o-n*c,this._z=i*l+a*c+n*s-r*o,this._w=a*l-n*o-r*s-i*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,r=-r,i=-i,a=-a,o=-o);let s=1-t;if(o<.9995){let e=Math.acos(o),c=Math.sin(e);s=Math.sin(s*e)/c,t=Math.sin(t*e)/c,this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this._onChangeCallback()}else this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),i=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),i*Math.sin(t),i*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},X=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error(`THREE.Vector3: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error(`THREE.Vector3: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(ic.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(ic.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6]*r,this.y=i[1]*t+i[4]*n+i[7]*r,this.z=i[2]*t+i[5]*n+i[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=e.elements,a=1/(i[3]*t+i[7]*n+i[11]*r+i[15]);return this.x=(i[0]*t+i[4]*n+i[8]*r+i[12])*a,this.y=(i[1]*t+i[5]*n+i[9]*r+i[13])*a,this.z=(i[2]*t+i[6]*n+i[10]*r+i[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,i=e.x,a=e.y,o=e.z,s=e.w,c=2*(a*r-o*n),l=2*(o*t-i*r),u=2*(i*n-a*t);return this.x=t+s*c+a*u-o*l,this.y=n+s*l+o*c-i*u,this.z=r+s*u+i*l-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[4]*n+i[8]*r,this.y=i[1]*t+i[5]*n+i[9]*r,this.z=i[2]*t+i[6]*n+i[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Y(this.x,e.x,t.x),this.y=Y(this.y,e.y,t.y),this.z=Y(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=Y(this.x,e,t),this.y=Y(this.y,e,t),this.z=Y(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Y(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,i=e.z,a=t.x,o=t.y,s=t.z;return this.x=r*s-i*o,this.y=i*a-n*s,this.z=n*o-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return rc.copy(this).projectOnVector(e),this.sub(rc)}reflect(e){return this.sub(rc.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(Y(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},rc=new X,ic=new nc,Z=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,r,i,a,o,s,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c)}set(e,t,n,r,i,a,o,s,c){let l=this.elements;return l[0]=e,l[1]=r,l[2]=o,l[3]=t,l[4]=i,l[5]=s,l[6]=n,l[7]=a,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[3],s=n[6],c=n[1],l=n[4],u=n[7],d=n[2],f=n[5],p=n[8],m=r[0],h=r[3],g=r[6],_=r[1],v=r[4],y=r[7],b=r[2],x=r[5],S=r[8];return i[0]=a*m+o*_+s*b,i[3]=a*h+o*v+s*x,i[6]=a*g+o*y+s*S,i[1]=c*m+l*_+u*b,i[4]=c*h+l*v+u*x,i[7]=c*g+l*y+u*S,i[2]=d*m+f*_+p*b,i[5]=d*h+f*v+p*x,i[8]=d*g+f*y+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8];return t*a*l-t*o*c-n*i*l+n*o*s+r*i*c-r*a*s}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=l*a-o*c,d=o*s-l*i,f=c*i-a*s,p=t*u+n*d+r*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return e[0]=u*m,e[1]=(r*c-l*n)*m,e[2]=(o*n-r*a)*m,e[3]=d*m,e[4]=(l*t-r*s)*m,e[5]=(r*i-o*t)*m,e[6]=f*m,e[7]=(n*s-c*t)*m,e[8]=(a*t-n*i)*m,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,i,a,o){let s=Math.cos(i),c=Math.sin(i);return this.set(n*s,n*c,-n*(s*a+c*o)+a+e,-r*c,r*s,-r*(-c*a+s*o)+o+t,0,0,1),this}scale(e,t){return ws(`Matrix3: .scale() is deprecated. Use .makeScale() instead.`),this.premultiply(ac.makeScale(e,t)),this}rotate(e){return ws(`Matrix3: .rotate() is deprecated. Use .makeRotation() instead.`),this.premultiply(ac.makeRotation(-e)),this}translate(e,t){return ws(`Matrix3: .translate() is deprecated. Use .makeTranslation() instead.`),this.premultiply(ac.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<9;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},ac=new Z,oc=new Z().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),sc=new Z().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function cc(){let e={enabled:!0,workingColorSpace:us,spaces:{},convert:function(e,t,n){return this.enabled===!1||t===n||!t||!n||(this.spaces[t].transfer===`srgb`&&(e.r=uc(e.r),e.g=uc(e.g),e.b=uc(e.b)),this.spaces[t].primaries!==this.spaces[n].primaries&&(e.applyMatrix3(this.spaces[t].toXYZ),e.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===`srgb`&&(e.r=dc(e.r),e.g=dc(e.g),e.b=dc(e.b))),e},workingToColorSpace:function(e,t){return this.convert(e,this.workingColorSpace,t)},colorSpaceToWorking:function(e,t){return this.convert(e,t,this.workingColorSpace)},getPrimaries:function(e){return this.spaces[e].primaries},getTransfer:function(e){return e===``?ds:this.spaces[e].transfer},getToneMappingMode:function(e){return this.spaces[e].outputColorSpaceConfig.toneMappingMode||`standard`},getLuminanceCoefficients:function(e,t=this.workingColorSpace){return e.fromArray(this.spaces[t].luminanceCoefficients)},define:function(e){Object.assign(this.spaces,e)},_getMatrix:function(e,t,n){return e.copy(this.spaces[n].fromXYZ).multiply(this.spaces[t].toXYZ)},_getDrawingBufferColorSpace:function(e){return this.spaces[e].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(e=this.workingColorSpace){return this.spaces[e].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],r=[.3127,.329];return e.define({[us]:{primaries:t,whitePoint:r,transfer:ds,toXYZ:oc,fromXYZ:sc,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:ls},outputColorSpaceConfig:{drawingBufferColorSpace:ls}},[ls]:{primaries:t,whitePoint:r,transfer:fs,toXYZ:oc,fromXYZ:sc,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:ls}}}),e}var lc=cc();function uc(e){return e<.04045?e*.0773993808:(e*.9478672986+.0521327014)**2.4}function dc(e){return e<.0031308?e*12.92:1.055*e**.41666-.055}var fc,pc=class{static getDataURL(e,t=`image/png`){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>`u`)return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{fc===void 0&&(fc=ys(`canvas`)),fc.width=e.width,fc.height=e.height;let t=fc.getContext(`2d`);e instanceof ImageData?t.putImageData(e,0,0):t.drawImage(e,0,0,e.width,e.height),n=fc}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap){let t=ys(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`);n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),i=r.data;for(let e=0;e<i.length;e++)i[e]=uc(i[e]/255)*255;return n.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let e=0;e<t.length;e++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[e]=Math.floor(uc(t[e]/255)*255):t[e]=uc(t[e]);return{data:t,width:e.width,height:e.height}}return q(`ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.`),e}},mc=0,hc=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:mc++}),this.uuid=Ms(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<`u`&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<`u`&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t===null?e.set(0,0,0):e.set(t.width||0,t.height||0,t.depth||0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:``},r=this.data;if(r!==null){let e;if(Array.isArray(r)){e=[];for(let t=0,n=r.length;t<n;t++)r[t].isDataTexture?e.push(gc(r[t].image)):e.push(gc(r[t]))}else e=gc(r);n.url=e}return t||(e.images[this.uuid]=n),n}};function gc(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap?pc.getDataURL(e):e.data?{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name}:(q(`Texture: Unable to serialize Texture.`),{})}var _c=0,vc=new X,yc=class e extends Ds{constructor(t=e.DEFAULT_IMAGE,n=e.DEFAULT_MAPPING,r=Va,i=Va,a=Ka,o=Ja,s=uo,c=Ya,l=e.DEFAULT_ANISOTROPY,u=``){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:_c++}),this.uuid=Ms(),this.name=``,this.source=new hc(t),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=r,this.wrapT=i,this.magFilter=a,this.minFilter=o,this.anisotropy=l,this.format=s,this.internalFormat=null,this.type=c,this.offset=new tc(0,0),this.repeat=new tc(1,1),this.center=new tc(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Z,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(vc).x}get height(){return this.source.getSize(vc).y}get depth(){return this.source.getSize(vc).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){q(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?q(`Texture.setValues(): property '${t}' does not exist.`):r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:`Texture`,generator:`Texture.toJSON`},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:`dispose`})}transformUv(e){if(this.mapping!==300)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Ba:e.x-=Math.floor(e.x);break;case Va:e.x=e.x<0?0:1;break;case Ha:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x-=Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case Ba:e.y-=Math.floor(e.y);break;case Va:e.y=e.y<0?0:1;break;case Ha:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y-=Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};yc.DEFAULT_IMAGE=null,yc.DEFAULT_MAPPING=300,yc.DEFAULT_ANISOTROPY=1;var bc=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,r=1){this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error(`THREE.Vector4: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error(`THREE.Vector4: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w===void 0?1:e.w,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*r+a[12]*i,this.y=a[1]*t+a[5]*n+a[9]*r+a[13]*i,this.z=a[2]*t+a[6]*n+a[10]*r+a[14]*i,this.w=a[3]*t+a[7]*n+a[11]*r+a[15]*i,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,i,a=.01,o=.1,s=e.elements,c=s[0],l=s[4],u=s[8],d=s[1],f=s[5],p=s[9],m=s[2],h=s[6],g=s[10];if(Math.abs(l-d)<a&&Math.abs(u-m)<a&&Math.abs(p-h)<a){if(Math.abs(l+d)<o&&Math.abs(u+m)<o&&Math.abs(p+h)<o&&Math.abs(c+f+g-3)<o)return this.set(1,0,0,0),this;t=Math.PI;let e=(c+1)/2,s=(f+1)/2,_=(g+1)/2,v=(l+d)/4,y=(u+m)/4,b=(p+h)/4;return e>s&&e>_?e<a?(n=0,r=.707106781,i=.707106781):(n=Math.sqrt(e),r=v/n,i=y/n):s>_?s<a?(n=.707106781,r=0,i=.707106781):(r=Math.sqrt(s),n=v/r,i=b/r):_<a?(n=.707106781,r=.707106781,i=0):(i=Math.sqrt(_),n=y/i,r=b/i),this.set(n,r,i,t),this}let _=Math.sqrt((h-p)*(h-p)+(u-m)*(u-m)+(d-l)*(d-l));return Math.abs(_)<.001&&(_=1),this.x=(h-p)/_,this.y=(u-m)/_,this.z=(d-l)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Y(this.x,e.x,t.x),this.y=Y(this.y,e.y,t.y),this.z=Y(this.z,e.z,t.z),this.w=Y(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=Y(this.x,e,t),this.y=Y(this.y,e,t),this.z=Y(this.z,e,t),this.w=Y(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Y(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},xc=class extends Ds{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Ka,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new bc(0,0,e,t),this.scissorTest=!1,this.viewport=new bc(0,0,e,t),this.textures=[];let r=n.count;for(let i=0;i<r;i++)this.textures[i]=new yc({width:e,height:t,depth:n.depth}),this.textures[i].isRenderTargetTexture=!0,this.textures[i].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Ka,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let e=0;e<this.textures.length;e++)this.textures[e].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,i=this.textures.length;r<i;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n,this.textures[r].isData3DTexture!==!0&&(this.textures[r].isArrayTexture=this.textures[r].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new hc(n)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null){if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture}else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:`dispose`})}},Sc=class extends xc{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Cc=class extends yc{constructor(e=null,t=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=Ua,this.minFilter=Ua,this.wrapR=Va,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}},wc=class extends yc{constructor(e=null,t=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=Ua,this.minFilter=Ua,this.wrapR=Va,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}},Tc=class e{static{this.prototype.isMatrix4=!0}constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h)}set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=i,g[5]=a,g[9]=o,g[13]=s,g[2]=c,g[6]=l,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=m,g[15]=h,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new e().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,r=1/Ec.setFromMatrixColumn(e,0).length(),i=1/Ec.setFromMatrixColumn(e,1).length(),a=1/Ec.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*i,t[5]=n[5]*i,t[6]=n[6]*i,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,i=e.z,a=Math.cos(n),o=Math.sin(n),s=Math.cos(r),c=Math.sin(r),l=Math.cos(i),u=Math.sin(i);if(e.order===`XYZ`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=-s*u,t[8]=c,t[1]=n+r*c,t[5]=e-i*c,t[9]=-o*s,t[2]=i-e*c,t[6]=r+n*c,t[10]=a*s}else if(e.order===`YXZ`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e+i*o,t[4]=r*o-n,t[8]=a*c,t[1]=a*u,t[5]=a*l,t[9]=-o,t[2]=n*o-r,t[6]=i+e*o,t[10]=a*s}else if(e.order===`ZXY`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e-i*o,t[4]=-a*u,t[8]=r+n*o,t[1]=n+r*o,t[5]=a*l,t[9]=i-e*o,t[2]=-a*c,t[6]=o,t[10]=a*s}else if(e.order===`ZYX`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=r*c-n,t[8]=e*c+i,t[1]=s*u,t[5]=i*c+e,t[9]=n*c-r,t[2]=-c,t[6]=o*s,t[10]=a*s}else if(e.order===`YZX`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=i-e*u,t[8]=r*u+n,t[1]=u,t[5]=a*l,t[9]=-o*l,t[2]=-c*l,t[6]=n*u+r,t[10]=e-i*u}else if(e.order===`XZY`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=-u,t[8]=c*l,t[1]=e*u+i,t[5]=a*l,t[9]=n*u-r,t[2]=r*u-n,t[6]=o*l,t[10]=i*u+e}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Oc,e,kc)}lookAt(e,t,n){let r=this.elements;return Mc.subVectors(e,t),Mc.lengthSq()===0&&(Mc.z=1),Mc.normalize(),Ac.crossVectors(n,Mc),Ac.lengthSq()===0&&(Math.abs(n.z)===1?Mc.x+=1e-4:Mc.z+=1e-4,Mc.normalize(),Ac.crossVectors(n,Mc)),Ac.normalize(),jc.crossVectors(Mc,Ac),r[0]=Ac.x,r[4]=jc.x,r[8]=Mc.x,r[1]=Ac.y,r[5]=jc.y,r[9]=Mc.y,r[2]=Ac.z,r[6]=jc.z,r[10]=Mc.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[4],s=n[8],c=n[12],l=n[1],u=n[5],d=n[9],f=n[13],p=n[2],m=n[6],h=n[10],g=n[14],_=n[3],v=n[7],y=n[11],b=n[15],x=r[0],S=r[4],C=r[8],w=r[12],T=r[1],E=r[5],D=r[9],O=r[13],k=r[2],A=r[6],j=r[10],ee=r[14],M=r[3],N=r[7],te=r[11],ne=r[15];return i[0]=a*x+o*T+s*k+c*M,i[4]=a*S+o*E+s*A+c*N,i[8]=a*C+o*D+s*j+c*te,i[12]=a*w+o*O+s*ee+c*ne,i[1]=l*x+u*T+d*k+f*M,i[5]=l*S+u*E+d*A+f*N,i[9]=l*C+u*D+d*j+f*te,i[13]=l*w+u*O+d*ee+f*ne,i[2]=p*x+m*T+h*k+g*M,i[6]=p*S+m*E+h*A+g*N,i[10]=p*C+m*D+h*j+g*te,i[14]=p*w+m*O+h*ee+g*ne,i[3]=_*x+v*T+y*k+b*M,i[7]=_*S+v*E+y*A+b*N,i[11]=_*C+v*D+y*j+b*te,i[15]=_*w+v*O+y*ee+b*ne,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[12],a=e[1],o=e[5],s=e[9],c=e[13],l=e[2],u=e[6],d=e[10],f=e[14],p=e[3],m=e[7],h=e[11],g=e[15],_=s*f-c*d,v=o*f-c*u,y=o*d-s*u,b=a*f-c*l,x=a*d-s*l,S=a*u-o*l;return t*(m*_-h*v+g*y)-n*(p*_-h*b+g*x)+r*(p*v-m*b+g*S)-i*(p*y-m*x+h*S)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[1],a=e[5],o=e[9],s=e[2],c=e[6],l=e[10];return t*(a*l-o*c)-n*(i*l-o*s)+r*(i*c-a*s)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=e[9],d=e[10],f=e[11],p=e[12],m=e[13],h=e[14],g=e[15],_=t*o-n*a,v=t*s-r*a,y=t*c-i*a,b=n*s-r*o,x=n*c-i*o,S=r*c-i*s,C=l*m-u*p,w=l*h-d*p,T=l*g-f*p,E=u*h-d*m,D=u*g-f*m,O=d*g-f*h,k=_*O-v*D+y*E+b*T-x*w+S*C;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/k;return e[0]=(o*O-s*D+c*E)*A,e[1]=(r*D-n*O-i*E)*A,e[2]=(m*S-h*x+g*b)*A,e[3]=(d*x-u*S-f*b)*A,e[4]=(s*T-a*O-c*w)*A,e[5]=(t*O-r*T+i*w)*A,e[6]=(h*y-p*S-g*v)*A,e[7]=(l*S-d*y+f*v)*A,e[8]=(a*D-o*T+c*C)*A,e[9]=(n*T-t*D-i*C)*A,e[10]=(p*x-m*y+g*_)*A,e[11]=(u*y-l*x-f*_)*A,e[12]=(o*w-a*E-s*C)*A,e[13]=(t*E-n*w+r*C)*A,e[14]=(m*v-p*b-h*_)*A,e[15]=(l*b-u*v+d*_)*A,this}scale(e){let t=this.elements,n=e.x,r=e.y,i=e.z;return t[0]*=n,t[4]*=r,t[8]*=i,t[1]*=n,t[5]*=r,t[9]*=i,t[2]*=n,t[6]*=r,t[10]*=i,t[3]*=n,t[7]*=r,t[11]*=i,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),i=1-n,a=e.x,o=e.y,s=e.z,c=i*a,l=i*o;return this.set(c*a+n,c*o-r*s,c*s+r*o,0,c*o+r*s,l*o+n,l*s-r*a,0,c*s-r*o,l*s+r*a,i*s*s+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,i,a){return this.set(1,n,i,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,i=t._x,a=t._y,o=t._z,s=t._w,c=i+i,l=a+a,u=o+o,d=i*c,f=i*l,p=i*u,m=a*l,h=a*u,g=o*u,_=s*c,v=s*l,y=s*u,b=n.x,x=n.y,S=n.z;return r[0]=(1-(m+g))*b,r[1]=(f+y)*b,r[2]=(p-v)*b,r[3]=0,r[4]=(f-y)*x,r[5]=(1-(d+g))*x,r[6]=(h+_)*x,r[7]=0,r[8]=(p+v)*S,r[9]=(h-_)*S,r[10]=(1-(d+m))*S,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements;e.x=r[12],e.y=r[13],e.z=r[14];let i=this.determinantAffine();if(i===0)return n.set(1,1,1),t.identity(),this;let a=Ec.set(r[0],r[1],r[2]).length(),o=Ec.set(r[4],r[5],r[6]).length(),s=Ec.set(r[8],r[9],r[10]).length();i<0&&(a=-a),Dc.copy(this);let c=1/a,l=1/o,u=1/s;return Dc.elements[0]*=c,Dc.elements[1]*=c,Dc.elements[2]*=c,Dc.elements[4]*=l,Dc.elements[5]*=l,Dc.elements[6]*=l,Dc.elements[8]*=u,Dc.elements[9]*=u,Dc.elements[10]*=u,t.setFromRotationMatrix(Dc),n.x=a,n.y=o,n.z=s,this}makePerspective(e,t,n,r,i,a,o=gs,s=!1){let c=this.elements,l=2*i/(t-e),u=2*i/(n-r),d=(t+e)/(t-e),f=(n+r)/(n-r),p,m;if(s)p=i/(a-i),m=a*i/(a-i);else if(o===2e3)p=-(a+i)/(a-i),m=-2*a*i/(a-i);else if(o===2001)p=-a/(a-i),m=-a*i/(a-i);else throw Error(`THREE.Matrix4.makePerspective(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,r,i,a,o=gs,s=!1){let c=this.elements,l=2/(t-e),u=2/(n-r),d=-(t+e)/(t-e),f=-(n+r)/(n-r),p,m;if(s)p=1/(a-i),m=a/(a-i);else if(o===2e3)p=-2/(a-i),m=-(a+i)/(a-i);else if(o===2001)p=-1/(a-i),m=-i/(a-i);else throw Error(`THREE.Matrix4.makeOrthographic(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<16;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},Ec=new X,Dc=new Tc,Oc=new X(0,0,0),kc=new X(1,1,1),Ac=new X,jc=new X,Mc=new X,Nc=new Tc,Pc=new nc,Fc=class e{constructor(t=0,n=0,r=0,i=e.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=r,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,i=r[0],a=r[4],o=r[8],s=r[1],c=r[5],l=r[9],u=r[2],d=r[6],f=r[10];switch(t){case`XYZ`:this._y=Math.asin(Y(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-a,i)):(this._x=Math.atan2(d,c),this._z=0);break;case`YXZ`:this._x=Math.asin(-Y(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(s,c)):(this._y=Math.atan2(-u,i),this._z=0);break;case`ZXY`:this._x=Math.asin(Y(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(s,i));break;case`ZYX`:this._y=Math.asin(-Y(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(s,i)):(this._x=0,this._z=Math.atan2(-a,c));break;case`YZX`:this._z=Math.asin(Y(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-u,i)):(this._x=0,this._y=Math.atan2(o,f));break;case`XZY`:this._z=Math.asin(-Y(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,i)):(this._x=Math.atan2(-l,f),this._y=0);break;default:q(`Euler: .setFromRotationMatrix() encountered an unknown order: `+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return Nc.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Nc,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Pc.setFromEuler(this),this.setFromQuaternion(Pc,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Fc.DEFAULT_ORDER=`XYZ`;var Ic=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},Lc=0,Rc=new X,zc=new nc,Bc=new Tc,Vc=new X,Hc=new X,Uc=new X,Wc=new nc,Gc=new X(1,0,0),Kc=new X(0,1,0),qc=new X(0,0,1),Jc={type:`added`},Yc={type:`removed`},Xc={type:`childadded`,child:null},Zc={type:`childremoved`,child:null},Qc=class e extends Ds{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Lc++}),this.uuid=Ms(),this.name=``,this.type=`Object3D`,this.parent=null,this.children=[],this.up=e.DEFAULT_UP.clone();let t=new X,n=new Fc,r=new nc,i=new X(1,1,1);function a(){r.setFromEuler(n,!1)}function o(){n.setFromQuaternion(r,void 0,!1)}n._onChange(a),r._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:r},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Tc},normalMatrix:{value:new Z}}),this.matrix=new Tc,this.matrixWorld=new Tc,this.matrixAutoUpdate=e.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=e.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Ic,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return zc.setFromAxisAngle(e,t),this.quaternion.multiply(zc),this}rotateOnWorldAxis(e,t){return zc.setFromAxisAngle(e,t),this.quaternion.premultiply(zc),this}rotateX(e){return this.rotateOnAxis(Gc,e)}rotateY(e){return this.rotateOnAxis(Kc,e)}rotateZ(e){return this.rotateOnAxis(qc,e)}translateOnAxis(e,t){return Rc.copy(e).applyQuaternion(this.quaternion),this.position.add(Rc.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Gc,e)}translateY(e){return this.translateOnAxis(Kc,e)}translateZ(e){return this.translateOnAxis(qc,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Bc.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Vc.copy(e):Vc.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),Hc.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Bc.lookAt(Hc,Vc,this.up):Bc.lookAt(Vc,Hc,this.up),this.quaternion.setFromRotationMatrix(Bc),r&&(Bc.extractRotation(r.matrixWorld),zc.setFromRotationMatrix(Bc),this.quaternion.premultiply(zc.invert()))}add(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return e===this?(J(`Object3D.add: object can't be added as a child of itself.`,e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Jc),Xc.child=e,this.dispatchEvent(Xc),Xc.child=null):J(`Object3D.add: object not an instance of THREE.Object3D.`,e),this)}remove(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.remove(arguments[e]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Yc),Zc.child=e,this.dispatchEvent(Zc),Zc.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Bc.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Bc.multiply(e.parent.matrixWorld)),e.applyMatrix4(Bc),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Jc),Xc.child=e,this.dispatchEvent(Xc),Xc.child=null,this}getObjectById(e){return this.getObjectByProperty(`id`,e)}getObjectByName(e){return this.getObjectByProperty(`name`,e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let i=0,a=r.length;i<a;i++)r[i].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Hc,e,Uc),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Hc,Wc,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,r=e.z,i=this.matrix.elements;i[12]+=t-i[0]*t-i[4]*n-i[8]*r,i[13]+=n-i[1]*t-i[5]*n-i[9]*r,i[14]+=r-i[2]*t-i[6]*n-i[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let r=this.parent;if(e===!0&&r!==null&&r.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let e=this.children;for(let t=0,r=e.length;t<r;t++)e[t].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e==`string`,n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:`Object`,generator:`Object3D.toJSON`});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(r.type=`InstancedMesh`,r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type=`BatchedMesh`,r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox?e.boundingBox.toJSON():void 0,boundingSphere:e.boundingSphere?e.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(e=>({...e})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function i(t,n){return t[n.uuid]===void 0&&(t[n.uuid]=n.toJSON(e)),n.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=i(e.geometries,this.geometry);let t=this.geometry.parameters;if(t!==void 0&&t.shapes!==void 0){let n=t.shapes;if(Array.isArray(n))for(let t=0,r=n.length;t<r;t++){let r=n[t];i(e.shapes,r)}else i(e.shapes,n)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(i(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0){if(Array.isArray(this.material)){let t=[];for(let n=0,r=this.material.length;n<r;n++)t.push(i(e.materials,this.material[n]));r.material=t}else r.material=i(e.materials,this.material)}if(this.children.length>0){r.children=[];for(let t=0;t<this.children.length;t++)r.children.push(this.children[t].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let t=0;t<this.animations.length;t++){let n=this.animations[t];r.animations.push(i(e.animations,n))}}if(t){let t=a(e.geometries),r=a(e.materials),i=a(e.textures),o=a(e.images),s=a(e.shapes),c=a(e.skeletons),l=a(e.animations),u=a(e.nodes);t.length>0&&(n.geometries=t),r.length>0&&(n.materials=r),i.length>0&&(n.textures=i),o.length>0&&(n.images=o),s.length>0&&(n.shapes=s),c.length>0&&(n.skeletons=c),l.length>0&&(n.animations=l),u.length>0&&(n.nodes=u)}return n.object=r,n;function a(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot===null?null:e.pivot.clone(),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let t=0;t<e.children.length;t++){let n=e.children[t];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:`dispose`})}};Qc.DEFAULT_UP=new X(0,1,0),Qc.DEFAULT_MATRIX_AUTO_UPDATE=!0,Qc.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var $c=class extends Qc{constructor(){super(),this.isGroup=!0,this.type=`Group`}},el={type:`move`},tl=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new $c,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new $c,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new X,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new X),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new $c,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new X,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new X,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:`connected`,data:e}),this}disconnect(e){return this.dispatchEvent({type:`disconnected`,data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,i=null,a=null,o=this._targetRay,s=this._grip,c=this._hand;if(e&&t.session.visibilityState!==`visible-blurred`){if(c&&e.hand){a=!0;for(let r of e.hand.values()){let e=t.getJointPose(r,n),i=this._getHandJoint(c,r);e!==null&&(i.matrix.fromArray(e.transform.matrix),i.matrix.decompose(i.position,i.quaternion,i.scale),i.matrixWorldNeedsUpdate=!0,i.jointRadius=e.radius),i.visible=e!==null}let r=c.joints[`index-finger-tip`],i=c.joints[`thumb-tip`],o=r.position.distanceTo(i.position);c.inputState.pinching&&o>.025?(c.inputState.pinching=!1,this.dispatchEvent({type:`pinchend`,handedness:e.handedness,target:this})):!c.inputState.pinching&&o<=.015&&(c.inputState.pinching=!0,this.dispatchEvent({type:`pinchstart`,handedness:e.handedness,target:this}))}else s!==null&&e.gripSpace&&(i=t.getPose(e.gripSpace,n),i!==null&&(s.matrix.fromArray(i.transform.matrix),s.matrix.decompose(s.position,s.quaternion,s.scale),s.matrixWorldNeedsUpdate=!0,i.linearVelocity?(s.hasLinearVelocity=!0,s.linearVelocity.copy(i.linearVelocity)):s.hasLinearVelocity=!1,i.angularVelocity?(s.hasAngularVelocity=!0,s.angularVelocity.copy(i.angularVelocity)):s.hasAngularVelocity=!1,s.eventsEnabled&&s.dispatchEvent({type:`gripUpdated`,data:e,target:this})));o!==null&&(r=t.getPose(e.targetRaySpace,n),r===null&&i!==null&&(r=i),r!==null&&(o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,r.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(r.linearVelocity)):o.hasLinearVelocity=!1,r.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(r.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(el)))}return o!==null&&(o.visible=r!==null),s!==null&&(s.visible=i!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new $c;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},nl={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},rl={h:0,s:0,l:0},il={h:0,s:0,l:0};function al(e,t,n){return n<0&&(n+=1),n>1&&--n,n<1/6?e+(t-e)*6*n:n<1/2?t:n<2/3?e+(t-e)*6*(2/3-n):e}var ol=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let t=e;t&&t.isColor?this.copy(t):typeof t==`number`?this.setHex(t):typeof t==`string`&&this.setStyle(t)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=ls){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,lc.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=lc.workingColorSpace){return this.r=e,this.g=t,this.b=n,lc.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=lc.workingColorSpace){if(e=Ns(e,1),t=Y(t,0,1),n=Y(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,i=2*n-r;this.r=al(i,r,e+1/3),this.g=al(i,r,e),this.b=al(i,r,e-1/3)}return lc.colorSpaceToWorking(this,r),this}setStyle(e,t=ls){function n(t){t!==void 0&&parseFloat(t)<1&&q(`Color: Alpha component of `+e+` will be ignored.`)}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let i,a=r[1],o=r[2];switch(a){case`rgb`:case`rgba`:if(i=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(255,parseInt(i[1],10))/255,Math.min(255,parseInt(i[2],10))/255,Math.min(255,parseInt(i[3],10))/255,t);if(i=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(100,parseFloat(i[1]))/100,Math.min(100,parseFloat(i[2]))/100,Math.min(100,parseFloat(i[3]))/100,t);break;case`hsl`:case`hsla`:if(i=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setHSL(parseFloat(i[1])/360,parseFloat(i[2])/100,parseFloat(i[3])/100,t);break;default:q(`Color: Unknown color model `+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let n=r[1],i=n.length;if(i===3)return this.setRGB(parseInt(n.charAt(0),16)/15,parseInt(n.charAt(1),16)/15,parseInt(n.charAt(2),16)/15,t);if(i===6)return this.setHex(parseInt(n,16),t);q(`Color: Invalid hex color `+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=ls){let n=nl[e.toLowerCase()];return n===void 0?q(`Color: Unknown color `+e):this.setHex(n,t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=uc(e.r),this.g=uc(e.g),this.b=uc(e.b),this}copyLinearToSRGB(e){return this.r=dc(e.r),this.g=dc(e.g),this.b=dc(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=ls){return lc.workingToColorSpace(sl.copy(this),e),Math.round(Y(sl.r*255,0,255))*65536+Math.round(Y(sl.g*255,0,255))*256+Math.round(Y(sl.b*255,0,255))}getHexString(e=ls){return(`000000`+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=lc.workingColorSpace){lc.workingToColorSpace(sl.copy(this),t);let n=sl.r,r=sl.g,i=sl.b,a=Math.max(n,r,i),o=Math.min(n,r,i),s,c,l=(o+a)/2;if(o===a)s=0,c=0;else{let e=a-o;switch(c=l<=.5?e/(a+o):e/(2-a-o),a){case n:s=(r-i)/e+(r<i?6:0);break;case r:s=(i-n)/e+2;break;case i:s=(n-r)/e+4}s/=6}return e.h=s,e.s=c,e.l=l,e}getRGB(e,t=lc.workingColorSpace){return lc.workingToColorSpace(sl.copy(this),t),e.r=sl.r,e.g=sl.g,e.b=sl.b,e}getStyle(e=ls){lc.workingToColorSpace(sl.copy(this),e);let t=sl.r,n=sl.g,r=sl.b;return e===`srgb`?`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`:`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`}offsetHSL(e,t,n){return this.getHSL(rl),this.setHSL(rl.h+e,rl.s+t,rl.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(rl),e.getHSL(il);let n=Is(rl.h,il.h,t),r=Is(rl.s,il.s,t),i=Is(rl.l,il.l,t);return this.setHSL(n,r,i),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,i=e.elements;return this.r=i[0]*t+i[3]*n+i[6]*r,this.g=i[1]*t+i[4]*n+i[7]*r,this.b=i[2]*t+i[5]*n+i[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},sl=new ol;ol.NAMES=nl;var cl=class extends Qc{constructor(){super(),this.isScene=!0,this.type=`Scene`,this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Fc,this.environmentIntensity=1,this.environmentRotation=new Fc,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background===null?null:e.background.clone(),this.environment=e.environment===null?null:e.environment.clone(),this.fog=e.fog===null?null:e.fog.clone(),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial===null?null:e.overrideMaterial.clone(),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},ll=new X,ul=new X,dl=new X,fl=new X,pl=new X,ml=new X,hl=new X,gl=new X,_l=new X,vl=new X,yl=new bc,bl=new bc,xl=new bc,Sl=class e{constructor(e=new X,t=new X,n=new X){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),ll.subVectors(e,t),r.cross(ll);let i=r.lengthSq();return i>0?r.multiplyScalar(1/Math.sqrt(i)):r.set(0,0,0)}static getBarycoord(e,t,n,r,i){ll.subVectors(r,t),ul.subVectors(n,t),dl.subVectors(e,t);let a=ll.dot(ll),o=ll.dot(ul),s=ll.dot(dl),c=ul.dot(ul),l=ul.dot(dl),u=a*c-o*o;if(u===0)return i.set(0,0,0),null;let d=1/u,f=(c*s-o*l)*d,p=(a*l-o*s)*d;return i.set(1-f-p,p,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,fl)!==null&&fl.x>=0&&fl.y>=0&&fl.x+fl.y<=1}static getInterpolation(e,t,n,r,i,a,o,s){return this.getBarycoord(e,t,n,r,fl)===null?(s.x=0,s.y=0,`z`in s&&(s.z=0),`w`in s&&(s.w=0),null):(s.setScalar(0),s.addScaledVector(i,fl.x),s.addScaledVector(a,fl.y),s.addScaledVector(o,fl.z),s)}static getInterpolatedAttribute(e,t,n,r,i,a){return yl.setScalar(0),bl.setScalar(0),xl.setScalar(0),yl.fromBufferAttribute(e,t),bl.fromBufferAttribute(e,n),xl.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector(yl,i.x),a.addScaledVector(bl,i.y),a.addScaledVector(xl,i.z),a}static isFrontFacing(e,t,n,r){return ll.subVectors(n,t),ul.subVectors(e,t),ll.cross(ul).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return ll.subVectors(this.c,this.b),ul.subVectors(this.a,this.b),ll.cross(ul).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return e.getNormal(this.a,this.b,this.c,t)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return e.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,r,i,a){return e.getInterpolation(t,this.a,this.b,this.c,n,r,i,a)}containsPoint(t){return e.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return e.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,i=this.c,a,o;pl.subVectors(r,n),ml.subVectors(i,n),gl.subVectors(e,n);let s=pl.dot(gl),c=ml.dot(gl);if(s<=0&&c<=0)return t.copy(n);_l.subVectors(e,r);let l=pl.dot(_l),u=ml.dot(_l);if(l>=0&&u<=l)return t.copy(r);let d=s*u-l*c;if(d<=0&&s>=0&&l<=0&&s-l>0)return a=s/(s-l),t.copy(n).addScaledVector(pl,a);vl.subVectors(e,i);let f=pl.dot(vl),p=ml.dot(vl);if(p>=0&&f<=p)return t.copy(i);let m=f*c-s*p;if(m<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(n).addScaledVector(ml,o);let h=l*p-f*u;if(h<=0&&u-l>=0&&f-p>=0)return hl.subVectors(i,r),o=(u-l)/(u-l+(f-p)),t.copy(r).addScaledVector(hl,o);let g=1/(h+m+d);return a=m*g,o=d*g,t.copy(n).addScaledVector(pl,a).addScaledVector(ml,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Cl=class{constructor(e=new X(1/0,1/0,1/0),t=new X(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Tl.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Tl.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Tl.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute(`position`);if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let t=0,n=r.count;t<n;t++)e.isMesh===!0?e.getVertexPosition(t,Tl):Tl.fromBufferAttribute(r,t),Tl.applyMatrix4(e.matrixWorld),this.expandByPoint(Tl);else e.boundingBox===void 0?(n.boundingBox===null&&n.computeBoundingBox(),El.copy(n.boundingBox)):(e.boundingBox===null&&e.computeBoundingBox(),El.copy(e.boundingBox)),El.applyMatrix4(e.matrixWorld),this.union(El)}let r=e.children;for(let e=0,n=r.length;e<n;e++)this.expandByObject(r[e],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Tl),Tl.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Nl),Pl.subVectors(this.max,Nl),Dl.subVectors(e.a,Nl),Ol.subVectors(e.b,Nl),kl.subVectors(e.c,Nl),Al.subVectors(Ol,Dl),jl.subVectors(kl,Ol),Ml.subVectors(Dl,kl);let t=[0,-Al.z,Al.y,0,-jl.z,jl.y,0,-Ml.z,Ml.y,Al.z,0,-Al.x,jl.z,0,-jl.x,Ml.z,0,-Ml.x,-Al.y,Al.x,0,-jl.y,jl.x,0,-Ml.y,Ml.x,0];return!Ll(t,Dl,Ol,kl,Pl)||(t=[1,0,0,0,1,0,0,0,1],!Ll(t,Dl,Ol,kl,Pl))?!1:(Fl.crossVectors(Al,jl),t=[Fl.x,Fl.y,Fl.z],Ll(t,Dl,Ol,kl,Pl))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Tl).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Tl).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(wl[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),wl[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),wl[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),wl[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),wl[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),wl[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),wl[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),wl[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(wl)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},wl=[new X,new X,new X,new X,new X,new X,new X,new X],Tl=new X,El=new Cl,Dl=new X,Ol=new X,kl=new X,Al=new X,jl=new X,Ml=new X,Nl=new X,Pl=new X,Fl=new X,Il=new X;function Ll(e,t,n,r,i){for(let a=0,o=e.length-3;a<=o;a+=3){Il.fromArray(e,a);let o=i.x*Math.abs(Il.x)+i.y*Math.abs(Il.y)+i.z*Math.abs(Il.z),s=t.dot(Il),c=n.dot(Il),l=r.dot(Il);if(Math.max(-Math.max(s,c,l),Math.min(s,c,l))>o)return!1}return!0}var Rl=new X,zl=new tc,Bl=0,Vl=class extends Ds{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw TypeError(`THREE.BufferAttribute: array should be a Typed Array.`);this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Bl++}),this.name=``,this.array=e,this.itemSize=t,this.count=e===void 0?0:e.length/t,this.normalized=n,this.usage=hs,this.updateRanges=[],this.gpuType=to,this.version=0,this._normalizationScale=e===void 0?void 0:Zs(e)}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,i=this.itemSize;r<i;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)zl.fromBufferAttribute(this,t),zl.applyMatrix3(e),this.setXY(t,zl.x,zl.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)Rl.fromBufferAttribute(this,t),Rl.applyMatrix3(e),this.setXYZ(t,Rl.x,Rl.y,Rl.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)Rl.fromBufferAttribute(this,t),Rl.applyMatrix4(e),this.setXYZ(t,Rl.x,Rl.y,Rl.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Rl.fromBufferAttribute(this,t),Rl.applyNormalMatrix(e),this.setXYZ(t,Rl.x,Rl.y,Rl.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Rl.fromBufferAttribute(this,t),Rl.transformDirection(e),this.setXYZ(t,Rl.x,Rl.y,Rl.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=i,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:`dispose`})}_denormalize(e){let t=this._normalizationScale;return t===void 0?Qs(e,this.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?$s(e,this.array):Math.round(e*t)}},Hl=class extends Vl{constructor(e,t,n){super(new Uint16Array(e),t,n)}},Ul=class extends Vl{constructor(e,t,n){super(new Uint32Array(e),t,n)}},Wl=class extends Vl{constructor(e,t,n){super(new Float32Array(e),t,n)}},Gl=new Cl,Kl=new X,ql=new X,Jl=class{constructor(e=new X,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t===void 0?Gl.setFromPoints(e).getCenter(n):n.copy(t);let r=0;for(let t=0,i=e.length;t<i;t++)r=Math.max(r,n.distanceToSquared(e[t]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius*=e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Kl.subVectors(e,this.center);let t=Kl.lengthSq();if(t>this.radius*this.radius){let e=Math.sqrt(t),n=(e-this.radius)*.5;this.center.addScaledVector(Kl,n/e),this.radius+=n}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(ql.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Kl.copy(e.center).add(ql)),this.expandByPoint(Kl.copy(e.center).sub(ql))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Yl=0,Xl=new Tc,Zl=new Qc,Ql=new X,$l=new Cl,eu=new Cl,tu=new X,nu=class e extends Ds{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Yl++}),this.uuid=Ms(),this.name=``,this.type=`BufferGeometry`,this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return this.index=Array.isArray(e)?new(_s(e)?Ul:Hl)(e,1):e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let t=new Z().getNormalMatrix(e);n.applyNormalMatrix(t),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return Xl.makeRotationFromQuaternion(e),this.applyMatrix4(Xl),this}rotateX(e){return Xl.makeRotationX(e),this.applyMatrix4(Xl),this}rotateY(e){return Xl.makeRotationY(e),this.applyMatrix4(Xl),this}rotateZ(e){return Xl.makeRotationZ(e),this.applyMatrix4(Xl),this}translate(e,t,n){return Xl.makeTranslation(e,t,n),this.applyMatrix4(Xl),this}scale(e,t,n){return Xl.makeScale(e,t,n),this.applyMatrix4(Xl),this}lookAt(e){return Zl.lookAt(e),Zl.updateMatrix(),this.applyMatrix4(Zl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Ql).negate(),this.translate(Ql.x,Ql.y,Ql.z),this}setFromPoints(e){let t=this.getAttribute(`position`);if(t===void 0){let t=[];for(let n=0,r=e.length;n<r;n++){let r=e[n];t.push(r.x,r.y,r.z||0)}this.setAttribute(`position`,new Wl(t,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let n=e[r];t.setXYZ(r,n.x,n.y,n.z||0)}e.length>t.count&&q(`BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.`),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Cl);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)J(`BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.`,this),this.boundingBox.set(new X(-1/0,-1/0,-1/0),new X(1/0,1/0,1/0));else{if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];$l.setFromBufferAttribute(n),this.morphTargetsRelative?(tu.addVectors(this.boundingBox.min,$l.min),this.boundingBox.expandByPoint(tu),tu.addVectors(this.boundingBox.max,$l.max),this.boundingBox.expandByPoint(tu)):(this.boundingBox.expandByPoint($l.min),this.boundingBox.expandByPoint($l.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&J(`BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.`,this)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Jl);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)J(`BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.`,this),this.boundingSphere.set(new X,1/0);else if(e){let n=this.boundingSphere.center;if($l.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];eu.setFromBufferAttribute(n),this.morphTargetsRelative?(tu.addVectors($l.min,eu.min),$l.expandByPoint(tu),tu.addVectors($l.max,eu.max),$l.expandByPoint(tu)):($l.expandByPoint(eu.min),$l.expandByPoint(eu.max))}$l.getCenter(n);let r=0;for(let t=0,i=e.count;t<i;t++)tu.fromBufferAttribute(e,t),r=Math.max(r,n.distanceToSquared(tu));if(t)for(let i=0,a=t.length;i<a;i++){let a=t[i],o=this.morphTargetsRelative;for(let t=0,i=a.count;t<i;t++)tu.fromBufferAttribute(a,t),o&&(Ql.fromBufferAttribute(e,t),tu.add(Ql)),r=Math.max(r,n.distanceToSquared(tu))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&J(`BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.`,this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){J(`BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)`);return}let n=t.position,r=t.normal,i=t.uv,a=this.getAttribute(`tangent`);(a===void 0||a.count!==n.count)&&(a=new Vl(new Float32Array(4*n.count),4),this.setAttribute(`tangent`,a));let o=[],s=[],c=new Uint8Array(n.count);for(let e=0;e<n.count;e++)o[e]=new X,s[e]=new X;let l=new X,u=new X,d=new X,f=new tc,p=new tc,m=new tc,h=new X,g=new X;function _(e,t,r){c[e]=c[t]=c[r]=1,l.fromBufferAttribute(n,e),u.fromBufferAttribute(n,t),d.fromBufferAttribute(n,r),f.fromBufferAttribute(i,e),p.fromBufferAttribute(i,t),m.fromBufferAttribute(i,r),u.sub(l),d.sub(l),p.sub(f),m.sub(f);let a=1/(p.x*m.y-m.x*p.y);isFinite(a)&&(h.copy(u).multiplyScalar(m.y).addScaledVector(d,-p.y).multiplyScalar(a),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-m.x).multiplyScalar(a),o[e].add(h),o[t].add(h),o[r].add(h),s[e].add(g),s[t].add(g),s[r].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let t=0,n=v.length;t<n;++t){let n=v[t],r=n.start,i=n.count;for(let t=r,n=r+i;t<n;t+=3)_(e.getX(t+0),e.getX(t+1),e.getX(t+2))}let y=new X,b=new X,x=new X,S=new X;function C(e){x.fromBufferAttribute(r,e),S.copy(x);let t=o[e];y.copy(t),y.sub(x.multiplyScalar(x.dot(t))).normalize(),b.crossVectors(S,t);let n=b.dot(s[e])<0?-1:1;a.setXYZW(e,y.x,y.y,y.z,n)}for(let e=0,t=n.count;e<t;++e)c[e]&&C(e);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute(`position`);if(t!==void 0){let n=this.getAttribute(`normal`);if(n===void 0||n.count!==t.count)n=new Vl(new Float32Array(t.count*3),3),this.setAttribute(`normal`,n);else for(let e=0,t=n.count;e<t;e++)n.setXYZ(e,0,0,0);let r=new X,i=new X,a=new X,o=new X,s=new X,c=new X,l=new X,u=new X;if(e)for(let d=0,f=e.count;d<f;d+=3){let f=e.getX(d+0),p=e.getX(d+1),m=e.getX(d+2);r.fromBufferAttribute(t,f),i.fromBufferAttribute(t,p),a.fromBufferAttribute(t,m),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),o.fromBufferAttribute(n,f),s.fromBufferAttribute(n,p),c.fromBufferAttribute(n,m),o.add(l),s.add(l),c.add(l),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(p,s.x,s.y,s.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let e=0,o=t.count;e<o;e+=3)r.fromBufferAttribute(t,e+0),i.fromBufferAttribute(t,e+1),a.fromBufferAttribute(t,e+2),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),n.setXYZ(e+0,l.x,l.y,l.z),n.setXYZ(e+1,l.x,l.y,l.z),n.setXYZ(e+2,l.x,l.y,l.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)tu.fromBufferAttribute(e,t),tu.normalize(),e.setXYZ(t,tu.x,tu.y,tu.z)}toNonIndexed(){function t(e,t){let n=e.array,r=e.itemSize,i=e.normalized,a=new n.constructor(t.length*r),o=0,s=0;for(let i=0,c=t.length;i<c;i++){o=e.isInterleavedBufferAttribute?t[i]*e.data.stride+e.offset:t[i]*r;for(let e=0;e<r;e++)a[s++]=n[o++]}return new Vl(a,r,i)}if(this.index===null)return q(`BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`),this;let n=new e,r=this.index.array,i=this.attributes;for(let e in i){let a=i[e],o=t(a,r);n.setAttribute(e,o)}let a=this.morphAttributes;for(let e in a){let i=[],o=a[e];for(let e=0,n=o.length;e<n;e++){let n=o[e],a=t(n,r);i.push(a)}n.morphAttributes[e]=i}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let e=0,t=o.length;e<t;e++){let t=o[e];n.addGroup(t.start,t.count,t.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:`BufferGeometry`,generator:`BufferGeometry.toJSON`}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?`BufferGeometry`:this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let t=this.parameters;for(let n in t)t[n]!==void 0&&(e[n]=t[n]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let t in n){let r=n[t];e.data.attributes[t]=r.toJSON(e.data)}let r={},i=!1;for(let t in this.morphAttributes){let n=this.morphAttributes[t],a=[];for(let t=0,r=n.length;t<r;t++){let r=n[t];a.push(r.toJSON(e.data))}a.length>0&&(r[t]=a,i=!0)}i&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let e in r){let n=r[e];this.setAttribute(e,n.clone(t))}let i=e.morphAttributes;for(let e in i){let n=[],r=i[e];for(let e=0,i=r.length;e<i;e++)n.push(r[e].clone(t));this.morphAttributes[e]=n}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let e=0,t=a.length;e<t;e++){let t=a[e];this.addGroup(t.start,t.count,t.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let s=e.boundingSphere;return s!==null&&(this.boundingSphere=s.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:`dispose`})}},ru=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e===void 0?0:e.length/t,this.usage=hs,this.updateRanges=[],this.version=0,this.uuid=Ms()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let r=0,i=this.stride;r<i;r++)this.array[e+r]=t.array[n+r];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=iu(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=this.array.slice(0).buffer);let n=new this.array.constructor(e.arrayBuffers[t]),r=new this.constructor(n,this.stride);return r.setUsage(this.usage),r}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=iu(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:t,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function iu(e){return e.buffer._uuid===void 0&&(e.buffer._uuid=Ms()),e.byteOffset===0&&e.byteLength===e.buffer.byteLength?e.buffer._uuid:e.buffer._uuid+`:`+e.byteOffset+`:`+e.byteLength}var au=new X,ou=class e{constructor(e,t,n,r=!1){this.isInterleavedBufferAttribute=!0,this.name=``,this.data=e,this.itemSize=t,this.offset=n,this.normalized=r,this._normalizationScale=e===void 0?void 0:Zs(e.array)}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)au.fromBufferAttribute(this,t),au.applyMatrix4(e),this.setXYZ(t,au.x,au.y,au.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)au.fromBufferAttribute(this,t),au.applyNormalMatrix(e),this.setXYZ(t,au.x,au.y,au.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)au.fromBufferAttribute(this,t),au.transformDirection(e),this.setXYZ(t,au.x,au.y,au.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=this._denormalize(t)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=this._denormalize(t)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=this._denormalize(t)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=this._denormalize(t)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this.data.array[e+3]=i,this}clone(t){if(t===void 0){Ss(`InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return new Vl(new this.array.constructor(e),this.itemSize,this.normalized)}return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new e(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){Ss(`InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(e){let t=this._normalizationScale;return t===void 0?Qs(e,this.data.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?$s(e,this.data.array):Math.round(e*t)}},su=new X,cu=new X,lu=new Z,uu=class{constructor(e=new X(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=su.subVectors(n,t).cross(cu.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let r=e.delta(su),i=this.normal.dot(r);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/i;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(r,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||lu.getNormalMatrix(e),r=this.coplanarPoint(su).applyMatrix4(e),i=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(i),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},du=0,fu=class extends Ds{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:du++}),this.uuid=Ms(),this.name=``,this.type=`Material`,this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new ol(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=ps,this.stencilZFail=ps,this.stencilZPass=ps,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){q(`Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?q(`Material: '${t}' is not a property of THREE.${this.type}.`):r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:`Material`,generator:`Material.toJSON`}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(e=>e.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}if(t){let t=r(e.textures),i=r(e.images);t.length>0&&(n.textures=t),i.length>0&&(n.images=i)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new ol().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(e=>new uu().fromJSON(e))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(this.vertexColors=typeof e.vertexColors==`number`?e.vertexColors>0:e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let t=e.normalScale;Array.isArray(t)===!1&&(t=[t,t]),this.normalScale=new tc().fromArray(t)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new tc().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let e=t.length;n=Array(e);for(let r=0;r!==e;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:`dispose`})}set needsUpdate(e){e===!0&&this.version++}},pu=new X,mu=new X,hu=new X,gu=new X,_u=class{constructor(e=new X,t=new X(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,pu)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=pu.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(pu.copy(this.origin).addScaledVector(this.direction,t),pu.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){mu.copy(e).add(t).multiplyScalar(.5),hu.copy(t).sub(e).normalize(),gu.copy(this.origin).sub(mu);let i=e.distanceTo(t)*.5,a=-this.direction.dot(hu),o=gu.dot(this.direction),s=-gu.dot(hu),c=gu.lengthSq(),l=Math.abs(1-a*a),u,d,f,p;if(l>0){if(u=a*s-o,d=a*o-s,p=i*l,u>=0){if(d>=-p){if(d<=p){let e=1/l;u*=e,d*=e,f=u*(u+a*d+2*o)+d*(a*u+d+2*s)+c}else d=i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d=-i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d<=-p?(u=Math.max(0,-(-a*i+o)),d=u>0?-i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c):d<=p?(u=0,d=Math.min(Math.max(-i,-s),i),f=d*(d+2*s)+c):(u=Math.max(0,-(a*i+o)),d=u>0?i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c)}else d=a>0?-i:i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(mu).addScaledVector(hu,d),f}intersectSphere(e,t){if(e.radius<0)return null;pu.subVectors(e.center,this.origin);let n=pu.dot(this.direction),r=pu.dot(pu)-n*n,i=e.radius*e.radius;if(r>i)return null;let a=Math.sqrt(i-r),o=n-a,s=n+a;return s<0?null:o<0?this.at(s,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,i,a,o,s,c=1/this.direction.x,l=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),l>=0?(i=(e.min.y-d.y)*l,a=(e.max.y-d.y)*l):(i=(e.max.y-d.y)*l,a=(e.min.y-d.y)*l),n>a||i>r||((i>n||isNaN(n))&&(n=i),(a<r||isNaN(r))&&(r=a),u>=0?(o=(e.min.z-d.z)*u,s=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,s=(e.min.z-d.z)*u),n>s||o>r)||((o>n||n!==n)&&(n=o),(s<r||r!==r)&&(r=s),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,pu)!==null}intersectTriangle(e,t,n,r,i){let a=this.origin,o=this.direction,s=o.x,c=o.y,l=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,p=t.x-a.x,m=t.y-a.y,h=t.z-a.z,g=n.x-a.x,_=n.y-a.y,v=n.z-a.z,y=Math.abs(s),b=Math.abs(c),x=Math.abs(l),S,C,w,T,E,D,O,k,A,j,ee,M;if(y>=b&&y>=x?(w=s,D=u,A=p,M=g,s>=0?(S=c,C=l,T=d,E=f,O=m,k=h,j=_,ee=v):(S=l,C=c,T=f,E=d,O=h,k=m,j=v,ee=_)):b>=x?(w=c,D=d,A=m,M=_,c>=0?(S=l,C=s,T=f,E=u,O=h,k=p,j=v,ee=g):(S=s,C=l,T=u,E=f,O=p,k=h,j=g,ee=v)):(w=l,D=f,A=h,M=v,l>=0?(S=s,C=c,T=u,E=d,O=p,k=m,j=g,ee=_):(S=c,C=s,T=d,E=u,O=m,k=p,j=_,ee=g)),w===0)return null;let N=S/w,te=C/w,ne=1/w,re=T-N*D,ie=E-te*D,ae=O-N*A,oe=k-te*A,se=j-N*M,ce=ee-te*M,P=se*oe-ce*ae,le=re*ce-ie*se,ue=ae*ie-oe*re;if(r){if(P<0||le<0||ue<0)return null}else if((P<0||le<0||ue<0)&&(P>0||le>0||ue>0))return null;let de=P+le+ue;if(de===0)return null;let fe=ne*(P*D+le*A+ue*M);return(de>0?fe<0:fe>0)?null:this.at(fe/de,i)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},vu=class extends fu{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type=`MeshBasicMaterial`,this.color=new ol(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Fc,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},yu=new Tc,bu=new _u,xu=new Jl,Su=new X,Cu=new X,wu=new X,Tu=new X,Eu=new X,Du=new X,Ou=new X,ku=new X,Au=class extends Qc{constructor(e=new nu,t=new vu){super(),this.isMesh=!0,this.type=`Mesh`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,i=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let o=this.morphTargetInfluences;if(i&&o){Du.set(0,0,0);for(let n=0,r=i.length;n<r;n++){let r=o[n],s=i[n];r!==0&&(Eu.fromBufferAttribute(s,e),a?Du.addScaledVector(Eu,r):Du.addScaledVector(Eu.sub(t),r))}t.add(Du)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.material,i=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),xu.copy(n.boundingSphere),xu.applyMatrix4(i),bu.copy(e.ray).recast(e.near),xu.containsPoint(bu.origin)===!1&&(bu.intersectSphere(xu,Su)===null||bu.origin.distanceToSquared(Su)>(e.far-e.near)**2)||(yu.copy(i).invert(),bu.copy(e.ray).applyMatrix4(yu),(n.boundingBox===null||bu.intersectsBox(n.boundingBox)!==!1)&&this._computeIntersections(e,t,bu)))}_computeIntersections(e,t,n){let r,i=this.geometry,a=this.material,o=i.index,s=i.attributes.position,c=i.attributes.uv,l=i.attributes.uv1,u=i.attributes.normal,d=i.groups,f=i.drawRange;if(o!==null){if(Array.isArray(a))for(let i=0,s=d.length;i<s;i++){let s=d[i],p=a[s.materialIndex],m=Math.max(s.start,f.start),h=Math.min(o.count,Math.min(s.start+s.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=o.getX(i),d=o.getX(i+1),f=o.getX(i+2);r=Mu(this,p,e,n,c,l,u,a,d,f),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=s.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),s=Math.min(o.count,f.start+f.count);for(let d=i,f=s;d<f;d+=3){let i=o.getX(d),s=o.getX(d+1),f=o.getX(d+2);r=Mu(this,a,e,n,c,l,u,i,s,f),r&&(r.faceIndex=Math.floor(d/3),t.push(r))}}}else if(s!==void 0){if(Array.isArray(a))for(let i=0,o=d.length;i<o;i++){let o=d[i],p=a[o.materialIndex],m=Math.max(o.start,f.start),h=Math.min(s.count,Math.min(o.start+o.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=i,s=i+1,d=i+2;r=Mu(this,p,e,n,c,l,u,a,s,d),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=o.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),o=Math.min(s.count,f.start+f.count);for(let s=i,d=o;s<d;s+=3){let i=s,o=s+1,d=s+2;r=Mu(this,a,e,n,c,l,u,i,o,d),r&&(r.faceIndex=Math.floor(s/3),t.push(r))}}}}};function ju(e,t,n,r,i,a,o,s){let c;if(c=t.side===1?r.intersectTriangle(o,a,i,!0,s):r.intersectTriangle(i,a,o,t.side===0,s),c===null)return null;ku.copy(s),ku.applyMatrix4(e.matrixWorld);let l=n.ray.origin.distanceTo(ku);return l<n.near||l>n.far?null:{distance:l,point:ku.clone(),object:e}}function Mu(e,t,n,r,i,a,o,s,c,l){e.getVertexPosition(s,Cu),e.getVertexPosition(c,wu),e.getVertexPosition(l,Tu);let u=ju(e,t,n,r,Cu,wu,Tu,Ou);if(u){let e=new X;Sl.getBarycoord(Ou,Cu,wu,Tu,e),i&&(u.uv=Sl.getInterpolatedAttribute(i,s,c,l,e,new tc)),a&&(u.uv1=Sl.getInterpolatedAttribute(a,s,c,l,e,new tc)),o&&(u.normal=Sl.getInterpolatedAttribute(o,s,c,l,e,new X),u.normal.dot(r.direction)>0&&u.normal.multiplyScalar(-1));let t={a:s,b:c,c:l,normal:new X,materialIndex:0};Sl.getNormal(Cu,wu,Tu,t.normal),u.face=t,u.barycoord=e}return u}var Nu=class extends yc{constructor(e=null,t=1,n=1,r,i,a,o,s,c=Ua,l=Ua,u,d){super(null,a,o,s,c,l,r,i,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},Pu=new Jl,Fu=new tc(.5,.5),Iu=new X,Lu=class{constructor(e=new uu,t=new uu,n=new uu,r=new uu,i=new uu,a=new uu){this.planes=[e,t,n,r,i,a]}set(e,t,n,r,i,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(r),o[4].copy(i),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=gs,n=!1){let r=this.planes,i=e.elements,a=i[0],o=i[1],s=i[2],c=i[3],l=i[4],u=i[5],d=i[6],f=i[7],p=i[8],m=i[9],h=i[10],g=i[11],_=i[12],v=i[13],y=i[14],b=i[15];if(r[0].setComponents(c-a,f-l,g-p,b-_).normalize(),r[1].setComponents(c+a,f+l,g+p,b+_).normalize(),r[2].setComponents(c+o,f+u,g+m,b+v).normalize(),r[3].setComponents(c-o,f-u,g-m,b-v).normalize(),n)r[4].setComponents(s,d,h,y).normalize(),r[5].setComponents(c-s,f-d,g-h,b-y).normalize();else if(r[4].setComponents(c-s,f-d,g-h,b-y).normalize(),t===2e3)r[5].setComponents(c+s,f+d,g+h,b+y).normalize();else if(t===2001)r[5].setComponents(s,d,h,y).normalize();else throw Error(`THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: `+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Pu.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Pu.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Pu)}intersectsSprite(e){return Pu.center.set(0,0,0),Pu.radius=.7071067811865476+Fu.distanceTo(e.center),Pu.applyMatrix4(e.matrixWorld),this.intersectsSphere(Pu)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let e=0;e<6;e++)if(t[e].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(Iu.x=r.normal.x>0?e.max.x:e.min.x,Iu.y=r.normal.y>0?e.max.y:e.min.y,Iu.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(Iu)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Ru=new Tc,zu=class e{constructor(){this.coordinateSystem=gs,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let e=0;e<t.length;e++){let r=t[e];Ru.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[e]===void 0&&(n[e]=new Lu),n[e].setFromProjectionMatrix(Ru,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let r=0;r<e._count;r++)t[r]===void 0&&(t[r]=new Lu),t[r].copy(n[r]);return this._count=e._count,this}clone(){return new e().copy(this)}},Bu=class extends fu{constructor(e){super(),this.isPointsMaterial=!0,this.type=`PointsMaterial`,this.color=new ol(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Vu=new Tc,Hu=new _u,Uu=new Jl,Wu=new X,Gu=class extends Qc{constructor(e=new nu,t=new Bu){super(),this.isPoints=!0,this.type=`Points`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Uu.copy(n.boundingSphere),Uu.applyMatrix4(r),Uu.radius+=i,e.ray.intersectsSphere(Uu)===!1)return;Vu.copy(r).invert(),Hu.copy(e.ray).applyMatrix4(Vu);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=n.index,l=n.attributes.position;if(c!==null){let n=Math.max(0,a.start),i=Math.min(c.count,a.start+a.count);for(let a=n,o=i;a<o;a++){let n=c.getX(a);Wu.fromBufferAttribute(l,n),Ku(Wu,n,s,r,e,t,this)}}else{let n=Math.max(0,a.start),i=Math.min(l.count,a.start+a.count);for(let a=n,o=i;a<o;a++)Wu.fromBufferAttribute(l,a),Ku(Wu,a,s,r,e,t,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function Ku(e,t,n,r,i,a,o){let s=Hu.distanceSqToPoint(e);if(s<n){let n=new X;Hu.closestPointToPoint(e,n),n.applyMatrix4(r);let c=i.ray.origin.distanceTo(n);if(c<i.near||c>i.far)return;a.push({distance:c,distanceToRay:Math.sqrt(s),point:n,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var qu=class extends yc{constructor(e=[],t=301,n,r,i,a,o,s,c,l){super(e,t,n,r,i,a,o,s,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Ju=class extends yc{constructor(e,t,n,r,i,a,o,s,c){super(e,t,n,r,i,a,o,s,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},Yu=class extends yc{constructor(e,t,n=eo,r,i,a,o=Ua,s=Ua,c,l=fo,u=1){if(l!==1026&&l!==1027)throw Error(`THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat`);super({width:e,height:t,depth:u},r,i,a,o,s,l,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new hc(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Xu=class extends Yu{constructor(e,t=eo,n=301,r,i,a=Ua,o=Ua,s,c=fo){let l={width:e,height:e,depth:1},u=[l,l,l,l,l,l];super(e,e,t,n,r,i,a,o,s,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},Zu=class extends yc{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Qu=class e extends nu{constructor(e=1,t=1,n=1,r=1,i=1,a=1){super(),this.type=`BoxGeometry`,this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:i,depthSegments:a};let o=this;r=Math.floor(r),i=Math.floor(i),a=Math.floor(a);let s=[],c=[],l=[],u=[],d=0,f=0;p(`z`,`y`,`x`,-1,-1,n,t,e,a,i,0),p(`z`,`y`,`x`,1,-1,n,t,-e,a,i,1),p(`x`,`z`,`y`,1,1,e,n,t,r,a,2),p(`x`,`z`,`y`,1,-1,e,n,-t,r,a,3),p(`x`,`y`,`z`,1,-1,e,t,n,r,i,4),p(`x`,`y`,`z`,-1,-1,e,t,-n,r,i,5),this.setIndex(s),this.setAttribute(`position`,new Wl(c,3)),this.setAttribute(`normal`,new Wl(l,3)),this.setAttribute(`uv`,new Wl(u,2));function p(e,t,n,r,i,a,p,m,h,g,_){let v=a/h,y=p/g,b=a/2,x=p/2,S=m/2,C=h+1,w=g+1,T=0,E=0,D=new X;for(let a=0;a<w;a++){let o=a*y-x;for(let s=0;s<C;s++)D[e]=(s*v-b)*r,D[t]=o*i,D[n]=S,c.push(D.x,D.y,D.z),D[e]=0,D[t]=0,D[n]=m>0?1:-1,l.push(D.x,D.y,D.z),u.push(s/h),u.push(1-a/g),T+=1}for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=d+t+C*e,r=d+t+C*(e+1),i=d+(t+1)+C*(e+1),a=d+(t+1)+C*e;s.push(n,r,a),s.push(r,i,a),E+=6}o.addGroup(f,E,_),f+=E,d+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},$u=class e extends nu{constructor(e=1,t=1,n=1,r=1){super(),this.type=`PlaneGeometry`,this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let i=e/2,a=t/2,o=Math.floor(n),s=Math.floor(r),c=o+1,l=s+1,u=e/o,d=t/s,f=[],p=[],m=[],h=[];for(let e=0;e<l;e++){let t=e*d-a;for(let n=0;n<c;n++){let r=n*u-i;p.push(r,-t,0),m.push(0,0,1),h.push(n/o),h.push(1-e/s)}}for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=t+c*e,r=t+c*(e+1),i=t+1+c*(e+1),a=t+1+c*e;f.push(n,r,a),f.push(r,i,a)}this.setIndex(f),this.setAttribute(`position`,new Wl(p,3)),this.setAttribute(`normal`,new Wl(m,3)),this.setAttribute(`uv`,new Wl(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.widthSegments,t.heightSegments)}},ed=class e extends nu{constructor(e=1,t=32,n=16,r=0,i=Math.PI*2,a=0,o=Math.PI){super(),this.type=`SphereGeometry`,this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:i,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let s=Math.min(a+o,Math.PI),c=0,l=[],u=new X,d=new X,f=[],p=[],m=[],h=[];for(let f=0;f<=n;f++){let g=[],_=f/n,v=a+_*o,y=e*Math.cos(v),b=Math.sqrt(e*e-y*y),x=0;f===0&&a===0?x=.5/t:f===n&&s===Math.PI&&(x=-.5/t);for(let e=0;e<=t;e++){let n=e/t,a=r+n*i;u.x=-b*Math.cos(a),u.y=y,u.z=b*Math.sin(a),p.push(u.x,u.y,u.z),d.copy(u).normalize(),m.push(d.x,d.y,d.z),h.push(n+x,1-_),g.push(c++)}l.push(g)}for(let e=0;e<n;e++)for(let r=0;r<t;r++){let t=l[e][r+1],i=l[e][r],o=l[e+1][r],c=l[e+1][r+1];(e!==0||a>0)&&f.push(t,i,c),(e!==n-1||s<Math.PI)&&f.push(i,o,c)}this.setIndex(f),this.setAttribute(`position`,new Wl(p,3)),this.setAttribute(`normal`,new Wl(m,3)),this.setAttribute(`uv`,new Wl(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},td=class extends nu{constructor(e=null){if(super(),this.type=`WireframeGeometry`,this.parameters={geometry:e},e!==null){let t=[],n=new Set,r=new X,i=new X;if(e.index!==null){let a=e.attributes.position,o=e.index,s=e.groups;s.length===0&&(s=[{start:0,count:o.count,materialIndex:0}]);for(let e=0,c=s.length;e<c;++e){let c=s[e],l=c.start,u=c.count;for(let e=l,s=l+u;e<s;e+=3)for(let s=0;s<3;s++){let c=o.getX(e+s),l=o.getX(e+(s+1)%3);r.fromBufferAttribute(a,c),i.fromBufferAttribute(a,l),nd(r,i,n)===!0&&(t.push(r.x,r.y,r.z),t.push(i.x,i.y,i.z))}}}else{let a=e.attributes.position;for(let e=0,o=a.count/3;e<o;e++)for(let o=0;o<3;o++){let s=3*e+o,c=3*e+(o+1)%3;r.fromBufferAttribute(a,s),i.fromBufferAttribute(a,c),nd(r,i,n)===!0&&(t.push(r.x,r.y,r.z),t.push(i.x,i.y,i.z))}}this.setAttribute(`position`,new Wl(t,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}};function nd(e,t,n){let r=`${e.x},${e.y},${e.z}-${t.x},${t.y},${t.z}`,i=`${t.x},${t.y},${t.z}-${e.x},${e.y},${e.z}`;return n.has(r)===!0||n.has(i)===!0?!1:(n.add(r),n.add(i),!0)}function rd(e){let t={};for(let n in e){t[n]={};for(let r in e[n]){let i=e[n][r];if(ad(i))i.isRenderTargetTexture?(q(`UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().`),t[n][r]=null):t[n][r]=i.clone();else if(Array.isArray(i)){if(ad(i[0])){let e=[];for(let t=0,n=i.length;t<n;t++)e[t]=i[t].clone();t[n][r]=e}else t[n][r]=i.slice()}else t[n][r]=i}}return t}function id(e){let t={};for(let n=0;n<e.length;n++){let r=rd(e[n]);for(let e in r)t[e]=r[e]}return t}function ad(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function od(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}function sd(e){let t=e.getRenderTarget();return t===null?e.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:lc.workingColorSpace}var cd={clone:rd,merge:id},ld=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,ud=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,dd=class extends fu{constructor(e){super(),this.isShaderMaterial=!0,this.type=`ShaderMaterial`,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=ld,this.fragmentShader=ud,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=rd(e.uniforms),this.uniformsGroups=od(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?t.uniforms[n]={type:`t`,value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[n]={type:`c`,value:r.getHex()}:r&&r.isVector2?t.uniforms[n]={type:`v2`,value:r.toArray()}:r&&r.isVector3?t.uniforms[n]={type:`v3`,value:r.toArray()}:r&&r.isVector4?t.uniforms[n]={type:`v4`,value:r.toArray()}:r&&r.isMatrix3?t.uniforms[n]={type:`m3`,value:r.toArray()}:r&&r.isMatrix4?t.uniforms[n]={type:`m4`,value:r.toArray()}:t.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let e in this.extensions)this.extensions[e]===!0&&(n[e]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let r=e.uniforms[n];switch(this.uniforms[n]={},r.type){case`t`:this.uniforms[n].value=t[r.value]||null;break;case`c`:this.uniforms[n].value=new ol().setHex(r.value);break;case`v2`:this.uniforms[n].value=new tc().fromArray(r.value);break;case`v3`:this.uniforms[n].value=new X().fromArray(r.value);break;case`v4`:this.uniforms[n].value=new bc().fromArray(r.value);break;case`m3`:this.uniforms[n].value=new Z().fromArray(r.value);break;case`m4`:this.uniforms[n].value=new Tc().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let t in e.extensions)this.extensions[t]=e.extensions[t];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},fd=class extends dd{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type=`RawShaderMaterial`}},pd=class extends fu{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type=`MeshDepthMaterial`,this.depthPacking=cs,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},md=class extends fu{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type=`MeshDistanceMaterial`,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function hd(e,t){return!e||e.constructor===t?e:typeof t.BYTES_PER_ELEMENT==`number`?new t(e):Array.prototype.slice.call(e)}function gd(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}var _d=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r===void 0?new t.constructor(n):r,this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],i=t[n-1];validate_interval:{seek:{let a;linear_scan:{forward_scan:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<i)break forward_scan;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(i=r,r=t[++n],e<r)break seek}a=t.length;break linear_scan}if(!(e>=i)){let o=t[1];e<o&&(n=2,i=o);for(let a=n-2;;){if(i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===a)break;if(r=i,i=t[--n-1],e>=i)break seek}a=n,n=0;break linear_scan}break validate_interval}for(;n<a;){let r=n+a>>>1;e<t[r]?a=r:n=r+1}if(r=t[n],i=t[n-1],i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,i,r)}return this.interpolate_(n,i,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r;for(let e=0;e!==r;++e)t[e]=n[i+e];return t}interpolate_(){throw Error(`THREE.Interpolant: Call to abstract method.`)}intervalChanged_(){}},vd=class extends _d{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:as,endingEnd:as}}intervalChanged_(e,t,n){let r=this.parameterPositions,i=e-2,a=e+1,o=r[i],s=r[a];if(o===void 0)switch(this.getSettings_().endingStart){case os:i=e,o=2*t-n;break;case ss:i=r.length-2,o=t+r[i]-r[i+1];break;default:i=e,o=n}if(s===void 0)switch(this.getSettings_().endingEnd){case os:a=e,s=2*n-t;break;case ss:a=1,s=n+r[1]-r[0];break;default:a=e-1,s=t}let c=(n-t)*.5,l=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(s-n),this._offsetPrev=i*l,this._offsetNext=a*l}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(r-t),m=p*p,h=m*p,g=-d*h+2*d*m-d*p,_=(1+d)*h+(-1.5-2*d)*m+(-.5+d)*p+1,v=(-1-f)*h+(1.5+f)*m+.5*p,y=f*h-f*m;for(let e=0;e!==o;++e)i[e]=g*a[l+e]+_*a[c+e]+v*a[s+e]+y*a[u+e];return i}},yd=class extends _d{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=(n-t)/(r-t),u=1-l;for(let e=0;e!==o;++e)i[e]=a[c+e]*u+a[s+e]*l;return i}},bd=class extends _d{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},xd=class extends _d{interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this.inTangents,u=this.outTangents;if(!l||!u){let e=(n-t)/(r-t),l=1-e;for(let t=0;t!==o;++t)i[t]=a[c+t]*l+a[s+t]*e;return i}let d=o*2,f=e-1;for(let p=0;p!==o;++p){let o=a[c+p],m=a[s+p],h=f*d+p*2,g=u[h],_=u[h+1],v=e*d+p*2,y=l[v],b=l[v+1],x=wd(n,t,g,y,r);i[p]=Sd(x,o,_,b,m)}return i}};function Sd(e,t,n,r,i){let a=1-e;return a*a*a*t+3*a*a*e*n+3*a*e*e*r+e*e*e*i}function Cd(e,t,n,r,i){let a=1-e;return 3*a*a*(n-t)+6*a*e*(r-n)+3*e*e*(i-r)}function wd(e,t,n,r,i){let a=(e-t)/(i-t);for(let o=0;o<8;o++){let o=Sd(a,t,n,r,i)-e;if(Math.abs(o)<1e-10)break;let s=Cd(a,t,n,r,i);if(Math.abs(s)<1e-10)break;a=Math.max(0,Math.min(1,a-o/s))}return a}var Td=class{constructor(e,t,n,r){if(e===void 0)throw Error(`THREE.KeyframeTrack: track name is undefined`);if(t===void 0||t.length===0)throw Error(`THREE.KeyframeTrack: no keyframes in track named `+e);this.name=e,this.times=hd(t,this.TimeBufferType),this.values=hd(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:hd(e.times,Array),values:hd(e.values,Array)};let t=e.getInterpolation();t!==e.DefaultInterpolation&&(n.interpolation=t),gd(e.settings)&&(n.settings={inTangents:hd(e.settings.inTangents,Array),outTangents:hd(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new bd(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new yd(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new vd(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new xd(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case ts:t=this.InterpolantFactoryMethodDiscrete;break;case ns:t=this.InterpolantFactoryMethodLinear;break;case rs:t=this.InterpolantFactoryMethodSmooth;break;case is:t=this.InterpolantFactoryMethodBezier}if(t===void 0){let t=`unsupported interpolation for `+this.ValueTypeName+` keyframe track named `+this.name;if(this.createInterpolant===void 0){if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(t)}return q(`KeyframeTrack:`,t),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ts;case this.InterpolantFactoryMethodLinear:return ns;case this.InterpolantFactoryMethodSmooth:return rs;case this.InterpolantFactoryMethodBezier:return is}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e;gd(this.settings)&&(Ed(this.settings.inTangents,e),Ed(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e;gd(this.settings)&&(Dd(this.settings.inTangents,e),Dd(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,r=n.length,i=0,a=r-1;for(;i!==r&&n[i]<e;)++i;for(;a!==-1&&n[a]>t;)--a;if(++a,i!==0||a!==r){i>=a&&(a=Math.max(a,1),i=a-1);let e=this.getValueSize();this.times=n.slice(i,a),this.values=this.values.slice(i*e,a*e)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(J(`KeyframeTrack: Invalid value size in track.`,this),e=!1);let n=this.times,r=this.values,i=n.length;i===0&&(J(`KeyframeTrack: Track is empty.`,this),e=!1);let a=null;for(let t=0;t!==i;t++){let r=n[t];if(typeof r==`number`&&isNaN(r)){J(`KeyframeTrack: Time is not a valid number.`,this,t,r),e=!1;break}if(a!==null&&a>r){J(`KeyframeTrack: Out of order keys.`,this,t,r,a),e=!1;break}a=r}if(r!==void 0&&vs(r))for(let t=0,n=r.length;t!==n;++t){let n=r[t];if(isNaN(n)){J(`KeyframeTrack: Value is not a valid number.`,this,t,n),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===rs,i=e.length-1,a=1;for(let o=1;o<i;++o){let i=!1,s=e[o];if(s!==e[o+1]&&(o!==1||s!==e[0])){if(r)i=!0;else{let e=o*n,r=e-n,a=e+n;for(let o=0;o!==n;++o){let n=t[e+o];if(n!==t[r+o]||n!==t[a+o]){i=!0;break}}}}if(i){if(o!==a){e[a]=e[o];let r=o*n,i=a*n;for(let e=0;e!==n;++e)t[i+e]=t[r+e]}++a}}if(i>0){e[a]=e[i];for(let e=i*n,r=a*n,o=0;o!==n;++o)t[r+o]=t[e+o];++a}return a===e.length?(this.times=e,this.values=t):(this.times=e.slice(0,a),this.values=t.slice(0,a*n)),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,r=new n(this.name,e,t);return r.createInterpolant=this.createInterpolant,gd(this.settings)&&(r.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),r}};function Ed(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]+=t}function Dd(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]*=t}Td.prototype.ValueTypeName=``,Td.prototype.TimeBufferType=Float32Array,Td.prototype.ValueBufferType=Float32Array,Td.prototype.DefaultInterpolation=ns;var Od=class extends Td{constructor(e,t,n){super(e,t,n)}};Od.prototype.ValueTypeName=`bool`,Od.prototype.ValueBufferType=Array,Od.prototype.DefaultInterpolation=ts,Od.prototype.InterpolantFactoryMethodLinear=void 0,Od.prototype.InterpolantFactoryMethodSmooth=void 0;var kd=class extends Td{constructor(e,t,n,r){super(e,t,n,r)}};kd.prototype.ValueTypeName=`color`;var Ad=class extends Td{constructor(e,t,n,r){super(e,t,n,r)}};Ad.prototype.ValueTypeName=`number`;var jd=class extends _d{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=(n-t)/(r-t),c=e*o;for(let e=c+o;c!==e;c+=4)nc.slerpFlat(i,0,a,c-o,a,c,s);return i}},Md=class extends Td{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new jd(this.times,this.values,this.getValueSize(),e)}};Md.prototype.ValueTypeName=`quaternion`,Md.prototype.InterpolantFactoryMethodSmooth=void 0;var Nd=class extends Td{constructor(e,t,n){super(e,t,n)}};Nd.prototype.ValueTypeName=`string`,Nd.prototype.ValueBufferType=Array,Nd.prototype.DefaultInterpolation=ts,Nd.prototype.InterpolantFactoryMethodLinear=void 0,Nd.prototype.InterpolantFactoryMethodSmooth=void 0;var Pd=class extends Td{constructor(e,t,n,r){super(e,t,n,r)}};Pd.prototype.ValueTypeName=`vector`;var Fd={enabled:!1,files:{},add:function(e,t){this.enabled!==!1&&(Id(e)||(this.files[e]=t))},get:function(e){if(this.enabled!==!1&&!Id(e))return this.files[e]},remove:function(e){delete this.files[e]},clear:function(){this.files={}}};function Id(e){try{let t=e.slice(e.indexOf(`:`)+1);return new URL(t).protocol===`blob:`}catch{return!1}}var Ld=new class{constructor(e,t,n){let r=this,i=!1,a=0,o=0,s,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(e){o++,i===!1&&r.onStart!==void 0&&r.onStart(e,a,o),i=!0},this.itemEnd=function(e){a++,r.onProgress!==void 0&&r.onProgress(e,a,o),a===o&&(i=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(e){r.onError!==void 0&&r.onError(e)},this.resolveURL=function(e){return e=e.normalize(`NFC`),s?s(e):e},this.setURLModifier=function(e){return s=e,this},this.addHandler=function(e,t){return c.push(e,t),this},this.removeHandler=function(e){let t=c.indexOf(e);return t!==-1&&c.splice(t,2),this},this.getHandler=function(e){for(let t=0,n=c.length;t<n;t+=2){let n=c[t],r=c[t+1];if(n.global&&(n.lastIndex=0),n.test(e))return r}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||=new AbortController,this._abortController}},Rd=class{constructor(e){this.manager=e===void 0?Ld:e,this.crossOrigin=`anonymous`,this.withCredentials=!1,this.path=``,this.resourcePath=``,this.requestHeader={},this.priority=`auto`,this.cache=`default`,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(r,i){n.load(e,r,t,i)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Rd.DEFAULT_MATERIAL_NAME=`__DEFAULT`;var zd=new WeakMap,Bd=class extends Rd{constructor(e){super(e)}load(e,t,n,r){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let i=this,a=Fd.get(`image:${e}`);if(a!==void 0){if(a.complete===!0)i.manager.itemStart(e),setTimeout(function(){t&&t(a),i.manager.itemEnd(e)},0);else{let e=zd.get(a);e===void 0&&(e=[],zd.set(a,e)),e.push({onLoad:t,onError:r})}return a}let o=ys(`img`);function s(){l(),t&&t(this);let n=zd.get(this)||[];for(let e=0;e<n.length;e++){let t=n[e];t.onLoad&&t.onLoad(this)}zd.delete(this),i.manager.itemEnd(e)}function c(t){l(),r&&r(t),Fd.remove(`image:${e}`);let n=zd.get(this)||[];for(let e=0;e<n.length;e++){let r=n[e];r.onError&&r.onError(t)}zd.delete(this),i.manager.itemError(e),i.manager.itemEnd(e)}function l(){o.removeEventListener(`load`,s,!1),o.removeEventListener(`error`,c,!1)}return o.addEventListener(`load`,s,!1),o.addEventListener(`error`,c,!1),e.slice(0,5)!==`data:`&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),Fd.add(`image:${e}`,o),i.manager.itemStart(e),o.fetchPriority=this.priority,o.src=e,o}},Vd=class extends Rd{constructor(e){super(e)}load(e,t,n,r){let i=new yc,a=new Bd(this.manager);return a.setPriority(this.priority),a.setCache(this.cache),a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(e,function(e){i.image=e,i.needsUpdate=!0,t!==void 0&&t(i)},n,r),i}},Hd=new X,Ud=new nc,Wd=new X,Gd=class extends Qc{constructor(){super(),this.isCamera=!0,this.type=`Camera`,this.matrixWorldInverse=new Tc,this.projectionMatrix=new Tc,this.projectionMatrixInverse=new Tc,this.coordinateSystem=gs,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(Hd,Ud,Wd),Wd.x===1&&Wd.y===1&&Wd.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Hd,Ud,Wd.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(Hd,Ud,Wd),Wd.x===1&&Wd.y===1&&Wd.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Hd,Ud,Wd.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},Kd=new X,qd=new tc,Jd=new tc,Yd=class extends Gd{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type=`PerspectiveCamera`,this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=js*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(As*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return js*2*Math.atan(Math.tan(As*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Kd.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Kd.x,Kd.y).multiplyScalar(-e/Kd.z),Kd.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Kd.x,Kd.y).multiplyScalar(-e/Kd.z)}getViewSize(e,t){return this.getViewBounds(e,qd,Jd),t.subVectors(Jd,qd)}setViewOffset(e,t,n,r,i,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(As*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,i=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let e=a.fullWidth,o=a.fullHeight;i+=a.offsetX*r/e,t-=a.offsetY*n/o,r*=a.width/e,n*=a.height/o}let o=this.filmOffset;o!==0&&(i+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(i,i+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},Xd=class extends Gd{constructor(e=-1,t=1,n=1,r=-1,i=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type=`OrthographicCamera`,this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=i,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,i,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,i=n-e,a=n+e,o=r+t,s=r-t;if(this.view!==null&&this.view.enabled){let e=(this.right-this.left)/this.view.fullWidth/this.zoom,t=(this.top-this.bottom)/this.view.fullHeight/this.zoom;i+=e*this.view.offsetX,a=i+e*this.view.width,o-=t*this.view.offsetY,s=o-t*this.view.height}this.projectionMatrix.makeOrthographic(i,a,o,s,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Zd=class extends nu{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type=`InstancedBufferGeometry`,this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}},Qd=-90,$d=1,ef=class extends Qc{constructor(e,t,n){super(),this.type=`CubeCamera`,this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new Yd(Qd,$d,e,t);r.layers=this.layers,this.add(r);let i=new Yd(Qd,$d,e,t);i.layers=this.layers,this.add(i);let a=new Yd(Qd,$d,e,t);a.layers=this.layers,this.add(a);let o=new Yd(Qd,$d,e,t);o.layers=this.layers,this.add(o);let s=new Yd(Qd,$d,e,t);s.layers=this.layers,this.add(s);let c=new Yd(Qd,$d,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,i,a,o,s]=t;for(let e of t)this.remove(e);if(e===2e3)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),i.up.set(0,0,-1),i.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),s.up.set(0,1,0),s.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),i.up.set(0,0,1),i.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),s.up.set(0,-1,0),s.lookAt(0,0,-1);else throw Error(`THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: `+e);for(let e of t)this.add(e),e.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[i,a,o,s,c,l]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let m=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let h=!1;h=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(n,0,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,i),e.setRenderTarget(n,1,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(n,4,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=m,e.setRenderTarget(n,5,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},tf=class extends Yd{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}},nf=`\\[\\]\\.:\\/`,rf=RegExp(`[\\[\\]\\.:\\/]`,`g`),af=`[^\\[\\]\\.:\\/]`,of=`[^`+nf.replace(`\\.`,``)+`]`,sf=`((?:WC+[\\/:])*)`.replace(`WC`,af),cf=`(WCOD+)?`.replace(`WCOD`,of),lf=`(?:\\.(WC+)(?:\\[(.+)\\])?)?`.replace(`WC`,af),uf=`\\.(WC+)(?:\\[(.+)\\])?`.replace(`WC`,af),df=RegExp(`^`+sf+cf+lf+uf+`$`),ff=[`material`,`materials`,`bones`,`map`],pf=class{constructor(e,t,n){let r=n||mf.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,i=n.length;r!==i;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},mf=class e{constructor(t,n,r){this.path=n,this.parsedPath=r||e.parseTrackName(n),this.node=e.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,n,r){return t&&t.isAnimationObjectGroup?new e.Composite(t,n,r):new e(t,n,r)}static sanitizeNodeName(e){return e.replace(/\s/g,`_`).replace(rf,``)}static parseTrackName(e){let t=df.exec(e);if(t===null)throw Error(`THREE.PropertyBinding: Cannot parse trackName: `+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(`.`);if(r!==void 0&&r!==-1){let e=n.nodeName.substring(r+1);ff.indexOf(e)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=e)}if(n.propertyName===null||n.propertyName.length===0)throw Error(`THREE.PropertyBinding: can not parse propertyName from trackName: `+e);return n}static findNode(e,t){if(t===void 0||t===``||t===`.`||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(e){for(let r=0;r<e.length;r++){let i=e[r];if(i.name===t||i.uuid===t)return i;let a=n(i.children);if(a)return a}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let t=this.node,n=this.parsedPath,r=n.objectName,i=n.propertyName,a=n.propertyIndex;if(t||(t=e.findNode(this.rootNode,n.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){q(`PropertyBinding: No target node found for track: `+this.path+`.`);return}if(r){let e=n.objectIndex;switch(r){case`materials`:if(!t.material){J(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.materials){J(`PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.`,this);return}t=t.material.materials;break;case`bones`:if(!t.skeleton){J(`PropertyBinding: Can not bind to bones as node does not have a skeleton.`,this);return}t=t.skeleton.bones;for(let n=0;n<t.length;n++)if(t[n].name===e){e=n;break}break;case`map`:if(`map`in t){t=t.map;break}if(!t.material){J(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.map){J(`PropertyBinding: Can not bind to material.map as node.material does not have a map.`,this);return}t=t.material.map;break;default:if(t[r]===void 0){J(`PropertyBinding: Can not bind to objectName of node undefined.`,this);return}t=t[r]}if(e!==void 0){if(t[e]===void 0){J(`PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.`,this,t);return}t=t[e]}}let o=t[i];if(o===void 0){let e=n.nodeName;J(`PropertyBinding: Trying to update property for track: `+e+`.`+i+` but it wasn't found.`,t);return}let s=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?s=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(s=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i===`morphTargetInfluences`){if(!t.geometry){J(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.`,this);return}if(!t.geometry.morphAttributes){J(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.`,this);return}t.morphTargetDictionary[a]!==void 0&&(a=t.morphTargetDictionary[a])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=a}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][s]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};mf.Composite=pf,mf.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},mf.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},mf.prototype.GetterByBindingType=[mf.prototype._getValue_direct,mf.prototype._getValue_array,mf.prototype._getValue_arrayElement,mf.prototype._getValue_toArray],mf.prototype.SetterByBindingTypeAndVersioning=[[mf.prototype._setValue_direct,mf.prototype._setValue_direct_setNeedsUpdate,mf.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[mf.prototype._setValue_array,mf.prototype._setValue_array_setNeedsUpdate,mf.prototype._setValue_array_setMatrixWorldNeedsUpdate],[mf.prototype._setValue_arrayElement,mf.prototype._setValue_arrayElement_setNeedsUpdate,mf.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[mf.prototype._setValue_fromArray,mf.prototype._setValue_fromArray_setNeedsUpdate,mf.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var hf=class extends ru{constructor(e,t,n=1){super(e,t),this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=n}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}clone(e){let t=super.clone(e);return t.meshPerAttribute=this.meshPerAttribute,t}toJSON(e){let t=super.toJSON(e);return t.isInstancedInterleavedBuffer=!0,t.meshPerAttribute=this.meshPerAttribute,t}},gf=new Tc,_f=class{constructor(e,t,n=0,r=1/0){this.ray=new _u(e,t),this.near=n,this.far=r,this.camera=null,this.layers=new Ic,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):J(`Raycaster: Unsupported camera type: `+t.type)}setFromXRController(e){return gf.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(gf),this}intersectObject(e,t=!0,n=[]){return yf(e,this,n,t),n.sort(vf),n}intersectObjects(e,t=!0,n=[]){for(let r=0,i=e.length;r<i;r++)yf(e[r],this,n,t);return n.sort(vf),n}};function vf(e,t){return e.distance-t.distance}function yf(e,t,n,r){let i=!0;if(e.layers.test(t.layers)&&e.raycast(t,n)===!1&&(i=!1),i===!0&&r===!0){let r=e.children;for(let e=0,i=r.length;e<i;e++)yf(r[e],t,n,!0)}}(class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,r){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,r){let i=this.elements;return i[0]=e,i[2]=t,i[1]=n,i[3]=r,this}});var bf=new X,xf=new X,Sf=new X,Cf=new X,wf=new X,Tf=new X,Ef=new X,Df=class{constructor(e=new X,t=new X){this.start=e,this.end=t}set(e,t){return this.start.copy(e),this.end.copy(t),this}copy(e){return this.start.copy(e.start),this.end.copy(e.end),this}getCenter(e){return e.addVectors(this.start,this.end).multiplyScalar(.5)}delta(e){return e.subVectors(this.end,this.start)}distanceSq(){return this.start.distanceToSquared(this.end)}distance(){return this.start.distanceTo(this.end)}at(e,t){return this.delta(t).multiplyScalar(e).add(this.start)}closestPointToPointParameter(e,t){bf.subVectors(e,this.start),xf.subVectors(this.end,this.start);let n=xf.dot(xf);if(n===0)return 0;let r=xf.dot(bf)/n;return t&&(r=Y(r,0,1)),r}closestPointToPoint(e,t,n){let r=this.closestPointToPointParameter(e,t);return this.delta(n).multiplyScalar(r).add(this.start)}distanceSqToLine3(e,t=Tf,n=Ef){let r=1e-8*1e-8,i,a,o=this.start,s=e.start,c=this.end,l=e.end;Sf.subVectors(c,o),Cf.subVectors(l,s),wf.subVectors(o,s);let u=Sf.dot(Sf),d=Cf.dot(Cf),f=Cf.dot(wf);if(u<=r&&d<=r)return t.copy(o),n.copy(s),t.distanceToSquared(n);if(u<=r)i=0,a=f/d,a=Y(a,0,1);else{let e=Sf.dot(wf);if(d<=r)a=0,i=Y(-e/u,0,1);else{let t=Sf.dot(Cf),n=u*d-t*t;i=n===0?0:Y((t*f-e*d)/n,0,1),a=(t*i+f)/d,a<0?(a=0,i=Y(-e/u,0,1)):a>1&&(a=1,i=Y((t-e)/u,0,1))}}return t.copy(o).addScaledVector(Sf,i),n.copy(s).addScaledVector(Cf,a),t.distanceToSquared(n)}applyMatrix4(e){return this.start.applyMatrix4(e),this.end.applyMatrix4(e),this}equals(e){return e.start.equals(this.start)&&e.end.equals(this.end)}clone(){return new this.constructor().copy(this)}};function Of(e,t,n,r){let i=kf(r);switch(n){case co:return e*t;case mo:return e*t/i.components*i.byteLength;case ho:return e*t/i.components*i.byteLength;case go:return e*t*2/i.components*i.byteLength;case _o:return e*t*2/i.components*i.byteLength;case lo:return e*t*3/i.components*i.byteLength;case uo:return e*t*4/i.components*i.byteLength;case vo:return e*t*4/i.components*i.byteLength;case yo:case bo:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case xo:case So:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case wo:case Eo:return Math.max(e,16)*Math.max(t,8)/4;case Co:case To:return Math.max(e,8)*Math.max(t,8)/2;case Do:case Oo:case Ao:case jo:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case ko:case Mo:case No:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case Po:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case Fo:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case Io:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case Lo:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case Ro:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case zo:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case Bo:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case Vo:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case Ho:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case Uo:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case Wo:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case Go:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case Ko:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case qo:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case Jo:case Yo:case Xo:return Math.ceil(e/4)*Math.ceil(t/4)*16;case Zo:case Qo:return Math.ceil(e/4)*Math.ceil(t/4)*8;case $o:case es:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function kf(e){switch(e){case Ya:case Xa:return{byteLength:1,components:1};case Qa:case Za:case no:return{byteLength:2,components:1};case ro:case io:return{byteLength:2,components:4};case eo:case $a:case to:return{byteLength:4,components:1};case oo:case so:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`register`,{detail:{revision:`187`}})),typeof window<`u`&&(window.__THREE__?q(`WARNING: Multiple instances of Three.js being imported.`):window.__THREE__=`187`);function Af(){let e=null,t=!1,n=null,r=null;function i(t,a){r=e.requestAnimationFrame(i),n(t,a)}return{start:function(){t!==!0&&n!==null&&e!==null&&(r=e.requestAnimationFrame(i),t=!0)},stop:function(){e!==null&&e.cancelAnimationFrame(r),t=!1},setAnimationLoop:function(e){n=e},setContext:function(t){e=t}}}function jf(e){let t=new WeakMap;function n(t,n){let r=t.array,i=t.usage,a=r.byteLength,o=e.createBuffer();e.bindBuffer(n,o),e.bufferData(n,r,i),t.onUploadCallback();let s;if(r instanceof Float32Array)s=e.FLOAT;else if(typeof Float16Array<`u`&&r instanceof Float16Array)s=e.HALF_FLOAT;else if(r instanceof Uint16Array)s=t.isFloat16BufferAttribute?e.HALF_FLOAT:e.UNSIGNED_SHORT;else if(r instanceof Int16Array)s=e.SHORT;else if(r instanceof Uint32Array)s=e.UNSIGNED_INT;else if(r instanceof Int32Array)s=e.INT;else if(r instanceof Int8Array)s=e.BYTE;else if(r instanceof Uint8Array)s=e.UNSIGNED_BYTE;else if(r instanceof Uint8ClampedArray)s=e.UNSIGNED_BYTE;else throw Error(`THREE.WebGLAttributes: Unsupported buffer data format: `+r);return{buffer:o,type:s,bytesPerElement:r.BYTES_PER_ELEMENT,version:t.version,size:a}}function r(t,n,r){let i=n.array,a=n.updateRanges;if(e.bindBuffer(r,t),a.length===0)e.bufferSubData(r,0,i);else{a.sort((e,t)=>e.start-t.start);let t=0;for(let e=1;e<a.length;e++){let n=a[t],r=a[e];r.start<=n.start+n.count+1?n.count=Math.max(n.count,r.start+r.count-n.start):(++t,a[t]=r)}a.length=t+1;for(let t=0,n=a.length;t<n;t++){let n=a[t];e.bufferSubData(r,n.start*i.BYTES_PER_ELEMENT,i,n.start,n.count)}n.clearUpdateRanges()}n.onUploadCallback()}function i(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)}function a(n){n.isInterleavedBufferAttribute&&(n=n.data);let r=t.get(n);r&&(e.deleteBuffer(r.buffer),t.delete(n))}function o(e,i){if(e.isInterleavedBufferAttribute&&(e=e.data),e.isGLBufferAttribute){let n=t.get(e);(!n||n.version<e.version)&&t.set(e,{buffer:e.buffer,type:e.type,bytesPerElement:e.elementSize,version:e.version});return}let a=t.get(e);if(a===void 0)t.set(e,n(e,i));else if(a.version<e.version){if(a.size!==e.array.byteLength)throw Error(`THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.`);r(a.buffer,e,i),a.version=e.version}}return{get:i,remove:a,update:o}}var Q={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},$={common:{diffuse:{value:new ol(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Z},alphaMap:{value:null},alphaMapTransform:{value:new Z},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Z}},envmap:{envMap:{value:null},envMapRotation:{value:new Z},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Z}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Z}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Z},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Z},normalScale:{value:new tc(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Z},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Z}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Z}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Z}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new ol(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new ol(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Z},alphaTest:{value:0},uvTransform:{value:new Z}},sprite:{diffuse:{value:new ol(16777215)},opacity:{value:1},center:{value:new tc(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Z},alphaMap:{value:null},alphaMapTransform:{value:new Z},alphaTest:{value:0}}},Mf={basic:{uniforms:id([$.common,$.specularmap,$.envmap,$.aomap,$.lightmap,$.fog]),vertexShader:Q.meshbasic_vert,fragmentShader:Q.meshbasic_frag},lambert:{uniforms:id([$.common,$.specularmap,$.envmap,$.aomap,$.lightmap,$.emissivemap,$.bumpmap,$.normalmap,$.displacementmap,$.fog,$.lights,{emissive:{value:new ol(0)},envMapIntensity:{value:1}}]),vertexShader:Q.meshlambert_vert,fragmentShader:Q.meshlambert_frag},phong:{uniforms:id([$.common,$.specularmap,$.envmap,$.aomap,$.lightmap,$.emissivemap,$.bumpmap,$.normalmap,$.displacementmap,$.fog,$.lights,{emissive:{value:new ol(0)},specular:{value:new ol(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Q.meshphong_vert,fragmentShader:Q.meshphong_frag},standard:{uniforms:id([$.common,$.envmap,$.aomap,$.lightmap,$.emissivemap,$.bumpmap,$.normalmap,$.displacementmap,$.roughnessmap,$.metalnessmap,$.fog,$.lights,{emissive:{value:new ol(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Q.meshphysical_vert,fragmentShader:Q.meshphysical_frag},toon:{uniforms:id([$.common,$.aomap,$.lightmap,$.emissivemap,$.bumpmap,$.normalmap,$.displacementmap,$.gradientmap,$.fog,$.lights,{emissive:{value:new ol(0)}}]),vertexShader:Q.meshtoon_vert,fragmentShader:Q.meshtoon_frag},matcap:{uniforms:id([$.common,$.bumpmap,$.normalmap,$.displacementmap,$.fog,{matcap:{value:null}}]),vertexShader:Q.meshmatcap_vert,fragmentShader:Q.meshmatcap_frag},points:{uniforms:id([$.points,$.fog]),vertexShader:Q.points_vert,fragmentShader:Q.points_frag},dashed:{uniforms:id([$.common,$.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Q.linedashed_vert,fragmentShader:Q.linedashed_frag},depth:{uniforms:id([$.common,$.displacementmap]),vertexShader:Q.depth_vert,fragmentShader:Q.depth_frag},normal:{uniforms:id([$.common,$.bumpmap,$.normalmap,$.displacementmap,{opacity:{value:1}}]),vertexShader:Q.meshnormal_vert,fragmentShader:Q.meshnormal_frag},sprite:{uniforms:id([$.sprite,$.fog]),vertexShader:Q.sprite_vert,fragmentShader:Q.sprite_frag},background:{uniforms:{uvTransform:{value:new Z},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Q.background_vert,fragmentShader:Q.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Z}},vertexShader:Q.backgroundCube_vert,fragmentShader:Q.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Q.cube_vert,fragmentShader:Q.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Q.equirect_vert,fragmentShader:Q.equirect_frag},distance:{uniforms:id([$.common,$.displacementmap,{referencePosition:{value:new X},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Q.distance_vert,fragmentShader:Q.distance_frag},shadow:{uniforms:id([$.lights,$.fog,{color:{value:new ol(0)},opacity:{value:1}}]),vertexShader:Q.shadow_vert,fragmentShader:Q.shadow_frag}};Mf.physical={uniforms:id([Mf.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Z},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Z},clearcoatNormalScale:{value:new tc(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Z},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Z},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Z},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Z},sheen:{value:0},sheenColor:{value:new ol(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Z},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Z},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Z},transmissionSamplerSize:{value:new tc},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Z},attenuationDistance:{value:0},attenuationColor:{value:new ol(0)},specularColor:{value:new ol(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Z},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Z},anisotropyVector:{value:new tc},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Z}}]),vertexShader:Q.meshphysical_vert,fragmentShader:Q.meshphysical_frag};var Nf={r:0,b:0,g:0},Pf=new Tc,Ff=new Z;Ff.set(-1,0,0,0,1,0,0,0,1);function If(e,t,n,r,i,a){let o=new ol(0),s=i===!0?0:1,c,l,u=null,d=0,f=null;function p(e){let n=e.isScene===!0?e.background:null;if(n&&n.isTexture){let r=e.backgroundBlurriness>0;n=t.get(n,r)}return n}function m(t){let r=!1,i=p(t);i===null?g(o,s):i&&i.isColor&&(g(i,1),r=!0);let c=e.xr.getEnvironmentBlendMode();c===`additive`?n.buffers.color.setClear(0,0,0,1,a):c===`alpha-blend`&&n.buffers.color.setClear(0,0,0,0,a),(e.autoClear||r)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil))}function h(t,n){let i=p(n);i&&i.isCubeTexture?(l===void 0&&(l=new Au(new Qu(1,1,1),new dd({name:`BackgroundCubeMaterial`,uniforms:rd(Mf.backgroundCube.uniforms),vertexShader:Mf.backgroundCube.vertexShader,fragmentShader:Mf.backgroundCube.fragmentShader,side:1,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute(`normal`),l.geometry.deleteAttribute(`uv`),l.onBeforeRender=function(e,t,n){this.matrixWorld.copyPosition(n.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(l)),l.material.uniforms.envMap.value=i,l.material.uniforms.backgroundBlurriness.value=n.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(Pf.makeRotationFromEuler(n.backgroundRotation)).transpose(),i.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(Ff),l.material.toneMapped=lc.getTransfer(i.colorSpace)!==fs,(u!==i||d!==i.version||f!==e.toneMapping)&&(l.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),l.layers.enableAll(),t.unshift(l,l.geometry,l.material,0,0,null)):i&&i.isTexture&&(c===void 0&&(c=new Au(new $u(2,2),new dd({name:`BackgroundMaterial`,uniforms:rd(Mf.background.uniforms),vertexShader:Mf.background.vertexShader,fragmentShader:Mf.background.fragmentShader,side:0,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute(`normal`),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=i,c.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,c.material.toneMapped=lc.getTransfer(i.colorSpace)!==fs,i.matrixAutoUpdate===!0&&i.updateMatrix(),c.material.uniforms.uvTransform.value.copy(i.matrix),(u!==i||d!==i.version||f!==e.toneMapping)&&(c.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),c.layers.enableAll(),t.unshift(c,c.geometry,c.material,0,0,null))}function g(t,r){t.getRGB(Nf,sd(e)),n.buffers.color.setClear(Nf.r,Nf.g,Nf.b,r,a)}function _(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}return{getClearColor:function(){return o},setClearColor:function(e,t=1){o.set(e),s=t,g(o,s)},getClearAlpha:function(){return s},setClearAlpha:function(e){s=e,g(o,s)},render:m,addToRenderList:h,dispose:_}}function Lf(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),r={},i=f(null),a=i,o=!1;function s(n,r,i,s,c){let u=!1,f=d(n,s,i,r);a!==f&&(a=f,l(a.object)),u=p(n,s,i,c),u&&m(n,s,i,c),c!==null&&t.update(c,e.ELEMENT_ARRAY_BUFFER),(u||o)&&(o=!1,b(n,r,i,s),c!==null&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(c).buffer))}function c(){return e.createVertexArray()}function l(t){return e.bindVertexArray(t)}function u(t){return e.deleteVertexArray(t)}function d(e,t,n,i){let a=i.wireframe===!0,o=r[t.id];o===void 0&&(o={},r[t.id]=o);let s=e.isInstancedMesh===!0?e.id:0,l=o[s];l===void 0&&(l={},o[s]=l);let u=l[n.id];u===void 0&&(u={},l[n.id]=u);let d=u[a];return d===void 0&&(d=f(c()),u[a]=d),d}function f(e){let t=[],r=[],i=[];for(let e=0;e<n;e++)t[e]=0,r[e]=0,i[e]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:t,enabledAttributes:r,attributeDivisors:i,object:e,attributes:{},index:null}}function p(e,t,n,r){let i=a.attributes,o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=i[t],r=o[t];if(r===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(r=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(r=e.instanceColor)),n===void 0||n.attribute!==r||r&&n.data!==r.data)return!0;s++}return a.attributesNum!==s||a.index!==r}function m(e,t,n,r){let i={},o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=o[t];n===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(n=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(n=e.instanceColor));let r={};r.attribute=n,n&&n.data&&(r.data=n.data),i[t]=r,s++}a.attributes=i,a.attributesNum=s,a.index=r}function h(){let e=a.newAttributes;for(let t=0,n=e.length;t<n;t++)e[t]=0}function g(e){_(e,0)}function _(t,n){let r=a.newAttributes,i=a.enabledAttributes,o=a.attributeDivisors;r[t]=1,i[t]===0&&(e.enableVertexAttribArray(t),i[t]=1),o[t]!==n&&(e.vertexAttribDivisor(t,n),o[t]=n)}function v(){let t=a.newAttributes,n=a.enabledAttributes;for(let r=0,i=n.length;r<i;r++)n[r]!==t[r]&&(e.disableVertexAttribArray(r),n[r]=0)}function y(t,n,r,i,a,o,s){s===!0?e.vertexAttribIPointer(t,n,r,a,o):e.vertexAttribPointer(t,n,r,i,a,o)}function b(n,r,i,a){h();let o=a.attributes,s=i.getAttributes(),c=r.defaultAttributeValues;for(let r in s){let i=s[r];if(i.location>=0){let s=o[r];if(s===void 0&&(r===`instanceMatrix`&&n.instanceMatrix&&(s=n.instanceMatrix),r===`instanceColor`&&n.instanceColor&&(s=n.instanceColor)),s!==void 0){let r=s.normalized,o=s.itemSize,c=t.get(s);if(c===void 0)continue;let l=c.buffer,u=c.type,d=c.bytesPerElement,f=u===e.INT||u===e.UNSIGNED_INT||s.gpuType===1013;if(s.isInterleavedBufferAttribute){let t=s.data,c=t.isInterleavedBuffer===!0?t.stride:t.itemSize,p=s.offset;if(t.isInstancedInterleavedBuffer||t.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,t.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=t.meshPerAttribute*t.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,c*d,(p+o/i.locationSize*e)*d,f)}else{if(s.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,s.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=s.meshPerAttribute*s.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,o*d,o/i.locationSize*e*d,f)}}else if(c!==void 0){let t=c[r];if(t!==void 0)switch(t.length){case 2:e.vertexAttrib2fv(i.location,t);break;case 3:e.vertexAttrib3fv(i.location,t);break;case 4:e.vertexAttrib4fv(i.location,t);break;default:e.vertexAttrib1fv(i.location,t)}}}}v()}function x(){T();for(let e in r){let t=r[e];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e]}}function S(e){if(r[e.id]===void 0)return;let t=r[e.id];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e.id]}function C(e){for(let t in r){let n=r[t];for(let t in n){let r=n[t];if(r[e.id]===void 0)continue;let i=r[e.id];for(let e in i)u(i[e].object),delete i[e];delete r[e.id]}}}function w(e){for(let t in r){let n=r[t],i=e.isInstancedMesh===!0?e.id:0,a=n[i];if(a!==void 0){for(let e in a){let t=a[e];for(let e in t)u(t[e].object),delete t[e];delete a[e]}delete n[i],Object.keys(n).length===0&&delete r[t]}}}function T(){E(),o=!0,a!==i&&(a=i,l(a.object))}function E(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:s,reset:T,resetDefaultState:E,dispose:x,releaseStatesOfGeometry:S,releaseStatesOfObject:w,releaseStatesOfProgram:C,initAttributes:h,enableAttribute:g,disableUnusedAttributes:v}}function Rf(e,t,n){let r;function i(e){r=e}function a(t,i){e.drawArrays(r,t,i),n.update(i,r,1)}function o(t,i,a){a!==0&&(e.drawArraysInstanced(r,t,i,a),n.update(i,r,a))}function s(e,i,a){if(a===0)return;t.get(`WEBGL_multi_draw`).multiDrawArraysWEBGL(r,e,0,i,0,a);let o=0;for(let e=0;e<a;e++)o+=i[e];n.update(o,r,1)}this.setMode=i,this.render=a,this.renderInstances=o,this.renderMultiDraw=s}function zf(e,t,n,r){let i;function a(){if(i!==void 0)return i;if(t.has(`EXT_texture_filter_anisotropic`)===!0){let n=t.get(`EXT_texture_filter_anisotropic`);i=e.getParameter(n.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function o(t){return t===1023||r.convert(t)===e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT)}function s(n){let i=n===1016&&(t.has(`EXT_color_buffer_half_float`)||t.has(`EXT_color_buffer_float`));return!(n!==1009&&n!==1015&&!i&&r.convert(n)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))}function c(t){if(t===`highp`){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return`highp`;t=`mediump`}return t===`mediump`&&e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0?`mediump`:`lowp`}let l=n.precision===void 0?`highp`:n.precision,u=c(l);u!==l&&(q(`WebGLRenderer:`,l,`not supported, using`,u,`instead.`),l=u);let d=n.reversedDepthBuffer===!0&&t.has(`EXT_clip_control`),f=n.logarithmicDepthBuffer===!0&&d===!1;n.reversedDepthBuffer===!0&&d===!1&&q(`WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.`),n.logarithmicDepthBuffer===!0&&d===!0&&q(`WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.`);let p=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),m=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),h=e.getParameter(e.MAX_TEXTURE_SIZE),g=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),_=e.getParameter(e.MAX_VERTEX_ATTRIBS),v=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),y=e.getParameter(e.MAX_VARYING_VECTORS),b=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),x=e.getParameter(e.MAX_SAMPLES),S=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:a,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:s,precision:l,logarithmicDepthBuffer:f,reversedDepthBuffer:d,maxTextures:p,maxVertexTextures:m,maxTextureSize:h,maxCubemapSize:g,maxAttributes:_,maxVertexUniforms:v,maxVaryings:y,maxFragmentUniforms:b,maxSamples:x,samples:S}}function Bf(e){let t=this,n=null,r=0,i=!1,a=!1,o=new uu,s=new Z,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(e,t){let n=e.length!==0||t||r!==0||i;return i=t,r=e.length,n},this.beginShadows=function(){a=!0,u(null)},this.endShadows=function(){a=!1},this.setGlobalState=function(e,t){n=u(e,t,0)},this.setState=function(t,o,s){let d=t.clippingPlanes,f=t.clipIntersection,p=t.clipShadows,m=e.get(t);if(!i||d===null||d.length===0||a&&!p)a?u(null):l();else{let e=a?0:r,t=e*4,i=m.clippingState||null;c.value=i,i=u(d,o,t,s);for(let e=0;e!==t;++e)i[e]=n[e];m.clippingState=i,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=e}};function l(){c.value!==n&&(c.value=n,c.needsUpdate=r>0),t.numPlanes=r,t.numIntersection=0}function u(e,n,r,i){let a=e===null?0:e.length,l=null;if(a!==0){if(l=c.value,i!==!0||l===null){let t=r+a*4,i=n.matrixWorldInverse;s.getNormalMatrix(i),(l===null||l.length<t)&&(l=new Float32Array(t));for(let t=0,n=r;t!==a;++t,n+=4)o.copy(e[t]).applyMatrix4(i,s),o.normal.toArray(l,n),l[n+3]=o.constant}c.value=l,c.needsUpdate=!0}return t.numPlanes=a,t.numIntersection=0,l}}var Vf=class extends Sc{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new qu(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new Qu(5,5,5),i=new dd({name:`CubemapFromEquirect`,uniforms:rd(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});i.uniforms.tEquirect.value=t;let a=new Au(r,i),o=t.minFilter;return t.minFilter===1008&&(t.minFilter=Ka),new ef(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let i=e.getRenderTarget();for(let i=0;i<6;i++)e.setRenderTarget(this,i),e.clear(t,n,r);e.setRenderTarget(i)}},Hf=256,Uf=3,Wf=20,Gf=256,Kf=16,qf=3,Jf=new X,Yf=new ol,Xf=class e{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new ef(1,10,null),this._boxMesh=new Au(new Qu(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,r=100,i={}){let{size:a=256,position:o=Jf}=i,s=this._renderer;this._setSize(a);let c=this._allocateTarget(),l=this._getSourceTarget(!0);t>0&&(l.texture.mipmapsAutoUpdate=!1);let u=s.autoClear,d=s.autoClearColor,f=s.autoClearDepth,p=s.autoClearStencil,m=e.background;s.autoClear=!0,s.autoClearColor=!0,s.autoClearDepth=!0,s.autoClearStencil=!0,m===null&&(e.background=s.getClearColor(Yf));let h=new ef(n,r,l);return h.position.copy(o),h.update(s,e),s.autoClear=u,s.autoClearColor=d,s.autoClearDepth=f,s.autoClearStencil=p,e.background=m,t>0&&(l.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=rp(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=np(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(Hf,Ys(e))}_fromTexture(e,t){e.mapping===301||e.mapping===302?this._setSize(e.image.length===0?Hf:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=Zf(e,!1,!1),n=Math.log2(e)-Uf;for(let r=0;r<=n;r++)t.texture.mipmaps.push({width:e>>r,height:e>>r});return t.texture.name=`PMREM`,t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=Zf(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,n){let r=this._boxMesh,i=this._cubeCamera;r.material=n,i.renderTarget=e,i.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),i.update(this._renderer,r),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===301||e.mapping===302?(this._cubemapMaterial===null&&(this._cubemapMaterial=rp()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=np()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=$f(),this._integrationMaterial=ep());let n=this._cubeSize,r=t.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let a=this._integrationMaterial.uniforms;a.envMap.value=this._sourceTarget.texture,a.sourceLod.value=Math.log2(n/Kf);for(let o=0;o<=r;o++){let s=e.lodToRoughness(o,r);if(o>r-qf)a.roughness.value=s,this._renderCube(t,o,this._integrationMaterial);else{let e=s>0?Math.log2(n)+.5*Math.log2(6/(Gf*s**4))+.5:0;i.roughness.value=s,i.lodBias.value=e,this._renderCube(t,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=tp());let n=this._blurMaterial,r=n.uniforms,i=this._sourceTarget;r.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,r.envMap.value=i.texture,this._renderCube(e,0,n),r.envMap.value=e.texture,this._renderCube(i,0,n)}};function Zf(e,t,n){return new Vf(e,{minFilter:Ja,generateMipmaps:t,type:no,colorSpace:us,depthBuffer:n})}function Qf(e,t,n){return new dd({name:e,uniforms:t,vertexShader:Q.cube_vert,fragmentShader:n,side:1,blending:0,depthTest:!1,depthWrite:!1})}function $f(){return Qf(`PMREMGGXConvolution`,{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Gf}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function ep(){return Qf(`PMREMGGXIntegration`,{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Kf}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function tp(){return Qf(`PMREMSphericalGaussianBlur`,{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Wf}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function np(){return Qf(`PMREMEquirectangularToCubemap`,{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function rp(){return Qf(`PMREMCubemapToCubemap`,{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function ip(e){let t=new WeakMap,n=new WeakMap,r=null;function i(e,t=!1){return e==null?null:t?o(e):a(e)}function a(n){if(n&&n.isTexture){let r=n.mapping;if(r===303||r===304){if(t.has(n)){let e=t.get(n).texture;return s(e,n.mapping)}{let r=n.image;if(r&&r.height>0){let i=new Vf(r.height);return i.fromEquirectangularTexture(e,n),t.set(n,i),n.addEventListener(`dispose`,l),s(i.texture,n.mapping)}return null}}}return n}function o(t){if(t&&t.isTexture&&t.isPMREMTexture!==!0){let i=t.mapping,a=i===303||i===304,o=i===301||i===302;if(a||o){let i=n.get(t),s=i===void 0?0:i.texture.pmremVersion;if(t.isRenderTargetTexture&&t.pmremVersion!==s)return r===null&&(r=new Xf(e)),i=a?r.fromEquirectangular(t,i):r.fromCubemap(t,i),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),i.texture;if(i!==void 0)return i.texture;{let s=t.image;return a&&s&&s.height>0||o&&s&&c(s)?(r===null&&(r=new Xf(e)),i=a?r.fromEquirectangular(t):r.fromCubemap(t),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),t.addEventListener(`dispose`,u),i.texture):null}}}return t}function s(e,t){return t===303?e.mapping=301:t===304&&(e.mapping=302),e}function c(e){let t=0;for(let n=0;n<6;n++)e[n]!==void 0&&t++;return t===6}function l(e){let n=e.target;n.removeEventListener(`dispose`,l);let r=t.get(n);r!==void 0&&(t.delete(n),r.dispose())}function u(e){let t=e.target;t.removeEventListener(`dispose`,u);let r=n.get(t);r!==void 0&&(n.delete(t),r.dispose())}function d(){t=new WeakMap,n=new WeakMap,r!==null&&(r.dispose(),r=null)}return{get:i,dispose:d}}function ap(e){let t={};function n(n){if(t[n]!==void 0)return t[n];let r=e.getExtension(n);return t[n]=r,r}return{has:function(e){return n(e)!==null},init:function(){n(`EXT_color_buffer_float`),n(`WEBGL_clip_cull_distance`),n(`OES_texture_float_linear`),n(`EXT_color_buffer_half_float`),n(`WEBGL_multisampled_render_to_texture`),n(`WEBGL_render_shared_exponent`)},get:function(e){let t=n(e);return t===null&&ws(`WebGLRenderer: `+e+` extension not supported.`),t}}}function op(e,t,n,r){let i={},a=new WeakMap,o=new FinalizationRegistry(e=>delete i[e]);function s(e){c(e.target)}function c(e){e.index!==null&&t.remove(e.index);for(let n in e.attributes)t.remove(e.attributes[n]);e.removeEventListener(`dispose`,s),delete i[e.id],o.unregister(e);let c=a.get(e);c&&(t.remove(c),a.delete(e)),r.releaseStatesOfGeometry(e),e.isInstancedBufferGeometry===!0&&delete e._maxInstanceCount,n.memory.geometries--}function l(e,t){return i[t.id]===void 0&&(t.addEventListener(`dispose`,s),i[t.id]=new WeakRef(t),o.register(t,t.id,t),n.memory.geometries++),t}function u(n){let r=n.attributes;for(let n in r)t.update(r[n],e.ARRAY_BUFFER)}function d(e){let n=e.index,r=e.attributes.position,i=0;if(r===void 0)return;let o=n===null?r.array.length/3-1:n.array.length,s=new(r.count>=65535?Ul:Hl)(Math.ceil(o/3)*6,1),c=s.array;if(n!==null){let e=n.array;i=n.version;for(let t=0,n=0;t<o;t+=3){let r=e[t+0],i=e[t+1],a=e[t+2];c[n++]=r,c[n++]=i,c[n++]=i,c[n++]=a,c[n++]=a,c[n++]=r}}else{i=r.version;for(let e=0,t=0;e<o;e+=3){let n=e+0,r=e+1,i=e+2;c[t++]=n,c[t++]=r,c[t++]=r,c[t++]=i,c[t++]=i,c[t++]=n}}s.version=i;let l=a.get(e);l&&t.remove(l),a.set(e,s)}function f(e){let t=a.get(e);if(t){let n=e.index;n!==null&&t.version<n.version&&d(e)}else d(e);return a.get(e)}function p(){for(let e in i){let t=i[e].deref();t!==void 0&&c(t)}}return{get:l,update:u,getWireframeAttribute:f,dispose:p}}function sp(e,t,n){let r;function i(e){r=e}let a,o;function s(e){a=e.type,o=e.bytesPerElement}function c(t,i){e.drawElements(r,i,a,t*o),n.update(i,r,1)}function l(t,i,s){s!==0&&(e.drawElementsInstanced(r,i,a,t*o,s),n.update(i,r,s))}function u(e,i,o){if(o===0)return;t.get(`WEBGL_multi_draw`).multiDrawElementsWEBGL(r,i,0,a,e,0,o);let s=0;for(let e=0;e<o;e++)s+=i[e];n.update(s,r,1)}this.setMode=i,this.setIndex=s,this.render=c,this.renderInstances=l,this.renderMultiDraw=u}function cp(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function r(t,r,i){switch(n.calls++,r){case e.TRIANGLES:n.triangles+=t/3*i;break;case e.LINES:n.lines+=t/2*i;break;case e.LINE_STRIP:n.lines+=i*(t-1);break;case e.LINE_LOOP:n.lines+=i*t;break;case e.POINTS:n.points+=i*t;break;default:J(`WebGLInfo: Unknown draw mode:`,r)}}function i(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:t,render:n,programs:null,autoReset:!0,reset:i,update:r}}function lp(e,t,n){let r=new WeakMap,i=new bc;function a(a,o,s){let c=a.morphTargetInfluences,l=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=l===void 0?0:l.length,d=r.get(o);if(d===void 0||d.count!==u){d!==void 0&&d.texture.dispose();let e=o.morphAttributes.position!==void 0,n=o.morphAttributes.normal!==void 0,a=o.morphAttributes.color!==void 0,s=o.morphAttributes.position||[],c=o.morphAttributes.normal||[],l=o.morphAttributes.color||[],f=0;e===!0&&(f=1),n===!0&&(f=2),a===!0&&(f=3);let p=o.attributes.position.count*f,m=1;p>t.maxTextureSize&&(m=Math.ceil(p/t.maxTextureSize),p=t.maxTextureSize);let h=new Float32Array(p*m*4*u),g=new Cc(h,p,m,u);g.type=to,g.needsUpdate=!0;let _=f*4;for(let t=0;t<u;t++){let r=s[t],o=c[t],u=l[t],d=p*m*4*t;for(let t=0;t<r.count;t++){let s=t*_;e===!0&&(i.fromBufferAttribute(r,t),h[d+s+0]=i.x,h[d+s+1]=i.y,h[d+s+2]=i.z,h[d+s+3]=0),n===!0&&(i.fromBufferAttribute(o,t),h[d+s+4]=i.x,h[d+s+5]=i.y,h[d+s+6]=i.z,h[d+s+7]=0),a===!0&&(i.fromBufferAttribute(u,t),h[d+s+8]=i.x,h[d+s+9]=i.y,h[d+s+10]=i.z,h[d+s+11]=u.itemSize===4?i.w:1)}}d={count:u,texture:g,size:new tc(p,m)},r.set(o,d);function v(){g.dispose(),r.delete(o),o.removeEventListener(`dispose`,v)}o.addEventListener(`dispose`,v)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)s.getUniforms().setValue(e,`morphTexture`,a.morphTexture,n);else{let t=0;for(let e=0;e<c.length;e++)t+=c[e];let n=o.morphTargetsRelative?1:1-t;s.getUniforms().setValue(e,`morphTargetBaseInfluence`,n),s.getUniforms().setValue(e,`morphTargetInfluences`,c)}s.getUniforms().setValue(e,`morphTargetsTexture`,d.texture,n),s.getUniforms().setValue(e,`morphTargetsTextureSize`,d.size)}return{update:a}}function up(e,t,n,r,i){let a=new WeakMap;function o(r){let o=i.render.frame,s=r.geometry,l=t.get(r,s);if(a.get(l)!==o&&(t.update(l),a.set(l,o)),r.isInstancedMesh&&(r.hasEventListener(`dispose`,c)===!1&&r.addEventListener(`dispose`,c),a.get(r)!==o&&(n.update(r.instanceMatrix,e.ARRAY_BUFFER),r.instanceColor!==null&&n.update(r.instanceColor,e.ARRAY_BUFFER),a.set(r,o))),r.isSkinnedMesh){let e=r.skeleton;a.get(e)!==o&&(e.update(),a.set(e,o))}return l}function s(){a=new WeakMap}function c(e){let t=e.target;t.removeEventListener(`dispose`,c),r.releaseStatesOfObject(t),n.remove(t.instanceMatrix),t.instanceColor!==null&&n.remove(t.instanceColor)}return{update:o,dispose:s}}var dp={1:`LINEAR_TONE_MAPPING`,2:`REINHARD_TONE_MAPPING`,3:`CINEON_TONE_MAPPING`,4:`ACES_FILMIC_TONE_MAPPING`,6:`AGX_TONE_MAPPING`,7:`NEUTRAL_TONE_MAPPING`,5:`CUSTOM_TONE_MAPPING`};function fp(e,t,n,r,i,a){let o=new Sc(t,n,{type:e,depthBuffer:i,stencilBuffer:a,samples:r?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),s=null,c=null,l=null,u=new nu;u.setAttribute(`position`,new Wl([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute(`uv`,new Wl([0,2,0,0,2,0],2));let d=new fd({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new Au(u,d),p=new Xd(-1,1,1,-1,0,1),m=null,h=null,g=!1,_,v=null,y=[],b=!1;this.setSize=function(e,t){o.setSize(e,t),s!==null&&s.setSize(e,t),c!==null&&c.setSize(e,t);for(let n=0;n<y.length;n++){let r=y[n];r.setSize&&r.setSize(e,t)}},this.setEffects=function(e){y=e,b=y.length>0&&y[0].isRenderPass===!0;let t=o.width,n=o.height;y.length>0&&s===null&&(s=new Sc(t,n,{type:no,depthBuffer:!1,stencilBuffer:!1}),c=new Sc(t,n,{type:no,depthBuffer:!1,stencilBuffer:!1}));let r=i===!0&&y.some(e=>e.needsDepthTexture===!0);r!==(o.depthTexture!==null)&&(r===!0&&l===null&&(l=new Yu(t,n),a===!0&&(l.format=po,l.type=ao)),o.dispose(),o.depthTexture=r?l:null,o.resolveDepthBuffer=r,o.storeMultisampledDepthBuffer=r);for(let e=0;e<y.length;e++){let i=y[e];i.setSize&&i.setSize(t,n),r&&i.needsDepthTexture===!0&&i.setDepthTexture&&i.setDepthTexture(l)}},this.begin=function(e,t){if(g||e.toneMapping===0&&y.length===0)return!1;if(v=t,t!==null){let e=t.width,n=t.height;(o.width!==e||o.height!==n)&&this.setSize(e,n)}return b===!1&&e.setRenderTarget(o),_=e.toneMapping,e.toneMapping=0,!0},this.hasRenderPass=function(){return b},this.end=function(e,t){e.toneMapping=_,g=!0;let n=o,r=s;for(let i=0;i<y.length;i++){let a=y[i];a.enabled!==!1&&(a.render(e,r,n,t),a.needsSwap!==!1&&(n=r,r=r===s?c:s))}if(m!==e.outputColorSpace||h!==e.toneMapping){m=e.outputColorSpace,h=e.toneMapping,d.defines={},lc.getTransfer(m)===`srgb`&&(d.defines.SRGB_TRANSFER=``);let t=dp[h];t&&(d.defines[t]=``),d.needsUpdate=!0}d.uniforms.tDiffuse.value=n.texture,e.setRenderTarget(v),e.render(f,p),v=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){o.dispose(),s!==null&&s.dispose(),c!==null&&c.dispose(),u.dispose(),d.dispose()}}var pp=new yc,mp=new Yu(1,1),hp=new Xu(1),gp=new Cc,_p=new wc,vp=new qu,yp=[],bp=[],xp=new Float32Array(16),Sp=new Float32Array(9),Cp=new Float32Array(4);function wp(e,t,n){let r=e[0];if(r<=0||r>0)return e;let i=t*n,a=yp[i];if(a===void 0&&(a=new Float32Array(i),yp[i]=a),t!==0){r.toArray(a,0);for(let r=1,i=0;r!==t;++r)i+=n,e[r].toArray(a,i)}return a}function Tp(e,t){if(e.length!==t.length)return!1;for(let n=0,r=e.length;n<r;n++)if(e[n]!==t[n])return!1;return!0}function Ep(e,t){for(let n=0,r=t.length;n<r;n++)e[n]=t[n]}function Dp(e,t){let n=bp[t];n===void 0&&(n=new Int32Array(t),bp[t]=n);for(let r=0;r!==t;++r)n[r]=e.allocateTextureUnit();return n}function Op(e,t){let n=this.cache;n[0]!==t&&(e.uniform1f(this.addr,t),n[0]=t)}function kp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Tp(n,t))return;e.uniform2fv(this.addr,t),Ep(n,t)}}function Ap(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(Tp(n,t))return;e.uniform3fv(this.addr,t),Ep(n,t)}}function jp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Tp(n,t))return;e.uniform4fv(this.addr,t),Ep(n,t)}}function Mp(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Tp(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),Ep(n,t)}else{if(Tp(n,r))return;Cp.set(r),e.uniformMatrix2fv(this.addr,!1,Cp),Ep(n,r)}}function Np(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Tp(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),Ep(n,t)}else{if(Tp(n,r))return;Sp.set(r),e.uniformMatrix3fv(this.addr,!1,Sp),Ep(n,r)}}function Pp(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Tp(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),Ep(n,t)}else{if(Tp(n,r))return;xp.set(r),e.uniformMatrix4fv(this.addr,!1,xp),Ep(n,r)}}function Fp(e,t){let n=this.cache;n[0]!==t&&(e.uniform1i(this.addr,t),n[0]=t)}function Ip(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Tp(n,t))return;e.uniform2iv(this.addr,t),Ep(n,t)}}function Lp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Tp(n,t))return;e.uniform3iv(this.addr,t),Ep(n,t)}}function Rp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Tp(n,t))return;e.uniform4iv(this.addr,t),Ep(n,t)}}function zp(e,t){let n=this.cache;n[0]!==t&&(e.uniform1ui(this.addr,t),n[0]=t)}function Bp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Tp(n,t))return;e.uniform2uiv(this.addr,t),Ep(n,t)}}function Vp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Tp(n,t))return;e.uniform3uiv(this.addr,t),Ep(n,t)}}function Hp(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Tp(n,t))return;e.uniform4uiv(this.addr,t),Ep(n,t)}}function Up(e){return e.version===0&&(e.compareFunction=519,e.needsUpdate=!0),e}function Wp(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;a=this.type===e.SAMPLER_2D_SHADOW?Up(mp):pp,n.setTexture2D(t||a,i)}function Gp(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture3D(t||_p,i)}function Kp(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;a=this.type===e.SAMPLER_CUBE_SHADOW?Up(hp):vp,n.setTextureCube(t||a,i)}function qp(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture2DArray(t||gp,i)}function Jp(e){switch(e){case 5126:return Op;case 35664:return kp;case 35665:return Ap;case 35666:return jp;case 35674:return Mp;case 35675:return Np;case 35676:return Pp;case 5124:case 35670:return Fp;case 35667:case 35671:return Ip;case 35668:case 35672:return Lp;case 35669:case 35673:return Rp;case 5125:return zp;case 36294:return Bp;case 36295:return Vp;case 36296:return Hp;case 35678:case 36198:case 36298:case 36306:case 35682:return Wp;case 35679:case 36299:case 36307:return Gp;case 35680:case 36300:case 36308:case 36293:return Kp;case 36289:case 36303:case 36311:case 36292:return qp}}function Yp(e,t){e.uniform1fv(this.addr,t)}function Xp(e,t){let n=wp(t,this.size,2);e.uniform2fv(this.addr,n)}function Zp(e,t){let n=wp(t,this.size,3);e.uniform3fv(this.addr,n)}function Qp(e,t){let n=wp(t,this.size,4);e.uniform4fv(this.addr,n)}function $p(e,t){let n=wp(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function em(e,t){let n=wp(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function tm(e,t){let n=wp(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function nm(e,t){e.uniform1iv(this.addr,t)}function rm(e,t){e.uniform2iv(this.addr,t)}function im(e,t){e.uniform3iv(this.addr,t)}function am(e,t){e.uniform4iv(this.addr,t)}function om(e,t){e.uniform1uiv(this.addr,t)}function sm(e,t){e.uniform2uiv(this.addr,t)}function cm(e,t){e.uniform3uiv(this.addr,t)}function lm(e,t){e.uniform4uiv(this.addr,t)}function um(e,t,n){let r=this.cache,i=t.length,a=Dp(n,i);Tp(r,a)||(e.uniform1iv(this.addr,a),Ep(r,a));let o;o=this.type===e.SAMPLER_2D_SHADOW?Up(mp):pp;for(let e=0;e!==i;++e)n.setTexture2D(t[e]||o,a[e])}function dm(e,t,n){let r=this.cache,i=t.length,a=Dp(n,i);Tp(r,a)||(e.uniform1iv(this.addr,a),Ep(r,a));for(let e=0;e!==i;++e)n.setTexture3D(t[e]||_p,a[e])}function fm(e,t,n){let r=this.cache,i=t.length,a=Dp(n,i);Tp(r,a)||(e.uniform1iv(this.addr,a),Ep(r,a));let o;o=this.type===e.SAMPLER_CUBE_SHADOW?Up(hp):vp;for(let e=0;e!==i;++e)n.setTextureCube(t[e]||o,a[e])}function pm(e,t,n){let r=this.cache,i=t.length,a=Dp(n,i);Tp(r,a)||(e.uniform1iv(this.addr,a),Ep(r,a));for(let e=0;e!==i;++e)n.setTexture2DArray(t[e]||gp,a[e])}function mm(e){switch(e){case 5126:return Yp;case 35664:return Xp;case 35665:return Zp;case 35666:return Qp;case 35674:return $p;case 35675:return em;case 35676:return tm;case 5124:case 35670:return nm;case 35667:case 35671:return rm;case 35668:case 35672:return im;case 35669:case 35673:return am;case 5125:return om;case 36294:return sm;case 36295:return cm;case 36296:return lm;case 35678:case 36198:case 36298:case 36306:case 35682:return um;case 35679:case 36299:case 36307:return dm;case 35680:case 36300:case 36308:case 36293:return fm;case 36289:case 36303:case 36311:case 36292:return pm}}var hm=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Jp(t.type)}},gm=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=mm(t.type)}},_m=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let i=0,a=r.length;i!==a;++i){let a=r[i];a.setValue(e,t[a.id],n)}}},vm=/(\w+)(\])?(\[|\.)?/g;function ym(e,t){e.seq.push(t),e.map[t.id]=t}function bm(e,t,n){let r=e.name,i=r.length;for(vm.lastIndex=0;;){let a=vm.exec(r),o=vm.lastIndex,s=a[1],c=a[2]===`]`,l=a[3];if(c&&(s|=0),l===void 0||l===`[`&&o+2===i){ym(n,l===void 0?new hm(s,e,t):new gm(s,e,t));break}{let e=n.map[s];e===void 0&&(e=new _m(s),ym(n,e)),n=e}}}var xm=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let n=e.getActiveUniform(t,r);bm(n,e.getUniformLocation(t,n.name),this)}let r=[],i=[];for(let t of this.seq)t.type===e.SAMPLER_2D_SHADOW||t.type===e.SAMPLER_CUBE_SHADOW||t.type===e.SAMPLER_2D_ARRAY_SHADOW?r.push(t):i.push(t);r.length>0&&(this.seq=r.concat(i))}setValue(e,t,n,r){let i=this.map[t];i!==void 0&&i.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let i=0,a=t.length;i!==a;++i){let a=t[i],o=n[a.id];o.needsUpdate!==!1&&a.setValue(e,o.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,i=e.length;r!==i;++r){let i=e[r];i.id in t&&n.push(i)}return n}};function Sm(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}var Cm=37297,wm=0;function Tm(e,t){let n=e.split(`
`),r=[],i=Math.max(t-6,0),a=Math.min(t+6,n.length);for(let e=i;e<a;e++){let i=e+1;r.push(`${i===t?`>`:` `} ${i}: ${n[e]}`)}return r.join(`
`)}var Em=new Z;function Dm(e){lc._getMatrix(Em,lc.workingColorSpace,e);let t=`mat3( ${Em.elements.map(e=>e.toFixed(4))} )`;switch(lc.getTransfer(e)){case ds:return[t,`LinearTransferOETF`];case fs:return[t,`sRGBTransferOETF`];default:return q(`WebGLProgram: Unsupported color space: `,e),[t,`LinearTransferOETF`]}}function Om(e,t,n){let r=e.getShaderParameter(t,e.COMPILE_STATUS),i=(e.getShaderInfoLog(t)||``).trim();if(r&&i===``)return``;let a=/ERROR: 0:(\d+)/.exec(i);if(a){let r=parseInt(a[1]);return n.toUpperCase()+`

`+i+`

`+Tm(e.getShaderSource(t),r)}return i}function km(e,t){let n=Dm(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,`}`].join(`
`)}var Am={1:`Linear`,2:`Reinhard`,3:`Cineon`,4:`ACESFilmic`,6:`AgX`,7:`Neutral`,5:`Custom`};function jm(e,t){let n=Am[t];return n===void 0?(q(`WebGLProgram: Unsupported toneMapping:`,t),`vec3 `+e+`( vec3 color ) { return LinearToneMapping( color ); }`):`vec3 `+e+`( vec3 color ) { return `+n+`ToneMapping( color ); }`}var Mm=new X;function Nm(){return lc.getLuminanceCoefficients(Mm),[`float luminance( const in vec3 rgb ) {`,`	const vec3 weights = vec3( ${Mm.x.toFixed(4)}, ${Mm.y.toFixed(4)}, ${Mm.z.toFixed(4)} );`,`	return dot( weights, rgb );`,`}`].join(`
`)}function Pm(e){return[e.extensionClipCullDistance?`#extension GL_ANGLE_clip_cull_distance : require`:``,e.extensionMultiDraw?`#extension GL_ANGLE_multi_draw : require`:``].filter(Lm).join(`
`)}function Fm(e){let t=[];for(let n in e){let r=e[n];r!==!1&&t.push(`#define `+n+` `+r)}return t.join(`
`)}function Im(e,t){let n={},r=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let i=0;i<r;i++){let r=e.getActiveAttrib(t,i),a=r.name,o=1;r.type===e.FLOAT_MAT2&&(o=2),r.type===e.FLOAT_MAT3&&(o=3),r.type===e.FLOAT_MAT4&&(o=4),n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}function Lm(e){return e!==``}function Rm(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function zm(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var Bm=/^[ \t]*#include +<([\w\d./]+)>/gm;function Vm(e){return e.replace(Bm,Hm)}function Hm(e,t){let n=Q[t];if(n===void 0)throw Error(`THREE.WebGLProgram: Can not resolve #include <`+t+`>`);return Vm(n)}var Um=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Wm(e){return e.replace(Um,Gm)}function Gm(e,t,n,r){let i=``;for(let e=parseInt(t);e<parseInt(n);e++)i+=r.replace(/\[\s*i\s*\]/g,`[ `+e+` ]`).replace(/UNROLLED_LOOP_INDEX/g,e);return i}function Km(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;return e.precision===`highp`?t+=`
#define HIGH_PRECISION`:e.precision===`mediump`?t+=`
#define MEDIUM_PRECISION`:e.precision===`lowp`&&(t+=`
#define LOW_PRECISION`),t}var qm={1:`SHADOWMAP_TYPE_PCF`,3:`SHADOWMAP_TYPE_VSM`};function Jm(e){return qm[e.shadowMapType]||`SHADOWMAP_TYPE_BASIC`}var Ym={302:`ENVMAP_MODE_REFRACTION`};function Xm(e){return e.envMap===!1?`ENVMAP_MODE_REFLECTION`:Ym[e.envMapMode]||`ENVMAP_MODE_REFLECTION`}var Zm={0:`ENVMAP_BLENDING_MULTIPLY`,1:`ENVMAP_BLENDING_MIX`,2:`ENVMAP_BLENDING_ADD`};function Qm(e){return e.envMap===!1?`ENVMAP_BLENDING_NONE`:Zm[e.combine]||`ENVMAP_BLENDING_NONE`}function $m(e,t,n,r){let i=e.getContext(),a=n.defines,o=n.vertexShader,s=n.fragmentShader,c=Jm(n),l=n.envMapPMREM===!0?`ENVMAP_TYPE_PMREM`:`ENVMAP_TYPE_CUBE`,u=Xm(n),d=Qm(n),f=Pm(n),p=Fm(a),m=i.createProgram(),h,g,_=n.glslVersion?`#version `+n.glslVersion+`
`:``;n.isRawShaderMaterial?(h=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(Lm).join(`
`),h.length>0&&(h+=`
`),g=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(Lm).join(`
`),g.length>0&&(g+=`
`)):(h=[Km(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.extensionClipCullDistance?`#define USE_CLIP_DISTANCE`:``,n.batching?`#define USE_BATCHING`:``,n.batchingColor?`#define USE_BATCHING_COLOR`:``,n.instancing?`#define USE_INSTANCING`:``,n.instancingColor?`#define USE_INSTANCING_COLOR`:``,n.instancingMorph?`#define USE_INSTANCING_MORPH`:``,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.map?`#define USE_MAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+u:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.displacementMap?`#define USE_DISPLACEMENTMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.mapUv?`#define MAP_UV `+n.mapUv:``,n.alphaMapUv?`#define ALPHAMAP_UV `+n.alphaMapUv:``,n.lightMapUv?`#define LIGHTMAP_UV `+n.lightMapUv:``,n.aoMapUv?`#define AOMAP_UV `+n.aoMapUv:``,n.emissiveMapUv?`#define EMISSIVEMAP_UV `+n.emissiveMapUv:``,n.bumpMapUv?`#define BUMPMAP_UV `+n.bumpMapUv:``,n.normalMapUv?`#define NORMALMAP_UV `+n.normalMapUv:``,n.displacementMapUv?`#define DISPLACEMENTMAP_UV `+n.displacementMapUv:``,n.metalnessMapUv?`#define METALNESSMAP_UV `+n.metalnessMapUv:``,n.roughnessMapUv?`#define ROUGHNESSMAP_UV `+n.roughnessMapUv:``,n.anisotropyMapUv?`#define ANISOTROPYMAP_UV `+n.anisotropyMapUv:``,n.clearcoatMapUv?`#define CLEARCOATMAP_UV `+n.clearcoatMapUv:``,n.clearcoatNormalMapUv?`#define CLEARCOAT_NORMALMAP_UV `+n.clearcoatNormalMapUv:``,n.clearcoatRoughnessMapUv?`#define CLEARCOAT_ROUGHNESSMAP_UV `+n.clearcoatRoughnessMapUv:``,n.diffuseRoughnessMapUv?`#define DIFFUSE_ROUGHNESSMAP_UV `+n.diffuseRoughnessMapUv:``,n.iridescenceMapUv?`#define IRIDESCENCEMAP_UV `+n.iridescenceMapUv:``,n.iridescenceThicknessMapUv?`#define IRIDESCENCE_THICKNESSMAP_UV `+n.iridescenceThicknessMapUv:``,n.sheenColorMapUv?`#define SHEEN_COLORMAP_UV `+n.sheenColorMapUv:``,n.sheenRoughnessMapUv?`#define SHEEN_ROUGHNESSMAP_UV `+n.sheenRoughnessMapUv:``,n.specularMapUv?`#define SPECULARMAP_UV `+n.specularMapUv:``,n.specularColorMapUv?`#define SPECULAR_COLORMAP_UV `+n.specularColorMapUv:``,n.specularIntensityMapUv?`#define SPECULAR_INTENSITYMAP_UV `+n.specularIntensityMapUv:``,n.transmissionMapUv?`#define TRANSMISSIONMAP_UV `+n.transmissionMapUv:``,n.thicknessMapUv?`#define THICKNESSMAP_UV `+n.thicknessMapUv:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexNormals?`#define HAS_NORMAL`:``,n.vertexColors?`#define USE_COLOR`:``,n.vertexAlphas?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.flatShading?`#define FLAT_SHADED`:``,n.skinning?`#define USE_SKINNING`:``,n.morphTargets?`#define USE_MORPHTARGETS`:``,n.morphNormals&&n.flatShading===!1?`#define USE_MORPHNORMALS`:``,n.morphColors?`#define USE_MORPHCOLORS`:``,n.morphTargetsCount>0?`#define MORPHTARGETS_TEXTURE_STRIDE `+n.morphTextureStride:``,n.morphTargetsCount>0?`#define MORPHTARGETS_COUNT `+n.morphTargetsCount:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.sizeAttenuation?`#define USE_SIZEATTENUATION`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 modelMatrix;`,`uniform mat4 modelViewMatrix;`,`uniform mat4 projectionMatrix;`,`uniform mat4 viewMatrix;`,`uniform mat3 normalMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,`#ifdef USE_INSTANCING`,`	attribute mat4 instanceMatrix;`,`#endif`,`#ifdef USE_INSTANCING_COLOR`,`	attribute vec3 instanceColor;`,`#endif`,`#ifdef USE_INSTANCING_MORPH`,`	uniform sampler2D morphTexture;`,`#endif`,`attribute vec3 position;`,`attribute vec3 normal;`,`attribute vec2 uv;`,`#ifdef USE_UV1`,`	attribute vec2 uv1;`,`#endif`,`#ifdef USE_UV2`,`	attribute vec2 uv2;`,`#endif`,`#ifdef USE_UV3`,`	attribute vec2 uv3;`,`#endif`,`#ifdef USE_TANGENT`,`	attribute vec4 tangent;`,`#endif`,`#if defined( USE_COLOR_ALPHA )`,`	attribute vec4 color;`,`#elif defined( USE_COLOR )`,`	attribute vec3 color;`,`#endif`,`#ifdef USE_SKINNING`,`	attribute vec4 skinIndex;`,`	attribute vec4 skinWeight;`,`#endif`,`
`].filter(Lm).join(`
`),g=[Km(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.alphaToCoverage?`#define ALPHA_TO_COVERAGE`:``,n.map?`#define USE_MAP`:``,n.matcap?`#define USE_MATCAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+l:``,n.envMap?`#define `+u:``,n.envMap?`#define `+d:``,n.envMapPMREM?`#define ENVMAP_MAX_LOD `+n.envMapMaxLod+`.0`:``,n.envMapPMREM?`#define ENVMAP_SIZE `+n.envMapSize+`.0`:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.packedNormalMap?`#define USE_PACKED_NORMALMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoat?`#define USE_CLEARCOAT`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughness?`#define USE_DIFFUSE_ROUGHNESS`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.dispersion?`#define USE_DISPERSION`:``,n.retroreflection?`#define USE_RETROREFLECTION`:``,n.iridescence?`#define USE_IRIDESCENCE`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaTest?`#define USE_ALPHATEST`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.sheen?`#define USE_SHEEN`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexColors||n.instancingColor?`#define USE_COLOR`:``,n.vertexAlphas||n.batchingColor?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.gradientMap?`#define USE_GRADIENTMAP`:``,n.flatShading?`#define FLAT_SHADED`:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.premultipliedAlpha?`#define PREMULTIPLIED_ALPHA`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.decodeVideoTexture?`#define DECODE_VIDEO_TEXTURE`:``,n.decodeVideoTextureEmissive?`#define DECODE_VIDEO_TEXTURE_EMISSIVE`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 viewMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,n.toneMapping===0?``:`#define TONE_MAPPING`,n.toneMapping===0?``:Q.tonemapping_pars_fragment,n.toneMapping===0?``:jm(`toneMapping`,n.toneMapping),n.dithering?`#define DITHERING`:``,n.opaque?`#define OPAQUE`:``,Q.colorspace_pars_fragment,km(`linearToOutputTexel`,n.outputColorSpace),Nm(),n.useDepthPacking?`#define DEPTH_PACKING `+n.depthPacking:``,`
`].filter(Lm).join(`
`)),o=Vm(o),o=Rm(o,n),o=zm(o,n),s=Vm(s),s=Rm(s,n),s=zm(s,n),o=Wm(o),s=Wm(s),n.isRawShaderMaterial!==!0&&(_=`#version 300 es
`,h=[f,`#define attribute in`,`#define varying out`,`#define texture2D texture`].join(`
`)+`
`+h,g=[`#define varying in`,n.glslVersion===`300 es`?``:`layout(location = 0) out highp vec4 pc_fragColor;`,n.glslVersion===`300 es`?``:`#define gl_FragColor pc_fragColor`,`#define gl_FragDepthEXT gl_FragDepth`,`#define texture2D texture`,`#define textureCube texture`,`#define texture2DProj textureProj`,`#define texture2DLodEXT textureLod`,`#define texture2DProjLodEXT textureProjLod`,`#define textureCubeLodEXT textureLod`,`#define texture2DGradEXT textureGrad`,`#define texture2DProjGradEXT textureProjGrad`,`#define textureCubeGradEXT textureGrad`].join(`
`)+`
`+g);let v=_+h+o,y=_+g+s,b=Sm(i,i.VERTEX_SHADER,v),x=Sm(i,i.FRAGMENT_SHADER,y);i.attachShader(m,b),i.attachShader(m,x),n.index0AttributeName===void 0?n.hasPositionAttribute===!0&&i.bindAttribLocation(m,0,`position`):i.bindAttribLocation(m,0,n.index0AttributeName),i.linkProgram(m);function S(t){if(e.debug.checkShaderErrors){let n=i.getProgramInfoLog(m)||``,r=i.getShaderInfoLog(b)||``,a=i.getShaderInfoLog(x)||``,o=n.trim(),s=r.trim(),c=a.trim(),l=!0,u=!0;if(i.getProgramParameter(m,i.LINK_STATUS)===!1){if(l=!1,typeof e.debug.onShaderError==`function`)e.debug.onShaderError(i,m,b,x);else{let e=Om(i,b,`vertex`),n=Om(i,x,`fragment`);J(`WebGLProgram: Shader Error `+i.getError()+` - VALIDATE_STATUS `+i.getProgramParameter(m,i.VALIDATE_STATUS)+`

Material Name: `+t.name+`
Material Type: `+t.type+`

Program Info Log: `+o+`
`+e+`
`+n)}}else o===``?(s===``||c===``)&&(u=!1):q(`WebGLProgram: Program Info Log:`,o);u&&(t.diagnostics={runnable:l,programLog:o,vertexShader:{log:s,prefix:h},fragmentShader:{log:c,prefix:g}})}i.deleteShader(b),i.deleteShader(x),C=new xm(i,m),w=Im(i,m)}let C;this.getUniforms=function(){return C===void 0&&S(this),C};let w;this.getAttributes=function(){return w===void 0&&S(this),w};let T=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=i.getProgramParameter(m,Cm)),T},this.destroy=function(){r.releaseStatesOfProgram(this),i.deleteProgram(m),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=wm++,this.cacheKey=t,this.usedTimes=1,this.program=m,this.vertexShader=b,this.fragmentShader=x,this}var eh=0,th=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let r=this._getShaderCacheForMaterial(e);return r.has(t)===!1&&(r.add(t),t.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let e of t)e.usedTimes--,e.usedTimes===0&&this.shaderCache.delete(e.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new nh(e),t.set(e,n)),n}},nh=class{constructor(e){this.id=eh++,this.code=e,this.usedTimes=0}};function rh(e){return e===1030||e===37490||e===36285}function ih(e,t,n,r,i,a){let o=new Ic,s=new th,c=new Set,l=[],u=new Map,d=r.logarithmicDepthBuffer,f={MeshDepthMaterial:`depth`,MeshDistanceMaterial:`distance`,MeshNormalMaterial:`normal`,MeshBasicMaterial:`basic`,MeshLambertMaterial:`lambert`,MeshPhongMaterial:`phong`,MeshToonMaterial:`toon`,MeshStandardMaterial:`physical`,MeshPhysicalMaterial:`physical`,MeshMatcapMaterial:`matcap`,LineBasicMaterial:`basic`,LineDashedMaterial:`dashed`,PointsMaterial:`points`,ShadowMaterial:`shadow`,SpriteMaterial:`sprite`};function p(e){return c.add(e),e===0?`uv`:`uv${e}`}function m(i,o,l,u,m,h){let g=u.fog,_=m.geometry,v=i.isMeshStandardMaterial||i.isMeshLambertMaterial||i.isMeshPhongMaterial?u.environment:null,y=i.isMeshStandardMaterial||i.isMeshLambertMaterial&&!i.envMap||i.isMeshPhongMaterial&&!i.envMap,b=t.get(i.envMap||v,y),x=f[i.type],S=r.precision;i.precision!==null&&(S=r.getMaxPrecision(i.precision),S!==i.precision&&q(`WebGLProgram.getParameters:`,i.precision,`not supported, using`,S,`instead.`));let C=_.morphAttributes.position||_.morphAttributes.normal||_.morphAttributes.color,w=C===void 0?0:C.length,T=0;_.morphAttributes.position!==void 0&&(T=1),_.morphAttributes.normal!==void 0&&(T=2),_.morphAttributes.color!==void 0&&(T=3);let E,D,O,k;if(x){let e=Mf[x];E=e.vertexShader,D=e.fragmentShader}else{E=i.vertexShader,D=i.fragmentShader;let e=s.getVertexShaderStage(i),t=s.getFragmentShaderStage(i);s.update(i,e,t),O=e.id,k=t.id}let A=e.getRenderTarget(),j=e.state.buffers.depth.getReversed(),ee=m.isInstancedMesh===!0,M=m.isBatchedMesh===!0,N=!!i.map,te=!!i.matcap,ne=!!b,re=ne&&b.isPMREMTexture===!0,ie=!!i.aoMap,ae=!!i.lightMap,oe=!!i.bumpMap&&i.wireframe===!1,se=!!i.normalMap,ce=!!i.displacementMap,P=!!i.emissiveMap,le=!!i.metalnessMap,ue=!!i.roughnessMap,de=i.anisotropy>0,fe=i.clearcoat>0,pe=i.diffuseRoughness>0,me=i.dispersion>0,he=i.retroreflectivity>0,ge=i.iridescence>0,_e=i.sheen>0,ve=i.transmission>0,ye=de&&!!i.anisotropyMap,be=fe&&!!i.clearcoatMap,xe=fe&&!!i.clearcoatNormalMap,Se=fe&&!!i.clearcoatRoughnessMap,Ce=pe&&!!i.diffuseRoughnessMap,F=ge&&!!i.iridescenceMap,we=ge&&!!i.iridescenceThicknessMap,Te=_e&&!!i.sheenColorMap,Ee=_e&&!!i.sheenRoughnessMap,I=!!i.specularMap,De=!!i.specularColorMap,L=!!i.specularIntensityMap,R=ve&&!!i.transmissionMap,Oe=ve&&!!i.thicknessMap,ke=!!i.gradientMap,Ae=!!i.alphaMap,je=i.alphaTest>0,Me=!!i.alphaHash,Ne=!!i.extensions,Pe=0;i.toneMapped&&(A===null||A.isXRRenderTarget===!0)&&(Pe=e.toneMapping);let Fe=re?b.isCompressedCubeTexture?b.image[0].mipmaps:b.mipmaps:null,Ie={shaderID:x,shaderType:i.type,shaderName:i.name,vertexShader:E,fragmentShader:D,defines:i.defines,customVertexShaderID:O,customFragmentShaderID:k,isRawShaderMaterial:i.isRawShaderMaterial===!0,glslVersion:i.glslVersion,precision:S,batching:M,batchingColor:M&&m._colorsTexture!==null,instancing:ee,instancingColor:ee&&m.instanceColor!==null,instancingMorph:ee&&m.morphTexture!==null,outputColorSpace:A===null?e.outputColorSpace:A.isXRRenderTarget===!0?A.texture.colorSpace:lc.workingColorSpace,alphaToCoverage:!!i.alphaToCoverage,map:N,matcap:te,envMap:ne,envMapMode:ne&&b.mapping,envMapPMREM:re,envMapMaxLod:re?Fe.length-1:null,envMapSize:re?Fe[0].width:null,aoMap:ie,lightMap:ae,bumpMap:oe,normalMap:se,displacementMap:ce,emissiveMap:P,normalMapObjectSpace:se&&i.normalMapType===1,normalMapTangentSpace:se&&i.normalMapType===0,packedNormalMap:se&&i.normalMapType===0&&rh(i.normalMap.format),metalnessMap:le,roughnessMap:ue,anisotropy:de,anisotropyMap:ye,clearcoat:fe,clearcoatMap:be,clearcoatNormalMap:xe,clearcoatRoughnessMap:Se,diffuseRoughness:pe,diffuseRoughnessMap:Ce,dispersion:me,retroreflection:he,iridescence:ge,iridescenceMap:F,iridescenceThicknessMap:we,sheen:_e,sheenColorMap:Te,sheenRoughnessMap:Ee,specularMap:I,specularColorMap:De,specularIntensityMap:L,transmission:ve,transmissionMap:R,thicknessMap:Oe,gradientMap:ke,opaque:i.transparent===!1&&i.blending===1&&i.alphaToCoverage===!1,alphaMap:Ae,alphaTest:je,alphaHash:Me,combine:i.combine,mapUv:N&&p(i.map.channel),aoMapUv:ie&&p(i.aoMap.channel),lightMapUv:ae&&p(i.lightMap.channel),bumpMapUv:oe&&p(i.bumpMap.channel),normalMapUv:se&&p(i.normalMap.channel),displacementMapUv:ce&&p(i.displacementMap.channel),emissiveMapUv:P&&p(i.emissiveMap.channel),metalnessMapUv:le&&p(i.metalnessMap.channel),roughnessMapUv:ue&&p(i.roughnessMap.channel),anisotropyMapUv:ye&&p(i.anisotropyMap.channel),clearcoatMapUv:be&&p(i.clearcoatMap.channel),clearcoatNormalMapUv:xe&&p(i.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Se&&p(i.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:Ce&&p(i.diffuseRoughnessMap.channel),iridescenceMapUv:F&&p(i.iridescenceMap.channel),iridescenceThicknessMapUv:we&&p(i.iridescenceThicknessMap.channel),sheenColorMapUv:Te&&p(i.sheenColorMap.channel),sheenRoughnessMapUv:Ee&&p(i.sheenRoughnessMap.channel),specularMapUv:I&&p(i.specularMap.channel),specularColorMapUv:De&&p(i.specularColorMap.channel),specularIntensityMapUv:L&&p(i.specularIntensityMap.channel),transmissionMapUv:R&&p(i.transmissionMap.channel),thicknessMapUv:Oe&&p(i.thicknessMap.channel),alphaMapUv:Ae&&p(i.alphaMap.channel),vertexTangents:!!_.attributes.tangent&&(se||de),vertexNormals:!!_.attributes.normal,vertexColors:i.vertexColors,vertexAlphas:i.vertexColors===!0&&!!_.attributes.color&&_.attributes.color.itemSize===4,pointsUvs:m.isPoints===!0&&!!_.attributes.uv&&(N||Ae),fog:!!g,useFog:i.fog===!0,fogExp2:!!g&&g.isFogExp2,flatShading:i.wireframe===!1&&(i.flatShading===!0||_.attributes.normal===void 0&&se===!1&&(i.isMeshLambertMaterial||i.isMeshPhongMaterial||i.isMeshStandardMaterial||i.isMeshPhysicalMaterial)),sizeAttenuation:i.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:j,skinning:m.isSkinnedMesh===!0,hasPositionAttribute:_.attributes.position!==void 0,morphTargets:_.morphAttributes.position!==void 0,morphNormals:_.morphAttributes.normal!==void 0,morphColors:_.morphAttributes.color!==void 0,morphTargetsCount:w,morphTextureStride:T,numSunLights:o.sun.length,numDirLights:o.directional.length,numPointLights:o.point.length,numSpotLights:o.spot.length,numSpotLightMaps:o.spotLightMap.length,numRectAreaLights:o.rectArea.length,numHemiLights:o.hemi.length,numSunLightShadows:o.sunShadowMap.length,numDirLightShadows:o.directionalShadowMap.length,numPointLightShadows:o.pointShadowMap.length,numSpotLightShadows:o.spotShadowMap.length,numSpotLightShadowsWithMaps:o.numSpotLightShadowsWithMaps,numLightProbes:o.numLightProbes,numLightProbeGrids:h.filter(e=>e.texture!==null).length,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:i.dithering,shadowMapEnabled:e.shadowMap.enabled&&l.length>0,shadowMapType:e.shadowMap.type,toneMapping:Pe,decodeVideoTexture:N&&i.map.isVideoTexture===!0&&lc.getTransfer(i.map.colorSpace)===`srgb`,decodeVideoTextureEmissive:P&&i.emissiveMap.isVideoTexture===!0&&lc.getTransfer(i.emissiveMap.colorSpace)===`srgb`,premultipliedAlpha:i.premultipliedAlpha,doubleSided:i.side===2,flipSided:i.side===1,useDepthPacking:i.depthPacking>=0,depthPacking:i.depthPacking||0,index0AttributeName:i.index0AttributeName,extensionClipCullDistance:Ne&&i.extensions.clipCullDistance===!0&&n.has(`WEBGL_clip_cull_distance`),extensionMultiDraw:(Ne&&i.extensions.multiDraw===!0||M)&&n.has(`WEBGL_multi_draw`),rendererExtensionParallelShaderCompile:n.has(`KHR_parallel_shader_compile`),customProgramCacheKey:i.customProgramCacheKey()};return Ie.vertexUv1s=c.has(1),Ie.vertexUv2s=c.has(2),Ie.vertexUv3s=c.has(3),c.clear(),Ie}function h(t){let n=[];if(t.shaderID?n.push(t.shaderID):(n.push(t.customVertexShaderID),n.push(t.customFragmentShaderID)),t.defines!==void 0)for(let e in t.defines)n.push(e),n.push(t.defines[e]);return t.isRawShaderMaterial===!1&&(g(n,t),_(n,t),n.push(e.outputColorSpace)),n.push(t.customProgramCacheKey),n.join()}function g(e,t){e.push(t.precision),e.push(t.outputColorSpace),e.push(t.envMapMode),e.push(t.envMapPMREM),e.push(t.envMapMaxLod),e.push(t.envMapSize),e.push(t.mapUv),e.push(t.alphaMapUv),e.push(t.lightMapUv),e.push(t.aoMapUv),e.push(t.bumpMapUv),e.push(t.normalMapUv),e.push(t.displacementMapUv),e.push(t.emissiveMapUv),e.push(t.metalnessMapUv),e.push(t.roughnessMapUv),e.push(t.anisotropyMapUv),e.push(t.clearcoatMapUv),e.push(t.clearcoatNormalMapUv),e.push(t.clearcoatRoughnessMapUv),e.push(t.diffuseRoughnessMapUv),e.push(t.iridescenceMapUv),e.push(t.iridescenceThicknessMapUv),e.push(t.sheenColorMapUv),e.push(t.sheenRoughnessMapUv),e.push(t.specularMapUv),e.push(t.specularColorMapUv),e.push(t.specularIntensityMapUv),e.push(t.transmissionMapUv),e.push(t.thicknessMapUv),e.push(t.combine),e.push(t.fogExp2),e.push(t.sizeAttenuation),e.push(t.morphTargetsCount),e.push(t.numSunLights),e.push(t.numDirLights),e.push(t.numPointLights),e.push(t.numSpotLights),e.push(t.numSpotLightMaps),e.push(t.numHemiLights),e.push(t.numRectAreaLights),e.push(t.numSunLightShadows),e.push(t.numDirLightShadows),e.push(t.numPointLightShadows),e.push(t.numSpotLightShadows),e.push(t.numSpotLightShadowsWithMaps),e.push(t.numLightProbes),e.push(t.numLightProbeGrids),e.push(t.shadowMapType),e.push(t.toneMapping),e.push(t.numClippingPlanes),e.push(t.numClipIntersection),e.push(t.depthPacking)}function _(e,t){o.disableAll(),t.instancing&&o.enable(0),t.instancingColor&&o.enable(1),t.instancingMorph&&o.enable(2),t.matcap&&o.enable(3),t.envMap&&o.enable(4),t.normalMapObjectSpace&&o.enable(5),t.normalMapTangentSpace&&o.enable(6),t.clearcoat&&o.enable(7),t.iridescence&&o.enable(8),t.alphaTest&&o.enable(9),t.vertexColors&&o.enable(10),t.vertexAlphas&&o.enable(11),t.vertexUv1s&&o.enable(12),t.vertexUv2s&&o.enable(13),t.vertexUv3s&&o.enable(14),t.vertexTangents&&o.enable(15),t.anisotropy&&o.enable(16),t.alphaHash&&o.enable(17),t.batching&&o.enable(18),t.dispersion&&o.enable(19),t.retroreflection&&o.enable(24),t.diffuseRoughness&&o.enable(25),t.batchingColor&&o.enable(20),t.gradientMap&&o.enable(21),t.packedNormalMap&&o.enable(22),t.vertexNormals&&o.enable(23),e.push(o.mask),o.disableAll(),t.fog&&o.enable(0),t.useFog&&o.enable(1),t.flatShading&&o.enable(2),t.logarithmicDepthBuffer&&o.enable(3),t.reversedDepthBuffer&&o.enable(4),t.skinning&&o.enable(5),t.morphTargets&&o.enable(6),t.morphNormals&&o.enable(7),t.morphColors&&o.enable(8),t.premultipliedAlpha&&o.enable(9),t.shadowMapEnabled&&o.enable(10),t.doubleSided&&o.enable(11),t.flipSided&&o.enable(12),t.useDepthPacking&&o.enable(13),t.dithering&&o.enable(14),t.transmission&&o.enable(15),t.sheen&&o.enable(16),t.opaque&&o.enable(17),t.pointsUvs&&o.enable(18),t.decodeVideoTexture&&o.enable(19),t.decodeVideoTextureEmissive&&o.enable(20),t.alphaToCoverage&&o.enable(21),t.numLightProbeGrids>0&&o.enable(22),t.hasPositionAttribute&&o.enable(23),e.push(o.mask)}function v(e){let t=f[e.type],n;if(t){let e=Mf[t];n=cd.clone(e.uniforms)}else n=e.uniforms;return n}function y(t,n){let r=u.get(n);return r===void 0?(r=new $m(e,n,t,i),l.push(r),u.set(n,r)):++r.usedTimes,r}function b(e){if(--e.usedTimes===0){let t=l.indexOf(e);l[t]=l[l.length-1],l.pop(),u.delete(e.cacheKey),e.destroy()}}function x(e){s.remove(e)}function S(){s.dispose()}return{getParameters:m,getProgramCacheKey:h,getUniforms:v,acquireProgram:y,releaseProgram:b,releaseShaderCache:x,programs:l,dispose:S}}function ah(){let e=new WeakMap;function t(t){return e.has(t)}function n(t){let n=e.get(t);return n===void 0&&(n={},e.set(t,n)),n}function r(t){e.delete(t)}function i(t,n,r){e.get(t)[n]=r}function a(){e=new WeakMap}return{has:t,get:n,remove:r,update:i,dispose:a}}function oh(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.material.id===t.material.id?e.materialVariant===t.materialVariant?e.z===t.z?e.id-t.id:e.z-t.z:e.materialVariant-t.materialVariant:e.material.id-t.material.id:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function sh(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.z===t.z?e.id-t.id:t.z-e.z:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function ch(){let e=[],t=0,n=[],r=[],i=[];function a(){t=0,n.length=0,r.length=0,i.length=0}function o(e){let t=0;return e.isInstancedMesh&&(t+=2),e.isSkinnedMesh&&(t+=1),t}function s(n,r,i,a,s,c){let l=e[t];return l===void 0?(l={id:n.id,object:n,geometry:r,material:i,materialVariant:o(n),groupOrder:a,renderOrder:n.renderOrder,z:s,group:c},e[t]=l):(l.id=n.id,l.object=n,l.geometry=r,l.material=i,l.materialVariant=o(n),l.groupOrder=a,l.renderOrder=n.renderOrder,l.z=s,l.group=c),t++,l}function c(e,t,a,o,c,l,u){u.reversedDepth===!0&&(c=-c);let d=s(e,t,a,o,c,l);a.transmission>0?r.push(d):a.transparent===!0?i.push(d):n.push(d)}function l(e,t,a,o,c,l){let u=s(e,t,a,o,c,l);a.transmission>0?r.unshift(u):a.transparent===!0?i.unshift(u):n.unshift(u)}function u(e,t){n.length>1&&n.sort(e||oh),r.length>1&&r.sort(t||sh),i.length>1&&i.sort(t||sh)}function d(){for(let n=t,r=e.length;n<r;n++){let t=e[n];if(t.id===null)break;t.id=null,t.object=null,t.geometry=null,t.material=null,t.group=null}}return{opaque:n,transmissive:r,transparent:i,init:a,push:c,unshift:l,finish:d,sort:u}}function lh(){let e=new WeakMap;function t(t,n){let r=e.get(t),i;return r===void 0?(i=new ch,e.set(t,[i])):n>=r.length?(i=new ch,r.push(i)):i=r[n],i}function n(){e=new WeakMap}return{get:t,dispose:n}}function uh(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={direction:new X,color:new ol};break;case`SpotLight`:n={position:new X,direction:new X,color:new ol,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case`PointLight`:n={position:new X,color:new ol,distance:0,decay:0};break;case`HemisphereLight`:n={direction:new X,skyColor:new ol,groundColor:new ol};break;case`RectAreaLight`:n={color:new ol,position:new X,halfWidth:new X,halfHeight:new X}}return e[t.id]=n,n}}}function dh(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new tc};break;case`SpotLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new tc};break;case`PointLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new tc,shadowCameraNear:1,shadowCameraFar:1e3}}return e[t.id]=n,n}}}var fh=0;function ph(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+ +!!t.map-!!e.map}function mh(e){let t=new uh,n=dh(),r={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let e=0;e<9;e++)r.probe.push(new X);let i=new X,a=new Tc,o=new Tc;function s(i){let a=0,o=0,s=0;for(let e=0;e<9;e++)r.probe[e].set(0,0,0);let c=0,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0,x=0;i.sort(ph);for(let e=0,S=i.length;e<S;e++){let S=i[e],C=S.color,w=S.intensity,T=S.distance,E=null;if(S.shadow&&S.shadow.map&&(E=S.shadow.map.texture.format===1030?S.shadow.map.texture:S.shadow.map.depthTexture||S.shadow.map.texture),S.isAmbientLight)a+=C.r*w,o+=C.g*w,s+=C.b*w;else if(S.isLightProbe){for(let e=0;e<9;e++)r.probe[e].addScaledVector(S.sh.coefficients[e],w);x++}else if(S.isSunLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize.copy(e.mapSize).multiply(e.getFrameExtents()),r.sunShadow[l]=t,r.sunShadowMap[l]=E;let i=e.getViewportCount();for(let t=0;t<i;t++)r.sunShadowMatrix[u+t]=e.getMatrix(t),r.sunShadowCascade[u+t]=e._cascadeData[t];u+=i,l++}r.sun[c]=e,c++}else if(S.isDirectionalLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,r.directionalShadow[d]=t,r.directionalShadowMap[d]=E,r.directionalShadowMatrix[d]=S.shadow.matrix,g++}r.directional[d]=e,d++}else if(S.isSpotLight){let e=t.get(S);e.position.setFromMatrixPosition(S.matrixWorld),e.color.copy(C).multiplyScalar(w),e.distance=T,e.coneCos=Math.cos(S.angle),e.penumbraCos=Math.cos(S.angle*(1-S.penumbra)),e.decay=S.decay,r.spot[p]=e;let i=S.shadow;if(S.map&&(r.spotLightMap[y]=S.map,y++,i.updateMatrices(S),S.castShadow&&b++),r.spotLightMatrix[p]=i.matrix,S.castShadow){let e=n.get(S);e.shadowIntensity=i.intensity,e.shadowBias=i.bias,e.shadowNormalBias=i.normalBias,e.shadowRadius=i.radius,e.shadowMapSize=i.mapSize,r.spotShadow[p]=e,r.spotShadowMap[p]=E,v++}p++}else if(S.isRectAreaLight){let e=t.get(S);e.color.copy(C).multiplyScalar(w),e.halfWidth.set(S.width*.5,0,0),e.halfHeight.set(0,S.height*.5,0),r.rectArea[m]=e,m++}else if(S.isPointLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),e.distance=S.distance,e.decay=S.decay,S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,t.shadowCameraNear=e.camera.near,t.shadowCameraFar=e.camera.far,r.pointShadow[f]=t,r.pointShadowMap[f]=E,r.pointShadowMatrix[f]=S.shadow.matrix,_++}r.point[f]=e,f++}else if(S.isHemisphereLight){let e=t.get(S);e.skyColor.copy(S.color).multiplyScalar(w),e.groundColor.copy(S.groundColor).multiplyScalar(w),r.hemi[h]=e,h++}}m>0&&(e.has(`OES_texture_float_linear`)===!0?(r.rectAreaLTC1=$.LTC_FLOAT_1,r.rectAreaLTC2=$.LTC_FLOAT_2):(r.rectAreaLTC1=$.LTC_HALF_1,r.rectAreaLTC2=$.LTC_HALF_2)),r.ambient[0]=a,r.ambient[1]=o,r.ambient[2]=s;let S=r.hash;(S.sunLength!==c||S.directionalLength!==d||S.pointLength!==f||S.spotLength!==p||S.rectAreaLength!==m||S.hemiLength!==h||S.numSunShadows!==l||S.numDirectionalShadows!==g||S.numPointShadows!==_||S.numSpotShadows!==v||S.numSpotMaps!==y||S.numLightProbes!==x)&&(r.sun.length=c,r.directional.length=d,r.spot.length=p,r.rectArea.length=m,r.point.length=f,r.hemi.length=h,r.sunShadow.length=l,r.sunShadowMap.length=l,r.sunShadowMatrix.length=u,r.sunShadowCascade.length=u,r.directionalShadow.length=g,r.directionalShadowMap.length=g,r.directionalShadowMatrix.length=g,r.pointShadow.length=_,r.pointShadowMap.length=_,r.pointShadowMatrix.length=_,r.spotShadow.length=v,r.spotShadowMap.length=v,r.spotLightMatrix.length=v+y-b,r.spotLightMap.length=y,r.numSpotLightShadowsWithMaps=b,r.numLightProbes=x,S.sunLength=c,S.directionalLength=d,S.pointLength=f,S.spotLength=p,S.rectAreaLength=m,S.hemiLength=h,S.numSunShadows=l,S.numDirectionalShadows=g,S.numPointShadows=_,S.numSpotShadows=v,S.numSpotMaps=y,S.numLightProbes=x,r.version=fh++)}function c(e,t){let n=0,s=0,c=0,l=0,u=0,d=0,f=t.matrixWorldInverse;for(let t=0,p=e.length;t<p;t++){let p=e[t];if(p.isSunLight){let e=r.sun[n];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),n++}else if(p.isDirectionalLight){let e=r.directional[s];e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),s++}else if(p.isSpotLight){let e=r.spot[l];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),l++}else if(p.isRectAreaLight){let e=r.rectArea[u];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),o.identity(),a.copy(p.matrixWorld),a.premultiply(f),o.extractRotation(a),e.halfWidth.set(p.width*.5,0,0),e.halfHeight.set(0,p.height*.5,0),e.halfWidth.applyMatrix4(o),e.halfHeight.applyMatrix4(o),u++}else if(p.isPointLight){let e=r.point[c];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),c++}else if(p.isHemisphereLight){let e=r.hemi[d];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),d++}}}return{setup:s,setupView:c,state:r}}function hh(e){let t=new mh(e),n=[],r=[],i=[];function a(e){u.camera=e,n.length=0,r.length=0,i.length=0}function o(e){e.isLightProbeGrid?i.push(e):n.push(e)}function s(e){r.push(e)}function c(){t.setup(n),i.sort((e,t)=>e.priority-t.priority||e.id-t.id)}function l(e){t.setupView(n,e)}let u={lightsArray:n,shadowsArray:r,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:a,state:u,setupLights:c,setupLightsView:l,pushLight:o,pushShadow:s}}function gh(e){let t=new WeakMap;function n(n,r=0){let i=t.get(n),a;return i===void 0?(a=new hh(e),t.set(n,[a])):r>=i.length?(a=new hh(e),i.push(a)):a=i[r],a}function r(){t=new WeakMap}return{get:n,dispose:r}}var _h=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,vh=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,yh=[new X(1,0,0),new X(-1,0,0),new X(0,1,0),new X(0,-1,0),new X(0,0,1),new X(0,0,-1)],bh=[new X(0,-1,0),new X(0,-1,0),new X(0,0,1),new X(0,0,-1),new X(0,-1,0),new X(0,-1,0)],xh=new Tc,Sh=new X,Ch=new X;function wh(e,t,n){let r=new Lu,i=new tc,a=new tc,o=new bc,s=new pd,c=new md,l={},u=n.maxTextureSize,d={0:1,1:0,2:2},f=new dd({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new tc},radius:{value:4}},vertexShader:_h,fragmentShader:vh}),p=f.clone();p.defines.HORIZONTAL_PASS=1;let m=new nu;m.setAttribute(`position`,new Vl(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let h=new Au(m,f),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=1;let _=this.type;this.render=function(t,n,s){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||t.length===0)return;this.type===2&&(q(`WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`),this.type=1);let c=e.getRenderTarget(),l=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),f=e.state;f.setBlending(0),f.buffers.depth.getReversed()===!0?f.buffers.color.setClear(0,0,0,0):f.buffers.color.setClear(1,1,1,1),f.buffers.depth.setTest(!0),f.setScissorTest(!1);let p=_!==this.type;p&&n.traverse(function(e){e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.needsUpdate=!0):e.material.needsUpdate=!0)});for(let c=0,l=t.length;c<l;c++){let l=t[c],d=l.shadow;if(d===void 0){q(`WebGLShadowMap:`,l,`has no shadow.`);continue}if(d.autoUpdate===!1&&d.needsUpdate===!1)continue;i.copy(d.mapSize);let m=d.getFrameExtents();i.multiply(m),a.copy(d.mapSize),(i.x>u||i.y>u)&&(i.x>u&&(a.x=Math.floor(u/m.x),i.x=a.x*m.x,d.mapSize.x=a.x),i.y>u&&(a.y=Math.floor(u/m.y),i.y=a.y*m.y,d.mapSize.y=a.y));let h=e.state.buffers.depth.getReversed();if(d.camera._reversedDepth=h,d.map===null||p===!0){if(d.map!==null&&(d.map.depthTexture!==null&&(d.map.depthTexture.dispose(),d.map.depthTexture=null),d.map.dispose()),this.type===3){if(l.isPointLight){q(`WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.`);continue}d.map=new Sc(i.x,i.y,{format:go,type:no,minFilter:Ka,magFilter:Ka,generateMipmaps:!1}),d.map.texture.name=l.name+`.shadowMap`,d.map.depthTexture=new Yu(i.x,i.y,to),d.map.depthTexture.name=l.name+`.shadowMapDepth`,d.map.depthTexture.format=fo,d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=Ua,d.map.depthTexture.magFilter=Ua}else l.isPointLight?(d.map=new Vf(i.x),d.map.depthTexture=new Xu(i.x,eo)):(d.map=new Sc(i.x,i.y),d.map.depthTexture=new Yu(i.x,i.y,eo)),d.map.depthTexture.name=l.name+`.shadowMap`,d.map.depthTexture.format=fo,this.type===1?(d.map.depthTexture.compareFunction=h?518:515,d.map.depthTexture.minFilter=Ka,d.map.depthTexture.magFilter=Ka):(d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=Ua,d.map.depthTexture.magFilter=Ua);d.camera.updateProjectionMatrix()}d.map.isWebGLCubeRenderTarget!==!0&&(d.map.width!==i.x||d.map.height!==i.y)&&d.map.setSize(i.x,i.y);let g=d.map.isWebGLCubeRenderTarget?6:d.getViewportCount();l.isPointLight!==!0&&d.updateMatrices(l,s);let _=d.camera.layers.mask&4294967294?d.camera.layers:s.layers;for(let t=0;t<g;t++){let i=d.getCamera(t);if(l.isPointLight){let e=d.camera,n=d.matrix,r=l.distance||e.far;r!==e.far&&(e.far=r,e.updateProjectionMatrix()),Sh.setFromMatrixPosition(l.matrixWorld),e.position.copy(Sh),Ch.copy(e.position),Ch.add(yh[t]),e.up.copy(bh[t]),e.lookAt(Ch),e.updateMatrixWorld(),n.makeTranslation(-Sh.x,-Sh.y,-Sh.z),xh.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),d._frustum.setFromProjectionMatrix(xh,e.coordinateSystem,e.reversedDepth)}if(d.map.isWebGLCubeRenderTarget)e.setRenderTarget(d.map,t),e.clear();else{t===0&&(e.setRenderTarget(d.map),e.clear());let n=d.getViewport(t);o.set(a.x*n.x,a.y*n.y,a.x*n.z,a.y*n.w),f.viewport(o)}r=d.getFrustum(t),b(n,s,i,l,_,this.type)}d.isPointLightShadow!==!0&&this.type===3&&v(d,s),d.needsUpdate=!1}_=this.type,g.needsUpdate=!1,e.setRenderTarget(c,l,d)};function v(n,r){let a=t.update(h);f.defines.VSM_SAMPLES!==n.blurSamples&&(f.defines.VSM_SAMPLES=n.blurSamples,p.defines.VSM_SAMPLES=n.blurSamples,f.needsUpdate=!0,p.needsUpdate=!0),n.mapPass===null?n.mapPass=new Sc(i.x,i.y,{format:go,type:no}):(n.mapPass.width!==n.map.width||n.mapPass.height!==n.map.height)&&n.mapPass.setSize(n.map.width,n.map.height),f.uniforms.shadow_pass.value=n.map.depthTexture,f.uniforms.resolution.value.set(n.map.width,n.map.height),f.uniforms.radius.value=n.radius,e.setRenderTarget(n.mapPass),e.clear(),e.renderBufferDirect(r,null,a,f,h,null),p.uniforms.shadow_pass.value=n.mapPass.texture,p.uniforms.resolution.value.set(n.map.width,n.map.height),p.uniforms.radius.value=n.radius,e.setRenderTarget(n.map),e.clear(),e.renderBufferDirect(r,null,a,p,h,null)}function y(t,n,r,i){let a=null,o=r.isPointLight===!0?t.customDistanceMaterial:t.customDepthMaterial;if(o!==void 0)a=o;else if(a=r.isPointLight===!0?c:s,e.localClippingEnabled&&n.clipShadows===!0&&Array.isArray(n.clippingPlanes)&&n.clippingPlanes.length!==0||n.displacementMap&&n.displacementScale!==0||n.alphaMap&&n.alphaTest>0||n.map&&n.alphaTest>0||n.alphaToCoverage===!0){let e=a.uuid,t=n.uuid,r=l[e];r===void 0&&(r={},l[e]=r);let i=r[t];i===void 0&&(i=a.clone(),r[t]=i,n.addEventListener(`dispose`,x)),a=i}if(a.visible=n.visible,a.wireframe=n.wireframe,i===3?a.side=n.shadowSide===null?n.side:n.shadowSide:a.side=n.shadowSide===null?d[n.side]:n.shadowSide,a.alphaMap=n.alphaMap,a.alphaTest=n.alphaToCoverage===!0?.5:n.alphaTest,a.map=n.map,a.clipShadows=n.clipShadows,a.clippingPlanes=n.clippingPlanes,a.clipIntersection=n.clipIntersection,a.displacementMap=n.displacementMap,a.displacementScale=n.displacementScale,a.displacementBias=n.displacementBias,a.wireframeLinewidth=n.wireframeLinewidth,a.linewidth=n.linewidth,r.isPointLight===!0&&a.isMeshDistanceMaterial===!0){let t=e.properties.get(a);t.light=r}return a}function b(n,i,a,o,s,c){if(n.visible===!1)return;if(n.layers.test(s)&&(n.isMesh||n.isLine||n.isPoints)&&(n.castShadow||n.receiveShadow&&c===3)&&(!n.frustumCulled||n.intersectsFrustum(r))){n.modelViewMatrix.multiplyMatrices(a.matrixWorldInverse,n.matrixWorld);let r=t.update(n),s=n.material;if(Array.isArray(s)){let t=r.groups;for(let l=0,u=t.length;l<u;l++){let u=t[l],d=s[u.materialIndex];if(d&&d.visible){let t=y(n,d,o,c);n.onBeforeShadow(e,n,i,a,r,t,u),e.renderBufferDirect(a,null,r,t,n,u),n.onAfterShadow(e,n,i,a,r,t,u)}}}else if(s.visible){let t=y(n,s,o,c);n.onBeforeShadow(e,n,i,a,r,t,null),e.renderBufferDirect(a,null,r,t,n,null),n.onAfterShadow(e,n,i,a,r,t,null)}}let l=n.children;for(let e=0,t=l.length;e<t;e++)b(l[e],i,a,o,s,c)}function x(e){e.target.removeEventListener(`dispose`,x);for(let t in l){let n=l[t],r=e.target.uuid;r in n&&(n[r].dispose(),delete n[r])}}}function Th(e,t){function n(){let t=!1,n=new bc,r=null,i=new bc(0,0,0,0);return{setMask:function(n){r!==n&&!t&&(e.colorMask(n,n,n,n),r=n)},setLocked:function(e){t=e},setClear:function(t,r,a,o,s){s===!0&&(t*=o,r*=o,a*=o),n.set(t,r,a,o),i.equals(n)===!1&&(e.clearColor(t,r,a,o),i.copy(n))},reset:function(){t=!1,r=null,i.set(-1,0,0,0)}}}function r(){let n=!1,r=!1,i=null,a=null,o=null;return{setReversed:function(e){if(r!==e){let n=t.get(`EXT_clip_control`);e?n.clipControlEXT(n.LOWER_LEFT_EXT,n.ZERO_TO_ONE_EXT):n.clipControlEXT(n.LOWER_LEFT_EXT,n.NEGATIVE_ONE_TO_ONE_EXT),r=e;let i=o;o=null,this.setClear(i)}},getReversed:function(){return r},setTest:function(t){t?le(e.DEPTH_TEST):ue(e.DEPTH_TEST)},setMask:function(t){i!==t&&!n&&(e.depthMask(t),i=t)},setFunc:function(t){if(r&&(t=Es[t]),a!==t){switch(t){case 0:e.depthFunc(e.NEVER);break;case 1:e.depthFunc(e.ALWAYS);break;case 2:e.depthFunc(e.LESS);break;case 3:e.depthFunc(e.LEQUAL);break;case 4:e.depthFunc(e.EQUAL);break;case 5:e.depthFunc(e.GEQUAL);break;case 6:e.depthFunc(e.GREATER);break;case 7:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}a=t}},setLocked:function(e){n=e},setClear:function(t){o!==t&&(o=t,r&&(t=1-t),e.clearDepth(t))},reset:function(){n=!1,i=null,a=null,o=null,r=!1}}}function i(){let t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null;return{setTest:function(n){t||(n?le(e.STENCIL_TEST):ue(e.STENCIL_TEST))},setMask:function(r){n!==r&&!t&&(e.stencilMask(r),n=r)},setFunc:function(t,n,o){(r!==t||i!==n||a!==o)&&(e.stencilFunc(t,n,o),r=t,i=n,a=o)},setOp:function(t,n,r){(o!==t||s!==n||c!==r)&&(e.stencilOp(t,n,r),o=t,s=n,c=r)},setLocked:function(e){t=e},setClear:function(t){l!==t&&(e.clearStencil(t),l=t)},reset:function(){t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null}}}let a=new n,o=new r,s=new i,c={},l=new WeakMap,u={},d={},f={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new ol(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,j=null,ee=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),M=!1,N=0,te=e.getParameter(e.VERSION);te.indexOf(`WebGL`)===-1?te.indexOf(`OpenGL ES`)!==-1&&(N=parseFloat(/^OpenGL ES (\d)/.exec(te)[1]),M=N>=2):(N=parseFloat(/^WebGL (\d)/.exec(te)[1]),M=N>=1);let ne=null,re={},ie=e.getParameter(e.SCISSOR_BOX),ae=e.getParameter(e.VIEWPORT),oe=new bc().fromArray(ie),se=new bc().fromArray(ae);function ce(t,n,r,i){let a=new Uint8Array(4),o=e.createTexture();e.bindTexture(t,o),e.texParameteri(t,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(t,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let o=0;o<r;o++)t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY?e.texImage3D(n,0,e.RGBA,1,1,i,0,e.RGBA,e.UNSIGNED_BYTE,a):e.texImage2D(n+o,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,a);return o}let P={};P[e.TEXTURE_2D]=ce(e.TEXTURE_2D,e.TEXTURE_2D,1),P[e.TEXTURE_CUBE_MAP]=ce(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),P[e.TEXTURE_2D_ARRAY]=ce(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),P[e.TEXTURE_3D]=ce(e.TEXTURE_3D,e.TEXTURE_3D,1,1),a.setClear(0,0,0,1),o.setClear(1),s.setClear(0),le(e.DEPTH_TEST),o.setFunc(3),ve(!1),ye(1),le(e.CULL_FACE),ge(0);function le(t){u[t]!==!0&&(e.enable(t),u[t]=!0)}function ue(t){u[t]!==!1&&(e.disable(t),u[t]=!1)}function de(t,n){return f[t]!==n&&(e.bindFramebuffer(t,n),f[t]=n,t===e.DRAW_FRAMEBUFFER&&(f[e.FRAMEBUFFER]=n),t===e.FRAMEBUFFER&&(f[e.DRAW_FRAMEBUFFER]=n),!0)}function fe(t,n){let r=m,i=!1;if(t){r=p.get(n),r===void 0&&(r=[],p.set(n,r));let a=t.textures;if(r.length!==a.length||r[0]!==e.COLOR_ATTACHMENT0){for(let t=0,n=a.length;t<n;t++)r[t]=e.COLOR_ATTACHMENT0+t;r.length=a.length,i=!0}}else r[0]!==e.BACK&&(r[0]=e.BACK,i=!0);i&&e.drawBuffers(r)}function pe(t){return h!==t&&(e.useProgram(t),h=t,!0)}let me={100:e.FUNC_ADD,101:e.FUNC_SUBTRACT,102:e.FUNC_REVERSE_SUBTRACT};me[103]=e.MIN,me[104]=e.MAX;let he={200:e.ZERO,201:e.ONE,202:e.SRC_COLOR,204:e.SRC_ALPHA,210:e.SRC_ALPHA_SATURATE,208:e.DST_COLOR,206:e.DST_ALPHA,203:e.ONE_MINUS_SRC_COLOR,205:e.ONE_MINUS_SRC_ALPHA,209:e.ONE_MINUS_DST_COLOR,207:e.ONE_MINUS_DST_ALPHA,211:e.CONSTANT_COLOR,212:e.ONE_MINUS_CONSTANT_COLOR,213:e.CONSTANT_ALPHA,214:e.ONE_MINUS_CONSTANT_ALPHA};function ge(t,n,r,i,a,o,s,c,l,u){if(t===0)g===!0&&(ue(e.BLEND),g=!1);else if(g===!1&&(le(e.BLEND),g=!0),t!==5){if(t!==_||u!==E){if((v!==100||x!==100)&&(e.blendEquation(e.FUNC_ADD),v=100,x=100),u)switch(t){case 1:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFunc(e.ONE,e.ONE);break;case 3:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case 4:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:J(`WebGLState: Invalid blending: `,t)}else switch(t){case 1:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case 3:J(`WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true`);break;case 4:J(`WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`);break;default:J(`WebGLState: Invalid blending: `,t)}y=null,b=null,S=null,C=null,w.set(0,0,0),T=0,_=t,E=u}}else a||=n,o||=r,s||=i,(n!==v||a!==x)&&(e.blendEquationSeparate(me[n],me[a]),v=n,x=a),(r!==y||i!==b||o!==S||s!==C)&&(e.blendFuncSeparate(he[r],he[i],he[o],he[s]),y=r,b=i,S=o,C=s),(c.equals(w)===!1||l!==T)&&(e.blendColor(c.r,c.g,c.b,l),w.copy(c),T=l),_=t,E=!1}function _e(t,n){t.side===2?ue(e.CULL_FACE):le(e.CULL_FACE);let r=t.side===1;n&&(r=!r),ve(r),t.blending===1&&t.transparent===!1?ge(0):ge(t.blending,t.blendEquation,t.blendSrc,t.blendDst,t.blendEquationAlpha,t.blendSrcAlpha,t.blendDstAlpha,t.blendColor,t.blendAlpha,t.premultipliedAlpha),o.setFunc(t.depthFunc),o.setTest(t.depthTest),o.setMask(t.depthWrite),a.setMask(t.colorWrite);let i=t.stencilWrite;s.setTest(i),i&&(s.setMask(t.stencilWriteMask),s.setFunc(t.stencilFunc,t.stencilRef,t.stencilFuncMask),s.setOp(t.stencilFail,t.stencilZFail,t.stencilZPass)),xe(t.polygonOffset,t.polygonOffsetFactor,t.polygonOffsetUnits),t.alphaToCoverage===!0?le(e.SAMPLE_ALPHA_TO_COVERAGE):ue(e.SAMPLE_ALPHA_TO_COVERAGE)}function ve(t){D!==t&&(t?e.frontFace(e.CW):e.frontFace(e.CCW),D=t)}function ye(t){t===0?ue(e.CULL_FACE):(le(e.CULL_FACE),t!==O&&(t===1?e.cullFace(e.BACK):t===2?e.cullFace(e.FRONT):e.cullFace(e.FRONT_AND_BACK))),O=t}function be(t){t!==k&&(M&&e.lineWidth(t),k=t)}function xe(t,n,r){t?(le(e.POLYGON_OFFSET_FILL),(A!==n||j!==r)&&(A=n,j=r,o.getReversed()&&(n=-n,r=-r),e.polygonOffset(n,r))):ue(e.POLYGON_OFFSET_FILL)}function Se(t){t?le(e.SCISSOR_TEST):ue(e.SCISSOR_TEST)}function Ce(t){t===void 0&&(t=e.TEXTURE0+ee-1),ne!==t&&(e.activeTexture(t),ne=t)}function F(t,n,r){r===void 0&&(r=ne===null?e.TEXTURE0+ee-1:ne);let i=re[r];i===void 0&&(i={type:void 0,texture:void 0},re[r]=i),(i.type!==t||i.texture!==n)&&(ne!==r&&(e.activeTexture(r),ne=r),e.bindTexture(t,n||P[t]),i.type=t,i.texture=n)}function we(){let t=re[ne];t!==void 0&&t.type!==void 0&&(e.bindTexture(t.type,null),t.type=void 0,t.texture=void 0)}function Te(){try{e.compressedTexImage2D(...arguments)}catch(e){J(`WebGLState:`,e)}}function Ee(){try{e.compressedTexImage3D(...arguments)}catch(e){J(`WebGLState:`,e)}}function I(){try{e.texSubImage2D(...arguments)}catch(e){J(`WebGLState:`,e)}}function De(){try{e.texSubImage3D(...arguments)}catch(e){J(`WebGLState:`,e)}}function L(){try{e.compressedTexSubImage2D(...arguments)}catch(e){J(`WebGLState:`,e)}}function R(){try{e.compressedTexSubImage3D(...arguments)}catch(e){J(`WebGLState:`,e)}}function Oe(){try{e.texStorage2D(...arguments)}catch(e){J(`WebGLState:`,e)}}function ke(){try{e.texStorage3D(...arguments)}catch(e){J(`WebGLState:`,e)}}function Ae(){try{e.texImage2D(...arguments)}catch(e){J(`WebGLState:`,e)}}function je(){try{e.texImage3D(...arguments)}catch(e){J(`WebGLState:`,e)}}function Me(t){return d[t]===void 0?e.getParameter(t):d[t]}function Ne(t,n){d[t]!==n&&(e.pixelStorei(t,n),d[t]=n)}function Pe(t){oe.equals(t)===!1&&(e.scissor(t.x,t.y,t.z,t.w),oe.copy(t))}function Fe(t){se.equals(t)===!1&&(e.viewport(t.x,t.y,t.z,t.w),se.copy(t))}function Ie(t,n){let r=l.get(n);r===void 0&&(r=new WeakMap,l.set(n,r));let i=r.get(t);i===void 0&&(i=e.getUniformBlockIndex(n,t.name),e.uniformBlockBinding(n,i,i),r.set(t,i))}function Le(t,n,r){let i=l.get(n).get(t);c[i]!==r&&(e.bindBufferBase(e.UNIFORM_BUFFER,i,r),c[i]=r)}function z(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),o.setReversed(!1),e.clearDepth(1),e.stencilMask(4294967295),e.stencilFunc(e.ALWAYS,0,4294967295),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),u={},d={},ne=null,re={},f={},c={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new ol(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,j=null,oe.set(0,0,e.canvas.width,e.canvas.height),se.set(0,0,e.canvas.width,e.canvas.height),a.reset(),o.reset(),s.reset()}return{buffers:{color:a,depth:o,stencil:s},enable:le,disable:ue,bindFramebuffer:de,drawBuffers:fe,useProgram:pe,setBlending:ge,setMaterial:_e,setFlipSided:ve,setCullFace:ye,setLineWidth:be,setPolygonOffset:xe,setScissorTest:Se,activeTexture:Ce,bindTexture:F,unbindTexture:we,compressedTexImage2D:Te,compressedTexImage3D:Ee,texImage2D:Ae,texImage3D:je,pixelStorei:Ne,getParameter:Me,updateUBOMapping:Ie,uniformBlockBinding:Le,texStorage2D:Oe,texStorage3D:ke,texSubImage2D:I,texSubImage3D:De,compressedTexSubImage2D:L,compressedTexSubImage3D:R,scissor:Pe,viewport:Fe,reset:z}}function Eh(e,t,n,r,i,a,o){let s=t.has(`WEBGL_multisampled_render_to_texture`)?t.get(`WEBGL_multisampled_render_to_texture`):null,c=typeof navigator>`u`?!1:/OculusBrowser/g.test(navigator.userAgent),l=new tc,u=new WeakMap,d=new Set,f,p=new WeakMap,m=new Set,h=new FinalizationRegistry(e=>m.delete(e)),g=!1;try{g=typeof OffscreenCanvas<`u`&&new OffscreenCanvas(1,1).getContext(`2d`)!==null}catch{}function _(e,t){return g?new OffscreenCanvas(e,t):ys(`canvas`)}function v(e,t,n){let r=1,i=Oe(e);if((i.width>n||i.height>n)&&(r=n/Math.max(i.width,i.height)),r<1){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap||typeof VideoFrame<`u`&&e instanceof VideoFrame){let n=Math.floor(r*i.width),a=Math.floor(r*i.height);f===void 0&&(f=_(n,a));let o=t?_(n,a):f;return o.width=n,o.height=a,o.getContext(`2d`).drawImage(e,0,0,n,a),q(`WebGLRenderer: Texture has been resized from (`+i.width+`x`+i.height+`) to (`+n+`x`+a+`).`),o}return`data`in e&&q(`WebGLRenderer: Image in DataTexture is too big (`+i.width+`x`+i.height+`).`),e}return e}function y(e){return e.generateMipmaps}function b(t){e.generateMipmap(t)}function x(t){return t.isWebGLCubeRenderTarget?e.TEXTURE_CUBE_MAP:t.isWebGL3DRenderTarget?e.TEXTURE_3D:t.isWebGLArrayRenderTarget||t.isCompressedArrayTexture?e.TEXTURE_2D_ARRAY:e.TEXTURE_2D}function S(n,r,i,a,o,s=!1){if(n!==null){if(e[n]!==void 0)return e[n];q(`WebGLRenderer: Attempt to use non-existing WebGL internal format '`+n+`'`)}let c;a&&(c=t.get(`EXT_texture_norm16`),c||q(`WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension`));let l=r;if(r===e.RED&&(i===e.FLOAT&&(l=e.R32F),i===e.HALF_FLOAT&&(l=e.R16F),i===e.UNSIGNED_BYTE&&(l=e.R8),i===e.UNSIGNED_SHORT&&c&&(l=c.R16_EXT),i===e.SHORT&&c&&(l=c.R16_SNORM_EXT)),r===e.RED_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.R8UI),i===e.UNSIGNED_SHORT&&(l=e.R16UI),i===e.UNSIGNED_INT&&(l=e.R32UI),i===e.BYTE&&(l=e.R8I),i===e.SHORT&&(l=e.R16I),i===e.INT&&(l=e.R32I)),r===e.RG&&(i===e.FLOAT&&(l=e.RG32F),i===e.HALF_FLOAT&&(l=e.RG16F),i===e.UNSIGNED_BYTE&&(l=e.RG8),i===e.UNSIGNED_SHORT&&c&&(l=c.RG16_EXT),i===e.SHORT&&c&&(l=c.RG16_SNORM_EXT)),r===e.RG_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RG8UI),i===e.UNSIGNED_SHORT&&(l=e.RG16UI),i===e.UNSIGNED_INT&&(l=e.RG32UI),i===e.BYTE&&(l=e.RG8I),i===e.SHORT&&(l=e.RG16I),i===e.INT&&(l=e.RG32I)),r===e.RGB_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGB8UI),i===e.UNSIGNED_SHORT&&(l=e.RGB16UI),i===e.UNSIGNED_INT&&(l=e.RGB32UI),i===e.BYTE&&(l=e.RGB8I),i===e.SHORT&&(l=e.RGB16I),i===e.INT&&(l=e.RGB32I)),r===e.RGBA_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGBA8UI),i===e.UNSIGNED_SHORT&&(l=e.RGBA16UI),i===e.UNSIGNED_INT&&(l=e.RGBA32UI),i===e.BYTE&&(l=e.RGBA8I),i===e.SHORT&&(l=e.RGBA16I),i===e.INT&&(l=e.RGBA32I)),r===e.RGB&&(i===e.UNSIGNED_SHORT&&c&&(l=c.RGB16_EXT),i===e.SHORT&&c&&(l=c.RGB16_SNORM_EXT),i===e.UNSIGNED_INT_5_9_9_9_REV&&(l=e.RGB9_E5),i===e.UNSIGNED_INT_10F_11F_11F_REV&&(l=e.R11F_G11F_B10F)),r===e.RGBA){let t=s?ds:lc.getTransfer(o);i===e.FLOAT&&(l=e.RGBA32F),i===e.HALF_FLOAT&&(l=e.RGBA16F),i===e.UNSIGNED_BYTE&&(l=t===`srgb`?e.SRGB8_ALPHA8:e.RGBA8),i===e.UNSIGNED_SHORT&&c&&(l=c.RGBA16_EXT),i===e.SHORT&&c&&(l=c.RGBA16_SNORM_EXT),i===e.UNSIGNED_SHORT_4_4_4_4&&(l=e.RGBA4),i===e.UNSIGNED_SHORT_5_5_5_1&&(l=e.RGB5_A1)}return(l===e.R16F||l===e.R32F||l===e.RG16F||l===e.RG32F||l===e.RGBA16F||l===e.RGBA32F)&&t.get(`EXT_color_buffer_float`),l}function C(t,n){let r;return t?n===null||n===1014||n===1020?r=e.DEPTH24_STENCIL8:n===1015?r=e.DEPTH32F_STENCIL8:n===1012&&(r=e.DEPTH24_STENCIL8,q(`DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.`)):n===null||n===1014||n===1020?r=e.DEPTH_COMPONENT24:n===1015?r=e.DEPTH_COMPONENT32F:n===1012&&(r=e.DEPTH_COMPONENT16),r}function w(e,t){return y(e)===!0||e.isFramebufferTexture&&e.minFilter!==1003&&e.minFilter!==1006?Math.log2(Math.max(t.width,t.height))+1:e.mipmaps.length>0?e.mipmaps.length:e.isCompressedTexture&&Array.isArray(e.image)?t.mipmaps.length:1}function T(e){let t=new WeakRef(e);r.get(e).__ref=t,m.add(t),h.register(e,t,t)}function E(e){let t=r.get(e).__ref;t!==void 0&&(m.delete(t),h.unregister(t))}function D(e){k(e.target)}function O(e){A(e.target)}function k(e){e.removeEventListener(`dispose`,D),E(e),ee(e),e.isVideoTexture&&u.delete(e),e.isHTMLTexture&&d.delete(e)}function A(e){e.removeEventListener(`dispose`,O),E(e),N(e)}function j(){for(let e of m){let t=e.deref();t!==void 0&&(t.isRenderTarget===!0?A(t):k(t))}m.clear(),d.clear()}function ee(e){let t=r.get(e);if(t.__webglInit===void 0)return;let n=e.source,i=p.get(n);if(i){let r=i[t.__cacheKey];r.usedTimes--,r.usedTimes===0&&M(e),Object.keys(i).length===0&&p.delete(n)}r.remove(e)}function M(t){let n=r.get(t);e.deleteTexture(n.__webglTexture);let i=t.source,a=p.get(i);delete a[n.__cacheKey],o.memory.textures--}function N(t){let n=r.get(t);n.__depthDisposeCallback&&n.__depthDisposeCallback();let i=t.depthTexture;if(i&&i.renderTarget===t&&k(i),t.isWebGLCubeRenderTarget)for(let t=0;t<6;t++){if(Array.isArray(n.__webglFramebuffer[t]))for(let r=0;r<n.__webglFramebuffer[t].length;r++)e.deleteFramebuffer(n.__webglFramebuffer[t][r]);else e.deleteFramebuffer(n.__webglFramebuffer[t]);n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer[t])}else{if(Array.isArray(n.__webglFramebuffer))for(let t=0;t<n.__webglFramebuffer.length;t++)e.deleteFramebuffer(n.__webglFramebuffer[t]);else e.deleteFramebuffer(n.__webglFramebuffer);if(n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer),n.__webglMultisampledFramebuffer&&e.deleteFramebuffer(n.__webglMultisampledFramebuffer),n.__webglColorRenderbuffer)for(let t=0;t<n.__webglColorRenderbuffer.length;t++)n.__webglColorRenderbuffer[t]&&e.deleteRenderbuffer(n.__webglColorRenderbuffer[t]);n.__webglDepthRenderbuffer&&e.deleteRenderbuffer(n.__webglDepthRenderbuffer)}let a=t.textures;for(let t=0,n=a.length;t<n;t++){let n=r.get(a[t]);n.__webglTexture&&(e.deleteTexture(n.__webglTexture),o.memory.textures--),r.remove(a[t])}r.remove(t)}let te=0;function ne(){te=0}function re(){return te}function ie(e){te=e}function ae(){let e=te;return e>=i.maxTextures&&q(`WebGLTextures: Trying to use `+(e+1)+` texture units while this GPU supports only `+i.maxTextures),te+=1,e}function oe(e){let t=[];return t.push(e.wrapS),t.push(e.wrapT),t.push(e.wrapR||0),t.push(e.magFilter),t.push(e.minFilter),t.push(e.anisotropy),t.push(e.internalFormat),t.push(e.format),t.push(e.type),t.push(e.generateMipmaps),t.push(e.mipmapsAutoUpdate),t.push(e.premultiplyAlpha),t.push(e.flipY),t.push(e.unpackAlignment),t.push(e.colorSpace),t.join()}function se(t,i){let a=r.get(t);if(t.isVideoTexture&&L(t),t.isRenderTargetTexture===!1&&t.isExternalTexture!==!0&&t.version>0&&a.__version!==t.version){let e=t.image;if(e===null)q(`WebGLRenderer: Texture marked for update but no image data found.`);else if(e.complete===!1)q(`WebGLRenderer: Texture marked for update but image is incomplete`);else{_e(a,t,i);return}}else t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null);n.bindTexture(e.TEXTURE_2D,a.__webglTexture,e.TEXTURE0+i)}function ce(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?_e(a,t,i):(t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null),n.bindTexture(e.TEXTURE_2D_ARRAY,a.__webglTexture,e.TEXTURE0+i))}function P(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?_e(a,t,i):n.bindTexture(e.TEXTURE_3D,a.__webglTexture,e.TEXTURE0+i)}function le(t,i){let a=r.get(t);t.version>0&&a.__version!==t.version?ve(a,t,i):n.bindTexture(e.TEXTURE_CUBE_MAP,a.__webglTexture,e.TEXTURE0+i)}let ue={[Ba]:e.REPEAT,[Va]:e.CLAMP_TO_EDGE,[Ha]:e.MIRRORED_REPEAT},de={[Ua]:e.NEAREST,[Wa]:e.NEAREST_MIPMAP_NEAREST,[Ga]:e.NEAREST_MIPMAP_LINEAR,[Ka]:e.LINEAR,[qa]:e.LINEAR_MIPMAP_NEAREST,[Ja]:e.LINEAR_MIPMAP_LINEAR},fe={512:e.NEVER,519:e.ALWAYS,513:e.LESS,515:e.LEQUAL,514:e.EQUAL,518:e.GEQUAL,516:e.GREATER,517:e.NOTEQUAL};function pe(n,a){if(a.type===1015&&t.has(`OES_texture_float_linear`)===!1&&(a.magFilter===1006||a.magFilter===1007||a.magFilter===1005||a.magFilter===1008||a.minFilter===1006||a.minFilter===1007||a.minFilter===1005||a.minFilter===1008)&&q(`WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.`),e.texParameteri(n,e.TEXTURE_WRAP_S,ue[a.wrapS]),e.texParameteri(n,e.TEXTURE_WRAP_T,ue[a.wrapT]),(n===e.TEXTURE_3D||n===e.TEXTURE_2D_ARRAY)&&e.texParameteri(n,e.TEXTURE_WRAP_R,ue[a.wrapR]),e.texParameteri(n,e.TEXTURE_MAG_FILTER,de[a.magFilter]),e.texParameteri(n,e.TEXTURE_MIN_FILTER,de[a.minFilter]),a.compareFunction&&(e.texParameteri(n,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(n,e.TEXTURE_COMPARE_FUNC,fe[a.compareFunction])),t.has(`EXT_texture_filter_anisotropic`)===!0){if(a.magFilter===1003||a.minFilter!==1005&&a.minFilter!==1008||a.type===1015&&t.has(`OES_texture_float_linear`)===!1)return;if(a.anisotropy>1||r.get(a).__currentAnisotropy){let o=t.get(`EXT_texture_filter_anisotropic`);e.texParameterf(n,o.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(a.anisotropy,i.getMaxAnisotropy())),r.get(a).__currentAnisotropy=a.anisotropy}}}function me(t,n){let r=!1;t.__webglInit===void 0&&(t.__webglInit=!0,n.addEventListener(`dispose`,D),T(n));let i=n.source,a=p.get(i);a===void 0&&(a={},p.set(i,a));let s=oe(n);if(s!==t.__cacheKey){a[s]===void 0&&(a[s]={texture:e.createTexture(),usedTimes:0},o.memory.textures++,r=!0),a[s].usedTimes++;let i=a[t.__cacheKey];i!==void 0&&(a[t.__cacheKey].usedTimes--,i.usedTimes===0&&M(n)),t.__cacheKey=s,t.__webglTexture=a[s].texture}return r}function he(e,t,n){return Math.floor(Math.floor(e/n)/t)}function ge(t,r,i,a){let o=t.updateRanges;if(o.length===0)n.texSubImage2D(e.TEXTURE_2D,0,0,0,r.width,r.height,i,a,r.data);else{o.sort((e,t)=>e.start-t.start);let s=0;for(let e=1;e<o.length;e++){let t=o[s],n=o[e],i=t.start+t.count,a=he(n.start,r.width,4),c=he(t.start,r.width,4);n.start<=i+1&&a===c&&he(n.start+n.count-1,r.width,4)===a?t.count=Math.max(t.count,n.start+n.count-t.start):(++s,o[s]=n)}o.length=s+1;let c=n.getParameter(e.UNPACK_ROW_LENGTH),l=n.getParameter(e.UNPACK_SKIP_PIXELS),u=n.getParameter(e.UNPACK_SKIP_ROWS);n.pixelStorei(e.UNPACK_ROW_LENGTH,r.width);for(let t=0,s=o.length;t<s;t++){let s=o[t],c=Math.floor(s.start/4),l=Math.ceil(s.count/4),u=c%r.width,d=Math.floor(c/r.width),f=l;n.pixelStorei(e.UNPACK_SKIP_PIXELS,u),n.pixelStorei(e.UNPACK_SKIP_ROWS,d),n.texSubImage2D(e.TEXTURE_2D,0,u,d,f,1,i,a,r.data)}t.clearUpdateRanges(),n.pixelStorei(e.UNPACK_ROW_LENGTH,c),n.pixelStorei(e.UNPACK_SKIP_PIXELS,l),n.pixelStorei(e.UNPACK_SKIP_ROWS,u)}}function _e(t,o,s){let c=e.TEXTURE_2D;(o.isDataArrayTexture||o.isCompressedArrayTexture)&&(c=e.TEXTURE_2D_ARRAY),o.isData3DTexture&&(c=e.TEXTURE_3D);let l=me(t,o),u=o.source;n.bindTexture(c,t.__webglTexture,e.TEXTURE0+s);let f=r.get(u);if(u.version!==f.__version||l===!0){if(n.activeTexture(e.TEXTURE0+s),!(typeof ImageBitmap<`u`&&o.image instanceof ImageBitmap)){let t=lc.getPrimaries(lc.workingColorSpace),r=o.colorSpace===``?null:lc.getPrimaries(o.colorSpace),i=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,i)}n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment);let t=v(o.image,!1,i.maxTextureSize);t=R(o,t);let r=a.convert(o.format,o.colorSpace),p=a.convert(o.type),m=S(o.internalFormat,r,p,o.normalized,o.colorSpace,o.isVideoTexture);pe(c,o);let h,g=o.mipmaps,_=o.isVideoTexture!==!0,x=f.__version===void 0||l===!0,T=u.dataReady,E=w(o,t);if(o.isDepthTexture)m=C(o.format===po,o.type),x&&(_?n.texStorage2D(e.TEXTURE_2D,1,m,t.width,t.height):n.texImage2D(e.TEXTURE_2D,0,m,t.width,t.height,0,r,p,null));else if(o.isDataTexture){if(g.length>0){_&&x&&n.texStorage2D(e.TEXTURE_2D,E,m,g[0].width,g[0].height);for(let t=0,i=g.length;t<i;t++)h=g[t],_?T&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,r,p,h.data);o.generateMipmaps=!1}else _?(x&&n.texStorage2D(e.TEXTURE_2D,E,m,t.width,t.height),T&&ge(o,t,r,p)):n.texImage2D(e.TEXTURE_2D,0,m,t.width,t.height,0,r,p,t.data)}else if(o.isCompressedTexture){if(o.isCompressedArrayTexture){_&&x&&n.texStorage3D(e.TEXTURE_2D_ARRAY,E,m,g[0].width,g[0].height,t.depth);for(let i=0,a=g.length;i<a;i++)if(h=g[i],o.format!==1023){if(r!==null){if(_){if(T){if(o.layerUpdates.size>0){let t=Of(h.width,h.height,o.format,o.type);for(let a of o.layerUpdates){let o=h.data.subarray(a*t/h.data.BYTES_PER_ELEMENT,(a+1)*t/h.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,a,h.width,h.height,1,r,o)}}else n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,0,h.width,h.height,t.depth,r,h.data)}}else n.compressedTexImage3D(e.TEXTURE_2D_ARRAY,i,m,h.width,h.height,t.depth,0,h.data,0,0)}else q(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`)}else _?T&&n.texSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,0,h.width,h.height,t.depth,r,p,h.data):n.texImage3D(e.TEXTURE_2D_ARRAY,i,m,h.width,h.height,t.depth,0,r,p,h.data);o.layerUpdates.size>0&&o.clearLayerUpdates()}else{_&&x&&n.texStorage2D(e.TEXTURE_2D,E,m,g[0].width,g[0].height);for(let t=0,i=g.length;t<i;t++)h=g[t],o.format===1023?_?T&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,r,p,h.data):r===null?q(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`):_?T&&n.compressedTexSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,h.data):n.compressedTexImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,h.data)}}else if(o.isDataArrayTexture){if(_){if(x&&n.texStorage3D(e.TEXTURE_2D_ARRAY,E,m,t.width,t.height,t.depth),T){if(o.layerUpdates.size>0){let i=Of(t.width,t.height,o.format,o.type);for(let a of o.layerUpdates){let o=t.data.subarray(a*i/t.data.BYTES_PER_ELEMENT,(a+1)*i/t.data.BYTES_PER_ELEMENT);n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,a,t.width,t.height,1,r,p,o)}o.clearLayerUpdates()}else n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,0,t.width,t.height,t.depth,r,p,t.data)}}else n.texImage3D(e.TEXTURE_2D_ARRAY,0,m,t.width,t.height,t.depth,0,r,p,t.data)}else if(o.isData3DTexture)_?(x&&n.texStorage3D(e.TEXTURE_3D,E,m,t.width,t.height,t.depth),T&&n.texSubImage3D(e.TEXTURE_3D,0,0,0,0,t.width,t.height,t.depth,r,p,t.data)):n.texImage3D(e.TEXTURE_3D,0,m,t.width,t.height,t.depth,0,r,p,t.data);else if(o.isFramebufferTexture){if(x){if(_)n.texStorage2D(e.TEXTURE_2D,E,m,t.width,t.height);else{let i=t.width,a=t.height;for(let t=0;t<E;t++)n.texImage2D(e.TEXTURE_2D,t,m,i,a,0,r,p,null),i>>=1,a>>=1}}}else if(o.isHTMLTexture){if(`texElementImage2D`in e){let n=e.canvas;if(n.hasAttribute(`layoutsubtree`)||n.setAttribute(`layoutsubtree`,`true`),t.parentNode!==n){n.appendChild(t),d.add(o),n.onpaint=e=>{let t=e.changedElements;for(let e of d)t.includes(e.image)&&(e.needsUpdate=!0)},n.requestPaint();return}if(e.texElementImage2D.length===3)e.texElementImage2D(e.TEXTURE_2D,e.RGBA8,t);else{let n=e.RGBA,r=e.RGBA,i=e.UNSIGNED_BYTE;e.texElementImage2D(e.TEXTURE_2D,0,n,r,i,t)}e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}}else if(g.length>0){if(_&&x){let t=Oe(g[0]);n.texStorage2D(e.TEXTURE_2D,E,m,t.width,t.height)}for(let t=0,i=g.length;t<i;t++)h=g[t],_?T&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,r,p,h):n.texImage2D(e.TEXTURE_2D,t,m,r,p,h);o.generateMipmaps=!1}else if(_){if(x){let r=Oe(t);n.texStorage2D(e.TEXTURE_2D,E,m,r.width,r.height)}T&&n.texSubImage2D(e.TEXTURE_2D,0,0,0,r,p,t)}else n.texImage2D(e.TEXTURE_2D,0,m,r,p,t);y(o)&&o.mipmapsAutoUpdate===!0&&b(c),f.__version=u.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function ve(t,o,s){if(o.image.length!==6)return;let c=me(t,o),l=o.source;n.bindTexture(e.TEXTURE_CUBE_MAP,t.__webglTexture,e.TEXTURE0+s);let u=r.get(l);if(l.version!==u.__version||c===!0){n.activeTexture(e.TEXTURE0+s);let t=lc.getPrimaries(lc.workingColorSpace),r=o.colorSpace===``?null:lc.getPrimaries(o.colorSpace),d=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,d);let f=o.isCompressedTexture||o.image[0].isCompressedTexture,p=o.image[0]&&o.image[0].isDataTexture,m=[];for(let e=0;e<6;e++)!f&&!p?m[e]=v(o.image[e],!0,i.maxCubemapSize):m[e]=p?o.image[e].image:o.image[e],m[e]=R(o,m[e]);let h=m[0],g=a.convert(o.format,o.colorSpace),_=a.convert(o.type),x=S(o.internalFormat,g,_,o.normalized,o.colorSpace),T=o.isVideoTexture!==!0,E=u.__version===void 0||c===!0,D=l.dataReady,O=w(o,h);pe(e.TEXTURE_CUBE_MAP,o);let k;if(o.isDepthTexture){if(x=C(o.format===po,o.type),E){if(T)n.texStorage2D(e.TEXTURE_CUBE_MAP,1,x,h.width,h.height);else for(let t=0;t<6;t++)n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,h.width,h.height,0,g,_,null)}}else if(f){T&&E&&n.texStorage2D(e.TEXTURE_CUBE_MAP,O,x,h.width,h.height);for(let t=0;t<6;t++){k=m[t].mipmaps;for(let r=0;r<k.length;r++){let i=k[r];o.format===1023?T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,x,i.width,i.height,0,g,_,i.data):g===null?q(`WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()`):T?D&&n.compressedTexSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,i.data):n.compressedTexImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,x,i.width,i.height,0,i.data)}}}else{if(k=o.mipmaps,T&&E){k.length>0&&O++;let t=Oe(m[0]);n.texStorage2D(e.TEXTURE_CUBE_MAP,O,x,t.width,t.height)}for(let t=0;t<6;t++)if(p){T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,m[t].width,m[t].height,g,_,m[t].data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,m[t].width,m[t].height,0,g,_,m[t].data);for(let r=0;r<k.length;r++){let i=k[r].image[t].image;T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,x,i.width,i.height,0,g,_,i.data)}}else{T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,g,_,m[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,g,_,m[t]);for(let r=0;r<k.length;r++){let i=k[r];T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,g,_,i.image[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,x,g,_,i.image[t])}}}y(o)&&o.mipmapsAutoUpdate===!0&&b(e.TEXTURE_CUBE_MAP),u.__version=l.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function ye(t,i,o,c,l,u){let d=a.convert(o.format,o.colorSpace),f=a.convert(o.type),p=S(o.internalFormat,d,f,o.normalized,o.colorSpace),m=r.get(i),h=r.get(o);if(h.__renderTarget=i,!m.__hasExternalTextures){let t=Math.max(1,i.width>>u),r=Math.max(1,i.height>>u);l===e.TEXTURE_3D||l===e.TEXTURE_2D_ARRAY?n.texImage3D(l,u,p,t,r,i.depth,0,d,f,null):n.texImage2D(l,u,p,t,r,0,d,f,null)}n.bindFramebuffer(e.FRAMEBUFFER,t),De(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,c,l,h.__webglTexture,0,I(i)):(l===e.TEXTURE_2D||l>=e.TEXTURE_CUBE_MAP_POSITIVE_X&&l<=e.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&e.framebufferTexture2D(e.FRAMEBUFFER,c,l,h.__webglTexture,u),n.bindFramebuffer(e.FRAMEBUFFER,null)}function be(t,n,r){if(e.bindRenderbuffer(e.RENDERBUFFER,t),n.depthBuffer){let i=n.depthTexture,a=i&&i.isDepthTexture?i.type:null,o=C(n.stencilBuffer,a),c=n.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;De(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,I(n),o,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,I(n),o,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,o,n.width,n.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,c,e.RENDERBUFFER,t)}else{let t=n.textures;for(let i=0;i<t.length;i++){let o=t[i],c=a.convert(o.format,o.colorSpace),l=a.convert(o.type),u=S(o.internalFormat,c,l,o.normalized,o.colorSpace);De(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,I(n),u,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,I(n),u,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,u,n.width,n.height)}}e.bindRenderbuffer(e.RENDERBUFFER,null)}function xe(t,i,a){let o=i.isWebGLCubeRenderTarget===!0;if(n.bindFramebuffer(e.FRAMEBUFFER,t),!(i.depthTexture&&i.depthTexture.isDepthTexture))throw Error(`THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.`);let c=r.get(i.depthTexture);c.__renderTarget=i;let l=o?i.depthTexture.image[0]:i.depthTexture.image;c.__webglTexture&&l.width===i.width&&l.height===i.height||(l.width=i.width,l.height=i.height,i.depthTexture.needsUpdate=!0),o?le(i.depthTexture,0):se(i.depthTexture,0);let u=c.__webglTexture,d=I(i),f=o?e.TEXTURE_CUBE_MAP_POSITIVE_X+a:e.TEXTURE_2D,p=i.depthTexture.format===1027?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(i.depthTexture.format===1026)De(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else if(i.depthTexture.format===1027)De(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else throw Error(`THREE.WebGLTextures: Unknown depthTexture format.`)}function Se(t){let i=r.get(t),a=t.isWebGLCubeRenderTarget===!0;if(i.__boundDepthTexture!==t.depthTexture){let e=t.depthTexture;if(i.__depthDisposeCallback&&i.__depthDisposeCallback(),e){let t=()=>{delete i.__boundDepthTexture,delete i.__depthDisposeCallback,e.removeEventListener(`dispose`,t)};e.addEventListener(`dispose`,t),i.__depthDisposeCallback=t}i.__boundDepthTexture=e}if(t.depthTexture&&!i.__autoAllocateDepthBuffer){if(a)for(let e=0;e<6;e++)xe(i.__webglFramebuffer[e],t,e);else t.texture.mipmaps.length>0?xe(i.__webglFramebuffer[0],t,0):xe(i.__webglFramebuffer,t,0)}else if(a){i.__webglDepthbuffer=[];for(let r=0;r<6;r++)if(n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[r]),i.__webglDepthbuffer[r]===void 0)i.__webglDepthbuffer[r]=e.createRenderbuffer(),be(i.__webglDepthbuffer[r],t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,a=i.__webglDepthbuffer[r];e.bindRenderbuffer(e.RENDERBUFFER,a),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,a)}}else if(t.texture.mipmaps.length>0?n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[0]):n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer),i.__webglDepthbuffer===void 0)i.__webglDepthbuffer=e.createRenderbuffer(),be(i.__webglDepthbuffer,t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,r=i.__webglDepthbuffer;e.bindRenderbuffer(e.RENDERBUFFER,r),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,r)}n.bindFramebuffer(e.FRAMEBUFFER,null)}function Ce(t,n,i){let a=r.get(t);n!==void 0&&ye(a.__webglFramebuffer,t,t.texture,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,0),i!==void 0&&Se(t)}function F(t){let i=t.texture,s=r.get(t),c=r.get(i);t.addEventListener(`dispose`,O),T(t);let l=t.textures,u=t.isWebGLCubeRenderTarget===!0,d=l.length>1;if(d||(c.__webglTexture===void 0&&(c.__webglTexture=e.createTexture()),c.__version=i.version,o.memory.textures++),u){s.__webglFramebuffer=[];for(let t=0;t<6;t++)if(i.mipmaps.length>0){s.__webglFramebuffer[t]=[];for(let n=0;n<i.mipmaps.length;n++)s.__webglFramebuffer[t][n]=e.createFramebuffer()}else s.__webglFramebuffer[t]=e.createFramebuffer()}else{if(i.mipmaps.length>0){s.__webglFramebuffer=[];for(let t=0;t<i.mipmaps.length;t++)s.__webglFramebuffer[t]=e.createFramebuffer()}else s.__webglFramebuffer=e.createFramebuffer();if(d)for(let t=0,n=l.length;t<n;t++){let n=r.get(l[t]);n.__webglTexture===void 0&&(n.__webglTexture=e.createTexture(),o.memory.textures++)}if(t.samples>0&&De(t)===!1){s.__webglMultisampledFramebuffer=e.createFramebuffer(),s.__webglColorRenderbuffer=[],n.bindFramebuffer(e.FRAMEBUFFER,s.__webglMultisampledFramebuffer);for(let n=0;n<l.length;n++){let r=l[n];s.__webglColorRenderbuffer[n]=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,s.__webglColorRenderbuffer[n]);let i=a.convert(r.format,r.colorSpace),o=a.convert(r.type),c=S(r.internalFormat,i,o,r.normalized,r.colorSpace,t.isXRRenderTarget===!0),u=I(t);e.renderbufferStorageMultisample(e.RENDERBUFFER,u,c,t.width,t.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+n,e.RENDERBUFFER,s.__webglColorRenderbuffer[n])}e.bindRenderbuffer(e.RENDERBUFFER,null),t.depthBuffer&&(s.__webglDepthRenderbuffer=e.createRenderbuffer(),be(s.__webglDepthRenderbuffer,t,!0)),n.bindFramebuffer(e.FRAMEBUFFER,null)}}if(u){n.bindTexture(e.TEXTURE_CUBE_MAP,c.__webglTexture),pe(e.TEXTURE_CUBE_MAP,i);for(let n=0;n<6;n++)if(i.mipmaps.length>0)for(let r=0;r<i.mipmaps.length;r++)ye(s.__webglFramebuffer[n][r],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,r);else ye(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,0);y(i)?b(e.TEXTURE_CUBE_MAP):i.mipmaps.length>0&&e.texParameteri(e.TEXTURE_CUBE_MAP,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}else if(d){for(let i=0,a=l.length;i<a;i++){let a=l[i],o=r.get(a),c=e.TEXTURE_2D;(t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(c=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(c,o.__webglTexture),pe(c,a),ye(s.__webglFramebuffer,t,a,e.COLOR_ATTACHMENT0+i,c,0),y(a)&&b(c)}n.unbindTexture()}else{let r=e.TEXTURE_2D;if((t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(r=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(r,c.__webglTexture),pe(r,i),i.mipmaps.length>0)for(let n=0;n<i.mipmaps.length;n++)ye(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,r,n);else ye(s.__webglFramebuffer,t,i,e.COLOR_ATTACHMENT0,r,0);y(i)?b(r):i.mipmaps.length>0&&e.texParameteri(r,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}t.depthBuffer&&Se(t)}function we(e){let t=e.textures;for(let i=0,a=t.length;i<a;i++){let a=t[i];if(y(a)&&a.mipmapsAutoUpdate===!0){let t=x(e),i=r.get(a).__webglTexture;n.bindTexture(t,i),b(t),n.unbindTexture()}}}let Te=[];function Ee(t){if(t.samples>0){if(De(t)===!1){let i=t.textures,a=t.width,o=t.height,s=e.COLOR_BUFFER_BIT,l=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,u=r.get(t),d=i.length>1;if(d)for(let t=0;t<i.length;t++)n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,null),n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,null,0);n.bindFramebuffer(e.READ_FRAMEBUFFER,u.__webglMultisampledFramebuffer),t.texture.mipmaps.length>0?n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer[0]):n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer);for(let n=0;n<i.length;n++){if(t.resolveDepthBuffer&&(t.depthBuffer&&(s|=e.DEPTH_BUFFER_BIT),t.stencilBuffer&&t.resolveStencilBuffer&&(s|=e.STENCIL_BUFFER_BIT)),d){e.framebufferRenderbuffer(e.READ_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,u.__webglColorRenderbuffer[n]);let t=r.get(i[n]).__webglTexture;e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0)}e.blitFramebuffer(0,0,a,o,0,0,a,o,s,e.NEAREST),c===!0&&(Te.length=0,Te.push(e.COLOR_ATTACHMENT0+n),t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&Te.push(l),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,Te))}if(n.bindFramebuffer(e.READ_FRAMEBUFFER,null),n.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),d)for(let t=0;t<i.length;t++){n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,u.__webglColorRenderbuffer[t]);let a=r.get(i[t]).__webglTexture;n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,a,0)}n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglMultisampledFramebuffer)}else if(t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&c){let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,[n])}}}function I(e){return Math.min(i.maxSamples,e.samples)}function De(e){let n=r.get(e);return e.samples>0&&t.has(`WEBGL_multisampled_render_to_texture`)===!0&&n.__useRenderToTexture!==!1}function L(e){let t=o.render.frame;u.get(e)!==t&&(u.set(e,t),e.update())}function R(e,t){let n=e.colorSpace,r=e.format,i=e.type;return e.isCompressedTexture===!0||e.isVideoTexture===!0||n!==`srgb-linear`&&n!==``&&(lc.getTransfer(n)===`srgb`?(r!==1023||i!==1009)&&q(`WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.`):J(`WebGLTextures: Unsupported texture color space:`,n)),t}function Oe(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement?(l.width=e.naturalWidth||e.width,l.height=e.naturalHeight||e.height):typeof VideoFrame<`u`&&e instanceof VideoFrame?(l.width=e.displayWidth,l.height=e.displayHeight):(l.width=e.width,l.height=e.height),l}this.allocateTextureUnit=ae,this.resetTextureUnits=ne,this.getTextureUnits=re,this.setTextureUnits=ie,this.setTexture2D=se,this.setTexture2DArray=ce,this.setTexture3D=P,this.setTextureCube=le,this.rebindTextures=Ce,this.setupRenderTarget=F,this.updateRenderTargetMipmap=we,this.updateMultisampleRenderTarget=Ee,this.setupDepthRenderbuffer=Se,this.setupFrameBufferTexture=ye,this.useMultisampledRTT=De,this.dispose=j}function Dh(e,t){function n(n,r=``){let i,a=lc.getTransfer(r);if(n===1009)return e.UNSIGNED_BYTE;if(n===1017)return e.UNSIGNED_SHORT_4_4_4_4;if(n===1018)return e.UNSIGNED_SHORT_5_5_5_1;if(n===35902)return e.UNSIGNED_INT_5_9_9_9_REV;if(n===35899)return e.UNSIGNED_INT_10F_11F_11F_REV;if(n===1010)return e.BYTE;if(n===1011)return e.SHORT;if(n===1012)return e.UNSIGNED_SHORT;if(n===1013)return e.INT;if(n===1014)return e.UNSIGNED_INT;if(n===1015)return e.FLOAT;if(n===1016)return e.HALF_FLOAT;if(n===1021)return e.ALPHA;if(n===1022)return e.RGB;if(n===1023)return e.RGBA;if(n===1026)return e.DEPTH_COMPONENT;if(n===1027)return e.DEPTH_STENCIL;if(n===1028)return e.RED;if(n===1029)return e.RED_INTEGER;if(n===1030)return e.RG;if(n===1031)return e.RG_INTEGER;if(n===1033)return e.RGBA_INTEGER;if(n===33776||n===33777||n===33778||n===33779){if(a===`srgb`){if(i=t.get(`WEBGL_compressed_texture_s3tc_srgb`),i!==null){if(n===33776)return i.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null}else if(i=t.get(`WEBGL_compressed_texture_s3tc`),i!==null){if(n===33776)return i.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null}if(n===35840||n===35841||n===35842||n===35843){if(i=t.get(`WEBGL_compressed_texture_pvrtc`),i!==null){if(n===35840)return i.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===35841)return i.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===35842)return i.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===35843)return i.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null}if(n===36196||n===37492||n===37496||n===37488||n===37489||n===37490||n===37491){if(i=t.get(`WEBGL_compressed_texture_etc`),i!==null){if(n===36196||n===37492)return a===`srgb`?i.COMPRESSED_SRGB8_ETC2:i.COMPRESSED_RGB8_ETC2;if(n===37496)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:i.COMPRESSED_RGBA8_ETC2_EAC;if(n===37488)return i.COMPRESSED_R11_EAC;if(n===37489)return i.COMPRESSED_SIGNED_R11_EAC;if(n===37490)return i.COMPRESSED_RG11_EAC;if(n===37491)return i.COMPRESSED_SIGNED_RG11_EAC}else return null}if(n===37808||n===37809||n===37810||n===37811||n===37812||n===37813||n===37814||n===37815||n===37816||n===37817||n===37818||n===37819||n===37820||n===37821){if(i=t.get(`WEBGL_compressed_texture_astc`),i!==null){if(n===37808)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:i.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===37809)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:i.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===37810)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:i.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===37811)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:i.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===37812)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:i.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===37813)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:i.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===37814)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:i.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===37815)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:i.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===37816)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:i.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===37817)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:i.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===37818)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:i.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===37819)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:i.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===37820)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:i.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===37821)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:i.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null}if(n===36492||n===36494||n===36495){if(i=t.get(`EXT_texture_compression_bptc`),i!==null){if(n===36492)return a===`srgb`?i.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:i.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===36494)return i.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===36495)return i.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null}if(n===36283||n===36284||n===36285||n===36286){if(i=t.get(`EXT_texture_compression_rgtc`),i!==null){if(n===36283)return i.COMPRESSED_RED_RGTC1_EXT;if(n===36284)return i.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===36285)return i.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===36286)return i.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null}return n===1020?e.UNSIGNED_INT_24_8:e[n]===void 0?null:e[n]}return{convert:n}}var Oh=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,kh=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Ah=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new Zu(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new dd({vertexShader:Oh,fragmentShader:kh,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Au(new $u(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},jh=class extends Ds{constructor(e,t){super();let n=this,r=null,i=1,a=null,o=`local-floor`,s=1,c=null,l=null,u=null,d=null,f=null,p=null,m=typeof XRWebGLBinding<`u`,h=new Ah,g={},_=t.getContextAttributes(),v=null,y=null,b=[],x=[],S=new tc,C=null,w=null,T=new Yd;T.viewport=new bc;let E=new Yd;E.viewport=new bc;let D=[T,E],O=new tf,k=null,A=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(e){let t=b[e];return t===void 0&&(t=new tl,b[e]=t),t.getTargetRaySpace()},this.getControllerGrip=function(e){let t=b[e];return t===void 0&&(t=new tl,b[e]=t),t.getGripSpace()},this.getHand=function(e){let t=b[e];return t===void 0&&(t=new tl,b[e]=t),t.getHandSpace()};function j(e){let t=x.indexOf(e.inputSource);if(t===-1)return;let n=b[t];n!==void 0&&(n.update(e.inputSource,e.frame,c||a),n.dispatchEvent({type:e.type,data:e.inputSource}))}function ee(){r.removeEventListener(`select`,j),r.removeEventListener(`selectstart`,j),r.removeEventListener(`selectend`,j),r.removeEventListener(`squeeze`,j),r.removeEventListener(`squeezestart`,j),r.removeEventListener(`squeezeend`,j),r.removeEventListener(`end`,ee),r.removeEventListener(`inputsourceschange`,M);for(let e=0;e<b.length;e++){let t=x[e];t!==null&&(x[e]=null,b[e].disconnect(t))}k=null,A=null,h.reset();for(let e in g)delete g[e];if(e.setRenderTarget(v),f=null,d=null,u=null,r=null,y=null,ie.stop(),n.isPresenting=!1,e.setPixelRatio(C),e.setSize(S.width,S.height,!1),w!==null){let e=w.camera;e.fov=w.fov,e.zoom=w.zoom,e.updateProjectionMatrix(),w=null}n.dispatchEvent({type:`sessionend`})}this.setFramebufferScaleFactor=function(e){i=e,n.isPresenting===!0&&q(`WebXRManager: Cannot change framebuffer scale while presenting.`)},this.setReferenceSpaceType=function(e){o=e,n.isPresenting===!0&&q(`WebXRManager: Cannot change reference space type while presenting.`)},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(e){c=e},this.getBaseLayer=function(){return d===null?f:d},this.getBinding=function(){return u===null&&m&&(u=new XRWebGLBinding(r,t)),u},this.getFrame=function(){return p},this.getSession=function(){return r},this.setSession=async function(l){if(r=l,r!==null){if(v=e.getRenderTarget(),r.addEventListener(`select`,j),r.addEventListener(`selectstart`,j),r.addEventListener(`selectend`,j),r.addEventListener(`squeeze`,j),r.addEventListener(`squeezestart`,j),r.addEventListener(`squeezeend`,j),r.addEventListener(`end`,ee),r.addEventListener(`inputsourceschange`,M),_.xrCompatible!==!0&&await t.makeXRCompatible(),C=e.getPixelRatio(),e.getSize(S),m&&`createProjectionLayer`in XRWebGLBinding.prototype){let n=null,a=null,o=null;_.depth&&(o=_.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,n=_.stencil?po:fo,a=_.stencil?ao:eo);let s={colorFormat:t.RGBA8,depthFormat:o,scaleFactor:i};u=this.getBinding(),d=u.createProjectionLayer(s),r.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),y=new Sc(d.textureWidth,d.textureHeight,{format:uo,type:Ya,depthTexture:new Yu(d.textureWidth,d.textureHeight,a,void 0,void 0,void 0,void 0,void 0,void 0,n),stencilBuffer:_.stencil,colorSpace:e.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let n={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:i};f=new XRWebGLLayer(r,t,n),r.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new Sc(f.framebufferWidth,f.framebufferHeight,{format:uo,type:Ya,colorSpace:e.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(s),c=null,a=await r.requestReferenceSpace(o),ie.setContext(r),ie.start(),n.isPresenting=!0,n.dispatchEvent({type:`sessionstart`})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return h.getDepthTexture()};function M(e){for(let t=0;t<e.removed.length;t++){let n=e.removed[t],r=x.indexOf(n);r>=0&&(x[r]=null,b[r].disconnect(n))}for(let t=0;t<e.added.length;t++){let n=e.added[t],r=x.indexOf(n);if(r===-1){for(let e=0;e<b.length;e++)if(e>=x.length){x.push(n),r=e;break}else if(x[e]===null){x[e]=n,r=e;break}if(r===-1)break}let i=b[r];i&&i.connect(n)}}function N(e,t){t===null?e.matrixWorld.copy(e.matrix):e.matrixWorld.multiplyMatrices(t.matrixWorld,e.matrix),e.matrixWorldInverse.copy(e.matrixWorld).invert()}this.updateCamera=function(e){if(r===null)return;let t=e.near,n=e.far;h.texture!==null&&(h.depthNear>0&&(t=h.depthNear),h.depthFar>0&&(n=h.depthFar)),O.near=E.near=T.near=t,O.far=E.far=T.far=n,(k!==O.near||A!==O.far)&&(r.updateRenderState({depthNear:O.near,depthFar:O.far}),k=O.near,A=O.far),O.layers.mask=e.layers.mask|6,T.layers.mask=O.layers.mask&-5,E.layers.mask=O.layers.mask&-3;let i=e.parent,a=O.cameras;N(O,i);for(let e=0;e<a.length;e++)N(a[e],i);O.projectionMatrix.copy(T.projectionMatrix),O.projectionMatrixInverse.copy(T.projectionMatrixInverse),w===null&&e.isPerspectiveCamera&&(w={camera:e,fov:e.fov,zoom:e.zoom}),te(e,O,i)};function te(e,t,n){n===null?e.matrix.copy(t.matrixWorld):(e.matrix.copy(n.matrixWorld),e.matrix.invert(),e.matrix.multiply(t.matrixWorld)),e.matrix.decompose(e.position,e.quaternion,e.scale),e.updateMatrixWorld(!0),e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse),e.isPerspectiveCamera&&(e.fov=js*2*Math.atan(1/e.projectionMatrix.elements[5]),e.zoom=1)}this.getCamera=function(){return O},this.getFoveation=function(){if(d!==null||f!==null)return s},this.setFoveation=function(e){s=e,d!==null&&(d.fixedFoveation=e),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=e)},this.hasDepthSensing=function(){return h.texture!==null},this.getDepthSensingMesh=function(){return h.getMesh(O)},this.getCameraTexture=function(e){return g[e]};let ne=null;function re(t,i){if(l=i.getViewerPose(c||a),p=i,l!==null){let t=l.views;f!==null&&(e.setRenderTargetFramebuffer(y,f.framebuffer),e.setRenderTarget(y));let i=!1;t.length!==O.cameras.length&&(O.cameras.length=0,i=!0);for(let n=0;n<t.length;n++){let r=t[n],a=null;if(f!==null)a=f.getViewport(r);else{let t=u.getViewSubImage(d,r);a=t.viewport,n===0&&(e.setRenderTargetTextures(y,t.colorTexture,t.depthStencilTexture),e.setRenderTarget(y))}let o=D[n];o===void 0&&(o=new Yd,o.layers.enable(n),o.viewport=new bc,D[n]=o),o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.projectionMatrix.fromArray(r.projectionMatrix),o.projectionMatrixInverse.copy(o.projectionMatrix).invert(),o.viewport.set(a.x,a.y,a.width,a.height),n===0&&(O.matrix.copy(o.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),i===!0&&O.cameras.push(o)}let a=r.enabledFeatures;if(a&&a.includes(`depth-sensing`)&&r.depthUsage==`gpu-optimized`&&m){u=n.getBinding();let e=u.getDepthInformation(t[0]);e&&e.isValid&&e.texture&&h.init(e,r.renderState)}if(a&&a.includes(`camera-access`)&&m){e.state.unbindTexture(),u=n.getBinding();for(let e=0;e<t.length;e++){let n=t[e].camera;if(n){let e=g[n];e||(e=new Zu,g[n]=e);let t=u.getCameraImage(n);e.sourceTexture=t}}}}for(let e=0;e<b.length;e++){let t=x[e],n=b[e];t!==null&&n!==void 0&&n.update(t,i,c||a)}ne&&ne(t,i),i.detectedPlanes&&n.dispatchEvent({type:`planesdetected`,data:i}),p=null}let ie=new Af;ie.setAnimationLoop(re),this.setAnimationLoop=function(e){ne=e},this.dispose=function(){}}},Mh=new Tc,Nh=new Z;Nh.set(-1,0,0,0,1,0,0,0,1);function Ph(e,t){function n(e,t){e.matrixAutoUpdate===!0&&e.updateMatrix(),t.value.copy(e.matrix)}function r(t,n){n.color.getRGB(t.fogColor.value,sd(e)),n.isFog?(t.fogNear.value=n.near,t.fogFar.value=n.far):n.isFogExp2&&(t.fogDensity.value=n.density)}function i(e,t,n,r,i){t.isNodeMaterial?t.uniformsNeedUpdate=!1:t.isMeshBasicMaterial?a(e,t):t.isMeshLambertMaterial?(a(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshToonMaterial?(a(e,t),d(e,t)):t.isMeshPhongMaterial?(a(e,t),u(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshStandardMaterial?(a(e,t),f(e,t),t.isMeshPhysicalMaterial&&p(e,t,i)):t.isMeshMatcapMaterial?(a(e,t),m(e,t)):t.isMeshDepthMaterial?a(e,t):t.isMeshDistanceMaterial?(a(e,t),h(e,t)):t.isMeshNormalMaterial?a(e,t):t.isLineBasicMaterial?(o(e,t),t.isLineDashedMaterial&&s(e,t)):t.isPointsMaterial?c(e,t,n,r):t.isSpriteMaterial?l(e,t):t.isShadowMaterial?(e.color.value.copy(t.color),e.opacity.value=t.opacity):t.isShaderMaterial&&(t.uniformsNeedUpdate=!1)}function a(e,r){e.opacity.value=r.opacity,r.color&&e.diffuse.value.copy(r.color),r.emissive&&e.emissive.value.copy(r.emissive).multiplyScalar(r.emissiveIntensity),r.map&&(e.map.value=r.map,n(r.map,e.mapTransform)),r.alphaMap&&(e.alphaMap.value=r.alphaMap,n(r.alphaMap,e.alphaMapTransform)),r.bumpMap&&(e.bumpMap.value=r.bumpMap,n(r.bumpMap,e.bumpMapTransform),e.bumpScale.value=r.bumpScale,r.side===1&&(e.bumpScale.value*=-1)),r.normalMap&&(e.normalMap.value=r.normalMap,n(r.normalMap,e.normalMapTransform),e.normalScale.value.copy(r.normalScale),r.side===1&&e.normalScale.value.negate()),r.displacementMap&&(e.displacementMap.value=r.displacementMap,n(r.displacementMap,e.displacementMapTransform),e.displacementScale.value=r.displacementScale,e.displacementBias.value=r.displacementBias),r.emissiveMap&&(e.emissiveMap.value=r.emissiveMap,n(r.emissiveMap,e.emissiveMapTransform)),r.specularMap&&(e.specularMap.value=r.specularMap,n(r.specularMap,e.specularMapTransform)),r.alphaTest>0&&(e.alphaTest.value=r.alphaTest);let i=t.get(r),a=i.envMap,o=i.envMapRotation;a&&(e.envMap.value=a,e.envMapRotation.value.setFromMatrix4(Mh.makeRotationFromEuler(o)).transpose(),a.isCubeTexture&&a.isRenderTargetTexture===!1&&e.envMapRotation.value.premultiply(Nh),e.reflectivity.value=r.reflectivity,e.ior.value=r.ior,e.refractionRatio.value=r.refractionRatio),r.lightMap&&(e.lightMap.value=r.lightMap,e.lightMapIntensity.value=r.lightMapIntensity,n(r.lightMap,e.lightMapTransform)),r.aoMap&&(e.aoMap.value=r.aoMap,e.aoMapIntensity.value=r.aoMapIntensity,n(r.aoMap,e.aoMapTransform))}function o(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform))}function s(e,t){e.dashSize.value=t.dashSize,e.totalSize.value=t.dashSize+t.gapSize,e.scale.value=t.scale}function c(e,t,r,i){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.size.value=t.size*r,e.scale.value=i*.5,t.map&&(e.map.value=t.map,n(t.map,e.uvTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function l(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.rotation.value=t.rotation,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function u(e,t){e.specular.value.copy(t.specular),e.shininess.value=Math.max(t.shininess,1e-4)}function d(e,t){t.gradientMap&&(e.gradientMap.value=t.gradientMap)}function f(e,t){e.metalness.value=t.metalness,t.metalnessMap&&(e.metalnessMap.value=t.metalnessMap,n(t.metalnessMap,e.metalnessMapTransform)),e.roughness.value=t.roughness,t.roughnessMap&&(e.roughnessMap.value=t.roughnessMap,n(t.roughnessMap,e.roughnessMapTransform)),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)}function p(e,t,r){e.ior.value=t.ior,t.diffuseRoughness>0&&(e.diffuseRoughness.value=t.diffuseRoughness,t.diffuseRoughnessMap&&(e.diffuseRoughnessMap.value=t.diffuseRoughnessMap,n(t.diffuseRoughnessMap,e.diffuseRoughnessMapTransform))),t.sheen>0&&(e.sheenColor.value.copy(t.sheenColor).multiplyScalar(t.sheen),e.sheenRoughness.value=t.sheenRoughness,t.sheenColorMap&&(e.sheenColorMap.value=t.sheenColorMap,n(t.sheenColorMap,e.sheenColorMapTransform)),t.sheenRoughnessMap&&(e.sheenRoughnessMap.value=t.sheenRoughnessMap,n(t.sheenRoughnessMap,e.sheenRoughnessMapTransform))),t.clearcoat>0&&(e.clearcoat.value=t.clearcoat,e.clearcoatRoughness.value=t.clearcoatRoughness,t.clearcoatMap&&(e.clearcoatMap.value=t.clearcoatMap,n(t.clearcoatMap,e.clearcoatMapTransform)),t.clearcoatRoughnessMap&&(e.clearcoatRoughnessMap.value=t.clearcoatRoughnessMap,n(t.clearcoatRoughnessMap,e.clearcoatRoughnessMapTransform)),t.clearcoatNormalMap&&(e.clearcoatNormalMap.value=t.clearcoatNormalMap,n(t.clearcoatNormalMap,e.clearcoatNormalMapTransform),e.clearcoatNormalScale.value.copy(t.clearcoatNormalScale),t.side===1&&e.clearcoatNormalScale.value.negate())),t.dispersion>0&&(e.dispersion.value=t.dispersion),t.retroreflectivity>0&&(e.retroreflectivity.value=t.retroreflectivity),t.iridescence>0&&(e.iridescence.value=t.iridescence,e.iridescenceIOR.value=t.iridescenceIOR,e.iridescenceThicknessMinimum.value=t.iridescenceThicknessMinimum,e.iridescenceThicknessMaximum.value=t.iridescenceThicknessMaximum,t.iridescenceMap&&(e.iridescenceMap.value=t.iridescenceMap,n(t.iridescenceMap,e.iridescenceMapTransform)),t.iridescenceThicknessMap&&(e.iridescenceThicknessMap.value=t.iridescenceThicknessMap,n(t.iridescenceThicknessMap,e.iridescenceThicknessMapTransform))),t.transmission>0&&(e.transmission.value=t.transmission,e.transmissionSamplerMap.value=r.texture,e.transmissionSamplerSize.value.set(r.width,r.height),t.transmissionMap&&(e.transmissionMap.value=t.transmissionMap,n(t.transmissionMap,e.transmissionMapTransform)),e.thickness.value=t.thickness,t.thicknessMap&&(e.thicknessMap.value=t.thicknessMap,n(t.thicknessMap,e.thicknessMapTransform)),e.attenuationDistance.value=t.attenuationDistance,e.attenuationColor.value.copy(t.attenuationColor)),t.anisotropy>0&&(e.anisotropyVector.value.set(t.anisotropy*Math.cos(t.anisotropyRotation),t.anisotropy*Math.sin(t.anisotropyRotation)),t.anisotropyMap&&(e.anisotropyMap.value=t.anisotropyMap,n(t.anisotropyMap,e.anisotropyMapTransform))),e.specularIntensity.value=t.specularIntensity,e.specularColor.value.copy(t.specularColor),t.specularColorMap&&(e.specularColorMap.value=t.specularColorMap,n(t.specularColorMap,e.specularColorMapTransform)),t.specularIntensityMap&&(e.specularIntensityMap.value=t.specularIntensityMap,n(t.specularIntensityMap,e.specularIntensityMapTransform))}function m(e,t){t.matcap&&(e.matcap.value=t.matcap)}function h(e,n){let r=t.get(n).light;e.referencePosition.value.setFromMatrixPosition(r.matrixWorld),e.nearDistance.value=r.shadow.camera.near,e.farDistance.value=r.shadow.camera.far}return{refreshFogUniforms:r,refreshMaterialUniforms:i}}function Fh(e,t,n,r){let i={},a={};function o(e,t){let n=t.program;r.uniformBlockBinding(e,n,i[e.id])}function s(e,n){let o=i[e.id];o===void 0&&(m(e),o=c(e),i[e.id]=o,e.addEventListener(`dispose`,g));let s=n.program;r.updateUBOMapping(e,s);let u=t.render.frame;a[e.id]!==u&&(l(e),a[e.id]=u)}function c(t){let n=e.createBuffer(),r=t.__size,i=t.usage;return e.bindBuffer(e.UNIFORM_BUFFER,n),e.bufferData(e.UNIFORM_BUFFER,r,i),e.bindBuffer(e.UNIFORM_BUFFER,null),n}function l(t){let n=i[t.id],r=t.uniforms,a=t.__cache;e.bindBuffer(e.UNIFORM_BUFFER,n);for(let e=0,t=r.length;e<t;e++){let t=r[e];if(Array.isArray(t))for(let n=0,r=t.length;n<r;n++)u(t[n],e,n,a);else u(t,e,0,a)}e.bindBuffer(e.UNIFORM_BUFFER,null)}function u(t,n,r,i){if(f(t,n,r,i)===!0){let n=t.__offset,r=t.value;if(Array.isArray(r)){let e=0;for(let n=0;n<r.length;n++){let i=r[n],a=h(i,!0);d(i,t.__data,e),e+=a.storage/Float32Array.BYTES_PER_ELEMENT}}else d(r,t.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,n,t.__data)}}function d(e,t,n){typeof e==`number`||typeof e==`boolean`?t[n]=e:e.isMatrix3?(t[n]=e.elements[0],t[n+1]=e.elements[1],t[n+2]=e.elements[2],t[n+3]=0,t[n+4]=e.elements[3],t[n+5]=e.elements[4],t[n+6]=e.elements[5],t[n+7]=0,t[n+8]=e.elements[6],t[n+9]=e.elements[7],t[n+10]=e.elements[8],t[n+11]=0):ArrayBuffer.isView(e)?t.set(e.subarray(0,t.length-n),n):e.toArray(t,n)}function f(e,t,n,r){let i=e.value,a=t+`_`+n;if(Array.isArray(i)){r[a]===void 0&&(r[a]=[]);let e=r[a],t=!1;for(let n=0;n<i.length;n++)p(i[n],e,n)===!0&&(t=!0);return t}return p(i,r,a)}function p(e,t,n){if(t[n]===void 0)return t[n]=typeof e==`number`||typeof e==`boolean`?e:ArrayBuffer.isView(e)?e.slice():e.clone(),!0;{let r=t[n];if(typeof e==`number`||typeof e==`boolean`){if(r!==e)return t[n]=e,!0}else if(ArrayBuffer.isView(e))return!0;else if(r.equals(e)===!1)return r.copy(e),!0}return!1}function m(e){let t=e.uniforms,n=0;for(let e=0,r=t.length;e<r;e++){let r=Array.isArray(t[e])?t[e]:[t[e]];for(let i=0,a=r.length;i<a;i++){let a=r[i],o=Array.isArray(a.value)?a.value:[a.value],s=Array.isArray(t[e])||Array.isArray(a.value),c=n;for(let e=0,t=o.length;e<t;e++){let t=o[e],r=h(t,s),i=n%16,a=i%r.boundary,l=i+a;n+=a,l!==0&&16-l<r.storage&&(n+=16-l),e===0&&(c=n),n+=r.storage}a.__data=new(a.type===`int`?Int32Array:a.type===`uint`?Uint32Array:Float32Array)((n-c)/Float32Array.BYTES_PER_ELEMENT),a.__offset=c}}let r=n%16;return r>0&&(n+=16-r),e.__size=n,e.__cache={},this}function h(e,t){let n={boundary:0,storage:0};return typeof e==`number`||typeof e==`boolean`?(n.boundary=4,n.storage=4):e.isVector2?(n.boundary=8,n.storage=8):e.isVector3||e.isColor?(n.boundary=16,n.storage=12):e.isVector4?(n.boundary=16,n.storage=16):e.isMatrix3?(n.boundary=16,n.storage=48):e.isMatrix4?(n.boundary=16,n.storage=64):e.isTexture?q(`WebGLRenderer: Texture samplers can not be part of an uniforms group.`):ArrayBuffer.isView(e)?(n.boundary=16,n.storage=e.byteLength):q(`WebGLRenderer: Unsupported uniform value type.`,e),t===!0&&(n.boundary=16,n.storage=Math.ceil(n.storage/16)*16),n}function g(t){let n=t.target;n.removeEventListener(`dispose`,g),e.deleteBuffer(i[n.id]),delete i[n.id],delete a[n.id]}function _(){for(let t in i)e.deleteBuffer(i[t]);i={},a={}}return{bind:o,update:s,dispose:_}}var Ih=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Lh=null;function Rh(){return Lh===null&&(Lh=new Nu(Ih,16,16,go,no),Lh.name=`DFG_LUT`,Lh.minFilter=Ka,Lh.magFilter=Ka,Lh.wrapS=Va,Lh.wrapT=Va,Lh.generateMipmaps=!1,Lh.needsUpdate=!0),Lh}var zh=class{constructor(e={}){let{canvas:t=bs(),context:n=null,depth:r=!0,stencil:i=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:s=!0,preserveDrawingBuffer:c=!1,powerPreference:l=`default`,failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=Ya}=e;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<`u`&&n instanceof WebGLRenderingContext)throw Error(`THREE.WebGLRenderer: WebGL 1 is not supported since r163.`);p=n.getContextAttributes().alpha}else p=a;let m=f,h=new Set([vo,_o,ho]),g=new Set([Ya,eo,Qa,ao,ro,io]),_=new Uint32Array(4),v=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[]},b=null,x=null,S=[],C=[],w=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=0,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,E=!1,D=null,O=null,k=null,A=null;this._outputColorSpace=ls;let j=0,ee=0,M=null,N=-1,te=null,ne=new bc,re=new bc,ie=null,ae=new ol(0),oe=0,se=t.width,ce=t.height,P=1,le=null,ue=null,de=new bc(0,0,se,ce),fe=new bc(0,0,se,ce),pe=!1,me=new Lu,he=new zu,ge=!1,_e=!1,ve=new Tc,ye=new X,be=new bc,xe={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Se=!1;function Ce(){return M===null?P:1}let F=n;function we(e,n){return t.getContext(e,n)}let Te,Ee,I,De,L,R,Oe,ke,Ae,je,Me,Ne,Pe,Fe,Ie,Le,z,Re,ze,B,Be,Ve,V;try{let e={alpha:!0,depth:r,stencil:i,antialias:o,premultipliedAlpha:s,preserveDrawingBuffer:c,powerPreference:l,failIfMajorPerformanceCaveat:u};if(`setAttribute`in t&&t.setAttribute(`data-engine`,`three.js r187`),t.addEventListener(`webglcontextlost`,H,!1),t.addEventListener(`webglcontextrestored`,We,!1),t.addEventListener(`webglcontextcreationerror`,Ge,!1),F===null){let t=`webgl2`;if(F=we(t,e),F===null)throw we(t)?Error(`THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.`):Error(`THREE.WebGLRenderer: Error creating WebGL context.`)}He()}catch(e){throw t.removeEventListener(`webglcontextlost`,H,!1),t.removeEventListener(`webglcontextrestored`,We,!1),t.removeEventListener(`webglcontextcreationerror`,Ge,!1),J(`WebGLRenderer: `+e.message),e}function He(){Te=new ap(F),Te.init(),Be=new Dh(F,Te),Ee=new zf(F,Te,e,Be),I=new Th(F,Te),Ee.reversedDepthBuffer&&d&&I.buffers.depth.setReversed(!0),O=F.createFramebuffer(),k=F.createFramebuffer(),A=F.createFramebuffer(),De=new cp(F),L=new ah,R=new Eh(F,Te,I,L,Ee,Be,De),Oe=new ip(T),ke=new jf(F),Ve=new Lf(F,ke),Ae=new op(F,ke,De,Ve),je=new up(F,Ae,ke,Ve,De),Re=new lp(F,Ee,R),Ie=new Bf(L),Me=new ih(T,Oe,Te,Ee,Ve,Ie),Ne=new Ph(T,L),Pe=new lh,Fe=new gh(Te),z=new If(T,Oe,I,je,p,s),Le=new wh(T,je,Ee),V=new Fh(F,De,Ee,I),ze=new Rf(F,Te,De),B=new sp(F,Te,De),De.programs=Me.programs,T.capabilities=Ee,T.extensions=Te,T.properties=L,T.renderLists=Pe,T.shadowMap=Le,T.state=I,T.info=De}m!==1009&&(w=new fp(m,t.width,t.height,o,r,i));let Ue=new jh(T,F);this.xr=Ue,this.getContext=function(){return F},this.getContextAttributes=function(){return F.getContextAttributes()},this.forceContextLoss=function(){let e=Te.get(`WEBGL_lose_context`);e&&e.loseContext()},this.forceContextRestore=function(){let e=Te.get(`WEBGL_lose_context`);e&&e.restoreContext()},this.getPixelRatio=function(){return P},this.setPixelRatio=function(e){e!==void 0&&(P=e,this.setSize(se,ce,!1))},this.getSize=function(e){return e.set(se,ce)},this.setSize=function(e,n,r=!0){Ue.isPresenting?q(`WebGLRenderer: Can't change size while VR device is presenting.`):(se=e,ce=n,t.width=Math.floor(e*P),t.height=Math.floor(n*P),r===!0&&(t.style.width=e+`px`,t.style.height=n+`px`),w!==null&&w.setSize(t.width,t.height),this.setViewport(0,0,e,n))},this.getDrawingBufferSize=function(e){return e.set(se*P,ce*P).floor()},this.setDrawingBufferSize=function(e,n,r){se=e,ce=n,P=r,t.width=Math.floor(e*r),t.height=Math.floor(n*r),this.setViewport(0,0,e,n)},this.setEffects=function(e){if(m===1009)J(`WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.`);else{if(e){for(let t=0;t<e.length;t++)if(e[t].isOutputPass===!0){q(`WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.`);break}}w.setEffects(e||[])}},this.getCurrentViewport=function(e){return e.copy(ne)},this.getViewport=function(e){return e.copy(de)},this.setViewport=function(e,t,n,r){e.isVector4?de.set(e.x,e.y,e.z,e.w):de.set(e,t,n,r),I.viewport(ne.copy(de).multiplyScalar(Ce()).round())},this.getScissor=function(e){return e.copy(fe)},this.setScissor=function(e,t,n,r){e.isVector4?fe.set(e.x,e.y,e.z,e.w):fe.set(e,t,n,r),I.scissor(re.copy(fe).multiplyScalar(Ce()).round())},this.getScissorTest=function(){return pe},this.setScissorTest=function(e){I.setScissorTest(pe=e)},this.setOpaqueSort=function(e){le=e},this.setTransparentSort=function(e){ue=e},this.getClearColor=function(e){return e.copy(z.getClearColor())},this.setClearColor=function(){z.setClearColor(...arguments)},this.getClearAlpha=function(){return z.getClearAlpha()},this.setClearAlpha=function(){z.setClearAlpha(...arguments)},this.clear=function(e=!0,t=!0,n=!0){let r=0;if(e){let e=!1;if(M!==null){let t=M.texture.format;e=h.has(t)}if(e){let e=M.texture.type,t=g.has(e),n=z.getClearColor(),r=z.getClearAlpha(),i=n.r,a=n.g,o=n.b;t?(_[0]=i,_[1]=a,_[2]=o,_[3]=r,F.clearBufferuiv(F.COLOR,0,_)):(v[0]=i,v[1]=a,v[2]=o,v[3]=r,F.clearBufferiv(F.COLOR,0,v))}else r|=F.COLOR_BUFFER_BIT}t&&(r|=F.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),n&&(r|=F.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),r!==0&&F.clear(r)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(e){e.setRenderer(this),D=e},this.dispose=function(){t.removeEventListener(`webglcontextlost`,H,!1),t.removeEventListener(`webglcontextrestored`,We,!1),t.removeEventListener(`webglcontextcreationerror`,Ge,!1),z.dispose(),Pe.dispose(),Fe.dispose(),R.dispose(),L.dispose(),Oe.dispose(),je.dispose(),Ae.dispose(),Ve.dispose(),V.dispose(),Me.dispose(),Ue.dispose(),Ue.removeEventListener(`sessionstart`,Ye),Ue.removeEventListener(`sessionend`,Xe),Ze.stop()};function H(e){e.preventDefault(),Ss(`WebGLRenderer: Context Lost.`),E=!0}function We(){Ss(`WebGLRenderer: Context Restored.`),E=!1;let e=De.autoReset,t=Le.enabled,n=Le.autoUpdate,r=Le.needsUpdate,i=Le.type;He(),De.autoReset=e,Le.enabled=t,Le.autoUpdate=n,Le.needsUpdate=r,Le.type=i}function Ge(e){J(`WebGLRenderer: A WebGL context could not be created. Reason: `,e.statusMessage)}function U(e){let t=e.target;t.removeEventListener(`dispose`,U),W(t)}function W(e){Ke(e),L.remove(e)}function Ke(e){let t=L.get(e).programs;t!==void 0&&(t.forEach(function(e){Me.releaseProgram(e)}),e.isShaderMaterial&&Me.releaseShaderCache(e))}this.renderBufferDirect=function(e,t,n,r,i,a){t===null&&(t=xe);let o=i.isMesh&&i.matrixWorld.determinantAffine()<0,s=st(e,t,n,r,i);I.setMaterial(r,o);let c=n.index,l=1;if(r.wireframe===!0){if(c=Ae.getWireframeAttribute(n),c===void 0)return;l=2}let u=n.drawRange,d=n.attributes.position,f=u.start*l,p=(u.start+u.count)*l;a!==null&&(f=Math.max(f,a.start*l),p=Math.min(p,(a.start+a.count)*l)),c===null?d!=null&&(f=Math.max(f,0),p=Math.min(p,d.count)):(f=Math.max(f,0),p=Math.min(p,c.count));let m=p-f;if(m<0||m===1/0)return;Ve.setup(i,r,s,n,c);let h,g=ze;if(c!==null&&(h=ke.get(c),g=B,g.setIndex(h)),i.isMesh)r.wireframe===!0?(I.setLineWidth(r.wireframeLinewidth*Ce()),g.setMode(F.LINES)):g.setMode(F.TRIANGLES);else if(i.isLine){let e=r.linewidth;e===void 0&&(e=1),I.setLineWidth(e*Ce()),i.isLineSegments?g.setMode(F.LINES):i.isLineLoop?g.setMode(F.LINE_LOOP):g.setMode(F.LINE_STRIP)}else i.isPoints?g.setMode(F.POINTS):i.isSprite&&g.setMode(F.TRIANGLES);if(i.isBatchedMesh){if(Te.get(`WEBGL_multi_draw`))g.renderMultiDraw(i._multiDrawStarts,i._multiDrawCounts,i._multiDrawCount);else{let e=i._multiDrawStarts,t=i._multiDrawCounts,n=i._multiDrawCount,a=c?ke.get(c).bytesPerElement:1,o=L.get(r).currentProgram.getUniforms();for(let r=0;r<n;r++)o.setValue(F,`_gl_DrawID`,r),g.render(e[r]/a,t[r])}}else if(i.isInstancedMesh)g.renderInstances(f,m,i.count);else if(n.isInstancedBufferGeometry){let e=n._maxInstanceCount===void 0?1/0:n._maxInstanceCount,t=Math.min(n.instanceCount,e);g.renderInstances(f,m,t)}else g.render(f,m)};function qe(e,t,n,r){D!==null&&e.isNodeMaterial&&D.setObject(r,e),ge===!0&&Ie.setState(e,n,!1),e.transparent===!0&&e.side===2&&e.forceSinglePass===!1?(e.side=1,e.needsUpdate=!0,rt(e,t,r),e.side=0,e.needsUpdate=!0,rt(e,t,r),e.side=2):rt(e,t,r)}this.compile=function(e,t,n=null){n===null&&(n=e),D!==null&&D.renderStart(e,t,n),x=Fe.get(n),x.init(t),C.push(x),n.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(x.pushLight(e),e.castShadow&&x.pushShadow(e))}),e!==n&&e.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(x.pushLight(e),e.castShadow&&x.pushShadow(e))}),x.setupLights(),D!==null&&D.updateLights(x.state.lightsArray),_e=this.localClippingEnabled,ge=Ie.init(this.clippingPlanes,_e),ge===!0&&Ie.setGlobalState(this.clippingPlanes,t),D!==null&&Le.render(x.state.shadowsArray,n,t);let r=new Set;return e.traverse(function(e){if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite))return;let i=e.material;if(i){if(Array.isArray(i))for(let a=0;a<i.length;a++){let o=i[a];qe(o,n,t,e),r.add(o)}else qe(i,n,t,e),r.add(i)}}),x=C.pop(),D!==null&&D.renderEnd(),r},this.compileAsync=function(e,t,n=null){let r=this.compile(e,t,n);return new Promise(t=>{function n(){r.forEach(function(e){let t=L.get(e).currentProgram;(t===void 0||t.isReady())&&r.delete(e)}),r.size===0?t(e):setTimeout(n,10)}Te.get(`KHR_parallel_shader_compile`)===null?setTimeout(n,10):n()})};let G=null;function Je(e){G&&G(e)}function Ye(){Ze.stop()}function Xe(){Ze.start()}let Ze=new Af;Ze.setAnimationLoop(Je),typeof self<`u`&&Ze.setContext(self),this.setAnimationLoop=function(e){G=e,Ue.setAnimationLoop(e),e===null?Ze.stop():Ze.start()},Ue.addEventListener(`sessionstart`,Ye),Ue.addEventListener(`sessionend`,Xe),this.render=function(e,t){if(t!==void 0&&t.isCamera!==!0){J(`WebGLRenderer.render: camera is not an instance of THREE.Camera.`);return}if(E===!0)return;D!==null&&D.renderStart(e,t);let n=Ue.enabled===!0&&Ue.isPresenting===!0,r=w!==null&&(M===null||n)&&w.begin(T,M);if(e.matrixWorldAutoUpdate===!0&&e.updateMatrixWorld(),t.parent===null&&t.matrixWorldAutoUpdate===!0&&t.updateMatrixWorld(),Ue.enabled===!0&&Ue.isPresenting===!0&&(w===null||w.isCompositing()===!1)&&(Ue.cameraAutoUpdate===!0&&Ue.updateCamera(t),t=Ue.getCamera()),e.isScene===!0&&e.onBeforeRender(T,e,t,M),x=Fe.get(e,C.length),x.init(t),x.state.textureUnits=R.getTextureUnits(),C.push(x),ve.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),t.isArrayCamera?he.setFromArrayCamera(t):me.setFromProjectionMatrix(ve,gs,t.reversedDepth),_e=this.localClippingEnabled,ge=Ie.init(this.clippingPlanes,_e),b=Pe.get(e,S.length),b.init(),S.push(b),this.info.render.frame++,Ue.enabled===!0&&Ue.isPresenting===!0){let e=T.xr.getDepthSensingMesh();e!==null&&Qe(e,t,-1/0,T.sortObjects)}Qe(e,t,0,T.sortObjects),b.finish(),D!==null&&D.updateLights(x.state.lightsArray),T.sortObjects===!0&&b.sort(le,ue),Se=Ue.enabled===!1||Ue.isPresenting===!1||Ue.hasDepthSensing()===!1,Se&&z.addToRenderList(b,e),this.info.autoReset===!0&&this.info.reset(),ge===!0&&Ie.beginShadows();let i=x.state.shadowsArray;if(Le.render(i,e,t),ge===!0&&Ie.endShadows(),(r&&w.hasRenderPass())===!1){let n=b.opaque,r=b.transmissive;if(x.setupLights(),t.isArrayCamera){let i=t.cameras;if(r.length>0)for(let t=0,a=i.length;t<a;t++){let a=i[t];$e(n,r,e,a)}Se&&z.render(e);for(let t=0,n=i.length;t<n;t++){let n=i[t];K(b,e,n,n.viewport)}}else r.length>0&&$e(n,r,e,t),Se&&z.render(e),K(b,e,t)}M!==null&&ee===0&&(R.updateMultisampleRenderTarget(M),R.updateRenderTargetMipmap(M)),r&&w.end(T),e.isScene===!0&&e.onAfterRender(T,e,t),Ve.resetDefaultState(),N=-1,te=null,C.pop(),C.length>0?(x=C[C.length-1],R.setTextureUnits(x.state.textureUnits),ge===!0&&Ie.setGlobalState(T.clippingPlanes,x.state.camera)):x=null,S.pop(),b=S.length>0?S[S.length-1]:null,D!==null&&D.renderEnd()};function Qe(e,t,n,r){if(e.visible===!1)return;if(e.layers.test(t.layers)){if(e.isGroup)n=e.renderOrder;else if(e.isLOD)e.autoUpdate===!0&&e.update(t);else if(e.isLight)x.pushLight(e),e.castShadow&&x.pushShadow(e);else if(e.isSprite){let i=t.isArrayCamera?he:me;if(!e.frustumCulled||e.intersectsFrustum(i)){r&&be.setFromMatrixPosition(e.matrixWorld).applyMatrix4(ve);let i=je.update(e),a=e.material;a.visible&&b.push(e,i,a,n,be.z,null,t)}}else if(e.isMesh||e.isLine||e.isPoints){let i=t.isArrayCamera?he:me;if(!e.frustumCulled||e.intersectsFrustum(i)){let i=je.update(e),a=e.material;if(r&&(e.boundingSphere===void 0?(i.boundingSphere===null&&i.computeBoundingSphere(),be.copy(i.boundingSphere.center)):(e.boundingSphere===null&&e.computeBoundingSphere(),be.copy(e.boundingSphere.center)),be.applyMatrix4(e.matrixWorld).applyMatrix4(ve)),Array.isArray(a)){let r=i.groups;for(let o=0,s=r.length;o<s;o++){let s=r[o],c=a[s.materialIndex];c&&c.visible&&b.push(e,i,c,n,be.z,s,t)}}else a.visible&&b.push(e,i,a,n,be.z,null,t)}}}let i=e.children;for(let e=0,a=i.length;e<a;e++)Qe(i[e],t,n,r)}function K(e,t,n,r){let{opaque:i,transmissive:a,transparent:o}=e;x.setupLightsView(n),ge===!0&&Ie.setGlobalState(T.clippingPlanes,n),r&&I.viewport(ne.copy(r)),i.length>0&&et(i,t,n),a.length>0&&et(a,t,n),o.length>0&&et(o,t,n),I.buffers.depth.setTest(!0),I.buffers.depth.setMask(!0),I.buffers.color.setMask(!0),I.setPolygonOffset(!1)}function $e(e,t,n,r){if((n.isScene===!0?n.overrideMaterial:null)!==null)return;if(x.state.transmissionRenderTarget[r.id]===void 0){let e=Te.has(`EXT_color_buffer_half_float`)||Te.has(`EXT_color_buffer_float`);x.state.transmissionRenderTarget[r.id]=new Sc(1,1,{generateMipmaps:!0,type:e?no:Ya,minFilter:Ja,samples:Math.max(4,Ee.samples),stencilBuffer:i,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:lc.workingColorSpace})}let a=x.state.transmissionRenderTarget[r.id],o=r.viewport||ne;a.setSize(o.z*T.transmissionResolutionScale,o.w*T.transmissionResolutionScale);let s=T.getRenderTarget(),c=T.getActiveCubeFace(),l=T.getActiveMipmapLevel();T.setRenderTarget(a),T.getClearColor(ae),oe=T.getClearAlpha(),oe<1&&T.setClearColor(16777215,.5),T.clear(),Se&&z.render(n);let u=T.toneMapping;T.toneMapping=0;let d=r.viewport;if(r.viewport!==void 0&&(r.viewport=void 0),x.setupLightsView(r),ge===!0&&Ie.setGlobalState(T.clippingPlanes,r),et(e,n,r),R.updateMultisampleRenderTarget(a),R.updateRenderTargetMipmap(a),Te.has(`WEBGL_multisampled_render_to_texture`)===!1){let e=!1;for(let i=0,a=t.length;i<a;i++){let{object:a,geometry:o,material:s,group:c}=t[i];if(s.side===2&&a.layers.test(r.layers)){let t=s.side;s.side=1,s.needsUpdate=!0,tt(a,n,r,o,s,c),s.side=t,s.needsUpdate=!0,e=!0}}e===!0&&(R.updateMultisampleRenderTarget(a),R.updateRenderTargetMipmap(a))}T.setRenderTarget(s,c,l),T.setClearColor(ae,oe),d!==void 0&&(r.viewport=d),T.toneMapping=u}function et(e,t,n){let r=t.isScene===!0?t.overrideMaterial:null;for(let i=0,a=e.length;i<a;i++){let a=e[i],{object:o,geometry:s,group:c}=a,l=a.material;l.allowOverride===!0&&r!==null&&(l=r),o.layers.test(n.layers)&&tt(o,t,n,s,l,c)}}function tt(e,t,n,r,i,a){D!==null&&i.isNodeMaterial&&D.setObject(e,i),e.onBeforeRender(T,t,n,r,i,a),e.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,e.matrixWorld),e.normalMatrix.getNormalMatrix(e.modelViewMatrix),i.onBeforeRender(T,t,n,r,e,a),i.transparent===!0&&i.side===2&&i.forceSinglePass===!1?(i.side=1,i.needsUpdate=!0,T.renderBufferDirect(n,t,r,i,e,a),i.side=0,i.needsUpdate=!0,T.renderBufferDirect(n,t,r,i,e,a),i.side=2):T.renderBufferDirect(n,t,r,i,e,a),e.onAfterRender(T,t,n,r,i,a)}function nt(e){let t=0;for(let n of e)n.texture!==null&&t++;return t}function rt(e,t,n){t.isScene!==!0&&(t=xe);let r=L.get(e),i=x.state.lights,a=x.state.shadowsArray,o=i.state.version,s=Me.getParameters(e,i.state,a,t,n,x.state.lightProbeGridArray),c=Me.getProgramCacheKey(s),l=r.programs;r.environment=e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial?t.environment:null,r.fog=t.fog;let u=e.isMeshStandardMaterial||e.isMeshLambertMaterial&&!e.envMap||e.isMeshPhongMaterial&&!e.envMap;r.envMap=Oe.get(e.envMap||r.environment,u),r.envMapRotation=r.environment!==null&&e.envMap===null?t.environmentRotation:e.envMapRotation,l===void 0&&(e.addEventListener(`dispose`,U),l=new Map,r.programs=l,r.programVariants=new Map);let d=l.get(c);if(d!==void 0){if(r.currentProgram===d&&r.lightsStateVersion===o)return ot(e,s),d}else s.uniforms=Me.getUniforms(e),D!==null&&e.isNodeMaterial&&D.build(e,n,s),e.onBeforeCompile(s,T),d=Me.acquireProgram(s,c),l.set(c,d),r.uniforms=s.uniforms;let f=r.uniforms;return(!e.isShaderMaterial&&!e.isRawShaderMaterial||e.clipping===!0)&&(f.clippingPlanes=Ie.uniform),ot(e,s),r.needsLights=lt(e),r.lightsStateVersion=o,r.needsLights&&(f.ambientLightColor.value=i.state.ambient,f.lightProbe.value=i.state.probe,f.sunLights.value=i.state.sun,f.sunLightShadows.value=i.state.sunShadow,f.directionalLights.value=i.state.directional,f.directionalLightShadows.value=i.state.directionalShadow,f.spotLights.value=i.state.spot,f.spotLightShadows.value=i.state.spotShadow,f.rectAreaLights.value=i.state.rectArea,f.ltc_1.value=i.state.rectAreaLTC1,f.ltc_2.value=i.state.rectAreaLTC2,f.pointLights.value=i.state.point,f.pointLightShadows.value=i.state.pointShadow,f.hemisphereLights.value=i.state.hemi,f.sunShadowMatrix.value=i.state.sunShadowMatrix,f.sunShadowCascade.value=i.state.sunShadowCascade,f.directionalShadowMatrix.value=i.state.directionalShadowMatrix,f.spotLightMatrix.value=i.state.spotLightMatrix,f.spotLightMap.value=i.state.spotLightMap,f.pointShadowMatrix.value=i.state.pointShadowMatrix),r.numLightProbeGrids=nt(x.state.lightProbeGridArray),r.currentProgram=d,r.uniformsList=null,d}function it(e,t,n,r,i){let a=L.get(e),o=a.currentProgram.id+`,`+r+`,`+i,s=a.programVariants.get(o);return s===void 0?(s=rt(e,t,n),a.programVariants.set(o,s)):(a.currentProgram=s,a.uniformsList=null,a.outputColorSpace=r,a.toneMapping=i),s}function at(e){if(e.uniformsList===null){let t=e.currentProgram.getUniforms();e.uniformsList=xm.seqWithValue(t.seq,e.uniforms)}return e.uniformsList}function ot(e,t){let n=L.get(e);n.outputColorSpace=t.outputColorSpace,n.batching=t.batching,n.batchingColor=t.batchingColor,n.instancing=t.instancing,n.instancingColor=t.instancingColor,n.instancingMorph=t.instancingMorph,n.skinning=t.skinning,n.morphTargets=t.morphTargets,n.morphNormals=t.morphNormals,n.morphColors=t.morphColors,n.morphTargetsCount=t.morphTargetsCount,n.numClippingPlanes=t.numClippingPlanes,n.numIntersection=t.numClipIntersection,n.vertexAlphas=t.vertexAlphas,n.vertexTangents=t.vertexTangents,n.toneMapping=t.toneMapping}function st(e,t,n,r,i){t.isScene!==!0&&(t=xe),R.resetTextureUnits();let a=t.fog,o=r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial?t.environment:null,s=M===null?T.outputColorSpace:M.isXRRenderTarget===!0?M.texture.colorSpace:lc.workingColorSpace,c=r.isMeshStandardMaterial||r.isMeshLambertMaterial&&!r.envMap||r.isMeshPhongMaterial&&!r.envMap,l=Oe.get(r.envMap||o,c),u=r.vertexColors===!0&&!!n.attributes.color&&n.attributes.color.itemSize===4,d=!!n.attributes.tangent&&(!!r.normalMap||r.anisotropy>0),f=!!n.morphAttributes.position,p=!!n.morphAttributes.normal,m=!!n.morphAttributes.color,h=0;r.toneMapped&&(M===null||M.isXRRenderTarget===!0)&&(h=T.toneMapping);let g=n.morphAttributes.position||n.morphAttributes.normal||n.morphAttributes.color,_=g===void 0?0:g.length,v=L.get(r),b=x.state.lights;if(ge===!0&&(_e===!0||e!==te)){let t=e===te&&r.id===N;Ie.setState(r,e,t)}let S=!1,C=!1;r.version===v.__version?v.needsLights&&v.lightsStateVersion!==b.state.version||i.isBatchedMesh&&v.batching===!1||!i.isBatchedMesh&&v.batching===!0||i.isBatchedMesh&&v.batchingColor===!0&&i._colorsTexture===null||i.isBatchedMesh&&v.batchingColor===!1&&i._colorsTexture!==null||i.isInstancedMesh&&v.instancing===!1||!i.isInstancedMesh&&v.instancing===!0||i.isSkinnedMesh&&v.skinning===!1||!i.isSkinnedMesh&&v.skinning===!0||i.isInstancedMesh&&v.instancingColor===!0&&i.instanceColor===null||i.isInstancedMesh&&v.instancingColor===!1&&i.instanceColor!==null||i.isInstancedMesh&&v.instancingMorph===!0&&i.morphTexture===null||i.isInstancedMesh&&v.instancingMorph===!1&&i.morphTexture!==null?S=!0:v.envMap===l?r.fog===!0&&v.fog!==a||v.numClippingPlanes!==void 0&&(v.numClippingPlanes!==Ie.numPlanes||v.numIntersection!==Ie.numIntersection)?S=!0:v.vertexAlphas===u&&v.vertexTangents===d&&v.morphTargets===f&&v.morphNormals===p&&v.morphColors===m&&v.morphTargetsCount===_&&v.numLightProbeGrids===nt(x.state.lightProbeGridArray)?(v.outputColorSpace!==s||v.toneMapping!==h)&&(C=!0):S=!0:S=!0:(S=!0,v.__version=r.version);let w=v.currentProgram;(S===!0||C===!0)&&(w=C===!0?it(r,t,i,s,h):rt(r,t,i),D&&r.isNodeMaterial&&D.onUpdateProgram(r,w,v));let E=!1,O=!1,k=!1,A=w.getUniforms(),j=v.uniforms;if(I.useProgram(w.program)&&(E=!0,O=!0,k=!0),r.id!==N&&(N=r.id,O=!0),E||te!==e){I.buffers.depth.getReversed()&&e.reversedDepth!==!0&&(e._reversedDepth=!0,e.updateProjectionMatrix()),A.setValue(F,`projectionMatrix`,e.projectionMatrix),A.setValue(F,`viewMatrix`,e.matrixWorldInverse);let t=A.map.cameraPosition;t!==void 0&&t.setValue(F,ye.setFromMatrixPosition(e.matrixWorld)),Ee.logarithmicDepthBuffer&&A.setValue(F,`logDepthBufFC`,2/(Math.log(e.far+1)/Math.LN2)),(r.isMeshPhongMaterial||r.isMeshToonMaterial||r.isMeshLambertMaterial||r.isMeshBasicMaterial||r.isMeshStandardMaterial||r.isShaderMaterial)&&A.setValue(F,`isOrthographic`,e.isOrthographicCamera===!0),te!==e&&(te=e,O=!0,k=!0)}if(v.needsLights&&(b.state.sunShadowMap.length>0&&A.setValue(F,`sunShadowMap`,b.state.sunShadowMap,R),b.state.directionalShadowMap.length>0&&A.setValue(F,`directionalShadowMap`,b.state.directionalShadowMap,R),b.state.spotShadowMap.length>0&&A.setValue(F,`spotShadowMap`,b.state.spotShadowMap,R),b.state.pointShadowMap.length>0&&A.setValue(F,`pointShadowMap`,b.state.pointShadowMap,R)),i.isSkinnedMesh){A.setOptional(F,i,`bindMatrix`),A.setOptional(F,i,`bindMatrixInverse`);let e=i.skeleton;e&&(e.boneTexture===null&&e.computeBoneTexture(),A.setValue(F,`boneTexture`,e.boneTexture,R))}i.isBatchedMesh&&(A.setOptional(F,i,`batchingTexture`),A.setValue(F,`batchingTexture`,i._matricesTexture,R),A.setOptional(F,i,`batchingIdTexture`),A.setValue(F,`batchingIdTexture`,i._indirectTexture,R),A.setOptional(F,i,`batchingColorTexture`),i._colorsTexture!==null&&A.setValue(F,`batchingColorTexture`,i._colorsTexture,R));let ee=n.morphAttributes;if((ee.position!==void 0||ee.normal!==void 0||ee.color!==void 0)&&Re.update(i,n,w),(O||v.receiveShadow!==i.receiveShadow)&&(v.receiveShadow=i.receiveShadow,A.setValue(F,`receiveShadow`,i.receiveShadow)),(r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial)&&r.envMap===null&&t.environment!==null&&(j.envMapIntensity.value=t.environmentIntensity),j.dfgLUT!==void 0&&(j.dfgLUT.value=Rh()),O){if(A.setValue(F,`toneMappingExposure`,T.toneMappingExposure),v.needsLights&&ct(j,k),a&&r.fog===!0&&Ne.refreshFogUniforms(j,a),Ne.refreshMaterialUniforms(j,r,P,ce,x.state.transmissionRenderTarget[e.id]),v.needsLights&&v.numLightProbeGrids>0){let e=y,t=0;for(let n of x.state.lightProbeGridArray)n.texture!==null&&(e.textures[t]=n.texture,e.min[t]=n.boundingBox.min,e.max[t]=n.boundingBox.max,e.resolution[t]=n.resolution,t++);for(let n in e)e[n].length=t;j.probesSH.value=e.textures,j.probesMin.value=e.min,j.probesMax.value=e.max,j.probesResolution.value=e.resolution}xm.upload(F,at(v),j,R)}if(r.isShaderMaterial&&r.uniformsNeedUpdate===!0&&(xm.upload(F,at(v),j,R),r.uniformsNeedUpdate=!1),r.isSpriteMaterial&&A.setValue(F,`center`,i.center),A.setValue(F,`modelViewMatrix`,i.modelViewMatrix),A.setValue(F,`normalMatrix`,i.normalMatrix),A.setValue(F,`modelMatrix`,i.matrixWorld),r.uniformsGroups!==void 0){let e=r.uniformsGroups;for(let t=0,n=e.length;t<n;t++){let n=e[t];V.update(n,w),V.bind(n,w)}}return w}function ct(e,t){e.ambientLightColor.needsUpdate=t,e.lightProbe.needsUpdate=t,e.sunLights.needsUpdate=t,e.sunLightShadows.needsUpdate=t,e.directionalLights.needsUpdate=t,e.directionalLightShadows.needsUpdate=t,e.pointLights.needsUpdate=t,e.pointLightShadows.needsUpdate=t,e.spotLights.needsUpdate=t,e.spotLightShadows.needsUpdate=t,e.rectAreaLights.needsUpdate=t,e.hemisphereLights.needsUpdate=t}function lt(e){return e.isMeshLambertMaterial||e.isMeshToonMaterial||e.isMeshPhongMaterial||e.isMeshStandardMaterial||e.isShadowMaterial||e.isShaderMaterial&&e.lights===!0}this.getActiveCubeFace=function(){return j},this.getActiveMipmapLevel=function(){return ee},this.getRenderTarget=function(){return M},this.setRenderTargetTextures=function(e,t,n){let r=L.get(e);r.__autoAllocateDepthBuffer=e.resolveDepthBuffer===!1,r.__autoAllocateDepthBuffer===!1&&(r.__useRenderToTexture=!1),L.get(e.texture).__webglTexture=t,L.get(e.depthTexture).__webglTexture=r.__autoAllocateDepthBuffer?void 0:n,r.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(e,t){let n=L.get(e);n.__webglFramebuffer=t,n.__useDefaultFramebuffer=t===void 0},this.setRenderTarget=function(e,t=0,n=0){M=e,j=t,ee=n;let r=null,i=!1,a=!1;if(e){let o=L.get(e);if(o.__useDefaultFramebuffer!==void 0){I.bindFramebuffer(F.FRAMEBUFFER,o.__webglFramebuffer),ne.copy(e.viewport),re.copy(e.scissor),ie=e.scissorTest,I.viewport(ne),I.scissor(re),I.setScissorTest(ie),N=-1;return}if(o.__webglFramebuffer===void 0)R.setupRenderTarget(e);else if(o.__hasExternalTextures)R.rebindTextures(e,L.get(e.texture).__webglTexture,L.get(e.depthTexture).__webglTexture);else if(e.depthBuffer){let t=e.depthTexture;if(o.__boundDepthTexture!==t){if(t!==null&&L.has(t)&&(e.width!==t.image.width||e.height!==t.image.height))throw Error(`THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.`);R.setupDepthRenderbuffer(e)}}let s=e.texture;(s.isData3DTexture||s.isDataArrayTexture||s.isCompressedArrayTexture)&&(a=!0);let c=L.get(e).__webglFramebuffer;e.isWebGLCubeRenderTarget?(r=Array.isArray(c[t])?c[t][n]:c[t],i=!0):r=e.samples>0&&R.useMultisampledRTT(e)===!1?L.get(e).__webglMultisampledFramebuffer:Array.isArray(c)?c[n]:c,ne.copy(e.viewport),re.copy(e.scissor),ie=e.scissorTest}else ne.copy(de).multiplyScalar(P).floor(),re.copy(fe).multiplyScalar(P).floor(),ie=pe;if(n!==0&&(r=O),I.bindFramebuffer(F.FRAMEBUFFER,r)&&I.drawBuffers(e,r),I.viewport(ne),I.scissor(re),I.setScissorTest(ie),i){let r=L.get(e.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_CUBE_MAP_POSITIVE_X+t,r.__webglTexture,n)}else if(a){let r=t;for(let t=0;t<e.textures.length;t++){let i=L.get(e.textures[t]);F.framebufferTextureLayer(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0+t,i.__webglTexture,n,r)}}else if(e!==null&&n!==0){let t=L.get(e.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,t.__webglTexture,n)}N=-1};function ut(e){let t=L.get(e);return(t.__readFormat!==e.format||t.__readType!==e.type)&&(t.__readFormat=e.format,t.__readType=e.type,t.__formatReadable=Ee.textureFormatReadable(e.format),t.__typeReadable=Ee.textureTypeReadable(e.type)),t}this.readRenderTargetPixels=function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget)){J(`WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);return}let c=L.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){I.bindFramebuffer(F.FRAMEBUFFER,c);try{let o=e.textures[s],c=o.format,l=o.type;e.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+s);let u=ut(o);if(u.__formatReadable===!1){J(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.`);return}if(u.__typeReadable===!1){J(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.`);return}t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i&&F.readPixels(t,n,r,i,Be.convert(c),Be.convert(l),a)}finally{let e=M===null?null:L.get(M).__webglFramebuffer;I.bindFramebuffer(F.FRAMEBUFFER,e)}}},this.readRenderTargetPixelsAsync=async function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget))throw Error(`THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);let c=L.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){if(t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i){I.bindFramebuffer(F.FRAMEBUFFER,c);let o=e.textures[s],l=o.format,u=o.type;e.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+s);let d=ut(o);if(d.__formatReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.`);if(d.__typeReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.`);let f=F.createBuffer();F.bindBuffer(F.PIXEL_PACK_BUFFER,f),F.bufferData(F.PIXEL_PACK_BUFFER,a.byteLength,F.STREAM_READ),F.readPixels(t,n,r,i,Be.convert(l),Be.convert(u),0),F.bindBuffer(F.PIXEL_PACK_BUFFER,null);let p=M===null?null:L.get(M).__webglFramebuffer;I.bindFramebuffer(F.FRAMEBUFFER,p);let m=F.fenceSync(F.SYNC_GPU_COMMANDS_COMPLETE,0);return F.flush(),await Ts(F,m,4),F.bindBuffer(F.PIXEL_PACK_BUFFER,f),F.getBufferSubData(F.PIXEL_PACK_BUFFER,0,a),F.bindBuffer(F.PIXEL_PACK_BUFFER,null),F.deleteBuffer(f),F.deleteSync(m),a}throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.`)}},this.copyFramebufferToTexture=function(e,t=null,n=0){let r=2**-n,i=Math.floor(e.image.width*r),a=Math.floor(e.image.height*r),o=t===null?0:t.x,s=t===null?0:t.y;R.setTexture2D(e,0),F.copyTexSubImage2D(F.TEXTURE_2D,n,0,0,o,s,i,a),I.unbindTexture()},this.copyTextureToTexture=function(e,t,n=null,r=null,i=0,a=0){let o,s,c,l,u,d,f,p,m,h=e.isCompressedTexture?e.mipmaps[a]:e.image;if(n!==null)o=n.max.x-n.min.x,s=n.max.y-n.min.y,c=n.isBox3?n.max.z-n.min.z:1,l=n.min.x,u=n.min.y,d=n.isBox3?n.min.z:0;else{let t=2**-i;o=Math.floor(h.width*t),s=Math.floor(h.height*t),c=e.isDataArrayTexture?h.depth:e.isData3DTexture?Math.floor(h.depth*t):1,l=0,u=0,d=0}r===null?(f=0,p=0,m=0):(f=r.x,p=r.y,m=r.z);let g=Be.convert(t.format),_=Be.convert(t.type),v;t.isData3DTexture?(R.setTexture3D(t,0),v=F.TEXTURE_3D):t.isDataArrayTexture||t.isCompressedArrayTexture?(R.setTexture2DArray(t,0),v=F.TEXTURE_2D_ARRAY):(R.setTexture2D(t,0),v=F.TEXTURE_2D),I.activeTexture(F.TEXTURE0),I.pixelStorei(F.UNPACK_FLIP_Y_WEBGL,t.flipY),I.pixelStorei(F.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),I.pixelStorei(F.UNPACK_ALIGNMENT,t.unpackAlignment);let y=I.getParameter(F.UNPACK_ROW_LENGTH),b=I.getParameter(F.UNPACK_IMAGE_HEIGHT),x=I.getParameter(F.UNPACK_SKIP_PIXELS),S=I.getParameter(F.UNPACK_SKIP_ROWS),C=I.getParameter(F.UNPACK_SKIP_IMAGES);I.pixelStorei(F.UNPACK_ROW_LENGTH,h.width),I.pixelStorei(F.UNPACK_IMAGE_HEIGHT,h.height),I.pixelStorei(F.UNPACK_SKIP_PIXELS,l),I.pixelStorei(F.UNPACK_SKIP_ROWS,u),I.pixelStorei(F.UNPACK_SKIP_IMAGES,d);let w=e.isDataArrayTexture||e.isData3DTexture,T=t.isDataArrayTexture||t.isData3DTexture;if(e.isDepthTexture){let n=L.get(e),r=L.get(t),h=L.get(n.__renderTarget),g=L.get(r.__renderTarget);I.bindFramebuffer(F.READ_FRAMEBUFFER,h.__webglFramebuffer),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,g.__webglFramebuffer);for(let n=0;n<c;n++)w&&(F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,L.get(e).__webglTexture,i,d+n),F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,L.get(t).__webglTexture,a,m+n)),F.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,F.DEPTH_BUFFER_BIT,F.NEAREST);I.bindFramebuffer(F.READ_FRAMEBUFFER,null),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else if(i!==0||e.isRenderTargetTexture||L.has(e)){let n=L.get(e),r=L.get(t);I.bindFramebuffer(F.READ_FRAMEBUFFER,k),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,A);for(let e=0;e<c;e++)w?F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,n.__webglTexture,i,d+e):F.framebufferTexture2D(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,n.__webglTexture,i),T?F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,r.__webglTexture,a,m+e):F.framebufferTexture2D(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,r.__webglTexture,a),i===0?T?F.copyTexSubImage3D(v,a,f,p,m+e,l,u,o,s):F.copyTexSubImage2D(v,a,f,p,l,u,o,s):F.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,F.COLOR_BUFFER_BIT,F.NEAREST);I.bindFramebuffer(F.READ_FRAMEBUFFER,null),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else T?e.isDataTexture||e.isData3DTexture?F.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h.data):t.isCompressedArrayTexture?F.compressedTexSubImage3D(v,a,f,p,m,o,s,c,g,h.data):F.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h):e.isDataTexture?F.texSubImage2D(F.TEXTURE_2D,a,f,p,o,s,g,_,h.data):e.isCompressedTexture?F.compressedTexSubImage2D(F.TEXTURE_2D,a,f,p,h.width,h.height,g,h.data):F.texSubImage2D(F.TEXTURE_2D,a,f,p,o,s,g,_,h);I.pixelStorei(F.UNPACK_ROW_LENGTH,y),I.pixelStorei(F.UNPACK_IMAGE_HEIGHT,b),I.pixelStorei(F.UNPACK_SKIP_PIXELS,x),I.pixelStorei(F.UNPACK_SKIP_ROWS,S),I.pixelStorei(F.UNPACK_SKIP_IMAGES,C),a===0&&t.generateMipmaps===!0&&t.mipmapsAutoUpdate===!0&&F.generateMipmap(v),I.unbindTexture()},this.initRenderTarget=function(e){L.get(e).__webglFramebuffer===void 0&&R.setupRenderTarget(e)},this.initTexture=function(e){e.isCubeTexture?R.setTextureCube(e,0):e.isData3DTexture?R.setTexture3D(e,0):e.isDataArrayTexture||e.isCompressedArrayTexture?R.setTexture2DArray(e,0):R.setTexture2D(e,0),I.unbindTexture()},this.resetState=function(){j=0,ee=0,M=null,I.reset(),Ve.reset()},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}get coordinateSystem(){return gs}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=lc._getDrawingBufferColorSpace(e),t.unpackColorSpace=lc._getUnpackColorSpace()}},Bh=Math.PI/180;function Vh(e,t,n=0,r=new X){let i=(90-e)*Bh,a=(t+180)*Bh,o=100+n;return r.set(-o*Math.cos(a)*Math.sin(i),o*Math.cos(i),o*Math.sin(a)*Math.sin(i))}function Hh(e){let t=e.clone().normalize();return{lat:90-Math.acos(t.y)/Bh,lon:Uh(Math.atan2(t.z,-t.x)/Bh-180)}}function Uh(e){return((e+180)%360+360)%360-180}function Wh(e){return e.getTime()/864e5+2440587.5-2451545}function Gh(e,t,n){return{lat:t,lon:Uh(e-(18.697374558+24.06570982441908*n)%24*15)}}function Kh(e,t,n){let r=(23.439-36e-8*n)*Bh;return{rightAscension:Math.atan2(Math.sin(e)*Math.cos(r)-Math.tan(t)*Math.sin(r),Math.cos(e))/Bh,declination:Math.asin(Math.sin(t)*Math.cos(r)+Math.cos(t)*Math.sin(r)*Math.sin(e))/Bh}}function qh(e){let t=Wh(e),n=(357.529+.98560028*t)*Bh,{rightAscension:r,declination:i}=Kh((280.459+.98564736*t+1.915*Math.sin(n)+.02*Math.sin(2*n))*Bh,0,t);return Gh(r,i,t)}var Jh=6378.14;function Yh(e,t){return e*Math.sin(t*Bh)}function Xh(e,t){return e*Math.cos(t*Bh)}function Zh(e){let t=Wh(e),n=t/36525,r=218.32+481267.881*n+Yh(6.29,135+477198.87*n)+Yh(-1.27,259.3-413335.36*n)+Yh(.66,235.7+890534.22*n)+Yh(.21,269.9+954397.74*n)+Yh(-.19,357.5+35999.05*n)+Yh(-.11,186.5+966404.03*n),i=Yh(5.13,93.3+483202.02*n)+Yh(.28,228.2+960400.89*n)+Yh(-.28,318.3+6003.15*n)+Yh(-.17,217.6-407332.21*n),a=.9508+Xh(.0518,135+477198.87*n)+Xh(.0095,259.3-413335.36*n)+Xh(.0078,235.7+890534.22*n)+Xh(.0028,269.9+954397.74*n),{rightAscension:o,declination:s}=Kh(r*Bh,i*Bh,t);return{...Gh(o,s,t),distanceKm:Jh/Math.sin(a*Bh)}}var Qh=1.022;function $h(){let e=new dd({side:1,transparent:!0,depthWrite:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:201,blendSrcAlpha:201,blendDstAlpha:201,vertexShader:`
      varying vec3 vNormal;
      varying vec3 vToCamera;
      void main() {
        vNormal = normalMatrix * normal;
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vToCamera = normalize(-viewPosition.xyz);
        gl_Position = projectionMatrix * viewPosition;
      }
    `,fragmentShader:`
      varying vec3 vNormal;
      varying vec3 vToCamera;
      void main() {
        float depth = clamp(-dot(normalize(vNormal), normalize(vToCamera)) / ${Math.sqrt(1-1/(Qh*Qh)).toFixed(4)}, 0.0, 1.0);
        float strength = pow(depth, 1.8) * 0.42;
        gl_FragColor = vec4(vec3(0.42, 0.58, 1.0) * strength, strength * 0.8);
      }
    `});return new Au(new ed(100*Qh,192,96),e)}var eg=2400,tg=-70,ng=80,rg=.75,ig=2,ag=125,og=.001,sg=.8,cg=2,lg=.1,ug=1.5,dg=1.05;function fg(e){return e<.5?4*e**3:1-(-2*e+2)**3/2}function pg(e,t){let n=e.lat*Bh,r=t.lat*Bh,i=Math.sin(n)*Math.sin(r)+Math.cos(n)*Math.cos(r)*Math.cos((t.lon-e.lon)*Bh);return Math.acos(mg(i,-1,1))/Bh}function mg(e,t,n){return Math.max(t,Math.min(n,e))}function hg(e,t){return t+((e-t)%360+540)%360-180}function gg(e,t,n,r=.9){let i=Math.tan(n*Bh/2),a=r*Math.min(1,e/Math.max(1,t))*i;return mg(100/Math.sin(Math.atan(a)),112,eg)}var _g=class{camera;reducedMotion;view;goal;home;viewerMoved=!1;dragging=!1;autoRotate=!1;flight=null;constructor(e,t,n){this.camera=e,this.reducedMotion=n,this.home={...t},this.view={...t},this.goal={...t}}setHome(e){let t=e.lat!==this.home.lat||e.lon!==this.home.lon;this.home={...e},this.viewerMoved||(this.goal.lat=e.lat,this.goal.distance=e.distance,t&&(this.goal.lon=hg(e.lon,this.view.lon)))}jumpToGoal(){Object.assign(this.view,this.goal)}goHome(){Object.assign(this.goal,this.home,{lon:hg(this.home.lon,this.view.lon)}),this.startFlight()}takeControl(){this.viewerMoved=!0}zoomBy(e,t){this.flight=null;let n=this.goal.distance;if(this.goal.distance=mg(n*e,112,eg),this.takeControl(),t&&e<1){let e=1-this.goal.distance/n;this.goal.lat=mg(this.goal.lat+(t.lat-this.goal.lat)*e,tg,ng),this.goal.lon+=(hg(t.lon,this.goal.lon)-this.goal.lon)*e}}panBy(e,t){this.flight=null;let n=(this.goal.distance-100)/125;this.goal.lat=mg(this.goal.lat+e*n,tg,ng),this.goal.lon+=t*n,this.takeControl()}dragTo(e,t,n,r){this.flight=null;let i=.18*this.view.distance/390*(r?2.2:1);this.goal.lon=e.lon-t*i,this.goal.lat=mg(e.lat+n*i,tg,ng),r&&(this.view.lon+=(this.goal.lon-this.view.lon)*.5,this.view.lat+=(this.goal.lat-this.view.lat)*.5)}flyTo(e,t){this.goal.lat=mg(e.lat,tg,ng),this.goal.lon=hg(e.lon,this.view.lon),t!==void 0&&(this.goal.distance=mg(t,112,eg)),this.takeControl(),this.startFlight()}track(e){this.goal.lat=mg(e.lat,tg,ng),this.goal.lon=hg(e.lon,this.view.lon),this.flight&&(this.flight.to.lat=this.goal.lat,this.flight.to.lon=this.goal.lon)}startFlight(){if(this.reducedMotion)return;if(this.flight){this.flight.to={...this.goal};return}let e=pg(this.view,this.goal),t=Math.max(this.view.distance,this.goal.distance)/Math.min(this.view.distance,this.goal.distance);if(e<ug&&t<dg)return;let n=mg(sg+e/120+Math.log(t)*.4,sg,cg);this.flight={from:{...this.view},to:{...this.goal},elapsedSeconds:0,durationSeconds:n}}isMoving(){return this.flight!==null||Math.abs(this.view.distance-this.goal.distance)>og||Math.abs(this.view.lat-this.goal.lat)>og||Math.abs(this.view.lon-this.goal.lon)>og}isSettled(){return!this.dragging&&!this.isMoving()}update(e,t){let n=e*60;if(this.autoRotate&&!this.dragging&&!this.flight){let t=Math.min(1,(this.goal.distance-100)/ag);this.goal.lon+=e*ig*t}if(this.view.lon>180||this.view.lon<-180){let e=this.view.lon>180?-360:360;this.view.lon+=e,this.goal.lon+=e,this.flight&&(this.flight.from.lon+=e,this.flight.to.lon+=e)}if(this.flight)this.advanceFlight(this.flight,e);else if(this.reducedMotion||!this.isMoving())Object.assign(this.view,this.goal);else{let e=1-(1-(t?.14:.08))**n;this.view.lat+=(this.goal.lat-this.view.lat)*e,this.view.lon+=(this.goal.lon-this.view.lon)*e,this.view.distance+=(this.goal.distance-this.view.distance)*e}Vh(this.view.lat,this.view.lon,this.view.distance-100,this.camera.position),this.camera.up.set(0,1,0),this.camera.lookAt(0,0,0),this.camera.updateMatrixWorld()}advanceFlight(e,t){e.elapsedSeconds+=Math.min(t,lg);let n=Math.min(1,e.elapsedSeconds/e.durationSeconds),r=fg(n),{from:i,to:a}=e;this.view.lat=i.lat+(a.lat-i.lat)*r,this.view.lon=i.lon+(a.lon-i.lon)*r,this.view.distance=i.distance*(a.distance/i.distance)**r,n>=1&&(this.flight=null,Object.assign(this.view,this.goal))}},vg=`/remotes/space/spa-assets/countryLabels-BACrJDad.json`,yg=25,bg=.2,xg=260;function Sg(e,t){return t.some(t=>e[0]<t[2]&&e[2]>t[0]&&e[1]<t[3]&&e[3]>t[1])}function Cg(e){return Array.isArray(e)?e.filter(e=>Array.isArray(e)&&typeof e[0]==`string`&&typeof e[1]==`number`&&typeof e[2]==`number`&&typeof e[3]==`number`):[]}var wg=class{container;labels=[];disposed=!1;constructor(e){this.container=e}async load(){try{let e=await fetch(vg);if(!e.ok||this.disposed)return;let t=Cg(await e.json());if(this.disposed)return;this.labels=t.map(([e,t,n,r])=>{let i=document.createElement(`div`);return i.className=`globe-country-label globe-overlay--hidden`,i.textContent=e,this.container.appendChild(i),{element:i,position:Vh(t,n,.02),area:r,width:0}})}catch{}}update(e,t,n){let r=t<xg;for(let t of this.labels){let{element:i}=t;if(!(t.area>yg||r)||e.insideHorizon(t.position)<bg){i.classList.add(`globe-overlay--hidden`);continue}let a=e.toScreen(t.position);if(a.depth>1){i.classList.add(`globe-overlay--hidden`);continue}t.width||=(i.classList.remove(`globe-overlay--hidden`),i.offsetWidth||60);let o=[a.x-t.width/2,a.y-8,a.x+t.width/2,a.y+8],s=o[0]>=0&&o[2]<=e.width&&o[1]>=0&&o[3]<=e.height&&!Sg(o,n);i.classList.toggle(`globe-overlay--hidden`,!s),s&&(n.push(o),i.style.transform=`translate(${a.x}px, ${a.y}px) translate(-50%, -50%)`)}}dispose(){this.disposed=!0;for(let e of this.labels)e.element.remove();this.labels=[]}};function Tg(){return{value:new X(1,0,0)}}var Eg=`
varying vec2 vUv;
varying vec3 vNormalDirection;
void main() {
  vUv = uv;
  vNormalDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,Dg=`
uniform sampler2D map;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vNormalDirection;
void main() {
  vec3 colour = texture2D(map, vUv).rgb;
  float sunHeight = dot(normalize(vNormalDirection), sunDirection);
  float night = 1.0 - smoothstep(-0.16, 0.04, sunHeight);
  colour = mix(colour, vec3(0.0012, 0.0016, 0.012), 0.62 * night);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;function Og(e,t){return new dd({uniforms:{map:{value:e},sunDirection:t},vertexShader:Eg,fragmentShader:Dg})}var kg=`/remotes/space/spa-assets/naturalEarthEurope-DlaecYnJ.json`,Ag=`/remotes/space/spa-assets/naturalEarthGlobal-CzP8j1qe.json`;function jg(e){if(typeof e!=`object`||!e)return!1;let t=e;return typeof t.land==`string`&&typeof t.bor==`string`&&typeof t.scale==`number`}function Mg(e){let t=atob(e),n=new Uint8Array(t.length);for(let e=0;e<t.length;e++)n[e]=t.charCodeAt(e);return new Int16Array(n.buffer)}function Ng(e){let t=1/0,n=1/0,r=-1/0,i=-1/0;for(let a of e)for(let e=0;e<a.length;e+=2)t=Math.min(t,a[e]),r=Math.max(r,a[e]),n=Math.min(n,a[e+1]),i=Math.max(i,a[e+1]);return[t,n,r,i]}function Pg(e,t,n){let r=[],i=[],a=0;for(;a<e.length;){let o=e[a]<<15|e[a+1];if(a+=2,o===0){n&&(r.push(i),i=[]);continue}let s=new Float32Array(o*2),c=0,l=0;for(let n=0;n<o;n++)c+=e[a++],l+=e[a++],s[n*2]=c/t,s[n*2+1]=l/t;n?i.push(s):r.push([s])}return r.map(e=>({rings:e,bounds:Ng(e)}))}function Fg(e){if(!jg(e))throw Error(`Natural Earth data is not in the expected format`);return{land:Pg(Mg(e.land),e.scale,!0),borders:Pg(Mg(e.bor),e.scale,!1)}}async function Ig(e){let t=await fetch(e);if(!t.ok)throw Error(`Natural Earth data failed to load (${t.status})`);return Fg(await t.json())}var Lg=null,Rg=null;function zg(){return Lg??=Ig(Ag).catch(e=>{throw Lg=null,e}),Lg}function Bg(){return Rg??=Ig(kg).catch(e=>{throw Rg=null,e}),Rg}function Vg(e,t,n,r){let i=[t[0],t[1]],a=0;for(let e=2;e<t.length;e+=2){let n=t[e]+a,r=n-i[i.length-2];r>180?(a-=360,n-=360):r<-180&&(a+=360,n+=360),i.push(n,t[e+1])}let o=i[i.length-2]-i[0];if(Math.abs(o)>300){let e=i[i.length-1]<0?-90:90;i.push(i[i.length-2],e,i[0],e)}let s=1/0,c=-1/0;for(let e=0;e<i.length;e+=2)s=Math.min(s,i[e]),c=Math.max(c,i[e]);for(let t of[0,360,-360])if(!(c+t<-180||s+t>180)){e.moveTo(n(i[0]+t),r(i[1]));for(let a=2;a<i.length;a+=2)e.lineTo(n(i[a]+t),r(i[a+1]));e.closePath()}}function Hg(e,t,n,r){e.beginPath(),e.moveTo(n(t[0]),r(t[1]));for(let i=2;i<t.length;i+=2)e.lineTo(n(t[i]),r(t[i+1]));e.stroke()}var Ug={ocean:`#252b39`,land:`#2e3545`,border:`#323c4c`},Wg=855828;function Gg(){return Math.min(screen.width,screen.height)<900||matchMedia(`(pointer: coarse)`).matches}function Kg(e,t){let n=new Ju(e);return n.colorSpace=ls,n.anisotropy=t.capabilities.getMaxAnisotropy(),n}function qg(e,t){try{return e.getImageData(t>>1,t>>1,1,1).data[3]!==0}catch{return!1}}function Jg(e,t){let n=t/2,r=document.createElement(`canvas`);r.width=t,r.height=n;let i=r.getContext(`2d`);if(!i)return null;let a=e=>(e+180)/360*t,o=e=>(90-e)/180*n;i.fillStyle=Ug.ocean,i.fillRect(0,0,t,n),i.fillStyle=Ug.land;for(let t of e.land){i.beginPath();for(let e of t.rings)Vg(i,e,a,o);i.fill(`evenodd`)}i.strokeStyle=Ug.border,i.lineWidth=Math.max(1,t/4096);for(let t of e.borders)Hg(i,t.rings[0],a,o);return qg(i,n)?r:null}function Yg(e){return Gg()?2048:Math.min(4096,e.capabilities.maxTextureSize)}var Xg=6371,Zg=/^orbit(\d)$/,Qg=`orbit1`;function $g(e,t){let n=[];for(let r of e.features){if(r.geometry.type!==`LineString`)continue;let e=r.properties?.track,i=typeof e==`string`?Zg.exec(e):null;if(!i)continue;let a=r.geometry.coordinates.map(([e,n,r])=>[e??0,n??0,Number.isFinite(r)?r:t]);n.push({index:Number(i[1]),points:a})}return n}function e_(e,t,n){let r=e.features.find(e=>e.properties?.track===Qg)?.properties?.step_s;return typeof r==`number`&&r>0?r:2*Math.PI*(Xg+t.alt_km)/Math.max(.1,t.velocity_kms)/Math.max(1,n-1)}function t_(e,t){let n=e.path;if(!n)return{lat:e.lat,lon:e.lon,altKm:e.altKm};let r=Math.max(0,(t-n.startMs)/1e3/n.stepSeconds),i=Math.min(Math.floor(r),n.points.length-1),a=Math.min(i+1,n.points.length-1),o=r-i,[s,c,l]=n.points[i],[u,d,f]=n.points[a];return{lon:s+(u-s)*o,lat:c+(d-c)*o,altKm:l+(f-l)*o}}function n_(e,t,n,r,i){let{position:a}=n,o=$g(n.ground_track,a.alt_km),s=o.find(e=>e.index===1),c=s&&s.points.length>=2?{points:s.points,stepSeconds:e_(n.ground_track,a,s.points.length),startMs:i}:null;return{noradId:e,name:t,lat:a.lat,lon:a.lon,altKm:a.alt_km,velocityKms:a.velocity_kms,orbits:o,path:c,active:r}}function r_(e,t){return Math.max(0,e)/Xg*t}var i_=class{camera;width=1;height=1;scratch=new X;toPoint=new X;raycaster=new _f;globeSphere=new Jl(new X,100);pointer=new tc;hit=new X;constructor(e){this.camera=e}toScreen(e){return this.scratch.copy(e).project(this.camera),{x:(this.scratch.x*.5+.5)*this.width,y:(-this.scratch.y*.5+.5)*this.height,depth:this.scratch.z}}isFacing(e){let t=this.camera.position;this.toPoint.copy(e).sub(t);let n=this.toPoint.length();this.toPoint.divideScalar(n);let r=t.dot(this.toPoint),i=t.lengthSq()-1e4,a=r*r-i;if(a<0)return!0;let o=-r-Math.sqrt(a);return o<0||o>n-.6}insideHorizon(e){let t=this.camera.position.length(),n=100/t;return(this.scratch.copy(e).normalize().dot(this.camera.position)/t-n)/(1-n)}latLonAt(e,t){return this.pointer.set(e/this.width*2-1,-(t/this.height)*2+1),this.raycaster.setFromCamera(this.pointer,this.camera),this.raycaster.ray.intersectSphere(this.globeSphere,this.hit)?Hh(this.hit):null}},a_=`<svg width="60" height="60" viewBox="0 0 60 60" overflow="visible" aria-hidden="true"><circle cx="30" cy="30" r="13.1" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="30" cy="30" r="5.2" fill="#c8ff00"/></svg>`,o_=20,s_=class{element=document.createElement(`div`);position=new X;placed=!1;constructor(e){this.element.className=`globe-home-marker globe-overlay--hidden`,this.element.innerHTML=a_,e.appendChild(this.element)}setLocation(e){this.placed=e!==null,e&&Vh(e.lat,e.lon,.03,this.position)}update(e){let t=this.placed&&e.isFacing(this.position);if(this.element.classList.toggle(`globe-overlay--hidden`,!t),!t)return null;let{x:n,y:r}=e.toScreen(this.position);return this.element.style.transform=`translate(${n}px, ${r}px)`,[n-o_,r-o_,n+o_,r+o_]}dispose(){this.element.remove()}},c_=5;function l_(e,t){switch(e){case`ArrowUp`:return t.panBy(c_,0),!0;case`ArrowDown`:return t.panBy(-5,0),!0;case`ArrowLeft`:return t.panBy(0,-5),!0;case`ArrowRight`:return t.panBy(0,c_),!0;case`+`:case`=`:return t.zoomBy(rg),!0;case`-`:case`_`:return t.zoomBy(1/rg),!0;case`Home`:case`0`:return t.goHome(),!0;default:return!1}}var u_=1737.4,d_=100/Xg,f_=`
varying vec3 vNormalDirection;
void main() {
  // The mesh is only ever moved, never turned, so its own normal is the scene's.
  vNormalDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,p_=`
uniform vec3 sunDirection;
varying vec3 vNormalDirection;
void main() {
  float sunHeight = dot(normalize(vNormalDirection), sunDirection);
  float light = smoothstep(-0.03, 0.12, sunHeight) * (0.55 + 0.45 * max(sunHeight, 0.0));
  vec3 colour = vec3(0.80, 0.79, 0.76) * max(light, 0.035);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;function m_(e){return new Au(new ed(u_*d_,48,24),new dd({uniforms:{sunDirection:e},vertexShader:f_,fragmentShader:p_}))}function h_(e,t){let n=Zh(t);Vh(n.lat,n.lon,n.distanceKm*d_-100,e.position)}var g_=4;function __(e,t,n,r={}){let i=null,a=0,o=new Map,s=0,c=t=>{let n=e.getBoundingClientRect();return{x:t.clientX-n.left,y:t.clientY-n.top}},l=()=>{let[e,t]=[...o.values()];return Math.hypot(e.x-t.x,e.y-t.y)},u=()=>{i=null,t.dragging=o.size>0,e.classList.remove(`globe-canvas--dragging`)},d=n=>{let r=n.pointerType===`touch`;if(r){if(o.set(n.pointerId,{x:n.clientX,y:n.clientY}),o.size===2){s=l(),i=null;return}if(o.size>2)return}i={x:n.clientX,y:n.clientY,goal:{lat:t.goal.lat,lon:t.goal.lon},isTouch:r},a=0,t.dragging=!0,e.setPointerCapture(n.pointerId),e.classList.add(`globe-canvas--dragging`)},f=e=>{if(o.has(e.pointerId)&&(o.set(e.pointerId,{x:e.clientX,y:e.clientY}),o.size===2&&s)){let e=l();t.zoomBy((s/e)**1.8),t.view.distance+=(t.goal.distance-t.view.distance)*.6,s=e;return}if(i){let n=e.clientX-i.x,r=e.clientY-i.y;a=Math.max(a,Math.abs(n)+Math.abs(r)),a>g_&&t.takeControl(),t.dragTo(i.goal,n,r,i.isTouch);return}let n=c(e);e.pointerType!==`touch`&&r.onHover?.(n)},p=e=>{if(i&&a<=g_&&e.type===`pointerup`){let t=c(e);r.onTap?.(t.x,t.y,i.isTouch)}o.delete(e.pointerId),o.size<2&&(s=0),u()},m=()=>{r.onHover?.(null)},h=e=>{e.preventDefault();let r=Math.exp(e.deltaY*(e.deltaMode?.05:.0015)),i=c(e);t.zoomBy(r,n.latLonAt(i.x,i.y))};return e.addEventListener(`pointerdown`,d),e.addEventListener(`pointermove`,f),e.addEventListener(`pointerup`,p),e.addEventListener(`pointercancel`,p),e.addEventListener(`pointerleave`,m),e.addEventListener(`wheel`,h,{passive:!1}),()=>{e.removeEventListener(`pointerdown`,d),e.removeEventListener(`pointermove`,f),e.removeEventListener(`pointerup`,p),e.removeEventListener(`pointercancel`,p),e.removeEventListener(`pointerleave`,m),e.removeEventListener(`wheel`,h)}}var v_=18;function y_(e,t,n,r,i){let a=document.createElement(`canvas`);a.width=a.height=n;let o=a.getContext(`2d`);if(!o)return null;let s=(e,r)=>{let i=(90-t*r)/v_*.5,a=e*Bh*t;return[(.5+i*Math.cos(a))*n,(.5+i*Math.sin(a))*n]},c=e=>t>0?e[3]>=70:e[1]<=-70,l=e=>{let[t,n]=s(e[0],e[1]);o.moveTo(t,n);for(let r=2;r<e.length;r+=2)[t,n]=s(e[r],e[r+1]),o.lineTo(t,n)};o.fillStyle=Ug.ocean,o.fillRect(0,0,n,n),o.fillStyle=Ug.land;for(let t of e.land)if(c(t.bounds)){o.beginPath();for(let e of t.rings)l(e),o.closePath();o.fill(`evenodd`)}o.strokeStyle=Ug.border,o.lineWidth=Math.max(1,n/1400),o.lineJoin=`round`;for(let t of e.borders)c(t.bounds)&&(o.beginPath(),l(t.rings[0]),o.stroke());if(!qg(o,n))return null;let u=new ed(100.024,384,24,0,Math.PI*2,t>0?0:162*Bh,v_*Bh),d=u.attributes.position,f=u.attributes.uv,p=new X;for(let e=0;e<d.count;e++){p.fromBufferAttribute(d,e);let{lat:t,lon:r}=Hh(p),[i,a]=s(r,t);f.setXY(e,i/n,1-a/n)}return f.needsUpdate=!0,new Au(u,Og(Kg(a,r),i))}function b_(e,t,n){let r=Gg(),i=r?2048:Math.min(4096,t.capabilities.maxTextureSize),a=r?1024:2048;return[y_(e,1,i,t,n),y_(e,-1,a,t,n)].filter(e=>e!==null)}var x_=new Cl,S_=new X,C_=class extends Zd{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new Wl([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new Wl([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new hf(t,6,1);return this.setAttribute(`instanceStart`,new ou(n,3,0)),this.setAttribute(`instanceEnd`,new ou(n,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new hf(t,6,1);return this.setAttribute(`instanceColorStart`,new ou(n,3,0)),this.setAttribute(`instanceColorEnd`,new ou(n,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new td(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Cl);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),x_.setFromBufferAttribute(t),this.boundingBox.union(x_))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Jl),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let r=0;for(let i=0,a=e.count;i<a;i++)S_.fromBufferAttribute(e,i),r=Math.max(r,n.distanceToSquared(S_)),S_.fromBufferAttribute(t,i),r=Math.max(r,n.distanceToSquared(S_));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}};$.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new tc},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},Mf.line={uniforms:cd.merge([$.common,$.fog,$.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = perspective ? normalize( mix( start.xyz, end.xyz, 0.5 ) ) : vec3( 0.0, 0.0, - 1.0 );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;

				// only shift the depth of vertices in front of the camera (#35137)
				if ( clip.w > 0.0 ) clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				float len;

				if ( isOrthographic ) {

					// View rays are parallel to the z axis so the distance reduces to camera-space XY
					vec2 lineDir = worldEnd.xy - worldStart.xy;
					float t = clamp( dot( worldPos.xy - worldStart.xy, lineDir ) / dot( lineDir, lineDir ), 0.0, 1.0 );
					len = length( worldStart.xy + lineDir * t - worldPos.xy );

				} else {

					// Find the closest points on the view ray and the line segment
					vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
					vec3 lineDir = worldEnd - worldStart;
					vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

					vec3 p1 = worldStart + lineDir * params.x;
					vec3 p2 = rayEnd * params.y;
					vec3 delta = p1 - p2;
					len = length( delta );

				}

				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};var w_=class extends dd{constructor(e){super({type:`LineMaterial`,uniforms:cd.clone(Mf.line.uniforms),vertexShader:Mf.line.vertexShader,fragmentShader:Mf.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return`WORLD_UNITS`in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return`USE_DASH`in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return`USE_ALPHA_TO_COVERAGE`in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE=``:delete this.defines.USE_ALPHA_TO_COVERAGE)}},T_=new bc,E_=new X,D_=new X,O_=new bc,k_=new bc,A_=new bc,j_=new X,M_=new Tc,N_=new Df,P_=new X,F_=new Cl,I_=new Jl,L_=new bc,R_,z_;function B_(e,t,n){return L_.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),L_.multiplyScalar(1/L_.w),L_.x=z_/n.width,L_.y=z_/n.height,L_.applyMatrix4(e.projectionMatrixInverse),L_.multiplyScalar(1/L_.w),Math.abs(Math.max(L_.x,L_.y))}function V_(e,t){let n=e.matrixWorld,r=e.geometry,i=r.attributes.instanceStart,a=r.attributes.instanceEnd,o=Math.min(r.instanceCount,i.count);for(let r=0,s=o;r<s;r++){N_.start.fromBufferAttribute(i,r),N_.end.fromBufferAttribute(a,r),N_.applyMatrix4(n);let o=new X,s=new X;R_.distanceSqToSegment(N_.start,N_.end,s,o),s.distanceTo(o)<z_*.5&&t.push({point:s,pointOnLine:o,distance:R_.origin.distanceTo(s),object:e,face:null,faceIndex:r,uv:null,uv1:null})}}function H_(e,t,n){let r=t.projectionMatrix,i=e.material.resolution,a=e.matrixWorld,o=e.geometry,s=o.attributes.instanceStart,c=o.attributes.instanceEnd,l=Math.min(o.instanceCount,s.count),u=-t.near;R_.at(1,A_),A_.w=1,A_.applyMatrix4(t.matrixWorldInverse),A_.applyMatrix4(r),A_.multiplyScalar(1/A_.w),A_.x*=i.x/2,A_.y*=i.y/2,A_.z=0,j_.copy(A_),M_.multiplyMatrices(t.matrixWorldInverse,a);for(let t=0,o=l;t<o;t++){if(O_.fromBufferAttribute(s,t),k_.fromBufferAttribute(c,t),O_.w=1,k_.w=1,O_.applyMatrix4(M_),k_.applyMatrix4(M_),O_.z>u&&k_.z>u)continue;if(O_.z>u){let e=O_.z-k_.z,t=(O_.z-u)/e;O_.lerp(k_,t)}else if(k_.z>u){let e=k_.z-O_.z,t=(k_.z-u)/e;k_.lerp(O_,t)}O_.applyMatrix4(r),k_.applyMatrix4(r),O_.multiplyScalar(1/O_.w),k_.multiplyScalar(1/k_.w),O_.x*=i.x/2,O_.y*=i.y/2,k_.x*=i.x/2,k_.y*=i.y/2,N_.start.copy(O_),N_.start.z=0,N_.end.copy(k_),N_.end.z=0;let o=N_.closestPointToPointParameter(j_,!0);N_.at(o,P_);let l=ec.lerp(O_.z,k_.z,o),d=l>=-1&&l<=1,f=j_.distanceTo(P_)<z_*.5;if(d&&f){N_.start.fromBufferAttribute(s,t),N_.end.fromBufferAttribute(c,t),N_.start.applyMatrix4(a),N_.end.applyMatrix4(a);let r=new X,i=new X;R_.distanceSqToSegment(N_.start,N_.end,i,r),n.push({point:i,pointOnLine:r,distance:R_.origin.distanceTo(i),object:e,face:null,faceIndex:t,uv:null,uv1:null})}}}var U_=class extends Au{constructor(e=new C_,t=new w_({color:Math.random()*16777215})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)E_.fromBufferAttribute(t,e),D_.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+E_.distanceTo(D_);let i=new hf(r,2,1);return e.setAttribute(`instanceDistanceStart`,new ou(i,1,0)),e.setAttribute(`instanceDistanceEnd`,new ou(i,1,1)),this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;if(r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`),n===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;R_=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material;z_=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),I_.copy(o.boundingSphere).applyMatrix4(a);let c;if(c=n?z_*.5:B_(r,Math.max(r.near,I_.distanceToPoint(R_.origin)),s.resolution),I_.radius+=c,R_.intersectsSphere(I_)===!1)return;o.boundingBox===null&&o.computeBoundingBox(),F_.copy(o.boundingBox).applyMatrix4(a);let l;l=n?z_*.5:B_(r,Math.max(r.near,F_.distanceToPoint(R_.origin)),s.resolution),F_.expandByScalar(l),R_.intersectsBox(F_)!==!1&&(n?V_(this,t):H_(this,r,t))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(T_),this.material.uniforms.resolution.value.set(T_.z,T_.w))}},W_=class extends C_{constructor(){super(),this.isLineGeometry=!0,this.type=`LineGeometry`}setPositions(e){let t=e.length-3,n=new Float32Array(2*t);for(let r=0;r<t;r+=3)n[2*r]=e[r],n[2*r+1]=e[r+1],n[2*r+2]=e[r+2],n[2*r+3]=e[r+3],n[2*r+4]=e[r+4],n[2*r+5]=e[r+5];return super.setPositions(n),this}setColors(e){let t=e.length-3,n=new Float32Array(2*t);for(let r=0;r<t;r+=3)n[2*r]=e[r],n[2*r+1]=e[r+1],n[2*r+2]=e[r+2],n[2*r+3]=e[r+3],n[2*r+4]=e[r+4],n[2*r+5]=e[r+5];return super.setColors(n),this}setFromPoints(e){let t=e.length-1,n=new Float32Array(6*t);for(let r=0;r<t;r++)n[6*r]=e[r].x,n[6*r+1]=e[r].y,n[6*r+2]=e[r].z||0,n[6*r+3]=e[r+1].x,n[6*r+4]=e[r+1].y,n[6*r+5]=e[r+1].z||0;return super.setPositions(n),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}},G_=class extends U_{constructor(e=new W_,t=new w_({color:Math.random()*16777215})){super(e,t),this.isLine2=!0,this.type=`Line2`}},K_=13172480,q_=16777215,J_=1.6,Y_={0:.22,1:.8,2:.55,3:.3},X_=new Set([0,1,2,3]),Z_=16,Q_=0;function $_(){return Q_=Q_%255+1,Q_}function ev(e,t){let n=Math.floor((e.length-1)*.6),r=e.length-1-n;if(r<Z_)return[{points:[...e],opacity:t}];let i=[{points:e.slice(0,n+1),opacity:t}];for(let a=0;a<Z_;a++){let o=n+Math.round(r*a/Z_),s=n+Math.round(r*(a+1)/Z_),c=1-(a+1)/17;i.push({points:e.slice(o,s+1),opacity:t*c*c})}return i}var tv=.5,nv=3e3,rv=600;function iv(e){return e.userData.baseOpacity}var av=.22,ov=1.2,sv=.3,cv=.15,lv=180,uv=24,dv=36,fv=dv/2,pv=`<svg width="${dv}" height="${dv}" viewBox="0 0 96 96" aria-hidden="true"><path d="M48 37 L57 48 L48 59 L39 48 Z" fill="currentColor"/><rect x="20" y="44" width="15" height="8" fill="currentColor" opacity="0.6"/><rect x="61" y="44" width="15" height="8" fill="currentColor" opacity="0.6"/><line x1="48" y1="37" x2="48" y2="27" stroke="currentColor" stroke-width="3" opacity="0.6"/></svg>`,mv=`<svg width="${dv}" height="${dv}" viewBox="0 0 96 96" aria-hidden="true"><rect x="8" y="8" width="80" height="80" fill="rgba(0,0,0,0.10)"/><path d="M22 8 H8 V22 M74 8 H88 V22 M8 74 V88 H22 M88 74 V88 H74" fill="none" stroke="#c8ff00" stroke-width="2.5" stroke-linecap="square"/></svg>`;function hv(e){return`${Math.round(e).toLocaleString(`en-GB`)} KM`}function gv(e){return Math.acos(Xg/(Xg+Math.max(0,e)))}function _v(e,t,n){let r=e.lat*Bh,i=e.lon*Bh,a=Math.asin(Math.sin(r)*Math.cos(t)+Math.cos(r)*Math.sin(t)*Math.cos(n)),o=i+Math.atan2(Math.sin(n)*Math.sin(t)*Math.cos(r),Math.cos(t)-Math.sin(r)*Math.sin(a));return{lat:a/Bh,lon:o/Bh}}function vv(e,t){let n=[];for(let r=0;r<=lv;r++)n.push(_v(e,t,r/lv*2*Math.PI));return n}function yv(e,t){let n=gv(t),r=[];for(let t=1;t<=uv;t++)r.push(vv(e,t/uv*n));return r}function bv(){let e=document.createElement(`div`);e.className=`globe-sat globe-overlay--hidden`;let t=document.createElement(`span`);t.className=`globe-sat-bracket`,t.innerHTML=mv;let n=document.createElement(`span`);n.className=`globe-sat-glyph`,n.innerHTML=pv;let r=document.createElement(`span`);r.className=`iss-label globe-sat-label`;let i=document.createElement(`span`),a=document.createElement(`span`);return a.className=`iss-tracking-badge`,r.append(i,a),e.append(t,n,r),{marker:e,name:i,altitude:a}}function xv(e,t,n){let r=new Float32Array((1+t.length*181)*3);e.toArray(r,0),t.forEach((e,t)=>e.forEach((e,n)=>e.toArray(r,(1+t*181+n)*3)));let i=(e,t)=>1+e*181+t,a=[];for(let e=0;e<lv;e++)a.push(0,i(0,e),i(0,e+1));for(let e=0;e<t.length-1;e++)for(let t=0;t<lv;t++){let n=i(e,t),r=i(e,t+1),o=i(e+1,t),s=i(e+1,t+1);a.push(n,o,s,n,s,r)}let o=new nu;o.setAttribute(`position`,new Vl(r,3)),o.setIndex(a);let s=new vu({color:0,transparent:!0,opacity:av,depthWrite:!1,side:2});s.userData.baseOpacity=av,s.stencilWrite=!0,s.stencilRef=n,s.stencilFunc=519,s.stencilZPass=ms,s.stencilFail=ps,s.stencilZFail=ps;let c=new Au(o,s);return c.renderOrder=-1,c}function Sv(e,t,n){let r=new Float32Array((1+t.length)*3);e.toArray(r,0),t.forEach((e,t)=>e.toArray(r,(1+t)*3));let i=[];for(let e=0;e<t.length-1;e++)i.push(0,e+1,e+2);let a=new Float32Array((1+t.length)*4);a[3]=1;let o=new nu;o.setAttribute(`position`,new Vl(r,3)),o.setAttribute(`color`,new Vl(a,4)),o.setIndex(i);let s=new vu({color:16777215,vertexColors:!0,transparent:!0,opacity:sv,depthWrite:!1,side:2});return s.userData.baseOpacity=sv,s.stencilWrite=!0,s.stencilRef=n,s.stencilFunc=517,s.stencilZPass=ms,s.stencilFail=ps,s.stencilZFail=ps,new Au(o,s)}function Cv(e,t){e.group.traverse(e=>{if(!(e instanceof Au))return;let n=e.material;n.opacity=iv(n)*t}),e.marker.style.opacity=t>=1?``:String(t)}var wv=class{overlay;root=new $c;drawn=new Map;resolution=new tc(1,1);lineMaterials=new Set;trackVisible=!0;trackOwnerNoradId=null;footprintVisible=!0;leaving=new Map;arriving=new Map;scratchFrom=new X;scratchTo=new X;constructor(e,t){this.overlay=t,e.add(this.root)}setResolution(e,t){this.resolution.set(e,t);for(let e of this.lineMaterials)e.resolution.copy(this.resolution)}setSatellites(e,t=!1){let n=new Set(e.map(e=>e.noradId)),r=performance.now();for(let[e,i]of this.drawn)n.has(e)||(this.drawn.delete(e),this.arriving.delete(e),this.leaving.set(i,{startMs:t?null:r,heldAtMs:r}));for(let t of e)this.draw(t)}setTrackVisible(e){this.trackVisible=e,this.applyTrackVisibility()}setTrackOwner(e){this.trackOwnerNoradId=e,this.applyTrackVisibility()}isTrackShown(e){return this.trackVisible&&e===this.trackOwnerNoradId}applyTrackVisibility(){for(let e of this.drawn.values()){let t=this.isTrackShown(e.satellite.noradId);for(let n of e.orbitLines)n.visible=t}}setFootprintVisible(e){this.footprintVisible=e;for(let t of this.drawn.values())t.footprint.visible=e}releaseDepartures(){let e=performance.now();for(let t of this.leaving.values())t.startMs??=e}isAnimating(){return this.leaving.size>0||this.arriving.size>0}advanceFades(){let e=performance.now();for(let[t,n]of this.leaving){if(n.startMs===null){if(e-n.heldAtMs<nv)continue;n.startMs=e}let r=(e-n.startMs)/rv;r>=1?(this.disposeGeometry(t),t.marker.remove(),this.leaving.delete(t)):Cv(t,1-r)}for(let[t,n]of this.arriving){let r=this.drawn.get(t),i=(e-n)/rv;Cv(r,Math.min(1,i)),i>=1&&this.arriving.delete(t)}}find(e){let t=this.drawn.get(e);return t?{...t.satellite,...t.place}:null}advanceMotion(e,t){let n=!1;for(let r of this.drawn.values()){if(r.place=t_(r.satellite,t),Vh(r.place.lat,r.place.lon,r_(r.place.altKm,100),r.position),r.follower.quaternion.setFromUnitVectors(this.scratchFrom.copy(r.drawnPosition).normalize(),this.scratchTo.copy(r.position).normalize()),n)continue;let i=e.toScreen(r.position),a=i.depth<=1&&e.isFacing(r.position),o=r.lastScreen;n=a!==(o!==null)||o!==null&&Math.hypot(i.x-o.x,i.y-o.y)>=tv}return n}pick(e,t,n,r=18){let i=null,a=r*r;for(let[r,o]of this.drawn){if(!e.isFacing(o.position))continue;let s=e.toScreen(o.position);if(s.depth>1)continue;let c=(s.x-t)**2+(s.y-n)**2;c>=a||(a=c,i=r)}return i}update(e,t){for(let t of this.leaving.keys())this.placeMarker(e,t);for(let n of this.drawn.values()){let r=this.placeMarker(e,n);n.lastScreen=r?{x:r.x,y:r.y}:null,r&&t.push([r.x-fv,r.y-fv,r.x+fv,r.y+fv])}}placeMarker(e,t){let n=e.toScreen(t.position),r=n.depth<=1&&e.isFacing(t.position);return t.marker.classList.toggle(`globe-overlay--hidden`,!r),r?(t.marker.style.transform=`translate(${n.x}px, ${n.y}px)`,n):null}wideLine(e,t){let n=new W_;n.setPositions(e.flatMap(e=>[e.x,e.y,e.z]));let r=new w_({color:t.colour,linewidth:t.widthPx,transparent:!0,opacity:t.opacity,dashed:t.dash!==null,dashSize:t.dash?.size??1,gapSize:t.dash?.gap??1});r.userData.baseOpacity=t.opacity,r.stencilWrite=!0,r.stencilRef=$_(),r.stencilFunc=517,r.stencilZPass=ms,r.stencilFail=ps,r.stencilZFail=ps,r.resolution.copy(this.resolution),this.lineMaterials.add(r);let i=new G_(n,r);return t.dash&&i.computeLineDistances(),i}draw(e){let t=this.drawn.get(e.noradId);if(t&&this.disposeGeometry(t),!t){for(let t of this.leaving.keys())t.satellite.noradId===e.noradId&&(this.disposeGeometry(t),t.marker.remove(),this.leaving.delete(t));this.arriving.set(e.noradId,performance.now())}let n=t?{marker:t.marker,name:t.name,altitude:t.altitude}:bv();t||this.overlay.appendChild(n.marker);let r=e.active?K_:q_,i=t_(e,performance.now()),a=r_(i.altKm,100),o=Vh(i.lat,i.lon,a),s=new $c,c=e.orbits.filter(e=>X_.has(e.index)&&e.points.length>=2),l=Math.max(...c.map(e=>e.index)),u=c.flatMap(t=>{let n=t.points.map(([e,t,n])=>Vh(t,e,r_(n,100))),i=Y_[t.index];return(t.index===l?ev(n,i):[{points:n,opacity:i}]).map(n=>{let i=this.wideLine(n.points,{colour:r,opacity:n.opacity,widthPx:J_,dash:t.index===0?{size:.4,gap:1.8}:null});return i.visible=this.isTrackShown(e.noradId),i})}),d=this.wideLine([Vh(i.lat,i.lon,0),o],{colour:r,opacity:.55,widthPx:J_,dash:{size:.6,gap:.6}}),f=new $c,p=yv(i,i.altKm).map(e=>e.map(e=>Vh(e.lat,e.lon,cv))),m=p[p.length-1],h=$_();f.add(xv(Vh(i.lat,i.lon,cv),p,h),Sv(o,m,h),this.wideLine(m,{colour:0,opacity:1,widthPx:ov,dash:null})),f.visible=this.footprintVisible;let g=new $c;g.add(d,f),s.add(...u,g),this.root.add(s),n.name.textContent=e.name,n.altitude.textContent=hv(e.altKm),n.marker.classList.toggle(`globe-sat--active`,e.active),n.marker.dataset.noradId=e.noradId,this.drawn.set(e.noradId,{satellite:e,place:i,position:o,drawnPosition:o.clone(),group:s,orbitLines:u,follower:g,footprint:f,lastScreen:t?.lastScreen??null,...n})}disposeGeometry(e){e.group.removeFromParent(),e.group.traverse(e=>{if(!(e instanceof Au))return;e.geometry.dispose();let t=e.material;t instanceof w_&&this.lineMaterials.delete(t),t.dispose()})}dispose(){for(let e of[...this.drawn.values(),...this.leaving.keys()])this.disposeGeometry(e),e.marker.remove();this.drawn.clear(),this.leaving.clear(),this.arriving.clear(),this.root.removeFromParent()}};function Tv(e){return e[0]>=-45&&e[2]<=60&&e[1]>=20&&e[3]<=78}var Ev=300;function Dv(e){for(let t of[.35,.55,.7,.82,.9]){let n=e.filter(e=>e.facing>=t);if(!n.length)continue;let r=n.map(e=>e.position.lon),i=n.map(e=>e.position.lat),a=[Math.min(...r),Math.min(...i),Math.max(...r),Math.max(...i)];if(a[2]-a[0]<=120||t===.9)return a}return null}var Ov=class{globalSet;scene;canvas=document.createElement(`canvas`);context;canvasSize;material;mesh=null;drawnBounds=null;lastCheckMs=0;europeSet=null;europeRequested=!1;disposed=!1;constructor(e,t,n,r){this.globalSet=e,this.scene=r,this.canvasSize=Math.min(Gg()?2048:4096,t.capabilities.maxTextureSize),this.canvas.width=this.canvas.height=this.canvasSize,this.context=this.canvas.getContext(`2d`);let i=Kg(this.canvas,t);i.generateMipmaps=!0,this.material=Og(i,n)}update(e,t){if(!this.context||this.disposed||this.drawnBounds&&t-this.lastCheckMs<Ev||(this.lastCheckMs=t,e.viewDistance>700||!e.settled))return;let n=Dv(e.sampleViewport());if(!n||n[2]-n[0]>170||n[1]>68||n[3]<-68){this.hide();return}let r=Math.max(-74,n[1]),i=Math.min(74,n[3]),[a,,o]=n,s=this.drawnBounds;if(!s||a<s[0]||o>s[2]||r<s[1]||i>s[3]||s[2]-s[0]>(o-a)*2.6){let t=(o-a)*.35+.5,n=(i-r)*.35+.5,s=[a-t,Math.max(-74,r-n),o+t,Math.min(74,i+n)];if(s[3]-s[1]<4||s[0]<-180||s[2]>180){this.hide();return}this.draw(s,e.pixelsPerDegree)}this.mesh.visible=!0}hide(){this.mesh&&(this.mesh.visible=!1)}setFor(e){return Tv(e)?this.europeSet?this.europeSet:(this.europeRequested||(this.europeRequested=!0,Bg().then(e=>{this.europeSet=e,this.drawnBounds=null}).catch(()=>{this.europeRequested=!1})),this.globalSet):this.globalSet}draw(e,t){let n=this.context,r=this.canvasSize,[i,a,o,s]=e,c=r/(o-i),l=r/(s-a),u=e=>(e-i)*c,d=e=>(s-e)*l,f=e=>!(e[2]<i||e[0]>o||e[3]<a||e[1]>s),p=this.setFor(e);n.setTransform(1,0,0,1,0,0),n.fillStyle=Ug.ocean,n.fillRect(0,0,r,r),n.fillStyle=Ug.land;for(let e of p.land)if(f(e.bounds)){n.beginPath();for(let t of e.rings)Vg(n,t,u,d);n.fill(`evenodd`)}n.strokeStyle=Ug.border,n.lineWidth=Math.max(1,1.2*l/t),n.lineJoin=`round`;for(let e of p.borders)f(e.bounds)&&Hg(n,e.rings[0],u,d);this.material.uniforms.map.value.needsUpdate=!0;let m=new ed(100.02,128,128,(i+180)*Bh,(o-i)*Bh,(90-s)*Bh,(s-a)*Bh);this.mesh?(this.mesh.geometry.dispose(),this.mesh.geometry=m):(this.mesh=new Au(m,this.material),this.scene.add(this.mesh)),this.drawnBounds=e}dispose(){this.disposed=!0,this.mesh?.geometry.dispose(),this.material.uniforms.map.value.dispose(),this.material.dispose()}},kv=8e3,Av=[[2400,1,.6],[600,1.6,.75],[110,2.2,.95]];function jv(e,t,n){let r=new Float32Array(e*3),i=0;for(;i<e;){let e=Math.random()*2-1,t=Math.random()*2-1,n=Math.random()*2-1,a=Math.hypot(e,t,n);if(a>1||a<.1)continue;let o=kv/a;r[i*3]=e*o,r[i*3+1]=t*o,r[i*3+2]=n*o,i++}let a=new nu;return a.setAttribute(`position`,new Vl(r,3)),new Gu(a,new Bu({color:16777215,size:t,sizeAttenuation:!1,transparent:!0,opacity:n,depthWrite:!1}))}function Mv(){return Av.map(([e,t,n])=>jv(e,t,n))}var Nv=`/remotes/space/spa-assets/ukDetailPatch-Dv1GEHqo.webp`;function Pv(e,t){let n=Og(null,t),r=new Au(new ed(100.01,160,128,164*Bh,28*Bh,26*Bh,22*Bh),n);return r.visible=!1,new Vd().load(Nv,t=>{t.colorSpace=ls,t.anisotropy=e.capabilities.getMaxAnisotropy(),n.uniforms.map.value=t,r.visible=!0}),r}var Fv=30,Iv=200,Lv=900,Rv=1,zv=24,Bv=300,Vv=kv+eg+600,Hv=1e3,Uv=1.5,Wv={lat:40,lon:-10};function Gv(e){let t=[{canvas:e,antialias:!0,stencil:!0},{canvas:e,antialias:!1,stencil:!0},{canvas:e,antialias:!1,stencil:!0,powerPreference:`low-power`}];for(let e of t)try{return new zh(e)}catch{}return null}function Kv(e){e.traverse(e=>{if(!(e instanceof Au||e instanceof Gu))return;e.geometry.dispose();let t=Array.isArray(e.material)?e.material:[e.material];for(let e of t){for(let t of Object.values(e))t instanceof yc&&t.dispose();let t=e.uniforms;for(let e of Object.values(t??{}))e.value instanceof yc&&e.value.dispose();e.dispose()}})}var qv=class e{renderer;options;controller;scene=new cl;camera=new Yd(Fv,1,1,Vv);projector;sunDirection=Tg();baseMesh;moon;countryLabels;homeMarker;satellites;detachPointer;followNoradId=null;pendingFlyNoradId=null;sharpPatch=null;home;frameRequest=0;lastFrameMs=0;needsRender=!0;lastRenderMs=0;running=!1;sized=!1;viewInsets={left:0,right:0};viewShift=0;viewShiftSlide=null;disposed=!1;ready;static create(t){let n=Gv(t.canvas);return n?new e(n,t):null}constructor(e,t){this.renderer=e,this.options=t,t.canvas.addEventListener(`webglcontextlost`,this.onContextLost),e.setPixelRatio(Math.min(window.devicePixelRatio||1,Uv)),e.outputColorSpace=ls,e.setClearColor(Wg,1),this.home=t.home,this.projector=new i_(this.camera);let n=t.home??Wv;this.controller=new _g(this.camera,{...n,distance:225},t.reducedMotion);for(let e of Mv())this.scene.add(e);this.baseMesh=new Au(new ed(100,192,96),Og(null,this.sunDirection)),this.baseMesh.visible=!1,this.scene.add(this.baseMesh),this.scene.add(Pv(e,this.sunDirection)),this.scene.add($h()),this.moon=m_(this.sunDirection),h_(this.moon,new Date),this.scene.add(this.moon),this.satellites=new wv(this.scene,t.overlay),this.detachPointer=__(t.canvas,this.controller,this.projector,{onTap:(e,n,r)=>{let i=this.satellites.pick(this.projector,e,n,r?zv:18);t.onSelect?.(i)},onHover:e=>{let n=e?this.satellites.pick(this.projector,e.x,e.y):null;t.canvas.classList.toggle(`globe-canvas--over-object`,n!==null),t.onHover?.(n)}}),this.homeMarker=new s_(t.overlay),this.homeMarker.setLocation(t.home),this.countryLabels=new wg(t.overlay),this.countryLabels.load(),this.ready=this.paintMap()}async paintMap(){let e=await zg();if(this.disposed)return;let t=Jg(e,Yg(this.renderer));if(t){let e=this.baseMesh.material;e.uniforms.map.value=Kg(t,this.renderer),this.baseMesh.visible=!0,this.invalidate()}if(await new Promise(e=>requestAnimationFrame(e)),!this.disposed){for(let t of b_(e,this.renderer,this.sunDirection))this.scene.add(t);this.sharpPatch=new Ov(e,this.renderer,this.sunDirection,this.scene),this.invalidate()}}resize(e,t){e<=0||t<=0||(this.renderer.setSize(e,t,!1),this.projector.width=e,this.projector.height=t,this.satellites.setResolution(e,t),this.camera.aspect=e/t,this.applyViewShift(),this.applyHome(this.home),this.invalidate(),this.sized||(this.sized=!0,this.controller.jumpToGoal()))}setViewInsets(e){let t=Math.max(0,e.left),n=Math.max(0,e.right);if(t===this.viewInsets.left&&n===this.viewInsets.right)return;this.viewInsets={left:t,right:n};let r=(t-n)/2;!this.sized||this.options.reducedMotion?(this.viewShiftSlide=null,this.viewShift=r,this.applyViewShift()):this.viewShiftSlide={from:this.viewShift,to:r,startMs:null},this.applyHome(this.home),this.invalidate()}applyViewShift(){let{width:e,height:t}=this.projector;this.viewShift===0?this.camera.clearViewOffset():this.camera.setViewOffset(e,t,-this.viewShift,0,e,t),this.camera.updateProjectionMatrix()}advanceViewShift(e){let t=this.viewShiftSlide;if(!t)return!1;t.startMs??=e;let n=Math.min(1,(e-t.startMs)/Iv),r=n*n*(3-2*n);return this.viewShift=t.from+(t.to-t.from)*r,this.applyViewShift(),n>=1&&(this.viewShiftSlide=null),!0}setHome(e){this.home=e,this.homeMarker.setLocation(e),this.applyHome(e),this.invalidate()}applyHome(e){let t=e??Wv;this.controller.setHome({...t,distance:gg(Math.max(1,this.projector.width-this.viewInsets.left-this.viewInsets.right),this.projector.height,Fv)})}setSatellites(e){this.satellites.setSatellites(e,this.pendingFlyNoradId!==null),this.invalidate(),this.pendingFlyNoradId&&this.flyToSatellite(this.pendingFlyNoradId)}setAutoRotate(e){this.controller.autoRotate=e,this.invalidate()}setTrackVisible(e){this.satellites.setTrackVisible(e),this.invalidate()}setTrackOwner(e){this.satellites.setTrackOwner(e),this.invalidate()}setFootprintVisible(e){this.satellites.setFootprintVisible(e),this.invalidate()}follow(e){this.followNoradId=e,e&&this.flyToSatellite(e)}flyToSatellite(e){let t=this.satellites.find(e);if(!t)return this.pendingFlyNoradId=e,!1;this.pendingFlyNoradId=null,this.satellites.releaseDepartures();let n=100+r_(t.altKm,100),r=Math.max(Math.min(this.controller.goal.distance,Bv),n*1.6);return this.controller.flyTo(t,r),!0}goHome(){this.followNoradId=null,this.pendingFlyNoradId=null,this.satellites.releaseDepartures(),this.controller.goHome()}zoomIn(){this.controller.zoomBy(rg)}zoomOut(){this.controller.zoomBy(1/rg)}handleKey(e){return l_(e,this.controller)}invalidate(){this.needsRender=!0}start(){this.running||this.disposed||(this.running=!0,this.needsRender=!0,this.lastFrameMs=performance.now(),this.frameRequest=requestAnimationFrame(this.frame))}pause(){this.running=!1,cancelAnimationFrame(this.frameRequest)}frame=e=>{if(!this.running)return;let t=Math.min(Rv,Math.max(0,(e-this.lastFrameMs)/1e3));if(this.lastFrameMs=e,this.followNoradId&&!this.controller.dragging){let e=this.satellites.find(this.followNoradId);e&&this.controller.track(e)}this.controller.update(t,this.projector.width<Lv);let n=new Date,r=qh(n);Vh(r.lat,r.lon,0,this.sunDirection.value).normalize(),h_(this.moon,n),this.sharpPatch?.update({settled:this.controller.isSettled(),viewDistance:this.controller.view.distance,pixelsPerDegree:this.pixelsPerDegree(),sampleViewport:()=>this.sampleViewport()},e);let i=this.advanceViewShift(e),a=this.satellites.advanceMotion(this.projector,e);if(!(i||a||this.controller.dragging||this.controller.isMoving()||this.satellites.isAnimating())&&!this.needsRender&&e-this.lastRenderMs<Hv){this.frameRequest=requestAnimationFrame(this.frame);return}this.needsRender=!1,this.lastRenderMs=e,this.satellites.advanceFades(),this.renderer.render(this.scene,this.camera);let o=[],s=this.homeMarker.update(this.projector);s&&o.push(s),this.satellites.update(this.projector,o),this.countryLabels.update(this.projector,this.controller.view.distance,o),this.frameRequest=requestAnimationFrame(this.frame)};pixelsPerDegree(){let e=Math.tan(Fv/2*Math.PI/180);return 100*Math.PI/180*this.projector.height/(2*e*(this.controller.view.distance-100))}sampleViewport(){let e=this.camera.position.clone().normalize(),t=[];for(let n=0;n<=12;n++)for(let r=0;r<=10;r++){let i=this.projector.latLonAt(this.projector.width*n/12,this.projector.height*r/10);if(!i)continue;let a=Vh(i.lat,i.lon).normalize().dot(e);t.push({position:i,facing:a})}return t}onContextLost=e=>{e.preventDefault()};dispose(){this.disposed=!0,this.pause(),this.options.canvas.removeEventListener(`webglcontextlost`,this.onContextLost),this.detachPointer(),this.satellites.dispose(),this.sharpPatch?.dispose(),Kv(this.scene),this.countryLabels.dispose(),this.homeMarker.dispose(),this.renderer.dispose(),this.renderer.forceContextLoss()}};function Jv(e,t,n,r){let i=z(`loading`),a=Re(null),o=null,s=()=>{document.hidden?a.value?.pause():a.value?.start()};return Ze(()=>{if(!e.value||!t.value)return;let c=qv.create({canvas:e.value,overlay:t.value,home:n.value,reducedMotion:matchMedia(`(prefers-reduced-motion: reduce)`).matches,onSelect:r.onSelect,onHover:r.onHover});if(!c){i.value=`unavailable`;return}a.value=c,c.setTrackVisible(r.trackVisible.value),c.setTrackOwner(r.trackOwnerNoradId.value),c.setFootprintVisible(r.footprintVisible.value),c.setAutoRotate(r.autoRotate.value),c.setSatellites(r.satellites.value),c.follow(r.followedNoradId.value),c.setViewInsets(r.viewInsets.value);let l=e.value;c.resize(l.clientWidth,l.clientHeight),o=new ResizeObserver(()=>c.resize(l.clientWidth,l.clientHeight)),o.observe(l),document.addEventListener(`visibilitychange`,s),document.hidden||c.start(),c.ready.then(()=>{a.value===c&&(i.value=`ready`)},()=>{a.value===c&&(i.value=`ready`)})}),rt(n,e=>a.value?.setHome(e)),rt(r.satellites,e=>a.value?.setSatellites(e)),rt(r.trackVisible,e=>a.value?.setTrackVisible(e)),rt(r.trackOwnerNoradId,e=>a.value?.setTrackOwner(e)),rt(r.footprintVisible,e=>a.value?.setFootprintVisible(e)),rt(r.autoRotate,e=>a.value?.setAutoRotate(e)),rt(r.followedNoradId,e=>a.value?.follow(e)),rt(r.viewInsets,e=>a.value?.setViewInsets(e)),Xe(()=>{o?.disconnect(),document.removeEventListener(`visibilitychange`,s),a.value?.dispose(),a.value=null}),{status:i,zoomIn:()=>a.value?.zoomIn(),zoomOut:()=>a.value?.zoomOut(),goHome:()=>a.value?.goHome(),handleKey:e=>a.value?.handleKey(e)??!1,flyToSatellite:e=>a.value?.flyToSatellite(e)??!1}}var Yv=Je({__name:`SpaceGlobeStage`,props:{home:{},satellites:{},trackVisible:{type:Boolean},trackOwnerNoradId:{},footprintVisible:{type:Boolean},autoRotate:{type:Boolean},followedNoradId:{},viewInsets:{}},emits:[`status-change`,`select`,`hover`],setup(e,{expose:t,emit:n}){let r=e,i=n,a=z(null),o=z(null),s=Jv(a,o,ze(r,`home`),{satellites:ze(r,`satellites`),trackVisible:ze(r,`trackVisible`),trackOwnerNoradId:ze(r,`trackOwnerNoradId`),footprintVisible:ze(r,`footprintVisible`),autoRotate:ze(r,`autoRotate`),followedNoradId:ze(r,`followedNoradId`),viewInsets:ze(r,`viewInsets`),onSelect:e=>i(`select`,e),onHover:e=>i(`hover`,e)});rt(s.status,e=>i(`status-change`,e));function c(e){e.altKey||e.ctrlKey||e.metaKey||s.handleKey(e.key)&&e.preventDefault()}return t({zoomIn:s.zoomIn,zoomOut:s.zoomOut,goHome:s.goHome,flyToSatellite:s.flyToSatellite}),(e,t)=>(K(),U(`div`,{class:Be([`globe-stage`,{"globe-stage--ready":B(s).status.value===`ready`}])},[W(`canvas`,{ref_key:`canvas`,ref:a,class:`globe-canvas`,tabindex:`0`,role:`application`,"aria-roledescription":`3D globe`,"aria-label":`Satellites on a 3D globe`,"aria-describedby":`space-globe-keyboard-help`,onKeydown:c},null,544),t[0]||=W(`p`,{id:`space-globe-keyboard-help`,class:`sr-only`},` Arrow keys turn the globe. Plus and minus zoom in and out. Home returns to your location. Satellites are listed in the Filter and Passes panels of the map sidebar. `,-1),W(`div`,{ref_key:`overlay`,ref:o,class:`globe-overlay`,"aria-hidden":`true`},null,512)],2))}}),Xv=(e,t)=>{let n=e.__vccOpts||e;for(let[e,r]of t)n[e]=r;return n},Zv=Xv(Yv,[[`__scopeId`,`data-v-7ce0ed9b`]]),Qv={key:0,class:`space-globe-unavailable`},$v=Xv(Je({__name:`SpaceGlobeView`,props:{satelliteControl:{},satellites:{},trackOwnerNoradId:{},trackVisible:{type:Boolean},footprintVisible:{type:Boolean},followedNoradId:{}},setup(e,{expose:t}){let n=e,r=Kt(),i=z(null),a=z(null),o=La(a),s=z(`loading`),{location:c}=ht(),l=H(()=>c.value?{lat:c.value.lat,lon:c.value.lon}:null);Tt(`satellite-selected`,e=>{let{noradId:t}=e.detail??{};t&&i.value?.flyToSatellite(t)});function u(e){if(!e)return;let t=n.satellites.find(t=>t.noradId===e);t&&(t.active||n.satelliteControl?.switchSatellite(e,t.name),i.value?.flyToSatellite(e))}function d(e){r.hoveredNoradId!==e&&r.setHoveredSatellite(e)}return Xe(()=>d(null)),t({zoomIn:()=>i.value?.zoomIn(),zoomOut:()=>i.value?.zoomOut(),goHome:()=>i.value?.goHome(),flyToSatellite:e=>i.value?.flyToSatellite(e)??!1}),(t,n)=>(K(),U(`div`,{id:`space-globe`,ref_key:`root`,ref:a,class:`theme-dark`},[G(Zv,{ref_key:`stage`,ref:i,home:l.value,satellites:e.satellites,"track-visible":e.trackVisible,"track-owner-norad-id":e.trackOwnerNoradId,"footprint-visible":e.footprintVisible,"auto-rotate":B(r).globeAutoRotate,"followed-norad-id":e.followedNoradId,"view-insets":B(o),onStatusChange:n[0]||=e=>s.value=e,onSelect:u,onHover:d},null,8,[`home`,`satellites`,`track-visible`,`track-owner-norad-id`,`footprint-visible`,`auto-rotate`,`followed-norad-id`,`view-insets`]),s.value===`unavailable`?(K(),U(`div`,Qv,[G(ua,{message:`The 3D globe needs WebGL, which this browser or device doesn't provide. Switch back to the flat map from the right-hand rail.`})])):Ge(``,!0)],512))}}),[[`__scopeId`,`data-v-7e66a010`]]),ey=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,ty=globalThis[ey];if(!ty){let e,t,n=new Promise((n,r)=>{e=n,t=r});ty=globalThis[ey]={initPromise:n,initResolve:e,initReject:t}}var ny=ty.initPromise,ry=`__mf_module_cache__`;globalThis[ry]||={share:{},remote:{}},globalThis[ry].share||={},globalThis[ry].remote||={};var iy=globalThis[ry],ay=e=>{let t=iy.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(iy.share))if(e.startsWith(`default:`)){let t=e.slice(8);iy.share[t]===void 0&&(iy.share[t]=iy.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;iy.share[t]===void 0&&(iy.share[t]=iy.share[e])}var oy=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},sy,cy=e=>{sy=e.default??e},ly=oy(iy.share,{canonical:`default:@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`,aliases:[`@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`]});ly===void 0?ay(ny.then(()=>{if(ly=oy(iy.share,{canonical:`default:@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`,aliases:[`@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`]}),ly===void 0&&typeof ty.loadLazyShares==`function`)return ty.loadLazyShares([`@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`]).then(()=>{ly=oy(iy.share,{canonical:`default:@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`,aliases:[`@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue`]})})}).then(()=>{if(ly===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue was imported before federation bootstrap finished.`);cy(ly)})):cy(ly);var uy=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,dy=globalThis[uy];if(!dy){let e,t,n=new Promise((n,r)=>{e=n,t=r});dy=globalThis[uy]={initPromise:n,initResolve:e,initReject:t}}var fy=dy.initPromise,py=`__mf_module_cache__`;globalThis[py]||={share:{},remote:{}},globalThis[py].share||={},globalThis[py].remote||={};var my=globalThis[py],hy=e=>{let t=my.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(my.share))if(e.startsWith(`default:`)){let t=e.slice(8);my.share[t]===void 0&&(my.share[t]=my.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;my.share[t]===void 0&&(my.share[t]=my.share[e])}var gy=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},_y,vy=e=>{_y=e.default??e},yy=gy(my.share,{canonical:`default:@sentinel/map-kit/controls/map-rail/MapSideRail.vue`,aliases:[`@sentinel/map-kit/controls/map-rail/MapSideRail.vue`]});yy===void 0?hy(fy.then(()=>{if(yy=gy(my.share,{canonical:`default:@sentinel/map-kit/controls/map-rail/MapSideRail.vue`,aliases:[`@sentinel/map-kit/controls/map-rail/MapSideRail.vue`]}),yy===void 0&&typeof dy.loadLazyShares==`function`)return dy.loadLazyShares([`@sentinel/map-kit/controls/map-rail/MapSideRail.vue`]).then(()=>{yy=gy(my.share,{canonical:`default:@sentinel/map-kit/controls/map-rail/MapSideRail.vue`,aliases:[`@sentinel/map-kit/controls/map-rail/MapSideRail.vue`]})})}).then(()=>{if(yy===void 0)throw Error(`[Module Federation] Shared module @sentinel/map-kit/controls/map-rail/MapSideRail.vue was imported before federation bootstrap finished.`);vy(yy)})):vy(yy);var by=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,xy=globalThis[by];if(!xy){let e,t,n=new Promise((n,r)=>{e=n,t=r});xy=globalThis[by]={initPromise:n,initResolve:e,initReject:t}}var Sy=xy.initPromise,Cy=`__mf_module_cache__`;globalThis[Cy]||={share:{},remote:{}},globalThis[Cy].share||={},globalThis[Cy].remote||={};var wy=globalThis[Cy],Ty=e=>{let t=wy.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(wy.share))if(e.startsWith(`default:`)){let t=e.slice(8);wy.share[t]===void 0&&(wy.share[t]=wy.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;wy.share[t]===void 0&&(wy.share[t]=wy.share[e])}var Ey=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Dy,Oy=e=>{Dy=e.default??e},ky=Ey(wy.share,{canonical:`default:@sentinel/ui/base/IconRailSubPanel.vue`,aliases:[`@sentinel/ui/base/IconRailSubPanel.vue`]});ky===void 0?Ty(Sy.then(()=>{if(ky=Ey(wy.share,{canonical:`default:@sentinel/ui/base/IconRailSubPanel.vue`,aliases:[`@sentinel/ui/base/IconRailSubPanel.vue`]}),ky===void 0&&typeof xy.loadLazyShares==`function`)return xy.loadLazyShares([`@sentinel/ui/base/IconRailSubPanel.vue`]).then(()=>{ky=Ey(wy.share,{canonical:`default:@sentinel/ui/base/IconRailSubPanel.vue`,aliases:[`@sentinel/ui/base/IconRailSubPanel.vue`]})})}).then(()=>{if(ky===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/IconRailSubPanel.vue was imported before federation bootstrap finished.`);Oy(ky)})):Oy(ky);var Ay=Je({__name:`SpaceGlobeRotateButton`,props:{active:{type:Boolean}},emits:[`toggle`],setup(e,{emit:t}){let n=t;return(t,r)=>(K(),We(sy,{id:`space-globe-rotate-btn`,active:e.active,"aria-pressed":e.active,tooltip:`AUTO-ROTATE`,"accessible-name":`Auto-rotate globe`,onClick:r[0]||=e=>n(`toggle`)},{default:it(()=>[...r[1]||=[W(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`path`,{d:`M19.5 12 A7.5 7.5 0 1 1 15.2 5.2`,stroke:`currentColor`,"stroke-width":`1.6`,"stroke-linecap":`round`}),W(`path`,{d:`M14.2 2.8 L17.6 5.6 L14 8.2`,stroke:`currentColor`,"stroke-width":`1.6`,"stroke-linecap":`round`,"stroke-linejoin":`round`})],-1)]]),_:1},8,[`active`,`aria-pressed`]))}}),jy=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,My=globalThis[jy];if(!My){let e,t,n=new Promise((n,r)=>{e=n,t=r});My=globalThis[jy]={initPromise:n,initResolve:e,initReject:t}}var Ny=My.initPromise,Py=`__mf_module_cache__`;globalThis[Py]||={share:{},remote:{}},globalThis[Py].share||={},globalThis[Py].remote||={};var Fy=globalThis[Py],Iy=e=>{let t=Fy.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Fy.share))if(e.startsWith(`default:`)){let t=e.slice(8);Fy.share[t]===void 0&&(Fy.share[t]=Fy.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Fy.share[t]===void 0&&(Fy.share[t]=Fy.share[e])}var Ly=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Ry,zy=e=>{Ry=e.default??e},By=Ly(Fy.share,{canonical:`default:@sentinel/ui/base/BaseIconButton.vue`,aliases:[`@sentinel/ui/base/BaseIconButton.vue`]});By===void 0?Iy(Ny.then(()=>{if(By=Ly(Fy.share,{canonical:`default:@sentinel/ui/base/BaseIconButton.vue`,aliases:[`@sentinel/ui/base/BaseIconButton.vue`]}),By===void 0&&typeof My.loadLazyShares==`function`)return My.loadLazyShares([`@sentinel/ui/base/BaseIconButton.vue`]).then(()=>{By=Ly(Fy.share,{canonical:`default:@sentinel/ui/base/BaseIconButton.vue`,aliases:[`@sentinel/ui/base/BaseIconButton.vue`]})})}).then(()=>{if(By===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseIconButton.vue was imported before federation bootstrap finished.`);zy(By)})):zy(By);var Vy=Je({__name:`SpaceViewModeOption`,props:{label:{},active:{type:Boolean}},emits:[`select`],setup(e,{emit:t}){let n=e,r=t;function i(){n.active||r(`select`)}return(t,n)=>(K(),We(Ry,{class:Be([`sm-btn`,{active:e.active}]),style:{"--ba-rail-transition":`color 0.15s ease`},active:e.active,"aria-pressed":e.active,"tooltip-side":`left`,tooltip:e.label,"accessible-name":e.label,onClick:i},{default:it(()=>[et(t.$slots,`default`)]),_:3},8,[`class`,`active`,`aria-pressed`,`tooltip`,`accessible-name`]))}}),Hy=Je({__name:`SpaceViewModeSwitch`,props:{mode:{}},emits:[`select`],setup(e,{emit:t}){let n=t;return(t,r)=>(K(),U(He,null,[G(Vy,{id:`space-view-map-btn`,label:`MAP`,active:e.mode===`2d`,onSelect:r[0]||=e=>n(`select`,`2d`)},{default:it(()=>[...r[2]||=[W(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`path`,{d:`M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z`,stroke:`currentColor`,"stroke-width":`1.6`,"stroke-linejoin":`round`}),W(`path`,{d:`M9 4 V18 M15 6 V20`,stroke:`currentColor`,"stroke-width":`1.4`})],-1)]]),_:1},8,[`active`]),G(Vy,{id:`space-view-globe-btn`,label:`GLOBE`,active:e.mode===`3d`,onSelect:r[1]||=e=>n(`select`,`3d`)},{default:it(()=>[...r[3]||=[W(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`circle`,{cx:`12`,cy:`12`,r:`8`,stroke:`currentColor`,"stroke-width":`1.6`}),W(`ellipse`,{cx:`12`,cy:`12`,rx:`3.5`,ry:`8`,stroke:`currentColor`,"stroke-width":`1.6`})],-1)]]),_:1},8,[`active`])],64))}}),Uy=Je({__name:`SpaceSideMenu`,props:{mapRef:{},globeRef:{}},setup(e){let t=e,n={get value(){return i.viewMode===`3d`?t.globeRef?.current??null:null}},r={get value(){return t.mapRef.current}},i=Kt(),a=en(),{location:o}=ht(),s=H(()=>o.value!==null),c=H(()=>i.overlayStates.groundTrack),l=H(()=>i.overlayStates.footprint),u=H(()=>i.overlayStates.daynight),d=H(()=>a.layers.names);function f(){n.value?n.value.zoomIn():r.value?.getMap()?.zoomIn()}function p(){n.value?n.value.zoomOut():r.value?.getMap()?.zoomOut()}function m(){n.value?n.value.goHome():document.dispatchEvent(new CustomEvent(`space-go-to-location`))}function h(){r.value?.getSatelliteControl()?.toggleTrack()}function g(){r.value?.getSatelliteControl()?.toggleFootprint()}function _(){r.value?.getDaynightControl()?.toggleDaynight()}function v(){r.value?.getNamesControl()?.handleClickPublic()}return(e,t)=>(K(),We(_y,{"container-id":`space-side-menu`,"accessible-name":`Space map controls`,"layers-button-id":`space-layers-btn`,"layers-panel-id":`space-layers-panel`,"location-active":s.value,onZoomIn:f,onZoomOut:p,onGoToLocation:m},{layers:it(()=>[G(sy,{tooltip:`GROUND TRACK`,"accessible-name":`Ground track`,active:c.value,onClick:h},{default:it(()=>[...t[1]||=[W(`svg`,{width:`18`,height:`16`,viewBox:`0 0 24 16`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`path`,{d:`M2 14 C6 10, 10 6, 14 6 S20 8 22 4`,stroke:`currentColor`,"stroke-width":`2`,"stroke-dasharray":`3,2`,fill:`none`})],-1)]]),_:1},8,[`active`]),G(sy,{tooltip:`FOOTPRINT`,"accessible-name":`Footprint`,active:l.value,onClick:g},{default:it(()=>[...t[2]||=[W(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`circle`,{cx:`12`,cy:`3.5`,r:`2`,fill:`currentColor`}),W(`path`,{d:`M10.5 5 L5 15.5`,stroke:`currentColor`,"stroke-width":`1.6`,"stroke-linecap":`round`}),W(`path`,{d:`M13.5 5 L19 15.5`,stroke:`currentColor`,"stroke-width":`1.6`,"stroke-linecap":`round`}),W(`ellipse`,{cx:`12`,cy:`17`,rx:`7.5`,ry:`2.8`,stroke:`currentColor`,"stroke-width":`1.8`,"stroke-dasharray":`3,2`,fill:`none`})],-1)]]),_:1},8,[`active`]),G(sy,{tooltip:`DAY / NIGHT`,"accessible-name":`Day / night`,active:u.value,onClick:_},{default:it(()=>[...t[3]||=[W(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`circle`,{cx:`12`,cy:`12`,r:`9.5`,stroke:`currentColor`,"stroke-width":`1.8`}),W(`path`,{d:`M12 2.5 A9.5 9.5 0 0 1 12 21.5 Z`,fill:`currentColor`})],-1)]]),_:1},8,[`active`]),G(sy,{tooltip:`LOCATION NAMES`,"accessible-name":`Location name labels`,active:d.value,onClick:v},{default:it(()=>[...t[4]||=[W(`svg`,{width:`15`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`path`,{d:`M12 22.5 C12 22.5 20 13.5 20 8.5 A8 8 0 1 0 4 8.5 C4 13.5 12 22.5 12 22.5Z`,stroke:`currentColor`,"stroke-width":`1.8`,"stroke-linejoin":`round`,fill:`none`}),W(`circle`,{cx:`12`,cy:`8.5`,r:`2.6`,stroke:`currentColor`,"stroke-width":`1.8`,fill:`none`})],-1)]]),_:1},8,[`active`])]),default:it(()=>[G(Hy,{mode:B(i).viewMode,onSelect:B(i).setViewMode},null,8,[`mode`,`onSelect`]),B(i).viewMode===`3d`?(K(),We(Dy,{key:0,id:`space-globe-sub-panel`},{default:it(()=>[G(Ay,{active:B(i).globeAutoRotate,onToggle:t[0]||=e=>B(i).toggleGlobeAutoRotate()},null,8,[`active`])]),_:1})):Ge(``,!0)]),_:1},8,[`location-active`]))}}),Wy=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Gy=globalThis[Wy];if(!Gy){let e,t,n=new Promise((n,r)=>{e=n,t=r});Gy=globalThis[Wy]={initPromise:n,initResolve:e,initReject:t}}var Ky=Gy.initPromise,qy=`__mf_module_cache__`;globalThis[qy]||={share:{},remote:{}},globalThis[qy].share||={},globalThis[qy].remote||={};var Jy=globalThis[qy],Yy=e=>{let t=Jy.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Jy.share))if(e.startsWith(`default:`)){let t=e.slice(8);Jy.share[t]===void 0&&(Jy.share[t]=Jy.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Jy.share[t]===void 0&&(Jy.share[t]=Jy.share[e])}var Xy=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Zy,Qy=e=>{Zy=e.default??e},$y=Xy(Jy.share,{canonical:`default:@sentinel/ui/base/BaseFilterPanel.vue`,aliases:[`@sentinel/ui/base/BaseFilterPanel.vue`]});$y===void 0?Yy(Ky.then(()=>{if($y=Xy(Jy.share,{canonical:`default:@sentinel/ui/base/BaseFilterPanel.vue`,aliases:[`@sentinel/ui/base/BaseFilterPanel.vue`]}),$y===void 0&&typeof Gy.loadLazyShares==`function`)return Gy.loadLazyShares([`@sentinel/ui/base/BaseFilterPanel.vue`]).then(()=>{$y=Xy(Jy.share,{canonical:`default:@sentinel/ui/base/BaseFilterPanel.vue`,aliases:[`@sentinel/ui/base/BaseFilterPanel.vue`]})})}).then(()=>{if($y===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseFilterPanel.vue was imported before federation bootstrap finished.`);Qy($y)})):Qy($y);var eb=`Auto-tune on pass enabled`,tb=`Auto-tune and record on pass enabled`;function nb(e){return e===eb||e===tb}function rb(e){let t=e.getSatelliteControl(),n=z(t?.followedNoradId??null),r=z(t?.passNotificationsEnabled?t.activeNoradId:null),i=z(0),a=dn();function o(e){return i.value,Tn(e)}function s(e){return i.value,Dn(e)}function c(e){r.value=Cn(e)?e:null}function l(t){let r=e.getSatelliteControl();n.value===t.norad_id?r?.stopFollowing():r?.switchSatellite(t.norad_id,t.name||t.norad_id,!0)}function u(t){let n=e.getSatelliteControl();n&&(n.activeNoradId!==t.norad_id&&n.switchSatellite(t.norad_id,t.name||t.norad_id),n.togglePassNotifications())}function d(t){if(!t.downlink_hz)return;let n=t.norad_id,r=t.name||n,o=!Tn(n);En(n,o,{name:r,downlinkHz:t.downlink_hz,downlinkMode:t.downlink_mode??void 0}),i.value++,e.onAutoTuneToggled?.(n),document.dispatchEvent(new CustomEvent(`satellite-auto-tune-changed`,{detail:{noradId:n,enabled:o}})),o?a.add({type:`autotune`,title:r,detail:eb,noradId:n,satName:r}):a.items.filter(e=>e.type===`autotune`&&e.noradId===n&&nb(e.detail)).forEach(e=>a.dismiss(e.id))}function f(e){if(!e.downlink_hz)return;let t=e.norad_id;if(!Tn(t))return;let n=e.name||t,r=!Dn(t);On(t,r,{name:n}),i.value++,document.dispatchEvent(new CustomEvent(`satellite-record-on-pass-changed`,{detail:{noradId:t,enabled:r}}));let o=r?tb:eb,s=a.items.find(e=>e.type===`autotune`&&e.noradId===t&&nb(e.detail));s?a.update({id:s.id,detail:o}):a.add({type:`autotune`,title:n,detail:o,noradId:t,satName:n})}return Tt(`satellite-follow-changed`,e=>{let{noradId:t,following:r}=e.detail;n.value=r?t:null}),Tt(`satellite-pass-notif-changed`,e=>{let{noradId:t,enabled:n}=e.detail;n?r.value=t:r.value===t&&(r.value=null)}),Tt(`satellite-auto-tune-changed`,()=>{i.value++}),{followedNoradId:n,notifNoradId:r,armedTick:i,isArmed:o,isRecordArmed:s,syncPassNotifState:c,trackSat:l,togglePassNotif:u,toggleAutoTune:d,toggleRecord:f}}function ib(e){let t=z({}),n=z(null);function r(r){let{noradId:i,position:a}=r.detail;e(i)&&(t.value={alt:`${a.alt_km} km`,vel:`${a.velocity_kms} km/s`,hdg:`${a.track_deg}°`,lat:`${a.lat}°`,lon:`${a.lon}°`},n.value=a.az!=null&&a.el!=null?{az:a.az,el:a.el}:null)}function i(){t.value={},n.value=null}return Tt(`sat-position-update`,r),{telemetry:t,liveAzEl:n,reset:i}}var ab=50;function ob(e){let t=null;function n(n,r){t&&=(clearTimeout(t),null),e()?.previewSatellite(n,r)}function r(){t&&clearTimeout(t),t=setTimeout(()=>{t=null,e()?.clearPreview()},ab)}return Qe(()=>{t&&clearTimeout(t)}),{showPreview:n,schedulePreviewClear:r}}var sb=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,cb=globalThis[sb];if(!cb){let e,t,n=new Promise((n,r)=>{e=n,t=r});cb=globalThis[sb]={initPromise:n,initResolve:e,initReject:t}}var lb=cb.initPromise,ub=`__mf_module_cache__`;globalThis[ub]||={share:{},remote:{}},globalThis[ub].share||={},globalThis[ub].remote||={};var db=globalThis[ub],fb=e=>{let t=db.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(db.share))if(e.startsWith(`default:`)){let t=e.slice(8);db.share[t]===void 0&&(db.share[t]=db.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;db.share[t]===void 0&&(db.share[t]=db.share[e])}var pb=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},mb,hb=e=>{mb=e.default??e},gb=pb(db.share,{canonical:`default:@sentinel/ui/base/BaseDataGrid.vue`,aliases:[`@sentinel/ui/base/BaseDataGrid.vue`]});gb===void 0?fb(lb.then(()=>{if(gb=pb(db.share,{canonical:`default:@sentinel/ui/base/BaseDataGrid.vue`,aliases:[`@sentinel/ui/base/BaseDataGrid.vue`]}),gb===void 0&&typeof cb.loadLazyShares==`function`)return cb.loadLazyShares([`@sentinel/ui/base/BaseDataGrid.vue`]).then(()=>{gb=pb(db.share,{canonical:`default:@sentinel/ui/base/BaseDataGrid.vue`,aliases:[`@sentinel/ui/base/BaseDataGrid.vue`]})})}).then(()=>{if(gb===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseDataGrid.vue was imported before federation bootstrap finished.`);hb(gb)})):hb(gb);var _b=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,vb=globalThis[_b];if(!vb){let e,t,n=new Promise((n,r)=>{e=n,t=r});vb=globalThis[_b]={initPromise:n,initResolve:e,initReject:t}}var yb=vb.initPromise,bb=`__mf_module_cache__`;globalThis[bb]||={share:{},remote:{}},globalThis[bb].share||={},globalThis[bb].remote||={};var xb=globalThis[bb],Sb=e=>{let t=xb.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(xb.share))if(e.startsWith(`default:`)){let t=e.slice(8);xb.share[t]===void 0&&(xb.share[t]=xb.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;xb.share[t]===void 0&&(xb.share[t]=xb.share[e])}var Cb=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},wb,Tb=e=>{wb=e.default??e},Eb=Cb(xb.share,{canonical:`default:@sentinel/ui/base/BaseDataCell.vue`,aliases:[`@sentinel/ui/base/BaseDataCell.vue`]});Eb===void 0?Sb(yb.then(()=>{if(Eb=Cb(xb.share,{canonical:`default:@sentinel/ui/base/BaseDataCell.vue`,aliases:[`@sentinel/ui/base/BaseDataCell.vue`]}),Eb===void 0&&typeof vb.loadLazyShares==`function`)return vb.loadLazyShares([`@sentinel/ui/base/BaseDataCell.vue`]).then(()=>{Eb=Cb(xb.share,{canonical:`default:@sentinel/ui/base/BaseDataCell.vue`,aliases:[`@sentinel/ui/base/BaseDataCell.vue`]})})}).then(()=>{if(Eb===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseDataCell.vue was imported before federation bootstrap finished.`);Tb(Eb)})):Tb(Eb);var Db=Je({__name:`SatTelemetryGrids`,props:{telemetry:{}},setup(e){return(t,n)=>(K(),U(He,null,[G(mb,{title:`POSITION DATA`,columns:3},{default:it(()=>[G(wb,{label:`LATITUDE`,value:e.telemetry.lat??`—`},null,8,[`value`]),G(wb,{label:`LONGITUDE`,value:e.telemetry.lon??`—`},null,8,[`value`]),G(wb,{label:`HEADING`,value:e.telemetry.hdg??`—`},null,8,[`value`])]),_:1}),G(mb,{title:`ORBITAL DATA`,columns:3},{default:it(()=>[G(wb,{label:`ALTITUDE`,value:e.telemetry.alt??`—`},null,8,[`value`]),G(wb,{label:`VELOCITY`,value:e.telemetry.vel??`—`},null,8,[`value`])]),_:1})],64))}}),Ob=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,kb=globalThis[Ob];if(!kb){let e,t,n=new Promise((n,r)=>{e=n,t=r});kb=globalThis[Ob]={initPromise:n,initResolve:e,initReject:t}}var Ab=kb.initPromise,jb=`__mf_module_cache__`;globalThis[jb]||={share:{},remote:{}},globalThis[jb].share||={},globalThis[jb].remote||={};var Mb=globalThis[jb],Nb=e=>{let t=Mb.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Mb.share))if(e.startsWith(`default:`)){let t=e.slice(8);Mb.share[t]===void 0&&(Mb.share[t]=Mb.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Mb.share[t]===void 0&&(Mb.share[t]=Mb.share[e])}var Pb=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Fb,Ib=e=>{Fb=e.default??e},Lb=Pb(Mb.share,{canonical:`default:@sentinel/ui/icons/ChevronIcon.vue`,aliases:[`@sentinel/ui/icons/ChevronIcon.vue`]});Lb===void 0?Nb(Ab.then(()=>{if(Lb=Pb(Mb.share,{canonical:`default:@sentinel/ui/icons/ChevronIcon.vue`,aliases:[`@sentinel/ui/icons/ChevronIcon.vue`]}),Lb===void 0&&typeof kb.loadLazyShares==`function`)return kb.loadLazyShares([`@sentinel/ui/icons/ChevronIcon.vue`]).then(()=>{Lb=Pb(Mb.share,{canonical:`default:@sentinel/ui/icons/ChevronIcon.vue`,aliases:[`@sentinel/ui/icons/ChevronIcon.vue`]})})}).then(()=>{if(Lb===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/icons/ChevronIcon.vue was imported before federation bootstrap finished.`);Ib(Lb)})):Ib(Lb);var Rb={class:`sat-acc-radio-line`},zb=[`aria-expanded`,`aria-controls`],Bb={class:`srla-title`},Vb={class:`srla-chevron`},Hb=[`id`],Ub=Xv(Je({__name:`SatRadioLinesAccordion`,props:{title:{},lines:{}},setup(e){let t=z(!1),n=tt();return(r,i)=>(K(),U(`div`,Rb,[W(`button`,{type:`button`,class:Be([`srla-toggle sat-acc-cell-label`,{"srla-toggle--expanded":t.value}]),"aria-expanded":t.value,"aria-controls":B(n),onClick:i[0]||=e=>t.value=!t.value},[W(`span`,Bb,V(e.title),1),W(`span`,Vb,[G(Fb)])],10,zb),at(W(`ul`,{id:B(n),class:`sat-acc-radio-list`},[(K(!0),U(He,null,$e(e.lines,(e,t)=>(K(),U(`li`,{key:t},V(e),1))),128))],8,Hb),[[Pe,t.value]])]))}}),[[`__scopeId`,`data-v-47f316e4`]]);function Wb(e){return e==null?`—`:e>=1e9?(e/1e9).toFixed(3)+` GHz`:e>=1e6?(e/1e6).toFixed(3)+` MHz`:e>=1e3?(e/1e3).toFixed(3)+` kHz`:String(e)+` Hz`}function Gb(e){return!!(e.uplink_hz||e.downlink_hz||e.beacon_hz||e.transponder_type||e.packet_info||e.radio_status||e.radio_notes)}function Kb(e){return e?e.split(/\s*;\s*/).map(e=>e.trim()).filter(Boolean):[]}function qb(e){return e?e.charAt(0).toUpperCase()+e.slice(1).toLowerCase():``}var Jb={key:0,class:`sat-acc-section sat-acc-section--radio`},Yb={key:0,class:`ba-data-cell-mode`},Xb={key:0,class:`ba-data-cell-mode`},Zb=Je({__name:`SatRadioInfoSection`,props:{radio:{}},setup(e){return(t,n)=>B(Gb)(e.radio)?(K(),U(`div`,Jb,[G(mb,{title:`RADIO`,"collapse-on-narrow":``,bare:``,style:{"--ba-cell-align":`flex-start`}},{default:it(()=>[e.radio.uplink_hz?(K(),We(wb,{key:0,label:`UPLINK`},{default:it(()=>[qe(V(B(Wb)(e.radio.uplink_hz)),1),e.radio.uplink_mode?(K(),U(`span`,Yb,` · `+V(e.radio.uplink_mode),1)):Ge(``,!0)]),_:1})):Ge(``,!0),e.radio.downlink_hz?(K(),We(wb,{key:1,label:`DOWNLINK`},{default:it(()=>[qe(V(B(Wb)(e.radio.downlink_hz)),1),e.radio.downlink_mode?(K(),U(`span`,Xb,` · `+V(e.radio.downlink_mode),1)):Ge(``,!0)]),_:1})):Ge(``,!0),e.radio.ctcss_hz?(K(),We(wb,{key:2,label:`CTCSS`,value:`${e.radio.ctcss_hz.toFixed(1)} Hz`},null,8,[`value`])):Ge(``,!0),e.radio.transponder_type?(K(),We(wb,{key:3,label:`TRANSPONDER`,value:e.radio.transponder_type},null,8,[`value`])):Ge(``,!0),e.radio.beacon_hz?(K(),We(wb,{key:4,label:`BEACON`,value:B(Wb)(e.radio.beacon_hz)},null,8,[`value`])):Ge(``,!0),e.radio.radio_status?(K(),We(wb,{key:5,label:`STATUS`,value:B(qb)(e.radio.radio_status)},null,8,[`value`])):Ge(``,!0)]),_:1}),e.radio.packet_info?(K(),We(Ub,{key:0,title:`PACKET / DIGITAL`,lines:B(Kb)(e.radio.packet_info)},null,8,[`lines`])):Ge(``,!0),e.radio.radio_notes?(K(),We(Ub,{key:1,title:`NOTES`,lines:B(Kb)(e.radio.radio_notes)},null,8,[`lines`])):Ge(``,!0)])):Ge(``,!0)}}),Qb=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,$b=globalThis[Qb];if(!$b){let e,t,n=new Promise((n,r)=>{e=n,t=r});$b=globalThis[Qb]={initPromise:n,initResolve:e,initReject:t}}var ex=$b.initPromise,tx=`__mf_module_cache__`;globalThis[tx]||={share:{},remote:{}},globalThis[tx].share||={},globalThis[tx].remote||={};var nx=globalThis[tx],rx=e=>{let t=nx.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(nx.share))if(e.startsWith(`default:`)){let t=e.slice(8);nx.share[t]===void 0&&(nx.share[t]=nx.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;nx.share[t]===void 0&&(nx.share[t]=nx.share[e])}var ix=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ax,ox=e=>{ax=e.default??e},sx=ix(nx.share,{canonical:`default:@sentinel/ui/base/BaseIconAction.vue`,aliases:[`@sentinel/ui/base/BaseIconAction.vue`]});sx===void 0?rx(ex.then(()=>{if(sx=ix(nx.share,{canonical:`default:@sentinel/ui/base/BaseIconAction.vue`,aliases:[`@sentinel/ui/base/BaseIconAction.vue`]}),sx===void 0&&typeof $b.loadLazyShares==`function`)return $b.loadLazyShares([`@sentinel/ui/base/BaseIconAction.vue`]).then(()=>{sx=ix(nx.share,{canonical:`default:@sentinel/ui/base/BaseIconAction.vue`,aliases:[`@sentinel/ui/base/BaseIconAction.vue`]})})}).then(()=>{if(sx===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseIconAction.vue was imported before federation bootstrap finished.`);ox(sx)})):ox(sx);var cx=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,lx=globalThis[cx];if(!lx){let e,t,n=new Promise((n,r)=>{e=n,t=r});lx=globalThis[cx]={initPromise:n,initResolve:e,initReject:t}}var ux=lx.initPromise,dx=`__mf_module_cache__`;globalThis[dx]||={share:{},remote:{}},globalThis[dx].share||={},globalThis[dx].remote||={};var fx=globalThis[dx],px=e=>{let t=fx.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(fx.share))if(e.startsWith(`default:`)){let t=e.slice(8);fx.share[t]===void 0&&(fx.share[t]=fx.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;fx.share[t]===void 0&&(fx.share[t]=fx.share[e])}var mx=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},hx,gx=e=>{hx=e.default??e},_x=mx(fx.share,{canonical:`default:@sentinel/ui/base/BaseIconActionRow.vue`,aliases:[`@sentinel/ui/base/BaseIconActionRow.vue`]});_x===void 0?px(ux.then(()=>{if(_x=mx(fx.share,{canonical:`default:@sentinel/ui/base/BaseIconActionRow.vue`,aliases:[`@sentinel/ui/base/BaseIconActionRow.vue`]}),_x===void 0&&typeof lx.loadLazyShares==`function`)return lx.loadLazyShares([`@sentinel/ui/base/BaseIconActionRow.vue`]).then(()=>{_x=mx(fx.share,{canonical:`default:@sentinel/ui/base/BaseIconActionRow.vue`,aliases:[`@sentinel/ui/base/BaseIconActionRow.vue`]})})}).then(()=>{if(_x===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseIconActionRow.vue was imported before federation bootstrap finished.`);gx(_x)})):gx(_x);var vx=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,yx=globalThis[vx];if(!yx){let e,t,n=new Promise((n,r)=>{e=n,t=r});yx=globalThis[vx]={initPromise:n,initResolve:e,initReject:t}}var bx=yx.initPromise,xx=`__mf_module_cache__`;globalThis[xx]||={share:{},remote:{}},globalThis[xx].share||={},globalThis[xx].remote||={};var Sx=globalThis[xx],Cx=e=>{let t=Sx.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Sx.share))if(e.startsWith(`default:`)){let t=e.slice(8);Sx.share[t]===void 0&&(Sx.share[t]=Sx.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Sx.share[t]===void 0&&(Sx.share[t]=Sx.share[e])}var wx=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Tx,Ex=e=>{Tx=e.default??e},Dx=wx(Sx.share,{canonical:`default:@sentinel/ui/icons/LocationPinIcon.vue`,aliases:[`@sentinel/ui/icons/LocationPinIcon.vue`]});Dx===void 0?Cx(bx.then(()=>{if(Dx=wx(Sx.share,{canonical:`default:@sentinel/ui/icons/LocationPinIcon.vue`,aliases:[`@sentinel/ui/icons/LocationPinIcon.vue`]}),Dx===void 0&&typeof yx.loadLazyShares==`function`)return yx.loadLazyShares([`@sentinel/ui/icons/LocationPinIcon.vue`]).then(()=>{Dx=wx(Sx.share,{canonical:`default:@sentinel/ui/icons/LocationPinIcon.vue`,aliases:[`@sentinel/ui/icons/LocationPinIcon.vue`]})})}).then(()=>{if(Dx===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/icons/LocationPinIcon.vue was imported before federation bootstrap finished.`);Ex(Dx)})):Ex(Dx);var Ox=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,kx=globalThis[Ox];if(!kx){let e,t,n=new Promise((n,r)=>{e=n,t=r});kx=globalThis[Ox]={initPromise:n,initResolve:e,initReject:t}}var Ax=kx.initPromise,jx=`__mf_module_cache__`;globalThis[jx]||={share:{},remote:{}},globalThis[jx].share||={},globalThis[jx].remote||={};var Mx=globalThis[jx],Nx=e=>{let t=Mx.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Mx.share))if(e.startsWith(`default:`)){let t=e.slice(8);Mx.share[t]===void 0&&(Mx.share[t]=Mx.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Mx.share[t]===void 0&&(Mx.share[t]=Mx.share[e])}var Px=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Fx,Ix=e=>{Fx=e.default??e},Lx=Px(Mx.share,{canonical:`default:@sentinel/ui/icons/BellIcon.vue`,aliases:[`@sentinel/ui/icons/BellIcon.vue`]});Lx===void 0?Nx(Ax.then(()=>{if(Lx=Px(Mx.share,{canonical:`default:@sentinel/ui/icons/BellIcon.vue`,aliases:[`@sentinel/ui/icons/BellIcon.vue`]}),Lx===void 0&&typeof kx.loadLazyShares==`function`)return kx.loadLazyShares([`@sentinel/ui/icons/BellIcon.vue`]).then(()=>{Lx=Px(Mx.share,{canonical:`default:@sentinel/ui/icons/BellIcon.vue`,aliases:[`@sentinel/ui/icons/BellIcon.vue`]})})}).then(()=>{if(Lx===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/icons/BellIcon.vue was imported before federation bootstrap finished.`);Ix(Lx)})):Ix(Lx);var Rx=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,zx=globalThis[Rx];if(!zx){let e,t,n=new Promise((n,r)=>{e=n,t=r});zx=globalThis[Rx]={initPromise:n,initResolve:e,initReject:t}}var Bx=zx.initPromise,Vx=`__mf_module_cache__`;globalThis[Vx]||={share:{},remote:{}},globalThis[Vx].share||={},globalThis[Vx].remote||={};var Hx=globalThis[Vx],Ux=e=>{let t=Hx.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Hx.share))if(e.startsWith(`default:`)){let t=e.slice(8);Hx.share[t]===void 0&&(Hx.share[t]=Hx.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Hx.share[t]===void 0&&(Hx.share[t]=Hx.share[e])}var Wx=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Gx,Kx=e=>{Gx=e.default??e},qx=Wx(Hx.share,{canonical:`default:@sentinel/ui/icons/RadioIcon.vue`,aliases:[`@sentinel/ui/icons/RadioIcon.vue`]});qx===void 0?Ux(Bx.then(()=>{if(qx=Wx(Hx.share,{canonical:`default:@sentinel/ui/icons/RadioIcon.vue`,aliases:[`@sentinel/ui/icons/RadioIcon.vue`]}),qx===void 0&&typeof zx.loadLazyShares==`function`)return zx.loadLazyShares([`@sentinel/ui/icons/RadioIcon.vue`]).then(()=>{qx=Wx(Hx.share,{canonical:`default:@sentinel/ui/icons/RadioIcon.vue`,aliases:[`@sentinel/ui/icons/RadioIcon.vue`]})})}).then(()=>{if(qx===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/icons/RadioIcon.vue was imported before federation bootstrap finished.`);Kx(qx)})):Kx(qx);var Jx={class:`sat-acc-section sat-acc-section--track`},Yx={key:0,class:`sat-acc-autotune-warn`},Xx=Je({__name:`SatelliteActionRow`,props:{following:{type:Boolean},notifying:{type:Boolean},hasDownlink:{type:Boolean},autoTuneArmed:{type:Boolean},recordArmed:{type:Boolean},conflictText:{}},emits:[`track`,`toggle-pass-notif`,`toggle-auto-tune`,`toggle-record`],setup(e,{emit:t}){let n=e,r=t,i=H(()=>n.following?`Untrack satellite`:`Track satellite`),a=H(()=>n.notifying?`Disable pass alerts`:`Enable pass alerts`);return(t,n)=>(K(),U(`div`,Jx,[G(hx,null,{default:it(()=>[G(ax,{variant:`accessory`,active:e.following,"accessible-name":i.value,tooltip:i.value,onClick:n[0]||=Fe(e=>r(`track`),[`stop`])},{default:it(()=>[G(Tx)]),_:1},8,[`active`,`accessible-name`,`tooltip`]),G(ax,{variant:`accessory`,active:e.notifying,"accessible-name":a.value,tooltip:a.value,onClick:n[1]||=Fe(e=>r(`toggle-pass-notif`),[`stop`])},{default:it(()=>[G(Fx,{size:14})]),_:1},8,[`active`,`accessible-name`,`tooltip`]),e.hasDownlink?(K(),U(He,{key:0},[G(ax,{variant:`accessory`,active:e.autoTuneArmed,"accessible-name":`Auto-tune SDR`,tooltip:`Auto-tune SDR`,onClick:n[2]||=Fe(e=>r(`toggle-auto-tune`),[`stop`])},{default:it(()=>[G(Gx,{size:16})]),_:1},8,[`active`]),G(ax,{variant:`accessory`,danger:``,active:e.recordArmed,disabled:!e.autoTuneArmed,"accessible-name":`Record pass`,tooltip:`Record pass`,onClick:n[3]||=Fe(e=>r(`toggle-record`),[`stop`])},{default:it(()=>[...n[4]||=[W(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`circle`,{cx:`12`,cy:`12`,r:`6`,fill:`currentColor`})],-1)]]),_:1},8,[`active`,`disabled`])],64)):Ge(``,!0),et(t.$slots,`default`)]),_:3}),e.autoTuneArmed&&e.conflictText?(K(),U(`div`,Yx,[n[5]||=W(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`path`,{d:`M12 3 2 20h20L12 3Z`,stroke:`currentColor`,"stroke-width":`1.8`,"stroke-linejoin":`round`,fill:`none`}),W(`line`,{x1:`12`,y1:`9`,x2:`12`,y2:`14`,stroke:`currentColor`,"stroke-width":`1.8`,"stroke-linecap":`round`}),W(`circle`,{cx:`12`,cy:`17`,r:`0.6`,fill:`currentColor`,stroke:`currentColor`})],-1),W(`span`,null,V(e.conflictText),1)])):Ge(``,!0)]))}}),Zx=Je({__name:`SatelliteGlobeToggle`,props:{noradId:{},name:{}},setup(e){let t=e,n=Kt(),r=H(()=>n.isOnMap(t.noradId)),i=H(()=>!r.value&&n.mapSatelliteCount>=12),a=H(()=>r.value?`Remove from 3D globe`:i.value?`3D globe is full (12 satellites)`:`Add to 3D globe`);function o(){n.toggleMapSatellite(t.noradId,t.name)}return(e,t)=>(K(),We(ax,{variant:`accessory`,active:r.value,disabled:i.value,"accessible-name":a.value,tooltip:a.value,onClick:Fe(o,[`stop`])},{default:it(()=>[...t[0]||=[W(`svg`,{width:`15`,height:`15`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},[W(`circle`,{cx:`12`,cy:`12`,r:`7.5`,stroke:`currentColor`,"stroke-width":`1.6`}),W(`ellipse`,{cx:`12`,cy:`12`,rx:`3.2`,ry:`7.5`,stroke:`currentColor`,"stroke-width":`1.2`}),W(`path`,{d:`M4.5 12 H19.5`,stroke:`currentColor`,"stroke-width":`1.2`})],-1)]]),_:1},8,[`active`,`disabled`,`accessible-name`,`tooltip`]))}}),Qx={class:`spp-polar`},$x=[`viewBox`],eS=[`r`],tS=[`r`],nS=[`r`],rS=[`y1`,`y2`],iS=[`x1`,`x2`],aS=[`points`],oS=[`cx`,`cy`],sS=[`cx`,`cy`],cS={key:2},lS=[`cx`,`cy`],uS=[`cx`,`cy`],dS=[`x`,`y`],fS=[`y`],pS=[`y`],mS=200,hS=88,gS=12,_S=Xv(Je({__name:`SatPolarPlot`,props:{track:{},live:{}},setup(e){let t=e,n=mS/2;function r(e){return hS*(1-Math.max(0,Math.min(90,e))/90)}function i(e,t){let i=r(t),a=(e-90)*(Math.PI/180);return[n+i*Math.cos(a),n+i*Math.sin(a)]}let a=H(()=>t.track.map(e=>i(e.az,e.el).map(e=>e.toFixed(1)).join(`,`)).join(` `)),o=H(()=>t.track.length<2?null:{aos:i(t.track[0].az,t.track[0].el),los:i(t.track[t.track.length-1].az,t.track[t.track.length-1].el)}),s=H(()=>t.live?i(t.live.az,t.live.el):null);return(t,i)=>(K(),U(`div`,Qx,[(K(),U(`svg`,{viewBox:`0 0 ${mS} ${mS}`,class:`spp-polar-svg`,role:`img`,"aria-label":`Satellite sky track polar plot`},[W(`circle`,{cx:n,cy:n,r:r(0),class:`spp-polar-ring spp-polar-ring--horizon`},null,8,eS),W(`circle`,{cx:n,cy:n,r:r(30),class:`spp-polar-ring`},null,8,tS),W(`circle`,{cx:n,cy:n,r:r(60),class:`spp-polar-ring`},null,8,nS),W(`line`,{x1:n,y1:12,x2:n,y2:188,class:`spp-polar-axis`},null,8,rS),W(`line`,{x1:12,y1:n,x2:188,y2:n,class:`spp-polar-axis`},null,8,iS),e.track.length>1?(K(),U(`polyline`,{key:0,points:a.value,class:`spp-polar-track`},null,8,aS)):Ge(``,!0),o.value?(K(),U(He,{key:1},[W(`circle`,{cx:o.value.aos[0],cy:o.value.aos[1],r:`3`,class:`spp-polar-aos`},null,8,oS),W(`circle`,{cx:o.value.los[0],cy:o.value.los[1],r:`3`,class:`spp-polar-los`},null,8,sS)],64)):Ge(``,!0),s.value?(K(),U(`g`,cS,[W(`circle`,{cx:s.value[0],cy:s.value[1],r:`6`,class:`spp-polar-sat-halo`},null,8,lS),W(`circle`,{cx:s.value[0],cy:s.value[1],r:`3.5`,class:`spp-polar-sat`},null,8,uS)])):Ge(``,!0),W(`text`,{x:n,y:gS,class:`spp-polar-label`},`N`),W(`text`,{x:188,y:103,class:`spp-polar-label`,"text-anchor":`end`},`E`,8,dS),W(`text`,{x:n,y:194,class:`spp-polar-label`},`S`,8,fS),W(`text`,{x:gS,y:103,class:`spp-polar-label`,"text-anchor":`start`},`W`,8,pS)],8,$x))]))}}),[[`__scopeId`,`data-v-4b230b8d`]]),vS={space_station:`STATION`,active:`ACTIVE`,weather:`WEATHER`,navigation:`NAV`,military:`MIL`,amateur:`AMATEUR`,science:`SCI`,cubesat:`CUBE`,unknown:`UNKN`},yS=[`space_station`,`active`,`weather`,`navigation`,`military`,`amateur`,`science`,`cubesat`,`unknown`],bS={space_station:`Space Station`,active:`Active`,weather:`Weather`,navigation:`Navigation`,military:`Military`,amateur:`Amateur`,science:`Science`,cubesat:`CubeSat`,unknown:`Unknown`},xS={space_station:`Space Stations`,amateur:`Amateur Radio`,weather:`Weather`,military:`Military`,navigation:`Navigation`,science:`Science`,cubesat:`CubeSats`,active:`Active`,unknown:`Unknown`},SS={space_station:`SPACE STATION`,amateur:`AMATEUR`,weather:`WEATHER`,military:`MILITARY`,navigation:`NAVIGATION`,science:`SCIENCE`,cubesat:`CUBESAT`,active:`ACTIVE`,unknown:`UNKNOWN`};function CS(e,t){return`${e} ${t}${e===1?``:`s`}`}function wS(e){let t=Math.max(0,Math.floor(e/1e3)),n=Math.floor(t/3600),r=Math.floor(t%3600/60),i=t%60;return n>0?`IN ${CS(n,`hour`)} ${r}m ${i}s`:r>0?`IN ${r}m ${i}s`:`IN ${i}s`}function TS(e){return`${Math.floor(e/60)}m ${e%60}s`}function ES(e){return new Date(e).toLocaleTimeString([],{hour:`2-digit`,minute:`2-digit`})}function DS(e){return new Date(e).toLocaleDateString([],{month:`short`,day:`numeric`})}function OS(e){let t=Math.floor((Date.now()-e)/1e3);return t<60?`${t}s ago`:t<3600?`${Math.floor(t/60)}m ago`:t<86400?`${CS(Math.floor(t/3600),`hour`)} ago`:`${CS(Math.floor(t/86400),`day`)} ago`}var kS={class:`sat-acc-section sat-acc-section--polar`},AS={class:`sat-acc-section-title sat-acc-polar-title`},jS={key:0,class:`sat-acc-polar-maxel`},MS={key:1,class:`sat-acc-polar-empty`},NS=Je({__name:`SatPolarPassSection`,props:{passes:{},now:{},isPassActive:{type:Function},liveAzEl:{},loading:{type:Boolean}},setup(e){let t=e,n=H(()=>t.passes.length?t.passes.find(e=>t.isPassActive(e))||(t.passes.find(e=>e.aos_unix_ms>t.now)??null):null),r=H(()=>{let e=n.value;return e?`${t.isPassActive(e)?`CURRENT PASS`:`NEXT PASS`} · ${DS(e.aos_utc)} ${ES(e.aos_utc)}`:`NEXT PASS`}),i=H(()=>{let e=n.value;return!e||!t.isPassActive(e)?null:t.liveAzEl});return(t,a)=>(K(),U(`div`,kS,[W(`div`,AS,[W(`span`,null,V(r.value),1),n.value?(K(),U(`span`,jS,`MAX `+V(n.value.max_elevation_deg.toFixed(0))+`°`,1)):Ge(``,!0)]),n.value&&n.value.sky_track&&n.value.sky_track.length>1?(K(),We(_S,{key:0,track:n.value.sky_track,live:i.value},null,8,[`track`,`live`])):(K(),U(`div`,MS,V(e.loading?`COMPUTING ARC…`:`NO UPCOMING PASS TO PLOT`),1))]))}});function PS(e){return`${e.norad_id}_${e.aos_unix_ms}`}function FS(e){let t=e.category?vS[e.category]||e.category.toUpperCase():``;return t?`${t} · NORAD ${e.norad_id}`:`NORAD ${e.norad_id}`}function IS(e,t=Date.now()){return t>=e.aos_unix_ms&&t<=e.los_unix_ms}function LS(e,t=Date.now()){if(IS(e,t))return`IN PROGRESS`;let n=e.aos_unix_ms-t;return n<36e5?wS(n):new Date(e.aos_unix_ms).toLocaleTimeString([],{hour:`2-digit`,minute:`2-digit`})}function RS(e,t){return t>=e.aos_unix_ms&&t<=e.los_unix_ms}function zS(e,t,n,r=Date.now()){let i=t.filter(t=>t.norad_id===e&&t.los_unix_ms>r);if(i.length===0)return[];let a=new Map;for(let o of t){if(o.norad_id===e||o.los_unix_ms<=r||!n(o.norad_id)||!i.some(e=>e.aos_unix_ms<o.los_unix_ms&&o.aos_unix_ms<e.los_unix_ms))continue;let t=a.get(o.norad_id);(!t||o.aos_unix_ms<t.aosMs)&&a.set(o.norad_id,{noradId:o.norad_id,name:o.name||o.norad_id,aosMs:o.aos_unix_ms,losMs:o.los_unix_ms})}return[...a.values()].sort((e,t)=>e.aosMs-t.aosMs)}var BS={class:`sat-acc-section sat-acc-section--passes`},VS={class:`sat-acc-section-title sat-acc-passes-title`},HS={class:`sat-acc-pass-list`},US={key:0,class:`sat-acc-no-passes`},WS={class:`sat-acc-pass-times`},GS={class:`sat-acc-pass-aos-row`},KS={class:`sat-acc-pass-date`},qS={class:`sat-acc-pass-time`},JS={class:`sat-acc-pass-los`},YS={class:`sat-acc-pass-meta`},XS={class:`sat-acc-pass-maxel`},ZS=Xv(Je({__name:`UpcomingPassesSection`,props:{passes:{},loading:{type:Boolean},status:{},now:{}},setup(e){return(t,n)=>(K(),U(`div`,BS,[W(`div`,VS,[n[0]||=W(`span`,null,`UPCOMING PASSES`,-1),W(`span`,{class:Be([`sat-acc-status`,{"sat-acc-status-loading":e.loading}])},V(e.status),3)]),W(`div`,HS,[e.passes.length===0&&!e.loading&&e.status.startsWith(`NEXT`)?(K(),U(`div`,US,` No passes in the next 24 hours. `)):Ge(``,!0),(K(!0),U(He,null,$e(e.passes,(t,n)=>(K(),U(`div`,{key:n,class:`sat-acc-pass-card`},[W(`div`,WS,[W(`div`,GS,[W(`span`,KS,V(B(DS)(t.aos_utc)),1),W(`span`,qS,V(B(ES)(t.aos_utc)),1)]),W(`div`,JS,` LOS `+V(B(ES)(t.los_utc))+` · `+V(B(TS)(t.duration_s)),1)]),W(`div`,YS,[W(`div`,{class:Be([`sat-acc-pass-countdown`,{"sat-acc-pass-countdown--live":B(RS)(t,e.now)}])},V(B(RS)(t,e.now)?`NOW`:B(wS)(t.aos_unix_ms-e.now)),3),W(`div`,XS,`MAX `+V(t.max_elevation_deg.toFixed(1))+`°`,1)])]))),128))])]))}}),[[`__scopeId`,`data-v-a32f053e`]]),QS=Je({__name:`SatelliteAccordionBody`,props:{satellite:{},telemetry:{},liveAzEl:{},passes:{},loading:{type:Boolean},status:{},now:{},isPassActive:{type:Function},following:{type:Boolean},notifying:{type:Boolean},autoTuneArmed:{type:Boolean},recordArmed:{type:Boolean},conflictText:{}},emits:[`track`,`toggle-pass-notif`,`toggle-auto-tune`,`toggle-record`],setup(e,{emit:t}){let n=t;return(t,r)=>(K(),U(He,null,[G(Db,{telemetry:e.telemetry},null,8,[`telemetry`]),G(Zb,{radio:e.satellite},null,8,[`radio`]),G(Xx,{following:e.following,notifying:e.notifying,"has-downlink":!!e.satellite.downlink_hz,"auto-tune-armed":e.autoTuneArmed,"record-armed":e.recordArmed,"conflict-text":e.conflictText,onTrack:r[0]||=e=>n(`track`),onTogglePassNotif:r[1]||=e=>n(`toggle-pass-notif`),onToggleAutoTune:r[2]||=e=>n(`toggle-auto-tune`),onToggleRecord:r[3]||=e=>n(`toggle-record`)},{default:it(()=>[G(Zx,{"norad-id":e.satellite.norad_id,name:e.satellite.name},null,8,[`norad-id`,`name`])]),_:1},8,[`following`,`notifying`,`has-downlink`,`auto-tune-armed`,`record-armed`,`conflict-text`]),G(NS,{passes:e.passes,now:e.now,"is-pass-active":e.isPassActive,"live-az-el":e.liveAzEl,loading:e.loading},null,8,[`passes`,`now`,`is-pass-active`,`live-az-el`,`loading`]),G(ZS,{passes:e.passes,loading:e.loading,status:e.status,now:e.now},null,8,[`passes`,`loading`,`status`,`now`])],64))}}),$S={space_station:[`space station`,`station`,`iss`],amateur:[`amateur`,`ham`],weather:[`weather`,`met`],military:[`military`,`mil`,`defense`,`defence`],navigation:[`navigation`,`nav`,`gps`,`gnss`],science:[`science`,`sci`,`research`],cubesat:[`cubesat`,`cube`,`smallsat`],active:[`active`],unknown:[`unknown`,`unkn`]};function eC(e){let t=e.toLowerCase().trim();if(t.length<2)return null;for(let[e,n]of Object.entries($S))if(n.some(e=>e===t||e.startsWith(t)||tC(t,e)))return e;return null}function tC(e,t){for(let n of[t,`${t}s`])if(e.startsWith(n)&&(e.length===n.length||/\s/.test(e[n.length])))return!0;return!1}function nC(e,t,n){let r=e.name?.toLowerCase()??``;return r===t?0:r.startsWith(t)?1:r.includes(t)?2:e.norad_id.includes(t)?3:n!==null&&e.category===n?4:5}function rC(e,t){let n=t.trim();if(!n)return!0;let r=n.toLowerCase(),i=eC(n);return!!(e.name?.toLowerCase().includes(r)||e.norad_id.includes(r)||i!==null&&e.category===i)}function iC(e,t){let n=t.trim();if(!n)return e;let r=eC(n),i=n.toLowerCase();return e.filter(e=>rC(e,n)).sort((e,t)=>nC(e,i,r)-nC(t,i,r))}function aC(e){let t=new Map;for(let e of yS)t.set(e,[]);for(let n of e){let e=n.category||`unknown`;t.has(e)||t.set(e,[]),t.get(e).push(n)}let n=[];return t.forEach((e,t)=>{e.length&&n.push({cat:t,sats:e.slice(0,20)})}),n}function oC(e){let t=new Set;for(let n of e)t.add(n.category||`unknown`);return yS.filter(e=>t.has(e))}function sC(e){let t=e.category?vS[e.category]||e.category.toUpperCase():``;return t?`${t} · NORAD ${e.norad_id}`:`NORAD ${e.norad_id}`}function cC(e,t){return`${e.name||e.norad_id}, ${sC(e)}, ${t?`expanded`:`collapsed`}`}function lC(e){let{satellites:t,query:n,filterCategory:r,expandedNoradId:i}=e,a=H(()=>aC(iC(t.value,n.value))),o=H(()=>oC(t.value));rt(o,t=>{e.setAvailableCategories(t);let n=r.value;n!==`all`&&!t.includes(n)&&e.setFilterCategory(`all`)},{immediate:!0});let s=H(()=>n.value.trim()||r.value===`all`?a.value.flatMap(e=>e.sats):a.value.find(e=>e.cat===r.value)?.sats??[]);return{items:H(()=>s.value.map(e=>({key:e.norad_id,primary:e.name||e.norad_id,secondary:sC(e),optionLabel:cC(e,i.value===e.norad_id)}))),expandedSat:H(()=>t.value.find(e=>e.norad_id===i.value))}}function uC(e){let t=z([]),n=z(!1),r=z(`COMPUTING PASSES…`),i=null,a=null;function o(){t.value=[],r.value=`COMPUTING PASSES…`,n.value=!0}function s(){a&&clearInterval(a),a=setInterval(()=>{t.value=[...t.value]},1e3)}async function c(a){i&&i.abort(),i=new AbortController;let o=i,c=e();if(!c){r.value=`SET LOCATION TO CALCULATE PASSES`,n.value=!1;return}let[l,u]=c;try{let e=`/api/space/satellite/${encodeURIComponent(a)}/passes?lat=${u}&lon=${l}&hours=24&min_el=0`,i=await fetch(e,{signal:o.signal});if(o.signal.aborted)return;if(!i.ok){r.value=`COULD NOT LOAD PASSES`,n.value=!1;return}let c=await i.json(),d=new Date(c.computed_at).toLocaleTimeString([],{hour:`2-digit`,minute:`2-digit`});r.value=`NEXT 24H · UPDATED ${d}`,t.value=c.passes||[],n.value=!1,s()}catch(e){if(e instanceof Error&&e.name===`AbortError`)return;r.value=`NETWORK ERROR`,n.value=!1}}function l(){t.value=[],i&&=(i.abort(),null),a&&=(clearInterval(a),null)}return Qe(()=>{i&&i.abort(),a&&clearInterval(a)}),{passes:t,loading:n,status:r,begin:o,load:c,stop:l}}function dC(e){let{getUserLocation:t,expandedNoradId:n,expandedPasses:r,armedTick:i}=e,a=z([]),o=H(()=>{i.value;let e=n.value;if(!e||!Tn(e))return null;let t=Date.now(),o=r.value.filter(e=>e.los_unix_ms>t),s=null;for(let n of a.value)n.los_unix_ms<=t||n.norad_id!==e&&Tn(n.norad_id)&&o.some(e=>e.aos_unix_ms<n.los_unix_ms&&n.aos_unix_ms<e.los_unix_ms)&&(!s||n.aos_unix_ms<s.aosMs)&&(s={name:n.name||n.norad_id,aosMs:n.aos_unix_ms});return s}),s=H(()=>{let e=o.value;if(!e)return``;let t=new Date(e.aosMs).toLocaleTimeString([],{hour:`2-digit`,minute:`2-digit`});return`Overlaps ${e.name} @ ${t} — earlier pass keeps the radio`});async function c(e){let n=t();if(!n){a.value=[];return}let[r,i]=n,o=Object.keys(bn()).filter(t=>t!==e&&Tn(t));if(o.length===0)a.value=[];else try{let e=await Promise.all(o.map(async e=>{let t=`/api/space/satellite/${encodeURIComponent(e)}/passes?lat=${i}&lon=${r}&hours=24&min_el=0`,n=await fetch(t);if(!n.ok)return[];let a=await n.json(),o=bn()[e]?.name||e;return(a.passes||[]).map(t=>({norad_id:e,name:o,aos_unix_ms:t.aos_unix_ms,los_unix_ms:t.los_unix_ms}))}));a.value=e.flat()}catch{a.value=[]}}function l(){a.value=[]}return Tt(`satellite-auto-tune-changed`,()=>{let e=n.value;e&&Tn(e)?c(e):a.value=[]}),{conflictText:s,refreshArmedPasses:c,clearArmedPasses:l}}var fC=Je({__name:`SpaceFilter`,props:{satelliteControl:{},getUserLocation:{type:Function}},setup(e,{expose:t}){let n=e,r=nt(`panelRef`),i=Kt(),{searchQuery:a,searchExpandedNorad:o,spaceFilterCategory:s}=l(i),c=z([]),u=z(!1),{passes:d,loading:f,status:p,begin:m,load:h,stop:g}=uC(()=>n.getUserLocation()),{telemetry:_,liveAzEl:v,reset:y}=ib(e=>!!o.value&&e===o.value),{followedNoradId:b,notifNoradId:x,armedTick:S,isArmed:C,isRecordArmed:w,syncPassNotifState:T,trackSat:E,togglePassNotif:D,toggleAutoTune:O,toggleRecord:k}=rb({getSatelliteControl:()=>n.satelliteControl,onAutoTuneToggled:e=>void j(e)}),{conflictText:A,refreshArmedPasses:j,clearArmedPasses:ee}=dC({getUserLocation:()=>n.getUserLocation(),expandedNoradId:o,expandedPasses:d,armedTick:S}),{items:M,expandedSat:N}=lC({satellites:c,query:a,filterCategory:s,expandedNoradId:o,setAvailableCategories:e=>i.setSpaceAvailableCategories(e),setFilterCategory:e=>i.setSpaceFilterCategory(e)}),{showPreview:te,schedulePreviewClear:ne}=ob(()=>n.satelliteControl),re=z(Date.now()),ie=null;function ae(e){let t=Date.now();return t>=e.aos_unix_ms&&t<=e.los_unix_ms}let oe=H(()=>u.value?`No satellites found`:`Loading satellite database…`);function se(e){let t=M.value.find(t=>t.key===e);t&&te(e,t.primary)}function ce(e,t=!1){o.value=e.norad_id,m(),y();let r=n.satelliteControl;r&&(!t||r.activeNoradId===e.norad_id)&&r.switchSatellite(e.norad_id,e.name||e.norad_id),T(e.norad_id),h(e.norad_id),Tn(e.norad_id)?j(e.norad_id):ee()}function P(e){if(le(),!e)return;let t=c.value.find(t=>t.norad_id===e);t&&ce(t)}function le(){o.value=``,g()}async function ue(){try{let e=await fetch(`/api/space/tle/list`);if(!e.ok){u.value=!0;return}let t=await e.json();c.value=t.satellites??[],u.value=!0,de()}catch{u.value=!0}}function de(){let e=o.value;if(!e)return;let t=c.value.find(t=>t.norad_id===e);t?(i.setSpaceFilterCategory(t.category||`unknown`),ce(t,!0)):o.value=``}function fe(){u.value||ue()}return Ze(()=>{ue(),ie=setInterval(()=>{re.value=Date.now(),d.value.length&&(d.value=[...d.value])},1e3)}),Qe(()=>{ie&&clearInterval(ie)}),Tt(`settings-panel-closed`,fe),t({focus:()=>r.value?.focus()}),(e,t)=>(K(),We(Zy,{ref_key:`panelRef`,ref:r,items:B(M),query:B(a),"expanded-key":B(o),"id-prefix":`space-filter`,"input-label":`Filter satellites by name, NORAD ID or category`,placeholder:`SATELLITE NAME · NORAD ID · CATEGORY`,"listbox-label":`Satellites`,"empty-message":oe.value,"onUpdate:query":t[4]||=e=>a.value=e,"onUpdate:expandedKey":P,onClear:le,onRowEnter:se,onRowLeave:B(ne)},{accordion:it(()=>[G(QS,{satellite:B(N),telemetry:B(_),"live-az-el":B(v),passes:B(d),loading:B(f),status:B(p),now:re.value,"is-pass-active":ae,following:B(b)===B(N).norad_id,notifying:B(x)===B(N).norad_id,"auto-tune-armed":B(C)(B(N).norad_id),"record-armed":B(w)(B(N).norad_id),"conflict-text":B(A),onTrack:t[0]||=e=>B(E)(B(N)),onTogglePassNotif:t[1]||=e=>B(D)(B(N)),onToggleAutoTune:t[2]||=e=>B(O)(B(N)),onToggleRecord:t[3]||=e=>B(k)(B(N))},null,8,[`satellite`,`telemetry`,`live-az-el`,`passes`,`loading`,`status`,`now`,`following`,`notifying`,`auto-tune-armed`,`record-armed`,`conflict-text`])]),_:1},8,[`items`,`query`,`expanded-key`,`empty-message`,`onRowLeave`]))}}),pC=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,mC=globalThis[pC];if(!mC){let e,t,n=new Promise((n,r)=>{e=n,t=r});mC=globalThis[pC]={initPromise:n,initResolve:e,initReject:t}}var hC=mC.initPromise,gC=`__mf_module_cache__`;globalThis[gC]||={share:{},remote:{}},globalThis[gC].share||={},globalThis[gC].remote||={};var _C=globalThis[gC],vC=e=>{let t=_C.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(_C.share))if(e.startsWith(`default:`)){let t=e.slice(8);_C.share[t]===void 0&&(_C.share[t]=_C.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;_C.share[t]===void 0&&(_C.share[t]=_C.share[e])}var yC=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},bC,xC=e=>{bC=e.default??e},SC=yC(_C.share,{canonical:`default:@sentinel/ui/base/BaseChip.vue`,aliases:[`@sentinel/ui/base/BaseChip.vue`]});SC===void 0?vC(hC.then(()=>{if(SC=yC(_C.share,{canonical:`default:@sentinel/ui/base/BaseChip.vue`,aliases:[`@sentinel/ui/base/BaseChip.vue`]}),SC===void 0&&typeof mC.loadLazyShares==`function`)return mC.loadLazyShares([`@sentinel/ui/base/BaseChip.vue`]).then(()=>{SC=yC(_C.share,{canonical:`default:@sentinel/ui/base/BaseChip.vue`,aliases:[`@sentinel/ui/base/BaseChip.vue`]})})}).then(()=>{if(SC===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseChip.vue was imported before federation bootstrap finished.`);xC(SC)})):xC(SC);var CC=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,wC=globalThis[CC];if(!wC){let e,t,n=new Promise((n,r)=>{e=n,t=r});wC=globalThis[CC]={initPromise:n,initResolve:e,initReject:t}}var TC=wC.initPromise,EC=`__mf_module_cache__`;globalThis[EC]||={share:{},remote:{}},globalThis[EC].share||={},globalThis[EC].remote||={};var DC=globalThis[EC],OC=e=>{let t=DC.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(DC.share))if(e.startsWith(`default:`)){let t=e.slice(8);DC.share[t]===void 0&&(DC.share[t]=DC.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;DC.share[t]===void 0&&(DC.share[t]=DC.share[e])}var kC=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},AC,jC=e=>{AC=e.default??e},MC=kC(DC.share,{canonical:`default:@sentinel/ui/base/BaseSearchField.vue`,aliases:[`@sentinel/ui/base/BaseSearchField.vue`]});MC===void 0?OC(TC.then(()=>{if(MC=kC(DC.share,{canonical:`default:@sentinel/ui/base/BaseSearchField.vue`,aliases:[`@sentinel/ui/base/BaseSearchField.vue`]}),MC===void 0&&typeof wC.loadLazyShares==`function`)return wC.loadLazyShares([`@sentinel/ui/base/BaseSearchField.vue`]).then(()=>{MC=kC(DC.share,{canonical:`default:@sentinel/ui/base/BaseSearchField.vue`,aliases:[`@sentinel/ui/base/BaseSearchField.vue`]})})}).then(()=>{if(MC===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseSearchField.vue was imported before federation bootstrap finished.`);jC(MC)})):jC(MC);var NC={key:0,class:`spp-search-row`},PC={key:2,class:`spp-cat-filter-row`},FC={id:`spp-list`},IC={key:0,class:`spp-message`},LC={key:0,class:`spp-message spp-no-matches`,role:`status`},RC=[`data-aos-ms`,`data-los-ms`,`onMouseenter`],zC=[`aria-expanded`,`aria-controls`,`onClick`],BC={class:`spp-pass-info`},VC={class:`spp-pass-primary`},HC={class:`spp-pass-secondary`},UC={class:`spp-pass-meta`},WC={class:`spp-pass-detail`},GC={class:`spp-pass-chevron`},KC=[`id`],qC=9e4,JC=Je({__name:`SpacePasses`,props:{satelliteControl:{},getUserLocation:{type:Function},isVisible:{type:Boolean}},setup(e,{expose:t}){let n=e,r=z([]),i=z(!1),a=z(``),o=z(``),s=z(!1),c=Kt(),{passesMinEl:u,passesHours:d,passesFiltersOpen:f,passesActiveFilters:p,passesSearchQuery:m}=l(c),h=H(()=>{let e=new Set;for(let t of r.value)e.add(t.category||`unknown`);return yS.filter(t=>e.has(t)).concat([...e].filter(e=>!yS.includes(e)))});function g(e){return SS[e]||e.replace(/_/g,` `).toUpperCase()}function _(){p.value=new Set}function v(e){let t=new Set(p.value);t.has(e)?t.delete(e):t.add(e),p.value=t}let y=H(()=>r.value.filter(e=>(p.value.size===0||p.value.has(e.category||`unknown`))&&rC(e,m.value))),b=H(()=>m.value.trim()!==``&&r.value.length>0&&y.value.length===0),{passesExpandedKey:x}=l(c),{telemetry:S,liveAzEl:C,reset:w}=ib(e=>!!x.value&&x.value.startsWith(e)),T=z(!1),E=z(`COMPUTING PASSES…`),D=z([]),O=z(Date.now()),{followedNoradId:k,notifNoradId:A,armedTick:j,isArmed:ee,isRecordArmed:M,syncPassNotifState:N,trackSat:te,togglePassNotif:ne,toggleAutoTune:re,toggleRecord:ie}=rb({getSatelliteControl:()=>n.satelliteControl}),ae=H(()=>{j.value;let e={},t=new Set;for(let n of r.value){if(t.has(n.norad_id)||(t.add(n.norad_id),!Tn(n.norad_id)))continue;let i=zS(n.norad_id,r.value,Tn);i.length>0&&(e[n.norad_id]=i)}return e});function oe(e){let t=ae.value[e];if(!t||t.length===0)return``;let n=t[0],r=new Date(n.aosMs).toLocaleTimeString([],{hour:`2-digit`,minute:`2-digit`}),i=t.length>1?` +${t.length-1} more`:``;return`Overlaps ${n.name} @ ${r} — earlier pass keeps the radio${i}`}function se(e){return RS(e,O.value)}let ce=null,P=null,le=null,ue=null,de=null,{showPreview:fe,schedulePreviewClear:pe}=ob(()=>n.satelliteControl),me=!1;async function he(){ce&&ce.abort(),ce=new AbortController;let e=ce,t=n.getUserLocation();if(!t){ge();return}let[s,c]=t;i.value=!0,a.value=`COMPUTING PASSES…`,o.value=``;let l=setTimeout(()=>e.abort(new DOMException(`Passes request timed out`,`TimeoutError`)),qC);try{let t=`/api/space/passes?lat=${c}&lon=${s}&hours=${d.value}&min_el=${u.value}&limit=200`,n=await fetch(t,{signal:e.signal});if(e.signal.aborted)return;if(!n.ok){let e=await n.json().catch(()=>({}));if(a.value=``,e.no_tle_data){o.value=`No TLE data. Import satellites in Settings.`;return}o.value=`Error ${n.status} — ${e.error||`Failed to load passes`}`;return}let i=await n.json();r.value=i.passes||[],a.value=``,r.value.length||(o.value=`No passes found. Try broader categories, lower elevation, or longer window.`),xe()}catch(e){let t=e instanceof Error||e instanceof DOMException?e.name:``;if(t===`AbortError`)return;a.value=``,o.value=t===`TimeoutError`?`Pass computation timed out — check the TLE source and retry.`:`Network error — check connection and retry.`}finally{clearTimeout(l),i.value=!1}}function ge(){if(o.value=`Set your location to calculate passes.`,s.value=!0,!de){let e=0;de=setInterval(()=>{e++,n.getUserLocation()?(clearInterval(de),de=null,he()):e>120&&(clearInterval(de),de=null)},500)}}function _e(){document.dispatchEvent(new CustomEvent(`space-go-to-location`))}function ve(){x.value=``,D.value=[],P&&=(P.abort(),null)}function ye(e,t=!1){x.value=PS(e),D.value=[],E.value=`COMPUTING PASSES…`,T.value=!0,w();let r=n.satelliteControl;r&&(!t||r.activeNoradId===e.norad_id)&&r.switchSatellite(e.norad_id,e.name||e.norad_id),N(e.norad_id),Ce(e.norad_id)}function be(e){let t=x.value===PS(e);ve(),t||ye(e)}function xe(){let e=x.value;if(!e)return;let t=Se(e);t?me?x.value=PS(t):(me=!0,ye(t,!0)):x.value=``}function Se(e){let t=r.value.find(t=>PS(t)===e);if(t)return t;let n=e.slice(0,e.lastIndexOf(`_`)),i=Number(e.slice(e.lastIndexOf(`_`)+1)),a=r.value.filter(e=>e.norad_id===n);return a.length===0?null:a.reduce((e,t)=>Math.abs(t.aos_unix_ms-i)<Math.abs(e.aos_unix_ms-i)?t:e)}async function Ce(e){P&&P.abort(),P=new AbortController;let t=P,r=n.getUserLocation();if(!r){E.value=`SET LOCATION TO CALCULATE PASSES`,T.value=!1;return}let[i,a]=r;try{let n=`/api/space/satellite/${encodeURIComponent(e)}/passes?lat=${a}&lon=${i}&hours=24&min_el=0`,r=await fetch(n,{signal:t.signal});if(t.signal.aborted)return;if(!r.ok){E.value=`COULD NOT LOAD PASSES`,T.value=!1;return}let o=await r.json(),s=new Date(o.computed_at).toLocaleTimeString([],{hour:`2-digit`,minute:`2-digit`});E.value=`NEXT 24H · UPDATED ${s}`,D.value=o.passes||[],T.value=!1}catch(e){if(e instanceof Error&&e.name===`AbortError`)return;E.value=`NETWORK ERROR`,T.value=!1}}function F(e){fe(e.norad_id,e.name||e.norad_id)}return Ze(()=>{n.getUserLocation()?he():ge(),le=setInterval(()=>{he()},3e5),ue=setInterval(()=>{O.value=Date.now(),r.value=[...r.value]},1e3)}),Qe(()=>{le&&clearInterval(le),ue&&clearInterval(ue),de&&clearInterval(de),ce&&ce.abort(),P&&P.abort()}),t({fetchPasses:he,minEl:u,hours:d,SATELLITE_CATEGORY_ORDER:yS,SATELLITE_CATEGORY_DISPLAY_NAMES:bS}),(e,t)=>(K(),U(He,null,[o.value?Ge(``,!0):(K(),U(`div`,NC,[G(AC,{modelValue:B(m),"onUpdate:modelValue":t[0]||=e=>Ie(m)?m.value=e:null,"input-id":`spp-search-input`,"clear-id":`spp-search-clear`,variant:`panel`,label:`Search passes by satellite name, NORAD ID or category`,placeholder:`SATELLITE NAME · NORAD ID · CATEGORY`,"clear-label":`Clear pass search`,landmark:!1},null,8,[`modelValue`])])),a.value?(K(),U(`div`,{key:1,id:`spp-status-bar`,class:Be({"spp-loading":i.value})},V(a.value),3)):Ge(``,!0),!o.value&&h.value.length>1?(K(),U(`div`,PC,[G(bC,{active:B(p).size===0,"aria-pressed":B(p).size===0,onClick:_},{default:it(()=>[...t[2]||=[qe(` ALL `,-1)]]),_:1},8,[`active`,`aria-pressed`]),(K(!0),U(He,null,$e(h.value,e=>(K(),We(bC,{key:e,active:B(p).has(e),"aria-pressed":B(p).has(e),onClick:t=>v(e)},{default:it(()=>[qe(V(g(e)),1)]),_:2},1032,[`active`,`aria-pressed`,`onClick`]))),128))])):Ge(``,!0),W(`div`,FC,[o.value?(K(),U(`div`,IC,[W(`div`,null,V(o.value),1),s.value?(K(),U(`button`,{key:0,class:`spp-action-btn`,onClick:_e},` SET LOCATION `)):Ge(``,!0)])):(K(),U(He,{key:1},[b.value?(K(),U(`div`,LC,` No passes match “`+V(B(m).trim())+`”. `,1)):Ge(``,!0),(K(!0),U(He,null,$e(y.value,e=>(K(),U(`div`,{key:e.norad_id+e.aos_unix_ms,class:Be([`spp-pass-card`,{"spp-expanded":B(x)===B(PS)(e)}]),"data-aos-ms":e.aos_unix_ms,"data-los-ms":e.los_unix_ms,onMouseenter:t=>F(e),onMouseleave:t[1]||=(...e)=>B(pe)&&B(pe)(...e)},[W(`button`,{type:`button`,class:`spp-pass-card-header`,"aria-expanded":B(x)===B(PS)(e),"aria-controls":`spp-body-${B(PS)(e)}`,onClick:t=>be(e)},[W(`div`,BC,[W(`div`,VC,V(e.name||e.norad_id),1),W(`div`,HC,V(B(FS)(e)),1)]),W(`div`,UC,[W(`div`,{class:Be([`spp-pass-aos`,{"spp-in-progress":B(IS)(e)}])},V(B(LS)(e)),3),W(`div`,WC,V(B(TS)(e.duration_s))+` · `+V(e.max_elevation_deg.toFixed(1))+`° `,1)]),W(`span`,GC,[G(Fb)])],8,zC),B(x)===B(PS)(e)?(K(),U(`div`,{key:0,id:`spp-body-${B(PS)(e)}`,class:`spp-acc-body`},[G(QS,{satellite:e,telemetry:B(S),"live-az-el":B(C),passes:D.value,loading:T.value,status:E.value,now:O.value,"is-pass-active":se,following:B(k)===e.norad_id,notifying:B(A)===e.norad_id,"auto-tune-armed":B(ee)(e.norad_id),"record-armed":B(M)(e.norad_id),"conflict-text":oe(e.norad_id),onTrack:t=>B(te)(e),onTogglePassNotif:t=>B(ne)(e),onToggleAutoTune:t=>B(re)(e),onToggleRecord:t=>B(ie)(e)},null,8,[`satellite`,`telemetry`,`live-az-el`,`passes`,`loading`,`status`,`now`,`following`,`notifying`,`auto-tune-armed`,`record-armed`,`conflict-text`,`onTrack`,`onTogglePassNotif`,`onToggleAutoTune`,`onToggleRecord`])],8,KC)):Ge(``,!0)],42,RC))),128))],64))])],64))}}),YC={id:`sat-info-panel`,style:{display:`none`}},XC=Je({__name:`SatInfoPanel`,props:{satelliteControl:{}},setup(e){function t(e){let{noradId:t,...n}=e.detail;document.dispatchEvent(new CustomEvent(`sat-position-update`,{detail:{noradId:t,position:n}}))}return Tt(`iss-position-update`,t),(e,t)=>(K(),U(`div`,YC))}}),ZC=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,QC=globalThis[ZC];if(!QC){let e,t,n=new Promise((n,r)=>{e=n,t=r});QC=globalThis[ZC]={initPromise:n,initResolve:e,initReject:t}}var $C=QC.initPromise,ew=`__mf_module_cache__`;globalThis[ew]||={share:{},remote:{}},globalThis[ew].share||={},globalThis[ew].remote||={};var tw=globalThis[ew],nw=e=>{let t=tw.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(tw.share))if(e.startsWith(`default:`)){let t=e.slice(8);tw.share[t]===void 0&&(tw.share[t]=tw.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;tw.share[t]===void 0&&(tw.share[t]=tw.share[e])}var rw=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},iw,aw=e=>{iw=e.default??e},ow=rw(tw.share,{canonical:`default:@sentinel/shell-api/overlays/NoUrlOverlay.vue`,aliases:[`@sentinel/shell-api/overlays/NoUrlOverlay.vue`]});ow===void 0?nw($C.then(()=>{if(ow=rw(tw.share,{canonical:`default:@sentinel/shell-api/overlays/NoUrlOverlay.vue`,aliases:[`@sentinel/shell-api/overlays/NoUrlOverlay.vue`]}),ow===void 0&&typeof QC.loadLazyShares==`function`)return QC.loadLazyShares([`@sentinel/shell-api/overlays/NoUrlOverlay.vue`]).then(()=>{ow=rw(tw.share,{canonical:`default:@sentinel/shell-api/overlays/NoUrlOverlay.vue`,aliases:[`@sentinel/shell-api/overlays/NoUrlOverlay.vue`]})})}).then(()=>{if(ow===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/overlays/NoUrlOverlay.vue was imported before federation bootstrap finished.`);aw(ow)})):aw(ow);var sw=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,cw=globalThis[sw];if(!cw){let e,t,n=new Promise((n,r)=>{e=n,t=r});cw=globalThis[sw]={initPromise:n,initResolve:e,initReject:t}}var lw=cw.initPromise,uw=`__mf_module_cache__`;globalThis[uw]||={share:{},remote:{}},globalThis[uw].share||={},globalThis[uw].remote||={};var dw=globalThis[uw],fw=e=>{let t=dw.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(dw.share))if(e.startsWith(`default:`)){let t=e.slice(8);dw.share[t]===void 0&&(dw.share[t]=dw.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;dw.share[t]===void 0&&(dw.share[t]=dw.share[e])}var pw=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},mw,hw=e=>{mw=e.sidebarPaneSelector,e.default},gw=pw(dw.share,{canonical:`default:@sentinel/shell-api/constants/sidebarPanes`,aliases:[`@sentinel/shell-api/constants/sidebarPanes`]});gw===void 0?fw(lw.then(()=>{if(gw=pw(dw.share,{canonical:`default:@sentinel/shell-api/constants/sidebarPanes`,aliases:[`@sentinel/shell-api/constants/sidebarPanes`]}),gw===void 0&&typeof cw.loadLazyShares==`function`)return cw.loadLazyShares([`@sentinel/shell-api/constants/sidebarPanes`]).then(()=>{gw=pw(dw.share,{canonical:`default:@sentinel/shell-api/constants/sidebarPanes`,aliases:[`@sentinel/shell-api/constants/sidebarPanes`]})})}).then(()=>{if(gw===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/constants/sidebarPanes was imported before federation bootstrap finished.`);hw(gw)})):hw(gw);var _w=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,vw=globalThis[_w];if(!vw){let e,t,n=new Promise((n,r)=>{e=n,t=r});vw=globalThis[_w]={initPromise:n,initResolve:e,initReject:t}}var yw=vw.initPromise,bw=`__mf_module_cache__`;globalThis[bw]||={share:{},remote:{}},globalThis[bw].share||={},globalThis[bw].remote||={};var xw=globalThis[bw],Sw=e=>{let t=xw.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(xw.share))if(e.startsWith(`default:`)){let t=e.slice(8);xw.share[t]===void 0&&(xw.share[t]=xw.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;xw.share[t]===void 0&&(xw.share[t]=xw.share[e])}var Cw=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},ww,Tw=e=>{ww=e.useSidebarPaneTarget,e.default},Ew=Cw(xw.share,{canonical:`default:@sentinel/shell-api/composables/useSidebarPaneTarget`,aliases:[`@sentinel/shell-api/composables/useSidebarPaneTarget`]});Ew===void 0?Sw(yw.then(()=>{if(Ew=Cw(xw.share,{canonical:`default:@sentinel/shell-api/composables/useSidebarPaneTarget`,aliases:[`@sentinel/shell-api/composables/useSidebarPaneTarget`]}),Ew===void 0&&typeof vw.loadLazyShares==`function`)return vw.loadLazyShares([`@sentinel/shell-api/composables/useSidebarPaneTarget`]).then(()=>{Ew=Cw(xw.share,{canonical:`default:@sentinel/shell-api/composables/useSidebarPaneTarget`,aliases:[`@sentinel/shell-api/composables/useSidebarPaneTarget`]})})}).then(()=>{if(Ew===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/composables/useSidebarPaneTarget was imported before federation bootstrap finished.`);Tw(Ew)})):Tw(Ew);var Dw=5e3;function Ow(e,t,n,r,i){return{...n_(e,t,n,r,i),groundTrack:n.ground_track,trackDeg:n.position.track_deg??null}}function kw(e){return e===`25544`?`/api/space/iss`:`/api/space/satellite/${e}`}function Aw(e,t){let n=Kt(),r=Re([]),i=z(!0),a=z(!0),o=z(null),s=null,c=new Map,l=null,u=null;function d(){let e=[...c.values()].filter(e=>e.noradId!==s?.noradId&&n.isOnMap(e.noradId));r.value=s?[s,...e]:e}function f(){let t=e.value;if(!t)return;i.value=t.trackVisible,a.value=t.footprintVisible,o.value=t.followedNoradId;let n=t.currentSatellite;s=n?Ow(n.noradId,n.name,n.document,!0,n.receivedAtMs):null,d()}async function p(){u?.abort();let e=new AbortController;u=e;let t=Object.entries(n.mapSatellites);for(let e of[...c.keys()])n.isOnMap(e)||c.delete(e);await Promise.all(t.map(async([t,n])=>{if(t!==s?.noradId)try{let r=await fetch(kw(t),{signal:e.signal});if(!r.ok)return;let i=await r.json();if(i.error||e.signal.aborted)return;c.set(t,Ow(t,n,i,!1,performance.now()))}catch{}})),e.signal.aborted||d()}function m(){f(),p(),l=setInterval(()=>void p(),Dw)}function h(){l&&clearInterval(l),l=null,u?.abort(),u=null}rt(t,e=>{e?m():h()},{immediate:!0}),rt(e,()=>f()),rt(()=>({...n.mapSatellites}),()=>{d(),t.value&&p()});let g=()=>{t.value&&f()};return Tt(`iss-position-update`,g),Tt(`satellite-selected`,g),Tt(`satellite-follow-changed`,g),Tt(`space-satellite-overlays-changed`,g),Xe(h),{satellites:r,trackVisible:i,footprintVisible:a,followedNoradId:o,trackOwnerNoradId:H(()=>{let e=r.value,t=n.hoveredNoradId;return t&&e.some(e=>e.noradId===t)?t:e.find(e=>e.active)?.noradId??null})}}var jw={id:`map-wrap`,"data-domain":`space`},Mw=Je({__name:`SpaceView`,setup(e){let t=z(null),n=z(null),r=z(null),i=z(null),a=Kt(),{ready:o}=ww(`search`),{ready:s}=ww(`passes`),c=Le({get current(){return t.value}}),l=Le({get current(){return i.value}}),u=Re(null),d=rt(()=>t.value?.satelliteControlReactive??null,e=>{e&&(u.value=e,d())});Xe(()=>{d()});let f=Aw(u,z(!0)),{location:p}=ht();function m(){let e=p.value;return e?[e.lon,e.lat]:null}function h(){n.value?.focus()}return Tt(`open-space-search`,h),(e,d)=>(K(),U(`div`,jw,[d[0]||=W(`h1`,{class:`sr-only`},`Space — satellite tracking`,-1),G(na,{ref_key:`spaceMapRef`,ref:t,satellites:B(f).satellites.value,"track-owner-norad-id":B(f).trackOwnerNoradId.value,"track-visible":B(f).trackVisible.value},null,8,[`satellites`,`track-owner-norad-id`,`track-visible`]),B(a).viewMode===`3d`?(K(),We($v,{key:0,ref_key:`spaceGlobeRef`,ref:i,"satellite-control":u.value,satellites:B(f).satellites.value,"track-owner-norad-id":B(f).trackOwnerNoradId.value,"track-visible":B(f).trackVisible.value,"footprint-visible":B(f).footprintVisible.value,"followed-norad-id":B(f).followedNoradId.value},null,8,[`satellite-control`,`satellites`,`track-owner-norad-id`,`track-visible`,`footprint-visible`,`followed-norad-id`])):Ge(``,!0),G(Uy,{"map-ref":B(c),"globe-ref":B(l)},null,8,[`map-ref`,`globe-ref`]),G(iw,{domain:`space`}),G(XC,{"satellite-control":u.value},null,8,[`satellite-control`]),B(o)?(K(),We(Ue,{key:1,to:B(mw)(`search`)},[G(fC,{ref_key:`spaceFilterRef`,ref:n,"satellite-control":u.value,"get-user-location":m},null,8,[`satellite-control`])],8,[`to`])):Ge(``,!0),B(s)?(K(),We(Ue,{key:2,to:B(mw)(`passes`)},[G(JC,{ref_key:`spacePassesRef`,ref:r,"satellite-control":u.value,"get-user-location":m,"is-visible":!0},null,8,[`satellite-control`])],8,[`to`])):Ge(``,!0)]))}}),Nw=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Pw=globalThis[Nw];if(!Pw){let e,t,n=new Promise((n,r)=>{e=n,t=r});Pw=globalThis[Nw]={initPromise:n,initResolve:e,initReject:t}}var Fw=Pw.initPromise,Iw=`__mf_module_cache__`;globalThis[Iw]||={share:{},remote:{}},globalThis[Iw].share||={},globalThis[Iw].remote||={};var Lw=globalThis[Iw],Rw=e=>{let t=Lw.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(Lw.share))if(e.startsWith(`default:`)){let t=e.slice(8);Lw.share[t]===void 0&&(Lw.share[t]=Lw.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;Lw.share[t]===void 0&&(Lw.share[t]=Lw.share[e])}var zw=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Bw,Vw=e=>{Bw=e.default??e},Hw=zw(Lw.share,{canonical:`default:@sentinel/ui/icons/AllCategoriesGlyph.vue`,aliases:[`@sentinel/ui/icons/AllCategoriesGlyph.vue`]});Hw===void 0?Rw(Fw.then(()=>{if(Hw=zw(Lw.share,{canonical:`default:@sentinel/ui/icons/AllCategoriesGlyph.vue`,aliases:[`@sentinel/ui/icons/AllCategoriesGlyph.vue`]}),Hw===void 0&&typeof Pw.loadLazyShares==`function`)return Pw.loadLazyShares([`@sentinel/ui/icons/AllCategoriesGlyph.vue`]).then(()=>{Hw=zw(Lw.share,{canonical:`default:@sentinel/ui/icons/AllCategoriesGlyph.vue`,aliases:[`@sentinel/ui/icons/AllCategoriesGlyph.vue`]})})}).then(()=>{if(Hw===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/icons/AllCategoriesGlyph.vue was imported before federation bootstrap finished.`);Vw(Hw)})):Vw(Hw);var Uw=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,Ww=globalThis[Uw];if(!Ww){let e,t,n=new Promise((n,r)=>{e=n,t=r});Ww=globalThis[Uw]={initPromise:n,initResolve:e,initReject:t}}var Gw=Ww.initPromise,Kw=`__mf_module_cache__`;globalThis[Kw]||={share:{},remote:{}},globalThis[Kw].share||={},globalThis[Kw].remote||={};var qw=globalThis[Kw],Jw=e=>{let t=qw.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(qw.share))if(e.startsWith(`default:`)){let t=e.slice(8);qw.share[t]===void 0&&(qw.share[t]=qw.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;qw.share[t]===void 0&&(qw.share[t]=qw.share[e])}var Yw=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},Xw,Zw=e=>{Xw=e.default??e},Qw=Yw(qw.share,{canonical:`default:@sentinel/ui/icons/UnknownCategoryGlyph.vue`,aliases:[`@sentinel/ui/icons/UnknownCategoryGlyph.vue`]});Qw===void 0?Jw(Gw.then(()=>{if(Qw=Yw(qw.share,{canonical:`default:@sentinel/ui/icons/UnknownCategoryGlyph.vue`,aliases:[`@sentinel/ui/icons/UnknownCategoryGlyph.vue`]}),Qw===void 0&&typeof Ww.loadLazyShares==`function`)return Ww.loadLazyShares([`@sentinel/ui/icons/UnknownCategoryGlyph.vue`]).then(()=>{Qw=Yw(qw.share,{canonical:`default:@sentinel/ui/icons/UnknownCategoryGlyph.vue`,aliases:[`@sentinel/ui/icons/UnknownCategoryGlyph.vue`]})})}).then(()=>{if(Qw===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/icons/UnknownCategoryGlyph.vue was imported before federation bootstrap finished.`);Zw(Qw)})):Zw(Qw);var $w={key:0,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},eT={key:1,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},tT={key:2,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},nT={key:3,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},rT={key:4,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},iT={key:5,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},aT={key:6,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},oT={key:7,width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`},sT={tabs:()=>{let e=Kt().spaceAvailableCategories;return e.length===0?[]:[{id:`all`,label:`ALL SATELLITES`},...e.map(e=>({id:e,label:SS[e]||e.replace(/_/g,` `).toUpperCase()}))]},isActive:e=>Kt().spaceFilterCategory===e,select:e=>Kt().setSpaceFilterCategory(e),icon:Je({__name:`SpaceFilterSubTabIcon`,props:{category:{}},setup(e){return(t,n)=>e.category===`space_station`?(K(),U(`svg`,$w,[...n[0]||=[Ke(`<g transform="rotate(-32 12 12)"><rect x="9.6" y="9.6" width="4.8" height="4.8" fill="currentColor"></rect><line x1="4.6" y1="12" x2="9.6" y2="12" stroke="currentColor" stroke-width="1.3"></line><line x1="14.4" y1="12" x2="19.4" y2="12" stroke="currentColor" stroke-width="1.3"></line><rect x="1.2" y="8.8" width="3.4" height="6.4" stroke="currentColor" stroke-width="1.3"></rect><rect x="19.4" y="8.8" width="3.4" height="6.4" stroke="currentColor" stroke-width="1.3"></rect></g>`,1)]])):e.category===`active`?(K(),U(`svg`,eT,[...n[1]||=[W(`circle`,{cx:`12`,cy:`12`,r:`3`,stroke:`currentColor`,"stroke-width":`1.5`},null,-1),W(`path`,{d:`M15.5 8.5 A5 5 0 0 1 15.5 15.5`,stroke:`currentColor`,"stroke-width":`1.5`,fill:`none`},null,-1),W(`path`,{d:`M18 6 A9 9 0 0 1 18 18`,stroke:`currentColor`,"stroke-width":`1.5`,fill:`none`},null,-1),W(`path`,{d:`M8.5 15.5 A5 5 0 0 1 8.5 8.5`,stroke:`currentColor`,"stroke-width":`1.5`,fill:`none`},null,-1)]])):e.category===`weather`?(K(),U(`svg`,tT,[...n[2]||=[W(`path`,{d:`M7 18 a4 4 0 0 1 0 -8 a5 5 0 0 1 9.6 1.2 A3.4 3.4 0 0 1 16.5 18 Z`,stroke:`currentColor`,"stroke-width":`1.5`,"stroke-linejoin":`round`,fill:`none`},null,-1)]])):e.category===`navigation`?(K(),U(`svg`,nT,[...n[3]||=[W(`path`,{d:`M12 3 L18.5 20 L12 15.5 L5.5 20 Z`,stroke:`currentColor`,"stroke-width":`1.5`,"stroke-linejoin":`round`,fill:`none`},null,-1)]])):e.category===`military`?(K(),U(`svg`,rT,[...n[4]||=[W(`polygon`,{points:`12,2 15,9 22,9 16.5,13.5 18.5,21 12,16.5 5.5,21 7.5,13.5 2,9 9,9`,stroke:`currentColor`,"stroke-width":`1.4`,"stroke-linejoin":`round`,fill:`none`},null,-1)]])):e.category===`amateur`?(K(),U(`svg`,iT,[...n[5]||=[Ke(`<rect x="7" y="5.5" width="10" height="16.5" rx="1.8" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"></rect><line x1="13.5" y1="5.5" x2="16" y2="2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></line><rect x="9" y="8" width="6" height="3.4" stroke="currentColor" stroke-width="1.1"></rect><line x1="9.6" y1="14.6" x2="14.4" y2="14.6" stroke="currentColor" stroke-width="1"></line><line x1="9.6" y1="16.6" x2="14.4" y2="16.6" stroke="currentColor" stroke-width="1"></line><line x1="9.6" y1="18.6" x2="14.4" y2="18.6" stroke="currentColor" stroke-width="1"></line>`,6)]])):e.category===`science`?(K(),U(`svg`,aT,[...n[6]||=[W(`path`,{d:`M10 3 H14 M10.5 3 V9 L5.5 18.5 A1.5 1.5 0 0 0 7 20.5 H17 A1.5 1.5 0 0 0 18.5 18.5 L13.5 9 V3`,stroke:`currentColor`,"stroke-width":`1.5`,"stroke-linejoin":`round`,"stroke-linecap":`round`,fill:`none`},null,-1),W(`line`,{x1:`8.2`,y1:`15`,x2:`15.8`,y2:`15`,stroke:`currentColor`,"stroke-width":`1.4`},null,-1)]])):e.category===`cubesat`?(K(),U(`svg`,oT,[...n[7]||=[Ke(`<rect x="9.5" y="3.5" width="5" height="17" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"></rect><line x1="9.5" y1="9.2" x2="14.5" y2="9.2" stroke="currentColor" stroke-width="1"></line><line x1="9.5" y1="14.8" x2="14.5" y2="14.8" stroke="currentColor" stroke-width="1"></line><line x1="7.5" y1="12" x2="9.5" y2="12" stroke="currentColor" stroke-width="1.2"></line><line x1="14.5" y1="12" x2="16.5" y2="12" stroke="currentColor" stroke-width="1.2"></line><rect x="1.5" y="8" width="6" height="8" stroke="currentColor" stroke-width="1.3"></rect><rect x="16.5" y="8" width="6" height="8" stroke="currentColor" stroke-width="1.3"></rect><line x1="4.5" y1="8" x2="4.5" y2="16" stroke="currentColor" stroke-width="0.9"></line><line x1="19.5" y1="8" x2="19.5" y2="16" stroke="currentColor" stroke-width="0.9"></line><line x1="1.5" y1="12" x2="7.5" y2="12" stroke="currentColor" stroke-width="0.9"></line><line x1="16.5" y1="12" x2="22.5" y2="12" stroke="currentColor" stroke-width="0.9"></line>`,11)]])):e.category===`all`?(K(),We(Bw,{key:8})):(K(),We(Xw,{key:9}))}})},cT={},lT={width:`19`,height:`19`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,"aria-hidden":`true`,"stroke-linecap":`round`};function uT(e,t){return K(),U(`svg`,lT,[...t[0]||=[W(`path`,{d:`M2 22 C4 14, 10 6, 14 2`,stroke:`currentColor`,"stroke-width":`1.6`},null,-1),W(`path`,{d:`M10 22 C12 14, 18 6, 22 2`,stroke:`currentColor`,"stroke-width":`1.6`},null,-1),W(`path`,{d:`M18 22 C20 17, 24 12, 26 9`,stroke:`currentColor`,"stroke-width":`1.6`},null,-1)]])}var dT=Xv(cT,[[`render`,uT]]),fT=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,pT=globalThis[fT];if(!pT){let e,t,n=new Promise((n,r)=>{e=n,t=r});pT=globalThis[fT]={initPromise:n,initResolve:e,initReject:t}}var mT=pT.initPromise,hT=`__mf_module_cache__`;globalThis[hT]||={share:{},remote:{}},globalThis[hT].share||={},globalThis[hT].remote||={};var gT=globalThis[hT],_T=e=>{let t=gT.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(gT.share))if(e.startsWith(`default:`)){let t=e.slice(8);gT.share[t]===void 0&&(gT.share[t]=gT.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;gT.share[t]===void 0&&(gT.share[t]=gT.share[e])}var vT=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},yT,bT=e=>{yT=e.getCapability,e.default},xT=vT(gT.share,{canonical:`default:@sentinel/shell-api/shell/capabilities`,aliases:[`@sentinel/shell-api/shell/capabilities`]});xT===void 0?_T(mT.then(()=>{if(xT=vT(gT.share,{canonical:`default:@sentinel/shell-api/shell/capabilities`,aliases:[`@sentinel/shell-api/shell/capabilities`]}),xT===void 0&&typeof pT.loadLazyShares==`function`)return pT.loadLazyShares([`@sentinel/shell-api/shell/capabilities`]).then(()=>{xT=vT(gT.share,{canonical:`default:@sentinel/shell-api/shell/capabilities`,aliases:[`@sentinel/shell-api/shell/capabilities`]})})}).then(()=>{if(xT===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/capabilities was imported before federation bootstrap finished.`);bT(xT)})):bT(xT);var ST=3e5,CT=3e5,wT=class{_ctx;_refreshInterval=null;_stopped=!1;_lastPasses=[];_headsUp;_autoTune;constructor(e){this._ctx=e,this._headsUp=new TT(ST,()=>e.headsUpEnabled(),e=>this._fireHeadsUp(e)),this._autoTune=new ET(e)}start(){this._stopped=!1,this._fetchAndSchedule(),this._refreshInterval&&clearInterval(this._refreshInterval),this._refreshInterval=setInterval(()=>this._fetchAndSchedule(),CT)}stop(){this._stopped=!0,this._refreshInterval&&=(clearInterval(this._refreshInterval),null),this._headsUp.stop(),this._autoTune.stop()}async _fetchAndSchedule(){let e=this._ctx.getUserLocation();if(!e)return;let[t,n]=e,r=this._ctx.noradId;try{let e=r===`25544`?`/api/space/iss/passes?lat=${n}&lon=${t}&hours=24`:`/api/space/satellite/${r}/passes?lat=${n}&lon=${t}&hours=24`,i=await fetch(e);if(!i.ok||this._stopped)return;let a=await i.json();if(a.error||!a.passes)return;this._lastPasses=a.passes,this._headsUp.schedule(a.passes),this._autoTune.schedule(a.passes)}catch{}}refireAutoTuneForCurrentPass(){!this._stopped&&this._lastPasses.length&&(this._autoTune.forgetCurrentPass(Date.now()),this._autoTune.schedule(this._lastPasses))}_fireHeadsUp(e){let t=new Date(e.aos_unix_ms).toUTCString().slice(17,22)+` UTC`,n=Math.round(ST/6e4);this._ctx.notificationsStore.add({type:`tracking`,title:`${this._ctx.getName()} PASS`,detail:`AOS ~${n} min — max ${e.max_elevation_deg}° elev at ${t}`,noradId:this._ctx.noradId,satName:this._ctx.getName()})}},TT=class{_leadMs;_enabled;_fire;_firedPassLos=new Set;_timeout=null;constructor(e,t,n){this._leadMs=e,this._enabled=t,this._fire=n}stop(){this._timeout&&=(clearTimeout(this._timeout),null)}schedule(e){this._timeout&&=(clearTimeout(this._timeout),null);let t=Date.now();for(let e of this._firedPassLos)e<=t&&this._firedPassLos.delete(e);let n=e.find(e=>e.los_unix_ms>t);if(!n)return;let r=n.aos_unix_ms-this._leadMs-t;if(r<=0){this._maybeFire(n,t<this.lateFireUntil(n));let r=e.filter(e=>e.aos_unix_ms>n.aos_unix_ms+6e4);r.length>0&&this.schedule(r)}else this._timeout=setTimeout(()=>{this._timeout=null,this._maybeFire(n,!0);let t=e.filter(e=>e.aos_unix_ms>n.aos_unix_ms+6e4);t.length>0&&this.schedule(t)},r)}lateFireUntil(e){return e.aos_unix_ms}_maybeFire(e,t){this._firedPassLos.has(e.los_unix_ms)||(this._firedPassLos.add(e.los_unix_ms),t&&this._enabled()&&this._fire(e))}},ET=class extends TT{_ctx;_losTimeout=null;_lastFiredLos=0;constructor(e){super(0,()=>e.autoTuneEnabled(),e=>this._fireTune(e)),this._ctx=e}stop(){super.stop(),this._losTimeout&&=(clearTimeout(this._losTimeout),null)}forgetCurrentPass(e){for(let t of this._firedPassLos)t>e&&this._firedPassLos.delete(t);this._lastFiredLos=0,this._losTimeout&&=(clearTimeout(this._losTimeout),null)}lateFireUntil(e){return e.los_unix_ms}_fireTune(e){let t=this._ctx.getDownlink(),n=this._ctx.getName();if(!t){this._ctx.notificationsStore.add({type:`system`,title:n,detail:`Auto-tune skipped — no downlink frequency known`,noradId:this._ctx.noradId,satName:n});return}let r=(t.hz/1e6).toFixed(3),i=`${this._ctx.noradId}:${e.aos_unix_ms}`,a=this._ctx.recordOnPass();yT(`radio`)?.tune({hz:t.hz,mode:t.mode,source:`auto-tune`,satName:n,noradId:this._ctx.noradId,token:i,record:a}),this._ctx.notificationsStore.add({type:`autotune`,title:`${n} PASS`,detail:a?`Auto-tuning & recording SDR → ${r} MHz ${t.mode}`:`Auto-tuning SDR → ${r} MHz ${t.mode}`,noradId:this._ctx.noradId,satName:n}),this._scheduleLos(e,n,i)}_scheduleLos(e,t,n){this._losTimeout&&=(clearTimeout(this._losTimeout),null);let r=()=>{this._lastFiredLos!==e.los_unix_ms&&(this._lastFiredLos=e.los_unix_ms,yT(`radio`)?.restore({source:`auto-tune`,satName:t,noradId:this._ctx.noradId,token:n}))},i=e.los_unix_ms-Date.now();i<=0?r():this._losTimeout=setTimeout(()=>{this._losTimeout=null,r()},i)}},DT=!1,OT=new Map,kT=null,AT=null;function jT(){kT||AT||(AT=(async()=>{try{let e=await fetch(`/api/space/tle/list`);if(!e.ok){kT={};return}let t=await e.json(),n={};for(let e of t.satellites??[])e.downlink_hz&&(n[e.norad_id]={hz:e.downlink_hz,mode:e.downlink_mode||`NFM`});kT=n}catch{kT={}}})())}function MT(e){let t=bn()[e];return t?.downlinkHz?{hz:t.downlinkHz,mode:t.downlinkMode||`NFM`}:kT?.[e]??null}function NT(e,t){let n=Cn(e),r=Tn(e),i=OT.get(e);if(!n&&!r){i&&(i.stop(),OT.delete(e));return}if(i)return;r&&jT();let a=dn(),{location:o}=ht(),s=new wT({noradId:e,notificationsStore:a,getUserLocation:()=>{let e=o.value;return e?[e.lon,e.lat]:null},getName:()=>bn()[e]?.name||t,headsUpEnabled:()=>Cn(e),autoTuneEnabled:()=>Tn(e),recordOnPass:()=>Dn(e),getDownlink:()=>MT(e)});OT.set(e,s),s.start()}function PT(e){let{noradId:t}=e.detail;NT(t,bn()[t]?.name||t)}function FT(e){let{noradId:t,enabled:n}=e.detail;NT(t,bn()[t]?.name||t),n&&OT.get(t)?.refireAutoTuneForCurrentPass()}function IT(e){let{noradId:t,enabled:n}=e.detail;n&&OT.get(t)?.refireAutoTuneForCurrentPass()}function LT(e){let{noradId:t,name:n}=e.detail;n&&kn(t,n)}function RT(){if(DT)return;DT=!0;let e=bn();for(let[t,n]of Object.entries(e))NT(t,n.name);document.addEventListener(`satellite-pass-notif-changed`,PT),document.addEventListener(`satellite-auto-tune-changed`,FT),document.addEventListener(`satellite-record-on-pass-changed`,IT),document.addEventListener(`satellite-selected`,LT)}function zT(){document.removeEventListener(`satellite-pass-notif-changed`,PT),document.removeEventListener(`satellite-auto-tune-changed`,FT),document.removeEventListener(`satellite-record-on-pass-changed`,IT),document.removeEventListener(`satellite-selected`,LT);for(let e of OT.values())e.stop();OT.clear(),DT=!1}function BT(){return{start:RT,stop:zT}}var VT={kind:`satellite`,order:20,list:()=>Object.entries(bn()).filter(([e])=>Cn(e)).map(([e,t])=>({id:e,label:`${t.name||e} — pass alert`})),turnOff(e){for(let t of e)wn(t,!1)}},HT=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,UT=globalThis[HT];if(!UT){let e,t,n=new Promise((n,r)=>{e=n,t=r});UT=globalThis[HT]={initPromise:n,initResolve:e,initReject:t}}var WT=UT.initPromise,GT=`__mf_module_cache__`;globalThis[GT]||={share:{},remote:{}},globalThis[GT].share||={},globalThis[GT].remote||={};var KT=globalThis[GT],qT=e=>{let t=KT.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(KT.share))if(e.startsWith(`default:`)){let t=e.slice(8);KT.share[t]===void 0&&(KT.share[t]=KT.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;KT.share[t]===void 0&&(KT.share[t]=KT.share[e])}var JT=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},YT,XT,ZT=e=>{YT=e.registerSettingsSection,XT=e.registerSettingItems,e.default},QT=JT(KT.share,{canonical:`default:@sentinel/shell-api/shell/settingsRegistry`,aliases:[`@sentinel/shell-api/shell/settingsRegistry`]});QT===void 0?qT(WT.then(()=>{if(QT=JT(KT.share,{canonical:`default:@sentinel/shell-api/shell/settingsRegistry`,aliases:[`@sentinel/shell-api/shell/settingsRegistry`]}),QT===void 0&&typeof UT.loadLazyShares==`function`)return UT.loadLazyShares([`@sentinel/shell-api/shell/settingsRegistry`]).then(()=>{QT=JT(KT.share,{canonical:`default:@sentinel/shell-api/shell/settingsRegistry`,aliases:[`@sentinel/shell-api/shell/settingsRegistry`]})})}).then(()=>{if(QT===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/shell/settingsRegistry was imported before federation bootstrap finished.`);ZT(QT)})):ZT(QT);var $T=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,eE=globalThis[$T];if(!eE){let e,t,n=new Promise((n,r)=>{e=n,t=r});eE=globalThis[$T]={initPromise:n,initResolve:e,initReject:t}}var tE=eE.initPromise,nE=`__mf_module_cache__`;globalThis[nE]||={share:{},remote:{}},globalThis[nE].share||={},globalThis[nE].remote||={};var rE=globalThis[nE],iE=e=>{let t=rE.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(rE.share))if(e.startsWith(`default:`)){let t=e.slice(8);rE.share[t]===void 0&&(rE.share[t]=rE.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;rE.share[t]===void 0&&(rE.share[t]=rE.share[e])}var aE=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},oE,sE=e=>{oE=e.default??e},cE=aE(rE.share,{canonical:`default:@sentinel/shell-api/settings/JsonDataControl.vue`,aliases:[`@sentinel/shell-api/settings/JsonDataControl.vue`]});cE===void 0?iE(tE.then(()=>{if(cE=aE(rE.share,{canonical:`default:@sentinel/shell-api/settings/JsonDataControl.vue`,aliases:[`@sentinel/shell-api/settings/JsonDataControl.vue`]}),cE===void 0&&typeof eE.loadLazyShares==`function`)return eE.loadLazyShares([`@sentinel/shell-api/settings/JsonDataControl.vue`]).then(()=>{cE=aE(rE.share,{canonical:`default:@sentinel/shell-api/settings/JsonDataControl.vue`,aliases:[`@sentinel/shell-api/settings/JsonDataControl.vue`]})})}).then(()=>{if(cE===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/settings/JsonDataControl.vue was imported before federation bootstrap finished.`);sE(cE)})):sE(cE);var lE=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,uE=globalThis[lE];if(!uE){let e,t,n=new Promise((n,r)=>{e=n,t=r});uE=globalThis[lE]={initPromise:n,initResolve:e,initReject:t}}var dE=uE.initPromise,fE=`__mf_module_cache__`;globalThis[fE]||={share:{},remote:{}},globalThis[fE].share||={},globalThis[fE].remote||={};var pE=globalThis[fE],mE=e=>{let t=pE.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(pE.share))if(e.startsWith(`default:`)){let t=e.slice(8);pE.share[t]===void 0&&(pE.share[t]=pE.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;pE.share[t]===void 0&&(pE.share[t]=pE.share[e])}var hE=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},gE,_E=e=>{gE=e.default??e},vE=hE(pE.share,{canonical:`default:@sentinel/shell-api/settings/SourceOverrideControl.vue`,aliases:[`@sentinel/shell-api/settings/SourceOverrideControl.vue`]});vE===void 0?mE(dE.then(()=>{if(vE=hE(pE.share,{canonical:`default:@sentinel/shell-api/settings/SourceOverrideControl.vue`,aliases:[`@sentinel/shell-api/settings/SourceOverrideControl.vue`]}),vE===void 0&&typeof uE.loadLazyShares==`function`)return uE.loadLazyShares([`@sentinel/shell-api/settings/SourceOverrideControl.vue`]).then(()=>{vE=hE(pE.share,{canonical:`default:@sentinel/shell-api/settings/SourceOverrideControl.vue`,aliases:[`@sentinel/shell-api/settings/SourceOverrideControl.vue`]})})}).then(()=>{if(vE===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/settings/SourceOverrideControl.vue was imported before federation bootstrap finished.`);_E(vE)})):_E(vE);var yE=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,bE=globalThis[yE];if(!bE){let e,t,n=new Promise((n,r)=>{e=n,t=r});bE=globalThis[yE]={initPromise:n,initResolve:e,initReject:t}}var xE=bE.initPromise,SE=`__mf_module_cache__`;globalThis[SE]||={share:{},remote:{}},globalThis[SE].share||={},globalThis[SE].remote||={};var CE=globalThis[SE],wE=e=>{let t=CE.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(CE.share))if(e.startsWith(`default:`)){let t=e.slice(8);CE.share[t]===void 0&&(CE.share[t]=CE.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;CE.share[t]===void 0&&(CE.share[t]=CE.share[e])}var TE=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},EE,DE=e=>{EE=e.default??e},OE=TE(CE.share,{canonical:`default:@sentinel/ui/base/BasePillToggle.vue`,aliases:[`@sentinel/ui/base/BasePillToggle.vue`]});OE===void 0?wE(xE.then(()=>{if(OE=TE(CE.share,{canonical:`default:@sentinel/ui/base/BasePillToggle.vue`,aliases:[`@sentinel/ui/base/BasePillToggle.vue`]}),OE===void 0&&typeof bE.loadLazyShares==`function`)return bE.loadLazyShares([`@sentinel/ui/base/BasePillToggle.vue`]).then(()=>{OE=TE(CE.share,{canonical:`default:@sentinel/ui/base/BasePillToggle.vue`,aliases:[`@sentinel/ui/base/BasePillToggle.vue`]})})}).then(()=>{if(OE===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BasePillToggle.vue was imported before federation bootstrap finished.`);DE(OE)})):DE(OE);var kE=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,AE=globalThis[kE];if(!AE){let e,t,n=new Promise((n,r)=>{e=n,t=r});AE=globalThis[kE]={initPromise:n,initResolve:e,initReject:t}}var jE=AE.initPromise,ME=`__mf_module_cache__`;globalThis[ME]||={share:{},remote:{}},globalThis[ME].share||={},globalThis[ME].remote||={};var NE=globalThis[ME],PE=e=>{let t=NE.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(NE.share))if(e.startsWith(`default:`)){let t=e.slice(8);NE.share[t]===void 0&&(NE.share[t]=NE.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;NE.share[t]===void 0&&(NE.share[t]=NE.share[e])}var FE=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},IE,LE=e=>{IE=e.useRadioGroupKeyboard,e.default},RE=FE(NE.share,{canonical:`default:@sentinel/ui/composables/useRadioGroupKeyboard`,aliases:[`@sentinel/ui/composables/useRadioGroupKeyboard`]});RE===void 0?PE(jE.then(()=>{if(RE=FE(NE.share,{canonical:`default:@sentinel/ui/composables/useRadioGroupKeyboard`,aliases:[`@sentinel/ui/composables/useRadioGroupKeyboard`]}),RE===void 0&&typeof AE.loadLazyShares==`function`)return AE.loadLazyShares([`@sentinel/ui/composables/useRadioGroupKeyboard`]).then(()=>{RE=FE(NE.share,{canonical:`default:@sentinel/ui/composables/useRadioGroupKeyboard`,aliases:[`@sentinel/ui/composables/useRadioGroupKeyboard`]})})}).then(()=>{if(RE===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/composables/useRadioGroupKeyboard was imported before federation bootstrap finished.`);LE(RE)})):LE(RE);var zE=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,BE=globalThis[zE];if(!BE){let e,t,n=new Promise((n,r)=>{e=n,t=r});BE=globalThis[zE]={initPromise:n,initResolve:e,initReject:t}}var VE=BE.initPromise,HE=`__mf_module_cache__`;globalThis[HE]||={share:{},remote:{}},globalThis[HE].share||={},globalThis[HE].remote||={};var UE=globalThis[HE],WE=e=>{let t=UE.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(UE.share))if(e.startsWith(`default:`)){let t=e.slice(8);UE.share[t]===void 0&&(UE.share[t]=UE.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;UE.share[t]===void 0&&(UE.share[t]=UE.share[e])}var GE=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},KE,qE,JE=e=>{e.SETTINGS_CHANGED_EVENT,e.notifySettingsChanged,KE=e.getNamespace,qE=e.put,e.del,e.getAll,e.getConfigFileStatus,e.default},YE=GE(UE.share,{canonical:`default:@sentinel/shell-api/services/settingsApi`,aliases:[`@sentinel/shell-api/services/settingsApi`]});YE===void 0?WE(VE.then(()=>{if(YE=GE(UE.share,{canonical:`default:@sentinel/shell-api/services/settingsApi`,aliases:[`@sentinel/shell-api/services/settingsApi`]}),YE===void 0&&typeof BE.loadLazyShares==`function`)return BE.loadLazyShares([`@sentinel/shell-api/services/settingsApi`]).then(()=>{YE=GE(UE.share,{canonical:`default:@sentinel/shell-api/services/settingsApi`,aliases:[`@sentinel/shell-api/services/settingsApi`]})})}).then(()=>{if(YE===void 0)throw Error(`[Module Federation] Shared module @sentinel/shell-api/services/settingsApi was imported before federation bootstrap finished.`);JE(YE)})):JE(YE);var XE={class:`settings-source-override-wrap`},ZE={class:`settings-source-override-group`,role:`radiogroup`,"aria-label":`Hover preview behaviour`},QE=`sentinel_space_filterHoverPreview`,$E=Je({__name:`SpaceHoverPreviewControl`,emits:[`stage`],setup(e,{emit:t}){let n=t,r=[{value:`stay`,label:`STAY IN PLACE`},{value:`fly`,label:`FLY TO SATELLITE`}],i=z(`stay`);try{let e=localStorage.getItem(QE);(e===`fly`||e===`stay`)&&(i.value=e)}catch{}Ze(async()=>{let e=await KE(`space`);if(e?.filterHoverPreview===`fly`||e?.filterHoverPreview===`stay`){i.value=e.filterHoverPreview;try{localStorage.setItem(QE,i.value)}catch{}}});function a(e){i.value!==e&&(i.value=e,n(`stage`,()=>{try{localStorage.setItem(QE,i.value)}catch{}return qE(`space`,`filterHoverPreview`,i.value)}))}let o=IE({optionCount:()=>r.length,selectedIndex:()=>r.findIndex(e=>e.value===i.value),select:e=>a(r[e].value)});return(e,t)=>(K(),U(`div`,XE,[W(`div`,ZE,[(K(),U(He,null,$e(r,(e,t)=>G(EE,{key:e.value,class:`settings-source-override-btn`,role:`radio`,"aria-checked":i.value===e.value,tabindex:B(o).radioTabindex(t),active:i.value===e.value,"active-class":`is-active`,onClick:t=>a(e.value),onKeydown:e=>B(o).onRadioKeydown(e,t)},{default:it(()=>[qe(V(e.label),1)]),_:2},1032,[`aria-checked`,`tabindex`,`active`,`onClick`,`onKeydown`])),64))])]))}}),eD=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,tD=globalThis[eD];if(!tD){let e,t,n=new Promise((n,r)=>{e=n,t=r});tD=globalThis[eD]={initPromise:n,initResolve:e,initReject:t}}var nD=tD.initPromise,rD=`__mf_module_cache__`;globalThis[rD]||={share:{},remote:{}},globalThis[rD].share||={},globalThis[rD].remote||={};var iD=globalThis[rD],aD=e=>{let t=iD.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(iD.share))if(e.startsWith(`default:`)){let t=e.slice(8);iD.share[t]===void 0&&(iD.share[t]=iD.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;iD.share[t]===void 0&&(iD.share[t]=iD.share[e])}var oD=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},sD,cD=e=>{sD=e.default??e},lD=oD(iD.share,{canonical:`default:@sentinel/ui/base/BaseButton.vue`,aliases:[`@sentinel/ui/base/BaseButton.vue`]});lD===void 0?aD(nD.then(()=>{if(lD=oD(iD.share,{canonical:`default:@sentinel/ui/base/BaseButton.vue`,aliases:[`@sentinel/ui/base/BaseButton.vue`]}),lD===void 0&&typeof tD.loadLazyShares==`function`)return tD.loadLazyShares([`@sentinel/ui/base/BaseButton.vue`]).then(()=>{lD=oD(iD.share,{canonical:`default:@sentinel/ui/base/BaseButton.vue`,aliases:[`@sentinel/ui/base/BaseButton.vue`]})})}).then(()=>{if(lD===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/BaseButton.vue was imported before federation bootstrap finished.`);cD(lD)})):cD(lD);var uD={class:`tle-db-wrap`},dD={class:`tle-db-summary`},fD={class:`tle-cat-table`},pD={class:`tle-cat-name`},mD={class:`tle-cat-count`},hD={class:`tle-cat-age`},gD=[`disabled`,`title`,`onClick`],_D=Xv(Je({__name:`SpaceTleDatabaseControl`,setup(e){let t=z(`Loading…`),n=z({}),r=z(!1),i=z(!1),a=null,o=H(()=>`--ba-disabled-opacity: 0.4; --ba-disabled-cursor: default;`+(r.value?` --ba-danger-bg: rgba(214, 140, 0, 0.14); --ba-danger-color: #946000;`:``)),s=z(null),c=z(null),l=null,u=H(()=>Object.entries(n.value).sort((e,t)=>e[0].localeCompare(t[0])));async function d(){try{let e=await fetch(`/api/space/tle/status`);if(!e.ok)throw Error(e.statusText);let r=await e.json(),i=Object.entries(r.by_source).map(([e,t])=>`${e} (${t})`).join(` · `);t.value=`${r.total} satellites · ${i||`none`}`,n.value=r.by_category}catch{t.value=`Failed to load TLE status`}}async function f(){if(!r.value)r.value=!0,a=setTimeout(()=>{r.value=!1},4e3);else{a&&clearTimeout(a),i.value=!0;try{let e=await fetch(`/api/space/tle?confirm=true`,{method:`DELETE`});if(!e.ok)throw Error((await e.json()).error??e.statusText);document.dispatchEvent(new CustomEvent(`tle:refreshStatus`))}catch(e){t.value=`Error: `+e.message}finally{r.value=!1,i.value=!1}}}async function p(e){if(s.value!==e)s.value=e,l&&clearTimeout(l),l=setTimeout(()=>{s.value=null},4e3);else{l&&clearTimeout(l),s.value=null,c.value=e;try{let t=await fetch(`/api/space/tle?confirm=true&category=${encodeURIComponent(e)}`,{method:`DELETE`});if(!t.ok)throw Error((await t.json()).error??t.statusText);document.dispatchEvent(new CustomEvent(`tle:refreshStatus`))}catch(e){t.value=`Error: `+e.message}finally{c.value=null}}}function m(){d()}return Ze(()=>{d()}),Qe(()=>{a&&clearTimeout(a),l&&clearTimeout(l)}),Tt(`tle:refreshStatus`,m),(e,n)=>(K(),U(`div`,uD,[W(`div`,dD,V(t.value),1),W(`div`,fD,[(K(!0),U(He,null,$e(u.value,([e,t])=>(K(),U(`div`,{key:e,class:`tle-cat-row`},[W(`span`,pD,V(B(xS)[e]??e),1),W(`span`,mD,V(t.count),1),W(`span`,hD,V(t.last_updated?B(OS)(t.last_updated):`—`),1),W(`button`,{class:Be([`tle-cat-clear`,{"tle-cat-clear--confirm":s.value===e}]),disabled:c.value!==null,title:s.value===e?`Confirm clear`:`Clear this category`,onClick:t=>p(e)},V(c.value===e?`…`:s.value===e?`CONFIRM?`:`CLEAR`),11,gD)]))),128))]),G(sD,{variant:`danger`,class:Be([`tle-action-btn`,r.value?`tle-action-btn--danger tle-action-btn--confirm`:`tle-action-btn--danger`]),style:Ve(o.value),disabled:i.value,onClick:f},{default:it(()=>[qe(V(i.value?`CLEARING…`:r.value?`CONFIRM — CLEAR ALL TLE DATA?`:`CLEAR ALL TLE DATA`),1)]),_:1},8,[`class`,`style`,`disabled`])]))}}),[[`__scopeId`,`data-v-fe348f1e`]]),vD=`__mf_init__virtual:mf:__mfe_internal__section_space__mf_owner__239118052935778__mf_v__runtimeInit__mf_v__.js__`,yD=globalThis[vD];if(!yD){let e,t,n=new Promise((n,r)=>{e=n,t=r});yD=globalThis[vD]={initPromise:n,initResolve:e,initReject:t}}var bD=yD.initPromise,xD=`__mf_module_cache__`;globalThis[xD]||={share:{},remote:{}},globalThis[xD].share||={},globalThis[xD].remote||={};var SD=globalThis[xD],CD=e=>{let t=SD.pendingShareLoads||=[];t.push(e);let n=()=>{let n=t.indexOf(e);n!==-1&&t.splice(n,1)};return e.then(n,n),e};for(let e of Object.keys(SD.share))if(e.startsWith(`default:`)){let t=e.slice(8);SD.share[t]===void 0&&(SD.share[t]=SD.share[e])}else if(!e.includes(`:`)){let t=`default:`+e;SD.share[t]===void 0&&(SD.share[t]=SD.share[e])}var wD=(e,t)=>{let n=e[t.canonical];if(n!==void 0)return n;let r=t.aliases||[];for(let n of r){if(!Object.prototype.hasOwnProperty.call(e,n))continue;let r=e[n];if(r!==void 0)return e[t.canonical]=r,r}},TD,ED=e=>{TD=e.default??e},DD=wD(SD.share,{canonical:`default:@sentinel/ui/base/SettingsDropdown.vue`,aliases:[`@sentinel/ui/base/SettingsDropdown.vue`]});DD===void 0?CD(bD.then(()=>{if(DD=wD(SD.share,{canonical:`default:@sentinel/ui/base/SettingsDropdown.vue`,aliases:[`@sentinel/ui/base/SettingsDropdown.vue`]}),DD===void 0&&typeof yD.loadLazyShares==`function`)return yD.loadLazyShares([`@sentinel/ui/base/SettingsDropdown.vue`]).then(()=>{DD=wD(SD.share,{canonical:`default:@sentinel/ui/base/SettingsDropdown.vue`,aliases:[`@sentinel/ui/base/SettingsDropdown.vue`]})})}).then(()=>{if(DD===void 0)throw Error(`[Module Federation] Shared module @sentinel/ui/base/SettingsDropdown.vue was imported before federation bootstrap finished.`);ED(DD)})):ED(DD);var OD={class:`tle-manual-wrap`},kD={class:`tle-file-row`},AD={class:`tle-file-name`},jD={class:`tle-cat-row-ctrl`},MD={class:`tle-status-line`},ND=Xv(Je({__name:`SpaceTleManualControl`,setup(e){let t=[{value:`active`,label:`All Active (no category)`},{value:`space_station`,label:`Space Stations`},{value:`amateur`,label:`Amateur Radio`},{value:`weather`,label:`Weather`},{value:`military`,label:`Military`},{value:`navigation`,label:`Navigation (GNSS)`},{value:`science`,label:`Science`},{value:`cubesat`,label:`CubeSats`},{value:`unknown`,label:`Unknown`}],n=z(`active`),r=z(``),i=z(`No file selected`),a=z(!1),o=z(``),s=z(`ok`);function c(e){let t=e.target.files?.[0];if(!t)return;i.value=t.name;let n=new FileReader;n.onload=e=>{r.value=e.target?.result??``},n.readAsText(t)}async function l(){if(!r.value)o.value=`Choose a file first`,s.value=`error`;else{a.value=!0,o.value=``;try{let e=await fetch(`/api/space/tle/manual`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({text:r.value,category:n.value||null})}),t=await e.json();if(!e.ok)throw Error(t.error||e.statusText);o.value=`${t.total??0} satellites processed · ${t.inserted??0} new · ${t.updated??0} updated`,s.value=`ok`,r.value=``,i.value=`No file selected`,document.dispatchEvent(new CustomEvent(`tle:refreshStatus`))}catch(e){o.value=`Error: `+e.message,s.value=`error`}finally{a.value=!1}}}return(e,u)=>(K(),U(`div`,OD,[W(`div`,kD,[W(`input`,{id:`tle-file-input`,type:`file`,accept:`.tle,.txt`,class:`tle-file-input`,onChange:c},null,32),u[1]||=W(`label`,{for:`tle-file-input`,class:`tle-file-label`},`CHOOSE FILE`,-1),W(`span`,AD,V(i.value),1)]),W(`div`,jD,[G(TD,{modelValue:n.value,"onUpdate:modelValue":u[0]||=e=>n.value=e,class:`tle-category-dropdown`,options:t,"accessible-name":`TLE category`},null,8,[`modelValue`]),G(sD,{variant:`primary`,class:`tle-action-btn tle-action-btn--primary`,style:{"--ba-primary-font-weight":`600`,"--ba-primary-letter-spacing":`0.16em`,"--ba-disabled-opacity":`0.4`,"--ba-disabled-cursor":`default`},disabled:a.value||!r.value,onClick:l},{default:it(()=>[qe(V(a.value?`UPDATING…`:`UPDATE TLE`),1)]),_:1},8,[`disabled`])]),W(`div`,MD,[o.value?(K(),U(`span`,{key:0,class:Be([`tle-status-badge`,`tle-status-badge--`+s.value])},V(o.value),3)):Ge(``,!0)])]))}}),[[`__scopeId`,`data-v-cab808ff`]]),PD={class:`settings-datasource-wrap tle-online-wrap`},FD={class:`settings-datasource-row settings-datasource-row--bare`},ID={class:`tle-cat-row-ctrl`},LD={class:`tle-status-line`},RD=`sentinel_space_onlineUrl`,zD=Xv(Je({__name:`SpaceTleOnlineControl`,setup(e){let t=[{value:`active`,label:`All Active (no category)`},{value:`space_station`,label:`Space Stations`},{value:`amateur`,label:`Amateur Radio`},{value:`weather`,label:`Weather`},{value:`military`,label:`Military`},{value:`navigation`,label:`Navigation (GNSS)`},{value:`science`,label:`Science`},{value:`cubesat`,label:`CubeSats`},{value:`unknown`,label:`Unknown`}],n=z({space_station:`https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle`,amateur:`https://celestrak.org/NORAD/elements/gp.php?GROUP=amateur&FORMAT=tle`,weather:`https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle`,military:`https://celestrak.org/NORAD/elements/gp.php?GROUP=military&FORMAT=tle`,navigation:`https://celestrak.org/NORAD/elements/gp.php?GROUP=gnss&FORMAT=tle`,science:`https://celestrak.org/NORAD/elements/gp.php?GROUP=science&FORMAT=tle`,cubesat:`https://celestrak.org/NORAD/elements/gp.php?GROUP=cubesat&FORMAT=tle`,active:`https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle`,unknown:`https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle`}),r=z(`active`),i=z(``),a=z(!1),o=z(``),s=z(`ok`);try{let e=localStorage.getItem(RD),t=e?e.replace(/FORMAT=TLE\b/,`FORMAT=tle`).replace(/CATNR=25544/,`GROUP=active`):null;t&&t!==e&&localStorage.setItem(RD,t),i.value=t||n.value.active}catch{i.value=n.value.active}Ze(async()=>{let e=await KE(`space`);if(e){if(e.onlineUrls&&typeof e.onlineUrls==`object`){Object.assign(n.value,e.onlineUrls);let t=r.value;if(t&&n.value[t]){i.value=n.value[t];try{localStorage.setItem(RD,i.value)}catch{}}}if(e.onlineUrl&&!i.value){i.value=e.onlineUrl;try{localStorage.setItem(RD,i.value)}catch{}}}});function c(e){r.value=e,i.value=n.value[e]??``}async function l(){let e=i.value.trim();if(!e)o.value=`Enter a URL first`,s.value=`error`;else{try{localStorage.setItem(RD,e)}catch{}qE(`space`,`onlineUrl`,e),a.value=!0,o.value=``;try{let t=await fetch(`/api/space/tle/fetch`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({url:e,category:r.value||null})}),n=await t.json();if(!t.ok)throw Error(n.error||t.statusText);o.value=`${(n.inserted??0)+(n.updated??0)} satellites loaded · ${n.inserted??0} new · ${n.updated??0} updated`,s.value=`ok`,document.dispatchEvent(new CustomEvent(`tle:refreshStatus`))}catch(e){o.value=`Error: `+e.message,s.value=`error`}finally{a.value=!1}}}return(e,n)=>(K(),U(`div`,PD,[W(`div`,FD,[at(W(`input`,{"onUpdate:modelValue":n[0]||=e=>i.value=e,type:`url`,class:`settings-datasource-input`,"aria-label":`TLE online source URL`,placeholder:`https://celestrak.org/...`,spellcheck:`false`,autocomplete:`off`},null,512),[[Ne,i.value]])]),W(`div`,ID,[G(TD,{"model-value":r.value,class:`tle-category-dropdown`,options:t,"accessible-name":`TLE category`,"onUpdate:modelValue":c},null,8,[`model-value`]),G(sD,{variant:`primary`,class:`tle-action-btn tle-action-btn--primary`,style:{"--ba-primary-font-weight":`600`,"--ba-primary-letter-spacing":`0.16em`,"--ba-disabled-opacity":`0.4`,"--ba-disabled-cursor":`default`},disabled:a.value,onClick:l},{default:it(()=>[qe(V(a.value?`UPDATING…`:`UPDATE TLE`),1)]),_:1},8,[`disabled`])]),W(`div`,LD,[o.value?(K(),U(`span`,{key:0,class:Be([`tle-status-badge`,`tle-status-badge--`+s.value])},V(o.value),3)):Ge(``,!0)])]))}}),[[`__scopeId`,`data-v-e83677dc`]]);function BD(){YT({key:`space`,label:`SPACE`,order:20,domain:!0}),XT([{section:`space`,sectionLabel:`SPACE`,id:`space-source-override`,label:`Source Override`,desc:`Overrides the app-wide Connectivity Mode for this section`,control:{component:gE,inline:!0,props:{ns:`space`},emits:[`stage`]},groupLabel:`DATA SOURCES`},{section:`space`,sectionLabel:`SPACE`,id:`space-online-source`,label:`Online Data Source`,desc:`URL to fetch TLE data from — select a category and click UPDATE TLE`,control:{component:zD,layout:`half`},sourceMode:`online`},{section:`space`,sectionLabel:`SPACE`,id:`space-manual-tle`,label:`TLE Import`,desc:`Upload a .txt file of TLE data`,control:{component:ND,layout:`half`},sourceMode:`offgrid`},{section:`space`,sectionLabel:`SPACE`,id:`space-tle-database`,label:`TLE Database`,desc:`Satellite count, sources, and per-category last-updated times. Clear all data, or clear a single category (e.g. space station, amateur radio).`,control:{component:_D,layout:`half`}},{section:`space`,sectionLabel:`SPACE`,id:`space-sat-radio-file`,label:`Satellite Frequencies (JSON)`,desc:``,searchTerms:`bulk-edit all satellite frequencies raw json backend/data/satellite_radio.json database`,control:{component:oE,props:{getUrl:`/api/space/radio/file`,postUrl:`/api/space/radio/file`,filename:`satellite_radio.json`},emits:[`stage`],layout:`full`},groupLabel:`SATELLITE DATA`},{section:`space`,sectionLabel:`SPACE`,id:`space-filter-hover-preview`,label:`Filter Hover Behaviour`,desc:`When hovering over a satellite in the search results, choose whether the map stays in place or flies to that satellite`,control:{component:$E,emits:[`stage`],layout:`half`},groupLabel:`FILTER HOVER`}])}function VD(e){ge(e,c(),`space`),BD(),se({id:`space`,label:`SPACE`,navOrder:20,enabledByDefault:!0,route:{path:`/space/`,component:Mw}}),Te(`space`,sT),Ee({id:`passes`,label:`PASSES`,sectionId:`space`,icon:dT}),k(Pn),A(`autotune`,Fn),j(VT),y({id:`space-alerts`,start:()=>BT().start()})}export{VD as default};