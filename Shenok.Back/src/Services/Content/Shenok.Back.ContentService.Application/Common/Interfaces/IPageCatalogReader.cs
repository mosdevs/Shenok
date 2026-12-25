using Shenok.Back.ContentService.Application.Common;
using Shenok.Back.ContentService.Domain.Aggregates.Pages;

namespace Shenok.Back.ContentService.Application.Common.Interfaces;

/// <summary>
/// Read-only catalog queries for pages. A missing counter is zero and these reads do not change counters.
/// </summary>
public interface IPageCatalogReader
{
    Task<PageCatalog> ReadAsync(PageId pageId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Searches published pages by keyword (title / description), optionally filtered by publication
    /// year and sorted by newest / popular / most-listened. Returns page cards for the catalog UI.
    /// </summary>
    Task<IReadOnlyList<PageCard>> SearchPagesAsync(
        string? query,
        string? sort,
        int? publicationYear,
        int limit,
        int offset,
        CancellationToken cancellationToken = default);
}

public sealed record CatalogVoice(
    Guid VoiceId,
    string Title,
    double? DurationSeconds,
    string PackagingStatus,
    long PlayCount);

public sealed record PageCatalog(long SubscriberCount, IReadOnlyList<CatalogVoice> Voices);
