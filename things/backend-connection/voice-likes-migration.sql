START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20270101212317_AddVoiceLikes') THEN
    CREATE TABLE voice_likes (
        "UserId" uuid NOT NULL,
        "VoiceId" uuid NOT NULL,
        "CreatedAt" timestamp with time zone NOT NULL,
        CONSTRAINT pk_voice_likes PRIMARY KEY ("UserId", "VoiceId")
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20270101212317_AddVoiceLikes') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20270101212317_AddVoiceLikes', '10.0.14');
    END IF;
END $EF$;
COMMIT;

