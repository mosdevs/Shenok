using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Application.Store.UseCases.GetProduct;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[Route("store")]
[InternalService]
public sealed class StoreController(GetProductUseCase getProduct) : ControllerBase
{
    [HttpGet("products/{pageId:guid}")]
    public Task<StoreProductResponse?> GetProduct(
        Guid pageId,
        CancellationToken cancellationToken) =>
        getProduct.ExecuteAsync(new GetProductRequest(pageId), cancellationToken);
}