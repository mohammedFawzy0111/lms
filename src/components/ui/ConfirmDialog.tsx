import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import { Modal } from "./Modal";
import { useT } from "../../i18n/useT";

export interface ConfirmOptions {
	title?: string;
	message: ReactNode;
	confirmLabel?: string;
	cancelLabel?: string;
	/** "danger" styles the confirm button red; use it for deletes and restores. */
	tone?: "default" | "danger";
}

type Ask = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

/**
 * Mount once, above the routes. Components call `const confirm = useConfirm()`
 * and then `if (!(await confirm({ ... }))) return;`.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
	const [options, setOptions] = useState<ConfirmOptions | null>(null);
	const resolver = useRef<((answer: boolean) => void) | null>(null);

	const ask = useCallback<Ask>((opts) => {
		return new Promise<boolean>((resolve) => {
			// A second question while one is open counts as "no" for the first.
			resolver.current?.(false);
			resolver.current = resolve;
			setOptions(opts);
		});
	}, []);

	const settle = useCallback((answer: boolean) => {
		resolver.current?.(answer);
		resolver.current = null;
		setOptions(null);
	}, []);

	return (
		<ConfirmContext.Provider value={ask}>
			{children}
			{options && <ConfirmDialog options={options} onAnswer={settle} />}
		</ConfirmContext.Provider>
	);
}

export function useConfirm(): Ask {
	const ask = useContext(ConfirmContext);
	if (!ask) throw new Error("useConfirm must be used inside <ConfirmProvider>");
	return ask;
}

function ConfirmDialog({
	options,
	onAnswer,
}: {
	options: ConfirmOptions;
	onAnswer: (answer: boolean) => void;
}) {
	const t = useT();
	const {
		title = t("confirm.title"),
		message,
		confirmLabel = t("common.confirm"),
		cancelLabel = t("common.cancel"),
		tone = "default",
	} = options;
	const cancelRef = useRef<HTMLButtonElement>(null);

	// Safe default: focus Cancel, so a stray Enter never confirms a delete.
	useEffect(() => {
		cancelRef.current?.focus();
	}, []);

	// Escape cancels. Listen in the capture phase and stop the event, so that when this
	// dialog sits on top of another modal, Escape does not also close the one underneath.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			e.stopImmediatePropagation();
			e.preventDefault();
			onAnswer(false);
		};
		window.addEventListener("keydown", onKey, true);
		return () => window.removeEventListener("keydown", onKey, true);
	}, [onAnswer]);

	return (
		<Modal
			size="sm"
			title={title}
			onClose={() => onAnswer(false)}
			footer={
				<>
					<button
						type="button"
						ref={cancelRef}
						className="action-btn"
						onClick={() => onAnswer(false)}
					>
						{cancelLabel}
					</button>
					<button
						type="button"
						className={
							tone === "danger" ? "action-btn action-btn--danger" : "save-btn"
						}
						onClick={() => onAnswer(true)}
					>
						{confirmLabel}
					</button>
				</>
			}
		>
			<div style={{ lineHeight: 1.5 }}>{message}</div>
		</Modal>
	);
}
