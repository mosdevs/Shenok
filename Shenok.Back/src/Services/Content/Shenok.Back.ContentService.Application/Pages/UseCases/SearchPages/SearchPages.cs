using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.ContentService.Application.Common;
using Shenok.Back.ContentService.Application.Common.Interfaces;

namespace Shenok.Back.ContentService.Application.Pages.UseCases.SearchPages;

public sealed record SearchPagesRequest(
    string? Query,
    string? Sort,
    int? PublicationYear,
    int Limit = 20,
    int Offset = 0);

public sealed class SearchPagesValidator : AbstractValidator<SearchPagesRequest>
{
    public SearchPagesValidator()
    {
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
        RuleFor(x => x.PublicationYear)
            .InclusiveBetween(1900, 2100)
            .When(x => x.PublicationYear.HasValue);
    }
}

public sealed class SearchPagesUseCase(IPageCatalogReader catalog)
    : IUseCase<SearchPagesRequest, IReadOnlyList<PageCard>>
{
    public async Task<IReadOnlyList<PageCard>> ExecuteAsync(
        SearchPagesRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        return await catalog.SearchPagesAsync(
            request.Query,
            request.Sort,
            request.PublicationYear,
            request.Limit,
            request.Offset,
            cancellationToken);
    }
}
