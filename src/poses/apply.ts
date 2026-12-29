/** Apply Club poses on self or another character (Dialog picker + /poses). */
import {
	SEIDR_POSE_HOGTIED_SUSPENSION,
	SEIDR_POSE_SUSPEND,
	seidrPoseAvailable,
	seidrPoseLabel,
} from "../actions/model";
import { seidrPublishActionText } from "../chat/actionText";
import { seidrPoseChatTemplate } from "../commands/poseChat";
import { seidrCmdError, seidrCmdWarn } from "../commands/warn";
import { seidrAllowAct } from "../room";

declare const Player: any;
declare const ServerChatRoomGetAllowItem: ((actor: any, acted: any) => boolean) | undefined;
declare const ActivityAllowed: (() => boolean) | undefined;
declare const PoseSetActive: ((C: any, pose: string, force?: boolean, refreshDialog?: boolean) => void) | undefined;
declare const CharacterSetActivePose: ((C: any, pose: string) => void) | undefined;
declare const PoseRefresh: ((C: any) => void) | undefined;
declare const CharacterRefresh: ((C: any, push?: boolean, refreshDialog?: boolean) => void) | undefined;
declare const ChatRoomCharacterUpdate: ((C: any) => void) | undefined;
declare const ServerPlayerIsInChatRoom: (() => boolean) | undefined;
declare const ServerSend: ((msg: string, data: unknown) => void) | undefined;
declare const PoseSetByItems: ((C: any, category: string, poseName: string) => boolean) | undefined;

function seidrSamePoseCharacter(a: any, b: any): boolean {
	if (a === b) return true;
	return typeof a.MemberNumber === "number"
		&& typeof b.MemberNumber === "number"
		&& a.MemberNumber === b.MemberNumber;
}

function seidrClubAllowsActions(): boolean {
	try {
		if (typeof ActivityAllowed === "function") return !!ActivityAllowed();
	} catch (e) {
		return false;
	}
	return true;
}

function seidrClubAllowsItem(actor: any, acted: any): boolean {
	if (typeof ServerChatRoomGetAllowItem === "function") {
		return seidrAllowAct(actor, acted);
	}
	return !!(acted && acted.AllowItem);
}

/**
 * Other-player pose / height requires Club AllowItem and ActivityAllowed.
 * Self is always allowed. Do not trust acted.AllowItem when Club's checker exists
 * (AllowItem defaults true until Dialog focus).
 */
export function seidrCanPoseTarget(actor: any, acted: any): boolean {
	if (!actor || !acted) return false;
	if (seidrSamePoseCharacter(actor, acted)) return true;
	if (!seidrClubAllowsActions()) return false;
	return seidrClubAllowsItem(actor, acted);
}

function seidrCurrentPoses(C: any): string[] {
	try {
		if (C && Array.isArray(C.ActivePose)) {
			return C.ActivePose.filter(function (p: unknown) { return typeof p === "string" && p; }) as string[];
		}
	} catch (e) { /* ignore */ }
	const out: string[] = [];
	try {
		const mapping = C && C.ActivePoseMapping;
		if (mapping && typeof mapping === "object") {
			for (const key of Object.keys(mapping)) {
				const name = mapping[key];
				if (typeof name === "string" && name) out.push(name);
			}
		}
	} catch (e2) { /* ignore */ }
	return out;
}

/** True when Club's Suspension addon is active (`IsInverted`). */
export function seidrHasSuspension(C: any): boolean {
	if (!C) return false;
	try {
		if (typeof C.IsInverted === "function" && C.IsInverted()) return true;
	} catch (e) { /* ignore */ }
	try {
		if (C.PoseMapping && C.PoseMapping.BodyAddon === "Suspension") return true;
	} catch (e2) { /* ignore */ }
	return seidrCurrentPoses(C).indexOf("Suspension") >= 0;
}

function seidrSuspensionForced(C: any): boolean {
	if (!C) return false;
	try {
		if (typeof PoseSetByItems === "function" && PoseSetByItems(C, "BodyAddon", "Suspension")) return true;
	} catch (e) { /* ignore */ }
	return false;
}

