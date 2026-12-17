using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Store;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Store.UseCases.GetProduct;

public sealed record StoreProductResponse(Guid PageId, string Title, bool Available);

public sealed class GetProductValidator : AbstractValidator<GetProductRequest>
{
    public GetProductValidator()
    {
        RuleFor(x => x.PageId).NotEmpty();
    }
}

public sealed class GetProductUseCase(IStoreRepository store) : IUseCase<GetProductRequest, StoreProductResponse?>
{
    public async Task<StoreProductResponse?> ExecuteAsync(GetProductRequest request, CancellationToken cancellationToken)
    {
        var product = await store.GetByPageIdAsync(request.PageId, cancellationToken);
        if (product is null)
            return new StoreProductResponse(request.PageId, "Unknown Product", false);
        return new StoreProductResponse(product.PageId, product.Title, product.Available);
    }
}