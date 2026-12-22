/**
 * Head-slot pose scene: Position over the face / Get up from Face.
 * Cuddle Into + Kneeling Spread + Hogtied Suspension + height align.
 * Get up shows while the target is still Hogtied + Suspension; it removes the cuddle, resets heights, clears Suspension, and restores the mouth.
 * Not a Torso hold button; hub changes are applied here, not by seidrApplyNamed.
 */
import { seidrPoseAvailable, SEIDR_POSE_HOGTIED_SUSPENSION } from "./actions/model";
import { seidrApplyClubPose, seidrCanPoseTarget, seidrClearSuspension, seidrHasSuspension, seidrSyncPose } from "./poses/apply";
import { seidrApplyHeightOnOther, seidrFaceScenePercents, seidrHeightSetLocal } from "./poses/height";
import { seidrAllowAct, seidrInEcho } from "./room";
import { Seidr } from "./seidr";
import { SeidrState } from "./state";
import { seidrCmdWarn } from "./commands/warn";

declare const Player: any;
declare const ActivityDictionaryLoad: (() => any) | undefined;
declare const CharacterRefresh: ((C: any, push?: boolean, refreshDialog?: boolean) => void) | undefined;
declare const CharacterLoadCanvas: ((C: any) => void) | undefined;
declare const CharacterSetFacialExpression: ((C: any, group: string, expression: string | null, timer?: number | null) => void) | undefined;
declare const InventoryGet: ((C: any, group: string) => any) | undefined;

const ZONE = "ItemHead";
const NAME_OVER = "Seidr_PositionOverFace";
const NAME_UP = "Seidr_GetUpFromFace";

type FaceAct = {
	name: string;
	prereq: string;
	label: string;
	chatLines: string[];
	zone: string;
	face: true;
};

const FACE_ACTS: FaceAct[] = [
	{
		name: NAME_OVER,
		prereq: "Seidr_CanPositionOverFace",
		label: "Position over the face",
		zone: ZONE,
		face: true,
		chatLines: [
			"SourceCharacter kneels over TargetCharacter's face, lowering PronounPossessive pussy onto TargetPronounPossessive mouth.",
			"SourceCharacter spreads PronounPossessive knees over TargetCharacter and settles onto TargetPronounPossessive upturned face.",
			"SourceCharacter lowers PronounPossessive hips onto TargetCharacter's face, covering TargetPronounPossessive mouth.",
			"SourceCharacter straddles TargetCharacter's inverted face and presses PronounPossessive pussy to TargetPronounPossessive lips.",
			"SourceCharacter kneels astride TargetCharacter, pinning TargetPronounPossessive head under PronounPossessive pussy.",
		],
	},
	{
		name: NAME_UP,
		prereq: "Seidr_CanGetUpFromFace",
		label: "Get up from Face",
		zone: ZONE,
		face: true,
		chatLines: [
			"SourceCharacter lifts off TargetCharacter's face and steps out of the cuddle.",
			"SourceCharacter rises from TargetCharacter's face, leaving TargetCharacter hogtied on the floor.",
			"SourceCharacter climbs off TargetCharacter and ends the cuddle.",
			"SourceCharacter gets up from TargetCharacter's face.",
			"SourceCharacter pulls away from TargetCharacter's mouth and leaves the hold.",
		],
	},
];

const BY_NAME: Record<string, FaceAct> = {};
FACE_ACTS.forEach(function (act) {
	BY_NAME[act.name] = act;
});

var pendingChat: { name: string; text: string } | null = null;
var hooksInstalled = false;
/** Mouth expression to restore when the face scene ends. */
var faceMouthBefore: Record<number, string | null> = {};
const FACE_MOUTH_EMOTE = "Ahegao";