function seidrRefreshPose(C: any): void {
	try {
		if (typeof PoseRefresh === "function") PoseRefresh(C);
		if (typeof CharacterRefresh === "function") CharacterRefresh(C, false);
	} catch (e) { /* ignore */ }
}

function seidrIsOwnCharacter(C: any): boolean {
	if (!C) return false;
	try {
		if (typeof C.IsPlayer === "function" && C.IsPlayer()) return true;
	} catch (e) { /* ignore */ }
	return typeof Player !== "undefined" && !!Player && C === Player;
}

function seidrBodyPoseForNotify(poses: string[]): string | null {
	for (let i = 0; i < poses.length; i++) {
		const p = poses[i];
		if (p && p !== "Suspension" && p !== "BaseUpper") return p;
	}
	return poses.indexOf("BaseUpper") >= 0 ? "BaseUpper" : null;
}

/**
 * WCE’s animation engine only records poses that go through PoseSetActive.
 * Direct ActivePose writes are reverted on the next WCE tick (~250 ms).
 * PoseSetActive("Suspension") drops Hogtied/AllFours, so restore the intended list after.
 */
function seidrNotifyPoseEngine(C: any, poses: string[]): void {
	if (!seidrIsOwnCharacter(C) || typeof PoseSetActive !== "function") return;
	const list = Array.isArray(poses) ? poses.slice() : [];
	try {
		if (list.indexOf("Suspension") >= 0) {
			PoseSetActive(C, "Suspension", false, false);
		} else {
			const body = seidrBodyPoseForNotify(list);
			if (body) {
				const force = body === "Hogtied" || body === "AllFours";
				PoseSetActive(C, body, force, false);
			}
		}
	} catch (e) { /* ignore */ }
	try {
		C.ActivePose = list;
	} catch (e2) { /* ignore */ }
	seidrRefreshPose(C);
}

/**
 * Write ActivePose, keeping the current body pose. PoseSetActive("Suspension")
 * drops Hogtied/AllFours because those poses have no AllowMenu.
 */
function seidrWriteActivePose(C: any, poses: string[]): void {
	try {
		C.ActivePose = poses;
	} catch (e) { /* ignore */ }
	seidrRefreshPose(C);
}

function seidrCommitActivePose(C: any, poses: string[]): void {
	seidrWriteActivePose(C, poses);
	seidrNotifyPoseEngine(C, poses);
}

function seidrPosesWithoutSuspension(C: any): string[] {
	return seidrCurrentPoses(C).filter(function (p) { return p !== "Suspension"; });
}

/** Stack Club Suspension onto the current pose (including Hogtied / All Fours). */
export function seidrApplySuspension(C: any): void {
	if (!C) return;
	const poses = seidrPosesWithoutSuspension(C);
	poses.push("Suspension");
	seidrCommitActivePose(C, poses);
}

/** Remove Suspension and keep the current body pose. */
export function seidrClearSuspension(C: any): void {
	if (!C) return;
	seidrCommitActivePose(C, seidrPosesWithoutSuspension(C));
}

export function seidrCanToggleSuspend(C: any, opts?: { aided?: boolean }): boolean {
	if (!C) return false;
	if (seidrHasSuspension(C) && seidrSuspensionForced(C)) return false;
	return seidrPoseAvailable(C, "Suspension", opts);
}

/** Invert or un-invert the current pose. Returns true if the addon changed. */
export function seidrToggleSuspend(C: any): boolean {
	if (!C) return false;
	if (seidrHasSuspension(C)) {
		if (seidrSuspensionForced(C)) return false;
		seidrClearSuspension(C);
		return !seidrHasSuspension(C);
	}
	seidrApplySuspension(C);
	return seidrHasSuspension(C);
}

function seidrApplyBodyPose(C: any, pose: string): void {
	const keepSuspend = seidrHasSuspension(C);
	try {
		if (typeof PoseSetActive === "function") {
			PoseSetActive(C, pose, false);
		} else if (typeof CharacterSetActivePose === "function") {
			CharacterSetActivePose(C, pose);
		}
	} catch (e) { /* ignore */ }
	if (keepSuspend) seidrApplySuspension(C);
}

