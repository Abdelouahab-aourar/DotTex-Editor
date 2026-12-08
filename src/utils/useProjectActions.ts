import { useCallback } from "react";
import { useFileStore } from "@/stores/useFileStore";
import { CreateProject, OpenProject } from "@/utils/OpenCreateProject";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { basename } from "@tauri-apps/api/path";
import { invoke } from "@tauri-apps/api/core";
import { message } from "@tauri-apps/plugin-dialog";
import { useEditorStore } from "@/stores/editorStore";
import { useConsoleStore } from "@/stores/consoleStore";

export const useProjectActions = () => {
    /**
     * Saves the document that is currently loaded, if any. This makes sure a
     * debounced autosave cannot be lost when switching files or projects.
     */
    const flushCurrentFile = useCallback(async () => {
        const { mainFilePath, loadedFilePath } = useFileStore.getState();
        if (!mainFilePath || loadedFilePath !== mainFilePath) return;

        try {
            await writeTextFile(mainFilePath, useEditorStore.getState().getContent());
        } catch (error) {
            console.error("Failed to save the current file:", error);
        }
    }, []);

    const handleOpen = useCallback(async () => {
        await flushCurrentFile();
        const tree = await OpenProject();
        if (!tree || tree.fileTree.length === 0) return;

        const { setFolderTree, setProjectOpen, setMainFilePath, setMainFileName } =
            useFileStore.getState();
        useEditorStore.getState().setContent("");
        setFolderTree(tree.fileTree);
        setProjectOpen(true);
        setMainFilePath(tree.mainFilePath);
        setMainFileName(tree.mainFileName);
    }, [flushCurrentFile]);

    const handleCreate = useCallback(async () => {
        await flushCurrentFile();
        const tree = await CreateProject();
        if (!tree || tree.fileTree.length === 0) return;

        const { setFolderTree, setProjectOpen, setMainFilePath, setMainFileName } =
            useFileStore.getState();
        useEditorStore.getState().setContent("");
        setFolderTree(tree.fileTree);
        setProjectOpen(true);
        setMainFilePath(tree.mainFilePath);
        setMainFileName(tree.mainFileName);
    }, [flushCurrentFile]);

    const closeProject = useCallback(async () => {
        await flushCurrentFile();

        const { setFolderTree, setProjectOpen, setMainFilePath, setMainFileName } =
            useFileStore.getState();
        setFolderTree([]);
        setProjectOpen(false);
        setMainFilePath("");
        setMainFileName("");
        useEditorStore.getState().setContent("");
    }, [flushCurrentFile]);

    /** Opens another .tex file from the explorer as the active document. */
    const openFile = useCallback(async (path: string) => {
        if (!path.toLowerCase().endsWith(".tex")) return;

        const { mainFilePath, setMainFilePath, setMainFileName } = useFileStore.getState();
        if (path === mainFilePath) return;

        await flushCurrentFile();
        useEditorStore.getState().setContent("");
        setMainFilePath(path);
        setMainFileName(await basename(path));
    }, [flushCurrentFile]);

    const buildPDF = useCallback(async () => {
        const { mainFilePath, loadedFilePath, isBuilding, setBuilding } = useFileStore.getState();
        if (isBuilding) return;

        if (!mainFilePath) {
            await message("Open a project before building.", {
                title: "DotTex",
                kind: "info",
            });
            return;
        }

        setBuilding(true);
        const { clearConsole, pushLog } = useConsoleStore.getState();
        clearConsole();
        pushLog("Compiling document...", "info");

        try {
            // Never overwrite the file with an empty editor buffer while the
            // document is still loading.
            if (loadedFilePath === mainFilePath) {
                await writeTextFile(mainFilePath, useEditorStore.getState().getContent());
            }
            await invoke("compile_latex", { texPath: mainFilePath });
        } catch (error) {
            useFileStore.getState().setBuilding(false);
            pushLog(String(error), "error");
            await message("Failed to build: " + error, {
                title: "DotTex",
                kind: "error",
            });
        }
    }, []);

    return { handleOpen, handleCreate, closeProject, buildPDF, openFile };
};
