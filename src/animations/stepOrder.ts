/** Reorder the animation draft with its numbered handles. */
export function seidrBindAnimationStepOrder(list: HTMLElement, move: (from: number, to: number) => void): void {
	list.addEventListener("keydown", event => {
		const handle = (event.target as Element).closest<HTMLElement>("[data-anim-grip]");
		if (!handle || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
		event.preventDefault();
		const from = Number(handle.dataset.animGrip);
		move(from, from + (event.key === "ArrowUp" ? -1 : 1));
	});

	list.addEventListener("pointerdown", event => {
		const handle = (event.target as Element).closest<HTMLButtonElement>("[data-anim-grip]");
		if (!handle || handle.disabled || !event.isPrimary || event.button !== 0) return;
		const source = handle.closest<HTMLElement>(".seidr-animation-step")!;
		const from = Number(handle.dataset.animGrip);
		const rows = Array.from(list.children) as HTMLElement[];
		const viewport = list.closest<HTMLElement>(".seidr-settings-body")!;
		const controller = new AbortController();
		const { pointerId, clientX: startX, clientY: startY } = event;
		const options = { signal: controller.signal };
		let marker: HTMLElement | null = null;
		let slot = -1;
		let dragging = false;
		let frame = 0;
		let x = startX;
		let y = startY;

		const finish = () => {
			controller.abort();
			cancelAnimationFrame(frame);
			delete source.dataset.dragging;
			if (marker) delete marker.dataset.drop;
			if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
		};
		const update = () => {
			if (marker) delete marker.dataset.drop;
			marker = null;
			slot = -1;
			const rect = list.getBoundingClientRect();
			const visible = viewport.getBoundingClientRect();
			if (x < rect.left - 10 || x > rect.right + 10 || y < Math.max(rect.top - 10, visible.top) ||
				y > Math.min(rect.bottom + 10, visible.bottom)) return;
			const at = rows.findIndex(row => {
				const { top, height } = row.getBoundingClientRect();
				return y < top + height / 2;
			});
			const position = at === -1 ? rows.length : at;
			if (position === from || position === from + 1) return;
			slot = position;
			marker = rows[at === -1 ? rows.length - 1 : at];
			marker.dataset.drop = at === -1 ? "after" : "before";
		};
		const scroll = () => {
			frame = 0;
			const { top, bottom } = viewport.getBoundingClientRect();
			const before = viewport.scrollTop;
			if (y >= top && y < top + 28) viewport.scrollTop -= Math.ceil((top + 28 - y) / 3);
			if (y <= bottom && y > bottom - 28) viewport.scrollTop += Math.ceil((y - bottom + 28) / 3);
			update();
			if (viewport.scrollTop !== before) frame = requestAnimationFrame(scroll);
		};
		handle.setPointerCapture(pointerId);
		document.addEventListener("pointermove", e => {
			if (e.pointerId !== pointerId) return;
			if (!list.isConnected || (e.pointerType === "mouse" && !(e.buttons & 1))) { finish(); return; }
			x = e.clientX;
			y = e.clientY;
			if (!dragging && Math.hypot(x - startX, y - startY) < 5) return;
			dragging = true;
			source.dataset.dragging = "";
			e.preventDefault();
			update();
			if (!frame) frame = requestAnimationFrame(scroll);
		}, options);
		document.addEventListener("pointerup", e => {
			if (e.pointerId !== pointerId) return;
			x = e.clientX;
			y = e.clientY;
			if (dragging) update();
			finish();
			if (list.isConnected && slot >= 0) move(from, slot > from ? slot - 1 : slot);
		}, options);
		document.addEventListener("pointercancel", e => { if (e.pointerId === pointerId) finish(); }, options);
		document.addEventListener("keydown", e => { if (e.key === "Escape") finish(); }, options);
		window.addEventListener("blur", finish, options);
	});
}
