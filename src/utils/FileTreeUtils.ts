import { mkdir, exists, copyFile, rename, readDir, stat, remove } from "@tauri-apps/plugin-fs";
import { basename, dirname, join } from "@tauri-apps/api/path";
import { message } from "@tauri-apps/plugin-dialog"

const INVALID_NAME_CHARS = /[\\/]/;

/**
 * A name that can safely be used as a single path segment.
 */
export const isValidItemName = (name: string) =>
  name.length > 0 &&
  name !== "." &&
  name !== ".." &&
  !INVALID_NAME_CHARS.test(name);

/**
 * Returns true when `childPath` is `parentPath` itself or lives inside it.
 * Tauri can return either separator depending on the platform, so both are
 * normalised before comparing.
 */
export const isSamePathOrInside = (childPath: string, parentPath: string) => {
  const normalise = (value: string) => value.replace(/\\/g, "/").replace(/\/+$/, "");
  const child = normalise(childPath);
  const parent = normalise(parentPath);
  if (!child || !parent) return false;
  return child === parent || child.startsWith(`${parent}/`);
};

export const createFolder = async (
  parentPath: string,
  folderName: string
) => {
  try {
    const name = folderName.trim();
    if (!isValidItemName(name)) {
      throw new Error("Invalid folder name");
    }

    const newFolderPath = await join(parentPath, name);

    const alreadyExists = await exists(newFolderPath);
    if (alreadyExists) {
      throw new Error("Folder already exists");
    }

    await mkdir(newFolderPath);

    return newFolderPath;
  } catch (error) {
    await message("Failed to create folder: " + error, {
      title: 'DotTex',
      kind: 'error'
    });
    throw error;
  }
};

export const copyItem = async (
  sourcePath: string,
  destinationParentPath: string,
  name: string
) => {
  try {
    if (!isValidItemName(name)) {
      throw new Error("Invalid item name");
    }

    const destinationPath = await join(destinationParentPath, name);

    if (isSamePathOrInside(destinationPath, sourcePath)) {
      throw new Error("Cannot copy an item into itself");
    }

    if (await exists(destinationPath)) {
      throw new Error("Destination already exists");
    }

    const info = await stat(sourcePath);

    if (info.isDirectory)
      await copyDirectoryRecursive(sourcePath, destinationPath);
    else
      await copyFile(sourcePath, destinationPath);

    return destinationPath;

  } catch (error) {
    await message("Failed to copy: " + error, {
      title: "DotTex",
      kind: "error",
    });
    throw error;
  }
};

export const moveItem = async (
  sourcePath: string,
  destinationParentPath: string,
  name: string
) => {
  try {
    if (!isValidItemName(name)) {
      throw new Error("Invalid item name");
    }

    const destinationPath = await join(destinationParentPath, name);

    if (isSamePathOrInside(destinationPath, sourcePath)) {
      throw new Error("Cannot move an item into itself");
    }

    const alreadyExists = await exists(destinationPath);
    if (alreadyExists) {
      throw new Error("Destination already exists");
    }

    await rename(sourcePath, destinationPath);

    return destinationPath;
  } catch (error) {
    await message("Failed to move: " + error, {
      title: "DotTex",
      kind: "error",
    });
    throw error;
  }
};

export const renameItem = async (
  itemPath: string,
  newName: string
) => {
  try {
    const name = newName.trim();
    if (!isValidItemName(name)) {
      throw new Error("Invalid name");
    }

    const currentName = await basename(itemPath);
    if (name === currentName) {
      return itemPath;
    }

    const newFilePath = await join(await dirname(itemPath), name);

    const alreadyExists = await exists(newFilePath);
    if (alreadyExists) throw new Error("An item with that name already exists");

    await rename(itemPath, newFilePath);

    return newFilePath;
  } catch (error) {
    await message("Failed to rename: " + error, {
      title: "DotTex",
      kind: "error",
    });
    throw error;
  }
}

export const deleteItem = async (
  itemPath: string
) => {
  try {
    await remove(itemPath, { recursive: true });

  } catch (error) {
    await message("Failed to delete: " + error, {
      title: "DotTex",
      kind: "error",
    });
    throw error;
  }
}
const copyDirectoryRecursive = async (
  sourceDir: string,
  destinationDir: string
) => {
  await mkdir(destinationDir);
  try {
    const entries = await readDir(sourceDir);
    for (const entry of entries) {
      const srcPath = await join(sourceDir, entry.name);
      const destPath = await join(destinationDir, entry.name);

      if (entry.isDirectory) {
        await copyDirectoryRecursive(srcPath, destPath);
      } else {
        await copyFile(srcPath, destPath);
      }
    }
  } catch (error) {
    await remove(destinationDir, { recursive: true });
    await message("Failed to copy: " + error, {
      title: "DotTex",
      kind: "error",
    });
    throw error;
  }
};