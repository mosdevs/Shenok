using Shenok.Back.ContentService.Application.Common;
using Shenok.Back.ContentService.Application.Pages.UseCases.SearchPages;

namespace Shenok.Back.ContentService.Application.Tests;

public class SearchPagesTests
{
    [Fact]
    public void Validator_rejects_bad_limit_offset_and_year()
    {
        var validator = new SearchPagesValidator();

        Assert.False(validator.Validate(new SearchPagesRequest(null, null, null, 0, 0)).IsValid);
        Assert.False(validator.Validate(new SearchPagesRequest(null, null, null, 101, 0)).IsValid);
        Assert.False(validator.Validate(new SearchPagesRequest(null, null, null, 1, -1)).IsValid);
        Assert.False(validator.Validate(new SearchPagesRequest(null, null, 1899, 1, 0)).IsValid);
        Assert.False(validator.Validate(new SearchPagesRequest(null, null, 2101, 1, 0)).IsValid);

        Assert.True(validator.Validate(new SearchPagesRequest(null, null, null, 1, 0)).IsValid);
        Assert.True(validator.Validate(new SearchPagesRequest(null, null, null, 100, 50)).IsValid);
        Assert.True(validator.Validate(new SearchPagesRequest("art", "popular", 2020, 20, 0)).IsValid);
        Assert.True(validator.Validate(new SearchPagesRequest(null, null, null, 20, 0)).IsValid);
    }

    [Fact]
    public async Task Use_case_returns_catalog_search_results()
    {
        var expected = new[]
        {
            new PageCard(Guid.NewGuid(), "Art of War", null, 10),
            new PageCard(Guid.NewGuid(), "Modern Art", null, 3),
        };

        var catalog = new FakeCatalog(new FakeVoices());
        catalog.SetSearchResults(expected);

        var useCase = new SearchPagesUseCase(catalog);

        var result = await useCase.ExecuteAsync(
            new SearchPagesRequest("art", "popular", 2020, 10, 0),
            CancellationToken.None);

        Assert.Equal(expected, result);
    }
}
