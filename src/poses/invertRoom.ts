/**
 * Club GraphicsSettings.InvertRoom — when true (default), suspension flips the room.
 * "Don't rotate screen" is InvertRoom === false.
 */
import { Seidr } from "../seidr";

declare const Player: any;
declare const ServerAccountUpdate: { QueueData: (data: Record<string, unknown>) => void } | undefined;

function seidrEnsureGraphicsSettings(): Record<string, unknown> | null {
	if (typeof Player === "undefined" || !Player) return null;
	if (!Player.GraphicsSettings || typeof Player.GraphicsSettings !== "object") {
		Player.GraphicsSettings = { InvertRoom: true };
	}
	return Player.GraphicsSettings as Record<string, unknown>;
}

/** True when the room should stay upright while the player is suspended. */
export function seidrGetDontRotateScreen(): boolean {
	const gs = seidrEnsureGraphicsSettings();
	if (!gs) return false;
	return gs.InvertRoom === false;
}

/** Persist Club InvertRoom (checked Don't-rotate ⇒ InvertRoom false). */
export function seidrSetDontRotateScreen(on: boolean): void {
	const gs = seidrEnsureGraphicsSettings();
	if (!gs) return;
	gs.InvertRoom = !on;
	try {
		if (typeof ServerAccountUpdate !== "undefined" && ServerAccountUpdate && typeof ServerAccountUpdate.QueueData === "function") {
			ServerAccountUpdate.QueueData({ GraphicsSettings: Player.GraphicsSettings });
		}
	} catch (e) { /* ignore */ }
}

export function seidrToggleDontRotateScreen(): boolean {
	const next = !seidrGetDontRotateScreen();
	seidrSetDontRotateScreen(next);
	return next;
}

Seidr.getDontRotateScreen = seidrGetDontRotateScreen;
Seidr.setDontRotateScreen = seidrSetDontRotateScreen;
Seidr.toggleDontRotateScreen = seidrToggleDontRotateScreen;
