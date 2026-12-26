# Migration scripts
This directory contains the document migration scripts, which are used by
"migrate-mongo" dependency to update or downgrade existing documents to new ones
or old versions, as described in: https://www.npmjs.com/package/migrate-mongo

Scripts must contain code as follows (with named exports, as "migrate-mongo" does not read the default export of ES modules):
 
 ```js
export async function up(db) {
    //await db.collection('configs').updateOne({ docType: 'system'}, { $set: { test: '' } });
};

export async function down(db) {
    //await db.collection('configs').updateOne({ docType: 'system'}, { $unset: { test: '' } });
};
```

> These scripts will not be executed when loading the database connection if `process.env.NODE_ENV != "production"`, so to use them in other environments, it is necessary to invoke them through CLI commands.

## How they are applied
When the bot starts in production, before loading anything else, `lib/db/migrate.js`:
- Stops the bot if the database has migrations that are not in this folder, as it belongs to a newer version and using it could lose data.
- Makes a backup of the whole database (in `data/backups/`) if there are pending migrations, and applies them.
- Restores the backup and stops the bot if a migration fails, or if the bot stopped in the middle of the previous migration. A migration that failed is not tried again with the same version of the bot.

## How they are tested
The "Migrations" workflow (`.github/workflows/migrations.yml`) runs `tests/migrations/test.js` whenever the migrations, the models or the database code change, with MongoDB 7 (the one of the Docker Compose project) and 4.4 (the oldest one that the bot supports, used by the processors without AVX instructions). For every published version from `9.0.0-beta.1` (the first one with MongoDB), it generates the database that version would have left (with its own models, filling every field with values that are not the default ones), migrates it with the current code, and checks that:
- The changelog has all the migrations of the current version.
- No document was lost, every document is valid in the current models, and every value that the current models still use was kept.
- Undoing the applied migrations (with their `down` functions) and applying them again leaves the database as it was.
- A migration that fails restores the database exactly as it was, stops the bot, and is not tried again with the same version.

It also generates the files of the last version 8 (which did not use MongoDB), and checks that `v8/import.js` imports all their values into an empty database, without warnings, and that the imported documents are valid. A value of version 8 that has no equivalent in version 9 must be added to `IGNORED_VALUES` in that file, with the reason.

If a migration changes a value on purpose (without moving it), add its model and path to `EXPECTED_CHANGES` in `tests/migrations/test.js`, so it is not reported as lost.

## Import from version 8
The `v8` folder contains the importer of the configuration and the data of version 8, which stored them in JSON files. It is not a migration (`migrate-mongo` only applies the files of this folder, not of its subfolders), as it creates the documents with the current models: if it were applied in the middle of the migrations, the later ones would change data that already has their new shape. So it runs after all the migrations, when the database has no configuration and the files of version 8 are found (see `lib/loaders/database.js`).

It can be removed when updating directly from version 8 is no longer supported (for example, in version 10, which would require updating to version 9 first), along with its call, its test (`tests/migrations/seedV8.js` and the version 8 parts of the other scripts) and the section of the documentation.

## Rules
- Every change of the models that renames, moves, removes or changes the type of a field, or that needs to fill a new field from the existing data, must have a migration. New fields with a default value do not need it.
- Never edit or delete a migration that has been published in a release, as the databases that already applied it would not apply the changes. Add a new migration instead.
- Name the files with the date and time first (`YYYYMMDDHHMMSS-description.js`), so they are applied in order.
- Write the `down` function too, undoing the changes of `up`, so a database can be taken back to a previous version by hand if needed.

> This script can also be used to migrate files such as `config.json`, which is not overwritten during an automatic update (so should be checked if it adapts to new versions).
