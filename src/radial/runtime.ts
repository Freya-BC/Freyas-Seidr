import { Seidr } from "../seidr";
import { radialIcon, radialPngIcon } from "./icons";
import { seidrGetSettings } from "../settings/storage";
import { seidrOpenSettings } from "../settings/shell";
import { radialSlotFilled, radialVisibleWheelIndices, type RadialConfig, type RadialEntry, type RadialSlot } from "./model";
import { seidrAllowAct } from "../room";
import { buildRadialTab } from "./editor";

declare const Player: any;
declare const ActivityFemale3DCG: any[];
declare const AssetGroup: any[];
declare const ChatRoomOwnerPresenceRule: (rule: any, c: any) => boolean;
declare const ActivityAllowedForGroup: (c: any, group: any) => any[];
declare const ActivityAllowed: () => boolean;
declare const ActivityRun: (actor: any, target: any, group: any, item: any) => void;
declare const AssetGroupGet: (family: any, group: any) => any;
declare const ActivityDictionaryText: (key: string) => string;
declare const ChatRoomCharacterViewLoopCharacters: (cb: (...args: any[]) => any) => void;
declare const ChatRoomCharacterDrawlist: any[];
declare const ChatRoomCharacterViewWidth: number;
declare const ChatRoomIsViewActive: (name: any) => boolean;
declare const ChatRoomMenuType: string;
declare const ChatRoomMapViewFocusedCharacter: any;
declare const ChatRoomMapViewEditMode: string;
declare const ChatRoomMapViewEditStarted: boolean;
declare const ChatRoomMapViewKeysPressed: Record<string, boolean>;
declare const ChatRoomMapViewSplitPosition: number;
declare const ChatRoomMapViewNameTags: { C: any; rect: [number, number, number, number] }[];
declare const CurrentScreen: string;
declare const CurrentCharacter: any;
declare const ChatRoomCharacter: any[];
declare const MouseX: number;
declare const MouseY: number;
declare const MouseIn: (x: number, y: number, w: number, h: number) => boolean;
declare const OnlineGameClick: () => boolean;

const holds = ["Seidr_PullLeft", "Seidr_PullRight", "Seidr_Cuddle", "Seidr_JoinLeft", "Seidr_JoinRight", "Seidr_JoinCuddle", "Seidr_RemoveLeft", "Seidr_RemoveRight", "Seidr_RemoveCuddle", "Seidr_Remove"];
let target: any = null, wheel = 0, submenu = false, map = false;
let lastWheel = 0;
function lastWheelKey() { return "SeidrRadialLastWheel:" + String(Player?.MemberNumber ?? "unknown"); }
function saveLastWheel(index: number) {
 lastWheel = index;
 try { sessionStorage.setItem(lastWheelKey(), String(index)); } catch (_) { /* Keep the in-memory value. */ }
}
function readLastWheel(): number {
 try {
  const value = sessionStorage.getItem(lastWheelKey());
  if (value !== null && /^\d+$/.test(value)) return Number(value);
 } catch (_) { /* Use the in-memory value. */ }
 return lastWheel;
}
let abort: AbortController | null = null;
let contextualPlugin: { unload: () => void } | null = null;
let contextualClick: { x: number; y: number } | null = null;
let mapDrawing = false;
let mapHitboxes: { character: any; x: number; y: number; width: number; height: number }[] = [];

const RADIAL_MARGIN = 8;
const RADIAL_MIN_SIZE = 170;
const RADIAL_MAX_SIZE = 420;
const RADIAL_TOP_OVERHEAD = 72;
const RADIAL_SCALE = 0.36;

type RadialViewMode = "map" | "character";

