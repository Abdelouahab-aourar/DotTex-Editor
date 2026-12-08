import { readFolderAsTree } from '@/utils/OpenCreateProject';
import { create } from 'zustand';
import { copyItem, isSamePathOrInside, moveItem } from '@/utils/FileTreeUtils';
import { basename } from '@tauri-apps/api/path';

interface FileItem {
  name: string;
  path: string;
  items?: FileItem[];
}

interface FileState {

  isProjectOpen: boolean;
  folderTree: FileItem[];
  mainFilePath: string;
  mainFileName: string;
  /** Path whose contents are currently loaded in the editor. */
  loadedFilePath: string;

  setMainFileName: (fileName: string) => void;
  setMainFilePath: (filePath: string) => void;
  setLoadedFilePath: (filePath: string) => void;
  setProjectOpen: (isOpen: boolean) => void;
  setFolderTree: (tree: FileItem[]) => void;
  refreshTree: () => Promise<void>;

  sourcePath: string;
  destinationPath: string;
  action: "copy" | "move" | "none";

  setSourcePath: (sp: string) => void
  setDestinationPath: (dp: string) => void;
  setAction: (a: "copy" | "move" | "none") => void;

  doAction: () => Promise<void>;

  isBuilding: boolean;
  setBuilding: (isBuilding: boolean) => void;

  /** Incremented after a successful build so the preview reloads the PDF. */
  pdfVersion: number;
  bumpPdfVersion: () => void;

}

export const useFileStore = create<FileState>((set, get) => ({
  mainFileName: "",
  mainFilePath: "",
  loadedFilePath: "",
  isProjectOpen: false,
  folderTree: [],
  setMainFileName: (fileName) => set({ mainFileName: fileName }),
  setMainFilePath: (filePath) =>
    set({ mainFilePath: filePath, loadedFilePath: "" }),
  setLoadedFilePath: (filePath) => set({ loadedFilePath: filePath }),
  setProjectOpen: (isOpen) => set({ isProjectOpen: isOpen }),
  setFolderTree: (tree) => {
    const sortedTree = sortTree(tree);
    set({ folderTree: sortedTree });
  },
  refreshTree: async () => {
    const root = get().folderTree[0];
    if (!root) return;

    try {
      const updatedTree = await readFolderAsTree(root.path);
      get().setFolderTree(updatedTree);
    } catch (error) {
      console.error("Failed to refresh the file tree:", error);
    }
  },

  sourcePath: "",
  destinationPath: "",
  action: "none",

  setSourcePath: (sp: string) => set({ sourcePath: sp }),
  setDestinationPath: (dp: string) => set({ destinationPath: dp }),
  setAction: (a: "copy" | "move" | "none") => set({ action: a }),

  doAction: async () => {
    const { sourcePath, destinationPath, action } = get();
    if (!sourcePath || !destinationPath || action === "none") return;

    try {
      const name = await basename(sourcePath);
      const createdPath = action === "move"
        ? await moveItem(sourcePath, destinationPath, name)
        : await copyItem(sourcePath, destinationPath, name);

      const { mainFilePath } = get();
      if (action === "move" && mainFilePath && isSamePathOrInside(mainFilePath, sourcePath)) {
        // The open document moved with a cut/paste, so follow it instead of
        // leaving the autosave pointed at the old path.
        const updatedPath = createdPath + mainFilePath.slice(sourcePath.length);
        set({
          mainFilePath: updatedPath,
          mainFileName: await basename(updatedPath),
          loadedFilePath: "",
        });
      }

      // A cut/copy only applies once; clear it so a second paste cannot
      // accidentally duplicate the same item.
      set({ sourcePath: "", destinationPath: "", action: "none" });
    } catch {
      // The file helpers already report the failure to the user.
    }
  },

  isBuilding: false,
  setBuilding: (isBuilding) => set({ isBuilding }),

  pdfVersion: 0,
  bumpPdfVersion: () => set((state) => ({ pdfVersion: state.pdfVersion + 1 })),
}));

const sortTree = (nodes: FileItem[]): FileItem[] => {
  return nodes
    .map((node) => {
      if (node.items) {
        return {
          ...node,
          items: sortTree(node.items),
        };
      }

      return node;
    })
    .sort((a, b) => {
      const aIsFolder = Array.isArray(a.items);
      const bIsFolder = Array.isArray(b.items);

      if (aIsFolder && !bIsFolder) return -1;
      if (!aIsFolder && bIsFolder) return 1;

      return a.name.localeCompare(b.name);
    });
};
