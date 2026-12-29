/** Dialog pose button + Seidr-styled pose grid (self and other players). */
import { SEIDR_ACTION_POSES, SEIDR_POSE_SUSPEND, seidrPoseAvailable } from "../actions/model";
import { Seidr } from "../seidr";
import { seidrApplyPoseOnOther, seidrCanPoseTarget, seidrCanToggleSuspend, seidrHasSuspension } from "./apply";
import {
	seidrApplyHeightOnOther,
	seidrHeightGet,
	seidrHeightRestPercent,
	seidrHeightSetLocal,
} from "./height";
import {
	seidrGetDontRotateScreen,
	seidrSetDontRotateScreen,
	seidrToggleDontRotateScreen,
} from "./invertRoom";
import { seidrInjectPoseStyles } from "./styles";

declare const Player: any;
declare const CurrentCharacter: any;
declare const DialogMenuMode: string | undefined;
declare const DialogMenuButton: string[] | undefined;
declare const DialogSelfMenuSelected: string | null | undefined;
declare const DrawButton: ((
	Left: number,
	Top: number,
	Width: number,
	Height: number,
	Label: string,
	Color: string,
	Image?: string | null,
	HoveringText?: string | null,
	Disabled?: boolean,
) => void) | undefined;
declare const MouseIn: ((Left: number, Top: number, Width: number, Height: number) => boolean) | undefined;
declare const MainCanvas: CanvasRenderingContext2D & { canvas?: HTMLCanvasElement } | undefined;
declare const ElementButton: {
	Create: (
		id: string | null,
		onClick: () => void,
		options?: Record<string, unknown>,
		htmlOptions?: Record<string, unknown>,
	) => HTMLButtonElement;
} | undefined;

const BTN_ID = "seidr-pose-btn";
const INVERT_BTN_ID = "seidr-pose-invert-btn";
const DIALOG_MENUBAR_ID = "dialog-dialog-menubar";
const SELF_MENUBAR_IDS: Record<string, string> = {
	Expression: "dialog-expression-menubar",
	Pose: "dialog-pose-menubar",
	SavedExpressions: "dialog-expression-preset-menubar",
	OwnerRules: "dialog-owner-rules-menubar",
};
const PANEL_ID = "seidr-pose-panel";
const GRID_ID = "seidr-pose-grid";

/** Upright screen icon for Club Pose menubar Don't-rotate toggle. */
const INVERT_BTN_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' +
	'<rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="black" stroke-width="1.8"/>' +
	'<path d="M9 8h6M9 12h6M9 16h4" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round"/>' +
	"</svg>";
const INVERT_BTN_ICON_URL = "data:image/svg+xml," + encodeURIComponent(INVERT_BTN_SVG);

/** Club pose icons; Hogtied has none in Icons/Poses. */
const CLUB_POSE_ICON: Record<string, string> = {
	BaseUpper: "Icons/Poses/BaseUpper.png",
	Yoked: "Icons/Poses/Yoked.png",
	OverTheHead: "Icons/Poses/OverTheHead.png",
	BackBoxTie: "Icons/Poses/BackBoxTie.png",
	BackElbowTouch: "Icons/Poses/BackElbowTouch.png",
	BackCuffs: "Icons/Poses/BackCuffs.png",
	BaseLower: "Icons/Poses/BaseLower.png",
	LegsClosed: "Icons/Poses/LegsClosed.png",
	Kneel: "Icons/Poses/Kneel.png",
	KneelingSpread: "Icons/Poses/KneelingSpread.png",
	AllFours: "Icons/Poses/AllFours.png",
};

