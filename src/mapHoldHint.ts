import { Seidr } from "./seidr";

declare const ChatRoomMapViewTileIsShared: ((x: number, y: number) => boolean) | undefined;

type Seat = { key: string; left: number; top: number; size: number };
type Grid = { Left: number; Top: number; Width: number; Height: number };

// Only seats actually drawn by Club and displaced by this client's pose pass
// are eligible. Never infer occupants from the room list through fog.
let hovered = "";
let bumped = "";
let blocked = "";
let moving = false;
let flash: { key: string; until: number } | null = null;

export function resetHoldHint() {
	hovered = bumped = blocked = "";
	flash = null;
}

export function installHoldHint() {
	// Club also probes tiles for leash and spawn logic. Only listen to the
	// result inside Move, leaving the decision and timing entirely to Club.
	Seidr.tryHook("holdHintMove", "ChatRoomMapViewMove", 5, (args, next) => {
		const previous = moving;
		moving = true;
		try { return next(args); } finally { moving = previous; }
	});
	Seidr.tryHook("holdHintEnter", "ChatRoomMapViewCanEnterTile", 5, (args, next) => {
		const time = next(args);
		if (moving) blocked = time === 0 ? args[0] + "," + args[1] : "";
		return time;
	});
}

function drawCross(seat: Seat, grid: Grid, remaining: number) {
	const ctx = MainCanvas;
	const x = seat.left + seat.size / 2, y = seat.top + seat.size / 2;
	const r = seat.size * 0.19;
	ctx.save();
	try {
		ctx.beginPath();
		ctx.rect(grid.Left, grid.Top, grid.Width, grid.Height);
		ctx.clip();
		ctx.globalAlpha *= Math.min(1, remaining / 250);
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(x-r, y-r);
		ctx.lineTo(x+r, y+r);
		ctx.moveTo(x+r, y-r);
		ctx.lineTo(x-r, y+r);
		ctx.lineWidth = Math.max(4, seat.size * 0.105);
		ctx.strokeStyle = "#101014";
		ctx.stroke();
		ctx.lineWidth = Math.max(2, seat.size * 0.06);
		ctx.strokeStyle = "#ff4040";
		ctx.stroke();
	} finally { ctx.restore(); }
}

export function createHoldHintFrame() {
	const seats: Seat[] = [];
	return {
		record(id: number, hub: number, pos: { X: number; Y: number }, x: number, y: number, size: number) {
			if (id === Player.MemberNumber || !Seidr.peerHas?.(id)) return;
			if (hub !== Player.MemberNumber && !Seidr.peerHas(hub)) return;
			// Reverse Club's DrawCharacter anchor using the original, unshifted coordinates.
			const left = x - size * 0.05, top = y + size * 0.85;
			const key = pos.X + "," + pos.Y;
			if (typeof MouseIn !== "function" || typeof ChatRoomMapViewCanEnterTile !== "function") return;
			if (blocked !== key && flash?.key !== key && !MouseIn(left, top, size, size)) return;
			if (typeof ChatRoomMapViewTileIsShared === "function" && ChatRoomMapViewTileIsShared(pos.X, pos.Y)) return;
			if (blocked !== key && ChatRoomMapViewCanEnterTile(pos.X, pos.Y) > 0) return;
			seats.push({ key, left, top, size });
		},
		finish(grid: Grid) {
			const now = Date.now();
			const over = seats.find(s => MouseIn(s.left, s.top, s.size, s.size)
				&& MouseIn(grid.Left, grid.Top, grid.Width, grid.Height))?.key || "";
			const hit = seats.find(s => s.key === blocked)?.key || "";
			// A held movement key calls Move every frame. Re-arm only on leaving
			// the tile or when the stream of blocked attempts stops.
			const trigger = hit && hit !== bumped ? hit : over && over !== hovered ? over : "";
			hovered = over;
			bumped = hit;
			blocked = "";
			if (trigger) flash = { key: trigger, until: now + 1000 };
			if (!flash) return;
			const seat = seats.find(s => s.key === flash?.key);
			if (!seat || now >= flash.until) flash = null;
			else drawCross(seat, grid, flash.until - now);
		}
	};
}
