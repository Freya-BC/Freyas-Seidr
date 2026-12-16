/** Install Seidr chat commands + Tab autocomplete */
import { Seidr } from "../seidr";
import {
	seidrCmdAcClose,
	seidrCmdAcHandleKeyDown,
	seidrCmdAcIsOpen,
	seidrGetCommandInput,
	seidrSetCommandInput,
} from "./autocomplete";
import { seidrInstallBeepReply } from "./beepReply";
import { seidrInstallOnlineFriends } from "./onlineFriends";
import { seidrCmdEnabledInBag, seidrIsActionCommandTag } from "./model";
import { seidrCmdIsCommandLine, seidrCmdTagFromLine } from "./parse";
import { seidrCmdExecuteLine, seidrCmdIsEnabled } from "./run";
import { seidrGetCommandsBag } from "./store";

declare const CommandCombine: any;
declare const Commands: Array<{ Tag: string }>;

const actionCommands = [
	{
		Tag: "a" as const,
		Description: "Seidr: /a <member> <action> — run a bound activity",
		Clear: false,
		Action: function (args: string) { onCommand("a", args); },
	},
	{
		Tag: "action" as const,
		Description: "Seidr: /action <member> <action> (Fast Select: a+Tab)",
		Clear: false,
		Action: function (args: string) { onCommand("action", args); },
	},
];
declare const ElementValue: any;

function clearInput() {
	try {
		if (typeof ElementValue === "function") ElementValue("InputChat", "");
		else {
			const club = document.getElementById("InputChat") as HTMLTextAreaElement | null;
			if (club) club.value = "";
		}
	} catch (e) { /* ignore */ }
	try {
		const el = seidrGetCommandInput();
		if (el && el.id !== "InputChat") el.value = "";
	} catch (e) { /* ignore */ }
}

function onCommand(fallbackTag: string, _args: string) {
	if (!seidrCmdIsEnabled(fallbackTag)) {
		if (seidrIsActionCommandTag(fallbackTag)) return;
		seidrCmdExecuteLine("/" + fallbackTag);
		clearInput();
		return;
	}
	const el = seidrGetCommandInput();
	const msg = el ? String(el.value || "").trim() : "";
	const line = msg || "";
	const full = seidrCmdIsCommandLine(line)
		? line
		: ("/" + fallbackTag + " " + String(_args || "").trim());
	seidrCmdAcClose();
	const handled = seidrCmdExecuteLine(full.startsWith("/") ? full : "/" + fallbackTag + " " + full);
	if (handled) clearInput();
}

function onMetaCommand(tag: string) {
	seidrCmdAcClose();
	seidrCmdExecuteLine("/" + tag);
	clearInput();
}

export function seidrRegisterCommands(): void {
	if (typeof CommandCombine !== "function") return;
	seidrCmdAcClose();
	const bag = seidrGetCommandsBag();
	const en = bag.enabled;
	const defs: any[] = [];
	for (const command of actionCommands) {
		if (seidrCmdEnabledInBag(bag, command.Tag)) {
			defs.push(command);
		} else if (typeof Commands !== "undefined" && Array.isArray(Commands)) {
			// CommandCombine replaces matching tags but cannot remove a definition.
			const index = Commands.indexOf(command);
			if (index !== -1) Commands.splice(index, 1);
		}
	}
	if (en.strip !== false) {
		defs.push({
			Tag: "strip",
			Description: "Seidr: /strip <member> <slot> — undress all layers (Fast Select: s+Tab)",
			Clear: false,
			Action: function (args: string) { onCommand("strip", args); },
		});
	}
	if (en.stripe !== false) {
		defs.push({
			Tag: "stripe",
			Description: "Seidr: /stripe <member> <slot> — undress one layer",
			Clear: false,
			Action: function (args: string) { onCommand("stripe", args); },
		});
	}
	if (en.poses !== false) {
		defs.push({
			Tag: "poses",
			Description: "Seidr: /poses <member> <pose> — set Club pose (Fast Select: p+Tab)",
			Clear: false,
			Action: function (args: string) { onCommand("poses", args); },
		});
	}
	if (en.p !== false) {
		defs.push({
			Tag: "p",
			Description: "Seidr: /p <member> <pose> — short for /poses",
			Clear: false,
			Action: function (args: string) { onCommand("p", args); },
		});
	}
	if (en.animation !== false) {
		defs.push({
			Tag: "animation",
			Description: "Seidr: /animation <name> — play your animation (Fast Select: d+Tab)",
			Clear: false,
			Action: function (args: string) { onCommand("animation", args); },
		});
	}
	if (en.ani !== false) {
		defs.push({
			Tag: "ani",
			Description: "Seidr: /ani <name> — short for /animation",
			Clear: false,
			Action: function (args: string) { onCommand("ani", args); },
		});
	}
	if (en.seidr !== false) {
		defs.push({
			Tag: "seidr",
			Description: "Seidr: open Settings",
			Clear: false,
			Action: function () { onMetaCommand("seidr"); },
		});
	}
	if (en.roommanager !== false) {
		defs.push({
			Tag: "roommanager",
			Description: "Seidr: open Room Manager",
			Clear: false,
			Action: function () { onMetaCommand("roommanager"); },
		});
	}
	if (en.wardrobe !== false) {
		defs.push({
			Tag: "wardrobe",
			Description: "Seidr: open wardrobe (always, even when clothes are locked)",
			Clear: false,
			Action: function () { onMetaCommand("wardrobe"); },
		});
	}
	if (!defs.length) return;
	try {
		CommandCombine(defs);
	} catch (e) {
		console.warn("[Seidr Cmd] CommandCombine failed", e);
	}
}