/** Icons for hidden/combo poses Club has no Icons/Poses file for. */
const SEIDR_POSE_ICON: Record<string, string> = {
	Spread: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%221440%22%20height%3D%221440%22%20viewBox%3D%220%200%2090%2090%22%20fill%3D%22black%22%20stroke%3D%22white%22%20stroke-width%3D%221.25%22%20stroke-linejoin%3D%22round%22%20stroke-linecap%3D%22round%22%3E%3Cpath%20d%3D%22M30%203%20C26%209%2025%2014%2024%2020%20C22%2028%2020%2034%2018%2039%20Q17%2042%2017%2045%20C12%2051%209%2059%209%2065%20L6%2076%20Q1%2080%202%2084%20Q3%2086%2012%2086%20Q15%2086%2015%2083%20L15%2079%20C16%2073%2024%2063%2025%2054%20L27%2048%20C32%2042%2040%2029%2044%2017%20H46%20C50%2029%2058%2042%2063%2048%20L65%2054%20C66%2063%2074%2073%2075%2079%20L75%2083%20Q75%2086%2078%2086%20Q87%2086%2088%2084%20Q89%2080%2084%2076%20L81%2065%20C81%2059%2078%2051%2073%2045%20Q73%2042%2072%2039%20C70%2034%2068%2028%2066%2020%20C65%2014%2064%209%2060%203%20Z%22%2F%3E%3C%2Fsvg%3E",
	Suspension: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%221440%22%20height%3D%221440%22%20viewBox%3D%220%200%2090%2090%22%20fill%3D%22black%22%20stroke%3D%22white%22%20stroke-width%3D%221.25%22%20stroke-linejoin%3D%22round%22%20stroke-linecap%3D%22round%22%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%223%22%20d%3D%22M45%202V11M45%2011L23%2042M45%2011L67%2042%22%2F%3E%3Ccircle%20cx%3D%2245%22%20cy%3D%229%22%20r%3D%224%22%20fill%3D%22white%22%20stroke%3D%22black%22%20stroke-width%3D%222.5%22%2F%3E%3Cpath%20d%3D%22M38%2061%20Q30%2061%2027%2068%20L18%2079%20Q12%2081%2013%2085%20Q16%2089%2022%2084%20L35%2073%20L41%2069%20Z%22%2F%3E%3Cpath%20transform%3D%22translate%2890%200%29%20scale%28-1%201%29%22%20d%3D%22M38%2061%20Q30%2061%2027%2068%20L18%2079%20Q12%2081%2013%2085%20Q16%2089%2022%2084%20L35%2073%20L41%2069%20Z%22%2F%3E%3Cpath%20d%3D%22M42%2072%20L41%2067%20Q31%2066%2034%2057%20Q37%2051%2032%2045%20Q29%2040%2034%2029%20L36%2018%20Q32%2013%2036%2011%20Q42%2010%2043%2016%20L44%2031%20H46%20L47%2016%20Q48%2010%2054%2011%20Q58%2013%2054%2018%20L56%2029%20Q61%2040%2058%2045%20Q53%2051%2056%2057%20Q59%2066%2049%2067%20L48%2072%20Z%22%2F%3E%3Crect%20x%3D%2221%22%20y%3D%2239%22%20width%3D%2248%22%20height%3D%226%22%20rx%3D%222%22%2F%3E%3Ccircle%20cx%3D%2245%22%20cy%3D%2278%22%20r%3D%229%22%2F%3E%3C%2Fsvg%3E",
};

/** Hogtied tile — light fill for dark Seidr tiles. */
const BELLY_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024" aria-hidden="true">' +
	'<path fill="#f0e6d4" d="M1260.5 265.1c-6.6 1.5-21.5 9.5-30.5 16.3-4.7 3.5-14.3 11.4-21.4 17.6-7.1 6.1-21.8 18.3-32.7 27.1-10.8 8.7-20.9 17.3-22.4 19-7.8 9.3-9.9 20.3-5.7 29 1.2 2.4 5.4 8.4 9.3 13.3 18.6 23.5 20 33.4 17.9 125.8-1.4 64.2-.8 90.5 2.9 112.9l1.7 10.7 7.6 8.3c4.2 4.6 7.5 8.5 7.4 8.6-.2.2-5.1-2-11-4.8-26.8-12.6-70.8-28.4-100.1-35.9-8.8-2.3-17.7-4.6-19.8-5.1-3.3-.9-4.1-1.8-7.2-8-11.2-22.1-26.3-40.6-44.5-54.2-43.5-32.7-105.4-37.7-157.5-12.8-18.5 8.9-31.2 17.6-64 43.7-38.3 30.5-54.8 40.8-73 45.4-12.8 3.3-30.4 4.5-44.2 3.1-32.9-3.3-61.3-13.5-113.4-40.7-51.5-26.8-71.9-36.2-97.4-44.8-32.9-11.1-63.3-15.5-79.5-11.6-15.6 3.7-26.8 14.2-31.9 30-1.1 3.6-4.3 17.5-7.1 31-4.9 24-10.8 48.2-20.6 84.6l-4.8 18.1-38.6.6c-57.5.9-99.6 5-125 12.3-23.9 6.9-36.3 24.6-28.6 40.9 2.9 6.1 6.5 9.7 13.1 12.7l5 2.3h221l4.1-2.2c7.1-3.8 11.5-10 18.9-26.5 11.3-25.4 30.8-70.6 35.9-83.1 2.7-6.4 5.2-11.7 5.6-11.7 1.7 0 5 5.3 5 7.9 0 5-15.3 46.5-30.1 81.8-3.5 8.4-4 10.4-3 11.7 1.9 2.3 18.8 10.3 25.6 12.2 3.9 1.1 11.6 1.8 22 2.1 19.6.6 28.2-.9 49-8.7 23.6-8.8 15.1-8.2 129-8.4 106.5-.2 105.6-.2 164.6-5.6 58.4-5.4 69.9-4.5 152.9 11.9 53.2 10.5 69.8 13.2 105 17.5 84.3 10.3 193.9 7.7 235-5.6 27.4-8.8 41.1-27.5 38-52.1-2.3-18.8-6.3-31.7-25.7-83.7-22.8-61-24.7-66.2-33.8-92.6-28-81.3-35.9-120.1-29.6-146.4 5.4-22.8 19.5-48.6 40.5-74.5 11.6-14.2 13.6-17.8 13.6-24.3 0-12.2-11.9-18.7-27.5-15.1"/>' +
	'<path fill="#f0e6d4" d="M288 289.7c-13.3 1.4-33.7 8-49 15.9-42.7 22.2-72.4 61.2-77 101.2-1.8 16.3 1.7 37.8 8.9 53.6 2.7 5.9 3.1 6.3 6.9 6.9 2.2.4 5 1.5 6.3 2.6 2.3 1.8 2.4 2.5 2.3 13.3 0 13.1-1.5 19.2-9.9 41.9-7.1 19.1-7.8 22.4-7.3 31.9.7 12 5.1 20.2 17.3 32.2 10.6 10.3 12.5 13.5 12.5 20.2 0 6.9-2.4 11.4-9.2 17.9-5.6 5.2-6 5.9-4.6 7.3.8.8 4.6 2 8.4 2.6 13.5 2.1 29.7-3.3 43.8-14.7 3.8-3 7.2-5.5 7.6-5.5 2 0 8.8 7.4 9.9 10.8 2.7 8.1-.2 19.6-6.6 26.4-1.6 1.7-2.3 3.3-1.9 4.4.5 1.4 1.9 1.6 10.4 1.2 17.6-.8 35.7-9.3 52.1-24.4l7.7-7.2 3.2-14.8c1.7-8.2 4.6-22.6 6.3-31.9 6.2-34.2 9.8-43.6 21-54.8 11.8-11.8 26.2-17.1 46.4-17 23.5.1 49.1 6.6 89.9 22.8l11.9 4.7 6.5-3.4c8.4-4.2 17.4-12.9 20.7-19.9 4.4-9.6 3.5-10.8-6.5-8.3-10.3 2.5-20.8 1.6-29.3-2.4-3.7-1.7-6.7-3.5-6.7-3.9s3.1-2.1 6.8-3.8c8.9-4 20.1-14.9 22.5-22 2.2-6.4 2.1-10.7-.3-13.8-1.9-2.4-2.5-2.5-14.2-2.9-10.4-.3-13.3-.8-18.6-3-23.8-9.9-37.1-26.4-57.2-71.3-14.9-33.2-22.9-47.3-34.2-59.9-15.2-17.1-36.9-28.5-60.8-32.1-8.6-1.4-27-1.7-36-.8m1092.5 10.7c-13.6 3.1-23.3 8.3-46.3 24.4-16.4 11.5-25.9 17.4-40.7 25.2-34.1 18-40.9 29.5-31.3 52.4 6.2 14.7 7.8 21.1 7.8 31 0 10.4-2.6 26.7-7 43.2l-3 11.2 6.4 17.8c12.6 35 35.6 94.7 36.3 94 .6-.6 4.6-27.3 8.8-58.1 5.6-41.1 11.4-78.8 14.4-94 7.2-35.5 20.6-57.3 58.1-94.6 20.8-20.7 26-26.9 27.4-33.2.8-3.5-.8-9.7-3.4-13-4.7-5.9-16.8-8.7-27.5-6.3"/>' +
	"</svg>";

