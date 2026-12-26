// Imports the necessary libraries
import fs from 'fs';                           // File system
import path from 'path';                       // Paths of the files
import { spawn } from 'child_process';         // Function to run processes
import { Readable } from 'stream';             // Function to read web streams
import { pipeline } from 'stream/promises';    // Function to save streams
import { fileURLToPath } from 'url';           // Function to convert URLs into paths
import * as tar from 'tar';                    // Extractor of the packages

// Stores the folder of the bot (two levels above this file)
const appDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Paths of the bot folder that an update never replaces nor deletes, as they belong to this installation (its configuration, data, logs and dependencies)
const preservedPaths = ['config.json', '.env', 'data', 'logs', 'state', 'node_modules', '.git', '.devcontainer/data'];

// Folders whose files are deleted when they no longer exist in the new version, so no remains of the old code are left
const codeFolders = ['lib', 'handlers', 'locales', 'models', 'migrations'];

// Function to know if a path (relative to the bot folder, with "/" as separator) must be preserved
function isPreserved(relativePath) {

    // Returns whether the path is preserved, or is inside a preserved folder
    return preservedPaths.some(preservedPath => relativePath === preservedPath || relativePath.startsWith(`${preservedPath}/`));
};

// Function to list the files of a folder (relative to it, with "/" as separator), without entering the preserved paths
async function listFiles(rootDirectory, currentDirectory = rootDirectory) {

    // Stores the files found
    let files = [];

    // For each entry of the folder
    for (const entry of await fs.promises.readdir(currentDirectory, { withFileTypes: true })) {

        // Stores its path
        const entryPath = path.join(currentDirectory, entry.name);

        // Stores its path relative to the root folder
        const relativePath = path.relative(rootDirectory, entryPath).split(path.sep).join('/');

        // Skips it if it must be preserved
        if (isPreserved(relativePath)) continue;

        // Lowers a level if it is a folder, or adds it if it is a file
        if (entry.isDirectory()) files = files.concat(await listFiles(rootDirectory, entryPath));
        else if (entry.isFile()) files.push(relativePath);
    };

    // Returns the files found
    return files;
};

// Function to install the dependencies of the bot, keeping the development ones only outside production
function installDependencies() {

    // Returns a promise that is resolved when npm finishes
    return new Promise((resolve, reject) => {

        // Runs "npm ci" in the bot folder (Windows needs a shell to run npm)
        const npmProcess = spawn('npm', ['ci', ...(process.env.NODE_ENV === 'production' ? ['--omit=dev'] : [])], { cwd: appDirectory, stdio: 'inherit', shell: process.platform === 'win32' });

        // Rejects the promise if npm could not be started
        npmProcess.on('error', reject);

        // Resolves or rejects the promise depending on how npm finished
        npmProcess.on('close', exitCode => exitCode === 0 ? resolve() : reject(new Error(`npm ci finished with the exit code ${exitCode}`)));
    });
};

