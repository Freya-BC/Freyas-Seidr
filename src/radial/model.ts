export type RadialEntry = { name: string; group: string; label: string; icon?: string };
export type RadialSlot = RadialEntry | null;
export type RadialTrigger = "right" | "middle" | "modified-left";
export type RadialModifier = "Shift" | "Ctrl" | "Alt" | "Meta";
export type RadialAudience = "self" | "others" | "both";
export type RadialConfig = { enabled: boolean; transparency: number; trigger: RadialTrigger; modifier: RadialModifier; reopenLastWheel: boolean; replaceClubMenu: boolean; wheels: RadialSlot[][]; wheelAudience: RadialAudience[] };
export const CUDDLE: RadialEntry = { name: "__cuddle", group: "ItemArms", label: "Hold" };
export function radialAudience(value: unknown): RadialAudience {
 return value === "self" || value === "others" ? value : "both";
}
export function radialWheelVisible(audience: RadialAudience, self: boolean): boolean {
 return audience === "both" || (self ? audience === "self" : audience === "others");
}
export function radialVisibleWheelIndices(config: Pick<RadialConfig, "wheels" | "wheelAudience">, self: boolean): number[] {
 const wheels = Array.isArray(config?.wheels) ? config.wheels : [];
 const audiences = Array.isArray(config?.wheelAudience) ? config.wheelAudience : [];
 return wheels.map((_, i) => i).filter(i => radialWheelVisible(radialAudience(audiences[i]), self));
}
export function radialSlotFilled(slot: RadialSlot | undefined): slot is RadialEntry {
 return !!slot && typeof slot.name === "string" && typeof slot.group === "string";
}
export function radialTrimSlots(slots: RadialSlot[]): RadialSlot[] {
 const next = slots.slice(0, 8);
 while (next.length && !radialSlotFilled(next[next.length - 1])) next.pop();
 return next;
}
export function radialNormalizeSlot(entry: unknown): RadialSlot {
 if (!entry || typeof entry !== "object") return null;
 const raw = entry as any;
 if (typeof raw.name !== "string" || typeof raw.group !== "string" || raw.name === "__cuddle") return null;
 return {name: raw.name.slice(0,120), group: raw.group.slice(0,80), label: String(raw.label || raw.name).slice(0,100), ...(typeof raw.icon === "string" ? {icon: raw.icon.slice(0,40)} : {})};
}
export function radialDefaults(): RadialConfig {
 const wheels: RadialSlot[][] = [
  [CUDDLE,
   {name:"Pet",group:"ItemHead",label:"Pet Head",icon:"png-pet-head"},
   {name:"TakeCare",group:"ItemHead",label:"Brush Hair",icon:"png-brush"},
   {name:"PoliteKiss",group:"ItemMouth",label:"Kiss Cheek",icon:"png-kiss-cheek-simple"},
   {name:"Kiss",group:"ItemMouth",label:"Kiss Lips",icon:"png-kiss-lips-simple"},
   {name:"FrenchKiss",group:"ItemMouth",label:"French Kiss",icon:"png-kiss-two-women"},
   {name:"Caress",group:"ItemArms",label:"Caress Arm",icon:"png-caress-arm"}],
  [
   {name:"PoliteKiss",group:"ItemHands",label:"Polite Kiss on Hand",icon:"png-kiss-hand"},
   {name:"Wiggle",group:"ItemTorso",label:"Wiggle Body",icon:"png-wiggling-body"},
   {name:"MassageHands",group:"ItemTorso",label:"Massage Back",icon:"png-massage-back"},
   {name:"Rub",group:"ItemTorso",label:"Rub Bodies",icon:"png-rub-bodies"},
   {name:"Kiss",group:"ItemNeck",label:"Kiss Neck",icon:"png-kiss"},
   {name:"Caress",group:"ItemBreast",label:"Caress Breasts",icon:"png-caress-chest"},
   {name:"Grope",group:"ItemBreast",label:"Grope Breasts",icon:"png-bust"},
   {name:"Caress",group:"ItemNipples",label:"Caress Nipple",icon:"png-heart-touch"}],
  [
   {name:"Kiss",group:"ItemNipples",label:"Kiss Nipple",icon:"png-kiss"},
   {name:"Caress",group:"ItemButt",label:"Caress Butt",icon:"png-butt"},
   {name:"Spank",group:"ItemButt",label:"Spank Butt",icon:"png-spank"},
   {name:"Grope",group:"ItemButt",label:"Grope Butt",icon:"png-butt"},
   {name:"Caress",group:"ItemVulvaPiercings",label:"Caress Clitoris",icon:"png-flower-touch"},
   {name:"MasturbateHand",group:"ItemVulvaPiercings",label:"Masturbate Clitoris",icon:"png-flower-motion"},
   {name:"Caress",group:"ItemVulva",label:"Caress Pussy",icon:"png-flower-caress"},
   {name:"MasturbateHand",group:"ItemVulva",label:"Masturbate Pussy",icon:"png-flower-motion"}]
 ];
 return { enabled: true, transparency: 20, trigger: "right", modifier: "Shift", reopenLastWheel: false, replaceClubMenu: false, wheels, wheelAudience: wheels.map(() => "both") };
}
export function normalizeRadial(raw: unknown): RadialConfig {
 if (!raw || typeof raw !== "object" || !Array.isArray((raw as any).wheels)) return radialDefaults();
 const data = raw as any;
 const wheels: RadialSlot[][] = data.wheels.slice(0, 12).map((wheel: unknown) => Array.isArray(wheel) ? radialTrimSlots(wheel.slice(0, 8).map(radialNormalizeSlot)) : []);
 if (!wheels.length) wheels.push([]);
 const rawFirst = Array.isArray(data.wheels[0]) ? data.wheels[0] as any[] : [];
 const firstRest = rawFirst[0] && rawFirst[0].name === "__cuddle" ? wheels[0].slice(1) : wheels[0];
 wheels[0] = [CUDDLE, ...radialTrimSlots(firstRest).slice(0,7)];
 const sourceAudience = Array.isArray(data.wheelAudience) ? data.wheelAudience : [];
 const wheelAudience: RadialAudience[] = wheels.map((_, i) => radialAudience(sourceAudience[i]));
 const trigger: RadialTrigger = data.trigger === "middle" || data.trigger === "modified-left" ? data.trigger : "right";
 const modifier: RadialModifier = ["Shift", "Ctrl", "Alt", "Meta"].includes(data.modifier) ? data.modifier : "Shift";
 return {enabled: data.enabled !== false, transparency: typeof data.transparency === "number" && Number.isFinite(data.transparency) ? Math.max(0, Math.min(100, data.transparency)) : 20, trigger, modifier, reopenLastWheel: data.reopenLastWheel === true, replaceClubMenu: data.replaceClubMenu === true, wheels, wheelAudience};
}