/** Silhouette used by the canvas Positions DrawButton. Square size keeps Firefox from defaulting to 300×150. */
const POSE_BTN_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="102" height="102" viewBox="0 0 89 102">' +
	'<path fill="black" d="M23 13Q18 17 16 25L13 55Q11 66 17 70Q20 73 25 71L26 74Q25 81 21 89L69 89Q65 81 63 74L64 71Q70 73 74 68Q79 63 77 55L74 25Q71 15 64 12Q57 8 51 9L50 6L38 6L37 9Q29 9 23 13Z"/>' +
	'<path d="M25.7 25.6C21 32 18.4 39 18.4 43C18.4 49 22 53 26.2 55C32 59 38.6 59 43.4 54.7Q45.3 52.5 45.9 50.2" fill="none" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' +
	'<path d="M25.7 25.6C21 32 18.4 39 18.4 43C18.4 49 22 53 26.2 55C32 59 38.6 59 43.4 54.7Q45.3 52.5 45.9 50.2" transform="translate(89 0) scale(-1 1)" fill="none" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' +
	'<path d="M25.4 57.5C25.9 63.4 27.1 67.3 26.9 70.5C26.6 76.4 22.6 83.8 19.4 89.6" fill="none" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' +
	'<path d="M25.4 57.5C25.9 63.4 27.1 67.3 26.9 70.5C26.6 76.4 22.6 83.8 19.4 89.6" transform="translate(89 0) scale(-1 1)" fill="none" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' +
	"</svg>";

const POSE_BTN_ICON_URL = "data:image/svg+xml," + encodeURIComponent(POSE_BTN_SVG);

let panel: HTMLElement | null = null;
let escBound = false;
/** Preloaded silhouette — Club ImageCache mishandles data: URLs in DrawButton. */
let poseBtnImg: HTMLImageElement | null = null;
/** Bitmap copy so Firefox does not draw the SVG straight onto Club’s canvas. */
let poseBtnRaster: HTMLCanvasElement | null = null;
/** Last Club-space button rect — used to anchor the HTML panel from canvas mode. */
let lastBtnRect: { x: number; y: number; w: number; h: number } | null = null;
let lastTargetMember: number | null = null;

function ensurePoseBtnImg(): HTMLImageElement {
	if (!poseBtnImg) {
		poseBtnImg = new Image();
		poseBtnImg.src = POSE_BTN_ICON_URL;
	}
	return poseBtnImg;
}