const FACE_ICON_OVER =
	'<svg xmlns="http://www.w3.org/2000/svg" width="221" height="221" viewBox="0 0 221 221"><defs><radialGradient id="b"><stop stop-color="#ed8c81" stop-opacity=".65"/><stop offset="1" stop-color="#f59d91" stop-opacity="0"/></radialGradient><linearGradient id="a" x2=".22" y2="1"><stop stop-color="#f8d3c4"/><stop offset=".64" stop-color="#edcec7"/><stop offset="1" stop-color="#efb6a8"/></linearGradient></defs><g stroke="#120e0e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path fill="url(#a)" d="M-8 156c20-11 35-14 52-12 10 1 15 4 24 2s16-9 20-9c6 0 5 10 11 10 5 0 7-4 12-1 5-2 7 0 11 3 7 5 14 4 20 8 11 7 6 21-3 35-4 7 21 12 52 33H-8Z"/><path fill="#cb8973" d="M139 189q-9 11 40 32l-40 1q-20-4-16-15Z" stroke="none"/><path d="M140 190q-12 20-37 34" stroke-width="2.1" fill="none"/><ellipse cx="81" cy="197" rx="33" ry="25" fill="url(#b)" stroke="none"/><path fill="#784637" d="M49 155c-5-2-14 11-8 35q-1-20 9-31 2-3-1-4" stroke="none"/><g transform="rotate(-90 122.5 58.5)" stroke="none"><defs><clipPath id="c"><path d="M-15 3q11-13 29-8-2 9-5 12-11 3-24-4"/></clipPath></defs><g clip-path="url(#c)"><path fill="#fff9f5" d="M-16-10h32v22h-32z"/><ellipse cx="7" rx="6.8" ry="9" fill="#362023"/><ellipse cx="7" cy="1" rx="5.2" ry="6.7" fill="#a65c35"/><ellipse cx="7.5" cy="-1" rx="3.7" ry="6" fill="#26191b"/><circle cx="5" cy="-2" r="2" fill="#fff"/><circle cx="9" cy="4" r="1" fill="#ffcf96"/></g><path fill="#29191c" d="M-18 6q9-16 33-12Q-5-5-18 6m6-5-5-4 8 2m2-1-4-4 8 2"/><path d="M-8 7q8 3 16 0" fill="none" stroke="#804a42" stroke-width="1.1"/></g><path fill="#db8178" d="m104 150 6-3q7-4 11 2-8 9-17 1" stroke="none"/><path d="M111 146q2 7 0 14" fill="none" stroke-width="1.7"/><path d="M92 152q-3-2-5 2" fill="none" stroke="#854f42" stroke-width="1.45"/><path fill="#fff" d="M78 187q6-3 8 0-3 3-8 0" stroke="none"/><path fill="#583d39" stroke-width="2.3" d="M-6 133q29-8 52 12-13-4-26-1 19 15 12 40-1-19-19-26 20 26 2 57 4-13-3-24 4 20-7 37H-6Z"/><path fill="#966050" d="M-2 141q18-7 36 5-17-6-36 2m3 11q16 14 17 31-7-18-17-17" stroke="none"/><path fill="url(#a)" d="M32-5c2 35-33 57-22 97 10 40 49 54 89 37q50-18 126-27V41q-62-10-95-1-15-22-12-46"/><path fill="#c28565" d="M12 93q18 52 87 34 56-20 125-27v-7q-67 5-125 28T12 93" stroke="none"/><ellipse cx="50" cy="84" rx="34" ry="33" fill="url(#b)" stroke="none"/><path fill="#fff" d="M23 76q-2-15 13-25-8 10-8 21-3 7-5 4" stroke="none"/><circle fill="#fff" cx="26" cy="83" r="2" stroke="none"/><ellipse cx="128" cy="83" rx="44" ry="32" fill="url(#b)" stroke="none"/><path fill="#fff" d="M112 68q16-20 52-17-25 3-52 17" stroke="none"/><ellipse fill="#fff" cx="105" cy="74" rx="3" ry="2" stroke="none"/><path fill="#fff" stroke-width="4" d="M176 120h20v31h15l-25 29-25-29h15Z"/></g></svg>';

