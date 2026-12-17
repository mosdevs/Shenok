using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Store.UseCases.GetProduct;

public sealed record GetProductRequest(Guid PageId);

public sealed record GetProductResponse(StoreProductResponse? Product);

public sealed class GetProductValidator : AbstractValidator<GetProductRequest>
{
    public GetProductValidator()
    {
        RuleFor(x => x.PageId).NotEmpty();
    }
}

public sealed class GetProductUseCase(IEngagementGateway engagement) : IUseCase<GetProductRequest, GetProductResponse>
{
    public async Task<GetProductResponse> ExecuteAsync(GetProductRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var product = await engagement.GetStoreProductAsync(request.PageId, cancellationToken);
        return new GetProductResponse(product);
    }
}