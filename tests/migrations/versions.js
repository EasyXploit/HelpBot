// Lists the published versions of the bot that the migrations are tested from, which are all the ones from the first one with MongoDB (9.0.0-beta.1) that are not newer than the current one (the current one too, as the code may have changed since it was published)
// It also lists the last version 8, whose files are imported instead of migrated
// Usage: node tests/migrations/versions.js (prints "versions=<JSON array of tags>", to be added to the outputs of a GitHub Actions step)

// Imports the necessary libraries
import fs from 'fs';                                                            // File system
import { execSync } from 'child_process';                                       // Function to run git
import compareVersions, { parseVersion } from '../../lib/utils/compareVersions.js';    // Functions to compare and read versions

// Stores the first version that uses MongoDB
const FIRST_VERSION = '9.0.0-beta.1';

// Stores the current version
const currentVersion = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;

// Stores the tags of the repository that are versions
const tags = execSync('git tag --list "v*"').toString().split('\n').map(tag => tag.trim()).filter(tag => parseVersion(tag));

// Stores the ones from the first version that uses MongoDB that are older than the current one, sorted
const versions = tags.filter(tag => compareVersions(tag, FIRST_VERSION) >= 0 && compareVersions(tag, currentVersion) <= 0).sort(compareVersions);

// Stores the last version 8
const lastV8 = tags.filter(tag => parseVersion(tag).numbers[0] === 8).sort(compareVersions).pop();

// Prints them, with the last version 8 first (if there is one)
console.log(`versions=${JSON.stringify(lastV8 ? [lastV8, ...versions] : versions)}`);
