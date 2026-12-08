import { Button } from "@/components/ui/button"
import { DirectorySchema } from "@/utils/OpenCreateProject"
import { useFileStore } from "@/stores/useFileStore"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { ChevronRightIcon, FileIcon, FolderPlus, RotateCw } from "lucide-react"
import { createFolder, isSamePathOrInside, renameItem } from "@/utils/FileTreeUtils"
import { useEffect, useState } from "react"
import { basename } from "@tauri-apps/api/path"
import { Input } from "../ui/input"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { FileTreeContextMenu } from "../Dropdowns/FileTreeContextMenu"
import { HoverCard, HoverCardTrigger, HoverCardContent } from "../ui/hover-card"
import { useProjectActions } from "@/utils/useProjectActions"
export function FileTree() {
    const { folderTree, refreshTree, isProjectOpen, mainFilePath } = useFileStore();
    const { openFile } = useProjectActions();
    const [creatingInPath, setCreatingInPath] = useState<string | null>(null);
    const [newFolderName, setNewFolderName] = useState("");
    const [renamingItem, setRenamingItem] = useState<string | null>(null);
    const [newName, setNewName] = useState("");
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const rootPath = folderTree[0]?.path;

    // Keep the project root expanded when a project is opened.
    useEffect(() => {
        if (!rootPath) return;
        setExpanded((prev) =>
            prev[rootPath] ? prev : { ...prev, [rootPath]: true }
        );
    }, [rootPath]);

    const submitRename = async (fileItem: DirectorySchema) => {
        const name = newName.trim();
        if (!name || name === fileItem.name) {
            setRenamingItem(null);
            setNewName("");
            return;
        }

        try {
            const newPath = await renameItem(fileItem.path, name);
            const store = useFileStore.getState();
            if (store.mainFilePath && isSamePathOrInside(store.mainFilePath, fileItem.path)) {
                // The active document (or one of its parent folders) moved, so
                // point the editor at the new location instead of letting the
                // autosave recreate the old path.
                const updatedPath = newPath + store.mainFilePath.slice(fileItem.path.length);
                store.setMainFilePath(updatedPath);
                store.setMainFileName(await basename(updatedPath));
            }
            setRenamingItem(null);
            setNewName("");
            await refreshTree();
        } catch {
            // renameItem already reported the failure; keep the input open so
            // the user can correct the name.
        }
    };

    const submitNewFolder = async (parentPath: string) => {
        const name = newFolderName.trim();
        if (!name) {
            setCreatingInPath(null);
            setNewFolderName("");
            return;
        }

        try {
            await createFolder(parentPath, name);
            setCreatingInPath(null);
            setNewFolderName("");
            await refreshTree();
        } catch {
            // createFolder already reported the failure; keep the input open.
        }
    };

    const renderItem = (fileItem: DirectorySchema) => {
        const renameItemSetup = () => {
            setRenamingItem(fileItem.path);
            setNewName(fileItem.name);
        }
        const isRoot = fileItem.path === rootPath;
        if ("items" in fileItem) {
            const createFolderSetup = () => {
                setCreatingInPath(fileItem.path);
                setNewFolderName("");
            }
            return (
                <ContextMenu key={fileItem.path}>
                    <ContextMenuTrigger>
                        <Collapsible
                            open={expanded[fileItem.path] || creatingInPath === fileItem.path}
                            onOpenChange={(open) =>
                                setExpanded((prev) => ({ ...prev, [fileItem.path]: open }))
                            }
                        >
                            {
                                renamingItem !== fileItem.path
                                    ? <div className="group/row relative flex items-center">
                                        <CollapsibleTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="group w-full justify-start gap-1 pr-8"
                                            >
                                                <ChevronRightIcon className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90" />
                                                <p className="truncate">
                                                    {fileItem.name}
                                                </p>
                                            </Button>
                                        </CollapsibleTrigger>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`New folder in ${fileItem.name}`}
                                            className="absolute right-1 size-6 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                createFolderSetup()
                                            }}
                                        >
                                            <FolderPlus className="size-4" />
                                        </Button>
                                    </div>
                                    : <Input
                                        autoFocus
                                        value={newName}
                                        onChange={(e) => setNewName(e.target.value)}
                                        onFocus={(e) => e.currentTarget.select()}
                                        onKeyDown={async (e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                await submitRename(fileItem);
                                            }

                                            if (e.key === "Escape") {
                                                setRenamingItem(null);
                                                setNewName("");
                                            }
                                        }}
                                        onBlur={() => {
                                            setRenamingItem(null);
                                            setNewName("");
                                        }}
                                        placeholder="New name . . ."
                                        className="h-7 text-sm"
                                    />

                            }
                            <CollapsibleContent className="style-lyra:ml-4 mt-1 ml-5">
                                {
                                    creatingInPath === fileItem.path && (
                                        <Input
                                            autoFocus
                                            value={newFolderName}
                                            onChange={(e) => setNewFolderName(e.target.value)}
                                            onKeyDown={async (e) => {
                                                if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    await submitNewFolder(fileItem.path);
                                                }

                                                if (e.key === "Escape") {
                                                    setCreatingInPath(null);
                                                    setNewFolderName("");
                                                }
                                            }}
                                            onBlur={() => {
                                                setCreatingInPath(null);
                                                setNewFolderName("");
                                            }}
                                            placeholder="New folder name"
                                            className="h-7 text-sm"
                                        />
                                    )
                                }
                                <div className="flex flex-col gap-1">
                                    {fileItem.items?.map((child) => renderItem(child))}
                                </div>

                            </CollapsibleContent>
                        </Collapsible>
                    </ContextMenuTrigger>
                    <FileTreeContextMenu
                        createFolderSetup={createFolderSetup}
                        renameItemSetup={renameItemSetup}
                        fileItem={fileItem}
                        isRoot={isRoot}
                    />
                </ContextMenu>

            )
        }
        const isTex = fileItem.name.toLowerCase().endsWith(".tex");
        const isActive = fileItem.path === mainFilePath;
        return (
            <ContextMenu key={fileItem.path}>
                <ContextMenuTrigger>
                    {
                        renamingItem !== fileItem.path
                            ? <Button
                                variant="ghost"
                                size="sm"
                                disabled={!isTex}
                                title={isTex ? `Open ${fileItem.name}` : "Only .tex files can be edited"}
                                onClick={() => openFile(fileItem.path)}
                                className={`w-full justify-start gap-2 ${isActive ? "bg-accent text-accent-foreground font-medium" : ""}`}
                            >
                                <FileIcon className="size-4 shrink-0" />
                                <span className="truncate text-text">{fileItem.name}</span>
                            </Button>
                            : <Input
                                autoFocus
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                onFocus={(e) => e.currentTarget.select()}
                                onKeyDown={async (e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        await submitRename(fileItem);
                                    }

                                    if (e.key === "Escape") {
                                        setRenamingItem(null);
                                        setNewName("");
                                    }
                                }}
                                onBlur={() => {
                                    setRenamingItem(null);
                                    setNewName("");
                                }}
                                placeholder="New name . . ."
                                className="h-7 text-sm"
                            />

                    }
                </ContextMenuTrigger>
                <FileTreeContextMenu
                    createFolderSetup={() => null}
                    renameItemSetup={renameItemSetup}
                    fileItem={fileItem}
                    isRoot={isRoot}
                />
            </ContextMenu>
        )
    }

    return (
        <aside className="w-full h-full min-h-0 bg-background border-r border-border flex flex-col">
            <div className="flex justify-around items-center">
                <h1 className="py-3  px-4 flex items-center text-lg shrink-0">Explorer</h1>
                <HoverCard openDelay={0} closeDelay={0}>
                    <HoverCardTrigger>
                        <Button onClick={() => refreshTree()} variant="ghost">
                            <RotateCw />
                        </Button>
                    </HoverCardTrigger>
                    <HoverCardContent className="text-xs w-fit p-2">
                        refresh
                    </HoverCardContent>
                </HoverCard>
            </div>
            <section className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden ${!isProjectOpen ? "flex flex-col items-center" : ""}`}>
                {
                    isProjectOpen
                        ? folderTree.map((item) => renderItem(item))
                        : <p className="text-sm text-text/50">No folder is open</p>
                }
            </section>

        </aside>)
}