function radialIsViewActive(name: string): boolean {
 try { return typeof ChatRoomIsViewActive === "function" && !!ChatRoomIsViewActive(name as any); } catch (_) { return false; }
}
export function radialViewMode(): RadialViewMode | null {
 if (CurrentScreen !== "ChatRoom") return null;
 if (typeof CurrentCharacter !== "undefined" && CurrentCharacter) return null;
 if (radialIsViewActive("Map")) return "map";
 if (!radialIsViewActive("Character")) return null;
 // Block dialogs/menus where room hitboxes are no longer reliable.
 if (radialIsViewActive("Dialog")) return null;
 if (typeof ChatRoomMenuType === "string" && ChatRoomMenuType && ChatRoomMenuType !== "Main") return null;
 return "character";
}
function clamp(value: number, min: number, max: number): number { return Math.max(min, Math.min(value, max)); }
export function radialComputeGeometry(clientX: number, clientY: number, width: number, height: number): { size: number; left: number; top: number } {
 const maxByViewport = Math.max(RADIAL_MIN_SIZE, Math.min(width - RADIAL_MARGIN * 2, height - RADIAL_TOP_OVERHEAD));
 const scaled = Math.round(Math.min(width, height) * RADIAL_SCALE);
 const size = clamp(scaled, RADIAL_MIN_SIZE, Math.min(RADIAL_MAX_SIZE, maxByViewport));
 const left = clamp(clientX - size / 2, RADIAL_MARGIN, Math.max(RADIAL_MARGIN, width - size - RADIAL_MARGIN));
 const top = clamp(clientY - size / 2, RADIAL_MARGIN, Math.max(RADIAL_MARGIN, height - size - RADIAL_MARGIN));
 return { size, left, top };
}