// Exports a function that downloads a release of the bot from GitHub and installs it over the current version, restoring the previous files if something fails
export default async function installRelease({ tarballUrl, userAgent, tempDirectory }) {

    // Stores the working folder for the new version
    const releaseDirectory = path.join(tempDirectory, 'release');

    // Stores the working folder for the backup of the files that are replaced or deleted
    const backupDirectory = path.join(tempDirectory, 'backup');

    // Deletes the previous working folders, if any
    await fs.promises.rm(tempDirectory, { recursive: true, force: true });

    // Creates the folder of the new version
    await fs.promises.mkdir(releaseDirectory, { recursive: true });

    // Creates the folder of the backup
    await fs.promises.mkdir(backupDirectory, { recursive: true });

    // Logs that the package of the release is being downloaded
    logger.debug(`Downloading the release package from ${tarballUrl} ...`);

    // Downloads the package of the release
    const response = await fetch(tarballUrl, { headers: { 'User-Agent': userAgent, 'Accept': 'application/vnd.github+json' } });

    // Throws an error if it could not be downloaded
    if (!response.ok || !response.body) throw new Error(`The release package could not be downloaded (status code ${response.status})`);

    // Stores the path of the package
    const archivePath = path.join(tempDirectory, 'release.tar.gz');

    // Saves the package
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(archivePath));

    // Extracts it, removing its first folder (named after the repository and the commit)
    await tar.x({ file: archivePath, cwd: releaseDirectory, strip: 1 });

    // Stores the files of the new version
    const newFiles = await listFiles(releaseDirectory);

    // Stores the files of the current version
    const currentFiles = await listFiles(appDirectory);

    // Returns an error if the package does not look like the bot (so the bot folder is not modified)
    if (!newFiles.includes('package.json') || !newFiles.includes('index.js')) throw new Error('The release package does not contain the bot');

    // Stores the files of the new version in a set, to find them faster
    const newFilesSet = new Set(newFiles);

    // Stores the files of the code folders that no longer exist in the new version
    const filesToDelete = currentFiles.filter(file => codeFolders.includes(file.split('/')[0]) && !newFilesSet.has(file));

    // Function to read a file, or nothing if it does not exist
    const readIfExists = async filePath => fs.promises.readFile(filePath, 'utf8').catch(() => null);

    // Stores whether the dependencies have changed, comparing both lockfiles
    const dependenciesChanged = await readIfExists(path.join(appDirectory, 'package-lock.json')) !== await readIfExists(path.join(releaseDirectory, 'package-lock.json'));

    // Declares the files that were backed up, to restore them if something fails
    const backedUpFiles = [];

    // Declares the files that did not exist before, to delete them if something fails
    const createdFiles = [];

    try {

        // For each file that is going to be replaced or deleted, makes a backup of it if it exists
        for (const file of [...newFiles, ...filesToDelete]) {

            // Stores its current path
            const currentPath = path.join(appDirectory, file);

            // If it exists, copies it to the backup folder; if not, records that it is going to be created
            if (fs.existsSync(currentPath)) {

                // Creates its folder in the backup folder
                await fs.promises.mkdir(path.dirname(path.join(backupDirectory, file)), { recursive: true });

                // Copies it to the backup folder
                await fs.promises.copyFile(currentPath, path.join(backupDirectory, file));

                // Records that it was backed up
                backedUpFiles.push(file);
            } else if (newFilesSet.has(file)) {

                // Records that it is going to be created
                createdFiles.push(file);
            };
        };

        // Logs that the files are being copied
        logger.debug(`Copying ${newFiles.length} files of the new version, and deleting ${filesToDelete.length} that no longer exist ...`);

        // Copies the files of the new version over the bot folder
        for (const file of newFiles) {

            // Creates the folder of the file
            await fs.promises.mkdir(path.dirname(path.join(appDirectory, file)), { recursive: true });

            // Copies the file
            await fs.promises.copyFile(path.join(releaseDirectory, file), path.join(appDirectory, file));
        };

        // Deletes the files of the code folders that no longer exist
        for (const file of filesToDelete) await fs.promises.rm(path.join(appDirectory, file), { force: true });

        // Installs the dependencies, if they have changed
        if (dependenciesChanged) {

            // Logs that they are going to be installed
            logger.debug('The dependencies have changed, so they are going to be installed ...');

            // Installs them
            await installDependencies();
        };

    } catch (error) {

        // Logs that the previous version is going to be restored
        logger.error(`The update could not be installed, so the previous version is going to be restored: ${error.stack}`);

        // Deletes the files that did not exist before
        for (const file of createdFiles) await fs.promises.rm(path.join(appDirectory, file), { force: true });

        // Restores the ones that were backed up
        for (const file of backedUpFiles) {

            // Creates the folder of the file
            await fs.promises.mkdir(path.dirname(path.join(appDirectory, file)), { recursive: true });

            // Copies the file from the backup
            await fs.promises.copyFile(path.join(backupDirectory, file), path.join(appDirectory, file));
        };

        // If the dependencies were being installed, installs the previous ones again
        if (dependenciesChanged) await installDependencies().catch(installError => logger.error(`The previous dependencies could not be installed again: ${installError.stack}`));

        // Throws the error again, so the menu shows it
        throw error;

    } finally {

        // Removes the working folders
        await fs.promises.rm(tempDirectory, { recursive: true, force: true }).catch(() => {});
    };
};