function ensurePoseBtnRaster(): HTMLCanvasElement | null {
	const img = ensurePoseBtnImg();
	if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;
	if (poseBtnRaster) return poseBtnRaster;
	const side = 128;
	const canvas = document.createElement("canvas");
	canvas.width = side;
	canvas.height = side;
	const ctx = canvas.getContext("2d");
	if (!ctx) return null;
	ctx.drawImage(img, 0, 0, side, side);
	poseBtnRaster = canvas;
	return canvas;
}

function isDialogIntroMode(): boolean {
	return (typeof DialogMenuMode !== "undefined" ? DialogMenuMode : "") === "dialog";
}

function selfMenuSelected(): string {
	return typeof DialogSelfMenuSelected === "string" && DialogSelfMenuSelected
		? DialogSelfMenuSelected
		: "Expression";
}

/** Self Positions launcher lives only on Club’s default facial-expression screen. */
function selfExpressionIntro(): boolean {
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	return isSelfDialogTarget(C) && isDialogIntroMode() && selfMenuSelected() === "Expression";
}

function isSelfDialogTarget(C: any): boolean {
	if (!C || typeof Player === "undefined" || !Player) return false;
	try {
		if (C.IsPlayer && C.IsPlayer()) return true;
	} catch (e) { /* ignore */ }
	if (C === Player) return true;
	return typeof C.MemberNumber === "number" && C.MemberNumber === Player.MemberNumber;
}

/** Local player or another online player — skip Club NPCs (IsNpc). */
function isPoseDialogTarget(C: any): boolean {
	if (!C || typeof Player === "undefined" || !Player) return false;
	if (isSelfDialogTarget(C)) return true;
	try {
		if (typeof C.IsNpc === "function" && C.IsNpc()) return false;
	} catch (e2) { /* ignore */ }
	if (typeof C.MemberNumber !== "number") return false;
	if (C.MemberNumber === Player.MemberNumber) return false;
	return true;
}

/** Self can always open Positions; others need Club AllowItem + ActivityAllowed. */
function poseTargetAllowed(C: any): boolean {
	if (!C) return false;
	if (isSelfDialogTarget(C)) return true;
	return seidrCanPoseTarget(Player, C);
}

/**
 * Club keeps CurrentScreen as ChatRoom while CurrentCharacter is set;
 * Drawing.js calls DialogDraw() instead of the room Run/Draw. Do not require
 * CurrentScreen === "Dialog".
 *
 * Modes: initial character view (`dialog`, Exit only) + items/activities grids.
 * Other-player Positions is hidden unless Club consent passes.
 */
function dialogPoseContextOk(): boolean {
	const mode = typeof DialogMenuMode !== "undefined" ? DialogMenuMode : "";
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	if (!isPoseDialogTarget(C)) return false;
	if (isSelfDialogTarget(C)) return selfExpressionIntro();
	if (!poseTargetAllowed(C)) return false;
	if (mode === "dialog") return true;
	if (mode !== "items" && mode !== "activities") return false;
	if (!C.FocusGroup) return false;
	return true;
}

function poseButtonRect(): { x: number; y: number; w: number; h: number } | null {
	if (!dialogPoseContextOk()) return null;
	const len = Array.isArray(DialogMenuButton) ? DialogMenuButton.length : 1;
	return { x: 1885 - len * 110, y: 15, w: 90, h: 90 };
}

/** Club 2000×1000 space → viewport pixels for panel anchoring. */
function clubRectToClient(r: { x: number; y: number; w: number; h: number }): {
	left: number;
	top: number;
	right: number;
	bottom: number;
} | null {
	try {
		const canvas = MainCanvas && MainCanvas.canvas;
		if (!canvas || canvas.clientWidth <= 0 || canvas.clientHeight <= 0) return null;
		const sx = canvas.clientWidth / 2000;
		const sy = canvas.clientHeight / 1000;
		const left = canvas.offsetLeft + r.x * sx;
		const top = canvas.offsetTop + r.y * sy;
		return {
			left,
			top,
			right: left + r.w * sx,
			bottom: top + r.h * sy,
		};
	} catch (e) {
		return null;
	}
}

function poseIconHtml(poseId: string): string {
	const key = poseId === SEIDR_POSE_SUSPEND ? "Suspension" : poseId;
	const src = CLUB_POSE_ICON[key] || SEIDR_POSE_ICON[key];
	if (src) return '<img src="' + src + '" alt="" />';
	return BELLY_SVG;
}

function seidrPickerPoses(): { id: string; label: string }[] {
	const out: { id: string; label: string }[] = [];
	for (let i = 0; i < SEIDR_ACTION_POSES.length; i++) {
		const p = SEIDR_ACTION_POSES[i];
		if (p.id === "Suspension") continue;
		out.push(p);
	}
	out.push({ id: SEIDR_POSE_SUSPEND, label: "Suspend" });
	return out;
}