export function radialMapTargetAt(x: number, y: number): any {
 for (let i = mapHitboxes.length - 1; i >= 0; i--) {
  const hit = mapHitboxes[i];
  if (x >= hit.x && x < hit.x + hit.width && y >= hit.y && y < hit.y + hit.height && ChatRoomCharacter.includes(hit.character)) return hit.character;
 }
 return null;
}
function title(name: string) { return name.replace(/^Seidr_/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " "); }
export function radialLabel(name: string, group: string): string {
 try { for (const key of ["Label-ChatOther-"+group+"-"+name, "Label-ChatSelf-"+group+"-"+name, "Activity"+name]) { const value = ActivityDictionaryText(key); if (value && value !== key && !value.includes("MISSING TEXT")) return value; } } catch (_) { /* fallback */ }
 return title(name);
}
export function radialCatalog(): RadialEntry[] {
 const out: RadialEntry[] = [];
 for (const act of (typeof ActivityFemale3DCG !== "undefined" ? ActivityFemale3DCG : [])) {
  if (!act || !act.Name || holds.includes(act.Name)) continue;
  const groups = new Set<string>([...(Array.isArray(act.Target) ? act.Target : []), ...(Array.isArray(act.TargetSelf) ? act.TargetSelf : [])]);
  for (const g of (typeof AssetGroup !== "undefined" ? AssetGroup : [])) if (g && typeof g.Name === "string" && groups.has(g.MirrorActivitiesFrom)) groups.add(g.Name);
  for (const group of groups) if (typeof group === "string") out.push({name: act.Name, group, label: radialLabel(act.Name, group)});
 }
 return out.sort((a,b)=>a.label.localeCompare(b.label) || a.group.localeCompare(b.group));
}
export function radialAllowed(e: RadialEntry, target: any): { item?: any; reason?: string } {
 if (!target || !Array.isArray(ChatRoomCharacter) || !ChatRoomCharacter.some((c: any) => c.MemberNumber === target.MemberNumber)) return {reason:"Character is no longer in the room"};
 if (typeof ChatRoomOwnerPresenceRule === "function" && (ChatRoomOwnerPresenceRule("BlockAccessSelf", target) || ChatRoomOwnerPresenceRule("BlockAccessOther", target))) return {reason:"Access is restricted"};
 if ((typeof ActivityAllowed === "function" && !ActivityAllowed()) || (target !== Player && !seidrAllowAct(Player, target))) return {reason:"Activities are not permitted here or for this character"};
 const activity = ActivityFemale3DCG.find(a => a.Name === e.name);
 if (!activity) return {reason:"Activity is missing or its mod is inactive"};
 const group = AssetGroupGet(target.AssetFamily, e.group as any);
 if (!group) return {reason:"This body slot is unavailable"};
 try {
  const item = ActivityAllowedForGroup(target, e.group as any).find(a => a.Activity.Name === e.name && !a.Blocked);
  return item ? {item} : {reason:"Unavailable for this character or current conditions"};
 } catch (_) { return {reason:"Activity is currently unavailable"}; }
}
function close() { document.getElementById("seidr-radial-root")?.remove(); target = null; }
export function wedge(i: number, count: number): string {
 const angle = 2 * Math.PI / count, start = -Math.PI/2 - angle/2 + i*angle, end = start+angle;
 const p = (r:number,a:number) => `${200+r*Math.cos(a)},${200+r*Math.sin(a)}`;
 if (count === 1) return `M 200,5 A 195,195 0 1 1 200,395 A 195,195 0 1 1 200,5 Z M 200,135 A 65,65 0 1 0 200,265 A 65,65 0 1 0 200,135 Z`;
 return `M ${p(195,start)} A 195,195 0 ${angle>Math.PI?1:0} 1 ${p(195,end)} L ${p(65,end)} A 65,65 0 ${angle>Math.PI?1:0} 0 ${p(65,start)} Z`;
}
function el<K extends keyof HTMLElementTagNameMap>(name: K, cls: string, text?: string): HTMLElementTagNameMap[K] { const n=document.createElement(name); n.className=cls; if(text != null)n.textContent=text; return n; }
function radialTargetIsSelf(character: any): boolean {
 if (!character || typeof Player === "undefined" || !Player) return false;
 return character === Player || character.MemberNumber === Player.MemberNumber;
}
export function radialVisibleWheels(config: RadialConfig, character: any): number[] {
 return radialVisibleWheelIndices(config, radialTargetIsSelf(character));
}
function clampVisibleWheel(config: RadialConfig, character: any, index: number): number {
 const visible = radialVisibleWheels(config, character);
 if (!visible.length) return 0;
 if (visible.includes(index)) return index;
 return visible[0];
}
function stepVisibleWheel(config: RadialConfig, character: any, index: number, delta: number): number {
 const visible = radialVisibleWheels(config, character);
 if (!visible.length) return 0;
 const pos = visible.indexOf(clampVisibleWheel(config, character, index));
 return visible[(pos + delta + visible.length) % visible.length];
}
function render() {
 const root=document.getElementById("seidr-radial-root"); if (!root || !target) return;
 root.replaceChildren();
 const config=seidrGetSettings().radial;
 const visible = radialVisibleWheels(config, target);
 wheel = clampVisibleWheel(config, target, Math.max(0, Math.min(wheel, config.wheels.length-1)));
 if (!submenu) saveLastWheel(wheel);
 root.style.setProperty("--sr-opacity", String(1-config.transparency/100));
 const entries: RadialSlot[] = submenu ? holds.map(name=>({name,group:"ItemTorso",label:radialLabel(name,"ItemTorso")})).filter(e=>!!radialAllowed(e,target).item) : (visible.length ? (config.wheels[wheel] || []) : []);
 const info=el("div","sr-tooltip visible"); info.setAttribute("role","status");
 const targetName = String(target.Nickname || target.Name || "Character");
 const showInfo = (message?: string) => { info.textContent = message ? `${targetName} · ${message}` : targetName; };
 const infoRow=el("div","sr-info-row"); showInfo(); infoRow.appendChild(info);
 const edit=el("button","sr-wheel-edit"); edit.type="button"; edit.title="Open wheel designer"; edit.setAttribute("aria-label","Open wheel designer");
 edit.append(radialPngIcon("edit", () => document.createTextNode("✎")));
 edit.onclick=()=>{close(); buildRadialTab(document.createElement("div"), true);}; infoRow.appendChild(edit);
 const settings=el("button","sr-wheel-edit sr-wheel-settings"); settings.type="button"; settings.title="Open Seidr settings"; settings.setAttribute("aria-label","Open Seidr settings");
 const gear=document.createElementNS("http://www.w3.org/2000/svg","svg"); gear.setAttribute("viewBox","0 0 24 24"); gear.setAttribute("aria-hidden","true"); gear.innerHTML='<path d="M10 2h4l.5 2.3 1.6.7 2-1.3 2.8 2.8-1.3 2 .7 1.6 2.3.5v4l-2.3.5-.7 1.6 1.3 2-2.8 2.8-2-1.3-1.6.7L14 22h-4l-.5-2.3-1.6-.7-2 1.3-2.8-2.8 1.3-2-.7-1.6L1.4 14v-4l2.3-.5.7-1.6-1.3-2 2.8-2.8 2 1.3 1.6-.7L10 2Z"/><circle cx="12" cy="12" r="3"/>'; settings.appendChild(gear);
 settings.onclick=()=>{close(); seidrOpenSettings();}; infoRow.appendChild(settings); root.appendChild(infoRow);
 const disk=el("div","sr-disk"); root.appendChild(disk);
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg"); svg.setAttribute("viewBox","0 0 400 400"); svg.setAttribute("aria-hidden","true"); disk.appendChild(svg);
 entries.forEach((entry,i)=>{
  const path=document.createElementNS("http://www.w3.org/2000/svg","path"); path.setAttribute("d",wedge(i,entries.length));
  if (!radialSlotFilled(entry)) {
   path.setAttribute("class","sr-slice disabled"); svg.appendChild(path);
   return;
  }
  const result=entry.name === "__cuddle" ? {} : radialAllowed(entry,target);
  path.setAttribute("class",result.reason?"sr-slice disabled":"sr-slice"); svg.appendChild(path);
  const angle=-Math.PI/2+i*2*Math.PI/entries.length, x=50+32*Math.cos(angle), y=50+32*Math.sin(angle);
  const button=el("button","sr-action"); const icon=el("span","sr-icon"); icon.appendChild(radialIcon(entry)); button.append(icon,el("span","sr-segment-label",entry.label)); button.type="button"; button.style.left=x+"%"; button.style.top=y+"%"; button.title=result.reason || entry.label; button.setAttribute("aria-label",entry.label+(result.reason?": "+result.reason:"")); if(result.reason) button.setAttribute("aria-disabled","true");
  const highlight=(on:boolean)=>{path.classList.toggle("active",on);};
  for (const node of [path,button]) { node.addEventListener("mouseenter",()=>highlight(true)); node.addEventListener("mouseleave",()=>highlight(false)); node.addEventListener("focus",()=>highlight(true)); node.addEventListener("blur",()=>highlight(false)); }
  button.onclick=()=>{ if(entry.name === "__cuddle") {submenu=true;render();return;} const current=radialAllowed(entry,target); if(!current.item){button.title=current.reason || "Unavailable"; button.setAttribute("aria-label",entry.label+": "+button.title); const tooltip=path.querySelector("title"); if(tooltip) tooltip.textContent=button.title; return;} const group=AssetGroupGet(target.AssetFamily,entry.group as any); try { ActivityRun(Player,target,group,current.item); close(); } catch(e) { console.warn("[Seidr] radial activity",e); button.title="Could not run activity"; } };
  path.addEventListener("click",()=>button.click()); path.style.cursor=result.reason?"help":"pointer";
  const tip=document.createElementNS("http://www.w3.org/2000/svg","title"); tip.textContent=result.reason || entry.label; path.appendChild(tip);
  disk.appendChild(button);
 });
 if(!entries.some(radialSlotFilled)) showInfo(submenu ? "No valid hold actions" : (visible.length ? "No actions on this wheel" : "No wheels for this character"));
 const hub=el("div","sr-hub"); const controls=el("div","sr-controls"); hub.appendChild(controls);
 const add=(label:string, description:string, fn:()=>void)=>{const b=el("button",description === "Close" ? "sr-close" : "sr-arrow",label);b.type="button";b.title=description;b.setAttribute("aria-label",description);b.onclick=fn;controls.appendChild(b);};
 if(submenu) add("←","Back",()=>{submenu=false;render();}); else add("←","Previous wheel",()=>{wheel=stepVisibleWheel(config,target,wheel,-1);render();});
 add("×","Close",close);
 if(!submenu) add("→","Next wheel",()=>{wheel=stepVisibleWheel(config,target,wheel,1);render();});
 if(!submenu) {
  const pos = visible.indexOf(wheel);
  hub.appendChild(el("small","", visible.length && pos >= 0 ? `${pos+1} / ${visible.length}` : "0 / 0"));
 } disk.appendChild(hub);
}
function openFromClick(e: MouseEvent): boolean {
 if (CurrentScreen !== "ChatRoom" || !seidrGetSettings().radial.enabled || !(e.target instanceof HTMLCanvasElement) || e.target.id !== "MainCanvas") return false;
 const mode = radialViewMode();
 if (!mode) return false;
 const canvas=e.target, rect=canvas.getBoundingClientRect(), x=(e.clientX-rect.left)*2000/rect.width, y=(e.clientY-rect.top)*1000/rect.height;
 let found:any=null; map = mode === "map";
 if(map) {
  const chrome = (y>=860 && y<=920 && x>=790 && x<=990) || (y>=930 && y<=990 && x>=790 && x<=990);
  const split = typeof ChatRoomMapViewSplitPosition === "number" ? ChatRoomMapViewSplitPosition : 1000;
  if(x<=split && !chrome && !ChatRoomMapViewEditStarted && !["Tile","Object","ObjectSettings"].includes(ChatRoomMapViewEditMode)) {
   const tags = typeof ChatRoomMapViewNameTags !== "undefined" && Array.isArray(ChatRoomMapViewNameTags) ? ChatRoomMapViewNameTags : [];
   found = tags.find(tag => { const [left, top, width, height] = tag.rect; return x >= left && x < left + width && y >= top && y < top + height; })?.C;
   if (!found) found = radialMapTargetAt(x, y);
  }
 }
 else if (mode === "character") {
  ChatRoomCharacterViewLoopCharacters((idx:number,cx:number,cy:number,space:number,zoom:number)=>{if(x>=cx && x<cx+space && y>=cy && y<cy+1000*zoom) {found=ChatRoomCharacterDrawlist[idx];return true;} return false;});
 }
 if(!found) return false;
 e.preventDefault(); e.stopPropagation();
 openWheel(found, e.clientX, e.clientY, map);
 return true;
}
function openWheel(character: any, clientX: number, clientY: number, inMap: boolean) {
 const mode = radialViewMode();
 if (!mode || (inMap && mode !== "map") || (!inMap && mode !== "character")) return;
 close(); target=character; map=inMap;
 const opened = seidrGetSettings().radial;
 wheel = clampVisibleWheel(opened, character, opened.reopenLastWheel ? readLastWheel() : 0);
 submenu=false;
 if (map && typeof ChatRoomMapViewKeysPressed === "object" && ChatRoomMapViewKeysPressed) {
  for (const direction of ["North", "South", "East", "West"]) ChatRoomMapViewKeysPressed[direction] = false;
 }
 const root=el("div","sr-root"); root.id="seidr-radial-root"; root.setAttribute("role","dialog"); root.setAttribute("aria-label","Quick actions"); document.body.appendChild(root);
 for (const type of ["pointerdown", "mousedown", "mouseup", "click", "wheel", "touchstart"]) root.addEventListener(type, event => event.stopPropagation());
 const geometry = radialComputeGeometry(clientX, clientY, window.innerWidth, window.innerHeight);
 root.style.width = geometry.size + "px";
 root.style.left = geometry.left + "px";
 root.style.top = geometry.top + "px";
 render();
}
/** True when right-click should open the wheel instead of Club's character menu. Alt keeps the Club menu. */
export function radialShouldReplaceClubMenu(event?: { altKey?: boolean } | null): boolean {
 const cfg = seidrGetSettings().radial;
 if (!cfg.enabled || !cfg.replaceClubMenu || cfg.trigger !== "right") return false;
 if (event?.altKey) return false;
 return true;
}
function eventAnchor(event?: { clientX?: number; clientY?: number } | null): { x: number; y: number } {
 return {
  x: typeof event?.clientX === "number" ? event.clientX : window.innerWidth / 2,
  y: typeof event?.clientY === "number" ? event.clientY : window.innerHeight / 2,
 };
}
// Wrap the map-hold grid hook to track the original Club draw pass.
// Install this after map holds so fallback hooks nest in the same order as ModSDK.
export function installRadialMapGrid() {
 Seidr.tryHook("radialMapGrid", "ChatRoomMapViewDrawGrid", 6, (args, next) => {
  mapHitboxes = [];
  mapDrawing = true;
  try { return next(args); } finally { mapDrawing = false; }
 });
}
export function installRadial() {
 abort?.abort(); contextualPlugin?.unload(); contextualPlugin=null;
 abort=new AbortController(); const signal=abort.signal;
 // New Club builds own right-click targeting; older builds retain the listener below.
 const menu = (window as any).ContextualMenu;
 if (menu && typeof menu.registerPlugin === "function") {
  try {
   const plugin = menu.registerPlugin("Seidr", "Seidr");
   if (plugin && typeof plugin.registerItems === "function" && typeof plugin.unload === "function") {
    plugin.registerItems("character", ({character}: {character: any}) => {
     contextualClick = null;
     if (!character || !seidrGetSettings().radial.enabled) return [];
     return [{type:"button", label:"Action Wheel", icon:Seidr.LOGO_URL, callback:() => {
      if (CurrentScreen !== "ChatRoom" || !seidrGetSettings().radial.enabled || !ChatRoomCharacter.includes(character)) return;
      const mode = radialViewMode();
      if (!mode) return;
      const rect = document.querySelector<HTMLElement>(".contextual-menu:not(.contextual-menu-submenu)")?.getBoundingClientRect();
      openWheel(character, contextualClick?.x ?? (rect ? rect.left : window.innerWidth / 2), contextualClick?.y ?? (rect ? rect.top : window.innerHeight / 2),
       mode === "map");
     }}];
    });
    contextualPlugin = plugin;
   }
  } catch (error) { console.warn("[Seidr] contextual menu registration", error); }
 }
 Seidr.tryHook("radialMapCharacter", "DrawCharacter", 4, (args, next) => {
  if (mapDrawing && Array.isArray(ChatRoomCharacter) && ChatRoomCharacter.includes(args[0]) && !mapHitboxes.some(hit => hit.character === args[0]) && typeof args[1] === "number" && typeof args[2] === "number" && typeof args[3] === "number") {
   mapHitboxes.push({character: args[0], x: args[1], y: args[2], width: 500 * args[3], height: 1000 * args[3]});
  }
  return next(args);
 });
 // Touch long-press and any path that reaches Club RightClick without a document contextmenu.
 Seidr.tryHook("radialReplaceChar", "ChatRoomCharacterViewRightClick", 5, (args, next) => {
  const event = args[0] as PointerEvent | undefined;
  if (!radialShouldReplaceClubMenu(event)) return next(args);
  if (typeof OnlineGameClick === "function" && OnlineGameClick()) return;
  if (radialViewMode() !== "character" || typeof MouseIn !== "function") return next(args);
  let found: any = null;
  const height = (typeof ChatRoomCharacterViewWidth === "number" ? ChatRoomCharacterViewWidth : 500);
  ChatRoomCharacterViewLoopCharacters((idx: number, cx: number, cy: number, space: number, zoom: number) => {
   if (MouseIn(cx, cy, space, height * zoom)) { found = ChatRoomCharacterDrawlist[idx]; return true; }
   return false;
  });
  if (!found || !Array.isArray(ChatRoomCharacter) || !ChatRoomCharacter.includes(found)) return next(args);
  try { event?.preventDefault?.(); event?.stopPropagation?.(); } catch (_) { /* ignore */ }
  const anchor = eventAnchor(event);
  openWheel(found, anchor.x, anchor.y, false);
 });
 Seidr.tryHook("radialReplaceMap", "ChatRoomMapViewRightClick", 5, (args, next) => {
  const event = args[0] as PointerEvent | undefined;
  if (!radialShouldReplaceClubMenu(event)) return next(args);
  if (typeof OnlineGameClick === "function" && OnlineGameClick()) return;
  if (radialViewMode() !== "map") return next(args);
  const character = typeof ChatRoomMapViewFocusedCharacter !== "undefined" ? ChatRoomMapViewFocusedCharacter : null;
  const width = typeof ChatRoomCharacterViewWidth === "number" ? ChatRoomCharacterViewWidth : 500;
  if (!character || (typeof MouseX === "number" && MouseX > width)) return next(args);
  if (ChatRoomMapViewEditStarted || ["Tile", "Object"].includes(ChatRoomMapViewEditMode)) return next(args);
  if (!Array.isArray(ChatRoomCharacter) || !ChatRoomCharacter.includes(character)) return next(args);
  try { event?.preventDefault?.(); event?.stopPropagation?.(); } catch (_) { /* ignore */ }
  const anchor = eventAnchor(event);
  openWheel(character, anchor.x, anchor.y, true);
 });
 // Capture the menu selection before Club invokes its callback. Keyboard
 // activation has no pointer position, so it falls back to the menu location.
 document.addEventListener("click", e => {
  if (contextualPlugin && e.detail > 0 && e.target instanceof Element && e.target.closest(".contextual-menu")) {
   contextualClick = {x:e.clientX, y:e.clientY};
  }
 }, {capture:true,signal});
 let consumedPointer: number | null = null;
 document.addEventListener("contextmenu", e => {
  if (seidrGetSettings().radial.trigger !== "right") return;
  if (contextualPlugin && !seidrGetSettings().radial.replaceClubMenu) return;
  if (contextualPlugin && e.altKey) return;
  openFromClick(e);
 }, {capture:true,signal});
 document.addEventListener("pointerdown", e => {
  const config = seidrGetSettings().radial;
  const modifier = {Shift:e.shiftKey, Ctrl:e.ctrlKey, Alt:e.altKey, Meta:e.metaKey}[config.modifier];
  if (e.pointerType !== "mouse" || !((config.trigger === "middle" && e.button === 1) || (config.trigger === "modified-left" && e.button === 0 && modifier))) return;
  if (openFromClick(e)) { consumedPointer = e.pointerId; e.stopImmediatePropagation(); }
 }, {capture:true,signal});
 document.addEventListener("pointerup", e => {
  if (e.pointerId !== consumedPointer) return;
  e.preventDefault(); e.stopImmediatePropagation();
  setTimeout(() => { consumedPointer = null; }, 0);
 }, {capture:true,signal});
 document.addEventListener("pointercancel", e => { if (e.pointerId === consumedPointer) consumedPointer = null; }, {capture:true,signal});
 for (const type of ["click", "auxclick"]) document.addEventListener(type, e => {
  if (consumedPointer === null) return;
  e.preventDefault(); e.stopImmediatePropagation(); consumedPointer = null;
 }, {capture:true,signal});
 document.addEventListener("pointerdown",e=>{const root=document.getElementById("seidr-radial-root"); if(root && e.target instanceof Node && !root.contains(e.target)) close();},{capture:true,signal});
 document.addEventListener("keydown", e => {
  if (!target) return;
  if (e.key === "Escape") { close(); e.preventDefault(); return; }
  const arrow = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key);
  if (map && arrow) { e.preventDefault(); e.stopImmediatePropagation(); }
  const active = document.activeElement;
  if (submenu || (!map && (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || (active instanceof HTMLElement && active.isContentEditable)))) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
   const cfg = seidrGetSettings().radial;
   wheel = stepVisibleWheel(cfg, target, wheel, e.key === "ArrowRight" ? 1 : -1);
   render(); e.preventDefault(); e.stopPropagation();
  }
 }, {capture:true,signal});
 Seidr.tryHook("radialLeave","ChatRoomLeave",0,(args,next)=>{close();mapHitboxes=[];return next(args);});
}
export function uninstallRadial(){abort?.abort();abort=null;contextualPlugin?.unload();contextualPlugin=null;contextualClick=null;close();}
