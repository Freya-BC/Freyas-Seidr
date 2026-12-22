/**
 * Positions Height Tool — 0–100 slider over Club HeightModifier.
 * Session-only; applied after Club CharacterAppearanceSetHeightModifiers.
 * 0 = Club floor, 50 = standing default, 100 = Club max lift.
 */
import { seidrPublishActionText } from "../chat/actionText";
import { seidrPoseChatTemplate } from "../commands/poseChat";
import { seidrFindChar } from "../room";
import { Seidr } from "../seidr";
import { seidrCanPoseTarget } from "./apply";

declare const Player: any;
declare const CharacterLoadCanvas: ((C: any) => void) | undefined;
declare const CharacterAppearanceSetHeightModifiers: ((C: any) => void) | undefined;
declare const CanvasUpperOverflow: number | undefined;
declare const CanvasDrawHeight: number | undefined;

/** unset = Club native; 0..100 = Seidr override */
var seidrHeightByMember: Record<number, number> = {};
var heightHookInstalled = false;

export function seidrHeightClampPercent(n: number): number {
	if (!isFinite(n)) return 0;
	return Math.max(0, Math.min(100, Math.round(n)));
}

/** Club canvas HeightModifier clamp: −CanvasUpperOverflow … CanvasLowerOverflow. */
const HEIGHT_MOD_MIN = -700;
const HEIGHT_MOD_STAND = 0;
const HEIGHT_MOD_MAX = 150;
const HEIGHT_PCT_STAND = 50;

/**
 * 0% floor (−700), 50% standing (0), 100% max lift (+150).
 * Lower half covers kneel / All Fours / Hogtied; upper half is lift above standing.
 */
export function seidrHeightModifierFromPercent(percent: number): number {
	const p = seidrHeightClampPercent(percent);
	if (p <= HEIGHT_PCT_STAND) {
		return Math.round(HEIGHT_MOD_MIN + (HEIGHT_MOD_STAND - HEIGHT_MOD_MIN) * p / HEIGHT_PCT_STAND);
	}
	return Math.round(HEIGHT_MOD_STAND + (HEIGHT_MOD_MAX - HEIGHT_MOD_STAND) * (p - HEIGHT_PCT_STAND) / HEIGHT_PCT_STAND);
}

/** Nearest slider percent whose applied HeightModifier matches `mod`. */
export function seidrHeightPercentFromModifier(mod: number): number {
	if (!isFinite(mod)) return HEIGHT_PCT_STAND;
	let best = HEIGHT_PCT_STAND;
	let bestDist = Infinity;
	for (let p = 0; p <= 100; p++) {
		const dist = Math.abs(seidrHeightModifierFromPercent(p) - mod);
		if (dist < bestDist) {
			best = p;
			bestDist = dist;
			if (dist === 0) break;
		}
	}
	return best;
}

/**
 * Unset-slider rest: reverse Club’s current native HeightModifier onto 0–100.
 * Does not apply a Seidr override.
 */
export function seidrHeightRestPercent(C: any): number {
	const standing = HEIGHT_PCT_STAND;
	if (!C) return standing;
	try {
		if (typeof CharacterAppearanceSetHeightModifiers === "function") {
			CharacterAppearanceSetHeightModifiers(C);
		}
		const mod = C.HeightModifier;
		if (typeof mod === "number" && isFinite(mod)) return seidrHeightPercentFromModifier(mod);
	} catch (e) { /* ignore */ }
	return standing;
}

export function seidrHeightGet(member: number): number | null {
	if (typeof member !== "number") return null;
	if (!Object.prototype.hasOwnProperty.call(seidrHeightByMember, member)) return null;
	const v = seidrHeightByMember[member];
	return typeof v === "number" ? v : null;
}

export function seidrHeightClearAll(): void {
	seidrHeightByMember = {};
}

export function seidrHeightClearMember(member: number): void {
	if (typeof member !== "number") return;
	delete seidrHeightByMember[member];
}