function ensureDom(): void {
	seidrInjectPoseStyles();
	if (!panel || !document.body.contains(panel)) {
		panel = document.createElement("div");
		panel.id = PANEL_ID;
		panel.setAttribute("hidden", "");
		panel.innerHTML = [
			'<div class="seidr-pose-header">',
			'  <div class="seidr-pose-header-title">Pose</div>',
			'  <button type="button" class="seidr-pose-icon-btn" data-seidr-pose="settings" title="Seidr Settings" aria-label="Seidr Settings">',
			'    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">',
			'      <path fill="currentColor" d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.2 7.2 0 0 0-1.63-.94l-.36-2.54A.48.48 0 0 0 14 2h-4a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.49.49 0 0 0-.59.22L2.63 8.47a.49.49 0 0 0 .12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.75 14.5a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.3.59.22l2.39-.96c.5.39 1.04.71 1.63.94l.36 2.54c.05.24.24.41.48.41h4c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>',
			"    </svg>",
			"  </button>",
			'  <button type="button" class="seidr-pose-icon-btn" data-seidr-pose="close" title="Close">×</button>',
			"</div>",
			'<div class="seidr-pose-body">',
			'  <div class="seidr-pose-grid" id="' + GRID_ID + '"></div>',
			'  <div class="seidr-pose-height" data-seidr-pose-height>',
			'    <div class="seidr-pose-height-label">Height</div>',
			'    <input type="range" class="seidr-pose-height-range" min="0" max="100" step="1" aria-label="Height percent" />',
			'    <input type="number" class="seidr-pose-height-num" min="0" max="100" step="1" aria-label="Height percent number" />',
			'    <button type="button" class="seidr-pose-height-reset" title="Reset height">Reset</button>',
			"  </div>",
			'  <div class="seidr-pose-invert" data-seidr-pose-invert hidden>',
			'    <input type="checkbox" id="seidr-pose-invert-check" aria-label="Don\'t rotate screen" />',
			'    <label for="seidr-pose-invert-check">Don\'t rotate screen</label>',
			"  </div>",
			"</div>",
		].join("");
		["pointerdown", "mousedown", "mouseup", "wheel", "touchstart"].forEach(function (type) {
			panel!.addEventListener(type, function (ev) {
				ev.stopPropagation();
			});
		});
		bindHeightControls(panel!);
		bindInvertControls(panel!);
		panel.addEventListener("click", function (ev) {
			ev.stopPropagation();
			const t = ev.target as HTMLElement;
			if (t && t.closest && t.closest("[data-seidr-pose-height]")) return;
			if (t && t.closest && t.closest("[data-seidr-pose-invert]")) return;
			if (t && t.closest && t.closest('[data-seidr-pose="settings"]')) {
				if (typeof Seidr.openSettings === "function") {
					try { Seidr.openSettings(); } catch (e) { /* ignore */ }
				}
				return;
			}
			if (t && t.closest && t.closest('[data-seidr-pose="close"]')) {
				closePanel();
				return;
			}
			const tile = t && t.closest ? (t.closest("[data-pose-id]") as HTMLElement | null) : null;
			if (!tile || (tile as HTMLButtonElement).disabled) return;
			const poseId = tile.getAttribute("data-pose-id");
			if (!poseId) return;
			const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
			if (!isPoseDialogTarget(C)) return;
			if (seidrApplyPoseOnOther(C, poseId)) closePanel();
		});
		document.body.appendChild(panel);
	}
	if (!escBound) {
		escBound = true;
		document.addEventListener("keydown", onEsc, true);
	}
}

function onEsc(ev: KeyboardEvent): void {
	if (ev.key !== "Escape") return;
	if (!panel || !panel.classList.contains("seidr-pose-open")) return;
	closePanel();
	ev.preventDefault();
	ev.stopPropagation();
}

function rebuildGrid(): void {
	ensureDom();
	const grid = document.getElementById(GRID_ID);
	if (!grid) return;
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	if (!isPoseDialogTarget(C)) {
		grid.innerHTML = '<div class="seidr-pose-empty">No target</div>';
		lastTargetMember = null;
		return;
	}
	lastTargetMember = typeof C.MemberNumber === "number" ? C.MemberNumber : null;
	const aided = !isSelfDialogTarget(C);
	const inverted = seidrHasSuspension(C);
	const tiles = seidrPickerPoses();
	const parts: string[] = [];
	for (let i = 0; i < tiles.length; i++) {
		const p = tiles[i];
		const ok = p.id === SEIDR_POSE_SUSPEND
			? seidrCanToggleSuspend(C, { aided: aided })
			: seidrPoseAvailable(C, p.id, { aided: aided });
		const selected = p.id === SEIDR_POSE_SUSPEND && inverted;
		parts.push(
			'<button type="button" class="seidr-pose-tile' + (selected ? " seidr-pose-tile-on" : "") +
			'" data-pose-id="' + p.id + '"' +
			(ok ? "" : " disabled") +
			' title="' + p.label + '">' +
			poseIconHtml(p.id) +
			'<span class="seidr-pose-tile-label">' + p.label + "</span>" +
			"</button>"
		);
	}
	grid.innerHTML = parts.length
		? parts.join("")
		: '<div class="seidr-pose-empty">No poses available</div>';
	syncHeightControls();
	syncInvertControls();
}