const FACE_ICON_UP =
	'<svg xmlns="http://www.w3.org/2000/svg" width="221" height="221" viewBox="0 0 221 221"><title>Get Off Face</title><defs><radialGradient id="b"><stop stop-color="#ed8c81" stop-opacity=".65"/><stop offset="1" stop-color="#f59d91" stop-opacity="0"/></radialGradient><linearGradient id="a" x2=".22" y2="1"><stop stop-color="#f8d3c4"/><stop offset=".64" stop-color="#edcec7"/><stop offset="1" stop-color="#efb6a8"/></linearGradient></defs><g stroke="#120e0e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path fill="url(#a)" d="M-8 156c20-11 35-14 52-12 10 1 15 4 24 2s16-9 20-9c6 0 5 10 11 10 5 0 7-4 12-1 5-2 7 0 11 3 7 5 14 4 20 8 11 7 6 21-3 35-4 7 21 12 52 33H-8Z"/><path fill="#cb8973" d="M139 189q-9 11 40 32l-40 1q-20-4-16-15Z" stroke="none"/><path d="M140 190q-12 20-37 34" stroke-width="2.1" fill="none"/><ellipse cx="81" cy="197" rx="33" ry="25" fill="url(#b)" stroke="none"/><path fill="#784637" d="M49 155c-5-2-14 11-8 35q-1-20 9-31 2-3-1-4" stroke="none"/><g transform="rotate(-90 122.5 58.5)" stroke="none"><defs><clipPath id="c"><path d="M-15 3q11-13 29-8-2 9-5 12-11 3-24-4"/></clipPath></defs><g clip-path="url(#c)"><path fill="#fff9f5" d="M-16-10h32v22h-32z"/><ellipse cx="7" rx="6.8" ry="9" fill="#362023"/><ellipse cx="7" cy="1" rx="5.2" ry="6.7" fill="#a65c35"/><ellipse cx="7.5" cy="-1" rx="3.7" ry="6" fill="#26191b"/><circle cx="5" cy="-2" r="2" fill="#fff"/><circle cx="9" cy="4" r="1" fill="#ffcf96"/></g><path fill="#29191c" d="M-18 6q9-16 33-12Q-5-5-18 6m6-5-5-4 8 2m2-1-4-4 8 2"/><path d="M-8 7q8 3 16 0" fill="none" stroke="#804a42" stroke-width="1.1"/></g><path fill="#db8178" d="m104 150 6-3q7-4 11 2-8 9-17 1" stroke="none"/><path d="M111 146q2 7 0 14" fill="none" stroke-width="1.7"/><path d="M92 152q-3-2-5 2" fill="none" stroke="#854f42" stroke-width="1.45"/><path fill="#fff" d="M78 187q6-3 8 0-3 3-8 0" stroke="none"/><path fill="#583d39" stroke-width="2.3" d="M-6 133q29-8 52 12-13-4-26-1 19 15 12 40-1-19-19-26 20 26 2 57 4-13-3-24 4 20-7 37H-6Z"/><path fill="#966050" d="M-2 141q18-7 36 5-17-6-36 2m3 11q16 14 17 31-7-18-17-17" stroke="none"/><g transform="translate(0 -39)"><path fill="url(#a)" d="M32-5c2 35-33 57-22 97 10 40 49 54 89 37q50-18 126-27V41q-62-10-95-1-15-22-12-46"/><path fill="#c28565" d="M12 93q18 52 87 34 56-20 125-27v-7q-67 5-125 28T12 93" stroke="none"/><ellipse cx="50" cy="84" rx="34" ry="33" fill="url(#b)" stroke="none"/><path fill="#fff" d="M23 76q-2-15 13-25-8 10-8 21-3 7-5 4" stroke="none"/><circle fill="#fff" cx="26" cy="83" r="2" stroke="none"/><ellipse cx="128" cy="83" rx="44" ry="32" fill="url(#b)" stroke="none"/><path fill="#fff" d="M112 68q16-20 52-17-25 3-52 17" stroke="none"/><ellipse fill="#fff" cx="105" cy="74" rx="3" ry="2" stroke="none"/></g><path fill="#fff" stroke-width="4" d="M176 180h20v-31h15l-25-29-25 29h15Z"/></g></svg>';