export function seidrHeightOwnPercent(): number | null {
	if (typeof Player === "undefined" || !Player || typeof Player.MemberNumber !== "number") return null;
	return seidrHeightGet(Player.MemberNumber);
}

/** Wire value for hello: 0..100 active, -1 unset. */
export function seidrHeightOwnWire(): number {
	const pct = seidrHeightOwnPercent();
	return pct == null ? -1 : pct;
}

function seidrHeightRefreshCharacter(C: any): void {
	if (!C) return;
	try {
		if (typeof CharacterLoadCanvas === "function") CharacterLoadCanvas(C);
	} catch (e) { /* ignore */ }
}

/** Store and refresh locally. Does not Hidden-send. */
export function seidrHeightSetLocal(member: number, percent: number | null): void {
	if (typeof member !== "number") return;
	if (percent == null) {
		delete seidrHeightByMember[member];
	} else {
		seidrHeightByMember[member] = seidrHeightClampPercent(percent);
	}
	const C = seidrFindChar(member);
	if (C) seidrHeightRefreshCharacter(C);
}

/** Apply inbound hello `h` / clear (-1). */
export function seidrHeightApplyWire(member: number, wire: unknown): void {
	if (typeof member !== "number") return;
	if (wire === null || wire === undefined) return;
	if (typeof wire !== "number" || !isFinite(wire)) return;
	if (wire < 0) {
		seidrHeightSetLocal(member, null);
		return;
	}
	if (wire > 100) return;
	seidrHeightSetLocal(member, wire);
}

function seidrIsSelfTarget(target: any): boolean {
	return target === Player
		|| (typeof target?.MemberNumber === "number"
			&& typeof Player !== "undefined"
			&& Player
			&& target.MemberNumber === Player.MemberNumber);
}

function seidrHeightTargetBlocked(target: any, self: boolean): boolean {
	if (!target) return true;
	if (self) return false;
	try {
		if (typeof target.IsNpc === "function" && target.IsNpc()) return true;
	} catch (eNpc) { /* ignore */ }
	if (typeof target.MemberNumber !== "number") return true;
	if (!seidrCanPoseTarget(Player, target)) return true;
	return false;
}

/**
 * Commit height on self or another player.
 * Live drag should call seidrHeightSetLocal only; this publishes + announces.
 */
export function seidrApplyHeightOnOther(target: any, percent: number | null, silent?: boolean): boolean {
	if (!target || typeof target.MemberNumber !== "number") return false;
	const self = seidrIsSelfTarget(target);
	if (seidrHeightTargetBlocked(target, self)) return false;

	const prev = seidrHeightGet(target.MemberNumber);
	const next = percent == null ? null : seidrHeightClampPercent(percent);
	seidrHeightSetLocal(target.MemberNumber, next);

	if (self) {
		if (typeof Seidr.publishHeightHello === "function") {
			try { Seidr.publishHeightHello(); } catch (ePub) { /* ignore */ }
		}
	} else if (typeof Seidr.requestHeightOn === "function") {
		try { Seidr.requestHeightOn(target.MemberNumber, next); } catch (eReq) { /* ignore */ }
	}

	if (silent) return true;
	let kind = "HeightSet";
	if (next == null) kind = "HeightReset";
	else if (prev == null || next > prev) kind = "HeightRaise";
	else if (next < prev) kind = "HeightLower";
	else kind = "HeightSet";
	seidrPublishActionText(seidrPoseChatTemplate(kind, self ? "self" : "other"), Player, target);
	return true;
}

/** Club chat-room canvas: 1000 body + upper overflow crop. Dest height stays 1000. */
const FACE_CANVAS_H = 1000;
const FACE_UPPER_OVERFLOW = 700;
/** Fallbacks when the live canvas cannot be measured. Body Y 0 = top of the 1000px figure. */
export const SEIDR_FACE_HEAD_Y = 18;
export const SEIDR_FACE_MOUTH_Y = 106;
export const SEIDR_FACE_PUSSY_Y = 524;
/** Mouth sits this far below the hogtied head top on the uninverted canvas. */
const FACE_MOUTH_FROM_HEAD = 88;