function heightControls(): {
	range: HTMLInputElement | null;
	num: HTMLInputElement | null;
	reset: HTMLButtonElement | null;
	row: HTMLElement | null;
} {
	const row = panel ? panel.querySelector("[data-seidr-pose-height]") as HTMLElement | null : null;
	return {
		row: row,
		range: row ? row.querySelector(".seidr-pose-height-range") as HTMLInputElement | null : null,
		num: row ? row.querySelector(".seidr-pose-height-num") as HTMLInputElement | null : null,
		reset: row ? row.querySelector(".seidr-pose-height-reset") as HTMLButtonElement | null : null,
	};
}

function heightTargetAllowed(C: any): boolean {
	if (!isPoseDialogTarget(C)) return false;
	if (isSelfDialogTarget(C)) return true;
	return seidrCanPoseTarget(Player, C);
}

function syncHeightControls(): void {
	const ctrls = heightControls();
	if (!ctrls.range || !ctrls.num || !ctrls.reset) return;
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	const allowed = heightTargetAllowed(C);
	const member = C && typeof C.MemberNumber === "number" ? C.MemberNumber : null;
	const active = member != null ? seidrHeightGet(member) : null;
	const display = active != null ? String(active) : String(seidrHeightRestPercent(C));
	ctrls.range.disabled = !allowed;
	ctrls.num.disabled = !allowed;
	ctrls.reset.disabled = !allowed || active == null;
	if (document.activeElement !== ctrls.range) ctrls.range.value = display;
	if (document.activeElement !== ctrls.num) ctrls.num.value = display;
}

function invertControls(): {
	row: HTMLElement | null;
	check: HTMLInputElement | null;
} {
	const row = panel ? panel.querySelector("[data-seidr-pose-invert]") as HTMLElement | null : null;
	return {
		row: row,
		check: row ? row.querySelector("input[type=\"checkbox\"]") as HTMLInputElement | null : null,
	};
}

function syncInvertControls(): void {
	const ctrls = invertControls();
	if (!ctrls.row || !ctrls.check) return;
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	const self = isSelfDialogTarget(C);
	if (self) {
		ctrls.row.removeAttribute("hidden");
		ctrls.check.disabled = false;
		ctrls.check.checked = seidrGetDontRotateScreen();
	} else {
		ctrls.row.setAttribute("hidden", "");
		ctrls.check.disabled = true;
	}
	syncInvertMenubarBtn();
}

function bindInvertControls(root: HTMLElement): void {
	const check = root.querySelector("[data-seidr-pose-invert] input[type=\"checkbox\"]") as HTMLInputElement | null;
	if (!check || check.dataset.seidrBound === "1") return;
	check.dataset.seidrBound = "1";
	check.addEventListener("change", function () {
		const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
		if (!isSelfDialogTarget(C)) {
			syncInvertControls();
			return;
		}
		seidrSetDontRotateScreen(!!check.checked);
		syncInvertMenubarBtn();
	});
}

function bindHeightControls(root: HTMLElement): void {
	const range = root.querySelector(".seidr-pose-height-range") as HTMLInputElement | null;
	const num = root.querySelector(".seidr-pose-height-num") as HTMLInputElement | null;
	const reset = root.querySelector(".seidr-pose-height-reset") as HTMLButtonElement | null;
	if (!range || !num || !reset) return;

	const livePreview = function (raw: string) {
		const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
		if (!heightTargetAllowed(C) || typeof C.MemberNumber !== "number") return;
		const n = Number(raw);
		if (!isFinite(n)) return;
		seidrHeightSetLocal(C.MemberNumber, n);
		if (document.activeElement !== range) range.value = String(Math.round(n));
		if (document.activeElement !== num) num.value = String(Math.round(n));
		reset.disabled = false;
	};

	const commit = function (raw: string) {
		const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
		if (!heightTargetAllowed(C)) return;
		const n = Number(raw);
		if (!isFinite(n)) {
			syncHeightControls();
			return;
		}
		seidrApplyHeightOnOther(C, n);
		syncHeightControls();
	};

	range.addEventListener("input", function () {
		livePreview(range.value);
		num.value = range.value;
	});
	range.addEventListener("change", function () {
		commit(range.value);
	});
	num.addEventListener("input", function () {
		livePreview(num.value);
		if (isFinite(Number(num.value))) range.value = String(Math.round(Number(num.value)));
	});
	num.addEventListener("change", function () {
		commit(num.value);
	});
	reset.addEventListener("click", function (ev) {
		ev.preventDefault();
		ev.stopPropagation();
		const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
		if (!heightTargetAllowed(C)) return;
		seidrApplyHeightOnOther(C, null);
		syncHeightControls();
	});
}

function buttonClientRect(): { left: number; top: number; right: number; bottom: number } | null {
	const htmlBtn = document.getElementById(BTN_ID);
	if (htmlBtn) {
		const b = htmlBtn.getBoundingClientRect();
		if (b.width > 0 && b.height > 0) {
			return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
		}
	}
	if (lastBtnRect) return clubRectToClient(lastBtnRect);
	return null;
}

