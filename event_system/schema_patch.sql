SET @has_users_created_at = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'users'
      AND column_name = 'created_at'
);

SET @add_users_created_at_sql = IF(
    @has_users_created_at = 0,
    'ALTER TABLE users ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    'SELECT 1'
);

PREPARE add_users_created_at_stmt FROM @add_users_created_at_sql;
EXECUTE add_users_created_at_stmt;
DEALLOCATE PREPARE add_users_created_at_stmt;

SET @has_events_description = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'events'
      AND column_name = 'description'
);

SET @add_events_description_sql = IF(
    @has_events_description = 0,
    'ALTER TABLE events ADD COLUMN description TEXT',
    'SELECT 1'
);

PREPARE add_events_description_stmt FROM @add_events_description_sql;
EXECUTE add_events_description_stmt;
DEALLOCATE PREPARE add_events_description_stmt;

SET @has_events_created_at = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'events'
      AND column_name = 'created_at'
);

SET @add_events_created_at_sql = IF(
    @has_events_created_at = 0,
    'ALTER TABLE events ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    'SELECT 1'
);

PREPARE add_events_created_at_stmt FROM @add_events_created_at_sql;
EXECUTE add_events_created_at_stmt;
DEALLOCATE PREPARE add_events_created_at_stmt;

SET @has_uq_user_event = (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'registrations'
      AND index_name = 'uq_user_event'
);

SET @add_uq_user_event_sql = IF(
    @has_uq_user_event = 0,
    'ALTER TABLE registrations ADD CONSTRAINT uq_user_event UNIQUE (user_id, event_id)',
    'SELECT 1'
);

PREPARE add_uq_user_event_stmt FROM @add_uq_user_event_sql;
EXECUTE add_uq_user_event_stmt;
DEALLOCATE PREPARE add_uq_user_event_stmt;