function faceHeightRatio(C: any): number {
	const r = C && typeof C.HeightRatio === "number" && isFinite(C.HeightRatio) ? C.HeightRatio : 1;
	return r > 0 ? r : 1;
}

function faceHeightProportion(C: any): number {
	const p = C && typeof C.HeightRatioProportion === "number" && isFinite(C.HeightRatioProportion)
		? C.HeightRatioProportion
		: 1;
	return Math.max(0, Math.min(1, p));
}

function faceNativeModifier(C: any, fallback: number): number {
	try {
		if (typeof CharacterAppearanceSetHeightModifiers === "function") {
			CharacterAppearanceSetHeightModifiers(C);
		}
	} catch (e) { /* ignore */ }
	if (C && typeof C.HeightModifier === "number" && isFinite(C.HeightModifier)) return C.HeightModifier;
	return fallback;
}

function faceYOffset(C: any, heightModifier: number): number {
	const ratio = faceHeightRatio(C);
	return 1000 * (1 - ratio) * faceHeightProportion(C) - heightModifier * ratio;
}

function faceOverflow(): number {
	return typeof CanvasUpperOverflow === "number" && isFinite(CanvasUpperOverflow)
		? CanvasUpperOverflow
		: FACE_UPPER_OVERFLOW;
}

function faceCanvasScaleY(canvas: any): number {
	const h = canvas && typeof canvas.height === "number" ? canvas.height : 0;
	const drawH = typeof CanvasDrawHeight === "number" && CanvasDrawHeight > 0 ? CanvasDrawHeight : 1850;
	if (h > 0 && drawH > 0) return h / drawH;
	return 1;
}

function faceEnsureCanvas(C: any): void {
	try {
		if (C && typeof CharacterLoadCanvas === "function") CharacterLoadCanvas(C);
	} catch (e) { /* ignore */ }
}

/**
 * Uninverted body-canvas Y of opaque pixels. Null when the canvas cannot be read.
 */
export function seidrFaceCanvasBounds(C: any): { top: number; bottom: number; pussy: number | null } | null {
	faceEnsureCanvas(C);
	const canvas = C && C.Canvas;
	if (!canvas || typeof canvas.getContext !== "function") return null;
	let ctx: any;
	try { ctx = canvas.getContext("2d"); } catch (e) { return null; }
	if (!ctx || typeof ctx.getImageData !== "function") return null;
	const w = canvas.width;
	const h = canvas.height;
	if (!(w > 0 && h > 0)) return null;
	let data: Uint8ClampedArray;
	try { data = ctx.getImageData(0, 0, w, h).data; } catch (eImg) { return null; }
	const scale = faceCanvasScaleY(canvas);
	const over = faceOverflow() * scale;
	let top: number | null = null;
	let bot: number | null = null;
	const cx = Math.round(w / 2);
	let gap: number | null = null;
	for (let y = 0; y < h; y++) {
		let hit = false;
		let left = 0;
		let right = 0;
		const mid = data[(y * w + cx) * 4 + 3];
		for (let x = 0; x < w; x += 2) {
			if (data[(y * w + x) * 4 + 3] > 40) {
				hit = true;
				if (x < cx - 8) left++;
				if (x > cx + 8) right++;
			}
		}
		if (hit) {
			if (top == null) top = y;
			bot = y;
		}
		if (gap == null && top != null && y > top + 80 * scale && left > 3 && right > 3 && mid < 40) {
			gap = y;
		}
	}
	if (top == null || bot == null) return null;
	return {
		top: (top - over) / scale,
		bottom: (bot - over) / scale,
		pussy: gap == null ? null : (gap - over) / scale,
	};
}

