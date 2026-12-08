"use client"
import { open } from '@tauri-apps/plugin-dialog';
import { readDir, create } from "@tauri-apps/plugin-fs";
import { basename, join } from "@tauri-apps/api/path";
import { message } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
interface OpenProjectResult {
  fileTree: DirectorySchema[];
  mainFilePath: string;
  mainFileName: string;
}

const isTexFile = (name: string) => name.toLowerCase().endsWith(".tex");

const readProject = async (folderPath: string): Promise<OpenProjectResult> => {
  const entries = await readDir(folderPath);
  const texFiles = entries.filter(entry => isTexFile(entry.name));
  if (texFiles.length !== 1) {
    throw new Error(
      texFiles.length === 0
        ? "Folder must contain one .tex file"
        : "Folder must contain only one .tex file"
    );
  }

  const fileTree = await readFolderAsTree(folderPath);
  const fileName = texFiles[0].name;
  const filePath = await join(folderPath, fileName);
  return { fileTree, mainFilePath: filePath, mainFileName: fileName };
};

export const OpenProject = async (): Promise<OpenProjectResult | null> => {
  const selectedPath = await open({
    multiple: false,
    directory: true,
    // The whole project tree has to be readable, not just its top level.
    recursive: true,
  });
  if (!selectedPath) {
    await message('No Folder Selected', { title: 'DotTex', kind: 'info' });
    return null;
  }

  try {
    const project = await readProject(selectedPath);
    await invoke("add_to_history", { path: selectedPath })
    return project;
  } catch (error) {
    await message(String(error), { title: 'DotTex', kind: 'error' });
    return null;
  }
}

export const OpenProjectOnStartup = async (): Promise<OpenProjectResult | null> => {
  let paths: string[] = [];
  try {
    paths = await invoke("get_history");
  } catch (error) {
    console.error("Could not load project history:", error);
    return null;
  }

  for (const path of paths) {
    try {
      // Folders restored from history were never picked in this session, so
      // the fs scope has to be granted again before reading or writing them.
      await invoke("grant_project_scope", { path });
      return await readProject(path);
    }
    catch (_) {
      continue;
    }
  }
  return null;
};

export const CreateProject = async (): Promise<OpenProjectResult | null> => {
  const selectedPath = await open({
    multiple: false,
    directory: true,
    recursive: true,
  });
  if (!selectedPath) {
    await message('No Folder Selected', { title: 'DotTex', kind: 'info' });
    return null;
  }

  try {
    const entries = await readDir(selectedPath);
    if (entries.some(entry => isTexFile(entry.name))) {
      await message('Project already initialized you can open it using Open Project', {
        title: 'DotTex',
        kind: 'error'
      });
      return null;
    }

    const filePath = await join(selectedPath, 'main.tex');
    await create(filePath);
    await invoke("add_to_history", { path: selectedPath })
    const fileTree = await readFolderAsTree(selectedPath);
    return { fileTree, mainFilePath: filePath, mainFileName: "main.tex" };
  } catch (error) {
    await message("Failed to create the project: " + error, {
      title: 'DotTex',
      kind: 'error'
    });
    return null;
  }
}
export interface DirectorySchema {
  name: string;
  path: string;
  items?: DirectorySchema[];
}

const IGNORE_LIST = new Set(['node_modules']);

export async function readFolderAsTree(folderPath: string): Promise<DirectorySchema[]> {
  const entries = await readDir(folderPath);

  const visibleEntries = entries.filter(
    entry =>
      !entry.name.startsWith('.') &&
      !IGNORE_LIST.has(entry.name)
  );

  const items = await Promise.all(
    visibleEntries.map(async (entry): Promise<DirectorySchema> => {
      const newPath = await join(folderPath, entry.name);

      if (entry.isDirectory) {
        const subItems = await readFolderAsTree(newPath);

        return {
          name: entry.name,
          path: newPath,
          items: subItems[0]?.items ?? []
        };
      }

      return {
        name: entry.name,
        path: newPath
      };
    })
  );

  return [
    {
      name: await basename(folderPath),
      path: folderPath,
      items
    }
  ];
}
