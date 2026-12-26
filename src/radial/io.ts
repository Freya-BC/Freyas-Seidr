/** Seidr Action Wheel — LZ clipboard export / parse for a single wheel */
import { Seidr } from "../seidr";
import { seidrLzPack, seidrLzUnpack } from "../io/lz";
import { radialAudience, radialNormalizeSlot, radialTrimSlots, type RadialAudience, type RadialEntry, type RadialSlot } from "./model";

export type RadialWheelExportPayload = {
	v: 1;
	kind: "SeidrWheel";
	audience: RadialAudience;
	entries: RadialSlot[];
};

export type RadialWheelParseResult =
	| { ok: true; audience: RadialAudience; entries: RadialSlot[]; skipped: number }
	| { ok: false; error: string };

function wheelPrefix(): string {
	return Seidr.WHEEL_LZ_PREFIX || "SeidrWhl1:";
}

function catalogueKeys(catalogue: RadialEntry[]): Set<string> {
	return new Set(catalogue.map(entry => entry.name + "\0" + entry.group));
}

export function radialExportWheel(entries: RadialSlot[], audience: RadialAudience, skipHold = false): string {
	const slots = (skipHold ? entries.slice(1) : entries).slice(0, skipHold ? 7 : 8).map(slot => slot && slot.name !== "__cuddle" ? slot : null);
	return seidrLzPack(wheelPrefix(), { v: 1, kind: "SeidrWheel", audience: radialAudience(audience), entries: radialTrimSlots(slots) } satisfies RadialWheelExportPayload);
}

export function radialFilterImportedSlots(entries: RadialSlot[], catalogue: RadialEntry[]): { entries: RadialSlot[]; skipped: number } {
	const keys = catalogueKeys(catalogue);
	let skipped = 0;
	const filtered = entries.slice(0, 8).map(slot => {
		if (!radialNormalizeSlot(slot)) return null;
		const entry = radialNormalizeSlot(slot) as RadialEntry;
		if (!keys.has(entry.name + "\0" + entry.group)) {
			skipped++;
			return null;
		}
		return entry;
	});
	return { entries: radialTrimSlots(filtered), skipped };
}

export function radialParseWheelImport(raw: string, catalogue: RadialEntry[]): RadialWheelParseResult {
	const unpacked = seidrLzUnpack(raw, wheelPrefix());
	if ("error" in unpacked) return { ok: false, error: unpacked.error };
	const data = unpacked.data as any;
	if (data.kind && data.kind !== "SeidrWheel") return { ok: false, error: "Not a Seidr wheel export" };
	if (!Array.isArray(data.entries)) return { ok: false, error: "Wheel export has no actions" };
	const slots = data.entries.slice(0, 8).map(radialNormalizeSlot);
	const filtered = radialFilterImportedSlots(slots, catalogue);
	return { ok: true, audience: radialAudience(data.audience), entries: filtered.entries, skipped: filtered.skipped };
}