export type SeidrFaceMarks = { head: number; mouth: number; pussy: number };

export function seidrFaceMarks(actor: any, target: any): SeidrFaceMarks {
	const actorBounds = seidrFaceCanvasBounds(actor);
	const targetBounds = seidrFaceCanvasBounds(target);
	const head = targetBounds ? targetBounds.top : SEIDR_FACE_HEAD_Y;
	const mouth = targetBounds ? head + FACE_MOUTH_FROM_HEAD : SEIDR_FACE_MOUTH_Y;
	const pussy = actorBounds && actorBounds.pussy != null ? actorBounds.pussy : SEIDR_FACE_PUSSY_Y;
	return { head: head, mouth: mouth, pussy: pussy };
}

/**
 * Dest Y of a body landmark inside the 1000px chat-room crop.
 * Club maps the cropped source onto dest height 1000, so HeightRatio scales Y.
 */
function faceDestLocal(canvasY: number, C: any, heightModifier: number): number {
	const ratio = faceHeightRatio(C);
	return canvasY * ratio + faceYOffset(C, heightModifier);
}

function faceModifierFromYOffset(C: any, yOff: number): number {
	const ratio = faceHeightRatio(C);
	return (1000 * (1 - ratio) * faceHeightProportion(C) - yOff) / ratio;
}

function faceClampModifier(mod: number): number {
	if (!isFinite(mod)) return HEIGHT_MOD_STAND;
	return Math.max(HEIGHT_MOD_MIN, Math.min(HEIGHT_MOD_MAX, mod));
}

/**
 * Screen Y of a canvas landmark in a chat-room DrawCharacter.
 * `drawY` is the seat / cuddle offset; invert flips the cropped sprite.
 */
export function seidrFaceLandmarkScreenY(
	drawY: number,
	canvasY: number,
	C: any,
	heightModifier: number,
	inverted: boolean
): number {
	let local = faceDestLocal(canvasY, C, heightModifier);
	if (inverted) local = FACE_CANVAS_H - local;
	return drawY + local;
}

function faceAppliedModifier(C: any, fallback: number): number {
	if (C && typeof C.MemberNumber === "number") {
		const pct = seidrHeightGet(C.MemberNumber);
		if (pct != null) return seidrHeightModifierFromPercent(pct);
	}
	return faceNativeModifier(C, fallback);
}

/**
 * Target slider percent that drops the inverted Hogtied head to the seat floor.
 * Invert puts the uninverted head at the bottom of the 1000px crop.
 */
export function seidrFaceGroundPercent(target: any, cuddleY: number, headY?: number): number {
	const head = typeof headY === "number" && isFinite(headY) ? headY : SEIDR_FACE_HEAD_Y;
	const ratio = faceHeightRatio(target);
	const hubY = typeof cuddleY === "number" && isFinite(cuddleY) ? cuddleY : -50;
	// Seat floor is the bottom of this character's 1000px crop.
	const floorDest = (hubY + FACE_CANVAS_H) - hubY;
	// Invert puts the head on that floor when uninverted head dest is 0.
	const yOff = FACE_CANVAS_H - floorDest - head * ratio;
	const mod = faceClampModifier(faceModifierFromYOffset(target, yOff));
	return seidrHeightPercentFromModifier(mod);
}

/**
 * Actor slider percent so kneeling-spread pussy meets the inverted Hogtied mouth.
 * `cuddleY` is the hub draw offset (negative raises the target).
 * Uses the target’s applied height so a grounded Hogtied mouth is the meeting point.
 */