function faceButtonImage(name: string): string {
	if (name === NAME_OVER) return "data:image/svg+xml," + encodeURIComponent(FACE_ICON_OVER);
	if (name === NAME_UP) return "data:image/svg+xml," + encodeURIComponent(FACE_ICON_UP);
	return "";
}

function pickChat(act: FaceAct): string {
	const lines = act.chatLines.filter(Boolean);
	if (!lines.length) return "";
	return lines[Math.floor(Math.random() * lines.length)];
}

function defaultChat(act: FaceAct): string {
	return (act.chatLines && act.chatLines[0]) || "";
}

function writeLabels(cache: any): void {
	if (!cache || !cache.cache) return;
	FACE_ACTS.forEach(function (act) {
		const chat = defaultChat(act);
		cache.cache["Activity" + act.name] = act.label;
		cache.cache["Label-ChatOther-" + ZONE + "-" + act.name] = act.label;
		cache.cache["Label-ChatSelf-" + ZONE + "-" + act.name] = act.label;
		cache.cache["ChatOther-" + ZONE + "-" + act.name] = chat;
		cache.cache["ChatSelf-" + ZONE + "-" + act.name] = chat;
	});
}

function prepareChat(act: FaceAct): void {
	if (!act || !act.name) return;
	const text = pickChat(act);
	pendingChat = { name: act.name, text: text };
	if (typeof ActivityDictionaryLoad === "function" && text) {
		try {
			const cache = ActivityDictionaryLoad();
			if (cache && cache.cache) {
				cache.cache["ChatOther-" + ZONE + "-" + act.name] = text;
				cache.cache["ChatSelf-" + ZONE + "-" + act.name] = text;
			}
		} catch (e) { /* ignore */ }
	}
}

function consumePending(activityName: string): string {
	if (!pendingChat || pendingChat.name !== activityName) return "";
	const text = pendingChat.text || "";
	pendingChat = null;
	return text;
}

function peerOk(member: number): boolean {
	return !!(Seidr.peerHas && Seidr.peerHas(member));
}

function mapFormOk(hubChar: any, satChar: any): boolean {
	if (typeof Seidr.mapSeatFormOk !== "function") return true;
	if (typeof Seidr.mapIsMapRoom === "function" && !Seidr.mapIsMapRoom()) return true;
	const hubPos = hubChar && hubChar.MapData && hubChar.MapData.Pos
		? { X: hubChar.MapData.Pos.X, Y: hubChar.MapData.Pos.Y }
		: null;
	const satPos = satChar && satChar.MapData && satChar.MapData.Pos
		? { X: satChar.MapData.Pos.X, Y: satChar.MapData.Pos.Y }
		: null;
	return !!Seidr.mapSeatFormOk(hubPos, satPos, "cuddle");
}

function mapFormHides(): boolean {
	return typeof Seidr.mapFormHidesActivity === "function" && !!Seidr.mapFormHidesActivity();
}

function actorHasVagina(C: any): boolean {
	if (!C) return false;
	try {
		if (typeof C.HasVagina === "function") return !!C.HasVagina();
	} catch (e) { /* ignore */ }
	return false;
}

function mouthUsable(C: any): boolean {
	if (!C) return false;
	try {
		if (typeof C.IsMouthBlocked === "function" && C.IsMouthBlocked()) return false;
	} catch (e) { /* ignore */ }
	return true;
}

