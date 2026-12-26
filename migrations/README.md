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

## Rules
- Every change of the models that renames, moves, removes or changes the type of a field, or that needs to fill a new field from the existing data, must have a migration. New fields with a default value do not need it.
- Never edit or delete a migration that has been published in a release, as the databases that already applied it would not apply the changes. Add a new migration instead.
- Name the files with the date and time first (`YYYYMMDDHHMMSS-description.js`), so they are applied in order.
- Write the `down` function too, undoing the changes of `up`, so a database can be taken back to a previous version by hand if needed.

> This script can also be used to migrate files such as `config.json`, which is not overwritten during an automatic update (so should be checked if it adapts to new versions).