export function seidrFaceAlignPercent(actor: any, target: any, cuddleY: number, marks?: SeidrFaceMarks): number {
	const actorMod = faceNativeModifier(actor, -250);
	const targetMod = faceAppliedModifier(target, -575);
	const hubY = typeof cuddleY === "number" && isFinite(cuddleY) ? cuddleY : -50;
	const use = marks || seidrFaceMarks(actor, target);
	const mouthY = seidrFaceLandmarkScreenY(hubY, use.mouth, target, targetMod, true);
	const chinY = seidrFaceLandmarkScreenY(hubY, use.head, target, targetMod, true);
	// Keep the inverted face framed between the knees: crotch sits one face-height above the mouth.
	const faceH = Math.max(0, chinY - mouthY);
	// One extra dest step keeps the approved sit: crotch just above the inverted forehead.
	const meetY = mouthY - faceH - faceHeightRatio(actor) * 14;
	let best = seidrHeightPercentFromModifier(actorMod);
	let bestDist = Infinity;
	for (let p = 0; p <= 100; p++) {
		const pussyY = seidrFaceLandmarkScreenY(0, use.pussy, actor, seidrHeightModifierFromPercent(p), false);
		const dist = Math.abs(pussyY - meetY);
		if (dist < bestDist) {
			best = p;
			bestDist = dist;
		}
	}
	return best;
}

/** Ground the inverted Hogtied target, then kneel the actor onto that mouth. */
export function seidrFaceScenePercents(actor: any, target: any, cuddleY: number): { target: number; actor: number } {
	const marks = seidrFaceMarks(actor, target);
	const targetPct = seidrFaceGroundPercent(target, cuddleY, marks.head);
	if (target && typeof target.MemberNumber === "number") {
		seidrHeightSetLocal(target.MemberNumber, targetPct);
	}
	const actorPct = seidrFaceAlignPercent(actor, target, cuddleY, marks);
	return { target: targetPct, actor: actorPct };
}

/** Accept setH from another player onto the local player. */
export function seidrHeightAcceptSetFrom(senderMember: number, wire: unknown): boolean {
	if (typeof Player === "undefined" || !Player || typeof Player.MemberNumber !== "number") return false;
	if (typeof senderMember !== "number") return false;
	const sender = seidrFindChar(senderMember);
	if (!sender) return false;
	if (!seidrCanPoseTarget(sender, Player)) return false;

	let next: number | null = null;
	if (typeof wire === "number" && isFinite(wire)) {
		if (wire < 0) next = null;
		else if (wire > 100) return false;
		else next = seidrHeightClampPercent(wire);
	} else {
		return false;
	}

	seidrHeightSetLocal(Player.MemberNumber, next);
	if (typeof Seidr.publishHeightHello === "function") {
		try { Seidr.publishHeightHello(); } catch (ePub) { /* ignore */ }
	}
	return true;
}

export function seidrInstallHeight(): void {
	if (heightHookInstalled) return;
	heightHookInstalled = true;
	Seidr.hookFunction("CharacterAppearanceSetHeightModifiers", 10, function (args: any[], next: (a: any[]) => unknown) {
		const ret = next(args);
		try {
			const C = args && args[0];
			if (!C || typeof C.MemberNumber !== "number") return ret;
			const pct = seidrHeightGet(C.MemberNumber);
			if (pct == null) return ret;
			C.HeightModifier = seidrHeightModifierFromPercent(pct);
		} catch (e) { /* ignore */ }
		return ret;
	});
}

Seidr.heightGet = seidrHeightGet;
Seidr.heightSetLocal = seidrHeightSetLocal;
Seidr.heightClearAll = seidrHeightClearAll;
Seidr.heightClearMember = seidrHeightClearMember;
Seidr.heightOwnWire = seidrHeightOwnWire;
Seidr.heightRestPercent = seidrHeightRestPercent;
Seidr.applyHeightOnOther = seidrApplyHeightOnOther;
Seidr.faceAlignPercent = seidrFaceAlignPercent;
Seidr.faceLandmarkScreenY = seidrFaceLandmarkScreenY;
Seidr.faceGroundPercent = seidrFaceGroundPercent;
Seidr.faceScenePercents = seidrFaceScenePercents;
Seidr.faceMarks = seidrFaceMarks;