function canPositionOverFace(acting: any, acted: any): boolean {
	if (!acting || !acted) return false;
	if (typeof acting.MemberNumber !== "number" || typeof acted.MemberNumber !== "number") return false;
	if (acting.MemberNumber === acted.MemberNumber) return false;
	if (!peerOk(acted.MemberNumber)) return false;
	if (!seidrAllowAct(acting, acted)) return false;
	if (!seidrCanPoseTarget(acting, acted)) return false;
	if (seidrInEcho(acting) || seidrInEcho(acted)) return false;
	if (!actorHasVagina(acting) || !mouthUsable(acted)) return false;
	if (!seidrPoseAvailable(acting, "KneelingSpread", { aided: false })) return false;
	if (!seidrPoseAvailable(acted, "Hogtied", { aided: true })) return false;
	if (!seidrPoseAvailable(acted, "Suspension", { aided: true })) return false;
	if (mapFormHides() && !mapFormOk(acted, acting)) return false;
	return SeidrState.canJoin(Seidr.getHubs(), acting.MemberNumber, acted.MemberNumber, "cuddle");
}

function poseListHas(C: any, pose: string): boolean {
	if (!C || !pose) return false;
	try {
		if (Array.isArray(C.ActivePose) && C.ActivePose.indexOf(pose) >= 0) return true;
	} catch (e) { /* ignore */ }
	try {
		if (Array.isArray(C.Pose) && C.Pose.indexOf(pose) >= 0) return true;
	} catch (e2) { /* ignore */ }
	try {
		const mapping = C.ActivePoseMapping;
		if (mapping && typeof mapping === "object") {
			for (const key of Object.keys(mapping)) {
				if (mapping[key] === pose) return true;
			}
		}
	} catch (e3) { /* ignore */ }
	return false;
}

function targetHogtiedSuspended(C: any): boolean {
	return poseListHas(C, "Hogtied") && seidrHasSuspension(C);
}

function canGetUpFromFace(acting: any, acted: any): boolean {
	if (!acting || !acted) return false;
	if (typeof acting.MemberNumber !== "number" || typeof acted.MemberNumber !== "number") return false;
	if (acting.MemberNumber === acted.MemberNumber) return false;
	if (!peerOk(acted.MemberNumber)) return false;
	if (seidrInEcho(acting) || seidrInEcho(acted)) return false;
	if (!targetHogtiedSuspended(acted)) return false;
	const cluster = SeidrState.clusterOf(Seidr.getHubs(), acting.MemberNumber);
	return !!(cluster && cluster.hub === acted.MemberNumber && cluster.cuddle === acting.MemberNumber);
}

function cuddleY(): number {
	try {
		if (typeof Seidr.mapIsMapRoom === "function" && Seidr.mapIsMapRoom()) {
			const map = Seidr.mapDrawOffsets && Seidr.mapDrawOffsets.cuddle;
			if (map && typeof map.y === "number" && isFinite(map.y)) return map.y;
			return -250;
		}
	} catch (e) { /* ignore */ }
	const o = Seidr.drawOffsets && Seidr.drawOffsets.cuddle;
	if (o && typeof o.y === "number" && isFinite(o.y)) return o.y;
	return -50;
}

function publishHubs(before: any, next: any, actor: number, target: number): void {
	Seidr.setHubs(next);
	if (typeof Seidr.publishChanged === "function") {
		try { Seidr.publishChanged(before, next, actor, target); } catch (e) { /* ignore */ }
	}
	if (typeof Seidr.badgeActivityButtons === "function") {
		try { Seidr.badgeActivityButtons(); } catch (e2) { /* ignore */ }
	}
}

function applyJoinCuddle(actorN: number, targetN: number): void {
	const before = Seidr.getHubs();
	const next = SeidrState.applySlot(before, targetN, "cuddle", actorN);
	publishHubs(before, next, actorN, targetN);
}