function placePanelNearButton(): void {
	if (!panel) return;
	const r = buttonClientRect();
	if (!r) return;
	const pad = 8;
	const pw = Math.min(window.innerWidth - pad * 2, 420);
	// Measure after layout; fall back to a typical open height.
	const ph = Math.min(
		Math.max(panel.offsetHeight || 0, 280),
		window.innerHeight - pad * 2,
		520
	);
	let left: number;
	let top = r.bottom + 8;
	// Prefer panel top-left aligned to button left when it fits on-screen.
	if (r.left + pw <= window.innerWidth - pad) {
		left = Math.max(pad, r.left);
	} else {
		left = Math.max(pad, Math.min(r.right - pw, window.innerWidth - pw - pad));
	}
	if (top + ph > window.innerHeight - pad) {
		top = Math.max(pad, r.top - ph - 8);
	}
	panel.style.left = left + "px";
	panel.style.top = top + "px";
	panel.style.right = "auto";
	panel.style.transform = "none";
}

function removeHtmlMenubarBtn(): void {
	const el = document.getElementById(BTN_ID);
	if (el && el.parentNode) el.parentNode.removeChild(el);
	removeInvertMenubarBtn();
}

function removeInvertMenubarBtn(): void {
	const el = document.getElementById(INVERT_BTN_ID);
	if (el && el.parentNode) el.parentNode.removeChild(el);
}

function selfPoseMenubarActive(): boolean {
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	if (!isSelfDialogTarget(C) || !isDialogIntroMode()) return false;
	return selfMenuSelected() === "Pose";
}

function syncInvertMenubarBtn(): void {
	const btn = document.getElementById(INVERT_BTN_ID);
	if (!btn) return;
	const on = seidrGetDontRotateScreen();
	btn.classList.toggle("seidr-pose-invert-on", on);
	btn.setAttribute("aria-pressed", on ? "true" : "false");
	btn.title = on ? "Don't rotate screen (on)" : "Don't rotate screen";
}

/**
 * First dialog screen uses an HTML menubar that covers the canvas, so the
 * canvas DrawButton is not clickable there. Other-player intro uses
 * `#dialog-dialog-menubar`; self intro uses Club self-menu bars.
 */
function poseIntroMenubar(): HTMLElement | null {
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	if (isSelfDialogTarget(C)) {
		// Self Expression menubar is a packed RTL grid — appending shifts Next Page.
		// Park Positions on the left expression-group rail instead.
		if (!selfExpressionIntro()) return null;
		return document.getElementById("dialog-expression-menu-left");
	}
	return document.getElementById(DIALOG_MENUBAR_ID);
}

function ensureInvertMenubarBtn(): void {
	if (!selfPoseMenubarActive()) {
		removeInvertMenubarBtn();
		return;
	}
	const menubar = document.getElementById(SELF_MENUBAR_IDS.Pose);
	if (!menubar) {
		removeInvertMenubarBtn();
		return;
	}
	const existing = document.getElementById(INVERT_BTN_ID);
	if (existing) {
		if (existing.parentNode === menubar) {
			syncInvertMenubarBtn();
			return;
		}
		removeInvertMenubarBtn();
	}
	if (typeof ElementButton === "undefined" || !ElementButton || typeof ElementButton.Create !== "function") {
		return;
	}
	try {
		const button = ElementButton.Create(
			INVERT_BTN_ID,
			function () {
				seidrToggleDontRotateScreen();
				syncInvertMenubarBtn();
				syncInvertControls();
			},
			{
				image: INVERT_BTN_ICON_URL,
				tooltip: "Don't rotate screen",
				tooltipPosition: "right",
			},
			{ button: { classList: ["dialog-menubar-button"] } },
		);
		menubar.appendChild(button);
		syncInvertMenubarBtn();
	} catch (e) { /* ignore */ }
}

function removePositionsMenubarBtn(): void {
	const el = document.getElementById(BTN_ID);
	if (el && el.parentNode) el.parentNode.removeChild(el);
}

function ensureHtmlMenubarBtn(): void {
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	const self = isSelfDialogTarget(C);
	const showPositions = self
		? selfExpressionIntro()
		: (dialogPoseContextOk() && isDialogIntroMode());
	if (!showPositions) {
		removePositionsMenubarBtn();
		ensureInvertMenubarBtn();
		return;
	}
	const menubar = poseIntroMenubar();
	if (!menubar) {
		removePositionsMenubarBtn();
		ensureInvertMenubarBtn();
		return;
	}
	seidrInjectPoseStyles();
	const existing = document.getElementById(BTN_ID);
	if (existing) {
		if (existing.parentNode !== menubar) {
			removeHtmlMenubarBtn();
		} else {
			ensureInvertMenubarBtn();
			return;
		}
	}
	if (typeof ElementButton === "undefined" || !ElementButton || typeof ElementButton.Create !== "function") {
		ensureInvertMenubarBtn();
		return;
	}
	ensurePoseBtnImg();
	try {
		const button = ElementButton.Create(
			BTN_ID,
			function () {
				if (!poseTargetAllowed(typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null)) return;
				togglePanel();
			},
			{
				image: POSE_BTN_ICON_URL,
				tooltip: "Positions",
				// Self menubar sits at the top; Club tooltips go right. Other-player bar is on the right, so left.
				tooltipPosition: self ? "right" : "left",
			},
			{ button: { classList: ["dialog-menubar-button"] } },
		);
		// Other-player RTL menubar: append sits left of Exit.
		// Self: append on the left group rail so Club Next Page stays put.
		menubar.appendChild(button);
	} catch (e) { /* ignore */ }
	ensureInvertMenubarBtn();
}

