# Freeze schema.sql at first release and start migrations

- STATUS: CLOSED
- PRIORITY: 55
- TAGS: db,release

At the first real release treat schema.sql as frozen. From then on every change is a numbered file under migrations/ plus one line in the MIGRATIONS list in db.rs. Never edit released migrations.

steps to add migrations 
- Create src-tauri/src/migrations/0003_<name>.sql.
- Add (3, include_str!("migrations/0003_<name>.sql")) to MIGRATIONS.
- Add (3, <hash>) to FROZEN_MIGRATION_HASHES once the test shows you the number.
- Debug builds wipe the database at every start, so you won't see a broken migration. Test every new migration once on an existing database with LMS_KEEP_DB=1.

"Alpha databases (before the freeze) are unsupported; delete lms.db."