function applyLeaveCuddle(actorN: number, targetN: number): void {
	const before = Seidr.getHubs();
	const next = SeidrState.removeRelation(before, actorN, targetN);
	publishHubs(before, next, actorN, targetN);
}

function refreshChar(C: any): void {
	try {
		if (typeof CharacterRefresh === "function") CharacterRefresh(C, false);
	} catch (e) { /* ignore */ }
}

function applyOverFace(actor: any, target: any, asActor: boolean): void {
	if (!actor || !target) return;
	if (typeof actor.MemberNumber !== "number" || typeof target.MemberNumber !== "number") return;
	applyJoinCuddle(actor.MemberNumber, target.MemberNumber);
	if (asActor) {
		seidrApplyClubPose(actor, "KneelingSpread");
		seidrApplyClubPose(target, SEIDR_POSE_HOGTIED_SUSPENSION);
		applyTargetMouthEmote(target);
		refreshChar(actor);
		refreshChar(target);
		try {
			if (typeof CharacterLoadCanvas === "function") {
				CharacterLoadCanvas(actor);
				CharacterLoadCanvas(target);
			}
		} catch (eCanvas) { /* ignore */ }
		seidrHeightSetLocal(actor.MemberNumber, null);
		seidrHeightSetLocal(target.MemberNumber, null);
		const scene = seidrFaceScenePercents(actor, target, cuddleY());
		seidrApplyHeightOnOther(target, scene.target, true);
		seidrApplyHeightOnOther(actor, scene.actor, true);
	} else if (typeof Player !== "undefined" && Player && Player.MemberNumber === target.MemberNumber) {
		seidrApplyClubPose(target, SEIDR_POSE_HOGTIED_SUSPENSION);
		applyTargetMouthEmote(target);
	}
}

function mouthExpression(C: any): string | null {
	try {
		if (typeof InventoryGet !== "function") return null;
		const item = InventoryGet(C, "Mouth");
		const expr = item && item.Property && item.Property.Expression;
		return typeof expr === "string" && expr ? expr : null;
	} catch (e) {
		return null;
	}
}

function setMouthExpression(C: any, expression: string | null): void {
	if (!C || typeof CharacterSetFacialExpression !== "function") return;
	try {
		CharacterSetFacialExpression(C, "Mouth", expression, null);
	} catch (e) { /* ignore */ }
}

function applyTargetMouthEmote(target: any): void {
	if (!target || typeof target.MemberNumber !== "number") return;
	if (!Object.prototype.hasOwnProperty.call(faceMouthBefore, target.MemberNumber)) {
		faceMouthBefore[target.MemberNumber] = mouthExpression(target);
	}
	setMouthExpression(target, FACE_MOUTH_EMOTE);
}

function restoreTargetMouth(target: any): void {
	if (!target || typeof target.MemberNumber !== "number") return;
	if (!Object.prototype.hasOwnProperty.call(faceMouthBefore, target.MemberNumber)) return;
	const prev = faceMouthBefore[target.MemberNumber];
	delete faceMouthBefore[target.MemberNumber];
	setMouthExpression(target, prev);
}

function clearTargetSuspension(target: any): void {
	if (!target) return;
	seidrClearSuspension(target);
	seidrSyncPose(target);
	refreshChar(target);
}

function applyGetUp(actor: any, target: any, asActor: boolean): void {
	if (!actor || !target) return;
	if (typeof actor.MemberNumber !== "number" || typeof target.MemberNumber !== "number") return;
	applyLeaveCuddle(actor.MemberNumber, target.MemberNumber);
	if (asActor) {
		clearTargetSuspension(target);
		restoreTargetMouth(target);
		seidrApplyHeightOnOther(actor, null, true);
		seidrApplyHeightOnOther(target, null, true);
	} else if (typeof Player !== "undefined" && Player && Player.MemberNumber === target.MemberNumber) {
		clearTargetSuspension(target);
		restoreTargetMouth(target);
	}
}

