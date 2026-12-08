import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useConsoleStore, type LogLevel } from "@/stores/consoleStore";
import { useFileStore } from "@/stores/useFileStore";

export function useTectonicLogs() {
    const { pushLog, clearConsole } = useConsoleStore();

    useEffect(() => {
        const log = (payload: string, level: LogLevel) => {
            const text = payload.trimEnd();
            if (text) pushLog(text, level);
        };

        const unlisteners = [
            listen<string>("tectonic-log", (e) => {
                log(e.payload, "info");
            }),
            listen<string>("tectonic-error", (e) => {
                log(e.payload, "error");
            }),
            listen<string>("tectonic-done", (e) => {
                const { setBuilding, bumpPdfVersion } = useFileStore.getState();
                setBuilding(false);
                bumpPdfVersion();
                log(e.payload, "success");
            }),
            listen<string>("tectonic-done-error", (e) => {
                useFileStore.getState().setBuilding(false);
                log(e.payload, "error");
            }),
        ];
        return () => {
            unlisteners.forEach((p) => p.then((f) => f()));
        };
    }, [pushLog]);
    return { clearConsole };
}
