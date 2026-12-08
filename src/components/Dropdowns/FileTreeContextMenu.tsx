import { useFileStore } from "@/stores/useFileStore";
import { useEditorStore } from "@/stores/editorStore";
import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut } from "../ui/context-menu"
import { DirectorySchema } from "@/utils/OpenCreateProject";
import { deleteItem, isSamePathOrInside } from "@/utils/FileTreeUtils";
import { ask } from "@tauri-apps/plugin-dialog";

type Props = {
    createFolderSetup: () => void;
    renameItemSetup: () => void;
    fileItem: DirectorySchema;
    isRoot: boolean;
}
export const FileTreeContextMenu = ({ createFolderSetup, renameItemSetup, fileItem, isRoot }: Props) => {
    const { setSourcePath, setDestinationPath, setAction, doAction, refreshTree } = useFileStore()
    return (
        <ContextMenuContent className="w-50">
            <ContextMenuItem onClick={createFolderSetup}>
                New Folder...
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={() => {
                setSourcePath(fileItem.path);
                setAction("move");
            }}>
                Cut
                <ContextMenuShortcut>ctrl + x</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem onClick={() => {
                setSourcePath(fileItem.path);
                setAction("copy");
            }}>
                Copy
                <ContextMenuShortcut>ctrl + c</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem disabled={!fileItem.items} onClick={async () => {
                setDestinationPath(fileItem.path);
                await doAction();
                await refreshTree();
            }}>
                Paste
                <ContextMenuShortcut>ctrl + v</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem disabled={isRoot} onClick={renameItemSetup}>
                Rename...
                <ContextMenuShortcut>F2</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem disabled={isRoot} onClick={async () => {
                const confirmed = await ask(
                    `Delete "${fileItem.name}"? This action cannot be undone.`,
                    {
                        title: "DotTex",
                        kind: "warning",
                        okLabel: "Delete",
                        cancelLabel: "Cancel",
                    }
                );
                if (!confirmed) return;

                try {
                    await deleteItem(fileItem.path);
                    const store = useFileStore.getState();
                    if (store.mainFilePath && isSamePathOrInside(store.mainFilePath, fileItem.path)) {
                        // The open document was deleted; close the project so
                        // the autosave cannot silently recreate it.
                        store.setProjectOpen(false);
                        store.setFolderTree([]);
                        store.setMainFilePath("");
                        store.setMainFileName("");
                        useEditorStore.getState().setContent("");
                    } else {
                        await refreshTree();
                    }
                } catch {
                    // deleteItem already reported the failure to the user.
                }
            }}>
                Delete
                <ContextMenuShortcut>del</ContextMenuShortcut>
            </ContextMenuItem>
        </ContextMenuContent >
    )
}