function onKeyDownCapture(ev: KeyboardEvent) {
	if (seidrCmdAcHandleKeyDown(ev)) return;
}

function onBlurClose() {
	setTimeout(function () {
		if (!seidrCmdAcIsOpen()) return;
		const ae = document.activeElement;
		const root = document.getElementById("seidr-cmd-ac");
		if (root && ae && root.contains(ae)) return;
		seidrCmdAcClose();
	}, 50);
}

function hookInput(el?: HTMLElement | null) {
	const target =
		el ||
		(document.getElementById("InputChat") as HTMLElement | null);
	if (!target || (target as any).__seidrCmdHooked) return;
	(target as any).__seidrCmdHooked = true;
	target.addEventListener("keydown", onKeyDownCapture, true);
	target.addEventListener("blur", onBlurClose);
}

function installInputWatch() {
	hookInput();
	document.addEventListener(
		"focusin",
		function (ev) {
			const t = ev.target as HTMLElement | null;
			if (!t) return;
			if (t.id === "InputChat") {
				hookInput(t);
				return;
			}
			const cur = seidrGetCommandInput();
			if (cur && t === cur) hookInput(t);
		},
		true
	);
}

function setCommandInput(el: HTMLTextAreaElement | HTMLInputElement | null) {
	seidrSetCommandInput(el);
	if (el) hookInput(el);
}

function hookSendChat() {
	if (!Seidr.hookFunction) return;
	Seidr.hookFunction("ChatRoomSendChat", 8, function (args: unknown[], next: (a?: unknown[]) => unknown) {
		try {
			/* Club send buffer is #InputChat (FBM copies float text here before Send). */
			const club = document.getElementById("InputChat") as HTMLTextAreaElement | null;
			const override = seidrGetCommandInput();
			const fromClub = club ? String(club.value || "").trim() : "";
			const fromOverride =
				override && override.id !== "InputChat"
					? String(override.value || "").trim()
					: "";
			const msg = fromClub || fromOverride;
			const tag = seidrCmdTagFromLine(msg);
			if (tag && (!seidrIsActionCommandTag(tag) || seidrCmdIsEnabled(tag))) {
				seidrCmdAcClose();
				seidrCmdExecuteLine(msg);
				clearInput();
				return;
			}
		} catch (e) {
			console.warn("[Seidr Cmd] send hook", e);
		}
		return next(args);
	});
}

export function seidrInstallCommands() {
	if (Seidr.SHOW_COMMANDS === false) return;
	if (Seidr._hookState && Seidr._hookState.commands) {
		seidrRegisterCommands();
		return;
	}
	if (!Seidr._hookState) Seidr._hookState = {};
	Seidr._hookState.commands = true;
	seidrRegisterCommands();
	seidrInstallOnlineFriends();
	seidrInstallBeepReply();
	installInputWatch();
	hookSendChat();
}

Seidr.installCommands = seidrInstallCommands;
Seidr.registerCommands = seidrRegisterCommands;
Seidr.setCommandInput = setCommandInput;
Seidr.getCommandInput = seidrGetCommandInput;
Seidr.cmdAcIsOpen = seidrCmdAcIsOpen;
/** Hosts (e.g. FBM float compose) may call this from document-capture Tab. */
Seidr.cmdAcHandleKeyDown = seidrCmdAcHandleKeyDown;