function onActivity(source: number, target: number, name: string): void {
	const act = BY_NAME[name];
	if (!act) return;
	if (typeof Player === "undefined" || !Player) return;
	const actor = source === Player.MemberNumber ? Player : null;
	const acted = target === Player.MemberNumber ? Player : null;
	// Actor already applied the scene in ActivityRun.
	if (source === Player.MemberNumber) return;
	const actorChar = actor || (typeof ChatRoomCharacter !== "undefined"
		? (ChatRoomCharacter as any[]).filter(function (c) { return c && c.MemberNumber === source; })[0]
		: null);
	const targetChar = acted || (typeof ChatRoomCharacter !== "undefined"
		? (ChatRoomCharacter as any[]).filter(function (c) { return c && c.MemberNumber === target; })[0]
		: null);
	if (name === NAME_OVER) applyOverFace(actorChar, targetChar, false);
	else if (name === NAME_UP) applyGetUp(actorChar, targetChar, false);
}

declare const ChatRoomCharacter: any;

function installHooks(): void {
	if (hooksInstalled) return;
	hooksInstalled = true;

	Seidr.hookFunction("ActivityCheckPrerequisite", 106, function (args: any[], next: (a: any[]) => any) {
		const name = args[0];
		try {
			if (name === "Seidr_CanPositionOverFace") return canPositionOverFace(args[1], args[2]);
			if (name === "Seidr_CanGetUpFromFace") return canGetUpFromFace(args[1], args[2]);
		} catch (e) {
			return false;
		}
		return next(args);
	});

	Seidr.hookFunction("ActivityRun", 4, function (args: any[], next: (a: any[]) => any) {
		const actor = args[0];
		const acted = args[1];
		const itemActivity = args[3];
		const actName = itemActivity && itemActivity.Activity && itemActivity.Activity.Name;
		const act = typeof actName === "string" ? BY_NAME[actName] : null;
		if (act && actor && typeof actor.IsPlayer === "function" && actor.IsPlayer()) {
			try { prepareChat(act); } catch (ePrep) { /* ignore */ }
		}
		if (act && act.name === NAME_OVER && actor && acted) {
			try {
				if (typeof Seidr.mapIsMapRoom === "function" && Seidr.mapIsMapRoom() && !mapFormOk(acted, actor)) {
					seidrCmdWarn("Position over the face not possible — Map conditions not met");
					return;
				}
			} catch (eMap) { /* ignore */ }
		}
		const result = next(args);
		try {
			if (!act || !actor || !acted) return result;
			if (typeof actor.IsPlayer !== "function" || !actor.IsPlayer()) return result;
			if (act.name === NAME_OVER) applyOverFace(actor, acted, true);
			else if (act.name === NAME_UP) applyGetUp(actor, acted, true);
		} catch (e) {
			console.warn("[Seidr] face position", e);
		}
		return result;
	});
}

Seidr.facePositionActivities = function () {
	return FACE_ACTS.slice();
};
Seidr.facePositionByName = function (name: string) {
	return (name && BY_NAME[name]) || null;
};
Seidr.facePositionWriteLabels = writeLabels;
Seidr.facePositionPrepareChat = prepareChat;
Seidr.facePositionConsumePending = consumePending;
Seidr.facePositionDefaultChat = function (act: FaceAct) {
	return defaultChat(act || FACE_ACTS[0]);
};
Seidr.facePositionButtonImage = faceButtonImage;
Seidr.facePositionOnActivity = onActivity;
Seidr.facePositionCheckPrereq = function (name: string, acting: any, acted: any) {
	if (name === "Seidr_CanPositionOverFace") return canPositionOverFace(acting, acted);
	if (name === "Seidr_CanGetUpFromFace") return canGetUpFromFace(acting, acted);
	return null;
};
Seidr.installFacePosition = function () {
	installHooks();
};
