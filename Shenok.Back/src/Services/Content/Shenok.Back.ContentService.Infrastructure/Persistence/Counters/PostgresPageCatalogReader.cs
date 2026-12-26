using System.Data;
using System.Text;
using Npgsql;
using Microsoft.EntityFrameworkCore;
using Shenok.Back.ContentService.Application.Common;
using Shenok.Back.ContentService.Application.Common.Interfaces;
using Shenok.Back.ContentService.Domain.Aggregates.Pages;

namespace Shenok.Back.ContentService.Infrastructure.Persistence.Counters;

/// <summary>
/// The anchor row keeps a page with no voices in the same SELECT as the subscriber count.
/// Voice rows left-join their play counter, so a missing counter is zero rather than a second query.
/// </summary>
public sealed class PostgresPageCatalogReader(ContentDbContext db) : IPageCatalogReader
{
    public async Task<PageCatalog> ReadAsync(PageId pageId, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pageId);

        var rows = await db.Database.SqlQuery<PageCatalogRow>($"""
            SELECT
                pc.subscriber_count AS "SubscriberCount",
                v.id AS "VoiceId",
                v.title AS "Title",
                v.duration_seconds AS "DurationSeconds",
                v.packaging_status AS "PackagingStatus",
                vc.play_count AS "PlayCount"
            FROM (SELECT CAST({pageId.Value} AS uuid) AS page_id) AS anchor
            LEFT JOIN page_counters AS pc ON pc.page_id = anchor.page_id
            LEFT JOIN voices AS v ON v.page_id = anchor.page_id
            LEFT JOIN voice_counters AS vc ON vc.voice_id = v.id
            """)
            .ToListAsync(cancellationToken);

        return Map(rows);
    }

    private static PageCatalog Map(List<PageCatalogRow> rows)
    {
        if (rows.Count == 0)
            return new PageCatalog(0, []);

        var voices = new List<CatalogVoice>(rows.Count);
        foreach (var row in rows)
        {
            if (row.VoiceId is not Guid voiceId)
                continue;

            if (row.Title is null || row.PackagingStatus is null)
                throw new InvalidOperationException($"Voice {voiceId:D} is missing its title or packaging status.");

            voices.Add(new CatalogVoice(
                voiceId,
                row.Title,
                row.DurationSeconds,
                row.PackagingStatus,
                row.PlayCount ?? 0));
        }

        return new PageCatalog(rows[0].SubscriberCount ?? 0, voices);
    }

    public async Task<IReadOnlyList<PageCard>> SearchPagesAsync(
        string? query,
        string? sort,
        int? publicationYear,
        int limit,
        int offset,
        CancellationToken cancellationToken = default)
    {
        if (limit < 1) limit = 1;
        if (limit > 100) limit = 100;
        if (offset < 0) offset = 0;

        var likeTerm = string.IsNullOrWhiteSpace(query) ? null : $"%{EscapeLike(query)}%";
        var orderBy = NormalizeSort(sort);

        // NOTE: every interpolated value must reach Postgres with a known type. A null
        // parameter (e.g. a missing publicationYear or query) is sent untyped and makes
        // Postgres fail with "could not determine data type of parameter", so optional
        // predicates are appended only when they carry a value.
        var sql = new StringBuilder("""
            SELECT
                p.id AS "Id",
                p.title AS "Title",
                p.cover_image_url AS "Cover",
                COALESCE(pc.subscriber_count, 0) AS "SubscriberCount"
            FROM pages AS p
            LEFT JOIN page_counters AS pc ON pc.page_id = p.id
            LEFT JOIN voices AS v ON v.page_id = p.id
            LEFT JOIN voice_counters AS vc ON vc.voice_id = v.id
            WHERE p.status = 'Published'
            """);

        var parameters = new List<NpgsqlParameter>();
        var nextParameter = 0;

        if (likeTerm is not null)
        {
            sql.Append($"""
                AND (p.title ILIKE @p{nextParameter} ESCAPE '\' OR p.description ILIKE @p{nextParameter + 1} ESCAPE '\')
                """);
            parameters.Add(new NpgsqlParameter($"p{nextParameter}", likeTerm));
            parameters.Add(new NpgsqlParameter($"p{nextParameter + 1}", likeTerm));
            nextParameter += 2;
        }

        if (publicationYear is { } year)
        {
            sql.Append($"""
                AND EXTRACT(YEAR FROM p.created_at)::int = @p{nextParameter}
                """);
            parameters.Add(new NpgsqlParameter($"p{nextParameter}", year));
            nextParameter++;
        }

        sql.Append($"""
            GROUP BY p.id, p.title, p.cover_image_url, pc.subscriber_count
            ORDER BY {orderBy}
            LIMIT @p{nextParameter} OFFSET @p{nextParameter + 1}
            """);
        parameters.Add(new NpgsqlParameter($"p{nextParameter}", limit));
        parameters.Add(new NpgsqlParameter($"p{nextParameter + 1}", offset));

        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = sql.ToString();
        command.Parameters.AddRange(parameters.ToArray());

        var rows = new List<PageSearchRow>();
        using (var reader = await command.ExecuteReaderAsync(cancellationToken))
        {
            while (await reader.ReadAsync(cancellationToken))
            {
                rows.Add(new PageSearchRow
                {
                    Id = reader.GetGuid(0),
                    Title = reader.GetString(1),
                    Cover = reader.IsDBNull(2) ? null : reader.GetString(2),
                    SubscriberCount = reader.GetInt64(3),
                });
            }
        }

        return rows.Select(row => new PageCard(row.Id, row.Title, row.Cover, row.SubscriberCount)).ToList();
    }

    private static string EscapeLike(string term)
    {
        var sb = new StringBuilder(term.Length + 2);
        foreach (var c in term)
        {
            switch (c)
            {
                case '\\': sb.Append("\\\\"); break;
                case '%': sb.Append("\\%"); break;
                case '_': sb.Append("\\_"); break;
                default: sb.Append(c); break;
            }
        }

        return sb.ToString();
    }

    // Every branch returns a whitelisted SQL ordering snippet, so interpolating it
    // into the query text cannot inject arbitrary SQL.
    private static string NormalizeSort(string? sort)
    {
        var value = (sort ?? "newest").Trim().ToLowerInvariant();
        return value switch
        {
            "popular" => "COALESCE(pc.subscriber_count, 0) DESC, p.created_at DESC, p.id ASC",
            "most-listened" => "COALESCE(SUM(vc.play_count), 0) DESC, p.created_at DESC, p.id ASC",
            "most_listened" => "COALESCE(SUM(vc.play_count), 0) DESC, p.created_at DESC, p.id ASC",
            _ => "p.created_at DESC, p.id ASC",
        };
    }
}

internal sealed class PageCatalogRow
{
    public long? SubscriberCount { get; set; }
    public Guid? VoiceId { get; set; }
    public string? Title { get; set; }
    public double? DurationSeconds { get; set; }
    public string? PackagingStatus { get; set; }
    public long? PlayCount { get; set; }
}

internal sealed class PageSearchRow
{
    public Guid Id { get; set; }
    public string Title { get; set; } = null!;
    public string? Cover { get; set; }
    public long SubscriberCount { get; set; }
}