function isPanelOpen(): boolean {
	return !!(panel && panel.classList.contains("seidr-pose-open"));
}

function openPanel(): void {
	const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
	if (!poseTargetAllowed(C)) return;
	ensureDom();
	rebuildGrid();
	panel!.hidden = false;
	panel!.removeAttribute("hidden");
	panel!.classList.add("seidr-pose-open");
	placePanelNearButton();
	// Re-measure after flex layout so left-align / flip-above uses real height.
	requestAnimationFrame(function () {
		if (isPanelOpen()) placePanelNearButton();
	});
}

function closePanel(): void {
	if (!panel) return;
	panel.classList.remove("seidr-pose-open");
	panel.setAttribute("hidden", "");
}

function togglePanel(): void {
	if (isPanelOpen()) closePanel();
	else openPanel();
}

function hidePanel(): void {
	lastBtnRect = null;
	removeHtmlMenubarBtn();
	closePanel();
}

function drawPoseIconIntoButton(r: { x: number; y: number; w: number; h: number }): void {
	if (!MainCanvas) return;
	const raster = ensurePoseBtnRaster();
	if (!raster) return;
	const pad = 2;
	const bw = r.w - 2 * pad;
	const bh = r.h - 2 * pad;
	const scale = Math.min(bw / raster.width, bh / raster.height);
	const dw = raster.width * scale;
	const dh = raster.height * scale;
	const dx = r.x + pad + (bw - dw) / 2;
	const dy = r.y + pad + (bh - dh) / 2;
	MainCanvas.drawImage(raster, dx, dy, dw, dh);
}

/**
 * Items/activities: Club canvas menubar — DrawButton so yellow tooltips sit above us.
 * Dialog intro: HTML menubar covers this area; skip canvas draw (see ensureHtmlMenubarBtn).
 */
export function seidrPoseDrawButton(): void {
	try {
		if (isDialogIntroMode()) {
			lastBtnRect = null;
			return;
		}
		const r = poseButtonRect();
		if (!r || typeof DrawButton !== "function") {
			lastBtnRect = null;
			return;
		}
		lastBtnRect = r;
		// No image URL — Club ImageCache breaks on data: SVG; paint silhouette ourselves.
		DrawButton(r.x, r.y, r.w, r.h, "", "White", null, "Positions");
		drawPoseIconIntoButton(r);
	} catch (e) {
		lastBtnRect = null;
	}
}

/** Consume canvas menubar click when the Positions slot is hit (items/activities). */
export function seidrPoseTryClick(): boolean {
	try {
		if (isDialogIntroMode()) return false;
		const r = poseButtonRect();
		if (!r || typeof MouseIn !== "function" || !MouseIn(r.x, r.y, r.w, r.h)) return false;
		lastBtnRect = r;
		const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
		if (!poseTargetAllowed(C)) return true;
		togglePanel();
		return true;
	} catch (e) {
		return false;
	}
}

/** Called from DialogDraw / focus hooks — panel + dialog-mode HTML launcher. */
export function seidrPoseDialogTick(): void {
	try {
		const C = typeof CurrentCharacter !== "undefined" ? CurrentCharacter : null;
		if (isSelfDialogTarget(C) && isDialogIntroMode()) {
			ensureHtmlMenubarBtn();
			if (!selfExpressionIntro()) {
				closePanel();
				return;
			}
			if (isPanelOpen()) {
				const mem = C && typeof C.MemberNumber === "number" ? C.MemberNumber : null;
				if (mem !== lastTargetMember) rebuildGrid();
				else {
					syncHeightControls();
					syncInvertControls();
				}
			}
			return;
		}
		if (!dialogPoseContextOk()) {
			hidePanel();
			return;
		}
		ensureHtmlMenubarBtn();
		if (!poseTargetAllowed(C)) {
			closePanel();
			return;
		}
		// If panel is open on a different target, refresh once.
		if (isPanelOpen()) {
			const mem = C && typeof C.MemberNumber === "number" ? C.MemberNumber : null;
			if (mem !== lastTargetMember) rebuildGrid();
			else {
				syncHeightControls();
				syncInvertControls();
			}
		}
	} catch (e) {
		hidePanel();
	}
}

/** After Club rebuilds the dialog intro menubar (replaceChildren). */
export function seidrPoseAfterDialogMenubar(): void {
	try {
		removeHtmlMenubarBtn();
		ensureHtmlMenubarBtn();
	} catch (e) { /* ignore */ }
}

export function seidrPoseDialogLeave(): void {
	hidePanel();
}

export function seidrPoseDestroyUi(): void {
	closePanel();
	removeHtmlMenubarBtn();
	if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
	panel = null;
	lastBtnRect = null;
	lastTargetMember = null;
	const style = document.getElementById("seidr-pose-styles");
	if (style && style.parentNode) style.parentNode.removeChild(style);
}