export function seidrApplyClubPose(C: any, pose: string): void {
	if (!C || !pose) return;
	try {
		if (pose === SEIDR_POSE_HOGTIED_SUSPENSION) {
			seidrCommitActivePose(C, ["Hogtied", "Suspension"]);
		} else if (pose === "Suspension") {
			seidrApplySuspension(C);
		} else {
			seidrApplyBodyPose(C, pose);
		}
	} catch (e) { /* ignore */ }
	seidrSyncPose(C);
}

/**
 * Push a pose change to the room. The own character only needs the tiny
 * ChatRoomCharacterPoseUpdate ({Pose}); other characters need the full
 * appearance update because the server has no pose-only path for them.
 */
export function seidrSyncPose(C: any): void {
	if (!C) return;
	try {
		const own = !!(C.IsPlayer && C.IsPlayer());
		if (own && typeof ServerSend === "function") {
			if (typeof ServerPlayerIsInChatRoom === "function" && !ServerPlayerIsInChatRoom()) return;
			ServerSend("ChatRoomCharacterPoseUpdate", { Pose: C.ActivePose });
		} else if (typeof ChatRoomCharacterUpdate === "function") {
			ChatRoomCharacterUpdate(C);
		}
	} catch (e2) { /* ignore */ }
}

function seidrIsSelfTarget(target: any): boolean {
	return target === Player
		|| (typeof target.MemberNumber === "number"
			&& typeof Player !== "undefined"
			&& Player
			&& target.MemberNumber === Player.MemberNumber);
}

function seidrPoseTargetBlocked(target: any, self: boolean): boolean {
	if (self) return false;
	try {
		if (typeof target.IsNpc === "function" && target.IsNpc()) {
			seidrCmdWarn("Poses only work on players, not NPCs.");
			return true;
		}
	} catch (eNpc) { /* ignore */ }
	if (typeof target.MemberNumber !== "number") {
		seidrCmdWarn("Poses only work on players, not NPCs.");
		return true;
	}
	if (!seidrCanPoseTarget(Player, target)) {
		seidrCmdError("You cannot change that person's pose right now.");
		return true;
	}
	return false;
}

/**
 * Pose the local player or another character (Dialog picker).
 * Self uses unaided availability and the tiny PoseUpdate sync path.
 * Returns false if blocked / unavailable.
 */
export function seidrApplyPoseOnOther(target: any, pose: string): boolean {
	if (!target || !pose) return false;
	const self = seidrIsSelfTarget(target);
	if (seidrPoseTargetBlocked(target, self)) return false;
	const aided = { aided: !self };
	if (pose === SEIDR_POSE_SUSPEND) {
		if (!seidrCanToggleSuspend(target, aided)) {
			seidrCmdWarn(
				self
					? "Suspend is not available right now."
					: "Suspend is not available on that person.",
			);
			return false;
		}
		const wasSuspended = seidrHasSuspension(target);
		if (!seidrToggleSuspend(target)) {
			seidrCmdWarn(
				self
					? "Suspend is not available right now."
					: "Suspend is not available on that person.",
			);
			return false;
		}
		seidrSyncPose(target);
		seidrPublishActionText(
			seidrPoseChatTemplate(wasSuspended ? "Unsuspend" : "Suspension", self ? "self" : "other"),
			Player,
			target,
		);
		return true;
	}
	if (!seidrPoseAvailable(target, pose, aided) && pose !== SEIDR_POSE_HOGTIED_SUSPENSION) {
		seidrCmdWarn(
			self
				? "Pose \"" + (seidrPoseLabel(pose) || pose) + "\" is not available right now."
				: "Pose \"" + (seidrPoseLabel(pose) || pose) + "\" is not available on that person.",
		);
		return false;
	}
	if (pose === SEIDR_POSE_HOGTIED_SUSPENSION) {
		if (!seidrPoseAvailable(target, "Hogtied", aided) || !seidrPoseAvailable(target, "Suspension", aided)) {
			seidrCmdWarn(
				self
					? "Pose \"" + (seidrPoseLabel(pose) || pose) + "\" is not available right now."
					: "Pose \"" + (seidrPoseLabel(pose) || pose) + "\" is not available on that person.",
			);
			return false;
		}
	}
	seidrApplyClubPose(target, pose);
	seidrPublishActionText(seidrPoseChatTemplate(pose, self ? "self" : "other"), Player, target);
	return true;
}
